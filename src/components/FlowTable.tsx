import { fmt, fmtTime, overrideKey, type ReservoirRow, type TermValue } from '../lib/calc.ts'

interface Props {
  row: ReservoirRow
  dir: 'in' | 'out'
  setOverride: (key: string, value: number | undefined) => void
}

const SOURCE_BADGE: Record<TermValue['source'], { cls: string; text: string }> = {
  gauge: { cls: 'text-bg-success', text: 'Gauge' },
  override: { cls: 'text-bg-primary', text: 'Manual' },
  default: { cls: 'text-bg-secondary', text: 'Sheet value' },
}

/** Inflow or outflow terms of one reservoir; each value can be overridden by the user. */
export function FlowTable({ row, dir, setOverride }: Props) {
  const terms = dir === 'in' ? row.inflow : row.outflow
  const total = dir === 'in' ? row.inflowCfs : row.outflowCfs
  return (
    <table className="table table-sm align-middle mb-0 flow-table">
      <thead>
        <tr>
          <th>{dir === 'in' ? 'Inflow' : 'Outflow'}</th>
          <th className="text-end" style={{ width: '7.5rem' }}>
            cfs
          </th>
          <th style={{ width: '6.5rem' }}>Source</th>
        </tr>
      </thead>
      <tbody>
        {terms.map((tv) => {
          const key = overrideKey(row.reservoir.id, tv.term.key, dir)
          const badge = SOURCE_BADGE[tv.source]
          const sign = tv.term.sign ?? 1
          return (
            <tr key={tv.term.key}>
              <td>
                {tv.term.label}
                {tv.term.note && <div className="small text-body-secondary">{tv.term.note}</div>}
              </td>
              <td className="text-end">
                <input
                  type="number"
                  min={0}
                  step="any"
                  className="form-control form-control-sm text-end"
                  aria-label={`${tv.term.label} (cfs)`}
                  value={Number.isFinite(tv.cfs) ? Number((tv.cfs * sign).toFixed(2)) : ''}
                  onChange={(e) => {
                    const n = e.target.valueAsNumber
                    setOverride(key, Number.isFinite(n) && n >= 0 ? n : undefined)
                  }}
                />
              </td>
              <td>
                <span className={`badge ${badge.cls}`} title={tv.gaugeTime ? `Reading ${fmtTime(tv.gaugeTime)}` : undefined}>
                  {badge.text}
                </span>
                {tv.stale && (
                  <span className="badge text-bg-warning ms-1" title={`Last reading ${fmtTime(tv.gaugeTime)}`}>
                    Stale
                  </span>
                )}
                {tv.source === 'override' && (
                  <button type="button" className="btn btn-link btn-sm p-0 ms-1" onClick={() => setOverride(key, undefined)}>
                    reset
                  </button>
                )}
              </td>
            </tr>
          )
        })}
        <tr className="table-light fw-semibold">
          <td>Total</td>
          <td className="text-end">{fmt(total, 1)}</td>
          <td />
        </tr>
      </tbody>
    </table>
  )
}
