import type { Address } from '@solana/kit'
import { useStore } from '@nanostores/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { atom } from 'nanostores'
import { useEffect, useState } from 'react'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { fetchInbox, type Inbox, type InboxCluster } from '@/features/inbox/data-access/inbox-api'
import sampleInbox from '@/features/inbox/data-access/sample-inbox.json'
import { buzz } from '@/features/look/press'
import { toast } from '@/features/look/toast'
import { formatError } from '@/features/wallet/util/format-error'

// A busy public wallet with plenty of airdrops, so a judge with an empty test wallet can see the triage.
export const SAMPLE_WALLET = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY'
// A wallet someone looks at read-only (the sample wallet or a pasted address).
export const $lookAt = atom<string | null>(null)
// Letters burned, sold or kept this session. They leave the deck and the counts at once, before the chain catches up.
export const $handled = atom<ReadonlySet<string>>(new Set())
export const markHandled = (ids: string[]) => $handled.set(new Set([...$handled.get(), ...ids]))

export function useOwner() {
  const wallet = useMobileWallet()
  const lookAt = useStore($lookAt)
  const owner = wallet.account?.address ?? lookAt
  return { wallet, owner, readOnly: !wallet.account, getSigner: wallet.account ? wallet.getTransactionSigner : undefined }
}

export function useInbox() {
  const { owner, readOnly, getSigner } = useOwner()
  const { client, cluster: appCluster } = useAppCluster()
  const cluster: InboxCluster = appCluster.id === 'solana:devnet' ? 'devnet' : 'mainnet'
  const handled = useStore($handled)
  const query = useQuery({
    queryKey: ['inbox', owner, cluster],
    queryFn: () => fetchInbox(owner!, cluster, readOnly),
    enabled: !!owner,
    staleTime: 15_000,
    // while the app is open, a token that just landed shows up without a pull to refresh
    refetchInterval: 20_000,
    retry: 1,
    // the sample opens at once from a saved answer, then live data replaces it (a cold check of 60 tokens takes 20 to 60 seconds)
    initialData: owner === SAMPLE_WALLET && cluster === 'mainnet' ? (sampleInbox as unknown as Inbox) : undefined,
    initialDataUpdatedAt: 0,
  })
  // once a refresh shows a handled account is really gone, forget it: a new drop of the same token reuses the same account address
  useEffect(() => {
    if (!query.data) return
    const live = new Set(query.data.cards.map((c) => c.account))
    const h = $handled.get()
    const keep = [...h].filter((id) => live.has(id))
    if (keep.length !== h.size) $handled.set(new Set(keep))
  }, [query.data])
  const cards = (query.data?.cards ?? []).filter((c) => !handled.has(c.account))
  const ctx = getSigner ? { client, owner: owner as Address, getSigner } : null
  return { query, cards, owner, cluster, rpcUrl: appCluster.url, readOnly, ctx }
}

// Runs one wallet action and answers back: a buzz, a note from the top, and the inbox refreshed a few seconds later.
export function useRun() {
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  async function run(key: string, fn: () => Promise<unknown>, done: { title: string; sub?: string; handled?: string[] }) {
    setBusy(key)
    try {
      await fn()
      buzz.ok()
      toast(done.title, done.sub)
      if (done.handled) markHandled(done.handled)
      setTimeout(() => qc.invalidateQueries({ queryKey: ['inbox'] }), 4000)
      return true
    } catch (e) {
      buzz.fail()
      const msg = formatError(e)
      // the wallet sat open too long and the blockhash ran out
      toast('Nothing was sent', /blockhash/i.test(msg) ? 'The wallet took too long. Try again and approve within a minute.' : msg, false)
      return false
    } finally {
      setBusy(null)
    }
  }
  return { busy, run }
}
