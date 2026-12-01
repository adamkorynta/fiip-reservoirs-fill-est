import type { Reservoir } from '../types.ts'

/**
 * Reservoir definitions, derived from Reservoirs_fill_est_072926_V2.1.xlsx.
 * - Coordinates come from the CSKT AQUARIUS Web Portal map layer.
 * - `datasetId` values are AQUARIUS dataset IDNumbers on cskt.aquaticinformatics.net.
 * - Terms without a `datasetId` have no gauge and are manual estimates (editable in the UI).
 */
export const RESERVOIRS: Reservoir[] = [
  {
    id: 'upper-jocko',
    name: 'Upper Jocko',
    stationId: '510200',
    lat: 47.20187,
    lon: -113.73211,
    volumeDatasetId: 832738,
    maxAf: 5039,
    minAf: 0,
    inflow: [{ key: 'placid', label: 'Placid Cnl abv Black Lake', datasetId: 1061 }],
    outflow: [{ key: 'dam', label: 'Dam outflow (est.)' }],
    notes: 'Placid Canal inflow/outflow can be split between Upper and Lower Jocko Reservoirs.',
  },
  {
    id: 'lower-jocko',
    name: 'Lower Jocko',
    stationId: '510300',
    lat: 47.20276,
    lon: -113.76132,
    volumeDatasetId: 837003,
    maxAf: 6448.6,
    minAf: 0,
    inflow: [{ key: 'placid', label: 'Placid Cnl abv Black Lake', datasetId: 1061 }],
    outflow: [
      { key: 'tabor-feeder', label: 'Tabor Feeder Cnl bl M.Fk Jocko', datasetId: 1096 },
      { key: 'mf-jocko', label: 'M.Fk Jocko bl Tabor Feeder', datasetId: 1045, note: 'Actual flow reported as 81 cfs; the gauge differs from the dam release by about 66 %.' },
    ],
    notes: 'Placid Canal inflow/outflow can be split between Upper and Lower Jocko Reservoirs. Gauge difference from dam release is about 66 %.',
  },
  {
    id: 'tabor',
    name: 'Tabor (St. Mary’s Lake)',
    stationId: '482100',
    lat: 47.26392,
    lon: -113.93644,
    volumeDatasetId: 832971,
    maxAf: 23467,
    minAf: 2355.1,
    inflow: [
      { key: 'dry-lake', label: 'Dry Lake Cr (70 % of Mission Cr abv Reservoir)', datasetId: 854620, factor: 0.7 },
      { key: 'tabor-feed', label: 'Tabor Feeder bl Twin Lakes', datasetId: 1128 },
    ],
    outflow: [
      { key: 'mission-f', label: 'Mission F Cnl', datasetId: 1754 },
      { key: 'mission-da', label: 'Mission DA Cnl', datasetId: 506 },
      { key: 'dc-2', label: 'DC-2' },
    ],
    notes:
      'BiOp T&C elevation/volume: up to Aug 1 (4,006 ft / 18,389 AF); Aug 1–Aug 15 (3,980 ft / 12,210.9 AF); Aug 15–Nov 15 (3,927 ft / 2,355.1 AF). Dry Lake inflow is 70 % of Mission Creek (abv Mission Reservoir) plus gaged Tabor Feeder below Twin Lakes.',
  },
  {
    id: 'mission',
    name: 'Mission',
    stationId: '481200',
    lat: 47.31515,
    lon: -114.02404,
    volumeDatasetId: 833381,
    maxAf: 6736.9,
    minAf: 985,
    inflow: [{ key: 'mission-cr', label: 'Mission Cr abv Reservoir', datasetId: 854620 }],
    outflow: [
      { key: 'blw-a', label: 'Mission Cr bl A Cnl', datasetId: 854298 },
      { key: 'a-cnl', label: 'Mission A Cnl bl Reservoir', datasetId: 467 },
      { key: 'da', label: 'Mission DA Cnl (netted out)', datasetId: 506, sign: -1 },
    ],
    notes:
      '2026 year-round SOD restriction: El. 3405 ft (6,736.9 AF). Wet year Apr–Jun: El. 3400 ft (5,390.3 AF). Normal year Apr–Jun 20: El. 3403 ft (6,188 AF). Spill at 7,072.3 AF. Outflow = (Mission Cr bl A Cnl + Mission A Cnl bl Reservoir) − Mission DA Cnl. Numbers may not match the reservoir volume change.',
  },
  {
    id: 'mcdonald',
    name: 'McDonald',
    stationId: '486300',
    lat: 47.42366,
    lon: -113.99201,
    volumeDatasetId: 2157,
    maxAf: 8258,
    minAf: 443,
    inflow: [{ key: 'post', label: 'Post Cr abv McDonald Res.', datasetId: 825864 }],
    outflow: [{ key: 'post-out', label: 'Post Cr abv Pablo Feeder', datasetId: 648 }],
  },
  {
    id: 'kicking-horse',
    name: 'Kicking Horse',
    stationId: '486900',
    lat: 47.45414,
    lon: -114.0778,
    volumeDatasetId: 2161,
    maxAf: 6445.9,
    minAf: 419.4,
    inflow: [
      { key: 'kh-feed', label: 'Kicking Horse Feeder abv Res.', datasetId: 818 },
      { key: 's-crow', label: 'S. Crow Feeder at Headworks', datasetId: 334 },
    ],
    outflow: [
      { key: 'ninepipe-feeder', label: 'Ninepipe Feeder' },
      { key: 'g-cnl', label: 'G Cnl' },
    ],
    notes: 'Outflow estimated from headgate release into Ninepipe Feeder and G Canal.',
  },
  {
    id: 'ninepipes',
    name: 'Ninepipes',
    stationId: '486950',
    lat: 47.45536,
    lon: -114.13704,
    volumeDatasetId: 2158,
    maxAf: 10742,
    minAf: 348.4,
    inflow: [
      { key: 'ninepipe-feeder', label: 'Ninepipe Feeder' },
      { key: 'p-canal', label: 'Crow Pump P Canal inflow' },
    ],
    outflow: [
      { key: 'b-cnl', label: 'B Cnl' },
      { key: 'd-cnl', label: 'D Cnl' },
    ],
    notes: 'Outflow estimated from the Ninepipe headworks of B and D Canals plus P Canal.',
  },
  {
    id: 'pablo',
    name: 'Pablo',
    stationId: '486890',
    lat: 47.6407,
    lon: -114.14406,
    volumeDatasetId: 2364,
    maxAf: 23431,
    minAf: 143.5,
    inflow: [
      { key: 'pumping', label: 'Pumping Plant inflow' },
      { key: 'pablo-feeder', label: 'Pablo Feeder abv Drop', datasetId: 736 },
    ],
    outflow: [{ key: 'pablo-a', label: 'Pablo A Cnl bl Reservoir', datasetId: 759 }],
  },
  {
    id: 'lower-crow',
    name: 'Lower Crow',
    stationId: '357500',
    lat: 47.50177,
    lon: -114.22647,
    volumeDatasetId: 839544,
    maxAf: 9938,
    minAf: 527.8,
    inflow: [
      { key: 'mud', label: 'Mud Cr abv Reservoir', datasetId: 1741 },
      { key: 'crow-pump', label: 'Crow Cr bl Crow Pump', datasetId: 373 },
    ],
    outflow: [
      { key: 'crow-moiese', label: 'Crow Cr bl Moiese A Cnl', datasetId: 1450 },
      { key: 'moiese-a', label: 'Moiese A Cnl nr Headworks', datasetId: 1430 },
    ],
  },
  {
    id: 'l-bitterroot',
    name: 'L. Bitterroot',
    stationId: '311200',
    lat: 48.09268,
    lon: -114.69808,
    volumeDatasetId: 852176,
    maxAf: 25008,
    minAf: 0,
    inflow: [{ key: 'herrig', label: 'Herrig Cr inflow' }],
    outflow: [{ key: 'dam', label: 'Dam outflow (est.)' }],
    notes: 'Daily average (annual) input of L. Bitterroot estimated at 14 cfs from reservoir fill calculations (2022–25).',
  },
  {
    id: 'hubbart',
    name: 'Hubbart',
    stationId: '311500',
    lat: 47.92839,
    lon: -114.73261,
    volumeDatasetId: 2415,
    maxAf: 12449,
    minAf: 19.2,
    inflow: [
      { key: 'lb-river', label: 'L. Bitterroot River' },
      { key: 'redmond', label: 'Redmond/Briggs Ditch' },
    ],
    outflow: [
      { key: 'camas-a', label: 'Camas A Cnl abv Mill Cr', datasetId: 838058 },
      { key: 'lb-blw', label: 'L. Bitterroot R. bl Camas A', datasetId: 175 },
    ],
    notes: 'L. Bitterroot inflow/outflow may be split between L. Bitterroot Reservoir and Hubbart, plus L. Bitterroot gain between reservoirs and Redmond/Briggs estimated inflow.',
  },
  {
    id: 'upper-dry',
    name: 'Upper Dry',
    stationId: '317600',
    lat: 47.74838,
    lon: -114.68247,
    volumeDatasetId: 2374,
    maxAf: 2111,
    minAf: 267,
    inflow: [
      { key: 'alder', label: 'Alder Diversion', datasetId: 1735 },
      { key: 'dry-fork', label: 'Dry Fork Cr' },
    ],
    outflow: [{ key: 'dam', label: 'Dam outflow (est.)' }],
    notes: 'Inflow = gaged data from Alder site plus an estimate from Dry Fork Creek.',
  },
  {
    id: 'lower-dry',
    name: 'Lower Dry',
    stationId: '317700',
    lat: 47.71,
    lon: -114.66993,
    volumeDatasetId: 2367,
    maxAf: 3424,
    minAf: 383,
    inflow: [
      { key: 'camas-a', label: 'Camas A, Niarada', datasetId: 147 },
      { key: 'upper-dry-fork', label: 'Upper Dry Fork' },
    ],
    outflow: [{ key: 'camas-c', label: 'Camas C Cnl Headworks', datasetId: 221 }],
    notes: 'Inflow is a user estimate from Upper Dry outflow plus Camas A (minus Camas B and C).',
  },
]

/** CFS-days to acre-feet. */
export const CFS_DAY_TO_AF = 1.9834592

export const DISCLAIMER =
  'This tool estimates approximate values. Field observations may be more accurate than these outputs. Source data are provisional and subject to revision (CSKT Water Resources Program).'
