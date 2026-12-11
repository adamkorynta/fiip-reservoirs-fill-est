import { useMemo, useState } from 'react'
import { HOLDBACKS, RELEASE_DAYS, type HoldbackTerm } from '../config/drawdown.ts'
import { fmt, fmtSigned, type ReservoirRow } from '../lib/calc.ts'
import { computeDrawdown, holdbackAf } from '../lib/drawdown.ts'

type Edits = Record<string, Pick<HoldbackTerm, 'cfs' | 'days'>>

const STORAGE_KEY = 'reservoirs-fill-est:holdbacks:v1'

function loadEdits(): Edits {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (parsed && typeof parsed === 'object') {
      const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
      return Object.fromEntries(
        Object.entries(parsed).flatMap(([k, e]) => (e && typeof e === 'object' && 'cfs' in e && 'days' in e && ok(e.cfs) && ok(e.days) ? [[k, { cfs: e.cfs, days: e.days }]] : [])),
      )
    }
  } catch {
    /* storage unavailable or corrupt: use the defaults */
  }
  return {}
}

const editKey = (reservoirId: string, termKey: string) => `${reservoirId}:${termKey}`
const termsFor = (id: string, edits: Edits): HoldbackTerm[] => (HOLDBACKS[id] ?? []).map((t) => ({ ...t, ...edits[editKey(id, t.key)] }))

interface Props {
  rows: ReservoirRow[]
  /** Day the figures are for (YYYY-MM-DD); picks the minimum pool in force. */
  asOf: string
}

/** Observed 24 h drawdown or rise per reservoir, usable water above minimum pool, and the release needed to reach it. */
export function DrawdownTable({ rows, asOf }: Props) {
  const [edits, setEdits] = useState<Edits>(loadEdits)
  const data = useMemo(() => rows.map((r) => computeDrawdown(r, termsFor(r.reservoir.id, edits), asOf)), [rows, edits, asOf])
  const showSeason = data.some((d) => d.seasonDaysLeft > 0)

  const setTerm = (id: string, t: HoldbackTerm, field: 'cfs' | 'days', raw: string) => {
    const n = raw === '' ? 0 : Number(raw)
    if (!Number.isFinite(n) || n < 0) return
    const key = editKey(id, t.key)
    const next = { ...edits, [key]: { cfs: t.cfs, days: t.days, [field]: n } }
    setEdits(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="p-3">
      {Object.keys(HOLDBACKS).map((id) => {
        const reservoir = rows.find((r) => r.reservoir.id === id)?.reservoir
        if (!reservoir) return null
        const terms = termsFor(id, edits)
        return (
          <section key={id} className="mb-3">
            <h3 className="section-title">{reservoir.name}: water held back</h3>
            <table className="table table-sm flow-table mb-1">
              <thead>
                <tr>
                  <th>Hold-back</th>
                  <th className="text-end">cfs</th>
                  <th className="text-end">days</th>
                  <th className="text-end">Ac-Ft</th>
                </tr>
              </thead>
              <tbody>
                {terms.map((t) => (
                  <tr key={t.key}>
                    <td>{t.label}</td>
                    {(['cfs', 'days'] as const).map((f) => (
                      <td key={f}>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className="form-control form-control-sm"
                          aria-label={`${t.label}, ${f}`}
                          value={t[f]}
                          onChange={(e) => setTerm(id, t, f, e.target.value)}
                        />
                      </td>
                    ))}
                    <td className="text-end">{fmt(holdbackAf([t]))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="small text-body-secondary mb-0">Held-back water is subtracted from what counts as usable. Edits are saved in this browser.</p>
          </section>
        )
      })}

      <div className="table-responsive summary-wrap">
        <table className="table table-hover align-middle summary-table mb-0">
          <thead className="table-light">
            <tr>
              <th>Reservoir</th>
              <th className="text-end">Volume (Ac-Ft)</th>
              <th className="text-end">Min. pool (Ac-Ft)</th>
              <th className="text-end">Held back (Ac-Ft)</th>
              <th className="text-end">Usable (Ac-Ft)</th>
              <th className="text-end">24 h change (Ac-Ft/d)</th>
              <th className="text-end">24 h change (cfs)</th>
              <th>Days to min. / full</th>
              {RELEASE_DAYS.map((d) => (
                <th key={d} className="text-end">
                  Release for {d} d (cfs)
                </th>
              ))}
              {showSeason && <th className="text-end">At season end (Ac-Ft)</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((d) => {
              const { reservoir } = d.row
              return (
                <tr key={reservoir.id}>
                  <th scope="row">{reservoir.name}</th>
                  <td className="text-end">{fmt(d.row.volumeAf)}</td>
                  <td className="text-end">
                    <span title={reservoir.minBasis} className={reservoir.minBasis ? 'has-tip' : undefined}>
                      {fmt(d.minAf, 1)}
                    </span>
                  </td>
                  <td className="text-end">{d.holdbackAf ? fmt(d.holdbackAf) : '—'}</td>
                  <td className={`text-end fw-semibold ${d.usableAf !== undefined && d.usableAf <= 0 ? 'alert-red' : ''}`}>{fmt(d.usableAf)}</td>
                  <td className="text-end">{fmtSigned(d.rateAfDay)}</td>
                  <td className="text-end">{fmtSigned(d.rateCfs, 1)}</td>
                  <td>
                    {d.daysToMin !== undefined
                      ? `${fmt(d.daysToMin)} d to min.`
                      : d.daysToFull !== undefined
                        ? `${fmt(d.daysToFull)} d to full`
                        : d.rateAfDay === undefined
                          ? '—'
                          : 'Holding'}
                  </td>
                  {RELEASE_DAYS.map((days) => (
                    <td key={days} className="text-end">
                      {fmt(d.releases.find((r) => r.days === days)?.cfs, 1)}
                    </td>
                  ))}
                  {showSeason && <td className="text-end">{d.seasonDaysLeft > 0 ? fmt(d.seasonEndAf) : '—'}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="small text-body-secondary mt-2 mb-0">
        Rates come from the gauge's last 24 h change, so a dam release or gate change shows up at once but is not projected. Usable = volume − minimum pool − hold-backs.
        {showSeason && ' The season-end projection assumes the current rate continues to Nov 30.'}
      </p>
    </div>
  )
}
