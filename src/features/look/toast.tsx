import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { C, F } from '@/features/look/theme'

type Toast = { id: number; title: string; sub?: string; ok: boolean }
const $toast = atom<Toast | null>(null)
let seq = 0

export function toast(title: string, sub?: string, ok = true) {
  $toast.set({ id: ++seq, title, sub, ok })
}

const APath = Animated.createAnimatedComponent(Path)

// A note drops in from the top, its tick draws itself, then it slides away.
export function ToastHost() {
  // each screen has its own host, so a host only plays notes sent after it mounted
  const [born] = useState(() => seq)
  const last = useStore($toast)
  const t = last && last.id > born ? last : null
  const top = useSafeAreaInsets().top
  const y = useSharedValue(-220)
  const pop = useSharedValue(0)
  const draw = useSharedValue(20)

  useEffect(() => {
    if (!t) return
    // one animation per set, and a timer for the way out: withSequence never moved the note on Android
    y.set(withSpring(0, { damping: 15, stiffness: 190 }))
    const out = setTimeout(() => y.set(withTiming(-220, { duration: 260 })), 3200)
    pop.set(0)
    pop.set(withDelay(140, withSpring(1, { damping: 8, stiffness: 240 })))
    draw.set(20)
    draw.set(withDelay(260, withTiming(0, { duration: 260 })))
    return () => clearTimeout(out)
  }, [t, y, pop, draw])

  const box = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }))
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 0.5 + 0.5 * pop.value }], opacity: pop.value > 0.02 ? 1 : 0 }))
  const tick = useAnimatedProps(() => ({ strokeDashoffset: draw.value }))
  // always mounted and parked above the screen: a view that mounts with its first note never animated in
  const n = t ?? { id: 0, title: '', ok: true }

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      // elevation: Android draws the native screen stack above plain siblings otherwise
      style={[{ position: 'absolute', left: 16, right: 16, top: top + 8, zIndex: 100, elevation: 100 }, box]}
    >
      <View
        style={{
          backgroundColor: '#fff',
          borderRadius: 20,
          padding: 12,
          paddingHorizontal: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          elevation: 10,
          shadowColor: '#28205A',
          shadowOpacity: 0.18,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 10 },
        }}
      >
        <Animated.View
          style={[{ width: 34, height: 34, borderRadius: 17, backgroundColor: n.ok ? C.green : C.orange, alignItems: 'center', justifyContent: 'center' }, ring]}
        >
          <Svg height={20} viewBox="0 0 24 24" width={20}>
            <APath
              animatedProps={tick}
              d={n.ok ? 'M6 12.5l4 4L18 8' : 'M7 7l10 10M17 7 7 17'}
              fill="none"
              stroke="#fff"
              strokeDasharray={n.ok ? 20 : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={3}
            />
          </Svg>
        </Animated.View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{n.title}</Text>
          {n.sub ? <Text style={{ fontFamily: F.body, fontSize: 12, color: C.faint }}>{n.sub}</Text> : null}
        </View>
      </View>
    </Animated.View>
  )
}
