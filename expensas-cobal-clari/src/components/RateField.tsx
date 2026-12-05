import { useState } from 'react';
import { ars, parseAmount } from '../lib/money';
import { fetchMepRate, formatDate, formatDateTime, type FetchedRate } from '../lib/rate';
import type { RateInfo } from '../lib/types';
import { MoneyInput } from './MoneyInput';

interface Props {
  rate: RateInfo;
  onChange: (r: RateInfo) => void;
  invalid?: boolean;
}

export function RateField({ rate, onChange, invalid }: Props) {
  const [loading, setLoading] = useState(false);
  const [found, setFound] = useState<FetchedRate | null>(null);
  const [err, setErr] = useState('');

  const consult = async () => {
    setErr(''); setFound(null); setLoading(true);
    try { setFound(await fetchMepRate()); } catch (e) { setErr((e as Error).message); } finally { setLoading(false); }
  };
  const accept = () => {
    if (!found) return;
    const p = parseAmount(found.compra.replace('.', ','));
    onChange({
      value: p.ok ? p.value : found.compra,
      date: found.updatedAt.slice(0, 10),
      source: 'api',
      sourceName: found.source,
      sourceUpdatedAt: found.updatedAt,
    });
    setFound(null);
  };

  return (
    <section className="card" aria-labelledby="h-rate">
      <h2 id="h-rate" className="card__title">Cotización dólar MEP <span className="muted small">(compra)</span></h2>
      <div className="row2">
        <MoneyInput label="Pesos por cada dólar" value={rate.value} testId="rate" invalid={invalid}
          onChange={(v) => onChange({ ...rate, value: v, source: 'manual', sourceName: undefined, sourceUpdatedAt: undefined })} />
        <div className="field">
          <label htmlFor="rate-date">Fecha de la cotización</label>
          <input id="rate-date" type="date" value={rate.date} onChange={(e) => onChange({ ...rate, date: e.target.value })} />
        </div>
      </div>
      <p className="small muted">
        {rate.value ? <>Usando <strong>{ars(rate.value)}</strong> por dólar · {formatDate(rate.date)} · </> : null}
        {rate.source === 'api' && rate.sourceName ? `Fuente: ${rate.sourceName}, dato del ${formatDateTime(rate.sourceUpdatedAt || '')}` : 'Cargada a mano'}
      </p>
      <button type="button" className="btn btn--ghost" onClick={consult} disabled={loading}>
        {loading ? 'Consultando…' : '↻ Consultar cotización en internet'}
      </button>
      {err && <p className="notice notice--warn" role="alert">{err}</p>}
      {found && (
        <div className="notice" role="dialog" aria-label="Cotización encontrada">
          <p><strong>Dólar MEP compra: {ars(found.compra)}</strong>{found.venta && <> (venta {ars(found.venta)})</>}</p>
          <p className="small">Fuente: {found.source}<br />Dato del {formatDateTime(found.updatedAt)}</p>
          {rate.value && <p className="small">Valor actual cargado: {ars(rate.value)}. Si aceptás, se reemplaza.</p>}
          <div className="btn-row">
            <button type="button" className="btn btn--primary" onClick={accept}>Usar esta cotización</button>
            <button type="button" className="btn btn--ghost" onClick={() => setFound(null)}>No, mantener la mía</button>
          </div>
        </div>
      )}
    </section>
  );
}
