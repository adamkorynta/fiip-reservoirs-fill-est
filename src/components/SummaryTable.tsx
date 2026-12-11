import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { daysAlert, fmt, fmtSigned, type ReservoirRow } from '../lib/calc.ts'
import { FillBar } from './FillBar.tsx'
import { PrintDetails } from './PrintDetails.tsx'
import { ReservoirDetail } from './ReservoirDetail.tsx'
import { Sparkline } from './Sparkline.tsx'
import { TrendBadge } from './TrendBadge.tsx'

interface Props {
  rows: ReservoirRow[]
  setOverride: (key: string, value: number | undefined) => void
}

interface Column {
  id: string
  label: string
  numeric?: boolean
  /** Header colour group, as in the source spreadsheet: limits, inflow, outflow. */
  group?: 'limit' | 'in' | 'out'
  minWidth?: string
  cell: (row: ReservoirRow) => ReactNode
  /** Extra class for the cell, e.g. the spreadsheet's alert fills. */
  cellClass?: (row: ReservoirRow) => string
}

const signed = (n: number) => fmtSigned(n)
const dash = '—'

/**
 * Fill / drawdown days. When the balance is known but this direction does not apply (e.g. drawdown days
 * for a reservoir that is filling), the cell is hatched grey like the spreadsheet's negative-days rule.
 * When inputs are missing the cell is simply blank.
 */
const daysClass = (days: number | undefined, balanceKnown: boolean) => (days === undefined ? (balanceKnown ? 'na-hatch' : '') : `alert-${daysAlert(days)}`)

const SEASONAL_TIP = 'Seasonal operating limit: this value changes with the season or an operating restriction.'

const COLUMNS: Column[] = [
  {
    id: 'pct',
    label: '% Full',
    minWidth: '9rem',
    cell: (r) => (
      <>
        <div className="small fw-semibold">{r.pctFull === undefined ? dash : `${fmt(r.pctFull, 1)}%`}</div>
        <FillBar pct={r.pctFull} />
      </>
    ),
  },
  { id: 'max', label: 'Max Vol (Ac-Ft)', numeric: true, group: 'limit', cellClass: (r) => (r.reservoir.seasonalLimit === 'max' ? 'seasonal-limit' : ''), cell: (r) => <span title={r.reservoir.seasonalLimit === 'max' ? SEASONAL_TIP : undefined}>{fmt(r.reservoir.maxAf, 1)}</span> },
  { id: 'min', label: 'Min Vol (Ac-Ft)', numeric: true, group: 'limit', cellClass: (r) => (r.reservoir.seasonalLimit === 'min' ? 'seasonal-limit' : ''), cell: (r) => {
      const tip = r.reservoir.minBasis ?? (r.reservoir.seasonalLimit === 'min' ? SEASONAL_TIP : undefined)
      return <span title={tip} className={r.reservoir.minBasis ? 'has-tip' : undefined}>{fmt(r.reservoir.minAf, 1)}</span>
    } },
  { id: 'current', label: 'Current Vol (Ac-Ft)', numeric: true, cell: (r) => <strong>{fmt(r.volumeAf)}</strong> },
  { id: 'spark', label: 'Volume, 14 days', cell: (r) => <Sparkline points={r.trend} /> },
  { id: 'yesterday', label: 'Yesterday Vol (Ac-Ft)', numeric: true, cell: (r) => fmt(r.yesterdayAf) },
  { id: 'change24', label: '24 h Change (Ac-Ft)', numeric: true, cell: (r) => (r.change24hAf === undefined ? dash : signed(r.change24hAf)) },
  { id: 'trend', label: 'Observed Trend', cell: (r) => <TrendBadge row={r} /> },
  { id: 'diffMax', label: 'Diff. from Max', numeric: true, cell: (r) => fmt(r.diffMaxAf) },
  { id: 'diffMin', label: 'Diff. from Min', numeric: true, cell: (r) => fmt(r.diffMinAf) },
  { id: 'inCfs', label: 'Inflow (cfs)', numeric: true, group: 'in', cell: (r) => fmt(r.inflowCfs, 1) },
  { id: 'inAf', label: 'Inflow (Ac-Ft/d)', numeric: true, group: 'in', cell: (r) => fmt(r.inflowAfDay) },
  { id: 'outCfs', label: 'Outflow (cfs)', numeric: true, group: 'out', cell: (r) => fmt(r.outflowCfs, 1) },
  { id: 'outAf', label: 'Outflow (Ac-Ft/d)', numeric: true, group: 'out', cell: (r) => fmt(r.outflowAfDay) },
  {
    id: 'net',
    label: 'Est. Rate of Change (Ac-Ft/d)',
    numeric: true,
    cellClass: (r) => `fw-semibold ${r.netAfDay !== undefined && r.netAfDay > 0 ? 'text-success' : r.netAfDay !== undefined && r.netAfDay < 0 ? 'text-danger' : ''}`,
    cell: (r) => fmtSigned(r.netAfDay),
  },
  { id: 'fill', label: 'Fill (days)', numeric: true, cellClass: (r) => daysClass(r.fillDays, r.netAfDay !== undefined), cell: (r) => fmt(r.fillDays) },
  { id: 'draw', label: 'Draw Down (days)', numeric: true, cellClass: (r) => daysClass(r.drawdownDays, r.netAfDay !== undefined), cell: (r) => fmt(r.drawdownDays) },
]

