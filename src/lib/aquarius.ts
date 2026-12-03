import { RESERVOIRS } from '../config/reservoirs.ts'
import type { DailyPoint, LatestData, SeriesSnapshot } from '../types.ts'

/** Base URL of the CORS proxy in front of the CSKT Web Portal (see worker/). */
const API = (import.meta.env.VITE_AQUARIUS_API as string | undefined)?.replace(/\/$/, '')
const DAY_MS = 864e5
const CONCURRENCY = 6
/** Days of volume history shown in the sparkline, ending on the data's day. */
const TREND_DAYS = 14

const denverDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver' })
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

interface ChartResponse {
  Series?: { TooltipSuffix?: string; Data?: { Time: string; Value: number | null }[] }[]
}
interface Reading {
  t: string
  v: number
}

async function chart(datasetId: number, extra: Record<string, string>): Promise<{ unit: string; points: Reading[] }> {
  const q = new URLSearchParams({ dataset: String(datasetId), ...extra })
  const res = await fetch(`${API}/chart?${q}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const series = ((await res.json()) as ChartResponse).Series?.[0]
  const points = (series?.Data ?? []).filter((p): p is { Time: string; Value: number } => typeof p.Value === 'number').map((p) => ({ t: p.Time, v: p.Value }))
  return { unit: series?.TooltipSuffix ?? '', points }
}

/** Every dataset the app uses: reservoir volumes plus all gauged inflow/outflow terms. */
function datasetIds(): { all: number[]; volumes: Set<number> } {
  const volumes = new Set<number>()
  const all = new Set<number>()
  for (const r of RESERVOIRS) {
    volumes.add(r.volumeDatasetId)
    all.add(r.volumeDatasetId)
    for (const t of [...r.inflow, ...r.outflow]) if (t.datasetId) all.add(t.datasetId)
  }
  return { all: [...all], volumes }
}

/** Latest ~24 h window: "last" is the newest reading, "first" the oldest (about a day earlier). */
async function latestFor(id: number): Promise<SeriesSnapshot | null> {
  const { unit, points } = await chart(id, { interval: 'Latest' })
  return points.length ? { unit, first: points[0], last: points[points.length - 1] } : null
}

/**
 * Values as of a past local (Denver) day. Volumes use the day's last reading, flows the day's mean
 * (matching the spreadsheet's daily view). "first" is the previous day's last reading, so the
 * same yesterday / 24 h-change columns work for history.
 */
async function dayFor(id: number, isVolume: boolean, date: string): Promise<SeriesSnapshot | null> {
  const noon = Date.parse(`${date}T12:00:00Z`)
  const prev = isoDay(noon - DAY_MS)
  // The portal's end date is exclusive, so ask through the day after the chosen one.
  const { unit, points } = await chart(id, { interval: 'Custom', date: prev, endDate: isoDay(noon + DAY_MS) })
  const byDay = new Map<string, Reading[]>()
  for (const p of points) {
    const d = denverDate.format(new Date(p.t))
    byDay.set(d, [...(byDay.get(d) ?? []), p])
  }
  const today = byDay.get(date)
  if (!today?.length) return null
  const lastOf = (xs: Reading[]) => xs.reduce((a, b) => (b.t > a.t ? b : a))
  const value = (xs: Reading[]) => (isVolume ? lastOf(xs).v : xs.reduce((s, x) => s + x.v, 0) / xs.length)
  const t = lastOf(today).t
  const y = byDay.get(prev)
  return { unit, last: { t, v: value(today) }, first: y?.length ? lastOf(y) : { t, v: value(today) } }
}

/** Last reading of each local day for the TREND_DAYS days ending on `endDate` (YYYY-MM-DD). */
async function trendFor(id: number, endDate: string): Promise<DailyPoint[]> {
  const noon = Date.parse(`${endDate}T12:00:00Z`)
  const { points } = await chart(id, { interval: 'Custom', date: isoDay(noon - (TREND_DAYS - 1) * DAY_MS), endDate: isoDay(noon + DAY_MS) })
  const last = new Map<string, Reading>()
  for (const p of points) {
    const d = denverDate.format(new Date(p.t))
    const cur = last.get(d)
    if (!cur || p.t > cur.t) last.set(d, p)
  }
  return [...last].filter(([d]) => d <= endDate).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, p]) => ({ date, v: p.v })).slice(-TREND_DAYS)
}

async function pool<T>(items: number[], work: (id: number) => Promise<T>): Promise<Map<number, T>> {
  const out = new Map<number, T>()
  const queue = [...items]
  let failures = 0
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
        try {
          out.set(id, await work(id))
        } catch {
          failures++
        }
      }
    }),
  )
  if (failures === items.length) throw new Error('every Web Portal request failed')
  return out
}

/** Live data from Web Portal for `date` (local YYYY-MM-DD), or the latest readings when omitted. */
export async function loadData(date?: string): Promise<LatestData> {
  if (!API) throw new Error('Web Portal proxy is not configured (VITE_AQUARIUS_API)')
  const { all, volumes } = datasetIds()
  const endDay = date ?? denverDate.format(new Date())
  const [results, trendResults] = await Promise.all([
    pool(all, (id) => (date ? dayFor(id, volumes.has(id), date) : latestFor(id))),
    // The sparkline is optional: if its requests fail the rest of the table still loads.
    pool([...volumes], (id) => trendFor(id, endDay)).catch(() => new Map<number, DailyPoint[]>()),
  ])
  const series: LatestData['series'] = {}
  for (const [id, snap] of results) if (snap) series[id] = snap
  // Anchor "now" to the chosen day so a past day is never flagged stale for being old.
  const trends: LatestData['trends'] = {}
  for (const [id, pts] of trendResults) if (pts.length) trends[id] = pts
  return { generatedAt: date ? `${date}T23:59:59Z` : new Date().toISOString(), series, trends }
}

/** The portal stamps RDA daily values at 00:01 in a fixed UTC-6, so a point's date is its time minus 6 h. */
const portalDay = (iso: string) => new Date(Date.parse(iso) - 6 * 36e5).toISOString().slice(0, 10)

/** Daily values (one per day, YYYY-MM-DD) for `from` through `to` inclusive, oldest first. */
export async function loadDailySeries(datasetId: number, from: string, to: string): Promise<DailyPoint[]> {
  if (!API) throw new Error('Web Portal proxy is not configured (VITE_AQUARIUS_API)')
  // The portal's end date is exclusive, so ask through the day after.
  const { points } = await chart(datasetId, { interval: 'Custom', date: from, endDate: isoDay(Date.parse(`${to}T12:00:00Z`) + DAY_MS) })
  const days = new Map<string, number>()
  for (const p of points) {
    const d = portalDay(p.t)
    if (d >= from && d <= to) days.set(d, p.v)
  }
  return [...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, v]) => ({ date, v }))
}
