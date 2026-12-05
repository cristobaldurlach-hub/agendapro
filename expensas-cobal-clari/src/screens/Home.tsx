import { useState } from 'react';
import { calculate, validateInput, CalcError, type ValidationIssue } from '../lib/calc';
import { monthLabel } from '../lib/money';
import type { CalcResult, Draft, MonthInput, PersonId } from '../lib/types';
import { MonthPicker } from '../components/MonthPicker';
import { RateField } from '../components/RateField';
import { PersonSection } from '../components/PersonSection';
import { MoneyInput } from '../components/MoneyInput';
import { ResultsView } from '../components/ResultsView';

interface Props {
  draft: Draft;
  setInput: (i: MonthInput) => void;
  onSave: (input: MonthInput, result: CalcResult) => Promise<boolean>;
  onNewFromLast: () => void;
  onNewEmpty: () => void;
  onCancelEdit: () => void;
  editingLabel?: string;
}

export function Home({ draft, setInput, onSave, onNewFromLast, onNewEmpty, onCancelEdit, editingLabel }: Props) {
  const input = draft.input;
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CalcResult | null>(null);
  const [saving, setSaving] = useState(false);
  const bad = (f: string) => issues.some((i) => i.field === f);
  const set = (patch: Partial<MonthInput>) => setInput({ ...input, ...patch });

  const run = () => {
    setError('');
    const v = validateInput(input);
    setIssues(v);
    if (v.length) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    try {
      setResult(calculate(input));
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError(e instanceof CalcError ? e.message : 'Error inesperado al calcular.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (result) {
    return (
      <main className="screen">
        <div className="topbar">
          <button className="btn btn--link" onClick={() => setResult(null)}>← Volver a editar</button>
        </div>
        <ResultsView input={input} result={result}>
          <div className="btn-row btn-row--wide">
            <button className="btn btn--dark" disabled={saving} data-testid="save"
              onClick={async () => { setSaving(true); await onSave(input, result); setSaving(false); }}>
              {draft.editingId ? 'Guardar cambios en el historial' : 'Guardar en historial'}
            </button>
          </div>
        </ResultsView>
      </main>
    );
  }

  return (
    <main className="screen">
      <header className="page-head">
        <h1>Expensas</h1>
        <p className="muted">{monthLabel(input.year, input.month)}</p>
      </header>

      {draft.editingId && (
        <div className="notice notice--edit">
          Estás editando <strong>{editingLabel}</strong> del historial.
          <button className="btn btn--link" onClick={onCancelEdit}>Salir de la edición</button>
        </div>
      )}

      <div className="quick">
        <button className="chip" onClick={onNewFromLast}>⧉ Nuevo mes a partir del último</button>
        <button className="chip" onClick={onNewEmpty}>＋ Mes vacío</button>
      </div>

      {(issues.length > 0 || error) && (
        <div className="notice notice--error" role="alert">
          <strong>Antes de calcular, revisá:</strong>
          <ul>
            {issues.map((i, n) => <li key={n}>{i.message}</li>)}
            {error && <li>{error}</li>}
          </ul>
        </div>
      )}

      <section className="card">
        <h2 className="card__title">1. Mes</h2>
        <MonthPicker year={input.year} month={input.month} onChange={(year, month) => set({ year, month })} />
      </section>

      <RateField rate={input.rate} invalid={bad('rate')} onChange={(rate) => set({ rate })} />

      <PersonSection person="cobal" data={input.cobal} rate={input.rate.value} onChange={(cobal) => set({ cobal })} />
      <PersonSection person="clari" data={input.clari} rate={input.rate.value} onChange={(clari) => set({ clari })} />

      <section className="card">
        <h2 className="card__title">Expensas del mes</h2>
        <MoneyInput label="Total de expensas" value={input.expensasTotal} testId="expensas" invalid={bad('expensas')}
          onChange={(expensasTotal) => set({ expensasTotal })} />
        <div className="field">
          <span className="label" id="payer-label">¿Quién pagó el 100%?</span>
          <div className={'seg seg--big' + (bad('payer') ? ' seg--error' : '')} role="radiogroup" aria-labelledby="payer-label">
            {(['cobal', 'clari'] as PersonId[]).map((p) => (
              <button key={p} type="button" role="radio" aria-checked={input.payment.payer === p}
                className={`${input.payment.payer === p ? 'on' : ''} seg--${p}`}
                onClick={() => set({ payment: { mode: 'full', payer: p } })}>
                {p === 'cobal' ? 'Cobal' : 'Clari'}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="sticky-cta">
        <button className="btn btn--primary btn--xl" onClick={run} data-testid="calc">Calcular expensas</button>
      </div>
    </main>
  );
}
