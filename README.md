# Reservoir Fill Estimator

React + TypeScript + Vite + Bootstrap 5 single-page app, converted from `Reservoirs_fill_est_072926_V2.1.xlsx`.
Reservoir storage and canal/creek flows are read live from the CSKT AQUARIUS Web Portal
(<https://cskt.aquaticinformatics.net/>). Two views:

- **Table**: the spreadsheet layout (% full, max/min/current volume, inflow/outflow, rate of change, fill/drawdown days) plus a *Yesterday* volume, 24 h change and *Observed Trend* column as a secondary check on the estimate. Click a row for the inflow/outflow breakdown.
- **Map**: click a reservoir node to open its detail panel.

Terms without a gauge (e.g. dam outflow estimates, pumping plant) have no default: they must be entered in the UI and the reservoir is flagged **Incomplete** (its totals, rate of change and fill/drawdown days stay blank) until they are. Entries are stored in your browser only.

## How data gets into a static site

Data is always read live from AQUARIUS (no snapshots, no offline mode). The portal sends no CORS headers and
requires acknowledging its provisional-data disclaimer, so the browser calls a small Cloudflare Worker
(`worker/`) that does the disclaimer handshake and forwards chart queries. The **Date** chooser re-queries
AQUARIUS for that day (volumes = last reading of the day, flows = daily mean; "yesterday" = previous day).

Setup: deploy the worker (see `worker/README.md`), then set the repository variable `AQUARIUS_API` to its URL.

## Develop

```sh
npm install
node worker/dev-server.ts                          # local proxy on :8787
echo VITE_AQUARIUS_API=http://localhost:8787 > .env.local
npm run dev
```

## Configure

`src/config/reservoirs.ts` maps each reservoir to AQUARIUS dataset IDs (from `/Data/DataSets?locationid=...` on the portal), limits, coordinates and notes. Add `datasetId` to a term to replace a manual estimate with a gauge.

## Deploy

Push to `main`; in the repo settings set **Pages → Source: GitHub Actions**.
