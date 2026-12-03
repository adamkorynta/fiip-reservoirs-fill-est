import { CFS_DAY_TO_AF } from '../config/reservoirs.ts'
import type { DailyPoint, FlowTerm, LatestData, Reservoir } from '../types.ts'

/** Gauge data older than this is flagged stale. */
const STALE_HOURS = 12
/** A 24 h change is only reported when the window really spans about a day. */
const MIN_SPAN_H = 20
/** Daily changes smaller than this (Ac-Ft) count as steady, i.e. gauge noise. */
const STEADY_AF = 1
/**
 * The estimated rate (Ac-Ft/day) and the observed 24 h change (Ac-Ft) are flagged for checking when they
 * differ by more than this fraction of the larger of the two, but never for less than the floor below.
 */
const CHECK_RELATIVE = 0.25
const CHECK_MIN_AF = 10

/** `missing`: no gauge reading and nothing entered, so the value must be supplied by the user. */
export type Source = 'override' | 'gauge' | 'missing'

export interface TermValue {
  term: FlowTerm
  /** Value as shown/entered (cfs, before the term's sign); undefined when missing. */
  raw?: number
  /** Signed contribution to the total (cfs); undefined when missing. */
  cfs?: number
  source: Source
  /** Timestamp of the gauge reading, when a gauge was used. */
  gaugeTime?: string
  stale: boolean
}

/**
 * Everything is optional because nothing is assumed: a value that has no gauge reading and was not
 * entered by the user stays undefined, and anything derived from it stays undefined too.
 */
export interface ReservoirRow {
  reservoir: Reservoir
  volumeAf?: number
  volumeTime?: string
  volumeStale: boolean
  /** Volume ~24 h before the latest reading (the "yesterday" check), if the gauge spans a day. */
  yesterdayAf?: number
  /** Net change over the last ~24 h from the volume gauge, if available. */
  change24hAf?: number
  /** Daily volumes for the sparkline (oldest first), if available. */
  trend?: DailyPoint[]
  /** Direction actually observed over the last 24 h. */
  observedTrend?: 'filling' | 'drawing' | 'steady'
  /**
   * Why the estimate looks wrong against the gauge: the directions contradict, or the sizes differ by more
   * than the tolerance. Only evaluated when the water balance is complete and a 24 h change is available.
   */
  checkReason?: 'direction' | 'magnitude'
  pctFull?: number
  diffMaxAf?: number
  diffMinAf?: number
  inflow: TermValue[]
  outflow: TermValue[]
  /** Totals are only reported when every term on that side has a value. */
  inflowCfs?: number
  outflowCfs?: number
  inflowAfDay?: number
  outflowAfDay?: number
  netAfDay?: number
  /** Days until full at the current net rate (only when filling). */
  fillDays?: number
  /** Days until minimum pool at the current net rate (only when drawing down). */
  drawdownDays?: number
  /** Names of inputs still needed before the water balance is complete. */
  missing: string[]
}

export type Overrides = Record<string, number>

export const overrideKey = (reservoirId: string, termKey: string, dir: 'in' | 'out') => `${reservoirId}:${dir}:${termKey}`

const hoursBetween = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 36e5

function resolveTerm(term: FlowTerm, key: string, data: LatestData | null, overrides: Overrides): TermValue {
  const sign = term.sign ?? 1
  const ov = overrides[key]
  if (ov !== undefined) return { term, raw: ov, cfs: ov * sign, source: 'override', stale: false }
  const snap = term.datasetId ? data?.series[term.datasetId] : undefined
  if (snap && data) {
    const raw = Math.max(0, snap.last.v) * (term.factor ?? 1)
    return {
      term,
      raw,
      cfs: raw * sign,
      source: 'gauge',
      gaugeTime: snap.last.t,
      stale: hoursBetween(data.generatedAt, snap.last.t) > STALE_HOURS,
    }
  }
  return { term, source: 'missing', stale: false }
}

/** Sum of a side's terms, or undefined if any term is missing. */
function total(terms: TermValue[]): number | undefined {
  let sum = 0
  for (const t of terms) {
    if (t.cfs === undefined) return undefined
    sum += t.cfs
  }
  return sum
}

function checkReason(net: number | undefined, change: number | undefined, trend: ReservoirRow['observedTrend']): ReservoirRow['checkReason'] {
  if (net === undefined || change === undefined) return undefined
  if ((trend === 'filling' && net < 0) || (trend === 'drawing' && net > 0)) return 'direction'
  const tolerance = Math.max(CHECK_MIN_AF, CHECK_RELATIVE * Math.max(Math.abs(net), Math.abs(change)))
  return Math.abs(net - change) > tolerance ? 'magnitude' : undefined
}

