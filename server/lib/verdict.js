// Pure verdict logic: one token account in, one card out. No network here, so it is testable.

export const RENT_SOL = 0.00203928 // rent locked in one token account, returned when it is closed

const URL_RE = /(https?:\/\/|www\.|\.(com|io|xyz|net|org|app|fun|site|live|claims?)\b|t\.me\/)/i
const BAIT_RE = /\b(claim|reward|airdrop|visit|free|bonus|voucher|gift)\b/i

export function flagsFor({ name = '', symbol = '', info }) {
  const flags = []
  const label = `${name} ${symbol}`
  if (URL_RE.test(label) || BAIT_RE.test(label)) flags.push('The name is an ad. Do not open any link in it.')
  if (!info) return flags
  if (info.freeze_authority === 'yes') flags.push('The creator can freeze this token in your wallet.')
  if (info.mint_authority === 'yes') flags.push('The creator can still print more of it.')
  if (info.is_honeypot === 'yes') flags.push('Marked as a honeypot: buyers cannot sell.')
  const top10 = Number(info.holders?.distribution_percentage?.top_10)
  if (top10 >= 80) flags.push(`10 wallets hold ${Math.round(top10)}% of it.`)
  return flags
}

// t: { uiAmount, price_usd, reserve_usd, quote_usd, sol_usd, name, symbol, info, indexed }
export function verdict(t) {
  const flags = flagsFor(t)
  const rentUsd = RENT_SOL * (t.sol_usd || 0)
  const valueUsd = t.price_usd ? t.uiAmount * t.price_usd : 0
  const base = { flags, value_usd: round(valueUsd), sell_usd: t.quote_usd == null ? null : round(t.quote_usd), rent_sol: RENT_SOL, rent_usd: round(rentUsd) }

  if (t.uiAmount === 0) return { ...base, action: 'close', why: 'Empty account. Close it and get the SOL back.' }
  if (!t.indexed) return { ...base, action: 'burn', why: 'CoinGecko has no market for it. Nobody can buy it from you.' }
  if (t.quote_usd == null)
    return { ...base, action: 'burn', why: t.no_route === 'TOKEN_NOT_TRADABLE' ? 'Jupiter will not trade it. You cannot sell it anywhere.' : 'No swap route. You cannot sell it anywhere right now.' }
  if (t.quote_usd < rentUsd) return { ...base, action: 'burn', why: `Selling gets you $${money(t.quote_usd)}. Closing the account gets you $${money(rentUsd)} back.` }
  return { ...base, action: 'sell', why: `You can sell it for about $${money(t.quote_usd)} right now.` }
}

export const round = (x) => Math.round(x * 100) / 100
const money = (x) => x.toFixed(2) // $10.50, not $10.5
