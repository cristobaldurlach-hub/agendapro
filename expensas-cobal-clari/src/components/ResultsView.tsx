import { useState } from 'react';
import { ars, monthLabel, money, pct, usd, dec } from '../lib/money';
import { formatDate } from '../lib/rate';
import { buildSummary, copyText, shareText } from '../lib/share';
import type { CalcResult, Item, MonthInput, PersonId, PersonSummary } from '../lib/types';

const NAME = { cobal: 'Cobal', clari: 'Clari' } as const;

function Row({ label, value, strong, sub }: { label: string; value: string; strong?: boolean; sub?: string }) {
  return (
    <div className={'r-row' + (strong ? ' r-row--strong' : '')}>
      <span>{label}{sub && <span className="muted small"> · {sub}</span>}</span>
      <span className="num">{value}</span>
    </div>
  );
}

function ItemsDetail({ items, currency, rate }: { items: Item[]; currency: 'ARS' | 'USD'; rate: string }) {
  const list = items.filter((i) => i.currency === currency && dec(i.amount).gt(0));
  if (!list.length) return <Row label={currency === 'ARS' ? 'Sin gastos en pesos' : 'Sin gastos en dólares'} value={ars('0')} />;
  return (
    <>
      {list.map((i) => (
        <Row key={i.id} label={i.label || 'Sin nombre'}
          sub={currency === 'USD' ? `${usd(i.amount)} × ${ars(rate)}` : undefined}
          value={ars(currency === 'USD' ? dec(i.amount).mul(rate) : i.amount)} />
      ))}
    </>
  );
}

function PersonBlock({ id, input, s, rate }: { id: PersonId; input: MonthInput; s: PersonSummary; rate: string }) {
  const k = s.incomeByKind;
  const otherItems = input[id].incomes.filter((i) => (i.kind ?? 'otro') === 'otro' && dec(i.amount).gt(0));
  return (
    <section className={`card person--${id}`}>
      <h3 className="r-title"><span className="avatar" aria-hidden>{NAME[id][0]}</span>{NAME[id]}</h3>
      <h4 className="sub">Ingresos</h4>
      <Row label="Sueldo en pesos" value={ars(k.sueldo.ars)} />
      <Row label="Sueldo en dólares convertido" sub={`${usd(k.sueldo.usd)} × ${ars(rate)}`} value={ars(k.sueldo.usdToArs)} />
      {id === 'clari' && <Row label="Ingreso por baulera" value={ars(k.baulera.total)} />}
      {id === 'clari' && <Row label="Ingreso por cochera" value={ars(k.cochera.total)} />}
      {id === 'cobal' && (dec(k.baulera.total).gt(0) || dec(k.cochera.total).gt(0)) && (
        <Row label="Baulera / cochera" value={ars(dec(k.baulera.total).plus(k.cochera.total))} />
      )}
      <Row label="Otros ingresos" value={ars(k.otro.total)} />
      {otherItems.map((i) => (
        <Row key={i.id} label={`  · ${i.label || 'Sin nombre'}`} sub={i.currency === 'USD' ? usd(i.amount) : undefined}
          value={ars(i.currency === 'USD' ? dec(i.amount).mul(rate) : i.amount)} />
      ))}
      <Row label="Total de ingresos" value={ars(s.totalIncomes)} strong />
      <h4 className="sub">Gastos en pesos</h4>
      <ItemsDetail items={input[id].expenses} currency="ARS" rate={rate} />
      <h4 className="sub">Gastos en dólares (convertidos)</h4>
      <ItemsDetail items={input[id].expenses} currency="USD" rate={rate} />
      <Row label="Total de gastos" value={ars(s.totalExpenses)} strong />
      <div className="r-net">
        <span>Ingresos netos</span>
        <span className="num" data-testid={`net-${id}`}>{ars(s.net)}</span>
      </div>
      <p className="small muted formula">
        {ars(s.incomesArs)} + {usd(s.incomesUsd)}×{ars(rate)} − {ars(s.expensesArs)} − {usd(s.expensesUsd)}×{ars(rate)}
      </p>
    </section>
  );
}

