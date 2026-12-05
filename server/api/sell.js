// GET /api/sell?owner=<wallet>&mint=<mint>&raw=<amount in base units>  ->  unsigned swap transaction to USDC.
import { sellTransaction } from '../lib/sources.js'
import { send, isAddress } from '../lib/http.js'

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams
  const owner = q.get('owner')
  const mint = q.get('mint')
  const raw = q.get('raw')
  if (!isAddress(owner) || !isAddress(mint) || !/^\d{1,30}$/.test(raw || '')) return send(res, 400, { error: 'owner, mint, raw required' })
  try {
    send(res, 200, await sellTransaction(owner, mint, raw))
  } catch (e) {
    send(res, 502, { error: e.message })
  }
}
