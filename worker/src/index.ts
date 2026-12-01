/**
 * Minimal CORS proxy for the CSKT AQUARIUS Web Portal.
 *
 * The portal sends no CORS headers and requires acknowledging its "Provisional Data Disclaimer"
 * (a session cookie), so a browser app cannot call it directly. This worker acknowledges the
 * disclaimer the way the Accept button does, then forwards ONLY chart queries for a dataset:
 *
 *   GET /chart?dataset=833381&interval=Latest
 *   GET /chart?dataset=833381&interval=Custom&date=2026-11-01&endDate=2026-11-03
 *
 * Nothing is stored; responses are the portal's JSON.
 */
export interface Env {
  /** Comma-separated browser origins allowed to call this worker. */
  ALLOWED_ORIGINS?: string
}

const BASE = 'https://cskt.aquaticinformatics.net'
const DEFAULT_ORIGINS = ['https://adamkorynta.github.io', 'http://localhost:5173', 'http://localhost:4173']

let cookies = new Map<string, string>()

function remember(res: Response) {
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    cookies.set(pair.slice(0, i), pair.slice(i + 1))
  }
}

const portal = async (path: string, init: RequestInit = {}) => {
  const headers = new Headers(init.headers)
  headers.set('cookie', [...cookies].map(([k, v]) => `${k}=${v}`).join('; '))
  const res = await fetch(BASE + path, { ...init, headers, redirect: 'manual' })
  remember(res)
  return res
}

async function openSession() {
  cookies = new Map()
  await portal('/Disclaimer')
  const res = await portal('/AcceptDisclaimer', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ returnUrl: '/Data' }),
  })
  if (res.status !== 302) throw new Error(`AcceptDisclaimer returned ${res.status}`)
}

async function chart(params: URLSearchParams): Promise<Response> {
  const body = new URLSearchParams({ alldata: 'false', calendar: '1' })
  for (const k of ['dataset', 'interval', 'date', 'endDate']) {
    const v = params.get(k)
    if (v) body.set(k, v)
  }
  const send = () =>
    portal('/Data/Dataset_Chart', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body })
  let res = cookies.size ? await send() : null
  // No session yet, or it expired (the portal redirects to the disclaimer): start a new one once.
  if (!res || res.status >= 300) {
    await openSession()
    res = await send()
  }
  return res
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

function validate(p: URLSearchParams): string | null {
  if (!/^\d{1,9}$/.test(p.get('dataset') ?? '')) return 'dataset must be an integer id'
  const interval = p.get('interval')
  if (interval !== 'Latest' && interval !== 'Custom') return 'interval must be Latest or Custom'
  if (interval === 'Custom' && !(DATE.test(p.get('date') ?? '') && DATE.test(p.get('endDate') ?? ''))) return 'date and endDate must be YYYY-MM-DD'
  return null
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origins = env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()) : DEFAULT_ORIGINS
    const origin = req.headers.get('origin') ?? ''
    const cors: Record<string, string> = { vary: 'origin' }
    if (origins.includes(origin)) cors['access-control-allow-origin'] = origin

    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } })

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'GET' } })
    const url = new URL(req.url)
    if (req.method !== 'GET' || url.pathname !== '/chart') return json(404, { error: 'not found' })
    // Browsers from other sites get no CORS header; also refuse non-browser abuse of the origin list.
    if (origin && !origins.includes(origin)) return json(403, { error: 'origin not allowed' })

    const bad = validate(url.searchParams)
    if (bad) return json(400, { error: bad })
    try {
      const upstream = await chart(url.searchParams)
      if (!upstream.ok) return json(502, { error: `portal returned ${upstream.status}` })
      return new Response(upstream.body, { headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } })
    } catch (e) {
      return json(502, { error: (e as Error).message })
    }
  },
}
