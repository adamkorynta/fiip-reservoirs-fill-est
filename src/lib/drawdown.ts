import { MIN_POOL_SCHEDULE, RELEASE_DAYS, SEASON_END, type HoldbackTerm } from '../config/drawdown.ts'
import { CFS_DAY_TO_AF } from '../config/reservoirs.ts'
import type { ReservoirRow } from './calc.ts'

const DAY_MS = 864e5

export interface Release {
  days: number
  afDay: number
  cfs: number
}

export interface DrawdownRow {
  row: ReservoirRow
  /** Minimum pool in force on the as-of date (Ac-Ft). */
  minAf: number
  holdbackAf: number
  /** Volume above minimum pool, less hold-backs. Undefined without a gauge volume. */
  usableAf?: number
  /** Observed 24 h change (Ac-Ft/day) and the same as a flow; positive = rising. */
  rateAfDay?: number
  rateCfs?: number
  /** Days until usable water is gone at the observed rate (only when drawing down). */
  daysToMin?: number
  /** Days until full at the observed rate (only when rising). */
  daysToFull?: number
  /** Average release needed to reach minimum pool within each horizon. Empty when nothing is usable. */
  releases: Release[]
  /** Calendar days left in the season, and the volume at the end of it at the observed rate. */
  seasonDaysLeft: number
  seasonEndAf?: number
}

const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T12:00:00Z`) / DAY_MS)

export function minPoolOn(row: ReservoirRow, date: string): number {
  const schedule = MIN_POOL_SCHEDULE[row.reservoir.id]
  const monthDay = date.slice(5)
  const entry = schedule?.filter((e) => e.from <= monthDay).at(-1)
  return entry?.minAf ?? row.reservoir.minAf
}

export const holdbackAf = (terms: HoldbackTerm[]) => terms.reduce((s, t) => s + t.cfs * t.days * CFS_DAY_TO_AF, 0)

/** Drawdown / rise figures from a reservoir's observed 24 h change, as of `asOf` (YYYY-MM-DD). */
export function computeDrawdown(row: ReservoirRow, terms: HoldbackTerm[], asOf: string): DrawdownRow {
  const minAf = minPoolOn(row, asOf)
  const held = holdbackAf(terms)
  const { volumeAf, change24hAf: rate } = row
  const usableAf = volumeAf === undefined ? undefined : volumeAf - minAf - held
  const seasonDaysLeft = Math.max(0, dayNumber(`${asOf.slice(0, 4)}-${SEASON_END}`) - dayNumber(asOf))

  return {
    row,
    minAf,
    holdbackAf: held,
    usableAf,
    rateAfDay: rate,
    rateCfs: rate === undefined ? undefined : rate / CFS_DAY_TO_AF,
    daysToMin: usableAf !== undefined && rate !== undefined && rate < 0 && usableAf > 0 ? usableAf / -rate : undefined,
    daysToFull: volumeAf !== undefined && rate !== undefined && rate > 0 && volumeAf < row.reservoir.maxAf ? (row.reservoir.maxAf - volumeAf) / rate : undefined,
    releases: usableAf !== undefined && usableAf > 0 ? RELEASE_DAYS.map((days) => ({ days, afDay: usableAf / days, cfs: usableAf / days / CFS_DAY_TO_AF })) : [],
    seasonDaysLeft,
    seasonEndAf: volumeAf !== undefined && rate !== undefined && seasonDaysLeft > 0 ? volumeAf + rate * seasonDaysLeft : undefined,
  }
}
