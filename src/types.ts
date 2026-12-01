/** One AQUARIUS time-series value. `t` is ISO-8601 UTC. */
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
  /** Keyed by AQUARIUS dataset IDNumber (as string). */
  series: Record<string, SeriesSnapshot>
}

/** A single inflow/outflow term of a reservoir water balance. */
export interface FlowTerm {
  key: string
  label: string
  /** AQUARIUS dataset (discharge, cfs). When absent the term is manual-only. */
  datasetId?: number
  /** Multiplier applied to the gauge value (e.g. Dry Lake Cr = 70 % of Mission Cr). */
  factor?: number
  /** +1 adds to the total, -1 subtracts (e.g. Mission DA canal is netted out). */
  sign?: 1 | -1
  /** Spreadsheet value (cfs) used until the user overrides it or the gauge reports. */
  defaultCfs: number
  note?: string
}

export interface Reservoir {
  id: string
  name: string
  /** AQUARIUS location identifier, e.g. "481200". */
  stationId: string
  lat: number
  lon: number
  /** AQUARIUS dataset for Total Storage (acre-ft). */
  volumeDatasetId: number
  maxAf: number
  minAf: number
  /** Volume from the source spreadsheet, shown only if the gauge has no data. */
  sheetVolumeAf: number
  inflow: FlowTerm[]
  outflow: FlowTerm[]
  notes?: string
}
