import type { Address } from '@solana/kit'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { Spinner } from 'heroui-native/spinner'
import { useToast } from 'heroui-native/toast'
import { useGlobalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Image, Linking, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { cleanUp, sell, type GetSigner } from '@/features/inbox/data-access/inbox-actions'
import { fetchInbox, requestTestDrop, type Inbox, type InboxCard, type InboxCluster } from '@/features/inbox/data-access/inbox-api'
import { InboxUiWatch } from '@/features/inbox/inbox-ui-watch'
import { formatError } from '@/features/wallet/util/format-error'

const usd = (x: number) => (x >= 100 ? `$${Math.round(x).toLocaleString()}` : `$${x.toFixed(2)}`)
// assets.geckoterminal.com answers 403 to Android's default image client
const LOGO_HEADERS = { 'User-Agent': 'Mozilla/5.0 (Linux; Android) AirdropInbox' }
const sol = (x: number) => `${x.toFixed(4)} SOL`
const amount = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1)}M` : x >= 1e3 ? `${(x / 1e3).toFixed(1)}K` : `${+x.toFixed(4)}`)

export function useInbox(owner: string, cluster: InboxCluster, readOnly: boolean) {
  return useQuery({ queryKey: ['inbox', owner, cluster], queryFn: () => fetchInbox(owner, cluster, readOnly), staleTime: 30_000, retry: 1 })
}

// Without getSigner the inbox is read-only: anyone can look at any wallet, only the owner can act.
export function InboxFeature({ owner, getSigner }: { owner: string; getSigner?: GetSigner }) {
  const { client, cluster: appCluster } = useAppCluster()
  const cluster: InboxCluster = appCluster.id === 'solana:devnet' ? 'devnet' : 'mainnet'
  const { toast } = useToast()
  const qc = useQueryClient()
  const inbox = useInbox(owner, cluster, !getSigner)
  // opened from a buzz: airdrop-inbox://?mint=<mint> puts that token on top
  const { mint: landed, t } = useGlobalSearchParams<{ mint?: string; t?: string }>() // t changes on every buzz tap, even for the same token
  useEffect(() => {
    if (landed) void inbox.refetch()
  }, [landed, t]) // eslint-disable-line react-hooks/exhaustive-deps
  const [kept, setKept] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<string | null>(null)

  async function run(key: string, label: string, fn: () => Promise<string | string[]>) {
    setBusy(key)
    try {
      const sig = await fn()
      const n = Array.isArray(sig) ? sig.length : 1
      toast.show({ label, description: `${n} transaction${n > 1 ? 's' : ''} sent`, variant: 'success', placement: 'bottom' })
      setTimeout(() => qc.invalidateQueries({ queryKey: ['inbox', owner, cluster] }), 4000)
    } catch (e) {
      toast.show({ label: 'Not sent', description: formatError(e), variant: 'danger', placement: 'bottom' })
    } finally {
      setBusy(null)
    }
  }

  if (inbox.isPending) {
    return (
      <View className="items-center gap-3 py-10">
        <Spinner />
        <Text className="text-foreground/70">Checking every token in your wallet with CoinGecko…</Text>
      </View>
    )
  }
  if (inbox.isError) {
    return (
      <Card className="gap-3 p-5">
        <Card.Title>Could not load your tokens</Card.Title>
        <Card.Description>{formatError(inbox.error)}</Card.Description>
        <Button onPress={() => inbox.refetch()} variant="outline">
          <Button.Label>Try again</Button.Label>
        </Button>
      </Card>
    )
  }

  const cards = inbox.data.cards.filter((c) => !kept.has(c.account)).sort((a, b) => +(b.mint === landed) - +(a.mint === landed))
  const ctx = { client, owner: owner as Address, getSigner: getSigner! }
  const readOnly = !getSigner
  const dead = cards.filter((c) => !c.frozen && (c.action === 'burn' || c.action === 'close'))

  return (
    <View className="gap-4">
      <InboxSummary inbox={inbox.data} cards={cards} />
      {readOnly ? (
        <Text className="text-center text-foreground/70">Read-only. Connect your own wallet to sell or clean up.</Text>
      ) : (
        <InboxUiWatch cluster={cluster} owner={owner} rpcUrl={appCluster.url} />
      )}
      {!readOnly && cluster === 'devnet' ? (
        <Button
          isDisabled={busy !== null}
          onPress={() => run('drop', 'Test airdrop sent', async () => (await requestTestDrop(owner)).signature)}
          variant="outline"
        >
          <Button.Label>{busy === 'drop' ? 'Sending…' : 'Devnet: send me a test airdrop'}</Button.Label>
        </Button>
      ) : null}
      {!readOnly && dead.length > 0 ? (
        <Button
          isDisabled={busy !== null}
          onPress={() => run('all', `Cleaned ${tokens(dead.length)}`, () => cleanUp({ ...ctx, cards: dead }))}
          size="lg"
        >
          <Button.Label>{busy === 'all' ? 'Waiting for your wallet…' : `Clean up ${tokens(dead.length)}, get ${sol(dead.length * dead[0].rent_sol)} back`}</Button.Label>
        </Button>
      ) : null}
      {cards.map((c) => (
        <InboxUiCard
          busy={busy}
          readOnly={readOnly}
          card={c}
          isNew={c.mint === landed}
          key={c.account}
          onKeep={() => setKept(new Set(kept).add(c.account))}
          onBurn={() => run(c.account, c.action === 'close' ? 'Account closed' : 'Burned and closed', () => cleanUp({ ...ctx, cards: [c] }))}
          onSell={() => run(c.account, `Sold ${c.symbol ?? 'token'}`, () => sell({ ...ctx, card: c }))}
        />
      ))}
      <Text className="text-center text-xs text-foreground/60" onPress={() => Linking.openURL('https://www.coingecko.com/en/api')}>
        Prices, liquidity and token safety data by CoinGecko API · {inbox.data.collectibles_skipped} NFTs left untouched
      </Text>
    </View>
  )
}

function InboxSummary({ inbox, cards }: { inbox: Inbox; cards: InboxCard[] }) {
  const sellable = cards.filter((c) => c.action === 'sell')
  const dead = cards.filter((c) => c.action !== 'sell')
  const flagged = cards.filter((c) => c.flags.length > 0)
  const locked = dead.length * (dead[0]?.rent_sol ?? 0)
  if (!cards.length) {
    return (
      <Card className="gap-1 p-5">
        <Text className="text-xl font-bold text-foreground">Nothing here yet</Text>
        <Text className="text-foreground/80">No tokens in this wallet right now. When one lands, it shows up here with a verdict.</Text>
      </Card>
    )
  }
  return (
    <Card className="gap-1 p-5">
      <Text className="text-3xl font-bold text-foreground">{usd(sellable.reduce((s, c) => s + (c.sell_usd ?? 0), 0))}</Text>
      <Text className="text-foreground/80">
        you can sell from {sellable.length} token{sellable.length === 1 ? '' : 's'}
      </Text>
      <Text className="mt-2 text-foreground/80">
        {dead.length} dead, holding {sol(locked)} ({usd(locked * inbox.sol_usd)}) you can take back
      </Text>
      {flagged.length ? <Text className="text-danger">{flagged.length} carry a warning. Read it before you sell or open anything.</Text> : null}
    </Card>
  )
}

function InboxUiCard({ card: c, isNew, busy, readOnly, onSell, onBurn, onKeep }: { card: InboxCard; isNew: boolean; busy: string | null; readOnly: boolean; onSell(): void; onBurn(): void; onKeep(): void }) {
  const title = c.symbol ?? c.name ?? `${c.mint.slice(0, 4)}…${c.mint.slice(-4)}`
  const mine = busy === c.account
  return (
    <Card className={isNew ? 'gap-3 border-2 border-accent p-4' : 'gap-3 p-4'}>
      {isNew ? <Text className="text-xs font-semibold text-accent">JUST LANDED</Text> : null}
      <View className="flex-row items-center gap-3">
        {/* grey circle stays visible when there is no logo or it fails to load */}
        <View className="h-10 w-10 overflow-hidden rounded-full bg-foreground/10">
          {c.image ? <Image className="h-10 w-10" source={{ uri: c.image, headers: LOGO_HEADERS }} /> : null}
        </View>
        <View className="flex-1">
          <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
            {title}
          </Text>
          <Text className="text-xs text-foreground/60" numberOfLines={1}>
            {amount(c.uiAmount)} {c.name && c.name !== title ? `· ${c.name}` : ''}
          </Text>
        </View>
        <Chip color={c.action === 'sell' ? 'success' : 'default'} size="sm" variant="soft">
          {c.action === 'sell' ? usd(c.sell_usd ?? 0) : c.listed ? 'dead' : 'unlisted'}
        </Chip>
      </View>
      <Text className="text-foreground">{c.why}</Text>
      {c.flags.map((f) => (
        <Text className="text-sm text-danger" key={f}>
          ⚠ {f}
        </Text>
      ))}
      {c.listed && c.action === 'sell' ? (
        <Text className="text-xs text-foreground/60">
          Liquidity {usd(c.liquidity_usd)} · 24h volume {usd(c.volume_24h_usd)}
          {c.impact_pct != null ? ` · price impact ${c.impact_pct.toFixed(1)}%` : ''}
        </Text>
      ) : null}
      {c.frozen ? <Text className="text-sm text-danger">This account is frozen by the token creator. It cannot be moved or closed.</Text> : null}
      {readOnly ? null : (
      <View className="flex-row gap-2">
        {c.action === 'sell' ? (
          <Button className="flex-1" isDisabled={busy !== null || c.frozen} onPress={onSell} size="sm">
            <Button.Label>{mine ? 'Waiting…' : `Sell for ${usd(c.sell_usd ?? 0)}`}</Button.Label>
          </Button>
        ) : (
          <Button className="flex-1" isDisabled={busy !== null || c.frozen} onPress={onBurn} size="sm" variant="danger-soft">
            <Button.Label>{mine ? 'Waiting…' : `${c.action === 'close' ? 'Close' : 'Burn'}, get ${c.rent_sol.toFixed(4)} SOL back`}</Button.Label>
          </Button>
        )}
        <Button isDisabled={busy !== null} onPress={onKeep} size="sm" variant="ghost">
          <Button.Label>Keep</Button.Label>
        </Button>
      </View>
      )}
    </Card>
  )
}

const tokens = (n: number) => `${n} dead token${n === 1 ? '' : 's'}`
