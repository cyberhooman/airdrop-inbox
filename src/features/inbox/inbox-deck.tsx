import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, PanResponder, Text, View, useWindowDimensions } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { pileOf, type InboxCard, type Pile } from '@/features/inbox/data-access/inbox-api'
import { cleanUp, sell } from '@/features/inbox/data-access/inbox-actions'
import { markHandled, useInbox, useRun } from '@/features/inbox/data-access/use-inbox-state'
import { outline, outlineText } from '@/features/inbox/inbox-home'
import { Letter, sol, titleOf, usd } from '@/features/inbox/inbox-letter'
import { BUDDY_HANDS, BUDDY_VB, Buddy } from '@/features/look/buddy'
import { Press, buzz } from '@/features/look/press'
import { Rise } from '@/features/look/rise'
import { C, F } from '@/features/look/theme'

const ORDER: Record<Pile, number> = { careful: 0, sell: 1, dead: 2 }
const SWIPE = 110
const BUDDY_W = 180
const BUDDY_S = BUDDY_W / BUDDY_VB.w
// the card top sits where the buddy's hands are, so the hands grip its edge
const CARD_TOP = BUDDY_HANDS.peek.y * BUDDY_S - 6

type Fly = { account: string; dir: -1 | 1 } | null

function StackCard({ card, depth, isNew, fly, onSwipe, onDrag }: { card: InboxCard; depth: number; isNew: boolean; fly: Fly; onSwipe(dir: -1 | 1): void; onDrag(active: boolean): void }) {
  // The swipe handler reads the latest props through a ref, which the compiler cannot track. Plain React here.
  'use no memo'
  const { width } = useWindowDimensions()
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const d = useSharedValue(depth)
  const latest = useRef({ onSwipe, onDrag, depth })
  useEffect(() => {
    latest.current = { onSwipe, onDrag, depth }
  })

  useEffect(() => {
    d.set(withSpring(depth, { damping: 15, stiffness: 170 }))
  }, [depth, d])
  useEffect(() => {
    if (fly?.account === card.account) {
      x.set(withTiming(fly.dir * width * 1.4, { duration: 300 }))
      y.set(withTiming(50, { duration: 300 }))
    }
  }, [fly, card.account, width, x, y])

  // eslint-disable-next-line react-hooks/refs -- the ref is only read inside the gesture callbacks, never while rendering
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => latest.current.depth === 0 && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => latest.current.onDrag(true),
      onPanResponderMove: (_, g) => {
        const was = Math.abs(x.get()) > SWIPE
        x.set(g.dx)
        y.set(g.dy * 0.15)
        if (was !== Math.abs(g.dx) > SWIPE) buzz.tick()
      },
      // the card always heads home; if the deck sends it away, that animation takes over
      onPanResponderRelease: (_, g) => {
        x.set(withSpring(0, { damping: 14, stiffness: 200 }))
        y.set(withSpring(0))
        if (Math.abs(g.dx) > SWIPE) latest.current.onSwipe(g.dx < 0 ? -1 : 1)
        latest.current.onDrag(false)
      },
      onPanResponderTerminate: () => {
        x.set(withSpring(0))
        y.set(withSpring(0))
        latest.current.onDrag(false)
      },
    }),
  )

  const style = useAnimatedStyle(() => ({
    opacity: d.value > 2.5 ? 0 : 1,
    transform: [
      { translateX: x.value + (d.value > 0 ? (depth % 2 ? 8 : -6) * Math.min(d.value, 1) : 0) },
      { translateY: y.value + 10 * d.value },
      { rotate: `${x.value / 22 + (d.value > 0 ? (depth % 2 ? 3.5 : -3) * Math.min(d.value, 1) : 0)}deg` },
      { scale: 1 - 0.04 * d.value },
    ],
  }))

  return (
    <Animated.View {...pan.panHandlers} style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, style]}>
      {depth === 0 ? (
        <Letter card={card} isNew={isNew} />
      ) : (
        <View style={{ flex: 1, borderRadius: 22, backgroundColor: depth === 1 ? C.grey : C.mint }} />
      )}
    </Animated.View>
  )
}

