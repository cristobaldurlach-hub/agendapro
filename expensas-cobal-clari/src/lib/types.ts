// Modelo de datos de la app. Todos los importes se guardan como texto
// en formato "1234.56" (punto decimal) para no perder precisión.

export type Currency = 'ARS' | 'USD';
export type PersonId = 'cobal' | 'clari';

/** Tipo de ingreso: sirve para agrupar el desglose (sueldo, baulera, cochera, otros). */
export type IncomeKind = 'sueldo' | 'baulera' | 'cochera' | 'otro';

export interface Item {
  id: string;
  label: string;
  /** Importe en formato canónico "1234.56". Vacío = 0. */
  amount: string;
  currency: Currency;
  /** Solo para ingresos. */
  kind?: IncomeKind;
}

export interface PersonData {
  incomes: Item[];
  expenses: Item[];
}

export interface RateInfo {
  /** Pesos por cada dólar (MEP compra). */
  value: string;
  /** Fecha de la cotización (AAAA-MM-DD). */
  date: string;
  source: 'manual' | 'api';
  /** Si vino de internet: nombre de la fuente y hora del dato. */
  sourceName?: string;
  sourceUpdatedAt?: string;
}

/**
 * Cómo se pagaron las expensas.
 * - 'full': una sola persona pagó el 100% (modo actual).
 * - 'partial': ambos pagaron una parte (preparado para el futuro).
 */
export interface PaymentInfo {
  mode: 'full' | 'partial';
  payer: PersonId | '';
  paidCobal?: string;
  paidClari?: string;
}

/** Datos que se cargan en la pantalla principal (borrador o mes guardado). */
export interface MonthInput {
  year: number;
  month: number; // 1-12
  rate: RateInfo;
  expensasTotal: string;
  payment: PaymentInfo;
  cobal: PersonData;
  clari: PersonData;
}

export interface PersonSummary {
  incomeByKind: Record<IncomeKind, { ars: string; usd: string; usdToArs: string; total: string }>;
  incomesArs: string;
  incomesUsd: string;
  incomesUsdToArs: string;
  totalIncomes: string;
  expensesArs: string;
  expensesUsd: string;
  expensesUsdToArs: string;
  totalExpenses: string;
  net: string;
}

export interface CalcResult {
  rate: string;
  expensasTotal: string;
  cobal: PersonSummary;
  clari: PersonSummary;
  combinedNet: string;
  /** Porcentajes con 2 decimales, suman exactamente 100. */
  pctCobal: string;
  pctClari: string;
  /** Porcentajes con precisión completa (para auditoría). */
  pctCobalExact: string;
  pctClariExact: string;
  /** Partes con 2 decimales, suman exactamente el total. */
  shareCobal: string;
  shareClari: string;
  transfer: { from: PersonId; to: PersonId; amount: string } | null;
}

/** Un mes guardado en el historial. */
export interface MonthRecord extends MonthInput {
  id: string;
  result: CalcResult;
  createdAt: string;
  updatedAt: string;
}

export interface Draft {
  input: MonthInput;
  /** Si se está editando un mes guardado, su id. */
  editingId?: string;
}
