import { useState } from 'react'
import { Image, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { pileOf, type InboxCard } from '@/features/inbox/data-access/inbox-api'
import { Stamp } from '@/features/look/stamp'
import { C, F } from '@/features/look/theme'

export const usd = (x: number) => (x >= 100 ? `$${Math.round(x).toLocaleString()}` : `$${x.toFixed(2)}`)
export const sol = (x: number) => `${x.toFixed(4)} SOL`
export const amount = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1)}M` : x >= 1e3 ? `${(x / 1e3).toFixed(1)}K` : `${+x.toFixed(4)}`)
export const titleOf = (c: InboxCard) => c.symbol ?? c.name ?? `${c.mint.slice(0, 4)}…${c.mint.slice(-4)}`
// assets.geckoterminal.com answers 403 to Android's default image client
const LOGO_HEADERS = { 'User-Agent': 'Mozilla/5.0 (Linux; Android) AirdropInbox' }

const AIRMAIL = Array.from({ length: 14 }, (_, i) => i * 36)
  .map((x) => `M${x} 10l10-10h12l-10 10z`)
  .join('')

export function Logo({ card: c, size = 44 }: { card: InboxCard; size?: number }) {
  const [failed, setFailed] = useState(false)
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.grey, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {c.image && !failed ? (
        <Image onError={() => setFailed(true)} source={{ uri: c.image, headers: LOGO_HEADERS }} style={{ width: size, height: size }} />
      ) : (
        <Text style={{ fontFamily: F.bold, fontSize: size * 0.34, color: C.greyInk }}>{titleOf(c).replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?'}</Text>
      )}
    </View>
  )
}

// The numbers behind the verdict, straight from CoinGecko and GeckoTerminal.
function facts(c: InboxCard): [string, string][] {
  const rows: [string, string][] = [['Market on CoinGecko', c.listed ? 'Listed' : 'None']]
  if (c.listed) {
    rows.push(['Liquidity', usd(c.liquidity_usd)], ['24h volume', usd(c.volume_24h_usd)])
    if (c.impact_pct != null) rows.push(['Price drop if you sell', `${c.impact_pct.toFixed(1)}%`])
  }
  if (c.gt_score != null) rows.push(['GeckoTerminal score', `${Math.round(c.gt_score)} of 100`])
  if (c.top10_pct != null) rows.push(['Top 10 wallets hold', `${Math.round(c.top10_pct)}%`])
  rows.push(c.action === 'sell' ? ['You get about', usd(c.sell_usd ?? 0)] : ['Burning gives back', sol(c.rent_sol)])
  return rows.slice(0, 6)
}

// One token as a letter: who sent it, what it says, and the verdict stamped on top.
export function Letter({ card: c, isNew }: { card: InboxCard; isNew: boolean }) {
  const pile = pileOf(c)
  const title = titleOf(c)
  return (
    <View style={{ flex: 1, backgroundColor: C.card, borderWidth: 2, borderColor: C.ink, borderRadius: 22, overflow: 'hidden' }}>
      {isNew ? (
        <Svg height={10} width={504}>
          <Path d={AIRMAIL} fill={C.orange} />
          <Path d={AIRMAIL} fill={C.blue} transform="translate(18 0)" />
        </Svg>
      ) : null}
      <View style={{ flex: 1, padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 96 }}>
          <Logo card={c} />
          <View style={{ flexShrink: 1 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.display, fontSize: 26, color: C.ink, lineHeight: 30 }}>
              {title}
            </Text>
            <Text numberOfLines={1} style={{ fontFamily: F.body, fontSize: 14, color: C.faint }}>
              {amount(c.uiAmount)} {c.symbol ?? ''}
            </Text>
          </View>
        </View>
        {pile === 'careful' && c.name && c.name !== title ? (
          <View style={{ gap: 4 }}>
            <Text style={{ fontFamily: F.body, fontSize: 13, color: C.faint }}>Its name</Text>
            <Text numberOfLines={3} style={{ alignSelf: 'flex-start', maxWidth: '62%', backgroundColor: C.bg, borderRadius: 12, padding: 10, fontFamily: F.body, fontSize: 15, lineHeight: 21, color: C.ink }}>
              {c.name}
            </Text>
          </View>
        ) : null}
        <Text numberOfLines={4} style={{ fontFamily: F.bold, fontSize: 17, lineHeight: 24, color: C.ink, paddingRight: pile === 'careful' ? 0 : 60 }}>
          {c.why}
        </Text>
        {c.flags.slice(0, 2).map((f) => (
          <View key={f} style={{ flexDirection: 'row', gap: 8, backgroundColor: C.warnBg, borderRadius: 12, padding: 10 }}>
            <Svg height={18} style={{ marginTop: 1 }} viewBox="0 0 24 24" width={18}>
              <Path d="M12 3 2 20h20L12 3zM12 10v4M12 17.5v.01" fill="none" stroke={C.peachInk} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} />
            </Svg>
            <Text numberOfLines={3} style={{ flex: 1, fontFamily: F.semi, fontSize: 14, lineHeight: 19, color: C.peachInk }}>
              {f}
            </Text>
          </View>
        ))}
        {c.frozen ? <Text style={{ fontFamily: F.semi, fontSize: 14, color: C.peachInk }}>Its creator froze this account. It cannot be moved or closed.</Text> : null}
        <View style={{ marginTop: 'auto' }}>
          <Text style={{ fontFamily: F.semi, fontSize: 12, color: C.faint, marginBottom: 2 }}>What CoinGecko says</Text>
          {facts(c).map(([k, v]) => (
            <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderTopWidth: 1, borderTopColor: '#E4E2EE' }}>
              <Text style={{ fontFamily: F.body, fontSize: 14, color: C.sub }}>{k}</Text>
              <Text style={{ fontFamily: F.bold, fontSize: 14, color: C.ink }}>{v}</Text>
            </View>
          ))}
        </View>
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', right: 8, top: isNew ? 30 : 20 }}>
        <Stamp line2={pile === 'sell' ? usd(c.sell_usd ?? 0) : undefined} pile={pile} size={124} thump={isNew} tilt={12} />
      </View>
    </View>
  )
}