const STORAGE_KEY = 'reservoirs-fill-est:columns:v2'

function loadVisible(): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (Array.isArray(saved)) return new Set(saved.filter((x): x is string => COLUMNS.some((c) => c.id === x)))
  } catch {
    /* storage unavailable or corrupt: use defaults */
  }
  return new Set(COLUMNS.map((c) => c.id))
}

function ColumnPicker({ visible, onToggle, onAll }: { visible: Set<string>; onToggle: (id: string) => void; onAll: (on: boolean) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="dropdown" ref={ref}>
      <button type="button" className="btn btn-outline-secondary btn-sm dropdown-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        Columns ({visible.size}/{COLUMNS.length})
      </button>
      <div className={`dropdown-menu column-menu p-2 ${open ? 'show' : ''}`}>
        <div className="d-flex gap-3 mb-2">
          <button type="button" className="btn btn-link btn-sm p-0" onClick={() => onAll(true)}>
            Show all
          </button>
          <button type="button" className="btn btn-link btn-sm p-0" onClick={() => onAll(false)}>
            Hide all
          </button>
        </div>
        {COLUMNS.map((c) => (
          <div className="form-check" key={c.id}>
            <input className="form-check-input" type="checkbox" id={`col-${c.id}`} checked={visible.has(c.id)} onChange={() => onToggle(c.id)} />
            <label className="form-check-label small" htmlFor={`col-${c.id}`}>
              {c.label}
            </label>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Spreadsheet-style summary; click a row to expand its inflow/outflow breakdown. Columns can be toggled. */
export function SummaryTable({ rows, setOverride }: Props) {
  const [open, setOpen] = useState<string | null>(null)
  const [visible, setVisible] = useState(loadVisible)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...visible]))
    } catch {
      /* ignore */
    }
  }, [visible])

  const cols = useMemo(() => COLUMNS.filter((c) => visible.has(c.id)), [visible])
  const toggle = (id: string) =>
    setVisible((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })

  return (
    <>
      <div className="d-flex justify-content-end gap-2 px-3 py-2 border-bottom no-print">
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => window.print()}>
          Print
        </button>
        <ColumnPicker visible={visible} onToggle={toggle} onAll={(on) => setVisible(new Set(on ? COLUMNS.map((c) => c.id) : []))} />
      </div>
      <div className="table-responsive summary-wrap">
        <table className="table table-hover align-middle summary-table mb-0">
          <thead className="table-light">
            <tr>
              <th>Reservoir</th>
              {cols.map((c) => (
                <th key={c.id} className={[c.numeric ? 'text-end' : '', c.group ? `th-${c.group}` : ''].join(' ').trim() || undefined} style={c.minWidth ? { minWidth: c.minWidth } : undefined}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const r = row.reservoir
              const isOpen = open === r.id
              const toggleRow = () => setOpen(isOpen ? null : r.id)
              return (
                <Fragment key={r.id}>
                  <tr
                    role="button"
                    tabIndex={0}
                    aria-expanded={isOpen}
                    className={isOpen ? 'table-active' : undefined}
                    onClick={toggleRow}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        toggleRow()
                      }
                    }}
                  >
                    <th scope="row">
                      <span className="chev" aria-hidden>
                        {isOpen ? '▾' : '▸'}
                      </span>{' '}
                      {r.name}
                      {row.volumeStale && <span className="badge text-bg-warning ms-2">Stale</span>}
                      {row.missing.length > 0 && (
                        <span className="badge text-bg-warning ms-2" title={`Needs: ${row.missing.join('; ')}`}>
                          Incomplete
                        </span>
                      )}
                    </th>
                    {cols.map((c) => (
                      <td key={c.id} className={[c.numeric ? 'text-end' : '', c.cellClass?.(row) ?? ''].join(' ').trim() || undefined}>
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                  {isOpen && (
                    <tr className="detail-row">
                      <td colSpan={cols.length + 1}>
                        <div className="detail-sticky p-3">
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
      <PrintDetails rows={rows} />
    </>
  )
}
