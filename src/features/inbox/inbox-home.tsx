import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { ActivityIndicator, Alert, Linking, RefreshControl, ScrollView, Text, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { canClean, pileOf, requestTestDrop, type Pile } from '@/features/inbox/data-access/inbox-api'
import { cleanUp } from '@/features/inbox/data-access/inbox-actions'
import { $lookAt, useInbox, useOwner, useRun } from '@/features/inbox/data-access/use-inbox-state'
import { sol, usd } from '@/features/inbox/inbox-letter'
import { InboxUiWatch } from '@/features/inbox/inbox-ui-watch'
import { BUDDY_HANDS, BUDDY_VB, Buddy } from '@/features/look/buddy'
import { CountUp } from '@/features/look/count-up'
import { Press, buzz } from '@/features/look/press'
import { Rise } from '@/features/look/rise'
import { Wordmark } from '@/features/look/wordmark'
import { onIntroTarget } from '@/features/look/intro'
import { C, F } from '@/features/look/theme'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { formatError } from '@/features/wallet/util/format-error'

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`
const Arrow = ({ color, dir = 'up-right' }: { color: string; dir?: 'up-right' | 'right' }) => (
  <Svg fill="none" height={18} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} viewBox="0 0 24 24" width={18}>
    <Path d={dir === 'right' ? 'M5 12h14M13 6l6 6-6 6' : 'M7 17 17 7M9 7h8v8'} />
  </Svg>
)

export function HomeHeader() {
  const { wallet, owner, readOnly } = useOwner()
  const { cluster, setCluster } = useAppCluster()
  const devnet = cluster.id === 'solana:devnet'
  function chipPress() {
    if (readOnly) {
      Alert.alert('Stop looking at this wallet?', undefined, [{ text: 'Cancel' }, { text: 'Stop', onPress: () => $lookAt.set(null) }])
    } else {
      Alert.alert('Disconnect this wallet?', undefined, [{ text: 'Cancel' }, { text: 'Disconnect', style: 'destructive', onPress: () => void wallet.disconnect() }])
    }
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44 }}>
      <Wordmark size={21} style={{ flex: 1 }} />
      <Press
        accessibilityLabel={readOnly ? 'Read-only wallet. Tap to stop looking' : 'Connected wallet. Tap to disconnect'}
        onPress={chipPress}
        style={chip}
      >
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: readOnly ? C.stampGrey : C.green }} />
        <Text style={chipText}>{readOnly ? 'Read-only' : owner ? short(owner) : ''}</Text>
      </Press>
      <Press
        accessibilityLabel={`Network ${devnet ? 'devnet' : 'mainnet'}. Tap to switch`}
        onPress={() => {
          buzz.tick()
          setCluster(devnet ? 'solana:mainnet' : 'solana:devnet')
        }}
        style={[chip, devnet ? { backgroundColor: '#FFF2D6', borderColor: '#F0C66A' } : null]}
      >
        <Text style={chipText}>{devnet ? 'Devnet' : 'Mainnet'}</Text>
      </Press>
    </View>
  )
}

const chip = { height: 36, paddingHorizontal: 10, borderRadius: 18, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff', flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 }
const chipText = { fontFamily: F.semi, fontSize: 13, color: C.ink }

function Tile({ bg, children, onPress, i, label, haptic }: { bg: string; children: ReactNode; onPress?: () => void; i: number; label: string; haptic?: boolean }) {
  return (
    <Rise delay={80 + i * 70} style={{ flex: 1 }}>
      <Press accessibilityLabel={label} disabled={!onPress} dim={false} haptic={haptic} onPress={onPress} style={{ height: 146, borderRadius: 22, backgroundColor: bg, padding: 14, paddingTop: 16 }}>
        {children}
      </Press>
    </Rise>
  )
}

const big = (color: string) => ({ fontFamily: F.display, fontSize: 42, lineHeight: 46, color, marginTop: 10 })
const small = (color: string) => ({ fontFamily: F.body, fontSize: 13, color, marginTop: 'auto' as const })
const tileLabel = (color: string) => ({ fontFamily: F.bold, fontSize: 14, color })

export function InboxHome() {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { query, cards, owner, cluster, rpcUrl, readOnly, ctx } = useInbox()
  const { wallet } = useOwner()
  const { busy, run } = useRun()
  const { data: seeker } = useHasSeekerGenesisToken(wallet.account?.address)

  const colW = (width - 40 - 10) / 2
  const s = (colW - 40) / (BUDDY_HANDS.grip.right - BUDDY_HANDS.grip.left)
  const heroH = BUDDY_HANDS.grip.y * s + 4

  const by = (p: Pile) => cards.filter((c) => pileOf(c) === p)
  const sell = by('sell')
  const careful = by('careful')
  const dead = by('dead')
  const burnable = cards.filter(canClean)
  const rentBack = burnable.reduce((t, c) => t + c.rent_sol, 0)
  const open = (pile?: Pile) => router.push({ pathname: '/letters', params: pile ? { pile } : {} })

  async function cleanAll() {
    if (!ctx) return
    await run('all', () => cleanUp({ ...ctx, cards: burnable }), {
      title: `Cleaned up ${burnable.length} token${burnable.length === 1 ? '' : 's'}`,
      sub: `${sol(rentBack)} is back in your wallet`,
      handled: burnable.map((c) => c.account),
    })
  }

  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 20, paddingHorizontal: 20, gap: 12, flexGrow: 1 }}
      refreshControl={<RefreshControl colors={[C.blue]} onRefresh={() => void query.refetch()} refreshing={query.isRefetching} />}
      style={{ flex: 1, backgroundColor: C.bg }}
    >
      <HomeHeader />

      {query.isPending ? (
        <View style={{ alignItems: 'center', gap: 14, paddingVertical: 60 }}>
          <View collapsable={false} onLayout={onIntroTarget}>
            <Buddy arms="none" look={{ x: -3, y: 2 }} width={170} />
          </View>
          <ActivityIndicator color={C.blue} />
          <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.sub, textAlign: 'center' }}>Checking every token in this wallet with CoinGecko</Text>
        </View>
      ) : query.isError ? (
        <View style={{ alignItems: 'center', gap: 14, paddingVertical: 50 }}>
          <View collapsable={false} onLayout={onIntroTarget}>
            <Buddy arms="none" mood="worried" width={170} />
          </View>
          <Text style={{ fontFamily: F.display, fontSize: 26, color: C.ink }}>Could not load your tokens</Text>
          <Text style={{ fontFamily: F.body, fontSize: 14, color: C.sub, textAlign: 'center' }}>{formatError(query.error)}</Text>
          <Press onPress={() => void query.refetch()} style={outline}>
            <Text style={outlineText}>Try again</Text>
          </Press>
        </View>
      ) : cards.length === 0 ? (
        <View style={{ alignItems: 'center', gap: 6, paddingTop: 30, paddingBottom: 20 }}>
          <View collapsable={false} onLayout={onIntroTarget}>
            <Buddy arms="cheer" legs mood="big" width={200} />
          </View>
          <Text style={{ fontFamily: F.display, fontSize: 34, color: C.ink, letterSpacing: -0.6 }}>All clear</Text>
          <Text style={{ fontFamily: F.body, fontSize: 15, color: C.sub, textAlign: 'center' }}>Nothing in this wallet right now. When a token lands, it shows up here.</Text>
        </View>
      ) : (
        <>
          <View style={{ height: heroH, justifyContent: 'center' }}>
            <Text style={{ fontFamily: F.body, fontSize: 16, color: C.sub }}>You have</Text>
            <Text style={{ fontFamily: F.display, fontSize: 36, lineHeight: 40, color: C.ink, letterSpacing: -0.8 }}>
              {cards.length} letter{cards.length === 1 ? '' : 's'}
            </Text>
            <Text style={{ fontFamily: F.body, fontSize: 13, color: C.faint, marginTop: 4 }}>Sorted with CoinGecko data</Text>
            {seeker ? (
              <View style={{ alignSelf: 'flex-start', marginTop: 8, backgroundColor: C.mint, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.mintInk }}>Seeker verified</Text>
              </View>
            ) : null}
          </View>

          <View style={{ gap: 10, marginTop: -12 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Tile bg={C.mint} i={0} label={`To sell, ${sell.length} tokens`} onPress={() => open('sell')}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={tileLabel(C.mintInk)}>To sell</Text>
                  <Arrow color={C.mintInk} />
                </View>
                <CountUp format={(n) => usd(n)} style={big(C.mintInk)} to={sell.reduce((t, c) => t + (c.sell_usd ?? 0), 0)} />
                <Text style={small(C.mintInk)}>from {sell.length} token{sell.length === 1 ? '' : 's'}</Text>
              </Tile>
              <Tile bg={C.peach} i={1} label={`Careful, ${careful.length} tokens`} onPress={() => open('careful')}>
                <Text style={[tileLabel(C.peachInk), { paddingLeft: 26 }]}>Careful</Text>
                <CountUp format={(n) => `${Math.round(n)}`} style={big(C.peachInk)} to={careful.length} />
                <Text style={small(C.peachInk)}>read before you tap</Text>
              </Tile>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Tile bg={C.grey} i={2} label={`Dead, ${dead.length} tokens`} onPress={() => open('dead')}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={tileLabel(C.greyInk)}>Dead</Text>
                  <Arrow color={C.greyInk} />
                </View>
                <CountUp format={(n) => `${Math.round(n)}`} style={big(C.greyInk)} to={dead.length} />
                <Text style={small(C.greyInk)}>{dead.length ? `${sol(dead.reduce((t, c) => t + c.rent_sol, 0))} to take back` : 'nothing to take back'}</Text>
              </Tile>
              {readOnly ? (
                <Tile bg={C.blue} i={3} label="Connect your wallet to clean up" onPress={() => void wallet.connect().catch(() => {})}>
                  <Text style={{ fontFamily: F.display, fontSize: 24, lineHeight: 27, color: '#fff' }}>Connect to clean up</Text>
                  <Text style={small(C.blueSoft)}>This view is read-only</Text>
                </Tile>
              ) : burnable.length ? (
                <Tile bg={C.blue} haptic i={3} label={`Clean up all ${burnable.length}`} onPress={busy ? undefined : () => void cleanAll()}>
                  {busy === 'all' ? (
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                      <ActivityIndicator color="#fff" />
                      <Text style={{ fontFamily: F.bold, fontSize: 14, color: '#fff' }}>Approve in wallet</Text>
                    </View>
                  ) : (
                    <>
                      <Text style={{ fontFamily: F.display, fontSize: 25, lineHeight: 27, color: '#fff' }}>{burnable.length === 1 ? 'Clean it up' : `Clean up all ${burnable.length}`}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 'auto' }}>
                        <Text style={{ flex: 1, fontFamily: F.body, fontSize: 13, color: C.blueSoft }}>Get {sol(rentBack)} back</Text>
                        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                          <Arrow color={C.blue} dir="right" />
                        </View>
                      </View>
                    </>
                  )}
                </Tile>
              ) : (
                <Tile bg={C.mint} i={3} label="Nothing to clean">
                  <Text style={{ fontFamily: F.display, fontSize: 24, lineHeight: 27, color: C.mintInk }}>Nothing to clean</Text>
                  <Text style={small(C.mintInk)}>No dead tokens left</Text>
                </Tile>
              )}
            </View>
            <View
              collapsable={false}
              onLayout={onIntroTarget}
              pointerEvents="none"
              style={{ position: 'absolute', left: colW + 10 + 20 - BUDDY_HANDS.grip.left * s, top: -4 - BUDDY_HANDS.grip.y * s }}
            >
              <Buddy arms="grip" look={{ x: -5, y: 1 }} width={BUDDY_VB.w * s} />
            </View>
          </View>

          <Press onPress={() => open()} style={{ height: 60, borderRadius: 20, backgroundColor: C.ink, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 17, color: '#fff' }}>Open my letters</Text>
            <View style={{ minWidth: 34, height: 28, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{cards.length}</Text>
            </View>
          </Press>
        </>
      )}

      {owner && !readOnly ? <InboxUiWatch cluster={cluster} owner={owner} rpcUrl={rpcUrl} /> : null}
      {owner && !readOnly && cluster === 'devnet' ? (
        <Press
          disabled={busy !== null}
          onPress={() =>
            void run('drop', () => requestTestDrop(owner), { title: 'Test airdrop sent', sub: 'A scam-named token lands in your wallet. Wait for the buzz.' })
          }
          style={[outline, { flexDirection: 'row', gap: 8 }]}
        >
          {busy === 'drop' ? <ActivityIndicator color={C.ink} /> : null}
          <Text style={outlineText}>{busy === 'drop' ? 'Sending' : 'Devnet: send me a test airdrop'}</Text>
        </Press>
      ) : null}

      <Text
        onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
        style={{ marginTop: 'auto', paddingTop: 8, textAlign: 'center', fontFamily: F.body, fontSize: 11, color: C.faint }}
      >
        Prices, liquidity and token safety data by CoinGecko API.{query.data ? ` ${query.data.collectibles_skipped} NFTs left untouched.` : ''}
      </Text>
    </ScrollView>
  )
}

export const outline = { height: 56, borderRadius: 18, borderWidth: 2, borderColor: C.ink, backgroundColor: '#fff', alignItems: 'center' as const, justifyContent: 'center' as const, paddingHorizontal: 18 }
export const outlineText = { fontFamily: F.bold, fontSize: 16, color: C.ink }

