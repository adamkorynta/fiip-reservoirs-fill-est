import { useEffect, useState } from 'react'
import { DISCLAIMER } from './config/reservoirs.ts'
import { fmtTime } from './lib/calc.ts'
import { useRda } from './lib/useRda.ts'
import { useReservoirs } from './lib/useReservoirs.ts'
import { DrawdownTable } from './components/DrawdownTable.tsx'
import { MapView } from './components/MapView.tsx'
import { RatingTab } from './components/RatingTab.tsx'
import { RdaTable } from './components/RdaTable.tsx'
import { SummaryTable } from './components/SummaryTable.tsx'

const VIEW_LABEL = { table: 'Reservoirs', map: 'Map', drawdown: 'Drawdown', rating: 'Rating curves', rda: 'RDA' } as const
type View = keyof typeof VIEW_LABEL
const VIEWS = Object.keys(VIEW_LABEL) as View[]
const readView = (): View => VIEWS.find((v) => location.hash === `#${v}`) ?? 'table'

const denverToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver' }).format(new Date())

/** The chosen day lives in the URL (?date=YYYY-MM-DD) so it survives a refresh and can be shared. */
function readDate(): string | null {
  const d = new URLSearchParams(location.search).get('date')
  const valid = d !== null && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && d < denverToday()
  return valid ? d : null
}

export default function App() {
  const [view, setView] = useState<View>(readView)
  const [date, setDate] = useState<string | null>(readDate)
  const { rows, data, error, loading, refresh, setOverride, hasOverrides, clearOverrides } = useReservoirs(date)
  const today = denverToday()
  const asOf = date ?? today
  const [rdaTick, setRdaTick] = useState(0)
  const rda = useRda(asOf, view === 'rda', rdaTick)
  const busy = view === 'rda' ? rda.loading : loading

  useEffect(() => {
    const url = new URL(location.href)
    if (date) url.searchParams.set('date', date)
    else url.searchParams.delete('date')
    history.replaceState(null, '', url)
  }, [date])

  useEffect(() => {
    const onHash = () => setView(readView())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (v: View) => {
    location.hash = v
    setView(v)
  }

  return (
    <div className="app">
      <nav className="navbar app-header px-3">
        <span className="navbar-brand mb-0 h1 fs-5">
          <img className="brand-mark" src={`${import.meta.env.BASE_URL}favicon-192x192.png`} alt="" width="34" height="34" />
          Reservoir Fill Estimator
        </span>
        <ul className="nav nav-pills">
          {VIEWS.map((v) => (
            <li className="nav-item" key={v}>
              <button type="button" className={`nav-link ${view === v ? 'active' : ''}`} onClick={() => go(v)}>
                {VIEW_LABEL[v]}
              </button>
            </li>
          ))}
        </ul>
        <div className="d-flex flex-wrap align-items-center gap-2 small header-tools ms-lg-auto">
          <label htmlFor="as-of" className="mb-0">
            Date
          </label>
          <input
            id="as-of"
            type="date"
            className="form-control form-control-sm w-auto"
            max={today}
            value={date ?? today}
            onChange={(e) => setDate(e.target.value && e.target.value < today ? e.target.value : null)}
          />
          {date && (
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setDate(null)}>
              Latest
            </button>
          )}
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => (refresh(), setRdaTick((n) => n + 1))} disabled={busy}>
            Refresh
          </button>
          <span>
            {busy
              ? 'Loading from the Web Portal\u2026'
              : view === 'rda'
                ? `RDA use ${asOf.slice(0, 4)}, through ${asOf}`
                : data
                  ? date
                    ? `Daily values for ${date}`
                    : `Live data as of ${fmtTime(data.generatedAt)}`
                  : ''}
          </span>
          {hasOverrides && (
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={clearOverrides}>
              Reset manual inputs
            </button>
          )}
        </div>
      </nav>

      <header className="print-only print-header">
        <h1>Reservoir Fill Estimator</h1>
        <p>
          {data ? (date ? `Daily values for ${date}` : `Live data as of ${fmtTime(data.generatedAt)}`) : 'Data unavailable'} · Printed {new Date().toLocaleString()}
        </p>
      </header>

      {view === 'rda' ? (
        <>
          {rda.error && <div className="alert alert-warning rounded-0 mb-0 py-2 small">{rda.error}</div>}
          {rda.failed.length > 0 && <div className="alert alert-warning rounded-0 mb-0 py-2 small">Some areas could not be loaded: {rda.failed.join(', ')}.</div>}
        </>
      ) : (
        error && <div className="alert alert-warning rounded-0 mb-0 py-2 small">{error}</div>
      )}

      <main className={`flex-grow-1 ${busy ? 'is-loading' : ''}`} aria-busy={busy}>
        {view === 'table' && <SummaryTable rows={rows} setOverride={setOverride} />}
        {view === 'map' && <MapView rows={rows} setOverride={setOverride} />}
        {view === 'drawdown' && <DrawdownTable rows={rows} asOf={asOf} />}
        {view === 'rating' && <RatingTab />}
        {view === 'rda' && <RdaTable rows={rda.rows} year={Number(asOf.slice(0, 4))} />}
      </main>

      <footer className="app-footer small px-3 py-2">{DISCLAIMER}</footer>
    </div>
  )
}
