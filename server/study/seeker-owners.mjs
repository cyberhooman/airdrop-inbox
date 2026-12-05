// Sample real Seeker owners: recent transactions that touch the Seeker Genesis Token group,
// and the wallets that hold the 1-of-1 Token-2022 token they move. Public chain data only.
// node study/seeker-owners.mjs 150 [2026-03-01] > study/seeker-owners.json
// The date skips to mints older than it: recent mints are brand-new phones with empty wallets.
import { rpc } from '../lib/sources.js'

const GROUP = 'GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te'
const T22 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
const want = Number(process.argv[2] || 100)

const owners = new Set()
let before
const cutoff = process.argv[3] ? Date.parse(process.argv[3]) / 1000 : Infinity
while (cutoff < Infinity) { // page back cheaply until the mints are old enough
  const page = await rpc('getSignaturesForAddress', [GROUP, { limit: 1000, before }])
  if (!page.length) break
  before = page[page.length - 1].signature
  if (page[page.length - 1].blockTime < cutoff) break
}
console.error('starting before', before ?? 'now')
while (owners.size < want) {
  const sigs = await rpc('getSignaturesForAddress', [GROUP, { limit: 100, before }])
  if (!sigs.length) break
  before = sigs[sigs.length - 1].signature
  for (const s of sigs) {
    if (s.err || owners.size >= want) continue
    const tx = await rpc('getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]).catch(() => null)
    for (const b of tx?.meta?.postTokenBalances ?? []) {
      if (b.programId === T22 && b.uiTokenAmount.decimals === 0 && b.uiTokenAmount.amount === '1' && b.owner) owners.add(b.owner)
    }
    await new Promise((ok) => setTimeout(ok, 150)) // be gentle with the public RPC
  }
  console.error(`owners so far: ${owners.size}`)
}
console.log(JSON.stringify([...owners], null, 1))
