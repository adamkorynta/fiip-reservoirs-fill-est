/**
 * Inputs for the Drawdown tab, from "Rate of Reservoir Drawdown or Rise - Calculator" (2026.11.30).
 */

/** A volume held back from release, as a flow (cfs) for a number of days (e.g. instream flow, gate leakage). */
export interface HoldbackTerm {
  key: string
  label: string
  cfs: number
  days: number
}

/** Water that must stay in (or pass through) a reservoir before the rest counts as usable. Editable in the UI. */
export const HOLDBACKS: Record<string, HoldbackTerm[]> = {
  tabor: [
    { key: 'isf', label: 'Instream flow, Mission Cr (MEF Oct 1–Nov 30)', cfs: 20, days: 20 },
    { key: 'leak', label: 'Gate leakage (Sep 28–Nov 15)', cfs: 15, days: 6 },
  ],
}

/**
 * Minimum pool that changes through the year: the entry with the latest `from` (MM-DD) on or before the
 * date applies. Reservoirs not listed use their fixed `minAf`.
 * Tabor: BiOp terms and conditions, up to Aug 1 (4,006 ft), Aug 1–15 (3,980 ft), Aug 15 on (3,927 ft).
 */
export const MIN_POOL_SCHEDULE: Record<string, { from: string; minAf: number }[]> = {
  tabor: [
    { from: '01-01', minAf: 18389 },
    { from: '08-01', minAf: 12210.9 },
    { from: '08-15', minAf: 2355.1 },
  ],
}

/** Release horizons (days) for "how much would have to go out to reach minimum pool by then". */
export const RELEASE_DAYS = [14, 21, 30] as const

/** Last day of the operating season (MM-DD); the projection to season end uses the days left until then. */
export const SEASON_END = '11-30'
