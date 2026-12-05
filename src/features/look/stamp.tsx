import { useEffect, useId } from 'react'
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated'
import Svg, { Circle, Defs, Path, Text as SvgText, TextPath } from 'react-native-svg'

import { buzz } from '@/features/look/press'
import { C, F } from '@/features/look/theme'
import type { Pile } from '@/features/inbox/data-access/inbox-api'

const INK: Record<Pile, string> = { sell: C.stampGreen, careful: C.stampOrange, dead: C.stampGrey }
const WAVES = 'M2 30q6-5 12 0t12 0t12 0t12 0M2 40q6-5 12 0t12 0t12 0t12 0M2 50q6-5 12 0t12 0t12 0t12 0'

// A postmark with the verdict in the middle and "CoinGecko checked" round the rim.
// thump: it slams down a moment after the letter shows, with a light tap you can feel.
export function Stamp({ pile, line2, size = 104, tilt = -8, thump = false }: { pile: Pile; line2?: string; size?: number; tilt?: number; thump?: boolean }) {
  const id = `arc${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const ink = INK[pile]
  const label = pile === 'sell' ? 'SELL' : pile === 'careful' ? 'CAREFUL' : 'DEAD'
  const k = useSharedValue(thump ? 0 : 1)
  useEffect(() => {
    if (!thump) return
    k.set(withDelay(650, withSpring(1, { damping: 9, stiffness: 240 })))
    const t = setTimeout(buzz.tap, 760)
    return () => clearTimeout(t)
  }, [thump, k])
  const a = useAnimatedStyle(() => ({
    opacity: k.value > 0.05 ? 1 : 0,
    transform: [{ scale: 2.6 - 1.6 * k.value }, { rotate: `${tilt + 22 * (1 - k.value)}deg` }],
  }))
  return (
    <Animated.View pointerEvents="none" style={[{ width: size, height: (size * 78) / 120 }, a]}>
      <Svg height="100%" viewBox="0 0 120 78" width="100%">
        <Defs>
          <Path d="M55 39a26 26 0 1 1 52 0" id={id} />
        </Defs>
        <Path d={WAVES} fill="none" stroke={ink} strokeWidth={1.6} />
        <Circle cx={81} cy={39} fill="none" r={35} stroke={ink} strokeWidth={2.5} />
        <Circle cx={81} cy={39} fill="none" r={31} stroke={ink} strokeWidth={1} />
        <SvgText fill={ink} fontFamily={F.displayBold} fontSize={6} letterSpacing={0.5} textAnchor="middle">
          <TextPath href={`#${id}`} startOffset="50%">
            COINGECKO CHECKED
          </TextPath>
        </SvgText>
        <SvgText fill={ink} fontFamily={F.display} fontSize={label.length > 5 ? 11 : 15} textAnchor="middle" x={81} y={line2 ? 44 : 50}>
          {label}
        </SvgText>
        {line2 ? (
          <SvgText fill={ink} fontFamily={F.display} fontSize={13} textAnchor="middle" x={81} y={58}>
            {line2}
          </SvgText>
        ) : null}
      </Svg>
    </Animated.View>
  )
}
