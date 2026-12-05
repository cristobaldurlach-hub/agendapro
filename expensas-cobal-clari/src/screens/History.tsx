import { useState } from 'react';
import { ars, monthLabel, pct } from '../lib/money';
import { transferSentence } from '../lib/share';
import type { MonthRecord } from '../lib/types';
import { ResultsView } from '../components/ResultsView';

interface Props {
  months: MonthRecord[];
  onEdit: (m: MonthRecord) => void;
  onDuplicate: (m: MonthRecord) => void;
  onDelete: (m: MonthRecord) => Promise<void>;
}

export function History({ months, onEdit, onDuplicate, onDelete }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = months.find((m) => m.id === openId);

  if (open) {
    return (
      <main className="screen">
        <div className="topbar"><button className="btn btn--link" onClick={() => setOpenId(null)}>← Historial</button></div>
        <ResultsView input={open} result={open.result}>
          <div className="btn-row btn-row--wide">
            <button className="btn btn--dark" onClick={() => onEdit(open)}>Editar este mes</button>
            <button className="btn btn--ghost" onClick={() => onDuplicate(open)}>Duplicar como mes nuevo</button>
            <button className="btn btn--danger" onClick={async () => {
              if (confirm(`¿Eliminar ${monthLabel(open.year, open.month)} del historial? No se puede deshacer.`)) {
                await onDelete(open); setOpenId(null);
              }
            }}>Eliminar</button>
          </div>
        </ResultsView>
      </main>
    );
  }

  return (
    <main className="screen">
      <header className="page-head"><h1>Historial</h1><p className="muted">{months.length} {months.length === 1 ? 'mes guardado' : 'meses guardados'}</p></header>
      {months.length > 0 && (
        <button className="btn btn--primary btn--block" onClick={() => onDuplicate(months[0])}>
          ⧉ Duplicar {monthLabel(months[0].year, months[0].month)} para el mes siguiente
        </button>
      )}
      {months.length === 0 && <div className="card empty">Todavía no guardaste ningún mes. Calculá las expensas en Inicio y tocá “Guardar en historial”.</div>}
      <ul className="hist">
        {months.map((m) => (
          <li key={m.id}>
            <button className="hist__item" onClick={() => { setOpenId(m.id); window.scrollTo({ top: 0 }); }} data-testid="history-item">
              <div className="hist__top">
                <strong>{monthLabel(m.year, m.month)}</strong>
                <span className="num">{ars(m.result.expensasTotal)}</span>
              </div>
              <div className="split split--thin" aria-hidden>
                <div className="split__a" style={{ width: `${m.result.pctCobal}%` }} />
                <div className="split__b" style={{ width: `${m.result.pctClari}%` }} />
              </div>
              <div className="hist__meta small">
                <span>Cobal {pct(m.result.pctCobal)} · Clari {pct(m.result.pctClari)}</span>
              </div>
              <div className="hist__transfer small">{transferSentence(m.result)}</div>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
