// The three outside sources: Solana RPC (what is in the wallet), CoinGecko API (what it is), Jupiter (can you sell it).

const KEY = process.env.COINGECKO_API_KEY
// Analyst key -> Pro API. No key yet -> the keyless onchain API (same paths, 30 calls a minute).
const CG = KEY ? 'https://pro-api.coingecko.com/api/v3/onchain' : 'https://api.geckoterminal.com/api/v2'
const RPC = process.env.RPC_URL || 'https://api.mainnet-beta.solana.com'
export const RPCS = { mainnet: RPC, devnet: 'https://api.devnet.solana.com' }
const JUP = 'https://lite-api.jup.ag/swap/v1'
export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const SOL = 'So11111111111111111111111111111111111111112'
const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']

async function getJson(url, init, tries = 3) {
  const r = await fetch(url, init)
  if (r.status === 429 && tries > 1) {
    await new Promise((ok) => setTimeout(ok, (4 - tries) * 2500))
    return getJson(url, init, tries - 1)
  }
  if (!r.ok) throw new Error(`${r.status} ${url.split('?')[0].slice(0, 80)}`)
  return r.json()
}

const cg = (path) => getJson(CG + path, { headers: KEY ? { 'x-cg-pro-api-key': KEY, accept: 'application/json' } : { accept: 'application/json' } })

export async function rpc(method, params, url = RPC) {
  const j = await getJson(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
  if (j.error) throw new Error(`rpc ${method}: ${j.error.message}`)
  return j.result
}

// Every token account the wallet owns, both token programs.
export async function tokenAccounts(owner, url = RPC) {
  const lists = await Promise.all(
    TOKEN_PROGRAMS.map((programId) => rpc('getTokenAccountsByOwner', [owner, { programId }, { encoding: 'jsonParsed', commitment: 'confirmed' }], url)),
  )
  return lists.flatMap((l, i) =>
    l.value.map(({ pubkey, account }) => {
      const info = account.data.parsed.info
      return {
        account: pubkey,
        program: TOKEN_PROGRAMS[i],
        mint: info.mint,
        raw: info.tokenAmount.amount,
        decimals: info.tokenAmount.decimals,
        uiAmount: Number(info.tokenAmount.uiAmountString),
        frozen: info.state === 'frozen',
        lamports: account.lamports,
      }
    }),
  )
}

// When the token landed: block time of the oldest of the account's last 20 signatures.
export async function landedAt(account, url = RPC) {
  const sigs = await rpc('getSignaturesForAddress', [account, { limit: 20, commitment: 'confirmed' }], url)
  return sigs.length ? sigs[sigs.length - 1].blockTime : null
}

// Price, liquidity, name for up to 30 mints per call. Mints CoinGecko does not index are missing.
export async function markets(mints) {
  const out = {}
  for (let i = 0; i < mints.length; i += 30) {
    const j = await cg(`/networks/solana/tokens/multi/${mints.slice(i, i + 30).join(',')}`)
    for (const t of j.data) out[t.attributes.address] = t.attributes
  }
  return out
}

// SOL price only turns the closing fee into dollars, so a failed lookup must never break a wallet.
let solLast = { at: 0, usd: 0 }
export async function solPrice() {
  if (Date.now() - solLast.at < 10 * 60e3) return solLast.usd
  try {
    const m = await markets([SOL])
    solLast = { at: Date.now(), usd: Number(m[SOL]?.price_usd) || solLast.usd }
  } catch {} // rate limited: keep the last known price
  return solLast.usd
}

const infoCache = new Map() // ponytail: per-instance cache, fine for a hackathon's traffic
export async function tokenInfo(mint) {
  const hit = infoCache.get(mint)
  if (hit && Date.now() - hit.at < 10 * 60e3) return hit.v
  const v = await cg(`/networks/solana/tokens/${mint}/info`).then((j) => j.data.attributes).catch(() => null)
  infoCache.set(mint, { at: Date.now(), v })
  return v
}

// What you would really get in USDC for the whole balance, or null if there is no route.
export async function sellQuote(mint, raw) {
  if (mint === USDC) return { outUsd: Number(raw) / 1e6, quote: null }
  // Jupiter answers 400 with a reason (TOKEN_NOT_TRADABLE, COULD_NOT_FIND_ANY_ROUTE), so read the body either way.
  const r = await fetch(`${JUP}/quote?inputMint=${mint}&outputMint=${USDC}&amount=${raw}&slippageBps=300`).catch(() => null)
  const q = r ? await r.json().catch(() => ({})) : {}
  if (!q.outAmount) return { outUsd: null, reason: q.errorCode || (r ? `HTTP ${r.status}` : 'network') }
  return { outUsd: Number(q.outAmount) / 1e6, impactPct: Number(q.priceImpactPct) * 100, quote: q }
}

// Unsigned swap transaction (base64) for the wallet to sign on the phone.
export async function sellTransaction(owner, mint, raw) {
  const q = await sellQuote(mint, raw)
  if (!q?.quote) throw new Error('No route to sell this token')
  const j = await getJson(`${JUP}/swap`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quoteResponse: q.quote, userPublicKey: owner, dynamicComputeUnitLimit: true, prioritizationFeeLamports: 'auto' }),
  })
  return { tx: j.swapTransaction, outUsd: q.outUsd, impactPct: q.impactPct }
}
