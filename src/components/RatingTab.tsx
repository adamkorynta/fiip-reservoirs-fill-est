import { useState } from 'react'
import { fmt } from '../lib/calc.ts'
import { distinctValues, lookup, weirRows, type RatingCurve, type RatingRow, type RatingVariable } from '../lib/rating.ts'
import { cfsToAfDay } from '../lib/weir.ts'

const STORAGE_KEY = 'reservoirs-fill-est:rating-curves:v3'
/** Earlier formats, converted on first load: v1 had one fixed depth column, v2 one fixed flow column. */
const V2_KEY = 'reservoirs-fill-est:rating-curves:v2'
const V1_KEY = 'reservoirs-fill-est:rating-curves:v1'

interface Saved {
  curves: RatingCurve[]
  selectedId: string
}

const newId = () => crypto.randomUUID()

/** Outputs named in cfs also show the equivalent in Ac-Ft per day. */
const isCfs = (name: string) => /\bcfs\b/i.test(name)

function defaultState(): Saved {
  const id = newId()
  const input: RatingVariable = { id: newId(), name: 'Depth over weir (ft)' }
  const output: RatingVariable = { id: newId(), name: 'Flow (cfs)' }
  return { curves: [{ id, name: '20 ft suppressed weir', variables: [input], outputs: [output], rows: weirRows(input.id, output.id, 20, 0.4, 2.05, 0.05) }], selectedId: id }
}

const isStrings = (o: unknown): o is Record<string, string> => !!o && typeof o === 'object' && Object.values(o).every((v) => typeof v === 'string')
const isVariables = (a: unknown): a is RatingVariable[] => Array.isArray(a) && a.length > 0 && a.every((v) => typeof v?.id === 'string' && typeof v?.name === 'string')

function isValid(s: Saved | null): s is Saved {
  return (
    !!s &&
    Array.isArray(s.curves) &&
    s.curves.length > 0 &&
    s.curves.every((c) => typeof c.id === 'string' && typeof c.name === 'string' && isVariables(c.variables) && isVariables(c.outputs) && Array.isArray(c.rows) && c.rows.every((r) => isStrings(r.values)))
  )
}

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

const withSelection = (s: Saved, selectedId: string | undefined): Saved => ({ ...s, selectedId: s.curves.some((c) => c.id === selectedId) ? (selectedId as string) : s.curves[0].id })

interface LegacyCurve {
  id: string
  name: string
  variables?: RatingVariable[]
  rows: { depth?: string; flow: string; values?: Record<string, string> }[]
}
interface LegacySaved {
  curves?: LegacyCurve[]
  selectedId?: string
}

/** v1 rows were { depth, flow } and v2 rows { values, flow }: the flow becomes a "Flow (cfs)" output. */
function fromLegacy(old: LegacySaved | null): Saved | null {
  if (!old || !Array.isArray(old.curves) || old.curves.length === 0) return null
  const converted: Saved = {
    curves: old.curves.map((c) => {
      const variables = c.variables ?? [{ id: newId(), name: 'Depth over weir (ft)' }]
      const output = { id: newId(), name: 'Flow (cfs)' }
      return {
        id: c.id,
        name: c.name,
        variables,
        outputs: [output],
        rows: c.rows.map((r) => ({ values: { ...(r.values ?? { [variables[0].id]: r.depth ?? '' }), [output.id]: r.flow } })),
      }
    }),
    selectedId: old.selectedId ?? old.curves[0].id,
  }
  return isValid(converted) ? withSelection(converted, converted.selectedId) : null
}

function load(): Saved {
  const v3 = readJson(STORAGE_KEY) as Saved | null
  if (isValid(v3)) return withSelection(v3, v3.selectedId)
  return fromLegacy(readJson(V2_KEY) as LegacySaved | null) ?? fromLegacy(readJson(V1_KEY) as LegacySaved | null) ?? defaultState()
}

const hasData = (rows: RatingRow[], variableId: string) => rows.some((r) => (r.values[variableId] ?? '').trim() !== '')

type Kind = 'variables' | 'outputs'

