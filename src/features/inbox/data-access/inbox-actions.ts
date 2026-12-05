import {
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createTransactionMessage,
  getBase58Decoder,
  getBase64Encoder,
  getTransactionDecoder,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Instruction,
  type TransactionSendingSigner,
} from '@solana/kit'
import { getBurnCheckedInstruction, getCloseAccountInstruction } from '@solana-program/token'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { fetchSellTx, type InboxCard } from '@/features/inbox/data-access/inbox-api'

export type GetSigner = (address: Address, minContextSlot: bigint) => TransactionSendingSigner

const PER_TX = 6 // burn + close for 6 accounts stays well under the 1,232-byte transaction limit

// Burn what is left, then close the account so its rent SOL comes back to the owner.
// Token-2022 uses the same layout for both instructions, so only the program address changes.
function cleanupInstructions(c: InboxCard, owner: TransactionSendingSigner): Instruction[] {
  const config = { programAddress: address(c.program) }
  const account = address(c.account)
  const ix: Instruction[] = []
  if (c.raw !== '0') {
    ix.push(getBurnCheckedInstruction({ account, mint: address(c.mint), authority: owner, amount: BigInt(c.raw), decimals: c.decimals }, config))
  }
  ix.push(getCloseAccountInstruction({ account, destination: owner.address, owner }, config))
  return ix
}

// One wallet approval for every batch.
export async function cleanUp({ cards, client, owner, getSigner }: { cards: InboxCard[]; client: SolanaClient; owner: Address; getSigner: GetSigner }) {
  const todo = cards.filter((c) => !c.frozen && (c.action === 'burn' || c.action === 'close'))
  if (!todo.length) return []
  const { context, value: blockhash } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const signer = getSigner(owner, context.slot)
  const txs = []
  for (let i = 0; i < todo.length; i += PER_TX) {
    const ixs = todo.slice(i, i + PER_TX).flatMap((c) => cleanupInstructions(c, signer))
    const message = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(signer, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstructions(ixs, m),
    )
    txs.push(compileTransaction(message))
  }
  const sigs = await signer.signAndSendTransactions(txs)
  return sigs.map((s) => getBase58Decoder().decode(s))
}

// The backend builds the swap to USDC; the wallet signs and sends it.
export async function sell({ card, client, owner, getSigner }: { card: InboxCard; client: SolanaClient; owner: Address; getSigner: GetSigner }) {
  const { tx } = await fetchSellTx(owner, card)
  const { context } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const signer = getSigner(owner, context.slot)
  const transaction = getTransactionDecoder().decode(getBase64Encoder().encode(tx))
  const [sig] = await signer.signAndSendTransactions([transaction])
  return getBase58Decoder().decode(sig)
}
