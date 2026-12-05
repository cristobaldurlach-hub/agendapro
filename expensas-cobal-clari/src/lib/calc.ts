import { Decimal, dec } from './money';
import type { CalcResult, IncomeKind, MonthInput, PersonData, PersonId, PersonSummary } from './types';

/**
 * Reglas de cálculo (no cambiar sin revisar las pruebas de aceptación):
 *  Ingresos netos = ingresos ARS + ingresos USD × cotización − gastos ARS − gastos USD × cotización.
 *  Baulera y cochera son ingresos de Clari (se suman a sus ingresos; nunca se restan de las expensas).
 *  Porcentaje = neto de la persona / neto combinado × 100.
 *  No se redondea en pasos intermedios; solo al final (2 decimales), cuidando que todo cierre.
 */

export class CalcError extends Error {}

const KINDS: IncomeKind[] = ['sueldo', 'baulera', 'cochera', 'otro'];

export function summarizePerson(p: PersonData, rate: Decimal): PersonSummary {
  const byKind = {} as PersonSummary['incomeByKind'];
  let incArs = new Decimal(0);
  let incUsd = new Decimal(0);
  for (const k of KINDS) {
    let a = new Decimal(0);
    let u = new Decimal(0);
    for (const it of p.incomes) {
      if ((it.kind ?? 'otro') !== k) continue;
      if (it.currency === 'ARS') a = a.plus(dec(it.amount));
      else u = u.plus(dec(it.amount));
    }
    incArs = incArs.plus(a);
    incUsd = incUsd.plus(u);
    const conv = u.mul(rate);
    byKind[k] = { ars: a.toFixed(), usd: u.toFixed(), usdToArs: conv.toFixed(), total: a.plus(conv).toFixed() };
  }
  let expArs = new Decimal(0);
  let expUsd = new Decimal(0);
  for (const it of p.expenses) {
    if (it.currency === 'ARS') expArs = expArs.plus(dec(it.amount));
    else expUsd = expUsd.plus(dec(it.amount));
  }
  const incConv = incUsd.mul(rate);
  const expConv = expUsd.mul(rate);
  const totalInc = incArs.plus(incConv);
  const totalExp = expArs.plus(expConv);
  return {
    incomeByKind: byKind,
    incomesArs: incArs.toFixed(),
    incomesUsd: incUsd.toFixed(),
    incomesUsdToArs: incConv.toFixed(),
    totalIncomes: totalInc.toFixed(),
    expensesArs: expArs.toFixed(),
    expensesUsd: expUsd.toFixed(),
    expensesUsdToArs: expConv.toFixed(),
    totalExpenses: totalExp.toFixed(),
    net: totalInc.minus(totalExp).toFixed(),
  };
}

/**
 * Reparte `total` en dos partes con 2 decimales (o la unidad indicada) que suman exactamente `total`.
 * Método del mayor resto: se trunca cada parte y el centavo sobrante va a quien tenía el mayor resto.
 */
export function splitExact(total: Decimal, weightA: Decimal, weightB: Decimal, unit = new Decimal('0.01')): [Decimal, Decimal] {
  const sum = weightA.plus(weightB);
  const rawA = total.mul(weightA).div(sum);
  const rawB = total.minus(rawA);
  const floorA = rawA.div(unit).floor().mul(unit);
  const floorB = rawB.div(unit).floor().mul(unit);
  // Como total es múltiplo de unit y cada parte pierde menos de unit al truncar, sobra 0 o 1 unit.
  const leftover = total.minus(floorA).minus(floorB);
  if (leftover.isZero()) return [floorA, floorB];
  const remA = rawA.minus(floorA);
  const remB = rawB.minus(floorB);
  const a = remA.gte(remB) ? floorA.plus(leftover) : floorA;
  const b = remA.gte(remB) ? floorB : floorB.plus(leftover);
  return [a, b];
}

/**
 * Calcula quién le transfiere a quién.
 * Modo 'full': quien no pagó transfiere su parte. Modo 'partial' (futuro): cada uno pagó algo;
 * quien pagó de menos le transfiere la diferencia a quien pagó de más.
 */
