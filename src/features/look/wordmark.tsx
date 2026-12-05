import type { StyleProp, ViewStyle } from 'react-native'
import { Text, View } from 'react-native'
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg'

import { C, F } from '@/features/look/theme'

// The buddy's face as a small mark: blue envelope, flap, two eyes, a smile.
export function Mark({ size }: { size: number }) {
  return (
    <Svg height={size * 0.9} viewBox="0 0 100 90" width={size}>
      <Rect fill={C.blue} height={90} rx={24} width={100} />
      <Path d="M14 12 50 42 86 12" fill="none" stroke={C.blueFlap} strokeLinecap="round" strokeLinejoin="round" strokeWidth={7} />
      <Ellipse cx={36} cy={50} fill="#fff" rx={12} ry={13} stroke={C.ink} strokeWidth={3.5} />
      <Ellipse cx={64} cy={50} fill="#fff" rx={12} ry={13} stroke={C.ink} strokeWidth={3.5} />
      <Circle cx={38} cy={53} fill={C.ink} r={5.5} />
      <Circle cx={66} cy={53} fill={C.ink} r={5.5} />
      <Path d="M43 67q7 6 14 0" fill="none" stroke={C.ink} strokeLinecap="round" strokeWidth={3.5} />
    </Svg>
  )
}

export function Wordmark({ size = 24, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View accessibilityLabel="Airdrop Inbox" accessible style={[{ flexDirection: 'row', alignItems: 'center', gap: size * 0.3 }, style]}>
      <Mark size={size * 1.25} />
      <Text adjustsFontSizeToFit minimumFontScale={0.75} numberOfLines={1} style={{ fontFamily: F.brand, fontSize: size, lineHeight: size * 1.25, color: C.ink, flexShrink: 1 }}>
        airdrop <Text style={{ color: C.blue }}>inbox</Text>
      </Text>
    </View>
  )
}
