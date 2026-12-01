import type { ReactNode } from 'react'
import { fillColor, fmt, fmtTime, type ReservoirRow } from '../lib/calc.ts'
import { FillBar } from './FillBar.tsx'
import { TrendBadge } from './TrendBadge.tsx'
import { FlowTable } from './FlowTable.tsx'

interface Props {
  row: ReservoirRow
  setOverride: (key: string, value: number | undefined) => void
}

function Stat({ label, value, unit, tone }: { label: string; value: ReactNode; unit?: string; tone?: string }) {
  return (
    <div className="col-6">
      <div className="stat-tile">
        <div className="stat-label">{label}</div>
        <div className={`stat-value ${tone ?? ''}`}>
          {value} {unit && <small>{unit}</small>}
        </div>
      </div>
    </div>
  )
}

/**
 * Neatly organised information for one reservoir. Three sections (storage, balance, flows) that
 * sit side by side when the container is wide (table row) and stack in the narrow map panel.
 */
export function ReservoirDetail({ row, setOverride }: Props) {
  const r = row.reservoir
  const net = row.netAfDay
  return (
    <div className="reservoir-detail">
      <section className="detail-col">
        <div className="mb-3">
          <div className="d-flex justify-content-between align-items-baseline">
            <span className="fs-2 fw-semibold" style={{ color: fillColor(row.pctFull) }}>
              {fmt(row.pctFull, 1)}%
            </span>
            <span className="text-body-secondary small">of {fmt(r.maxAf)} Ac-Ft</span>
          </div>
          <FillBar pct={row.pctFull} />
          <div className="small text-body-secondary mt-1">
            {row.volumeSource === 'gauge' ? `Gauge reading ${fmtTime(row.volumeTime)}` : 'No gauge data – spreadsheet value'}
            {row.volumeStale && <span className="badge text-bg-warning ms-2">Stale</span>}
          </div>
        </div>

        <h3 className="section-title">Storage</h3>
        <div className="row g-2 mb-3">
          <Stat label="Current volume" value={fmt(row.volumeAf)} unit="Ac-Ft" />
          <Stat label="Yesterday" value={fmt(row.yesterdayAf)} unit="Ac-Ft" />
          <Stat label="24 h change" value={row.change24hAf === undefined ? '—' : `${row.change24hAf > 0 ? '+' : ''}${fmt(row.change24hAf)}`} unit="Ac-Ft" />
          <Stat label="Observed trend" value={<TrendBadge row={row} />} />
          <Stat label="Room to max" value={fmt(row.diffMaxAf)} unit="Ac-Ft" />
          <Stat label="Above min" value={fmt(row.diffMinAf)} unit="Ac-Ft" />
        </div>
      </section>

      <section className="detail-col">
        <h3 className="section-title">Water balance</h3>
        <div className="row g-2 mb-3">
          <Stat label="Inflow" value={fmt(row.inflowCfs, 1)} unit={`cfs · ${fmt(row.inflowAfDay)} AF/d`} />
          <Stat label="Outflow" value={fmt(row.outflowCfs, 1)} unit={`cfs · ${fmt(row.outflowAfDay)} AF/d`} />
          <Stat label="Est. rate of change" value={`${net > 0 ? '+' : ''}${fmt(net)}`} unit="AF/day" tone={net > 0 ? 'text-success' : net < 0 ? 'text-danger' : ''} />
          <Stat label={net < 0 ? 'Drawdown to min' : 'Time to full'} value={net < 0 ? fmt(row.drawdownDays, 0) : fmt(row.fillDays, 0)} unit="days" />
        </div>
        {row.trendDisagrees && (
          <div className="alert alert-warning py-2 small">The observed 24 h direction differs from the estimate. Check the inflow and outflow inputs.</div>
        )}

        <h3 className="section-title">Operating limits</h3>
        <dl className="row small mb-3">
          <dt className="col-6">Max volume</dt>
          <dd className="col-6 text-end">{fmt(r.maxAf, 1)} Ac-Ft</dd>
          <dt className="col-6">Min volume</dt>
          <dd className="col-6 text-end">{fmt(r.minAf, 1)} Ac-Ft</dd>
          <dt className="col-6">AQUARIUS station</dt>
          <dd className="col-6 text-end">{r.stationId}</dd>
        </dl>

        {r.notes && (
          <>
            <h3 className="section-title">Notes</h3>
            <p className="small mb-0">{r.notes}</p>
          </>
        )}
      </section>

      <section className="detail-col">
        <div className="mb-3">
          <FlowTable row={row} dir="in" setOverride={setOverride} />
        </div>
        <FlowTable row={row} dir="out" setOverride={setOverride} />
      </section>
    </div>
  )
}
