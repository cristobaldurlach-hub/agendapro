import { Decimal, ars, dec } from '../lib/money';
import { summarizePerson } from '../lib/calc';
import type { IncomeKind, PersonData, PersonId } from '../lib/types';
import { ItemList } from './ItemList';

interface Props {
  person: PersonId;
  data: PersonData;
  rate: string;
  onChange: (d: PersonData) => void;
}

const NAME = { cobal: 'Cobal', clari: 'Clari' };
const KINDS: Record<PersonId, IncomeKind[]> = { cobal: ['sueldo', 'otro'], clari: ['sueldo', 'baulera', 'cochera', 'otro'] };

export function PersonSection({ person, data, rate, onChange }: Props) {
  const rateOk = /^\d+(\.\d+)?$/.test(rate) && dec(rate).gt(0);
  const s = summarizePerson(data, rateOk ? dec(rate) : new Decimal(0));
  return (
    <section className={`card person person--${person}`} aria-labelledby={`h-${person}`}>
      <header className="person__head">
        <span className="avatar" aria-hidden>{NAME[person][0]}</span>
        <h2 id={`h-${person}`}>{NAME[person]}</h2>
        <span className="person__net" title="Ingresos netos estimados">
          {rateOk ? <>Neto: <strong>{ars(s.net)}</strong></> : <span className="muted">Cargá la cotización</span>}
        </span>
      </header>
      <h3 className="sub">Ingresos</h3>
      <ItemList person={person} type="income" kinds={KINDS[person]} items={data.incomes} onChange={(incomes) => onChange({ ...data, incomes })} />
      <h3 className="sub">Gastos individuales</h3>
      <p className="muted small">Se descuentan de los ingresos de {NAME[person]}. No son las expensas.</p>
      <ItemList person={person} type="expense" items={data.expenses} onChange={(expenses) => onChange({ ...data, expenses })} />
    </section>
  );
}
