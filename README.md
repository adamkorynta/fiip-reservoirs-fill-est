# Reservoir Fill Estimator

React + TypeScript + Vite + Bootstrap 5 single-page app, converted from `Reservoirs_fill_est_072926_V2.1.xlsx`.
Reservoir storage and canal/creek flows come from the CSKT AQUARIUS Web Portal
(<https://cskt.aquaticinformatics.net/>). Two views:

- **Table**: the spreadsheet layout (% full, max/min/current volume, inflow/outflow, rate of change, fill/drawdown days) plus a *Yesterday* volume, 24 h change and *Observed Trend* column as a secondary check on the estimate. Click a row for the inflow/outflow breakdown.
- **Map**: click a reservoir node to open its detail panel.

Terms without a gauge (e.g. dam outflow estimates, pumping plant) start at the spreadsheet value and can be edited in the UI; edits are stored in your browser only.

## How data gets into a static site

The portal sends no CORS headers and requires acknowledging its provisional-data disclaimer (session cookie), so the browser cannot call it from GitHub Pages. Instead `scripts/fetch-data.ts` runs at build time, accepts the disclaimer the way the Accept button does, pulls the last ~24 h of every mapped dataset, and writes `public/data/latest.json`. The GitHub Actions workflow runs it on every push and hourly, then deploys.

## Develop

```sh
npm install
npm run fetch-data   # refresh public/data/latest.json
npm run dev
npm run build
```

## Configure

`src/config/reservoirs.ts` maps each reservoir to AQUARIUS dataset IDs (from `/Data/DataSets?locationid=...` on the portal), limits, coordinates and notes. Add `datasetId` to a term to replace a manual estimate with a gauge.

## Deploy

Push to `main`; in the repo settings set **Pages → Source: GitHub Actions**.
