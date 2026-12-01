import { useEffect, useState } from 'react'
import { DISCLAIMER } from './config/reservoirs.ts'
import { fmtTime } from './lib/calc.ts'
import { useReservoirs } from './lib/useReservoirs.ts'
import { MapView } from './components/MapView.tsx'
import { SummaryTable } from './components/SummaryTable.tsx'

type View = 'table' | 'map'
const readView = (): View => (location.hash === '#map' ? 'map' : 'table')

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
          {(['table', 'map'] as const).map((v) => (
            <li className="nav-item" key={v}>
              <button type="button" className={`nav-link ${view === v ? 'active' : ''}`} onClick={() => go(v)}>
                {v === 'table' ? 'Table' : 'Map'}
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
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={refresh} disabled={loading}>
            Refresh
          </button>
          <span>{loading ? 'Loading from the Web Portal…' : data ? (date ? `Daily values for ${date}` : `Live data as of ${fmtTime(data.generatedAt)}`) : ''}</span>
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

      {error && <div className="alert alert-warning rounded-0 mb-0 py-2 small">{error}</div>}

      <main className={`flex-grow-1 ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
        {view === 'table' ? <SummaryTable rows={rows} setOverride={setOverride} /> : <MapView rows={rows} setOverride={setOverride} />}
      </main>

      <footer className="app-footer small px-3 py-2">{DISCLAIMER}</footer>
    </div>
  )
}
