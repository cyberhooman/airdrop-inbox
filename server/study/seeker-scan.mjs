// Run every sampled Seeker wallet through the inbox, one at a time, and keep the raw answers.
// node study/seeker-scan.mjs   (needs `node dev.mjs` on :8787)  ->  study/scan/<owner>.json, then summary.json
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs'

const API = process.env.API || 'http://localhost:8787'
const OWNERS = process.env.OWNERS || 'study/seeker-owners.json'
const DIR = process.env.SCAN || 'study/scan'
const owners = JSON.parse(readFileSync(OWNERS, 'utf8'))
mkdirSync(DIR, { recursive: true })

for (const [i, o] of owners.entries()) {
  const f = `${DIR}/${o}.json`
  if (existsSync(f)) continue
  for (let t = 0; t < 3; t++) {
    const r = await fetch(`${API}/api/inbox?owner=${o}&limit=60`).catch(() => null)
    if (r?.ok) {
      writeFileSync(f, await r.text())
      break
    }
    await new Promise((ok) => setTimeout(ok, 30_000)) // rate limited: wait it out
  }
  console.error(`${i + 1}/${owners.length} ${o}`)
  await new Promise((ok) => setTimeout(ok, 5_000))
}

// Summary across wallets that answered.
const runs = readdirSync(DIR).map((f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')))
const cards = runs.flatMap((r) => r.cards)
const n = (a) => cards.filter((c) => c.action === a).length
const perWallet = runs.map((r) => ({
  tokens: r.cards.length,
  sell_usd: r.cards.reduce((s, c) => s + (c.action === 'sell' ? c.sell_usd : 0), 0),
  reclaim_sol: r.cards.reduce((s, c) => s + (c.action !== 'sell' && !c.frozen ? c.rent_sol : 0), 0),
  flagged: r.cards.filter((c) => c.flags.length).length,
}))
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0 }
const summary = {
  wallets: runs.length,
  wallets_with_tokens: perWallet.filter((w) => w.tokens).length,
  tokens: cards.length,
  sell: n('sell'), burn: n('burn'), close: n('close'),
  flagged: cards.filter((c) => c.flags.length).length,
  wallets_with_a_flag: perWallet.filter((w) => w.flagged).length,
  reclaim_sol_total: +perWallet.reduce((s, w) => s + w.reclaim_sol, 0).toFixed(4),
  reclaim_sol_median: +median(perWallet.filter((w) => w.tokens).map((w) => w.reclaim_sol)).toFixed(4),
  sell_usd_median: +median(perWallet.filter((w) => w.tokens).map((w) => w.sell_usd)).toFixed(2),
  nfts_skipped: runs.reduce((s, r) => s + r.collectibles_skipped, 0),
}
writeFileSync(`${DIR}-summary.json`, JSON.stringify(summary, null, 1))
console.log(summary)
