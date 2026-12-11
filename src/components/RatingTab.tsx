import { useState } from 'react'
import { CFS_DAY_TO_AF } from '../config/reservoirs.ts'
import { fmt } from '../lib/calc.ts'
import { evaluate, EXTRAPOLATION_LABEL, INTERPOLATION_LABEL, stepInputName, weirRows, type Calculator, type Extrapolation, type Interpolation, type Step } from '../lib/rating.ts'

const STORAGE_KEY = 'reservoirs-fill-est:rating-curves:v4'
/** v3 curves had one table with several input and output columns; the first of each becomes a single step. */
const V3_KEY = 'reservoirs-fill-est:rating-curves:v3'

interface Saved {
  calculators: Calculator[]
  selectedId: string
}

const newId = () => crypto.randomUUID()
const newStep = (output: string, patch: Partial<Step> = {}): Step => ({ id: newId(), output, kind: 'table', factor: '', rows: [{ x: '', y: '' }], interp: 'linear', extrap: 'none', ...patch })

/** Depth over a 20 ft weir to flow (a rating table), then flow to volume per day (a factor). */
function defaultState(): Saved {
  const id = newId()
  return {
    calculators: [
      {
        id,
        name: '20 ft suppressed weir',
        input: 'Depth over weir (ft)',
        steps: [newStep('Flow (cfs)', { rows: weirRows(20, 0.4, 2.05, 0.05) }), newStep('Volume per day (Ac-Ft/day)', { kind: 'factor', factor: String(CFS_DAY_TO_AF), rows: [] })],
      },
    ],
    selectedId: id,
  }
}

const isStr = (v: unknown): v is string => typeof v === 'string'
const isRows = (r: unknown): r is { x: string; y: string }[] => Array.isArray(r) && r.every((x) => isStr(x?.x) && isStr(x?.y))

