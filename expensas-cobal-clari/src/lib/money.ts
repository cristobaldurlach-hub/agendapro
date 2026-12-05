import Decimal from 'decimal.js';

Decimal.set({ precision: 50, rounding: Decimal.ROUND_HALF_UP });
export { Decimal };

export const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export function monthLabel(year: number, month: number): string {
  return `${MONTHS[month - 1]} ${year}`;
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** Convierte un importe canónico ("1234.56" o "") a Decimal. Vacío = 0. */
export function dec(value: string | undefined | null): Decimal {
  if (value === undefined || value === null || value.trim() === '') return new Decimal(0);
  return new Decimal(value);
}

export type ParseResult = { ok: true; value: string } | { ok: false; error: string };

/**
 * Interpreta lo que escribe el usuario en formato argentino o con punto decimal.
 * "1.800.000" -> 1800000 · "27.611,84" -> 27611.84 · "5.68" -> 5.68 · "1651,76" -> 1651.76
 * Vacío -> "" (se toma como cero).
 */
export function parseAmount(raw: string): ParseResult {
  let s = raw.replace(/\s|\$|USD|US\$|ARS/gi, '');
  if (s === '') return { ok: true, value: '' };
  if (s.startsWith('-')) return { ok: false, error: 'No se permiten importes negativos' };
  if (!/^[0-9.,]+$/.test(s)) return { ok: false, error: 'Usá solo números, puntos y comas' };
  const commas = (s.match(/,/g) || []).length;
  const dots = (s.match(/\./g) || []).length;
  if (commas > 1) return { ok: false, error: 'Número inválido (más de una coma)' };
  if (commas === 1) {
    // Formato argentino: punto = miles, coma = decimales.
    const [int, frac] = s.split(',');
    if (dots > 0 && !/^\d{1,3}(\.\d{3})+$/.test(int)) return { ok: false, error: 'Revisá los puntos de miles' };
    s = int.replace(/\./g, '') + '.' + frac;
  } else if (dots > 1) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return { ok: false, error: 'Revisá los puntos de miles' };
    s = s.replace(/\./g, '');
  } else if (dots === 1) {
    // Un solo punto: si le siguen exactamente 3 dígitos es separador de miles ("110.000"),
    // si no, es decimal ("5.68", "1651.76").
    const [int, frac] = s.split('.');
    if (frac.length === 3 && int.length >= 1 && int.length <= 3 && int !== '0') s = int + frac;
  }
  if (s.startsWith('.')) s = '0' + s;
  if (s.endsWith('.')) s = s.slice(0, -1);
  if (!/^\d+(\.\d+)?$/.test(s)) return { ok: false, error: 'Número inválido' };
  const d = new Decimal(s);
  return { ok: true, value: d.toFixed() };
}

/** Agrega puntos de miles y coma decimal, con N decimales (redondeo al presentar). */
export function formatNumber(value: string | Decimal, decimals = 2): string {
  const d = value instanceof Decimal ? value : dec(value);
  const fixed = d.toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toFixed(decimals);
  const negative = fixed.startsWith('-');
  const [int, frac] = (negative ? fixed.slice(1) : fixed).split('.');
  const withDots = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (negative ? '-' : '') + withDots + (frac !== undefined ? ',' + frac : '');
}

/** "$ 1.234.567,89" */
export function ars(value: string | Decimal, space = true): string {
  return (space ? '$ ' : '$') + formatNumber(value, 2);
}

/** "USD 2.300,00" */
export function usd(value: string | Decimal): string {
  return 'USD ' + formatNumber(value, 2);
}

export function money(value: string | Decimal, currency: 'ARS' | 'USD'): string {
  return currency === 'ARS' ? ars(value) : usd(value);
}

/** "53,83%" */
export function pct(value: string | Decimal): string {
  return formatNumber(value, 2) + '%';
}

/** Para mostrar en un campo mientras no se edita: sin decimales si es entero. */
export function formatInput(value: string): string {
  if (!value) return '';
  const d = dec(value);
  const decimals = d.decimalPlaces();
  return formatNumber(d, Math.max(decimals, d.isInteger() ? 0 : 2));
}
