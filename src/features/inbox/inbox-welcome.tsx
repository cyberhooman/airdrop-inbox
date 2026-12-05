import { useEffect, useState } from 'react'
import { Linking, ScrollView, Text, TextInput, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { $lookAt, SAMPLE_WALLET, useOwner } from '@/features/inbox/data-access/use-inbox-state'
import { outline, outlineText } from '@/features/inbox/inbox-home'
import { Buddy } from '@/features/look/buddy'
import { Press, buzz } from '@/features/look/press'
import { Rise } from '@/features/look/rise'
import { Mark, Wordmark } from '@/features/look/wordmark'
import { onIntroTarget, useIntroPlaying } from '@/features/look/intro'
import { C, F } from '@/features/look/theme'
import { toast } from '@/features/look/toast'
import { formatError } from '@/features/wallet/util/format-error'

const isAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)

export function InboxWelcome() {
  const insets = useSafeAreaInsets()
  const { wallet } = useOwner()
  const { setCluster } = useAppCluster()
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  // on a cold start the intro lands on this buddy first, so everything else waits for it
  const intro = useIntroPlaying()
  const bob = useSharedValue(0)
  useEffect(() => {
    bob.set(withDelay(intro ? 1400 : 0, withRepeat(withTiming(-6, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true)))
  }, [bob, intro])
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }))

  async function connect() {
    try {
      await wallet.connect()
      buzz.ok()
    } catch (e) {
      const msg = formatError(e)
      toast('Wallet not connected', /cancel|declin|authorization request failed/i.test(msg) ? 'The wallet did not approve it. Nothing changed.' : msg, false)
    }
  }

  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16, paddingHorizontal: 20 }}
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: C.bg }}
    >
      <Rise delay={intro ? 700 : 0} from={10}>
        <Wordmark size={26} />
      </Rise>

      <Rise
        delay={intro ? 860 : 300}
        from={-16}
        style={{ marginTop: 14, backgroundColor: '#fff', borderRadius: 18, padding: 12, paddingHorizontal: 14, elevation: 6, shadowColor: '#28205A', shadowOpacity: 0.14, shadowRadius: 14 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Mark size={18} />
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: 12, color: C.faint }}>Airdrop Inbox</Text>
          <Text style={{ fontFamily: F.body, fontSize: 12, color: C.faint }}>now</Text>
        </View>
        <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink, marginTop: 6 }}>New: GIFT, it cannot be sold</Text>
        <Text style={{ fontFamily: F.body, fontSize: 13, color: C.sub, marginTop: 2 }}>The name is an ad. Do not open any link in it.</Text>
      </Rise>

      <Animated.View style={[{ alignItems: 'center', marginTop: 8 }, bobStyle]}>
        <Rise delay={intro ? 560 : 0} from={0}>
          <View collapsable={false} onLayout={onIntroTarget}>
            <Buddy arms="wave" legs letter width={250} />
          </View>
        </Rise>
      </Animated.View>

      <Rise delay={intro ? 1000 : 0}>
        <Text style={{ fontFamily: F.display, fontSize: 38, lineHeight: 40, color: C.ink, letterSpacing: -1, marginTop: 6 }}>Your wallet gets mail.</Text>
        <Text style={{ fontFamily: F.body, fontSize: 16, lineHeight: 24, color: C.sub, marginTop: 10 }}>
          Strangers send tokens to your Seeker. We check each one with CoinGecko data and buzz you with what to do.
        </Text>
      </Rise>

      <Rise delay={intro ? 1150 : 0} style={{ marginTop: 'auto', paddingTop: 20, gap: 8 }}>
        <Press haptic onPress={() => void connect()} style={{ height: 56, borderRadius: 18, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: F.bold, fontSize: 17, color: '#fff' }}>Connect wallet</Text>
        </Press>
        <Press
          onPress={() => {
            setCluster('solana:mainnet') // its airdrops live on mainnet
            $lookAt.set(SAMPLE_WALLET)
          }}
          style={outline}
        >
          <Text style={outlineText}>Try a sample wallet</Text>
        </Press>
        {typing ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              onChangeText={setDraft}
              placeholder="Any wallet address"
              placeholderTextColor={C.faint}
              style={{ flex: 1, height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, backgroundColor: '#fff', paddingHorizontal: 12, fontFamily: F.body, fontSize: 14, color: C.ink }}
              value={draft}
            />
            <Press disabled={!isAddress(draft.trim())} onPress={() => $lookAt.set(draft.trim())} style={[outline, { height: 48, borderRadius: 14 }]}>
              <Text style={outlineText}>Look</Text>
            </Press>
          </View>
        ) : (
          <Text onPress={() => setTyping(true)} style={{ textAlign: 'center', paddingVertical: 8, fontFamily: F.semi, fontSize: 14, color: C.sub, textDecorationLine: 'underline' }}>
            Look at any other wallet, read-only
          </Text>
        )}
      </Rise>
      <Rise delay={intro ? 1250 : 0} from={8}>
        <Text
          onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
          style={{ textAlign: 'center', fontFamily: F.body, fontSize: 11, color: C.faint, marginTop: 8 }}
        >
          Prices, liquidity and token safety data by CoinGecko API
        </Text>
      </Rise>
    </ScrollView>
  )
}
