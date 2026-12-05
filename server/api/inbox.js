// GET /api/inbox?owner=<wallet>[&mint=<mint>][&limit=60]  ->  one card per token account, with a verdict.
import { tokenAccounts, markets, tokenInfo, sellQuote, landedAt, solPrice, SOL, RPCS } from '../lib/sources.js'
import { onchainNames } from '../lib/meta.js'
import { verdict } from '../lib/verdict.js'
import { send, isAddress } from '../lib/http.js'

const ORDER = { sell: 0, burn: 1, close: 2 }

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams
  const owner = q.get('owner')
  const only = q.get('mint')
  const cluster = q.get('cluster') === 'devnet' ? 'devnet' : 'mainnet'
  const url = RPCS[cluster]
  if (!isAddress(owner) || (only && !isAddress(only))) return send(res, 400, { error: 'owner (and mint) must be Solana addresses' })
  const t0 = Date.now()
  try {
    let accts = await tokenAccounts(owner, url)
    if (only) accts = accts.filter((a) => a.mint === only)
    // NFTs and collectibles (decimals 0) are not judged. This also keeps the Seeker Genesis Token out of reach.
    const collectibles = accts.filter((a) => a.decimals === 0).length
    accts = accts
      .filter((a) => a.decimals > 0)
      .sort((a, b) => (b.uiAmount > 0) - (a.uiAmount > 0))
      .slice(0, Number(q.get('limit')) || 60)

    const mints = [...new Set(accts.map((a) => a.mint))]
    // devnet mints are never on CoinGecko, so devnet only needs the SOL price
    const m = cluster === 'devnet' ? {} : await markets([...mints, SOL])
    const solUsd = Number(m[SOL]?.price_usd) || (await solPrice())
    const names = await onchainNames(accts.filter((a) => !m[a.mint]).map((a) => ({ mint: a.mint, program: a.program })), url)

    const card = async (a) => {
      const mk = m[a.mint]
      const live = !!mk && a.uiAmount > 0
      const [info, quote, landed] = await Promise.all([
        live ? tokenInfo(a.mint) : null,
        live ? sellQuote(a.mint, a.raw) : null,
        only ? landedAt(a.account, url) : null,
      ])
      const name = mk?.name || names[a.mint]?.name || null
      const symbol = mk?.symbol || names[a.mint]?.symbol || null
      const t = { ...a, indexed: !!mk, price_usd: Number(mk?.price_usd) || 0, quote_usd: quote?.outUsd ?? null, no_route: quote?.reason, sol_usd: solUsd, name, symbol, info }
      return {
        ...a,
        name,
        symbol,
        listed: !!mk,
        image: mk?.image_url && mk.image_url !== 'missing.png' ? mk.image_url : null,
        price_usd: t.price_usd,
        liquidity_usd: Math.round(Number(mk?.total_reserve_in_usd) || 0),
        volume_24h_usd: Math.round(Number(mk?.volume_usd?.h24) || 0),
        gt_score: info?.gt_score ?? null,
        top10_pct: info ? Number(info.holders?.distribution_percentage?.top_10) || null : null,
        impact_pct: quote?.impactPct ?? null,
        landed_at: landed,
        ...verdict(t),
      }
    }
    // ponytail: batches of 8 keep us under the API rate limits without a queue
    const cards = []
    for (let i = 0; i < accts.length; i += 8) cards.push(...(await Promise.all(accts.slice(i, i + 8).map(card))))

    cards.sort((a, b) => ORDER[a.action] - ORDER[b.action] || (b.sell_usd || 0) - (a.sell_usd || 0))
    send(res, 200, { owner, cluster, sol_usd: solUsd, collectibles_skipped: collectibles, took_ms: Date.now() - t0, source: 'Data by CoinGecko API', cards }, q.get('ro') ? 'public, s-maxage=300, stale-while-revalidate=86400' : 'no-store')
  } catch (e) {
    send(res, 502, { error: e.message })
  }
}
