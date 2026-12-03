import type { RdaArea } from '../types.ts'

/**
 * RDA (Reserved Diversion Allocation) administrative areas from the CSKT Web Portal.
 * `datasetId` is the Web Portal "Discharge.RDA.Diversions" dataset (daily values, Ac-Ft per day);
 * `annualAf` is its "Normal Year RDA" parameter range value (a yearly total in Ac-Ft).
 * Areas 06 (Pablo Feeder Canal) and 13 (Flathead River Pumping Plant) have no dataset and are omitted.
 */
export const RDA_AREAS: RdaArea[] = [
  { id: 'RDAAREA01', name: 'Tabor Feeder Canal', datasetId: 2385, annualAf: 28200 },
  { id: 'RDAAREA02', name: 'Upper Jocko River', datasetId: 2383, annualAf: 24000 },
  { id: 'RDAAREA03', name: 'Agency / Finley Creek', datasetId: 2384, annualAf: 6100 },
  { id: 'RDAAREA04', name: 'Lower Jocko River', datasetId: 2389, annualAf: 1700 },
  { id: 'RDAAREA05', name: 'Revais Creek', datasetId: 2391, annualAf: 1800 },
  { id: 'RDAAREA07', name: 'Upper Mission Creek', datasetId: 2390, annualAf: 33800 },
  { id: 'RDAAREA08', name: 'Lower Mission Creek', datasetId: 2388, annualAf: 1000 },
  { id: 'RDAAREA09', name: 'Upper Crow Creek', datasetId: 2387, annualAf: 14000 },
  { id: 'RDAAREA10', name: 'Lower Crow Creek', datasetId: 2393, annualAf: 20000 },
  { id: 'RDAAREA11', name: 'Hellroaring / Centipede / Bisson Creek', datasetId: 2396, annualAf: 1400 },
  { id: 'RDAAREA12', name: 'Pablo A Canal', datasetId: 2392, annualAf: 47100 },
  { id: 'RDAAREA14', name: 'Little Bitterroot River', datasetId: 2394, annualAf: 18000 },
  { id: 'RDAAREA15', name: 'Placid Canal Diversion', datasetId: 2397, annualAf: 18000 },
  { id: 'RDAAREA16', name: 'McGinnis Diversion', datasetId: 2386, annualAf: 1800 },
  { id: 'RDAAREA17', name: 'Alder Diversion', datasetId: 2395, annualAf: 3500 },
]
