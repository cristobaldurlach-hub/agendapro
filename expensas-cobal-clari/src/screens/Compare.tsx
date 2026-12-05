import { useMemo, useState } from 'react';
import { ars, monthLabel, pct } from '../lib/money';
import type { MonthRecord } from '../lib/types';
import { BarChart, LineChart, ShareBars, shortMonth } from '../components/Charts';

export function Compare({ months }: { months: MonthRecord[] }) {
  const [range, setRange] = useState<'12' | 'all'>('12');
  const sorted = useMemo(() => {
    const asc = [...months].sort((a, b) => a.year - b.year || a.month - b.month);
    return range === '12' ? asc.slice(-12) : asc;
  }, [months, range]);

  if (months.length === 0) {
    return (
      <main className="screen">
        <header className="page-head"><h1>Comparaciones</h1></header>
        <div className="card empty">Cuando guardes meses en el historial, acá vas a ver cómo cambian los porcentajes, los ingresos netos y las expensas.</div>
      </main>
    );
  }
  const points = sorted.map((m) => ({ label: monthLabel(m.year, m.month), short: shortMonth(m.year, m.month) }));

  return (
    <main className="screen">
      <header className="page-head"><h1>Comparaciones</h1><p className="muted">{sorted.length} meses</p></header>
      <div className="seg seg--sm filter" role="group" aria-label="Período">
        <button className={range === '12' ? 'on' : ''} onClick={() => setRange('12')}>Últimos 12 meses</button>
        <button className={range === 'all' ? 'on' : ''} onClick={() => setRange('all')}>Todo</button>
      </div>

      <section className="card">
        <h2 className="card__title">Participación en las expensas</h2>
        <div className="legend small"><span><i className="dot dot--cobal" />Cobal</span><span><i className="dot dot--clari" />Clari</span></div>
        <ShareBars rows={[...sorted].reverse().map((m) => ({ label: shortMonth(m.year, m.month), a: m.result.pctCobal, b: m.result.pctClari }))} />
      </section>

      <section className="card">
        <h2 className="card__title">Ingresos netos</h2>
        <div className="legend small"><span><i className="dot dot--cobal" />Cobal</span><span><i className="dot dot--clari" />Clari</span></div>
        <LineChart points={points} series={[
          { name: 'Cobal', cls: 's-cobal', values: sorted.map((m) => Number(m.result.cobal.net)) },
          { name: 'Clari', cls: 's-clari', values: sorted.map((m) => Number(m.result.clari.net)) },
        ]} />
      </section>

      <section className="card">
        <h2 className="card__title">Total de expensas</h2>
        <BarChart points={points} values={sorted.map((m) => Number(m.result.expensasTotal))} />
      </section>

      <section className="card">
        <h2 className="card__title">Tabla</h2>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Mes</th><th>Neto Cobal</th><th>Neto Clari</th><th>% Cobal</th><th>% Clari</th><th>Expensas</th><th>MEP</th></tr></thead>
            <tbody>
              {[...sorted].reverse().map((m) => (
                <tr key={m.id}>
                  <td>{shortMonth(m.year, m.month)}</td>
                  <td className="num">{ars(m.result.cobal.net)}</td>
                  <td className="num">{ars(m.result.clari.net)}</td>
                  <td className="num">{pct(m.result.pctCobal)}</td>
                  <td className="num">{pct(m.result.pctClari)}</td>
                  <td className="num">{ars(m.result.expensasTotal)}</td>
                  <td className="num">{ars(m.result.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
