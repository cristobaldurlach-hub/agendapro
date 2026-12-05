import { newId } from './id';
import type { Item, MonthInput, PersonData } from './types';

const it = (label: string, amount: string, currency: 'ARS' | 'USD', kind?: Item['kind']): Item => ({
  id: newId(), label, amount, currency, ...(kind ? { kind } : {}),
});

/** Plantilla vacía con los conceptos fijos de cada persona. */
export function emptyCobal(): PersonData {
  return {
    incomes: [it('Sueldo en pesos', '', 'ARS', 'sueldo'), it('Sueldo en dólares', '', 'USD', 'sueldo')],
    expenses: [],
  };
}
export function emptyClari(): PersonData {
  return {
    incomes: [
      it('Sueldo en pesos', '', 'ARS', 'sueldo'),
      it('Sueldo en dólares', '', 'USD', 'sueldo'),
      it('Baulera', '', 'ARS', 'baulera'),
      it('Cochera', '', 'ARS', 'cochera'),
    ],
    expenses: [],
  };
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function emptyInput(year: number, month: number): MonthInput {
  return {
    year, month,
    rate: { value: '', date: today(), source: 'manual' },
    expensasTotal: '',
    payment: { mode: 'full', payer: '' },
    cobal: emptyCobal(),
    clari: emptyClari(),
  };
}

/** Datos de prueba obligatorios (prueba de aceptación). */
export function sampleInput(): MonthInput {
  return {
    year: 2026,
    month: 12,
    rate: { value: '1651.76', date: '2026-12-05', source: 'manual' },
    expensasTotal: '340777.19',
    payment: { mode: 'full', payer: 'cobal' },
    cobal: {
      incomes: [it('Sueldo en pesos', '', 'ARS', 'sueldo'), it('Sueldo en dólares', '2300', 'USD', 'sueldo')],
      expenses: [it('Edenor', '27611.84', 'ARS'), it('Netflix', '5.68', 'USD'), it('Apple', '6.99', 'USD')],
    },
    clari: {
      incomes: [
        it('Sueldo en pesos', '1800000', 'ARS', 'sueldo'),
        it('Sueldo en dólares', '770', 'USD', 'sueldo'),
        it('Baulera', '110000', 'ARS', 'baulera'),
        it('Cochera', '123210', 'ARS', 'cochera'),
      ],
      expenses: [it('Gasto individual', '88226', 'ARS')],
    },
  };
}

/** Copia profunda con ids nuevos (para duplicar sin tocar el original). */
export function cloneInput(src: MonthInput, year: number, month: number): MonthInput {
  const cp = (p: PersonData): PersonData => ({
    incomes: p.incomes.map((i) => ({ ...i, id: newId() })),
    expenses: p.expenses.map((i) => ({ ...i, id: newId() })),
  });
  return {
    year, month,
    rate: { value: src.rate.value, date: today(), source: 'manual' },
    expensasTotal: src.expensasTotal,
    payment: { ...src.payment },
    cobal: cp(src.cobal),
    clari: cp(src.clari),
  };
}

export function nextMonth(year: number, month: number): { year: number; month: number } {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}