interface Props {
  input: MonthInput;
  result: CalcResult;
  children?: React.ReactNode; // botones extra (guardar, editar, etc.)
}

export function ResultsView({ input, result: r, children }: Props) {
  const [msg, setMsg] = useState('');
  const summary = buildSummary(input, r);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 2500); };

  return (
    <div className="results">
      <section className="hero" data-testid="transfer">
        <p className="hero__kicker">{monthLabel(input.year, input.month)} · Transferencia</p>
        {r.transfer ? (
          <>
            <p className="hero__who">{NAME[r.transfer.from]} le debe transferir a {NAME[r.transfer.to]}</p>
            <p className="hero__amount num">{ars(r.transfer.amount)}</p>
          </>
        ) : (
          <p className="hero__who">No hay transferencias: cada uno pagó exactamente su parte.</p>
        )}
        <p className="hero__foot">
          {input.payment.mode === 'full' && input.payment.payer
            ? `${NAME[input.payment.payer]} pagó el total de ${ars(r.expensasTotal)}`
            : `Cobal pagó ${ars(input.payment.paidCobal || '0')} · Clari pagó ${ars(input.payment.paidClari || '0')}`}
        </p>
      </section>

      <div className="btn-row btn-row--wide">
        <button className="btn btn--primary" onClick={async () => { const s = await shareText(summary); if (s === 'whatsapp') flash('Abriendo WhatsApp…'); }}>
          Compartir resumen
        </button>
        <button className="btn btn--ghost" onClick={async () => flash((await copyText(summary)) ? 'Resumen copiado ✓' : 'No se pudo copiar')}>
          Copiar resumen
        </button>
      </div>
      {msg && <p className="toast" role="status">{msg}</p>}
      {children}

      <section className="card">
        <h3 className="r-title">Distribución de expensas</h3>
        <div className="split" aria-hidden>
          <div className="split__a" style={{ width: `${r.pctCobal}%` }} />
          <div className="split__b" style={{ width: `${r.pctClari}%` }} />
        </div>
        <div className="split__legend small">
          <span><i className="dot dot--cobal" />Cobal {pct(r.pctCobal)}</span>
          <span><i className="dot dot--clari" />Clari {pct(r.pctClari)}</span>
        </div>
        <Row label="Ingresos netos combinados" value={ars(r.combinedNet)} />
        <Row label="Participación de Cobal" value={pct(r.pctCobal)} />
        <Row label="Participación de Clari" value={pct(r.pctClari)} />
        <Row label="Expensas que le tocan a Cobal" value={ars(r.shareCobal)} strong />
        <Row label="Expensas que le tocan a Clari" value={ars(r.shareClari)} strong />
        <Row label="Total de expensas" value={ars(r.expensasTotal)} />
        <Row label="Quién pagó el total" value={input.payment.mode === 'full' && input.payment.payer ? NAME[input.payment.payer] : 'Ambos (parcial)'} />
        <Row label="Transferencia" value={r.transfer ? `${NAME[r.transfer.from]} → ${NAME[r.transfer.to]} ${ars(r.transfer.amount)}` : 'No hay'} strong />
      </section>

      <section className="card">
        <h3 className="r-title">Información general</h3>
        <Row label="Mes" value={monthLabel(input.year, input.month)} />
        <Row label="Cotización MEP usada" value={ars(r.rate)} />
        <Row label="Fecha de la cotización" value={formatDate(input.rate.date)} />
        {input.rate.source === 'api' && input.rate.sourceName && <Row label="Fuente" value={input.rate.sourceName} />}
        <Row label="Total de expensas" value={money(r.expensasTotal, 'ARS')} />
      </section>

      <PersonBlock id="cobal" input={input} s={r.cobal} rate={r.rate} />
      <PersonBlock id="clari" input={input} s={r.clari} rate={r.rate} />

      <details className="card">
        <summary>Ver texto del resumen</summary>
        <pre className="summary-text">{summary}</pre>
      </details>
    </div>
  );
}
