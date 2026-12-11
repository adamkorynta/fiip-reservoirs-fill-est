import { CFS_DAY_TO_AF } from '../config/reservoirs.ts'

/** Suppressed (no end contractions) rectangular weir: Q = C · L · h^1.5, with C = 3.33 in US units. */
const WEIR_COEFFICIENT = 3.33

/** Discharge (cfs) for `depthFt` of water over a weir `widthFt` wide. */
export const weirFlowCfs = (depthFt: number, widthFt: number) => WEIR_COEFFICIENT * widthFt * depthFt ** 1.5

export const cfsToAfDay = (cfs: number) => cfs * CFS_DAY_TO_AF
