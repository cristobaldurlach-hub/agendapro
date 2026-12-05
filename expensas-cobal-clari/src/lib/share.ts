import { ars, monthLabel, pct } from './money';
import type { CalcResult, MonthInput } from './types';

const NAME = { cobal: 'Cobal', clari: 'Clari' } as const;

export function transferSentence(r: CalcResult): string {
  if (!r.transfer) return 'No hay transferencias pendientes: cada uno pagó su parte.';
  return `${NAME[r.transfer.from]} debe transferir a ${NAME[r.transfer.to]} ${ars(r.transfer.amount, false)}.`;
}

/** Texto listo para WhatsApp, generado con los datos reales del cálculo. */
export function buildSummary(input: MonthInput, r: CalcResult): string {
  const lines = [
    `EXPENSAS - ${monthLabel(input.year, input.month).toUpperCase()}`,
    '',
    `Cotización MEP: ${ars(r.rate, false)}`,
    '',
    'COBAL',
    `Ingresos netos: ${ars(r.cobal.net, false)}`,
    `Participación: ${pct(r.pctCobal)}`,
    `Parte de expensas: ${ars(r.shareCobal, false)}`,
    '',
    'CLARI',
    `Ingresos netos: ${ars(r.clari.net, false)}`,
    `Participación: ${pct(r.pctClari)}`,
    `Parte de expensas: ${ars(r.shareClari, false)}`,
    '',
    `TOTAL EXPENSAS: ${ars(r.expensasTotal, false)}`,
    '',
  ];
  if (input.payment.mode === 'full' && input.payment.payer) {
    lines.push(`${NAME[input.payment.payer]} pagó el 100%.`, '');
  } else if (input.payment.mode === 'partial') {
    lines.push(`Cobal pagó ${ars(input.payment.paidCobal || '0', false)} y Clari pagó ${ars(input.payment.paidClari || '0', false)}.`, '');
  }
  lines.push('TRANSFERENCIA:', transferSentence(r));
  return lines.join('\n');
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** Usa el menú nativo de compartir del celular; si no existe, abre WhatsApp con el texto. */
export async function shareText(text: string): Promise<'shared' | 'whatsapp' | 'cancelled'> {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  return 'whatsapp';
}
