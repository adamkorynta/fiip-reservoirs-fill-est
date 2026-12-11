import { weirFlowCfs } from './weir.ts'

/** A column of a curve, e.g. an input "Depth over weir (ft)" or an output "Flow (cfs)". Rows refer to it by `id`, so renaming is safe. */
export interface RatingVariable {
  id: string
  name: string
}

/** Values of inputs and outputs, keyed by variable id, kept as typed text so a half-entered number is never rewritten. */
export interface RatingRow {
  values: Record<string, string>
}

export interface RatingCurve {
  id: string
  name: string
  /** Independent variables. The first is interpolated; any others must match a value in the table exactly. */
  variables: RatingVariable[]
  /** Dependent variables, each looked up separately. */
  outputs: RatingVariable[]
  rows: RatingRow[]
}

export interface OutputResult {
  output: RatingVariable
  value?: number
  problem?: string
}

export type Lookup = { results: OutputResult[] } | { problem: string }

const MAX_GENERATED_ROWS = 500

const num = (s: string | undefined) => (s === undefined || s.trim() === '' ? NaN : Number(s))

/** The rows with a valid x and y, as [x, y] ordered by x. */
function points(rows: RatingRow[], xId: string, yId: string): [number, number][] {
  return rows
    .map((r): [number, number] => [num(r.values[xId]), num(r.values[yId])])
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
    .sort((a, b) => a[0] - b[0])
}

/** The distinct numeric values a variable takes in the table, ascending. */
export function distinctValues(rows: RatingRow[], variableId: string): number[] {
  return [...new Set(rows.map((r) => num(r.values[variableId])).filter(Number.isFinite))].sort((a, b) => a - b)
}

function interpolate(pts: [number, number][], x: number): number | undefined {
  if (pts.length === 0 || x < pts[0][0] || x > pts[pts.length - 1][0]) return undefined
  const i = pts.findIndex(([v]) => v >= x)
  const [x1, y1] = pts[i]
  if (x1 === x || i === 0) return y1
  const [x0, y0] = pts[i - 1]
  return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
}

/**
 * Every output for a set of inputs (keyed by variable id): rows matching each secondary input exactly are
 * interpolated along the first variable. Never extrapolates.
 */
export function lookup(curve: RatingCurve, inputs: Record<string, string>): Lookup {
  const [primary, ...others] = curve.variables
  if (!primary) return { problem: 'This curve has no variables.' }
  const x = num(inputs[primary.id])
  if (!Number.isFinite(x)) return { problem: `Enter a value for ${primary.name}.` }
  for (const v of others) if (!Number.isFinite(num(inputs[v.id]))) return { problem: `Choose a value for ${v.name}.` }
  const rows = curve.rows.filter((r) => others.every((v) => num(r.values[v.id]) === num(inputs[v.id])))
  return {
    results: curve.outputs.map((output) => {
      const pts = points(rows, primary.id, output.id)
      if (pts.length === 0) return { output, problem: `No rows with a value for ${output.name} match.` }
      const value = interpolate(pts, x)
      return value === undefined
        ? { output, problem: `${primary.name} is outside this curve (${pts[0][0]} to ${pts[pts.length - 1][0]}); values are only interpolated between rows.` }
        : { output, value }
    }),
  }
}

/** Rows for a suppressed weir, Q = 3.33·L·h^1.5, from `from` to `to` in `step` increments: depth in `inputId`, flow in `outputId`. */
export function weirRows(inputId: string, outputId: string, widthFt: number, from: number, to: number, step: number): RatingRow[] {
  if (!(widthFt > 0 && step > 0 && from >= 0 && to >= from)) return []
  const count = Math.min(MAX_GENERATED_ROWS, Math.floor((to - from) / step + 1e-9) + 1)
  return Array.from({ length: count }, (_, i) => {
    const depth = Math.round((from + i * step) * 1e4) / 1e4
    return { values: { [inputId]: String(depth), [outputId]: String(Math.round(weirFlowCfs(depth, widthFt) * 100) / 100) } }
  })
}
