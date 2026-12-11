import { weirFlowCfs } from './weir.ts'

/** An independent variable of a curve (e.g. "Depth over weir (ft)"). Rows refer to it by `id`, so renaming is safe. */
export interface RatingVariable {
  id: string
  name: string
}

/** Values are kept as typed text so a half-entered number is never rewritten under the user. */
export interface RatingRow {
  values: Record<string, string>
  flow: string
}

export interface RatingCurve {
  id: string
  name: string
  /** The first variable is interpolated; any others must match a value in the table exactly. */
  variables: RatingVariable[]
  rows: RatingRow[]
}

export type Lookup = { flow: number } | { problem: string }

const MAX_GENERATED_ROWS = 500

const num = (s: string | undefined) => (s === undefined || s.trim() === '' ? NaN : Number(s))

/** The rows with a valid value for the variable and a valid flow, as [value, flow] ordered by value. */
export function curvePoints(rows: RatingRow[], variableId: string): [number, number][] {
  return rows
    .map((r): [number, number] => [num(r.values[variableId]), num(r.flow)])
    .filter(([x, q]) => Number.isFinite(x) && Number.isFinite(q))
    .sort((a, b) => a[0] - b[0])
}

/** The distinct numeric values a variable takes in the table, ascending. */
export function distinctValues(rows: RatingRow[], variableId: string): number[] {
  return [...new Set(rows.map((r) => num(r.values[variableId])).filter(Number.isFinite))].sort((a, b) => a - b)
}

function interpolate(points: [number, number][], x: number): number | undefined {
  if (points.length === 0 || x < points[0][0] || x > points[points.length - 1][0]) return undefined
  const i = points.findIndex(([v]) => v >= x)
  const [x1, q1] = points[i]
  if (x1 === x || i === 0) return q1
  const [x0, q0] = points[i - 1]
  return q0 + ((q1 - q0) * (x - x0)) / (x1 - x0)
}

/**
 * Flow for a set of inputs (keyed by variable id): rows matching every secondary variable exactly are
 * interpolated along the first variable. Never extrapolates.
 */
export function lookupFlow(curve: RatingCurve, inputs: Record<string, string>): Lookup {
  const [primary, ...others] = curve.variables
  if (!primary) return { problem: 'This curve has no variables.' }
  const x = num(inputs[primary.id])
  if (!Number.isFinite(x)) return { problem: `Enter a value for ${primary.name}.` }
  for (const v of others) if (!Number.isFinite(num(inputs[v.id]))) return { problem: `Choose a value for ${v.name}.` }
  const rows = curve.rows.filter((r) => others.every((v) => num(r.values[v.id]) === num(inputs[v.id])))
  const points = curvePoints(rows, primary.id)
  if (points.length === 0) return { problem: 'No rows with a flow match those values.' }
  const flow = interpolate(points, x)
  return flow === undefined ? { problem: `${primary.name} is outside this curve (${points[0][0]} to ${points[points.length - 1][0]}); flows are only interpolated between rows.` } : { flow }
}

/** Rows for a suppressed weir, Q = 3.33·L·h^1.5, from `from` to `to` in `step` increments, with the value in `variableId`. */
export function weirRows(variableId: string, widthFt: number, from: number, to: number, step: number): RatingRow[] {
  if (!(widthFt > 0 && step > 0 && from >= 0 && to >= from)) return []
  const count = Math.min(MAX_GENERATED_ROWS, Math.floor((to - from) / step + 1e-9) + 1)
  return Array.from({ length: count }, (_, i) => {
    const depth = Math.round((from + i * step) * 1e4) / 1e4
    return { values: { [variableId]: String(depth) }, flow: String(Math.round(weirFlowCfs(depth, widthFt) * 100) / 100) }
  })
}
