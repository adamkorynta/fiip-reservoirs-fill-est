import { RDA_AREAS } from '../config/rda.ts'
import type { DailyPoint, RdaArea } from '../types.ts'
import { loadDailySeries } from './aquarius.ts'

/** Recent pace is the average daily use over this many calendar days. */
export const PACE_DAYS = 14
/** If the newest value is older than this many days, the season is treated as over (no projection). */
const ACTIVE_WITHIN_DAYS = 3
const DAY_MS = 864e5

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY_MS)

export interface RdaChartPoint {
  date: string
  /** Cumulative use through this day (undefined after the data ends). */
  used?: number
  /** Remaining RDA after this day (annual minus used). */
  remaining?: number
  /** Daily use on this day. */
  daily?: number
  /** Projection at the recent pace, from the last data day onward. */
  usedTrend?: number
  remainingTrend?: number
}

export interface RdaRow {
  area: RdaArea
  year: number
  /** True when the portal returned no values for this year up to the as-of day. */
  noData: boolean
  usedAf: number
  pctUsed: number
  remainingAf: number
  /** Newest daily value and its date. */
  latest?: DailyPoint
  /** Average daily use over the last PACE_DAYS days to the newest value (Ac-Ft/day). */
  paceAfDay: number
  /** False once the season has ended (no recent values), so there is no projection. */
  active: boolean
  /** Date the RDA would be fully used at the recent pace, if that falls within the year. */
  exhaustDate?: string
  daysToExhaust?: number
  chart: RdaChartPoint[]
}

/** Cumulative series, recent pace and projection for one area, as of `asOf` (YYYY-MM-DD). */
export function computeRda(area: RdaArea, daily: DailyPoint[], asOf: string): RdaRow {
  const year = Number(asOf.slice(0, 4))
  const yearEnd = `${year}-12-31`
  const byDate = new Map(daily.map((p) => [p.date, p.v]))
  const latest = daily.length ? daily[daily.length - 1] : undefined
  const last = latest?.date
  const usedAf = daily.reduce((s, p) => s + p.v, 0)
  const remainingAf = area.annualAf - usedAf

  const active = last !== undefined && daysBetween(last, asOf) <= ACTIVE_WITHIN_DAYS
  let paceAfDay = 0
  if (last) {
    const from = addDays(last, -(PACE_DAYS - 1))
    paceAfDay = daily.filter((p) => p.date >= from).reduce((s, p) => s + p.v, 0) / PACE_DAYS
  }
  const projecting = active && paceAfDay > 0 && remainingAf > 0
  const daysToExhaust = projecting ? Math.ceil(remainingAf / paceAfDay) : undefined
  const exhaustDay = last && daysToExhaust !== undefined ? addDays(last, daysToExhaust) : undefined
  const exhaustThisYear = exhaustDay !== undefined && exhaustDay <= yearEnd

  // The projection is drawn to the day the RDA runs out (if that is this year) or to year end.
  const trendEnd = exhaustThisYear ? exhaustDay : yearEnd
  const chart: RdaChartPoint[] = []
  let cum = 0
  for (let d = `${year}-01-01`; d <= yearEnd; d = addDays(d, 1)) {
    const v = byDate.get(d)
    if (v !== undefined) cum += v
    const point: RdaChartPoint = { date: d }
    if (last && d <= last) {
      point.used = cum
      point.remaining = area.annualAf - cum
      point.daily = v
    }
    if (active && last && d >= last && d <= trendEnd) {
      const used = usedAf + paceAfDay * daysBetween(last, d)
      point.usedTrend = used
      point.remainingTrend = area.annualAf - used
    }
    chart.push(point)
  }

  return {
    area,
    year,
    noData: daily.length === 0,
    usedAf,
    pctUsed: (usedAf / area.annualAf) * 100,
    remainingAf,
    latest,
    paceAfDay,
    active,
    exhaustDate: exhaustThisYear ? exhaustDay : undefined,
    daysToExhaust: exhaustThisYear ? daysToExhaust : undefined,
    chart,
  }
}

/** Loads the calendar year to `asOf` for every area; areas whose request fails are listed in `failed`. */
export async function loadRda(asOf: string): Promise<{ rows: RdaRow[]; failed: string[] }> {
  const from = `${asOf.slice(0, 4)}-01-01`
  const rows: RdaRow[] = []
  const failed: string[] = []
  const queue = [...RDA_AREAS]
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      for (let a = queue.shift(); a; a = queue.shift()) {
        try {
          rows.push(computeRda(a, await loadDailySeries(a.datasetId, from, asOf), asOf))
        } catch {
          failed.push(a.name)
        }
      }
    }),
  )
  if (failed.length === RDA_AREAS.length) throw new Error('every Web Portal request failed')
  const order = new Map(RDA_AREAS.map((a, i) => [a.id, i]))
  return { rows: rows.sort((x, y) => (order.get(x.area.id) ?? 0) - (order.get(y.area.id) ?? 0)), failed }
}
