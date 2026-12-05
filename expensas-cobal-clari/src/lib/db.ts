import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Draft, MonthRecord } from './types';

/**
 * Almacenamiento local con IndexedDB (queda en el dispositivo, no se sube a ningún lado).
 * - months: historial de meses guardados.
 * - kv: borrador actual y preferencias.
 */
interface ExpensasDB extends DBSchema {
  months: { key: string; value: MonthRecord; indexes: { byPeriod: [number, number] } };
  kv: { key: string; value: unknown };
}

const DB_NAME = 'expensas-cobal-clari';
const DB_VERSION = 1;
let dbPromise: Promise<IDBPDatabase<ExpensasDB>> | null = null;

function db() {
  if (!dbPromise) {
    dbPromise = openDB<ExpensasDB>(DB_NAME, DB_VERSION, {
      upgrade(d) {
        const months = d.createObjectStore('months', { keyPath: 'id' });
        months.createIndex('byPeriod', ['year', 'month']);
        d.createObjectStore('kv');
      },
    });
  }
  return dbPromise;
}

/** Copia profunda para que nunca se compartan referencias entre meses. */
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export async function listMonths(): Promise<MonthRecord[]> {
  const all = await (await db()).getAll('months');
  return all.sort((a, b) => b.year - a.year || b.month - a.month);
}

export async function getMonth(id: string): Promise<MonthRecord | undefined> {
  return (await db()).get('months', id);
}

export async function findByPeriod(year: number, month: number): Promise<MonthRecord | undefined> {
  return (await db()).getFromIndex('months', 'byPeriod', [year, month]);
}

export async function putMonth(rec: MonthRecord): Promise<void> {
  await (await db()).put('months', clone(rec));
}

export async function deleteMonth(id: string): Promise<void> {
  await (await db()).delete('months', id);
}

export async function clearMonths(): Promise<void> {
  await (await db()).clear('months');
}

export async function getDraft(): Promise<Draft | undefined> {
  return (await (await db()).get('kv', 'draft')) as Draft | undefined;
}

export async function saveDraft(d: Draft): Promise<void> {
  await (await db()).put('kv', clone(d), 'draft');
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  return (await (await db()).get('kv', 'setting:' + key)) as T | undefined;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await (await db()).put('kv', value, 'setting:' + key);
}

/** Pide al navegador que no borre los datos aunque falte espacio. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch { /* sin soporte */ }
  return false;
}

/** Solo para pruebas. */
export function _resetConnection() {
  dbPromise = null;
}
