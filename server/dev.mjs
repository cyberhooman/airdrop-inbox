// Local stand-in for Vercel: node dev.mjs  ->  http://localhost:8787/api/inbox?owner=...
import { createServer } from 'node:http'

createServer(async (req, res) => {
  const name = new URL(req.url, 'http://x').pathname.match(/^\/api\/(\w+)$/)?.[1]
  try {
    const mod = await import(`./api/${name}.js`)
    await mod.default(req, res)
  } catch {
    res.statusCode = 404
    res.end('not found')
  }
}).listen(process.env.PORT || 8787, () => console.log('api on', process.env.PORT || 8787))
