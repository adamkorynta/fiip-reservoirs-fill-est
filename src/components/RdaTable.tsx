import { Fragment, useState } from 'react'
import { ALERT_COLOR, fmt } from '../lib/calc.ts'
import type { RdaRow } from '../lib/rda.ts'
import { BurnCharts, RdaSpark } from './RdaCharts.tsx'

const dash = '—'
const shortDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** Red once the RDA is used up, amber from 90 %, otherwise the normal green. */
const usageColor = (pct: number) => (pct >= 100 ? ALERT_COLOR.red : pct >= 90 ? ALERT_COLOR.yellow : ALERT_COLOR.ok)

function UsageBar({ pct }: { pct: number }) {
  return (
    <div className="progress fill-bar" role="progressbar" aria-label="Percent of RDA used" aria-valuenow={Math.round(Math.min(pct, 100))} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-bar" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: usageColor(pct) }} />
    </div>
  )
}

/** When the RDA is expected to be fully used, or why there is no estimate. */
function reached(row: RdaRow): { text: string; sub?: string } {
  if (row.noData) return { text: dash }
  if (row.remainingAf <= 0) return { text: 'Exceeded', sub: `by ${fmt(-row.remainingAf)} Ac-Ft` }
  if (!row.active) return { text: 'Season ended' }
  if (row.exhaustDate) return { text: shortDate(row.exhaustDate), sub: `in ${fmt(row.daysToExhaust)} days` }
  return { text: row.paceAfDay > 0 ? 'After year end' : dash }
}

function Tile({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="col-6">
      <div className="stat-tile">
        <div className="stat-label">{label}</div>
        <div className="stat-value">
          {value} {unit && <small>{unit}</small>}
        </div>
      </div>
    </div>
  )
}

function RdaDetail({ row }: { row: RdaRow }) {
  const r = reached(row)
  return (
    <div className="rda-detail">
      <section>
        <h3 className="section-title">{row.year} usage</h3>
        <div className="row g-2 mb-2">
          <Tile label={`Annual RDA \u00b7 ${row.area.yearType}`} value={fmt(row.area.annualAf)} unit="Ac-Ft" />
          <Tile label="Used year to date" value={fmt(row.usedAf)} unit="Ac-Ft" />
          <Tile label="Percent used" value={`${fmt(row.pctUsed, 1)}%`} />
          <Tile label={row.remainingAf < 0 ? 'Over RDA by' : 'Remaining'} value={fmt(Math.abs(row.remainingAf))} unit="Ac-Ft" />
          <Tile label="Latest day" value={row.latest ? fmt(row.latest.v, 1) : dash} unit={row.latest ? `Ac-Ft · ${shortDate(row.latest.date)}` : undefined} />
          <Tile label="Recent pace (14 d)" value={fmt(row.paceAfDay, 1)} unit="Ac-Ft/day" />
          <Tile label="RDA reached" value={r.text} unit={r.sub} />
        </div>
      </section>
      <section>
        <BurnCharts row={row} />
      </section>
    </div>
  )
}

interface Props {
  rows: RdaRow[]
  year: number
}

/** All RDA areas with year-to-date use against the annual allocation; click a row for burn-up and burn-down charts. */
export function RdaTable({ rows, year }: Props) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="table-responsive summary-wrap">
      <table className="table table-hover align-middle summary-table mb-0">
        <thead className="table-light">
          <tr>
            <th>RDA area</th>
            <th>Year type</th>
            <th className="text-end">Annual RDA (Ac-Ft)</th>
            <th className="text-end">Used {year} (Ac-Ft)</th>
            <th style={{ minWidth: '9rem' }}>% Used</th>
            <th className="text-end">Remaining (Ac-Ft)</th>
            <th className="text-end">Latest day (Ac-Ft)</th>
            <th className="text-end">14-day pace (Ac-Ft/d)</th>
            <th>RDA reached</th>
            <th>Year to date</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const id = row.area.id
            const isOpen = open === id
            const toggle = () => setOpen(isOpen ? null : id)
            const r = reached(row)
            return (
              <Fragment key={id}>
                <tr
                  role="button"
                  tabIndex={0}
                  aria-expanded={isOpen}
                  className={isOpen ? 'table-active' : undefined}
                  onClick={toggle}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggle()
                    }
                  }}
                >
                  <th scope="row">
                    <span className="chev" aria-hidden>
                      {isOpen ? '▾' : '▸'}
                    </span>{' '}
                    {row.area.name}
                    {row.noData && <span className="badge text-bg-warning ms-2">No data</span>}
                  </th>
                  <td>{row.area.yearType}</td>
                  <td className="text-end">{fmt(row.area.annualAf)}</td>
                  <td className="text-end fw-semibold">{fmt(row.usedAf)}</td>
                  <td>
                    <div className="small fw-semibold">{fmt(row.pctUsed, 1)}%</div>
                    <UsageBar pct={row.pctUsed} />
                  </td>
                  <td className="text-end">{row.remainingAf < 0 ? `−${fmt(-row.remainingAf)}` : fmt(row.remainingAf)}</td>
                  <td className="text-end">{row.latest ? `${fmt(row.latest.v, 1)} (${shortDate(row.latest.date)})` : dash}</td>
                  <td className="text-end">{row.active ? fmt(row.paceAfDay, 1) : dash}</td>
                  <td>
                    {r.text}
                    {r.sub && <span className="small text-body-secondary"> {r.sub}</span>}
                  </td>
                  <td>
                    <RdaSpark row={row} />
                  </td>
                </tr>
                {isOpen && (
                  <tr className="detail-row">
                    <td colSpan={10}>
                      <div className="detail-sticky p-3">
                        <RdaDetail row={row} />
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
