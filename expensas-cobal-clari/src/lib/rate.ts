/**
 * Consulta opcional de la cotización del dólar MEP (llamado "bolsa").
 * Fuente: DolarApi.com (datos públicos de cotizaciones en Argentina).
 * Nunca reemplaza el valor cargado: la pantalla pide aceptar o rechazar.
 */
export const RATE_SOURCE_NAME = 'DolarApi.com (dólar MEP / bolsa)';
export const RATE_SOURCE_URL = 'https://dolarapi.com/v1/dolares/bolsa';

export interface FetchedRate {
  compra: string;
  venta: string;
  updatedAt: string; // ISO
  source: string;
}

export async function fetchMepRate(timeoutMs = 8000): Promise<FetchedRate> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Sin conexión a internet. Podés cargar la cotización a mano.');
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(RATE_SOURCE_URL, { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`La fuente respondió con error (${res.status}).`);
    const j = await res.json();
    const compra = Number(j.compra);
    const venta = Number(j.venta);
    if (!Number.isFinite(compra) || compra <= 0) throw new Error('La fuente devolvió un dato inválido.');
    return {
      compra: String(compra),
      venta: Number.isFinite(venta) ? String(venta) : '',
      updatedAt: typeof j.fechaActualizacion === 'string' ? j.fechaActualizacion : new Date().toISOString(),
      source: RATE_SOURCE_NAME,
    };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('La consulta tardó demasiado. Cargá la cotización a mano.');
    if (e instanceof TypeError) throw new Error('No se pudo conectar con la fuente. Cargá la cotización a mano.');
    throw e;
  } finally {
    clearTimeout(t);
  }
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())} hs`;
}

export function formatDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : isoDate;
}
