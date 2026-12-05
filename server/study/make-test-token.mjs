// One-time, devnet only: create the Token-2022 test token that /api/drop sends to judges.
// Its name copies a real phishing airdrop, so the app's scam check fires on it.
// node study/make-test-token.mjs .secrets/devnet-faucet.json  -> prints the mint address for DEVNET_DROP_MINT
import { readFileSync } from 'node:fs'
import {
  appendTransactionMessageInstructions, createSolanaRpc, createSolanaRpcSubscriptions, createKeyPairSignerFromBytes,
  createTransactionMessage, generateKeyPairSigner, pipe, sendAndConfirmTransactionFactory, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners, getSignatureFromTransaction,
} from '@solana/kit'
import { getCreateAccountInstruction } from '@solana-program/system'
import {
  TOKEN_2022_PROGRAM_ADDRESS, extension, getMintSize, getInitializeMetadataPointerInstruction, getInitializeMintInstruction,
  getInitializeTokenMetadataInstruction,
} from '@solana-program/token-2022'

const rpc = createSolanaRpc('https://api.devnet.solana.com')
const rpcSubscriptions = createSolanaRpcSubscriptions('wss://api.devnet.solana.com')
const faucet = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(process.argv[2], 'utf8'))))
const mint = await generateKeyPairSigner()

const meta = { name: 'Visit solclaim-gift.xyz to claim 500 SOL', symbol: 'GIFT', uri: '' }
const pointer = extension('MetadataPointer', { authority: faucet.address, metadataAddress: mint.address })
const tokenMeta = extension('TokenMetadata', { updateAuthority: faucet.address, mint: mint.address, ...meta, additionalMetadata: new Map() })
const spaceNow = BigInt(getMintSize([pointer])) // metadata is written after init, but rent must cover it
const rent = await rpc.getMinimumBalanceForRentExemption(BigInt(getMintSize([pointer, tokenMeta]))).send()

const ixs = [
  getCreateAccountInstruction({ payer: faucet, newAccount: mint, lamports: rent, space: spaceNow, programAddress: TOKEN_2022_PROGRAM_ADDRESS }),
  getInitializeMetadataPointerInstruction({ mint: mint.address, authority: faucet.address, metadataAddress: mint.address }),
  getInitializeMintInstruction({ mint: mint.address, decimals: 6, mintAuthority: faucet.address }),
  getInitializeTokenMetadataInstruction({ metadata: mint.address, updateAuthority: faucet.address, mint: mint.address, mintAuthority: faucet, ...meta }),
]
const { value: blockhash } = await rpc.getLatestBlockhash().send()
const msg = pipe(
  createTransactionMessage({ version: 0 }),
  (m) => setTransactionMessageFeePayerSigner(faucet, m),
  (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
  (m) => appendTransactionMessageInstructions(ixs, m),
)
const tx = await signTransactionMessageWithSigners(msg)
await sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions })(tx, { commitment: 'confirmed' })
console.log('mint', mint.address, 'tx', getSignatureFromTransaction(tx))
