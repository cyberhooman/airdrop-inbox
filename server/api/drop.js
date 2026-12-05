// GET /api/drop?owner=<wallet>  (devnet only)
// Sends a judge's test wallet one scam-named test token and 0.005 devnet SOL for fees,
// so the whole flow (buzz, verdict, burn, sign) can be tried with an empty Fake Wallet.
import {
  address, appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createSolanaRpc, createTransactionMessage,
  getBase64EncodedWireTransaction, getSignatureFromTransaction, pipe, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
} from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstruction, getMintToInstruction } from '@solana-program/token'
import { send, isAddress } from '../lib/http.js'

const T22 = address('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb')
const rpc = createSolanaRpc('https://api.devnet.solana.com')
const last = new Map() // ponytail: per-instance limit, enough to stop a refresh loop

export default async function handler(req, res) {
  const owner = new URL(req.url, 'http://x').searchParams.get('owner')
  if (!isAddress(owner)) return send(res, 400, { error: 'owner must be a Solana address' })
  if (!process.env.DEVNET_FAUCET_KEY || !process.env.DEVNET_DROP_MINT) return send(res, 503, { error: 'Test drops are not set up yet' })
  if (Date.now() - (last.get(owner) || 0) < 60_000) return send(res, 429, { error: 'One test drop a minute' })
  last.set(owner, Date.now())
  try {
    const faucet = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(process.env.DEVNET_FAUCET_KEY)))
    const mint = address(process.env.DEVNET_DROP_MINT)
    const to = address(owner)
    const [ata] = await findAssociatedTokenPda({ owner: to, mint, tokenProgram: T22 })
    const ixs = [
      getTransferSolInstruction({ source: faucet, destination: to, amount: 5_000_000n }), // 0.005 SOL: enough for the burn fees
      getCreateAssociatedTokenIdempotentInstruction({ payer: faucet, ata, owner: to, mint, tokenProgram: T22 }),
      getMintToInstruction({ mint, token: ata, mintAuthority: faucet, amount: 500_000_000n }, { programAddress: T22 }),
    ]
    const { value: blockhash } = await rpc.getLatestBlockhash().send()
    const msg = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(faucet, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstructions(ixs, m),
    )
    const tx = await signTransactionMessageWithSigners(msg)
    await rpc.sendTransaction(getBase64EncodedWireTransaction(tx), { encoding: 'base64' }).send()
    send(res, 200, { signature: getSignatureFromTransaction(tx), mint })
  } catch (e) {
    send(res, 502, { error: e.message })
  }
}
