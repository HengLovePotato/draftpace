import type { ChartPoint } from '../api/types';
import { addDays, formatDate, formatWords, weekdayShort } from '../lib/format';

function compact(n: number) {
  if (Math.abs(n) >= 1000) return `${Math.round(n / 100) / 10}k`.replace('.0k', 'k');
  return String(n);
}

/** Burn-up chart: dashed plan line to the deadline, solid actual line up to today. */
export function BurnUpChart({
  points,
  target,
  today,
}: {
  points: ChartPoint[];
  target: number;
  today: string;
}) {
  const W = 640;
  const H = 240;
  const pad = { l: 44, r: 12, t: 12, b: 28 };
  if (points.length === 0) return null;
  const maxActual = Math.max(0, ...points.map((p) => p.actual ?? 0));
  const yMax = Math.max(target, maxActual) * 1.05 || 1;
  const x = (i: number) =>
    pad.l + (points.length === 1 ? 0 : (i / (points.length - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / yMax) * (H - pad.t - pad.b);

  const planned = points
    .map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.planned).toFixed(1)}`)
    .join('');
  const actualPts = points.map((p, i) => [i, p.actual] as const).filter((p) => p[1] !== null) as [
    number,
    number,
  ][];
  const actual = actualPts
    .map(([i, v], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join('');
  const area =
    actualPts.length > 0
      ? `${actual}L${x(actualPts.at(-1)![0]).toFixed(1)},${y(0)}L${x(actualPts[0]![0]).toFixed(1)},${y(0)}Z`
      : '';
  const todayIndex = points.findIndex((p) => p.date === today);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round((target * f) / 100) * 100);
  const last = actualPts.at(-1);
  const summary = last
    ? `${formatWords(last[1])} of ${formatWords(target)} words by ${formatDate(points[last[0]]!.date)}; plan reaches the target on ${formatDate(points.at(-1)!.date)}.`
    : `Plan reaches ${formatWords(target)} words on ${formatDate(points.at(-1)!.date)}.`;

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Progress chart. ${summary}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#e6dfd3" strokeWidth="1" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6b6558">
              {compact(t)}
            </text>
          </g>
        ))}
        {area && <path d={area} fill="#24365c" opacity="0.08" />}
        <path d={planned} fill="none" stroke="#6b6558" strokeWidth="1.5" strokeDasharray="5 5" />
        {actual && (
          <path d={actual} fill="none" stroke="#24365c" strokeWidth="2.5" strokeLinejoin="round" />
        )}
        {todayIndex >= 0 && (
          <g>
            <line
              x1={x(todayIndex)}
              x2={x(todayIndex)}
              y1={pad.t}
              y2={H - pad.b}
              stroke="#e9a23b"
              strokeWidth="1.5"
            />
            <text
              x={x(todayIndex)}
              y={H - 10}
              textAnchor="middle"
              fontSize="11"
              fill="#a86b12"
              fontWeight="600"
            >
              Today
            </text>
          </g>
        )}
        <text x={pad.l} y={H - 10} fontSize="11" fill="#6b6558">
          {formatDate(points[0]!.date)}
        </text>
        <text x={W - pad.r} y={H - 10} textAnchor="end" fontSize="11" fill="#6b6558">
          {formatDate(points.at(-1)!.date)}
        </text>
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-5 bg-accent" aria-hidden /> Actual
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-5 border-t-2 border-dashed border-muted" aria-hidden /> Plan
        </span>
      </figcaption>
    </figure>
  );
}

/** Seven small bars, one per day, oldest first. */
export function WeekBars({ days }: { days: { date: string; words: number; isDayOff: boolean }[] }) {
  const max = Math.max(1, ...days.map((d) => d.words));
  return (
    <ol className="flex h-28 items-end gap-2" aria-label="Words over the last seven days">
      {days.map((d) => (
        <li key={d.date} className="flex flex-1 flex-col items-center gap-1">
          <span className="num text-[11px] text-muted">{d.words > 0 ? compact(d.words) : ''}</span>
          <div className="flex h-16 w-full items-end">
            <div
              title={`${formatDate(d.date)}: ${formatWords(d.words)} words${d.isDayOff ? ' (day off)' : ''}`}
              className={`w-full rounded-md ${d.isDayOff ? 'bg-[repeating-linear-gradient(45deg,#e6dfd3_0_4px,transparent_4px_8px)] h-3' : d.words > 0 ? 'bg-accent' : 'h-1 bg-line'}`}
              style={
                !d.isDayOff && d.words > 0
                  ? { height: `${Math.max(8, (d.words / max) * 100)}%` }
                  : undefined
              }
            />
          </div>
          <span className="text-[11px] text-muted">{weekdayShort(d.date)}</span>
          <span className="sr-only">
            {formatDate(d.date)}: {d.isDayOff ? 'day off' : `${formatWords(d.words)} words`}
          </span>
        </li>
      ))}
    </ol>
  );
}

const SHADES = ['#ece6db', '#c9d3e6', '#8fa3c8', '#4f6aa0', '#24365c'];

export function shadeFor(words: number) {
  if (words <= 0) return SHADES[0]!;
  if (words < 250) return SHADES[1]!;
  if (words < 750) return SHADES[2]!;
  if (words < 1500) return SHADES[3]!;
  return SHADES[4]!;
}

/** GitHub-style year heatmap: one column per week, Monday at the top. */
export function Heatmap({ year, days }: { year: number; days: { date: string; words: number }[] }) {
  const byDate = new Map(days.map((d) => [d.date, d.words]));
  const jan1 = `${year}-01-01`;
  const jan1Weekday = (new Date(`${jan1}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(jan1, -jan1Weekday);
  const cell = 12;
  const gap = 3;
  const cells: { date: string; col: number; row: number; words: number }[] = [];
  for (let i = 0; ; i++) {
    const date = addDays(start, i);
    if (date > `${year}-12-31`) break;
    if (date >= jan1)
      cells.push({ date, col: Math.floor(i / 7), row: i % 7, words: byDate.get(date) ?? 0 });
  }
  const cols = Math.max(...cells.map((c) => c.col)) + 1;
  const months = Array.from({ length: 12 }, (_, m) => {
    const first = `${year}-${String(m + 1).padStart(2, '0')}-01`;
    const c = cells.find((x) => x.date === first)!;
    return {
      label: new Date(`${first}T00:00:00Z`).toLocaleDateString('en-US', {
        month: 'short',
        timeZone: 'UTC',
      }),
      col: c.col,
    };
  });
  const W = 28 + cols * (cell + gap);
  const H = 18 + 7 * (cell + gap);
  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto min-w-[640px]"
        role="img"
        aria-label={`Writing heatmap for ${year}`}
      >
        {months.map((m) => (
          <text key={m.label} x={28 + m.col * (cell + gap)} y={11} fontSize="10" fill="#6b6558">
            {m.label}
          </text>
        ))}
        {['Mon', 'Wed', 'Fri'].map((d, i) => (
          <text key={d} x={0} y={18 + i * 2 * (cell + gap) + 10} fontSize="9" fill="#6b6558">
            {d}
          </text>
        ))}
        {cells.map((c) => (
          <rect
            key={c.date}
            x={28 + c.col * (cell + gap)}
            y={18 + c.row * (cell + gap)}
            width={cell}
            height={cell}
            rx={2.5}
            fill={shadeFor(c.words)}
            data-date={c.date}
          >
            <title>{`${formatDate(c.date, true)}: ${formatWords(c.words)} words`}</title>
          </rect>
        ))}
      </svg>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
        Less
        {SHADES.map((s) => (
          <span key={s} className="h-3 w-3 rounded-[3px]" style={{ background: s }} aria-hidden />
        ))}
        More
      </div>
    </div>
  );
}
