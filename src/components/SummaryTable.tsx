import { Fragment, useState } from 'react'
import { fmt, type ReservoirRow } from '../lib/calc.ts'
import { FillBar } from './FillBar.tsx'
import { TrendBadge } from './TrendBadge.tsx'
import { ReservoirDetail } from './ReservoirDetail.tsx'

interface Props {
  rows: ReservoirRow[]
  setOverride: (key: string, value: number | undefined) => void
}

const signed = (n: number) => `${n > 0 ? '+' : ''}${fmt(n)}`

/** Spreadsheet-style summary; click a row to expand its inflow/outflow breakdown. */
export function SummaryTable({ rows, setOverride }: Props) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="table-responsive summary-wrap">
      <table className="table table-hover align-middle summary-table mb-0">
        <thead className="table-light">
          <tr>
            <th>Reservoir</th>
            <th style={{ minWidth: '9rem' }}>% Full</th>
            <th className="text-end">Max Vol (Ac-Ft)</th>
            <th className="text-end">Min Vol (Ac-Ft)</th>
            <th className="text-end">Current Vol (Ac-Ft)</th>
            <th className="text-end">Diff. from Max</th>
            <th className="text-end">Diff. from Min</th>
            <th className="text-end">Inflow (cfs)</th>
            <th className="text-end">Inflow (Ac-Ft/d)</th>
            <th className="text-end">Outflow (cfs)</th>
            <th className="text-end">Outflow (Ac-Ft/d)</th>
            <th className="text-end">Est. Rate of Change (Ac-Ft/d)</th>
            <th className="text-end">Yesterday Vol (Ac-Ft)</th>
            <th className="text-end">24 h Change (Ac-Ft)</th>
            <th>Observed Trend</th>
            <th className="text-end">Fill (days)</th>
            <th className="text-end">Draw Down (days)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const r = row.reservoir
            const isOpen = open === r.id
            return (
              <Fragment key={r.id}>
                <tr
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  className={isOpen ? 'table-active' : undefined}
                  onClick={() => setOpen(isOpen ? null : r.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setOpen(isOpen ? null : r.id)
                    }
                  }}
                >
                  <th scope="row">
                    <span className="chev" aria-hidden>
                      {isOpen ? '▾' : '▸'}
                    </span>{' '}
                    {r.name}
                    {row.volumeStale && <span className="badge text-bg-warning ms-2">Stale</span>}
                  </th>
                  <td>
                    <div className="small fw-semibold">{fmt(row.pctFull, 1)}%</div>
                    <FillBar pct={row.pctFull} />
                  </td>
                  <td className="text-end">{fmt(r.maxAf, 1)}</td>
                  <td className="text-end">{fmt(r.minAf, 1)}</td>
                  <td className="text-end fw-semibold">{fmt(row.volumeAf)}</td>
                  <td className="text-end">{fmt(row.diffMaxAf)}</td>
                  <td className="text-end">{fmt(row.diffMinAf)}</td>
                  <td className="text-end">{fmt(row.inflowCfs, 1)}</td>
                  <td className="text-end">{fmt(row.inflowAfDay)}</td>
                  <td className="text-end">{fmt(row.outflowCfs, 1)}</td>
                  <td className="text-end">{fmt(row.outflowAfDay)}</td>
                  <td className={`text-end fw-semibold ${row.netAfDay > 0 ? 'text-success' : row.netAfDay < 0 ? 'text-danger' : ''}`}>{signed(row.netAfDay)}</td>
                  <td className="text-end">{fmt(row.yesterdayAf)}</td>
                  <td className="text-end">{row.change24hAf === undefined ? '—' : signed(row.change24hAf)}</td>
                  <td>
                    <TrendBadge row={row} />
                  </td>
                  <td className="text-end">{fmt(row.fillDays)}</td>
                  <td className="text-end">{fmt(row.drawdownDays)}</td>
                </tr>
                {isOpen && (
                  <tr className="detail-row">
                    <td colSpan={17}>
                      <div className="p-3">
                        <ReservoirDetail row={row} setOverride={setOverride} />
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
