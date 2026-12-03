import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { fmt, fmtSigned } from '../lib/calc.ts'
import type { DailyPoint } from '../types.ts'

const shortDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** Hover card: the day, its volume, and the change from the previous day. */
export function VolumeTooltip({ active, payload }: Partial<TooltipContentProps>) {
  const p = payload?.[0]?.payload as (DailyPoint & { prev?: number }) | undefined
  if (!active || !p) return null
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">{longDate(p.date)}</div>
      <div>
        <strong>{fmt(p.v)}</strong> Ac-Ft
      </div>
      {p.prev !== undefined && <div className="chart-tooltip-delta">{fmtSigned(p.v - p.prev)} vs. previous day</div>}
    </div>
  )
}

/** Adds each day's previous value so the tooltip can show the daily change. */
export const withPrev = (points: DailyPoint[]) => points.map((p, i) => ({ ...p, prev: i ? points[i - 1].v : undefined }))

/** Larger 14-day volume chart for the expanded row, with hover tooltips on every day. */
export function TrendChart({ points }: { points: DailyPoint[] | undefined }) {
  if (!points || points.length < 2) return null
  const data = withPrev(points)
  return (
    <figure className="trend-chart mb-3">
      <h3 className="section-title">Volume, last {points.length} days</h3>
      <div className="trend-chart-box" role="img" aria-label={`Daily volume from ${points[0].date} to ${points[points.length - 1].date}`}>
        <ResponsiveContainer width="100%" height={150}>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--cskt-salt)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={28} />
            <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} width={46} tickFormatter={(v: number) => fmt(v)} />
            <Tooltip content={VolumeTooltip} cursor={{ stroke: 'var(--cskt-salt-dark)' }} isAnimationActive={false} />
            <Line type="monotone" dataKey="v" stroke="var(--cskt-teal)" strokeWidth={2} dot={{ r: 2.5 }} activeDot={{ r: 5 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}