export function InboxDeck() {
  const insets = useSafeAreaInsets()
  const { pile, mint: landed, t } = useLocalSearchParams<{ pile?: Pile; mint?: string; t?: string }>()
  const { query, cards, readOnly, ctx } = useInbox()
  const { busy, run } = useRun()
  const [fly, setFly] = useState<Fly>(null)
  const [done, setDone] = useState(false)
  const [happy, setHappy] = useState(false)
  const hands = useSharedValue(1)
  const hop = useSharedValue(0)
  const shake = useSharedValue(0)

  useEffect(() => {
    if (landed) void query.refetch()
  }, [landed, t]) // eslint-disable-line react-hooks/exhaustive-deps

  const queue = cards
    .filter((c) => !pile || pileOf(c) === pile)
    .sort((a, b) => +(b.mint === landed) - +(a.mint === landed) || ORDER[pileOf(a)] - ORDER[pileOf(b)] || (b.sell_usd ?? 0) - (a.sell_usd ?? 0))
  const top = queue[0]
  // opened from a buzz: wait for data fetched after that buzz, or old data says All clear for a moment
  const waiting = query.isPending || (!!landed && !!t && query.dataUpdatedAt < Number(t) && query.errorUpdatedAt < Number(t))

  useEffect(() => {
    hands.set(withTiming(fly || !top ? 0 : 1, { duration: fly ? 120 : 260 }))
  }, [fly, top, hands])

  function leave(c: InboxCard, dir: -1 | 1) {
    setFly({ account: c.account, dir })
    setTimeout(() => {
      markHandled([c.account])
      setFly(null)
      setDone(false)
    }, 320)
  }

  function cheer() {
    setHappy(true)
    hop.set(withSequence(withTiming(-14, { duration: 150 }), withSpring(0, { damping: 6, stiffness: 260 })))
    setTimeout(() => setHappy(false), 1400)
  }

  async function act(c: InboxCard) {
    if (!ctx || busy) return
    const isSell = c.action === 'sell'
    const ok = await run(
      c.account,
      () => (isSell ? sell({ ...ctx, card: c }) : cleanUp({ ...ctx, cards: [c] })),
      isSell
        ? { title: `Sold. About ${usd(c.sell_usd ?? 0)} in USDC.`, sub: `${titleOf(c)} is gone from your wallet` }
        : { title: `${c.action === 'close' ? 'Closed' : 'Burned'}. ${sol(c.rent_sol)} is back.`, sub: `${titleOf(c)} is gone from your wallet` },
    )
    if (ok) {
      setDone(true)
      cheer()
      leave(c, -1)
    } else {
      shake.set(withSequence(withTiming(-10, { duration: 50 }), withTiming(10, { duration: 60 }), withTiming(-6, { duration: 60 }), withTiming(0, { duration: 60 })))
    }
  }

  function swipe(dir: -1 | 1) {
    if (!top) return
    if (dir === 1 || readOnly) {
      buzz.tick()
      leave(top, dir)
    } else {
      void act(top)
    }
  }

  const handsStyle = useAnimatedStyle(() => ({ opacity: hands.value }))
  const hopStyle = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }] }))
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }))
  const mood = happy ? 'big' : top && pileOf(top) === 'sell' ? 'happy' : 'worried'
  const buddyPos = { position: 'absolute' as const, left: '50%' as const, marginLeft: -BUDDY_W / 2, top: 0 }
  const verb = top?.action === 'sell' ? 'sell' : top?.action === 'close' ? 'close' : 'burn'

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 16, paddingHorizontal: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 44 }}>
        <Press accessibilityLabel="Back to inbox" onPress={() => router.back()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
          <Svg fill="none" height={20} stroke={C.ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.6} viewBox="0 0 24 24" width={20}>
            <Path d="M15 5l-7 7 7 7" />
          </Svg>
        </Press>
        <Text style={{ flex: 1, fontFamily: F.bold, fontSize: 16, color: C.ink }}>
          {top && top.mint === landed ? 'New letter' : pile === 'sell' ? 'To sell' : pile === 'careful' ? 'Careful' : pile === 'dead' ? 'Dead' : 'Your letters'}
        </Text>
        <View style={{ height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: '#fff', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.ink }}>{queue.length} left</Text>
        </View>
      </View>

      {top && top.mint === landed ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.orange }} />
          <Text style={{ fontFamily: F.body, fontSize: 14, color: C.sub }}>Landed just now. You got a buzz about it.</Text>
        </View>
      ) : null}

      <View style={{ flex: 1, marginTop: 10 }}>
        <Animated.View style={[buddyPos, hopStyle]}>
          <Buddy arms={top ? 'peek' : waiting ? 'none' : 'cheer'} layer={top ? 'body' : 'all'} legs={!top && !waiting} look={top ? { x: 2, y: 3 } : undefined} mood={top ? mood : waiting ? 'happy' : 'big'} width={BUDDY_W} />
        </Animated.View>

        {waiting ? (
          <ActivityIndicator color={C.blue} style={{ marginTop: CARD_TOP + 60 }} />
        ) : top ? (
          <Animated.View style={[{ flex: 1, marginTop: CARD_TOP }, shakeStyle]}>
            {queue
              .slice(0, 3)
              .map((c, i) => (
                <StackCard
                  card={c}
                  depth={fly && fly.account !== c.account ? Math.max(0, i - 1) : i}
                  fly={fly}
                  isNew={c.mint === landed}
                  key={c.account}
                  onDrag={(on) => {
                    hands.set(withTiming(on ? 0 : 1, { duration: 160 }))
                  }}
                  onSwipe={swipe}
                />
              ))
              .reverse()}
          </Animated.View>
        ) : (
          <Rise delay={150} style={{ marginTop: BUDDY_VB.h * BUDDY_S + 10, alignItems: 'center', gap: 6 }}>
            <Text style={{ fontFamily: F.display, fontSize: 34, color: C.ink, letterSpacing: -0.6 }}>All clear</Text>
            <Text style={{ fontFamily: F.body, fontSize: 15, color: C.sub, textAlign: 'center' }}>We will buzz you when the next one lands.</Text>
          </Rise>
        )}

        {top ? (
          <Animated.View pointerEvents="none" style={[buddyPos, handsStyle, { zIndex: 20 }]}>
            <Buddy arms="peek" layer="hands" width={BUDDY_W} />
          </Animated.View>
        ) : null}
      </View>

      {top ? (
        <>
          <Text style={{ marginTop: 14, textAlign: 'center', fontFamily: F.body, fontSize: 13, color: C.faint }}>
            {readOnly ? 'Swipe either way for the next letter' : `Swipe left to ${verb} it, right to keep it`}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            {readOnly ? (
              <Press onPress={() => swipe(1)} style={[outline, { flex: 1, height: 64, borderRadius: 20 }]}>
                <Text style={outlineText}>Next letter</Text>
              </Press>
            ) : (
              <>
                <Press
                  disabled={!!busy || top.frozen}
                  dim={!busy}
                  haptic
                  onPress={() => void act(top)}
                  style={{ flex: 1.4, height: 64, borderRadius: 20, backgroundColor: done ? C.green : C.blue, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}
                >
                  {busy ? (
                    <>
                      <ActivityIndicator color="#fff" />
                      <Text style={{ fontFamily: F.bold, fontSize: 15, color: '#fff' }}>Approve in wallet</Text>
                    </>
                  ) : done ? (
                    <Text style={{ flex: 1, textAlign: 'center', fontFamily: F.bold, fontSize: 17, color: '#fff' }}>Done</Text>
                  ) : (
                    <>
                      <Svg fill="none" height={20} stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.6} viewBox="0 0 24 24" width={20}>
                        <Path d="M19 12H5M11 6l-6 6 6 6" />
                      </Svg>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontFamily: F.bold, fontSize: 17, color: '#fff' }}>
                          {verb === 'sell' ? `Sell for ${usd(top.sell_usd ?? 0)}` : verb === 'close' ? 'Close it' : 'Burn it'}
                        </Text>
                        <Text style={{ fontFamily: F.body, fontSize: 12, color: C.blueSoft }}>
                          {verb === 'sell' ? 'paid in USDC' : `get ${sol(top.rent_sol)} back`}
                        </Text>
                      </View>
                    </>
                  )}
                </Press>
                <Press disabled={!!busy} onPress={() => swipe(1)} style={[outline, { flex: 1, height: 64, borderRadius: 20, flexDirection: 'row', gap: 8 }]}>
                  <Text style={outlineText}>Keep</Text>
                  <Svg fill="none" height={20} stroke={C.ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.6} viewBox="0 0 24 24" width={20}>
                    <Path d="M5 12h14M13 6l6 6-6 6" />
                  </Svg>
                </Press>
              </>
            )}
          </View>
          <Text style={{ marginTop: 8, textAlign: 'center', fontFamily: F.body, fontSize: 12, color: C.sub }}>
            {readOnly ? 'Read-only. Connect your own wallet to act.' : 'Your wallet asks you first. Nothing moves until you approve.'}
          </Text>
        </>
      ) : (
        <Press onPress={() => router.back()} style={[outline, { height: 64, borderRadius: 20 }]}>
          <Text style={outlineText}>Back to inbox</Text>
        </Press>
      )}
      <Text style={{ marginTop: 8, textAlign: 'center', fontFamily: F.body, fontSize: 11, color: C.faint }}>Prices, liquidity and token safety data by CoinGecko API</Text>
    </View>
  )
}
