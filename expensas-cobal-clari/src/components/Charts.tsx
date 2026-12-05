import { useState } from 'react';
import { MONTHS, ars, formatNumber, pct } from '../lib/money';

export interface Point { label: string; short: string; }

const W = 340; const H = 190; const PAD = { l: 8, r: 8, t: 14, b: 26 };

function compact(n: number): string {
  if (n >= 1e6) return '$' + formatNumber(String(n / 1e6), 1) + ' M';
  if (n >= 1e3) return '$' + formatNumber(String(n / 1e3), 0) + ' mil';
  return '$' + formatNumber(String(n), 0);
}

export function shortMonth(year: number, month: number) {
  return `${MONTHS[month - 1].slice(0, 3)} ${String(year).slice(2)}`;
}

function Tooltip({ x, lines }: { x: number; lines: string[] }) {
  const left = Math.min(Math.max(x / W * 100, 18), 82);
  return (
    <div className="tip" style={{ left: `${left}%` }} role="status">
      {lines.map((l, i) => <div key={i}>{l}</div>)}
    </div>
  );
}

/** Líneas: evolución de ingresos netos (2 series, una sola escala). */
export function LineChart({ points, series }: {
  points: Point[];
  series: { name: string; cls: string; values: number[] }[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...series.flatMap((s) => s.values)) * 1.1;
  const n = points.length;
  const x = (i: number) => n === 1 ? W / 2 : PAD.l + 24 + (i * (W - PAD.l - PAD.r - 48)) / (n - 1);
  const y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const ticks = [0, 0.5, 1].map((f) => max / 1.1 * f);
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Evolución de ingresos netos">
        {ticks.map((t, i) => (
          <g key={i}>
            <line className="grid" x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} />
            <text className="axis" x={PAD.l} y={y(t) - 3}>{compact(t)}</text>
          </g>
        ))}
        {series.map((s) => (
          <g key={s.name} className={s.cls}>
            <polyline className="line" points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
            {s.values.map((v, i) => <circle key={i} className="pt" cx={x(i)} cy={y(v)} r={hover === i ? 5 : 4} />)}
          </g>
        ))}
        {hover !== null && <line className="cross" x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} />}
        {points.map((p, i) => <text key={i} className="axis" textAnchor="middle" x={x(i)} y={H - 8}>{p.short}</text>)}
        {points.map((_, i) => (
          <rect key={i} className="hit" x={x(i) - (W / Math.max(n, 1)) / 2} y={0} width={W / Math.max(n, 1)} height={H}
            onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null && <Tooltip x={x(hover)} lines={[points[hover].label, ...series.map((s) => `${s.name}: ${ars(String(s.values[hover]))}`)]} />}
    </div>
  );
}

/** Barras: evolución de las expensas (una serie). */
export function BarChart({ points, values }: { points: Point[]; values: number[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...values) * 1.1;
  const n = points.length;
  const slot = (W - PAD.l - PAD.r) / Math.max(n, 1);
  const bw = Math.min(28, slot * 0.6);
  const y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const base = H - PAD.b;
  return (
    <div className="chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Evolución de las expensas">
        {[0.5, 1].map((f, i) => (
          <g key={i}>
            <line className="grid" x1={PAD.l} x2={W - PAD.r} y1={y(max / 1.1 * f)} y2={y(max / 1.1 * f)} />
            <text className="axis" x={PAD.l} y={y(max / 1.1 * f) - 3}>{compact(max / 1.1 * f)}</text>
          </g>
        ))}
        <line className="baseline" x1={PAD.l} x2={W - PAD.r} y1={base} y2={base} />
        {values.map((v, i) => {
          const cx = PAD.l + slot * i + slot / 2;
          const top = y(v); const h = Math.max(0, base - top); const r = Math.min(4, h, bw / 2);
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)}>
              <path className={'bar' + (hover === i ? ' bar--on' : '')}
                d={`M${cx - bw / 2},${base} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${base} Z`} />
              <rect className="hit" x={cx - slot / 2} y={0} width={slot} height={H} />
              <text className="axis" textAnchor="middle" x={cx} y={H - 8}>{points[i].short}</text>
            </g>
          );
        })}
      </svg>
      {hover !== null && <Tooltip x={PAD.l + slot * hover + slot / 2} lines={[points[hover].label, ars(String(values[hover]))]} />}
    </div>
  );
}

/** Barras 100% apiladas: participación de cada uno por mes. */
export function ShareBars({ rows }: { rows: { label: string; a: string; b: string }[] }) {
  return (
    <div className="sharebars">
      {rows.map((r) => (
        <div key={r.label} className="sharebars__row">
          <span className="sharebars__label small">{r.label}</span>
          <div className="split" title={`Cobal ${pct(r.a)} · Clari ${pct(r.b)}`}>
            <div className="split__a" style={{ width: `${r.a}%` }}><span>{pct(r.a)}</span></div>
            <div className="split__b" style={{ width: `${r.b}%` }}><span>{pct(r.b)}</span></div>
          </div>
        </div>
      ))}
    </div>
  );
}