export function computeRow(r: Reservoir, data: LatestData | null, overrides: Overrides): ReservoirRow {
  const vol = data?.series[r.volumeDatasetId]
  const volumeAf = vol?.last.v
  const span = vol ? hoursBetween(vol.first.t, vol.last.t) : 0

  const inflow = r.inflow.map((t) => resolveTerm(t, overrideKey(r.id, t.key, 'in'), data, overrides))
  const outflow = r.outflow.map((t) => resolveTerm(t, overrideKey(r.id, t.key, 'out'), data, overrides))
  const inflowCfs = total(inflow)
  const outflowCfs = total(outflow)
  const netAfDay = inflowCfs !== undefined && outflowCfs !== undefined ? (inflowCfs - outflowCfs) * CFS_DAY_TO_AF : undefined
  const diffMaxAf = volumeAf === undefined ? undefined : r.maxAf - volumeAf
  const diffMinAf = volumeAf === undefined ? undefined : volumeAf - r.minAf
  const yesterdayAf = vol && span >= MIN_SPAN_H ? vol.first.v : undefined
  const change24hAf = yesterdayAf === undefined || volumeAf === undefined ? undefined : volumeAf - yesterdayAf
  const observedTrend = change24hAf === undefined ? undefined : change24hAf > STEADY_AF ? 'filling' : change24hAf < -STEADY_AF ? 'drawing' : 'steady'

  const missing = [
    ...(volumeAf === undefined ? ['Current volume (no gauge data)'] : []),
    ...[...inflow.map((t) => ({ t, dir: 'Inflow' })), ...outflow.map((t) => ({ t, dir: 'Outflow' }))].filter(({ t }) => t.source === 'missing').map(({ t, dir }) => `${dir}: ${t.term.label}`),
  ]

  return {
    reservoir: r,
    volumeAf,
    volumeTime: vol?.last.t,
    volumeStale: !!vol && !!data && hoursBetween(data.generatedAt, vol.last.t) > STALE_HOURS,
    yesterdayAf,
    change24hAf,
    trend: data?.trends[r.volumeDatasetId],
    observedTrend,
    checkReason: checkReason(netAfDay, change24hAf, observedTrend),
    pctFull: volumeAf === undefined ? undefined : (volumeAf / r.maxAf) * 100,
    diffMaxAf,
    diffMinAf,
    inflow,
    outflow,
    inflowCfs,
    outflowCfs,
    inflowAfDay: inflowCfs === undefined ? undefined : inflowCfs * CFS_DAY_TO_AF,
    outflowAfDay: outflowCfs === undefined ? undefined : outflowCfs * CFS_DAY_TO_AF,
    netAfDay,
    fillDays: netAfDay !== undefined && diffMaxAf !== undefined && netAfDay > 0 && diffMaxAf > 0 ? diffMaxAf / netAfDay : undefined,
    drawdownDays: netAfDay !== undefined && diffMinAf !== undefined && netAfDay < 0 && diffMinAf > 0 ? diffMinAf / -netAfDay : undefined,
    missing,
  }
}

export const fmt = (n: number | undefined, digits = 0) =>
  n === undefined || !Number.isFinite(n)
    ? '—'
    : n.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const fmtSigned = (n: number | undefined, digits = 0) => (n === undefined ? '—' : `${n > 0 ? '+' : ''}${fmt(n, digits)}`)

export const fmtTime = (iso: string | undefined) =>
  iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'

/**
 * Alert levels copied from the source spreadsheet's conditional formatting:
 * % Full is red below 10 or above 90 and yellow for 10-20 and 80-90; fill / drawdown days are
 * red for 7 days or fewer and yellow for 7-14 days.
 */
export type Alert = 'red' | 'yellow' | 'ok'

export const ALERT_COLOR: Record<Alert, string> = { red: '#d6455f', yellow: '#ffad1e', ok: '#00bba2' }
/** Marker colour when there is no volume to colour by. */
export const UNKNOWN_COLOR = '#9aa8ab'

export function pctAlert(pct: number): Alert {
  if (pct < 10 || pct > 90) return 'red'
  if (pct <= 20 || pct >= 80) return 'yellow'
  return 'ok'
}

export function daysAlert(days: number | undefined): Alert {
  if (days === undefined) return 'ok'
  if (days <= 7) return 'red'
  if (days <= 14) return 'yellow'
  return 'ok'
}

/** Marker / bar colour for a % full value; the "ok" green is the spreadsheet's data-bar colour. */
export const fillColor = (pct: number | undefined) => (pct === undefined ? UNKNOWN_COLOR : ALERT_COLOR[pctAlert(pct)])
