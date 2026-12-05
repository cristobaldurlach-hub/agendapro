import { MONTHS } from '../lib/money';

export function MonthPicker({ year, month, onChange }: { year: number; month: number; onChange: (y: number, m: number) => void }) {
  const years: number[] = [];
  for (let y = 2024; y <= new Date().getFullYear() + 2; y++) years.push(y);
  if (!years.includes(year)) years.push(year);
  return (
    <div className="row2">
      <div className="field">
        <label htmlFor="mp-month">Mes</label>
        <select id="mp-month" value={month} onChange={(e) => onChange(year, Number(e.target.value))}>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="mp-year">Año</label>
        <select id="mp-year" value={year} onChange={(e) => onChange(Number(e.target.value), month)}>
          {years.sort().map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
    </div>
  );
}
