import type { ReactNode } from 'react'
import { fillColor, fmt, fmtSigned, fmtTime, type ReservoirRow } from '../lib/calc.ts'
import { FillBar } from './FillBar.tsx'
import { TrendChart } from './TrendChart.tsx'
import { checkMessage, TrendBadge } from './TrendBadge.tsx'
import { FlowTable } from './FlowTable.tsx'

interface Props {
  row: ReservoirRow
  setOverride: (key: string, value: number | undefined) => void
}

const SEASONAL_TIP = 'Seasonal operating limit: this value changes with the season or an operating restriction.'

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
              {row.pctFull === undefined ? '—' : `${fmt(row.pctFull, 1)}%`}
            </span>
            <span className="text-body-secondary small">of {fmt(r.maxAf)} Ac-Ft</span>
          </div>
          <FillBar pct={row.pctFull} />
          <div className="small text-body-secondary mt-1">
            {row.volumeTime ? `Gauge reading ${fmtTime(row.volumeTime)}` : 'No gauge data available'}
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
        <TrendChart points={row.trend} />
      </section>

      <section className="detail-col">
        <h3 className="section-title">Water balance</h3>
        <div className="row g-2 mb-3">
          <Stat label="Inflow" value={fmt(row.inflowCfs, 1)} unit={`cfs · ${fmt(row.inflowAfDay)} AF/d`} />
          <Stat label="Outflow" value={fmt(row.outflowCfs, 1)} unit={`cfs · ${fmt(row.outflowAfDay)} AF/d`} />
          <Stat label="Est. rate of change" value={fmtSigned(net)} unit="AF/day" tone={net !== undefined && net > 0 ? 'text-success' : net !== undefined && net < 0 ? 'text-danger' : ''} />
          <Stat label={net !== undefined && net < 0 ? 'Drawdown to min' : 'Time to full'} value={net !== undefined && net < 0 ? fmt(row.drawdownDays, 0) : fmt(row.fillDays, 0)} unit="days" />
        </div>
        {row.missing.length > 0 && (
          <div className="alert alert-warning py-2 small">
            <strong>Incomplete.</strong> The water balance can't be calculated until these are entered or reported by a gauge:
            <ul className="mb-0 mt-1 ps-3">
              {row.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
        {row.checkReason && <div className="alert alert-warning py-2 small">{checkMessage(row)}</div>}

        <h3 className="section-title">Operating limits</h3>
        <dl className="row small mb-3">
          <dt className="col-6">Max volume</dt>
          <dd className={`col-6 text-end ${r.seasonalLimit === 'max' ? 'seasonal-limit' : ''}`} title={r.seasonalLimit === 'max' ? SEASONAL_TIP : undefined}>
            {fmt(r.maxAf, 1)} Ac-Ft
          </dd>
          <dt className="col-6">Min volume</dt>
          <dd className={`col-6 text-end ${r.seasonalLimit === 'min' ? 'seasonal-limit' : ''}`} title={r.minBasis ?? (r.seasonalLimit === 'min' ? SEASONAL_TIP : undefined)}>
            <span className={r.minBasis ? 'has-tip' : undefined}>{fmt(r.minAf, 1)} Ac-Ft</span>
            {r.minBasis && <div className="small text-body-secondary">{r.minBasis}</div>}
          </dd>
          <dt className="col-6">Web Portal station</dt>
          <dd className="col-6 text-end">{r.stationId}</dd>
        </dl>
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
