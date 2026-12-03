import { Line, LineChart, Tooltip, YAxis } from 'recharts'
import type { DailyPoint } from '../types.ts'
import { VolumeTooltip, withPrev } from './TrendChart.tsx'

/** Tiny line chart of daily volume. Scaled to its own min/max, so it shows shape, not absolute level. */
export function Sparkline({ points }: { points: DailyPoint[] | undefined }) {
  if (!points || points.length < 2) return <span className="text-body-secondary">{'\u2014'}</span>
  const change = points[points.length - 1].v - points[0].v
  const tone = change > 1 ? 'spark-up' : change < -1 ? 'spark-down' : 'spark-flat'
  return (
    <div className={`sparkline ${tone}`} role="img" aria-label={`Volume ${points[0].date} to ${points[points.length - 1].date}: ${Math.round(change)} Ac-Ft change`}>
      <LineChart width={96} height={28} data={withPrev(points)} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Tooltip content={VolumeTooltip} isAnimationActive={false} offset={12} cursor={false} allowEscapeViewBox={{ x: true, y: true }} />
        <Line type="monotone" dataKey="v" stroke="currentColor" strokeWidth={1.6} dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
      </LineChart>
    </div>
  )
}
