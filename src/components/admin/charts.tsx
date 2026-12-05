import type { ReactNode } from "react";
import { cn } from "./ui";

/**
 * Small, dependency-free charts for the admin reports. Server-rendered HTML/SVG:
 * thin marks with rounded data ends, a recessive grid, text in text colours (never the series colour),
 * a hover tooltip on every mark (title), and a table view for screen readers and exact numbers.
 */

/** Horizontal bars for one series: label · bar · value. */
export function BarList({ items, color, format = String, label }: {
  items: { label: ReactNode; value: number; key: string; hint?: string }[];
  color: string;
  format?: (n: number) => string;
  label: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <figure aria-label={label} className="grid gap-2.5">
      {items.map((i) => (
        <div key={i.key} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm" data-bar={i.key} title={`${typeof i.label === "string" ? i.label : i.key}: ${format(i.value)}${i.hint ? ` · ${i.hint}` : ""}`}>
          <span className="truncate text-muted">{i.label}</span>
          <span className="h-3 rounded-full bg-ivory-deep/60">
            <span className="block h-full rounded-full" style={{ width: `${i.value ? Math.max(2, (i.value / max) * 100) : 0}%`, background: color }} />
          </span>
          <span className="min-w-12 text-right font-semibold tabular-nums">{format(i.value)}</span>
        </div>
      ))}
    </figure>
  );
}

/** Grouped columns over categories (months) for up to two series, one shared axis. */
export function ColumnChart({ categories, series, label, height = 220 }: {
  categories: { key: string; label: string }[];
  series: { name: string; color: string; values: number[] }[];
  label: string;
  height?: number;
}) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const W = Math.max(480, categories.length * 72);
  const padL = 32, padB = 28, plotH = height - padB - 8;
  const groupW = (W - padL) / Math.max(1, categories.length);
  const barW = Math.min(22, (groupW - 16) / series.length - 2);
  const y = (v: number) => 8 + plotH - (v / top) * plotH;

  return (
    <figure className="grid gap-3">
      <div className="flex flex-wrap gap-4 text-xs text-muted" aria-hidden>
        {series.map((s) => <span key={s.name} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.name}</span>)}
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} role="img" aria-label={label} className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="currentColor" className={t === 0 ? "text-ink/30" : "text-ink/8"} />
              <text x={padL - 6} y={y(t) + 4} textAnchor="end" className="fill-stone text-[10px] tabular-nums">{t}</text>
            </g>
          ))}
          {categories.map((c, ci) => {
            const gx = padL + ci * groupW + (groupW - series.length * (barW + 2)) / 2;
            return (
              <g key={c.key} data-category={c.key}>
                {series.map((s, si) => {
                  const v = s.values[ci] ?? 0;
                  const h = Math.max(0, y(0) - y(v));
                  const x = gx + si * (barW + 2);
                  return (
                    <g key={s.name}>
                      {/* larger invisible hit target carries the tooltip */}
                      <rect x={x - 1} y={8} width={barW + 2} height={plotH} fill="transparent"><title>{`${c.label} · ${s.name}: ${v}`}</title></rect>
                      {v > 0 && <path d={roundedTop(x, y(v), barW, h, Math.min(4, barW / 2, h))} fill={s.color} pointerEvents="none" />}
                    </g>
                  );
                })}
                <text x={padL + ci * groupW + groupW / 2} y={height - 8} textAnchor="middle" className="fill-muted text-[11px]">{c.label}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">Show as table</summary>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.08em] text-muted"><tr><th className="py-1 pr-4 font-semibold">Month</th>{series.map((s) => <th key={s.name} className="py-1 pr-4 text-right font-semibold">{s.name}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {categories.map((c, ci) => <tr key={c.key}><td className="py-1 pr-4">{c.label}</td>{series.map((s) => <td key={s.name} className="py-1 pr-4 text-right tabular-nums">{s.values[ci] ?? 0}</td>)}</tr>)}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Headline number for a report section. */
export function StatTile({ label, value, note, tone, testId }: { label: string; value: string; note?: string; tone?: "danger" | "warning"; testId?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5" data-stat={testId ?? label}>
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className={cn("mt-2 font-display text-[30px] font-light leading-none tracking-[-0.03em]", tone === "danger" && "text-danger", tone === "warning" && "text-warning")}>{value}</p>
      {note && <p className="mt-2 text-xs text-stone">{note}</p>}
    </div>
  );
}

/** Column with only its top corners rounded (data end), anchored square on the baseline. */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  if (h <= 0) return "";
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/** 1, 2 or 5 × 10^n, giving about four gridlines */
function niceStep(max: number) {
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / pow;
  return Math.max(1, (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow);
}