export function settle(
  shares: Record<PersonId, Decimal>,
  paid: Record<PersonId, Decimal>,
): CalcResult['transfer'] {
  const owedCobal = shares.cobal.minus(paid.cobal); // >0: Cobal debe plata
  if (owedCobal.isZero()) return null;
  if (owedCobal.gt(0)) return { from: 'cobal', to: 'clari', amount: owedCobal.toFixed(2) };
  return { from: 'clari', to: 'cobal', amount: owedCobal.neg().toFixed(2) };
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export function validateInput(input: MonthInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const check = (v: string, field: string, label: string) => {
    if (v && !/^\d+(\.\d+)?$/.test(v)) issues.push({ field, message: `${label}: importe inválido o negativo` });
  };
  if (!input.rate.value || !/^\d+(\.\d+)?$/.test(input.rate.value) || dec(input.rate.value).lte(0)) {
    issues.push({ field: 'rate', message: 'Cargá una cotización del dólar MEP mayor a cero' });
  }
  if (!input.rate.date) issues.push({ field: 'rateDate', message: 'Cargá la fecha de la cotización' });
  if (!input.expensasTotal || dec(input.expensasTotal).isZero()) {
    issues.push({ field: 'expensas', message: 'Cargá el total de expensas del mes' });
  } else {
    check(input.expensasTotal, 'expensas', 'Expensas');
    if (/\.\d{3,}$/.test(input.expensasTotal)) issues.push({ field: 'expensas', message: 'Expensas: usá como máximo 2 decimales (centavos)' });
  }
  if (!input.payment.payer && input.payment.mode === 'full') {
    issues.push({ field: 'payer', message: 'Indicá quién pagó el 100% de las expensas' });
  }
  for (const pid of ['cobal', 'clari'] as const) {
    const name = pid === 'cobal' ? 'Cobal' : 'Clari';
    for (const it of input[pid].incomes) check(it.amount, it.id, `${name} · ${it.label || 'ingreso'}`);
    for (const it of input[pid].expenses) check(it.amount, it.id, `${name} · ${it.label || 'gasto'}`);
  }
  return issues;
}

export function calculate(input: MonthInput): CalcResult {
  const issues = validateInput(input);
  if (issues.length) throw new CalcError(issues.map((i) => i.message).join('\n'));

  const rate = dec(input.rate.value);
  const total = dec(input.expensasTotal);
  const cobal = summarizePerson(input.cobal, rate);
  const clari = summarizePerson(input.clari, rate);
  const netA = dec(cobal.net);
  const netB = dec(clari.net);
  const combined = netA.plus(netB);

  if (combined.lte(0)) {
    throw new CalcError('Los ingresos netos combinados son cero o negativos: no se puede repartir. Revisá ingresos y gastos.');
  }
  if (netA.lt(0) || netB.lt(0)) {
    const who = netA.lt(0) ? 'Cobal' : 'Clari';
    throw new CalcError(`Los ingresos netos de ${who} dan negativo (sus gastos superan sus ingresos). Revisá los datos.`);
  }

  const pctExactA = netA.div(combined).mul(100);
  const pctExactB = netB.div(combined).mul(100);
  const [pctA, pctB] = splitExact(new Decimal(100), netA, netB);
  const [shareA, shareB] = splitExact(total, netA, netB);

  let paid: Record<PersonId, Decimal>;
  if (input.payment.mode === 'partial') {
    paid = { cobal: dec(input.payment.paidCobal), clari: dec(input.payment.paidClari) };
    if (!paid.cobal.plus(paid.clari).eq(total)) {
      throw new CalcError('Lo que pagó cada uno tiene que sumar el total de expensas.');
    }
  } else {
    paid = {
      cobal: input.payment.payer === 'cobal' ? total : new Decimal(0),
      clari: input.payment.payer === 'clari' ? total : new Decimal(0),
    };
  }
  const transfer = settle({ cobal: shareA, clari: shareB }, paid);

  // Controles internos: si algo no cierra, preferimos fallar a mostrar un número incorrecto.
  if (!pctA.plus(pctB).eq(100)) throw new CalcError('Control interno: los porcentajes no suman 100%.');
  if (!shareA.plus(shareB).eq(total)) throw new CalcError('Control interno: las partes no suman el total.');

  return {
    rate: rate.toFixed(),
    expensasTotal: total.toFixed(),
    cobal,
    clari,
    combinedNet: combined.toFixed(),
    pctCobal: pctA.toFixed(2),
    pctClari: pctB.toFixed(2),
    pctCobalExact: pctExactA.toFixed(),
    pctClariExact: pctExactB.toFixed(),
    shareCobal: shareA.toFixed(2),
    shareClari: shareB.toFixed(2),
    transfer,
  };
}
