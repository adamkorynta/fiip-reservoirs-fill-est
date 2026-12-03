import { fmt } from '../lib/calc.ts'
import type { DailyPoint } from '../types.ts'

const W = 360
const H = 120
const L = 8
const R = 8
const T = 14
const B = 32

const shortDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** Larger 14-day volume chart for the expanded row, with the high, low and date range labelled. */
export function TrendChart({ points }: { points: DailyPoint[] | undefined }) {
  if (!points || points.length < 2) return null
  const vals = points.map((p) => p.v)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const span = max - min || 1
  const x = (i: number) => L + (i * (W - L - R)) / (points.length - 1)
  const y = (v: number) => H - B - ((v - min) / span) * (H - B - T)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const iMax = vals.indexOf(max)
  const iMin = vals.indexOf(min)
  const last = points[points.length - 1]
  return (
    <figure className="trend-chart mb-3">
      <h3 className="section-title">Volume, last {points.length} days</h3>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Daily volume from ${points[0].date} to ${last.date}, low ${fmt(min)}, high ${fmt(max)} Ac-Ft`}>
        <path d={path} fill="none" className="trend-line" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={p.date} cx={x(i)} cy={y(p.v)} r={i === points.length - 1 ? 3.2 : 1.6} className="trend-dot">
            <title>{`${p.date}: ${fmt(p.v)} Ac-Ft`}</title>
          </circle>
        ))}
        {max !== min && (
          <>
            <text x={x(iMax)} y={y(max) - 5} textAnchor={iMax > points.length / 2 ? 'end' : 'start'} className="trend-label">
              {fmt(max)}
            </text>
            <text x={x(iMin)} y={y(min) + 12} textAnchor={iMin > points.length / 2 ? 'end' : 'start'} className="trend-label">
              {fmt(min)}
            </text>
          </>
        )}
        <text x={L} y={H - 5} className="trend-label">
          {shortDate(points[0].date)}
        </text>
        <text x={W - R} y={H - 5} textAnchor="end" className="trend-label">
          {shortDate(last.date)}
        </text>
      </svg>
    </figure>
  )
}