function isValid(s: Saved | null): s is Saved {
  return (
    !!s &&
    Array.isArray(s.calculators) &&
    s.calculators.length > 0 &&
    s.calculators.every(
      (c) =>
        isStr(c.id) &&
        isStr(c.name) &&
        isStr(c.input) &&
        Array.isArray(c.steps) &&
        c.steps.every((st) => isStr(st.id) && isStr(st.output) && (st.kind === 'table' || st.kind === 'factor') && isStr(st.factor) && isRows(st.rows)),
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

const withSelection = (s: Saved, selectedId: string | undefined): Saved => ({ ...s, selectedId: s.calculators.some((c) => c.id === selectedId) ? (selectedId as string) : s.calculators[0].id })

interface V3 {
  curves?: { id: string; name: string; variables: { id: string; name: string }[]; outputs: { id: string; name: string }[]; rows: { values: Record<string, string> }[] }[]
  selectedId?: string
}

function fromV3(old: V3 | null): Saved | null {
  if (!old || !Array.isArray(old.curves) || old.curves.length === 0) return null
  const converted: Saved = {
    calculators: old.curves.map((c) => {
      const x = c.variables[0]
      const y = c.outputs[0]
      const steps = [newStep(y?.name ?? 'Output', { rows: c.rows.map((r) => ({ x: r.values?.[x?.id] ?? '', y: r.values?.[y?.id] ?? '' })) })]
      if (y && /\bcfs\b/i.test(y.name)) steps.push(newStep('Volume per day (Ac-Ft/day)', { kind: 'factor', factor: String(CFS_DAY_TO_AF), rows: [] }))
      return { id: c.id, name: c.name, input: x?.name ?? 'Input', steps }
    }),
    selectedId: old.selectedId ?? old.curves[0].id,
  }
  return isValid(converted) ? withSelection(converted, converted.selectedId) : null
}

function load(): Saved {
  const v4 = readJson(STORAGE_KEY) as Saved | null
  if (isValid(v4)) {
    // Steps saved before interpolation options existed read linearly and never extend.
    const steps = (c: Calculator) => c.steps.map((s) => ({ ...s, interp: s.interp in INTERPOLATION_LABEL ? s.interp : 'linear', extrap: s.extrap in EXTRAPOLATION_LABEL ? s.extrap : 'none' }))
    return withSelection({ ...v4, calculators: v4.calculators.map((c) => ({ ...c, steps: steps(c) })) }, v4.selectedId)
  }
  return fromV3(readJson(V3_KEY) as V3 | null) ?? defaultState()
}

/** Chained calculators: each step turns the previous step's result into the next (e.g. depth to flow to Ac-Ft per day). */
export function RatingTab() {
  const [state, setState] = useState<Saved>(load)
  const [value, setValue] = useState('')
  const [gen, setGen] = useState({ width: '20', from: '0.4', to: '2', step: '0.05' })

  const calc = state.calculators.find((c) => c.id === state.selectedId) ?? state.calculators[0]

  const commit = (next: Saved) => {
    setState(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }
  const update = (patch: Partial<Calculator>) => commit({ ...state, calculators: state.calculators.map((c) => (c.id === calc.id ? { ...c, ...patch } : c)) })
  const updateStep = (id: string, patch: Partial<Step>) => update({ steps: calc.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) })

  const addCalculator = () => {
    const id = newId()
    commit({ calculators: [...state.calculators, { id, name: 'New calculator', input: 'Input', steps: [newStep('Output')] }], selectedId: id })
  }
  const deleteCalculator = () => {
    if (state.calculators.length < 2 || !confirm(`Delete "${calc.name}"?`)) return
    const calculators = state.calculators.filter((c) => c.id !== calc.id)
    commit({ calculators, selectedId: calculators[0].id })
  }
  const removeStep = (s: Step) => {
    const filled = s.kind === 'factor' ? s.factor.trim() !== '' : s.rows.some((r) => r.x || r.y)
    if (filled && !confirm(`Remove the step that produces "${s.output}"?`)) return
    update({ steps: calc.steps.filter((x) => x.id !== s.id) })
  }
  const fill = (s: Step) => {
    const rows = weirRows(Number(gen.width), Number(gen.from), Number(gen.to), Number(gen.step))
    if (rows.length === 0) return alert('Enter a positive width and step, and a range with the end at or above the start.')
    if (s.rows.some((r) => r.x || r.y) && !confirm(`Replace the rows of this step with the generated weir curve?`)) return
    updateStep(s.id, { rows })
  }

  const x = value.trim() === '' ? NaN : Number(value)
  const results = Number.isFinite(x) ? evaluate(calc, x) : []
  const problem = results.find((r) => r.problem)?.problem

  return (
    <div className="p-3" style={{ maxWidth: '60rem' }}>
      <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
        <label className="small">
          Calculator
          <select className="form-select form-select-sm" value={calc.id} onChange={(e) => commit({ ...state, selectedId: e.target.value })}>
            {state.calculators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name || '(unnamed)'}
              </option>
            ))}
          </select>
        </label>
        <label className="small">
          Name
          <input className="form-control form-control-sm" value={calc.name} onChange={(e) => update({ name: e.target.value })} />
        </label>
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={addCalculator}>
          New calculator
        </button>
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={deleteCalculator} disabled={state.calculators.length < 2}>
          Delete calculator
        </button>
      </div>

      <section className="mb-3">
        <h3 className="section-title">Calculate</h3>
        <div className="d-flex flex-wrap align-items-end gap-3">
          <label className="small">
            {calc.input || '(unnamed)'}
            <input type="number" step="any" className="form-control form-control-sm" value={value} onChange={(e) => setValue(e.target.value)} />
          </label>
          {calc.steps.map((s, i) => {
            const r = results[i]
            return (
              <div className="stat-tile" key={s.id}>
                <div className="stat-label">{s.output || '(unnamed)'}</div>
                <div className="stat-value">{fmt(r?.value, 2)}</div>
              </div>
            )
          })}
        </div>
        {problem && <p className="small text-warning-emphasis mb-0 mt-1">{problem}</p>}
        {calc.steps.length === 0 && <p className="small text-body-secondary mb-0 mt-1">Add a step to calculate something from this input.</p>}
      </section>

      <section>
        <h3 className="section-title">Steps</h3>
        {calc.steps.map((s, i) => (
          <div key={s.id} className="border rounded p-2 mb-2">
            <div className="d-flex flex-wrap align-items-end gap-2 mb-2">
              <span className="small fw-semibold align-self-center">Step {i + 1}</span>
              {i === 0 ? (
                <label className="small">
                  Input
                  <input className="form-control form-control-sm" aria-label="Input name" value={calc.input} onChange={(e) => update({ input: e.target.value })} />
                </label>
              ) : (
                <div className="small">
                  Input
                  <div className="form-control form-control-sm bg-body-secondary">{stepInputName(calc, i) || '(unnamed)'}</div>
                </div>
              )}
              <span className="align-self-center" aria-hidden>
                →
              </span>
              <label className="small">
                Output
                <input className="form-control form-control-sm" aria-label={`Step ${i + 1} output name`} value={s.output} onChange={(e) => updateStep(s.id, { output: e.target.value })} />
              </label>
              <label className="small">
                Method
                <select className="form-select form-select-sm" aria-label={`Step ${i + 1} method`} value={s.kind} onChange={(e) => updateStep(s.id, { kind: e.target.value as Step['kind'], rows: s.rows.length ? s.rows : [{ x: '', y: '' }] })}>
                  <option value="table">Rating table</option>
                  <option value="factor">Multiply by a factor</option>
                </select>
              </label>
              {s.kind === 'table' && (
                <>
                  <label className="small">
                    Between rows
                    <select className="form-select form-select-sm" aria-label={`Step ${i + 1} interpolation`} value={s.interp} onChange={(e) => updateStep(s.id, { interp: e.target.value as Interpolation })}>
                      {(Object.keys(INTERPOLATION_LABEL) as Interpolation[]).map((k) => (
                        <option key={k} value={k}>
                          {INTERPOLATION_LABEL[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="small">
                    Outside the table
                    <select className="form-select form-select-sm" aria-label={`Step ${i + 1} extrapolation`} value={s.extrap} onChange={(e) => updateStep(s.id, { extrap: e.target.value as Extrapolation })}>
                      {(Object.keys(EXTRAPOLATION_LABEL) as Extrapolation[]).map((k) => (
                        <option key={k} value={k}>
                          {EXTRAPOLATION_LABEL[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <button type="button" className="btn btn-outline-secondary btn-sm ms-auto" aria-label={`Remove step ${i + 1}`} onClick={() => removeStep(s)}>
                Remove step
              </button>
            </div>

            {s.kind === 'factor' ? (
              <label className="small">
                {s.output || 'Output'} = {stepInputName(calc, i) || 'input'} ×
                <input type="number" step="any" className="form-control form-control-sm d-inline-block ms-2" style={{ width: '10rem' }} aria-label={`Step ${i + 1} factor`} value={s.factor} onChange={(e) => updateStep(s.id, { factor: e.target.value })} />
              </label>
            ) : (
              <>
                <table className="table table-sm flow-table mb-2" style={{ maxWidth: '32rem' }}>
                  <thead>
                    <tr>
                      <th>{stepInputName(calc, i) || '(unnamed)'}</th>
                      <th>{s.output || '(unnamed)'}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {s.rows.map((r, j) => (
                      <tr key={j}>
                        {(['x', 'y'] as const).map((f) => (
                          <td key={f}>
                            <input
                              type="number"
                              step="any"
                              className="form-control form-control-sm"
                              aria-label={`Step ${i + 1} row ${j + 1} ${f === 'x' ? 'input' : 'output'}`}
                              value={r[f]}
                              onChange={(e) => updateStep(s.id, { rows: s.rows.map((row, k) => (k === j ? { ...row, [f]: e.target.value } : row)) })}
                            />
                          </td>
                        ))}
                        <td className="text-end">
                          <button type="button" className="btn btn-outline-secondary btn-sm" aria-label={`Delete step ${i + 1} row ${j + 1}`} onClick={() => updateStep(s.id, { rows: s.rows.filter((_, k) => k !== j) })}>
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="d-flex flex-wrap align-items-end gap-2">
                  <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => updateStep(s.id, { rows: [...s.rows, { x: '', y: '' }] })}>
                    Add row
                  </button>
                  <details className="small ms-2">
                    <summary>Fill with a suppressed weir curve</summary>
                    <div className="d-flex flex-wrap align-items-end gap-2 mt-2">
                      {(
                        [
                          ['width', 'Weir width (ft)'],
                          ['from', 'From depth (ft)'],
                          ['to', 'To depth (ft)'],
                          ['step', 'Step (ft)'],
                        ] as const
                      ).map(([k, label]) => (
                        <label key={k}>
                          {label}
                          <input type="number" min="0" step="any" className="form-control form-control-sm" style={{ width: '7rem' }} value={gen[k]} onChange={(e) => setGen({ ...gen, [k]: e.target.value })} />
                        </label>
                      ))}
                      <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => fill(s)}>
                        Fill rows
                      </button>
                    </div>
                    <div className="text-body-secondary mt-1">Q = 3.33 × width × depth<sup>1.5</sup>: depth in the first column, cfs in the second.</div>
                  </details>
                </div>
              </>
            )}
          </div>
        ))}
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => update({ steps: [...calc.steps, newStep(`Output ${calc.steps.length + 1}`)] })}>
          Add step
        </button>
        <p className="small text-body-secondary mt-2 mb-0">Each step takes the previous step's output. Power-law methods need positive values and use a straight line where a row is zero or negative. Saved in this browser.</p>
      </section>
    </div>
  )
}
