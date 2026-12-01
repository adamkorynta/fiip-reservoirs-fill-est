import { CFS_DAY_TO_AF } from '../config/reservoirs.ts'
import type { FlowTerm, LatestData, Reservoir } from '../types.ts'

/** Gauge data older than this is flagged stale. */
const STALE_HOURS = 12
/** A 24 h change is only reported when the window really spans about a day. */
const MIN_SPAN_H = 20
/** Daily changes smaller than this (Ac-Ft) count as steady, i.e. gauge noise. */
const STEADY_AF = 1

export type Source = 'override' | 'gauge' | 'default'

export interface TermValue {
  term: FlowTerm
  cfs: number
  source: Source
  /** Timestamp of the gauge reading, when a gauge was used. */
  gaugeTime?: string
  stale: boolean
}

export interface ReservoirRow {
  reservoir: Reservoir
  volumeAf: number
  volumeSource: 'gauge' | 'sheet'
  volumeTime?: string
  volumeStale: boolean
  /** Volume ~24 h before the latest reading (the "yesterday" check), if the gauge spans a day. */
  yesterdayAf?: number
  /** Net change over the last ~24 h from the volume gauge, if available. */
  change24hAf?: number
  /** Direction actually observed over the last 24 h. */
  observedTrend?: 'filling' | 'drawing' | 'steady'
  /** True when the observed 24 h direction contradicts the estimated net rate. */
  trendDisagrees: boolean
  pctFull: number
  diffMaxAf: number
  diffMinAf: number
  inflow: TermValue[]
  outflow: TermValue[]
  inflowCfs: number
  outflowCfs: number
  inflowAfDay: number
  outflowAfDay: number
  netAfDay: number
  /** Days until full at the current net rate (only when filling). */
  fillDays?: number
  /** Days until minimum pool at the current net rate (only when drawing down). */
  drawdownDays?: number
}

export type Overrides = Record<string, number>

export const overrideKey = (reservoirId: string, termKey: string, dir: 'in' | 'out') => `${reservoirId}:${dir}:${termKey}`

const hoursBetween = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 36e5

function resolveTerm(term: FlowTerm, key: string, data: LatestData | null, overrides: Overrides): TermValue {
  const sign = term.sign ?? 1
  const factor = term.factor ?? 1
  const ov = overrides[key]
  if (ov !== undefined) return { term, cfs: ov * sign, source: 'override', stale: false }
  const snap = term.datasetId ? data?.series[term.datasetId] : undefined
  if (snap && data) {
    return {
      term,
      cfs: Math.max(0, snap.last.v) * factor * sign,
      source: 'gauge',
      gaugeTime: snap.last.t,
      stale: hoursBetween(data.generatedAt, snap.last.t) > STALE_HOURS,
    }
  }
  return { term, cfs: term.defaultCfs * sign, source: 'default', stale: false }
}

export function computeRow(r: Reservoir, data: LatestData | null, overrides: Overrides): ReservoirRow {
  const vol = data?.series[r.volumeDatasetId]
  const volumeAf = vol ? vol.last.v : r.sheetVolumeAf
  const span = vol ? hoursBetween(vol.first.t, vol.last.t) : 0

  const inflow = r.inflow.map((t) => resolveTerm(t, overrideKey(r.id, t.key, 'in'), data, overrides))
  const outflow = r.outflow.map((t) => resolveTerm(t, overrideKey(r.id, t.key, 'out'), data, overrides))
  const sum = (xs: TermValue[]) => xs.reduce((s, x) => s + x.cfs, 0)
  const inflowCfs = sum(inflow)
  const outflowCfs = sum(outflow)
  const netAfDay = (inflowCfs - outflowCfs) * CFS_DAY_TO_AF
  const diffMaxAf = r.maxAf - volumeAf
  const diffMinAf = volumeAf - r.minAf
  const yesterdayAf = vol && span >= MIN_SPAN_H ? vol.first.v : undefined
  const change24hAf = yesterdayAf === undefined ? undefined : volumeAf - yesterdayAf
  const observedTrend = change24hAf === undefined ? undefined : change24hAf > STEADY_AF ? 'filling' : change24hAf < -STEADY_AF ? 'drawing' : 'steady'

  return {
    reservoir: r,
    volumeAf,
    volumeSource: vol ? 'gauge' : 'sheet',
    volumeTime: vol?.last.t,
    volumeStale: !!vol && !!data && hoursBetween(data.generatedAt, vol.last.t) > STALE_HOURS,
    yesterdayAf,
    change24hAf,
    observedTrend,
    trendDisagrees:
      (observedTrend === 'filling' && netAfDay < 0) || (observedTrend === 'drawing' && netAfDay > 0),
    pctFull: (volumeAf / r.maxAf) * 100,
    diffMaxAf,
    diffMinAf,
    inflow,
    outflow,
    inflowCfs,
    outflowCfs,
    inflowAfDay: inflowCfs * CFS_DAY_TO_AF,
    outflowAfDay: outflowCfs * CFS_DAY_TO_AF,
    netAfDay,
    fillDays: netAfDay > 0 && diffMaxAf > 0 ? diffMaxAf / netAfDay : undefined,
    drawdownDays: netAfDay < 0 && diffMinAf > 0 ? diffMinAf / -netAfDay : undefined,
  }
}

export const fmt = (n: number | undefined, digits = 0) =>
  n === undefined || !Number.isFinite(n)
    ? '—'
    : n.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const fmtTime = (iso: string | undefined) =>
  iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'

/**
 * Alert levels copied from the source spreadsheet's conditional formatting:
 * % Full is red below 10 or above 90 and yellow for 10-20 and 80-90; fill / drawdown days are
 * red for 7 days or fewer and yellow for 7-14 days.
 */
export type Alert = 'red' | 'yellow' | 'ok'

export const ALERT_COLOR: Record<Alert, string> = { red: '#d6455f', yellow: '#ffad1e', ok: '#00bba2' }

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
export const fillColor = (pct: number) => ALERT_COLOR[pctAlert(pct)]
