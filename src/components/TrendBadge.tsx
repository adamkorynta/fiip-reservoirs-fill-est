import { fmt, fmtSigned, type ReservoirRow } from '../lib/calc.ts'

const LABEL = { filling: 'Filling', drawing: 'Drawing down', steady: 'Steady' } as const
const TONE = { filling: 'text-bg-success', drawing: 'text-bg-danger', steady: 'text-bg-secondary' } as const

/**
 * Direction observed over the last 24 h (yesterday vs. now). Acts as a secondary check on the
 * estimated rate: it is flagged when the two disagree in direction or differ a lot in size.
 */
export function TrendBadge({ row, verbose = false }: { row: ReservoirRow; verbose?: boolean }) {
  if (!row.observedTrend) return <span className="text-body-secondary">{'—'}</span>
  return (
    <span>
      <span className={`badge ${TONE[row.observedTrend]}`}>{LABEL[row.observedTrend]}</span>
      {row.checkReason && (
        <span className="badge text-bg-warning ms-1" title={checkMessage(row)}>
          {verbose ? checkMessage(row) : 'Check'}
        </span>
      )}
    </span>
  )
}

/** Plain-language reason a reservoir is flagged, with the two numbers being compared. */
export function checkMessage(row: ReservoirRow): string {
  const numbers = `Estimated ${fmtSigned(row.netAfDay)} Ac-Ft/day vs. observed ${fmtSigned(row.change24hAf)} Ac-Ft over 24 h`
  return row.checkReason === 'direction'
    ? `${numbers}: the directions disagree. Check the inflow and outflow inputs.`
    : `${numbers}: the sizes differ by ${fmt(Math.abs((row.netAfDay ?? 0) - (row.change24hAf ?? 0)))} Ac-Ft. Check the inflow and outflow inputs.`
}
