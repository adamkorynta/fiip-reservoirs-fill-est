import type { ReservoirRow } from '../lib/calc.ts'

const LABEL = { filling: 'Filling', drawing: 'Drawing down', steady: 'Steady' } as const
const TONE = { filling: 'text-bg-success', drawing: 'text-bg-danger', steady: 'text-bg-secondary' } as const

/**
 * Direction observed over the last 24 h (yesterday vs. now). Acts as a secondary check on the
 * estimated rate: it is flagged when the two disagree.
 */
export function TrendBadge({ row, verbose = false }: { row: ReservoirRow; verbose?: boolean }) {
  if (!row.observedTrend) return <span className="text-body-secondary">{'—'}</span>
  return (
    <span>
      <span className={`badge ${TONE[row.observedTrend]}`}>{LABEL[row.observedTrend]}</span>
      {row.trendDisagrees && (
        <span className="badge text-bg-warning ms-1" title="Observed 24 h direction differs from the estimated rate of change; check inputs.">
          {verbose ? 'Differs from estimate – check inflow/outflow inputs' : 'Check'}
        </span>
      )}
    </span>
  )
}
