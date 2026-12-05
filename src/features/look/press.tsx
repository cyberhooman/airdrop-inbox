import * as Haptics from 'expo-haptics'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'

// One buzz per thing that matters: a tap that touches money, a result, a switch. Nothing while scrolling.
export const buzz = {
  tap: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  tick: () => void Haptics.selectionAsync().catch(() => {}),
  ok: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  fail: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

type PressProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; haptic?: boolean; dim?: boolean }

// Every button sinks a little under the finger and springs back.
export function Press({ style, haptic, dim = true, disabled, onPressIn, onPressOut, ...rest }: PressProps) {
  const s = useSharedValue(1)
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }))
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={(e) => {
        s.set(withTiming(0.96, { duration: 90 }))
        if (haptic) buzz.tap()
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        s.set(withSpring(1, { damping: 12, stiffness: 320 }))
        onPressOut?.(e)
      }}
      style={[style, a, disabled && dim ? { opacity: 0.45 } : null]}
      {...rest}
    />
  )
}
