// Names for tokens CoinGecko does not list, read from chain. Spam airdrops put their phishing link in the name.
import { address, getAddressEncoder, getProgramDerivedAddress } from '@solana/kit'
import { rpc } from './sources.js'

const METAPLEX = address('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s')
const enc = getAddressEncoder()

async function metadataPda(mint) {
  const [pda] = await getProgramDerivedAddress({
    programAddress: METAPLEX,
    seeds: ['metadata', enc.encode(METAPLEX), enc.encode(address(mint))],
  })
  return pda
}

// Metaplex Metadata: key u8, update authority 32, mint 32, then name, symbol as u32-length strings.
export function parseMetaplex(buf) {
  let o = 65
  const str = () => {
    const n = buf.readUInt32LE(o)
    const s = buf.subarray(o + 4, o + 4 + n).toString('utf8').replace(/\0/g, '').trim()
    o += 4 + n
    return s
  }
  return { name: str(), symbol: str() }
}

// mints: [{ mint, program }]  ->  { [mint]: { name, symbol } }
export async function onchainNames(mints, url) {
  const out = {}
  if (!mints.length) return out
  const pdas = await Promise.all(mints.map((m) => metadataPda(m.mint)))
  for (let i = 0; i < mints.length; i += 100) {
    const slice = pdas.slice(i, i + 100)
    const [meta, mintAccts] = await Promise.all([
      rpc('getMultipleAccounts', [slice, { encoding: 'base64' }], url),
      rpc('getMultipleAccounts', [mints.slice(i, i + 100).map((m) => m.mint), { encoding: 'jsonParsed' }], url),
    ])
    meta.value.forEach((acc, j) => {
      const mint = mints[i + j].mint
      if (acc) {
        try {
          out[mint] = parseMetaplex(Buffer.from(acc.data[0], 'base64'))
        } catch {}
      }
      // Token-2022 keeps the name in the mint itself.
      const ext = mintAccts.value[j]?.data?.parsed?.info?.extensions?.find((e) => e.extension === 'tokenMetadata')
      if (!out[mint] && ext) out[mint] = { name: ext.state.name, symbol: ext.state.symbol }
    })
  }
  return out
}
