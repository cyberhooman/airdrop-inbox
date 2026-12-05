import { useEffect, useState } from 'react'
import { PermissionsAndroid, Platform, Pressable, Text, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

import WalletWatch from '../../../modules/wallet-watch'
import { API_URL, type InboxCluster } from '@/features/inbox/data-access/inbox-api'
import { buzz } from '@/features/look/press'
import { C, F } from '@/features/look/theme'

async function canNotify() {
  if (Platform.OS !== 'android' || Platform.Version < 33) return true
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
  return r === PermissionsAndroid.RESULTS.GRANTED
}

export function InboxUiWatch({ owner, cluster, rpcUrl }: { owner: string; cluster: InboxCluster; rpcUrl: string }) {
  const [on, setOn] = useState(() => WalletWatch?.isRunning() ?? false)
  const knob = useSharedValue(on ? 1 : 0)
  useEffect(() => {
    knob.set(withSpring(on ? 1 : 0, { damping: 14, stiffness: 260 }))
  }, [on, knob])
  const track = useAnimatedStyle(() => ({ backgroundColor: knob.value > 0.5 ? C.blue : '#C9CEDA' }))
  const dot = useAnimatedStyle(() => ({ transform: [{ translateX: 18 * knob.value }] }))
  // switch on, but another wallet or network is on screen now: point the watcher at this one
  useEffect(() => {
    if (on) WalletWatch?.start(owner, API_URL, rpcUrl, cluster)
  }, [on, owner, cluster, rpcUrl])
  if (!WalletWatch) return null

  async function toggle() {
    const next = !on
    if (next && !(await canNotify())) return
    if (next) WalletWatch!.start(owner, API_URL, rpcUrl, cluster)
    else WalletWatch!.stop()
    buzz.tick()
    setOn(next)
  }

  return (
    <Pressable
      accessibilityLabel="Buzz me when a token lands"
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      onPress={() => void toggle()}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 20, padding: 14 }}
    >
      <Svg fill="none" height={22} stroke={C.ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} viewBox="0 0 24 24" width={22}>
        <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" />
      </Svg>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>Buzz me when a token lands</Text>
        <Text style={{ fontFamily: F.body, fontSize: 12, color: C.faint }}>Checks every 20 seconds, even with the app closed</Text>
      </View>
      <Animated.View style={[{ width: 46, height: 28, borderRadius: 14, padding: 3 }, track]}>
        <Animated.View style={[{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff' }, dot]} />
      </Animated.View>
    </Pressable>
  )
}
