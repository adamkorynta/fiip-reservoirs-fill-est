/** Runs the worker locally on Node for development: `node worker/dev-server.ts` (port 8787, or PORT if that is taken). */
import { createServer } from 'node:http'
import worker from './src/index.ts'

const PORT = Number(process.env.PORT ?? 8787)

createServer(async (req, res) => {
  const request = new Request(`http://localhost:${PORT}${req.url}`, { method: req.method, headers: req.headers as Record<string, string> })
  const out = await worker.fetch(request, {})
  res.writeHead(out.status, Object.fromEntries(out.headers))
  res.end(Buffer.from(await out.arrayBuffer()))
}).listen(PORT, () => console.log(`Web Portal proxy on http://localhost:${PORT}`))
