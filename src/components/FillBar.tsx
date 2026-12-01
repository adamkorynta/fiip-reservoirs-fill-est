import { fillColor } from '../lib/calc.ts'

export function FillBar({ pct }: { pct: number | undefined }) {
  const clamped = pct === undefined ? 0 : Math.max(0, Math.min(100, pct))
  return (
    <div className="progress fill-bar" role="progressbar" aria-label="Percent full" aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-bar" style={{ width: `${clamped}%`, backgroundColor: fillColor(pct) }} />
    </div>
  )
}
