import { calculate } from './calc';
import type { Item, MonthRecord, PersonData } from './types';

export const BACKUP_APP = 'expensas-cobal-clari';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  months: MonthRecord[];
}

export function buildBackup(months: MonthRecord[]): BackupFile {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), months };
}

export function backupFileName(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `expensas-cobal-clari-backup-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

const isAmount = (v: unknown) => typeof v === 'string' && (v === '' || /^\d+(\.\d+)?$/.test(v));
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function checkItem(v: unknown, where: string, income: boolean): string | null {
  if (!isObj(v)) return `${where}: concepto inválido`;
  if (typeof v.id !== 'string' || !v.id) return `${where}: concepto sin id`;
  if (typeof v.label !== 'string') return `${where}: concepto sin nombre`;
  if (!isAmount(v.amount)) return `${where}: importe inválido en "${v.label}"`;
  if (v.currency !== 'ARS' && v.currency !== 'USD') return `${where}: moneda inválida en "${v.label}"`;
  if (income && v.kind !== undefined && !['sueldo', 'baulera', 'cochera', 'otro'].includes(v.kind as string)) {
    return `${where}: tipo de ingreso inválido en "${v.label}"`;
  }
  return null;
}

function checkPerson(v: unknown, where: string): string | null {
  if (!isObj(v) || !Array.isArray(v.incomes) || !Array.isArray(v.expenses)) return `${where}: datos faltantes`;
  for (const i of v.incomes) { const e = checkItem(i, where, true); if (e) return e; }
  for (const i of v.expenses) { const e = checkItem(i, where, false); if (e) return e; }
  return null;
}

export type ImportResult = { ok: true; months: MonthRecord[] } | { ok: false; error: string };

/** Valida un archivo de copia de seguridad antes de incorporarlo. Recalcula cada mes para verificarlo. */
export function parseBackup(text: string): ImportResult {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'El archivo no es un JSON válido.' }; }
  if (!isObj(data) || data.app !== BACKUP_APP) return { ok: false, error: 'El archivo no es una copia de seguridad de Expensas Cobal & Clari.' };
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION) return { ok: false, error: 'La copia es de una versión más nueva de la app. Actualizá la app e intentá de nuevo.' };
  if (!Array.isArray(data.months)) return { ok: false, error: 'La copia no tiene meses.' };
  const out: MonthRecord[] = [];
  const periods = new Set<string>();
  for (let n = 0; n < data.months.length; n++) {
    const m = data.months[n];
    const where = `Registro ${n + 1}`;
    if (!isObj(m)) return { ok: false, error: `${where}: formato inválido` };
    if (typeof m.id !== 'string' || !m.id) return { ok: false, error: `${where}: falta el id` };
    if (!Number.isInteger(m.year) || (m.year as number) < 2000 || (m.year as number) > 2100) return { ok: false, error: `${where}: año inválido` };
    if (!Number.isInteger(m.month) || (m.month as number) < 1 || (m.month as number) > 12) return { ok: false, error: `${where}: mes inválido` };
    const key = `${m.year}-${m.month}`;
    if (periods.has(key)) return { ok: false, error: `${where}: el mes ${m.month}/${m.year} aparece repetido` };
    periods.add(key);
    if (!isObj(m.rate) || !isAmount(m.rate.value) || typeof m.rate.date !== 'string') return { ok: false, error: `${where}: cotización inválida` };
    if (!isAmount(m.expensasTotal)) return { ok: false, error: `${where}: total de expensas inválido` };
    if (!isObj(m.payment) || !['full', 'partial'].includes(m.payment.mode as string)) return { ok: false, error: `${where}: datos de pago inválidos` };
    const ec = checkPerson(m.cobal, `${where} (Cobal)`); if (ec) return { ok: false, error: ec };
    const ek = checkPerson(m.clari, `${where} (Clari)`); if (ek) return { ok: false, error: ek };
    const rec = m as unknown as MonthRecord;
    // Recalculamos con las reglas actuales: así el historial siempre es consistente.
    try {
      const result = calculate(rec);
      out.push({
        ...rec,
        cobal: rec.cobal as PersonData,
        clari: rec.clari as PersonData,
        result,
        createdAt: typeof m.createdAt === 'string' ? m.createdAt : new Date().toISOString(),
        updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : new Date().toISOString(),
      });
    } catch (e) {
      return { ok: false, error: `${where}: ${(e as Error).message}` };
    }
  }
  return { ok: true, months: out };
}

export type { Item };
