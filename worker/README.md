# AQUARIUS proxy (Cloudflare Worker)

The CSKT AQUARIUS Web Portal sends no CORS headers and gates access behind a "Provisional Data Disclaimer"
session cookie, so the GitHub Pages app cannot call it directly. This Worker acknowledges the disclaimer and
forwards **only** `GET /chart?dataset=<id>&interval=Latest` or `...&interval=Custom&date=YYYY-MM-DD&endDate=YYYY-MM-DD`,
adding CORS headers for the origins in `ALLOWED_ORIGINS` (`wrangler.toml`). It stores nothing.

## Deploy (free Cloudflare account)

```sh
cd worker
npx wrangler login
npx wrangler deploy
```

Wrangler prints the URL, e.g. `https://fiip-aquarius-proxy.<account>.workers.dev`. Then in the GitHub repo:
**Settings → Secrets and variables → Actions → Variables → New repository variable**
`AQUARIUS_API` = that URL (no trailing slash), and re-run the *Deploy to GitHub Pages* workflow.

## Run locally

```sh
node worker/dev-server.ts                          # proxy on http://localhost:8787
echo VITE_AQUARIUS_API=http://localhost:8787 > .env.local
npm run dev
```