/** Rating curves with user-defined input and output columns: rename, add or remove them and the rows, fill a weir curve, look up values. */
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
  const setValue = (i: number, id: string, value: string) => update({ rows: curve.rows.map((r, j) => (j === i ? { values: { ...r.values, [id]: value } } : r)) })

  const addCurve = () => {
    const id = newId()
    commit({
      curves: [...state.curves, { id, name: 'New rating curve', variables: [{ id: newId(), name: 'Depth (ft)' }], outputs: [{ id: newId(), name: 'Flow (cfs)' }], rows: [{ values: {} }] }],
      selectedId: id,
    })
  }
  const deleteCurve = () => {
    if (state.curves.length < 2 || !confirm(`Delete "${curve.name}"?`)) return
    const curves = state.curves.filter((c) => c.id !== curve.id)
    commit({ curves, selectedId: curves[0].id })
  }
  const rename = (kind: Kind, id: string, name: string) => update({ [kind]: curve[kind].map((v) => (v.id === id ? { ...v, name } : v)) })
  const add = (kind: Kind) => update({ [kind]: [...curve[kind], { id: newId(), name: `${kind === 'variables' ? 'Variable' : 'Output'} ${curve[kind].length + 1}` }] })
  const remove = (kind: Kind, v: RatingVariable) => {
    if (curve[kind].length < 2) return
    if (hasData(curve.rows, v.id) && !confirm(`Remove "${v.name}" and its values from every row?`)) return
    update({
      [kind]: curve[kind].filter((x) => x.id !== v.id),
      rows: curve.rows.map((r) => ({ values: Object.fromEntries(Object.entries(r.values).filter(([k]) => k !== v.id)) })),
    })
  }
  const generate = () => {
    const rows = weirRows(primary.id, curve.outputs[0].id, Number(gen.width), Number(gen.from), Number(gen.to), Number(gen.step))
    if (rows.length === 0) return alert('Enter a positive width and step, and a range with the end at or above the start.')
    if (curve.rows.some((r) => Object.values(r.values).some(Boolean)) && !confirm(`Replace the rows of "${curve.name}" with the generated weir curve?`)) return
    update({ rows })
  }

  const result = lookup(curve, inputs)

  /** A column header: the name is editable, with a button to remove the column. */
  const header = (kind: Kind, v: RatingVariable, i: number) => (
    <th key={v.id} style={{ minWidth: '9rem' }}>
      <div className="d-flex gap-1">
        <input className="form-control form-control-sm fw-semibold" aria-label={`${kind === 'variables' ? 'Variable' : 'Output'} ${i + 1} name`} value={v.name} onChange={(e) => rename(kind, v.id, e.target.value)} />
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          aria-label={`Remove ${v.name || 'column'}`}
          title={curve[kind].length < 2 ? `A curve needs at least one ${kind === 'variables' ? 'variable' : 'output'}` : 'Remove this column'}
          disabled={curve[kind].length < 2}
          onClick={() => remove(kind, v)}
        >
          ✕
        </button>
      </div>
    </th>
  )

  return (
    <div className="p-3" style={{ maxWidth: '64rem' }}>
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
        <h3 className="section-title">Look up values</h3>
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
          {curve.outputs.map((o, i) => {
            const r = 'results' in result ? result.results[i] : undefined
            return (
              <div className="stat-tile" key={o.id}>
                <div className="stat-label">{o.name || '(unnamed)'}</div>
                <div className="stat-value">
                  {fmt(r?.value, 2)}
                  {isCfs(o.name) && (
                    <>
                      {' '}
                      · {fmt(r?.value === undefined ? undefined : cfsToAfDay(r.value), 1)} <small>Ac-Ft/day</small>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        {Object.values(inputs).some((v) => v !== '') &&
          ('problem' in result ? [result.problem] : [...new Set(result.results.flatMap((r) => (r.problem ? [r.problem] : [])))]).map((p) => (
            <p key={p} className="small text-warning-emphasis mb-0 mt-1">
              {p}
            </p>
          ))}
        {others.length > 0 && <p className="small text-body-secondary mb-0 mt-1">Values are interpolated along "{primary.name}" among rows whose other inputs match the ones chosen.</p>}
      </section>

      <section className="mb-3">
        <h3 className="section-title">
          Fill “{primary.name || 'first variable'}” and “{curve.outputs[0].name || 'first output'}” with a suppressed weir curve
        </h3>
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
        <p className="small text-body-secondary mb-0 mt-1">Q = 3.33 × width × depth<sup>1.5</sup>, in cfs. The rows can be edited afterwards.</p>
      </section>

      <section>
        <h3 className="section-title">Rows ({curve.rows.length})</h3>
        <div className="table-responsive">
          <table className="table table-sm flow-table mb-2" style={{ minWidth: '28rem' }}>
            <thead>
              <tr>
                {curve.variables.map((v, i) => header('variables', v, i))}
                {curve.outputs.flatMap((o, i) => [header('outputs', o, i), ...(isCfs(o.name) ? [<th key={`${o.id}-af`} className="text-end">Ac-Ft/day</th>] : [])])}
                <th />
              </tr>
            </thead>
            <tbody>
              {curve.rows.map((r, i) => (
                <tr key={i}>
                  {curve.variables.map((v) => cell(v, i, r))}
                  {curve.outputs.flatMap((o) => {
                    const q = (r.values[o.id] ?? '').trim() === '' ? NaN : Number(r.values[o.id])
                    return [cell(o, i, r), ...(isCfs(o.name) ? [<td key={`${o.id}-af`} className="text-end">{Number.isFinite(q) ? fmt(cfsToAfDay(q), 1) : '—'}</td>] : [])]
                  })}
                  <td className="text-end">
                    <button type="button" className="btn btn-outline-secondary btn-sm" aria-label={`Delete row ${i + 1}`} onClick={() => update({ rows: curve.rows.filter((_, j) => j !== i) })}>
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => update({ rows: [...curve.rows, { values: {} }] })}>
            Add row
          </button>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => add('variables')}>
            Add variable
          </button>
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => add('outputs')}>
            Add output
          </button>
        </div>
        <p className="small text-body-secondary mt-2 mb-0">Curves are saved in this browser. An output with "cfs" in its name also gets an Ac-Ft/day column.</p>
      </section>
    </div>
  )

  function cell(v: RatingVariable, i: number, r: RatingRow) {
    return (
      <td key={v.id}>
        <input type="number" step="any" className="form-control form-control-sm" aria-label={`Row ${i + 1} ${v.name}`} value={r.values[v.id] ?? ''} onChange={(e) => setValue(i, v.id, e.target.value)} />
      </td>
    )
  }
}
