import { weirFlowCfs } from './weir.ts'

/** Typed text so a half-entered number is never rewritten under the user. */
export interface RatingRow {
  x: string
  y: string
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

function interpolate(rows: RatingRow[], x: number): { value?: number; problem?: string } {
  const pts = rows
    .map((r): [number, number] => [num(r.x), num(r.y)])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b))
    .sort((a, b) => a[0] - b[0])
  if (pts.length === 0) return { problem: 'This step has no complete rows.' }
  if (x < pts[0][0] || x > pts[pts.length - 1][0]) return { problem: `${x} is outside this table (${pts[0][0]} to ${pts[pts.length - 1][0]}); values are only interpolated between rows.` }
  const i = pts.findIndex(([v]) => v >= x)
  const [x1, y1] = pts[i]
  if (x1 === x || i === 0) return { value: y1 }
  const [x0, y0] = pts[i - 1]
  return { value: y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) }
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
        : interpolate(step.rows, current)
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
