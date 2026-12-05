import { useEffect, type ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated'

// Fades a block in while it slides into place. A plain shared value, because layout entering animations sometimes stuck at opacity 0 on launch.
export function Rise({ children, delay = 0, from = 14, style }: { children: ReactNode; delay?: number; from?: number; style?: StyleProp<ViewStyle> }) {
  const k = useSharedValue(0)
  useEffect(() => {
    k.set(withDelay(delay, withSpring(1, { damping: 15, stiffness: 160 })))
  }, [k, delay])
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, k.value * 1.4), transform: [{ translateY: from * (1 - k.value) }] }))
  return <Animated.View style={[style, a]}>{children}</Animated.View>
}
