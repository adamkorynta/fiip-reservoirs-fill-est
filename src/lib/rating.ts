import { weirFlowCfs } from './weir.ts'

/** Typed text so a half-entered number is never rewritten under the user. */
export interface RatingRow {
  x: string
  y: string
}

/** How a rating table gives a value between two of its rows. */
export type Interpolation = 'linear' | 'power' | 'previous' | 'next' | 'nearest'
/** What a rating table gives for an input beyond its first or last row. */
export type Extrapolation = 'none' | 'hold' | 'linear' | 'power'

export const INTERPOLATION_LABEL: Record<Interpolation, string> = {
  linear: 'Linear',
  power: 'Power law (log-log)',
  previous: 'Previous row (step)',
  next: 'Next row (step)',
  nearest: 'Nearest row',
}
export const EXTRAPOLATION_LABEL: Record<Extrapolation, string> = {
  none: 'None (no value)',
  hold: 'Hold the end value',
  linear: 'Continue the end slope (linear)',
  power: 'Continue the end curve (power law)',
}

/** One link of the chain: turns its input (the previous step's output) into this step's output. */
export interface Step {
  id: string
  /** Name of what this step produces, e.g. "Flow (cfs)". It is the next step's input name. */
  output: string
  /** `table`: interpolate between rows. `factor`: output = input × factor (e.g. cfs to Ac-Ft per day). */
  kind: 'table' | 'factor'
  factor: string
  rows: RatingRow[]
  /** Table only: how to read between rows, and beyond the first and last row. */
  interp: Interpolation
  extrap: Extrapolation
}

/** Steps applied in order, each taking the previous step's output; the first takes `input`. */
export interface Calculator {
  id: string
  name: string
  /** Name of the value the user enters, e.g. "Depth over weir (ft)". */
  input: string
  steps: Step[]
}

export interface StepResult {
  step: Step
  /** Value fed into the step. */
  input: number
  value?: number
  problem?: string
}

const MAX_GENERATED_ROWS = 500

const num = (s: string) => (s.trim() === '' ? NaN : Number(s))

/** Name of what step `index` takes in. */
export const stepInputName = (calc: Calculator, index: number) => (index === 0 ? calc.input : calc.steps[index - 1].output)

type Point = [x: number, y: number]

/** The line through two rows, evaluated at x. */
const linear = ([x0, y0]: Point, [x1, y1]: Point, x: number) => (x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0))

/** The power law y = a·x^b through two rows, evaluated at x. Needs positive values, so otherwise it falls back to the line. */
function power(p0: Point, p1: Point, x: number) {
  const [x0, y0] = p0
  const [x1, y1] = p1
  if (x0 <= 0 || x1 <= 0 || y0 <= 0 || y1 <= 0 || x <= 0 || x0 === x1) return linear(p0, p1, x)
  return y0 * (x / x0) ** (Math.log(y1 / y0) / Math.log(x1 / x0))
}

function interpolate(rows: RatingRow[], x: number, interp: Interpolation, extrap: Extrapolation): { value?: number; problem?: string } {
  const pts = rows
    .map((r): Point => [num(r.x), num(r.y)])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b))
    .sort((a, b) => a[0] - b[0])
  if (pts.length === 0) return { problem: 'This step has no complete rows.' }
  const first = pts[0]
  const last = pts[pts.length - 1]

  if (x < first[0] || x > last[0]) {
    const below = x < first[0]
    const edge = below ? first : last
    if (extrap === 'none') return { problem: `${x} is outside this table (${first[0]} to ${last[0]}). Choose an "Outside the table" method to extend it.` }
    if (extrap === 'hold') return { value: edge[1] }
    if (pts.length < 2) return { problem: 'Extending the table needs at least two rows.' }
    const [p0, p1] = below ? [pts[0], pts[1]] : [pts[pts.length - 2], pts[pts.length - 1]]
    return { value: (extrap === 'power' ? power : linear)(p0, p1, x) }
  }

  const i = pts.findIndex(([v]) => v >= x)
  const [x1, y1] = pts[i]
  if (x1 === x || i === 0) return { value: y1 }
  const p0 = pts[i - 1]
  const p1 = pts[i]
  switch (interp) {
    case 'previous':
      return { value: p0[1] }
    case 'next':
      return { value: p1[1] }
    case 'nearest':
      return { value: x - p0[0] < p1[0] - x ? p0[1] : p1[1] }
    case 'power':
      return { value: power(p0, p1, x) }
    default:
      return { value: linear(p0, p1, x) }
  }
}

/** Runs `x` through each step in turn. Stops at the first step that cannot give a value. */
export function evaluate(calc: Calculator, x: number): StepResult[] {
  const results: StepResult[] = []
  let current = x
  for (const step of calc.steps) {
    const out =
      step.kind === 'factor'
        ? Number.isFinite(num(step.factor))
          ? { value: current * num(step.factor) }
          : { problem: 'Enter a factor for this step.' }
        : interpolate(step.rows, current, step.interp, step.extrap)
    results.push({ step, input: current, ...out })
    if (out.value === undefined) break
    current = out.value
  }
  return results
}

/** Rows for a suppressed weir, Q = 3.33·L·h^1.5, from `from` to `to` in `step` increments (depth in x, cfs in y). */
export function weirRows(widthFt: number, from: number, to: number, step: number): RatingRow[] {
  if (!(widthFt > 0 && step > 0 && from >= 0 && to >= from)) return []
  const count = Math.min(MAX_GENERATED_ROWS, Math.floor((to - from) / step + 1e-9) + 1)
  return Array.from({ length: count }, (_, i) => {
    const depth = Math.round((from + i * step) * 1e4) / 1e4
    return { x: String(depth), y: String(Math.round(weirFlowCfs(depth, widthFt) * 100) / 100) }
  })
}
