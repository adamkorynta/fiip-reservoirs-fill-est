import { useState } from 'react'
import { fmt } from '../lib/calc.ts'
import { distinctValues, lookupFlow, weirRows, type RatingCurve, type RatingRow, type RatingVariable } from '../lib/rating.ts'
import { cfsToAfDay } from '../lib/weir.ts'

const STORAGE_KEY = 'reservoirs-fill-est:rating-curves:v2'
/** v1 curves had a single fixed "depth" column; they are converted on first load. */
const LEGACY_KEY = 'reservoirs-fill-est:rating-curves:v1'

interface Saved {
  curves: RatingCurve[]
  selectedId: string
}

const newId = () => crypto.randomUUID()

function defaultState(): Saved {
  const id = newId()
  const variable: RatingVariable = { id: newId(), name: 'Depth over weir (ft)' }
  return { curves: [{ id, name: '20 ft suppressed weir', variables: [variable], rows: weirRows(variable.id, 20, 0.4, 2.05, 0.05) }], selectedId: id }
}

const isStrings = (o: unknown): o is Record<string, string> => !!o && typeof o === 'object' && Object.values(o).every((v) => typeof v === 'string')

function isValid(s: Saved | null): s is Saved {
  return (
    !!s &&
    Array.isArray(s.curves) &&
    s.curves.length > 0 &&
    s.curves.every(
      (c) =>
        typeof c.id === 'string' &&
        typeof c.name === 'string' &&
        Array.isArray(c.variables) &&
        c.variables.length > 0 &&
        c.variables.every((v) => typeof v.id === 'string' && typeof v.name === 'string') &&
        Array.isArray(c.rows) &&
        c.rows.every((r) => typeof r.flow === 'string' && isStrings(r.values)),
    )
  )
}

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function load(): Saved {
  const v2 = readJson(STORAGE_KEY) as Saved | null
  if (isValid(v2)) return { ...v2, selectedId: v2.curves.some((c) => c.id === v2.selectedId) ? v2.selectedId : v2.curves[0].id }
  const v1 = readJson(LEGACY_KEY) as { curves?: { id: string; name: string; rows: { depth: string; flow: string }[] }[]; selectedId?: string } | null
  if (v1 && Array.isArray(v1.curves) && v1.curves.length > 0) {
    const converted: Saved = {
      curves: v1.curves.map((c) => {
        const variable = { id: newId(), name: 'Depth over weir (ft)' }
        return { id: c.id, name: c.name, variables: [variable], rows: c.rows.map((r) => ({ values: { [variable.id]: r.depth }, flow: r.flow })) }
      }),
      selectedId: v1.selectedId ?? v1.curves[0].id,
    }
    if (isValid(converted)) return { ...converted, selectedId: converted.curves.some((c) => c.id === converted.selectedId) ? converted.selectedId : converted.curves[0].id }
  }
  return defaultState()
}

const hasData = (rows: RatingRow[], variableId: string) => rows.some((r) => (r.values[variableId] ?? '').trim() !== '')

