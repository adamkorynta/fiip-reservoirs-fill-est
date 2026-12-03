import type { DailyPoint } from '../types.ts'

const W = 96
const H = 26
const PAD = 3

/** Tiny line chart of daily volume. Scaled to its own min/max, so it shows shape, not absolute level. */
export function Sparkline({ points }: { points: DailyPoint[] | undefined }) {
  if (!points || points.length < 2) return <span className="text-body-secondary">{'\u2014'}</span>
  const vals = points.map((p) => p.v)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const span = max - min || 1
  const x = (i: number) => PAD + (i * (W - 2 * PAD)) / (points.length - 1)
  const y = (v: number) => H - PAD - ((v - min) / span) * (H - 2 * PAD)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const first = points[0]
  const last = points[points.length - 1]
  const change = last.v - first.v
  const tone = change > 1 ? 'spark-up' : change < -1 ? 'spark-down' : 'spark-flat'
  const label = `Volume ${first.date} to ${last.date}: ${Math.round(first.v).toLocaleString()} to ${Math.round(last.v).toLocaleString()} Ac-Ft (${change > 0 ? '+' : ''}${Math.round(change).toLocaleString()})`
  return (
    <svg className={`sparkline ${tone}`} width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <title>{label}</title>
      <path d={path} fill="none" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(points.length - 1)} cy={y(last.v)} r="2.2" />
    </svg>
  )
}
