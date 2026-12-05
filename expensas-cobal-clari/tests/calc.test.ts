import { describe, expect, it } from 'vitest';
import { calculate, CalcError } from '../src/lib/calc';
import { ars, parseAmount, pct, usd } from '../src/lib/money';
import { cloneInput, emptyInput, sampleInput } from '../src/lib/sample';
import { buildSummary } from '../src/lib/share';
import { buildBackup, parseBackup } from '../src/lib/backup';
import type { MonthRecord } from '../src/lib/types';

describe('prueba de aceptación (datos de ejemplo)', () => {
  const input = sampleInput();
  const r = calculate(input);
  it('ingresos netos', () => {
    expect(ars(r.cobal.net)).toBe('$ 3.750.508,36');
    expect(ars(r.clari.net)).toBe('$ 3.216.839,20');
    expect(r.cobal.net).toBe('3750508.3608');
    expect(r.clari.net).toBe('3216839.2');
  });
  it('baulera y cochera suman a ingresos de Clari', () => {
    expect(r.clari.incomeByKind.baulera.total).toBe('110000');
    expect(r.clari.incomeByKind.cochera.total).toBe('123210');
    expect(r.clari.totalIncomes).toBe('3305065.2');
  });
  it('porcentajes suman 100', () => {
    expect(pct(r.pctCobal)).toBe('53,83%');
    expect(pct(r.pctClari)).toBe('46,17%');
  });
  it('partes de expensas cierran con el total', () => {
    expect(ars(r.shareCobal)).toBe('$ 183.439,64');
    expect(ars(r.shareClari)).toBe('$ 157.337,55');
    expect(Number(r.shareCobal) * 100 + Number(r.shareClari) * 100).toBe(34077719);
  });
  it('transferencia', () => {
    expect(r.transfer).toEqual({ from: 'clari', to: 'cobal', amount: '157337.55' });
    const clariPaid = calculate({ ...input, payment: { mode: 'full', payer: 'clari' } });
    expect(clariPaid.transfer).toEqual({ from: 'cobal', to: 'clari', amount: '183439.64' });
  });
  it('pagos parciales exactos = sin transferencia', () => {
    const p = calculate({ ...input, payment: { mode: 'partial', payer: '', paidCobal: '183439.64', paidClari: '157337.55' } });
    expect(p.transfer).toBeNull();
  });
  it('resumen de WhatsApp', () => {
    const t = buildSummary(input, r);
    expect(t).toContain('EXPENSAS - DICIEMBRE 2026');
    expect(t).toContain('Cotización MEP: $1.651,76');
    expect(t).toContain('Parte de expensas: $183.439,64');
    expect(t).toContain('TOTAL EXPENSAS: $340.777,19');
    expect(t).toContain('Cobal pagó el 100%.');
    expect(t).toContain('Clari debe transferir a Cobal $157.337,55.');
  });
});

describe('cierre al centavo en muchos casos', () => {
  it('partes y porcentajes siempre suman exacto', () => {
    for (let n = 0; n < 500; n++) {
      const input = emptyInput(2026, 1);
      input.rate.value = (1000 + Math.random() * 1000).toFixed(2);
      input.expensasTotal = (Math.random() * 1000000).toFixed(2);
      input.payment.payer = 'cobal';
      input.cobal.incomes[0].amount = (1 + Math.random() * 5000000).toFixed(2);
      input.clari.incomes[1].amount = (Math.random() * 3000).toFixed(2);
      const r = calculate(input);
      expect(Math.round(Number(r.pctCobal) * 100 + Number(r.pctClari) * 100)).toBe(10000);
      expect(Math.round(Number(r.shareCobal) * 100 + Number(r.shareClari) * 100)).toBe(Math.round(Number(input.expensasTotal) * 100));
    }
  });
});

describe('validaciones', () => {
  it('rechaza cotización cero, sin pagador y neto combinado cero', () => {
    const i = emptyInput(2026, 1);
    expect(() => calculate(i)).toThrow(CalcError);
    i.rate.value = '0'; i.expensasTotal = '100'; i.payment.payer = 'cobal';
    expect(() => calculate(i)).toThrow(/cotización/);
    i.rate.value = '1000';
    expect(() => calculate(i)).toThrow(/cero o negativos/);
  });
});

describe('formato y lectura de números', () => {
  it('lee formato argentino', () => {
    expect(parseAmount('1.800.000')).toEqual({ ok: true, value: '1800000' });
    expect(parseAmount('27.611,84')).toEqual({ ok: true, value: '27611.84' });
    expect(parseAmount('5,68')).toEqual({ ok: true, value: '5.68' });
    expect(parseAmount('5.68')).toEqual({ ok: true, value: '5.68' });
    expect(parseAmount('1651.76')).toEqual({ ok: true, value: '1651.76' });
    expect(parseAmount('110.000')).toEqual({ ok: true, value: '110000' });
    expect(parseAmount('$ 340.777,19')).toEqual({ ok: true, value: '340777.19' });
    expect(parseAmount('')).toEqual({ ok: true, value: '' });
    expect(parseAmount('-5').ok).toBe(false);
    expect(parseAmount('abc').ok).toBe(false);
  });
  it('formatea', () => {
    expect(ars('1234567.891')).toBe('$ 1.234.567,89');
    expect(usd('2300')).toBe('USD 2.300,00');
  });
});

describe('duplicar y copias de seguridad', () => {
  it('duplicar no comparte datos con el original', () => {
    const a = sampleInput();
    const b = cloneInput(a, 2027, 1);
    b.cobal.expenses[0].amount = '1';
    expect(a.cobal.expenses[0].amount).toBe('27611.84');
    expect(b.cobal.expenses.length).toBe(a.cobal.expenses.length);
    expect(b.cobal.expenses[0].id).not.toBe(a.cobal.expenses[0].id);
  });
  it('backup ida y vuelta + rechaza archivos inválidos', () => {
    const input = sampleInput();
    const rec: MonthRecord = { ...input, id: 'x1', result: calculate(input), createdAt: 'a', updatedAt: 'b' };
    const res = parseBackup(JSON.stringify(buildBackup([rec])));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.months[0].result.shareClari).toBe('157337.55');
    expect(parseBackup('no json').ok).toBe(false);
    expect(parseBackup('{"app":"otra"}').ok).toBe(false);
    const bad = buildBackup([{ ...rec, expensasTotal: '-5' }]);
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
  });
});