/** Rating curves with user-defined variables: rename, add or remove variables and rows, fill a weir curve, and look up a flow. */
export function RatingTab() {
  const [state, setState] = useState<Saved>(load)
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const [gen, setGen] = useState({ width: '20', from: '0.4', to: '2', step: '0.05' })

  const curve = state.curves.find((c) => c.id === state.selectedId) ?? state.curves[0]
  const [primary, ...others] = curve.variables

  const commit = (next: Saved) => {
    setState(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }
  const update = (patch: Partial<RatingCurve>) => commit({ ...state, curves: state.curves.map((c) => (c.id === curve.id ? { ...c, ...patch } : c)) })
  const setRow = (i: number, patch: (r: RatingRow) => RatingRow) => update({ rows: curve.rows.map((r, j) => (j === i ? patch(r) : r)) })
  const blankRow = (): RatingRow => ({ values: {}, flow: '' })

  const addCurve = () => {
    const id = newId()
    commit({ curves: [...state.curves, { id, name: 'New rating curve', variables: [{ id: newId(), name: 'Depth (ft)' }], rows: [blankRow()] }], selectedId: id })
  }
  const deleteCurve = () => {
    if (state.curves.length < 2 || !confirm(`Delete "${curve.name}"?`)) return
    const curves = state.curves.filter((c) => c.id !== curve.id)
    commit({ curves, selectedId: curves[0].id })
  }
  const renameVariable = (id: string, name: string) => update({ variables: curve.variables.map((v) => (v.id === id ? { ...v, name } : v)) })
  const addVariable = () => update({ variables: [...curve.variables, { id: newId(), name: `Variable ${curve.variables.length + 1}` }] })
  const removeVariable = (v: RatingVariable) => {
    if (curve.variables.length < 2) return
    if (hasData(curve.rows, v.id) && !confirm(`Remove "${v.name}" and its values from every row?`)) return
    update({
      variables: curve.variables.filter((x) => x.id !== v.id),
      rows: curve.rows.map((r) => ({ ...r, values: Object.fromEntries(Object.entries(r.values).filter(([k]) => k !== v.id)) })),
    })
  }
  const generate = () => {
    const rows = weirRows(primary.id, Number(gen.width), Number(gen.from), Number(gen.to), Number(gen.step))
    if (rows.length === 0) return alert('Enter a positive width and step, and a range with the end at or above the start.')
    if (curve.rows.some((r) => r.flow || Object.values(r.values).some(Boolean)) && !confirm(`Replace the rows of "${curve.name}" with the generated weir curve?`)) return
    update({ rows })
  }

  const result = lookupFlow(curve, inputs)
  const flow = 'flow' in result ? result.flow : undefined
  const validRows = curve.rows.filter((r) => Number.isFinite(Number(r.flow)) && r.flow.trim() !== '').length

  return (
    <div className="p-3" style={{ maxWidth: '60rem' }}>
      <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
        <label className="small">
          Rating curve
          <select className="form-select form-select-sm" value={curve.id} onChange={(e) => commit({ ...state, selectedId: e.target.value })}>
            {state.curves.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name || '(unnamed)'}
              </option>
            ))}
          </select>
        </label>
        <label className="small">
          Name
          <input className="form-control form-control-sm" value={curve.name} onChange={(e) => update({ name: e.target.value })} />
        </label>
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={addCurve}>
          New curve
        </button>
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={deleteCurve} disabled={state.curves.length < 2}>
          Delete curve
        </button>
      </div>

      <section className="mb-3">
        <h3 className="section-title">Flow for these values</h3>
        <div className="d-flex flex-wrap align-items-end gap-3">
          {curve.variables.map((v, i) => (
            <label key={v.id} className="small">
              {v.name || '(unnamed)'}
              {i === 0 ? (
                <input type="number" step="any" className="form-control form-control-sm" value={inputs[v.id] ?? ''} onChange={(e) => setInputs({ ...inputs, [v.id]: e.target.value })} />
              ) : (
                <select className="form-select form-select-sm" value={inputs[v.id] ?? ''} onChange={(e) => setInputs({ ...inputs, [v.id]: e.target.value })}>
                  <option value="">Choose…</option>
                  {distinctValues(curve.rows, v.id).map((n) => (
                    <option key={n} value={String(n)}>
                      {n}
                    </option>
                  ))}
                </select>
              )}
            </label>
          ))}
          <div className="stat-tile">
            <div className="stat-label">Flow</div>
            <div className="stat-value">
              {fmt(flow, 1)} <small>cfs</small> · {fmt(flow === undefined ? undefined : cfsToAfDay(flow), 1)} <small>Ac-Ft/day</small>
            </div>
          </div>
        </div>
        {'problem' in result && Object.values(inputs).some((v) => v !== '') && <p className="small text-warning-emphasis mb-0 mt-1">{result.problem}</p>}
        {others.length > 0 && <p className="small text-body-secondary mb-0 mt-1">Flow is interpolated along "{primary.name}" among rows whose other values match the ones chosen.</p>}
      </section>

      <section className="mb-3">
        <h3 className="section-title">Fill “{primary.name || 'first variable'}” with a suppressed weir curve</h3>
        <div className="d-flex flex-wrap align-items-end gap-2">
          {(
            [
              ['width', 'Weir width (ft)'],
              ['from', 'From (ft)'],
              ['to', 'To (ft)'],
              ['step', 'Step (ft)'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="small">
              {label}
              <input type="number" min="0" step="any" className="form-control form-control-sm" style={{ width: '7rem' }} value={gen[k]} onChange={(e) => setGen({ ...gen, [k]: e.target.value })} />
            </label>
          ))}
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={generate}>
            Fill rows
          </button>
        </div>
        <p className="small text-body-secondary mb-0 mt-1">Q = 3.33 × width × depth<sup>1.5</sup>. The rows can be edited afterwards.</p>
      </section>

      <section>
        <h3 className="section-title">Rows ({validRows} with a flow)</h3>
        <div className="table-responsive">
          <table className="table table-sm flow-table mb-2" style={{ minWidth: '28rem' }}>
            <thead>
              <tr>
                {curve.variables.map((v, i) => (
                  <th key={v.id} style={{ minWidth: '9rem' }}>
                    <div className="d-flex gap-1">
                      <input className="form-control form-control-sm fw-semibold" aria-label={`Variable ${i + 1} name`} value={v.name} onChange={(e) => renameVariable(v.id, e.target.value)} />
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        aria-label={`Remove ${v.name || `variable ${i + 1}`}`}
                        title={curve.variables.length < 2 ? 'A curve needs at least one variable' : 'Remove this variable'}
                        disabled={curve.variables.length < 2}
                        onClick={() => removeVariable(v)}
                      >
                        ✕
                      </button>
                    </div>
                  </th>
                ))}
                <th style={{ minWidth: '7rem' }}>Flow (cfs)</th>
                <th className="text-end">Ac-Ft/day</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {curve.rows.map((r, i) => {
                const q = r.flow.trim() === '' ? NaN : Number(r.flow)
                return (
                  <tr key={i}>
                    {curve.variables.map((v) => (
                      <td key={v.id}>
                        <input
                          type="number"
                          step="any"
                          className="form-control form-control-sm"
                          aria-label={`Row ${i + 1} ${v.name}`}
                          value={r.values[v.id] ?? ''}
                          onChange={(e) => setRow(i, (row) => ({ ...row, values: { ...row.values, [v.id]: e.target.value } }))}
                        />
                      </td>
                    ))}
                    <td>
                      <input type="number" step="any" className="form-control form-control-sm" aria-label={`Row ${i + 1} flow`} value={r.flow} onChange={(e) => setRow(i, (row) => ({ ...row, flow: e.target.value }))} />
                    </td>
                    <td className="text-end">{Number.isFinite(q) ? fmt(cfsToAfDay(q), 1) : '—'}</td>
                    <td className="text-end">
                      <button type="button" className="btn btn-outline-secondary btn-sm" aria-label={`Delete row ${i + 1}`} onClick={() => update({ rows: curve.rows.filter((_, j) => j !== i) })}>
                        ✕
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => update({ rows: [...curve.rows, blankRow()] })}>
            Add row
          </button>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={addVariable}>
            Add variable
          </button>
        </div>
        <p className="small text-body-secondary mt-2 mb-0">Curves are saved in this browser.</p>
      </section>
    </div>
  )
}
