import { useEffect, useState } from 'react'
import { DISCLAIMER } from './config/reservoirs.ts'
import { fmtTime } from './lib/calc.ts'
import { useReservoirs } from './lib/useReservoirs.ts'
import { MapView } from './components/MapView.tsx'
import { SummaryTable } from './components/SummaryTable.tsx'

type View = 'table' | 'map'
const readView = (): View => (location.hash === '#map' ? 'map' : 'table')

export default function App() {
  const [view, setView] = useState<View>(readView)
  const { rows, data, error, setOverride, hasOverrides, clearOverrides } = useReservoirs()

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
      <nav className="navbar bg-body-tertiary border-bottom px-3">
        <span className="navbar-brand mb-0 h1 fs-5">Reservoir Fill Estimator</span>
        <ul className="nav nav-pills">
          {(['table', 'map'] as const).map((v) => (
            <li className="nav-item" key={v}>
              <button type="button" className={`nav-link ${view === v ? 'active' : ''}`} onClick={() => go(v)}>
                {v === 'table' ? 'Table' : 'Map'}
              </button>
            </li>
          ))}
        </ul>
        <div className="small text-body-secondary ms-lg-auto">
          {data ? <>Gauge data as of {fmtTime(data.generatedAt)}</> : 'Loading gauge data…'}
          {hasOverrides && (
            <button type="button" className="btn btn-outline-secondary btn-sm ms-2" onClick={clearOverrides}>
              Reset manual inputs
            </button>
          )}
        </div>
      </nav>

      {error && <div className="alert alert-warning rounded-0 mb-0 py-2 small">{error}</div>}

      <main className="flex-grow-1">
        {view === 'table' ? <SummaryTable rows={rows} setOverride={setOverride} /> : <MapView rows={rows} setOverride={setOverride} />}
      </main>

      <footer className="small text-body-secondary px-3 py-2 border-top">{DISCLAIMER}</footer>
    </div>
  )
}
