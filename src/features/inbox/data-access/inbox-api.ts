// Our small backend holds the CoinGecko API key, so no key ships in the APK.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://airdrop-inbox-api.vercel.app'

export type InboxAction = 'sell' | 'burn' | 'close'

export interface InboxCard {
  account: string
  program: string
  mint: string
  raw: string
  decimals: number
  uiAmount: number
  frozen: boolean
  lamports: number
  name: string | null
  symbol: string | null
  listed: boolean
  image: string | null
  price_usd: number
  liquidity_usd: number
  volume_24h_usd: number
  gt_score: number | null
  top10_pct: number | null
  impact_pct: number | null
  landed_at: number | null
  flags: string[]
  value_usd: number
  sell_usd: number | null
  rent_sol: number
  rent_usd: number
  action: InboxAction
  why: string
}

// Three piles, no overlap: a warning wins, then anything worth selling, the rest is dead.
export type Pile = 'sell' | 'careful' | 'dead'
export const pileOf = (c: InboxCard): Pile => (c.flags.length ? 'careful' : c.action === 'sell' ? 'sell' : 'dead')
export const canClean = (c: InboxCard) => !c.frozen && (c.action === 'burn' || c.action === 'close')

export interface Inbox {
  owner: string
  sol_usd: number
  collectibles_skipped: number
  took_ms: number
  source: string
  cards: InboxCard[]
}

async function get<T>(path: string): Promise<T> {
  const r = await fetch(API_URL + path)
  const j = await r.json()
  if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`)
  return j as T
}

export type InboxCluster = 'mainnet' | 'devnet'

export const fetchInbox = (owner: string, cluster: InboxCluster, readOnly: boolean) =>
  get<Inbox>(`/api/inbox?owner=${owner}&cluster=${cluster}${readOnly ? '&ro=1' : ''}`)

// Devnet only: a scam-named test token plus 0.005 SOL, so an empty test wallet can try the whole flow.
export const requestTestDrop = (owner: string) => get<{ signature: string; mint: string }>(`/api/drop?owner=${owner}`)

export const fetchSellTx = (owner: string, c: InboxCard) =>
  get<{ tx: string; outUsd: number; impactPct: number }>(`/api/sell?owner=${owner}&mint=${c.mint}&raw=${c.raw}`)
