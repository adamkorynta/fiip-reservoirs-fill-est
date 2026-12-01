/**
 * Fetches the latest ~24 h of every dataset used by the app from the CSKT AQUARIUS
 * Web Portal and writes public/data/latest.json.
 *
 * Why a build-time script: the portal sends no CORS headers and gates access with a
 * session cookie, so a static GitHub Pages site cannot call it from the browser.
 * The portal requires acknowledging its "Provisional Data Disclaimer" to get a session;
 * this script does that (POST /AcceptDisclaimer) the same way the Accept button does.
 *
 * Run: node scripts/fetch-data.ts   (Node >= 22.18 runs TypeScript natively)
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { RESERVOIRS } from '../src/config/reservoirs.ts'
import type { LatestData, SeriesSnapshot } from '../src/types.ts'

const BASE = 'https://cskt.aquaticinformatics.net'
const OUT = new URL('../public/data/latest.json', import.meta.url)

const cookies = new Map<string, string>()

function storeCookies(res: Response) {
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    cookies.set(pair.slice(0, i), pair.slice(i + 1))
  }
}

async function portal(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  headers.set('cookie', [...cookies].map(([k, v]) => `${k}=${v}`).join('; '))
  const res = await fetch(BASE + path, { ...init, headers, redirect: 'manual' })
  storeCookies(res)
  return res
}

async function openSession() {
  await portal('/Disclaimer')
  const res = await portal('/AcceptDisclaimer', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ returnUrl: '/Data' }),
  })
  if (res.status !== 302) throw new Error(`AcceptDisclaimer returned ${res.status}`)
}

interface ChartResponse {
  Series?: { TooltipSuffix?: string; Data?: { Time: string; Value: number | null }[] }[]
}

async function fetchSeries(datasetId: number): Promise<SeriesSnapshot | null> {
  const res = await portal('/Data/Dataset_Chart', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ dataset: String(datasetId), interval: 'Latest', alldata: 'false', calendar: '1' }),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const json = (await res.json()) as ChartResponse
  const series = json.Series?.[0]
  const pts = (series?.Data ?? []).filter((p): p is { Time: string; Value: number } => typeof p.Value === 'number')
  if (!series || pts.length === 0) return null // dataset exists but has no data in the window
  const toPoint = (p: { Time: string; Value: number }) => ({ t: p.Time, v: p.Value })
  return { unit: series.TooltipSuffix ?? '', first: toPoint(pts[0]), last: toPoint(pts[pts.length - 1]) }
}

async function main() {
  const ids = new Set<number>()
  for (const r of RESERVOIRS) {
    ids.add(r.volumeDatasetId)
    for (const t of [...r.inflow, ...r.outflow]) if (t.datasetId) ids.add(t.datasetId)
  }

  await openSession()
  const data: LatestData = { generatedAt: new Date().toISOString(), series: {} }
  const failures: string[] = []

  const queue = [...ids]
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
        try {
          const snap = await fetchSeries(id)
          if (snap) data.series[id] = snap
          else console.warn(`dataset ${id}: no data in the last window`)
        } catch (e) {
          failures.push(`${id}: ${(e as Error).message}`)
        }
      }
    }),
  )

  if (failures.length) console.warn('Failed datasets:\n  ' + failures.join('\n  '))
  const got = Object.keys(data.series).length
  console.log(`Fetched ${got}/${ids.size} datasets`)
  // Refuse to publish a snapshot with no reservoir data at all.
  if (!RESERVOIRS.some((r) => data.series[r.volumeDatasetId])) throw new Error('No reservoir volumes were fetched')

  await mkdir(new URL('./', OUT), { recursive: true })
  await writeFile(OUT, JSON.stringify(data, null, 1) + '\n')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
