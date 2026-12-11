/** One Web Portal time-series value. `t` is ISO-8601 UTC. */
export interface Point {
  t: string
  v: number
}

export interface SeriesSnapshot {
  unit: string
  /** Most recent value. */
  last: Point
  /** Oldest value in the fetched ~24 h window (used for 24 h change). */
  first: Point
}

/** Gauge values for one point in time (live, or a chosen past day). */
export interface LatestData {
  /** The moment the values describe: now for live data, the end of the chosen day otherwise. */
  generatedAt: string
  /** Keyed by Web Portal dataset IDNumber (as string). */
  series: Record<string, SeriesSnapshot>
  /** Keyed by volume dataset IDNumber: one value per day (last reading), oldest first, ending on the data's day. */
  trends: Record<string, DailyPoint[]>
}

export interface DailyPoint {
  /** Local (Denver) date, YYYY-MM-DD. */
  date: string
  v: number
}

/** A single inflow/outflow term of a reservoir water balance. */
export interface FlowTerm {
  key: string
  label: string
  /** Web Portal dataset (discharge, cfs). When absent the term is manual-only. */
  datasetId?: number
  /** Multiplier applied to the gauge value (e.g. Dry Lake Cr = 70 % of Mission Cr). */
  factor?: number
  /** +1 adds to the total, -1 subtracts (e.g. Mission DA canal is netted out). */
  sign?: 1 | -1
}

export interface Reservoir {
  id: string
  name: string
  /** Web Portal location identifier, e.g. "481200". */
  stationId: string
  lat: number
  lon: number
  /** Web Portal dataset for Total Storage (acre-ft). */
  volumeDatasetId: number
  maxAf: number
  minAf: number
  /** Which rule `minAf` comes from, when that needs spelling out; shown as a tooltip on the minimum. */
  minBasis?: string
  /** Which limit changes with the season or an operating restriction; tinted in the UI. */
  seasonalLimit?: 'min' | 'max'
  inflow: FlowTerm[]
  outflow: FlowTerm[]
}

/** An RDA administrative area with a daily diversion series and a yearly allocation. */
export interface RdaArea {
  id: string
  name: string
  /** Web Portal dataset: daily diversions, Ac-Ft per day. */
  datasetId: number
  /** Which year-type `annualAf` is for, as the Web Portal labels it (e.g. "Normal Year"). Can differ by area. */
  yearType: string
  /** RDA for that year-type, Ac-Ft per calendar year. */
  annualAf: number
}
