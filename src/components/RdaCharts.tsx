import { CartesianGrid, ComposedChart, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { fmt } from '../lib/calc.ts'
import { PACE_DAYS, type RdaChartPoint, type RdaRow } from '../lib/rda.ts'

const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const monthTick = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' })

function RdaTooltip({ active, payload, annualAf }: Partial<TooltipContentProps> & { annualAf: number }) {
  const p = payload?.[0]?.payload as RdaChartPoint | undefined
  if (!active || !p) return null
  const projected = p.used === undefined && p.usedTrend !== undefined
  const used = p.used ?? p.usedTrend
  if (used === undefined) return <div className="chart-tooltip"><div className="chart-tooltip-date">{longDate(p.date)}</div></div>
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">
        {longDate(p.date)}
        {projected ? ' (projected)' : ''}
      </div>
      <div>
        Used <strong>{fmt(used)}</strong> Ac-Ft ({fmt((used / annualAf) * 100, 1)}%)
      </div>
      <div>
        Remaining <strong>{fmt(annualAf - used)}</strong> Ac-Ft
      </div>
      {p.daily !== undefined && <div className="chart-tooltip-delta">{fmt(p.daily, 1)} Ac-Ft that day</div>}
    </div>
  )
}

/** First day of each month, for the horizontal axis. */
const monthStarts = (chart: RdaChartPoint[]) => chart.filter((p) => p.date.endsWith('-01')).map((p) => p.date)

interface BurnProps {
  row: RdaRow
}

function Chart({ row, mode }: BurnProps & { mode: 'up' | 'down' }) {
  const { chart, area } = row
  const up = mode === 'up'
  const values = chart.flatMap((p) => (up ? [p.used, p.usedTrend] : [p.remaining, p.remainingTrend])).filter((v): v is number => v !== undefined)
  const lo = up ? 0 : Math.min(0, ...values)
  const hi = up ? Math.max(area.annualAf, ...values) : Math.max(area.annualAf, ...values)
  return (
    <div className="rda-chart">
      <h4 className="section-title">{up ? `Burn-up: used toward the ${area.yearType.toLowerCase()} RDA` : `Burn-down: ${area.yearType.toLowerCase()} RDA remaining`}</h4>
      <div role="img" aria-label={`${up ? 'Cumulative use' : 'Remaining RDA'} for ${area.name}, ${row.year}`}>
        <ResponsiveContainer width="100%" height={190}>
          <ComposedChart data={chart} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--cskt-salt)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" ticks={monthStarts(chart)} tickFormatter={monthTick} tick={{ fontSize: 10 }} />
            <YAxis domain={[lo, hi]} tick={{ fontSize: 10 }} width={50} tickFormatter={(v: number) => fmt(v)} allowDataOverflow={false} />
            <Tooltip content={(p) => <RdaTooltip {...p} annualAf={area.annualAf} />} cursor={{ stroke: 'var(--cskt-salt-dark)' }} isAnimationActive={false} />
            <ReferenceLine
              y={up ? area.annualAf : 0}
              stroke="var(--cskt-raspberry)"
              strokeWidth={1.5}
              label={{ value: up ? `${area.yearType} RDA ${fmt(area.annualAf)}` : 'RDA fully used', position: up ? 'insideTopLeft' : 'insideBottomLeft', fontSize: 10, fill: 'var(--cskt-raspberry)' }}
            />
            <Line type="monotone" dataKey={up ? 'used' : 'remaining'} stroke="var(--cskt-teal)" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
            <Line type="linear" dataKey={up ? 'usedTrend' : 'remainingTrend'} stroke="var(--cskt-gold)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

/** Burn-up and burn-down side by side, each with a dashed trendline at the recent pace. */
export function BurnCharts({ row }: BurnProps) {
  return (
    <div>
      <div className="rda-charts">
        <Chart row={row} mode="up" />
        <Chart row={row} mode="down" />
      </div>
      <p className="small text-body-secondary mb-0 mt-1">
        Dashed line: projection at the recent pace ({fmt(row.paceAfDay, 1)} Ac-Ft/day, average of the last {PACE_DAYS} days).
        {!row.active && !row.noData && ' The season has ended (no recent values), so there is no projection.'}
      </p>
    </div>
  )
}

/** Cumulative use through the as-of day as a tiny chart for the table. */
export function RdaSpark({ row }: BurnProps) {
  const pts = row.chart.filter((p) => p.used !== undefined)
  if (pts.length < 2) return <span className="text-body-secondary">{'—'}</span>
  return (
    <div className="sparkline spark-flat" role="img" aria-label={`Cumulative use in ${row.year} for ${row.area.name}`}>
      <LineChart width={96} height={28} data={pts} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
        <YAxis hide domain={[0, Math.max(row.area.annualAf, row.usedAf)]} />
        <Tooltip content={(p) => <RdaTooltip {...p} annualAf={row.area.annualAf} />} isAnimationActive={false} offset={12} cursor={false} allowEscapeViewBox={{ x: true, y: true }} />
        <Line type="monotone" dataKey="used" stroke="var(--cskt-teal)" strokeWidth={1.6} dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
      </LineChart>
    </div>
  )
}
