/** Runs the worker locally on Node for development: `node worker/dev-server.ts` (port 8787). */
import { createServer } from 'node:http'
import worker from './src/index.ts'

createServer(async (req, res) => {
  const request = new Request(`http://localhost:8787${req.url}`, { method: req.method, headers: req.headers as Record<string, string> })
  const out = await worker.fetch(request, {})
  res.writeHead(out.status, Object.fromEntries(out.headers))
  res.end(Buffer.from(await out.arrayBuffer()))
}).listen(8787, () => console.log('Web Portal proxy on http://localhost:8787'))
