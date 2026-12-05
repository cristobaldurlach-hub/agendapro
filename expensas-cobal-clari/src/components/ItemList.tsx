import { newId } from '../lib/id';
import type { IncomeKind, Item } from '../lib/types';
import { MoneyInput } from './MoneyInput';

const KIND_LABEL: Record<IncomeKind, string> = { sueldo: 'Sueldo', baulera: 'Baulera', cochera: 'Cochera', otro: 'Otro ingreso' };

interface Props {
  items: Item[];
  onChange: (items: Item[]) => void;
  type: 'income' | 'expense';
  kinds?: IncomeKind[];
  person: string;
}

export function ItemList({ items, onChange, type, kinds = ['sueldo', 'otro'], person }: Props) {
  const update = (id: string, patch: Partial<Item>) => onChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const remove = (id: string) => {
    const it = items.find((i) => i.id === id);
    if (it && it.amount && !confirm(`¿Eliminar "${it.label || 'este concepto'}"?`)) return;
    onChange(items.filter((i) => i.id !== id));
  };
  const add = (currency: 'ARS' | 'USD') =>
    onChange([
      ...items,
      { id: newId(), label: '', amount: '', currency, ...(type === 'income' ? { kind: 'otro' as IncomeKind } : {}) },
    ]);

  return (
    <div className="items">
      {items.length === 0 && <p className="muted small">Sin {type === 'income' ? 'ingresos' : 'gastos'} cargados.</p>}
      {items.map((it) => (
        <div className="item" key={it.id} data-testid={`${person}-${type}-row`}>
          <div className="item__top">
            <input
              className="item__label"
              aria-label="Concepto"
              placeholder={type === 'income' ? 'Concepto (ej. Freelance)' : 'Concepto (ej. Edenor)'}
              value={it.label}
              onChange={(e) => update(it.id, { label: e.target.value })}
            />
            <button type="button" className="icon-btn" aria-label={`Eliminar ${it.label || 'concepto'}`} onClick={() => remove(it.id)}>
              ✕
            </button>
          </div>
          <div className="item__bottom">
            <div className="seg seg--sm" role="group" aria-label="Moneda">
              {(['ARS', 'USD'] as const).map((c) => (
                <button type="button" key={c} className={it.currency === c ? 'on' : ''} aria-pressed={it.currency === c}
                  onClick={() => update(it.id, { currency: c })}>
                  {c === 'ARS' ? '$' : 'USD'}
                </button>
              ))}
            </div>
            {type === 'income' && (
              <select aria-label="Tipo de ingreso" className="item__kind" value={it.kind ?? 'otro'}
                onChange={(e) => update(it.id, { kind: e.target.value as IncomeKind })}>
                {kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
              </select>
            )}
            <div className="item__amount">
              <MoneyInput value={it.amount} currency={it.currency} ariaLabel={`Importe ${it.label}`}
                testId={`${person}-${type}-${it.label}`} onChange={(v) => update(it.id, { amount: v })} />
            </div>
          </div>
        </div>
      ))}
      <div className="items__add">
        <button type="button" className="btn btn--ghost" onClick={() => add('ARS')}>+ {type === 'income' ? 'Ingreso' : 'Gasto'} en $</button>
        <button type="button" className="btn btn--ghost" onClick={() => add('USD')}>+ {type === 'income' ? 'Ingreso' : 'Gasto'} en USD</button>
      </div>
    </div>
  );
}
