import { useEffect } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg'

import { C } from '@/features/look/theme'

const AEllipse = Animated.createAnimatedComponent(Ellipse)
const ACircle = Animated.createAnimatedComponent(Circle)
const APath = Animated.createAnimatedComponent(Path)

export type BuddyArms = 'wave' | 'grip' | 'peek' | 'cheer' | 'none'
export type BuddyMood = 'happy' | 'worried' | 'big'

// Everything is drawn on a 240 x 230 grid. Shoulders sit at (62, 90) and (178, 88).
export const BUDDY_VB = { w: 240, h: 230 }
// Where the hands of each pose end, so a screen can line a tile or a card up under them.
export const BUDDY_HANDS = { grip: { y: 165, left: 48, right: 194 }, peek: { y: 120, left: 32, right: 208 } }

const MOUTH: Record<BuddyMood, string> = {
  happy: 'M110 104q10 8 20 0',
  worried: 'M110 108q10-7 20 0',
  big: 'M105 100q15 14 30 0',
}

const fingers = (x: number, y: number, dir: 'up' | 'down') => {
  const s = dir === 'down' ? 1 : -1
  return `M${x} ${y}l-7 ${11 * s}M${x} ${y}l0 ${13 * s}M${x} ${y}l7 ${11 * s}`
}

const ARMS: Record<Exclude<BuddyArms, 'wave' | 'none'>, string> = {
  grip: `M62 92C48 100 46 140 48 165M178 90C194 98 196 140 194 165${fingers(48, 165, 'down')}${fingers(194, 165, 'down')}`,
  peek: `M62 96C46 98 34 108 32 120M178 94C194 96 206 106 208 120${fingers(32, 120, 'down')}${fingers(208, 120, 'down')}`,
  cheer: `M62 92C40 84 30 62 32 38M178 90C200 82 210 60 208 36${fingers(32, 38, 'up')}${fingers(208, 36, 'up')}`,
}

type Props = {
  width: number
  arms?: BuddyArms
  mood?: BuddyMood
  legs?: boolean
  // the welcome pose holds a letter in its left hand
  letter?: boolean
  // 'body' and 'hands' let a card slide between the two, so the buddy peeks over it
  layer?: 'all' | 'body' | 'hands'
  look?: { x: number; y: number }
  style?: StyleProp<ViewStyle>
}

export function Buddy({ width, arms = 'none', mood = 'happy', legs = false, letter = false, layer = 'all', look, style }: Props) {
  const height = (width * BUDDY_VB.h) / BUDDY_VB.w
  const lid = useSharedValue(15)
  const lx = useSharedValue(0)
  const ly = useSharedValue(0)
  const wave = useSharedValue(-62)

  useEffect(() => {
    lid.set(withRepeat(withSequence(withDelay(3400, withTiming(1.5, { duration: 70 })), withTiming(15, { duration: 110 })), -1))
  }, [lid])
  useEffect(() => {
    lx.set(withTiming(look?.x ?? 0, { duration: 380 }))
    ly.set(withTiming(look?.y ?? 0, { duration: 380 }))
  }, [look?.x, look?.y, lx, ly])
  useEffect(() => {
    if (arms === 'wave') wave.set(withRepeat(withTiming(-32, { duration: 520, easing: Easing.inOut(Easing.quad) }), -1, true))
  }, [arms, wave])

  const eyeProps = useAnimatedProps(() => ({ ry: lid.value }))
  const eyeProps2 = useAnimatedProps(() => ({ ry: lid.value }))
  const pupilL = useAnimatedProps(() => ({ cx: 102 + lx.value, cy: 84 + ly.value }))
  const pupilR = useAnimatedProps(() => ({ cx: 142 + lx.value, cy: 81 + ly.value }))
  const waveProps = useAnimatedProps(() => {
    const a = (wave.value * Math.PI) / 180
    const hx = 178 + 64 * Math.cos(a)
    const hy = 88 + 64 * Math.sin(a)
    let d = `M178 88Q208 88 ${hx.toFixed(1)} ${hy.toFixed(1)}`
    for (const o of [-32, 0, 32]) {
      const b = a + (o * Math.PI) / 180
      d += `M${hx.toFixed(1)} ${hy.toFixed(1)}l${(12 * Math.cos(b)).toFixed(1)} ${(12 * Math.sin(b)).toFixed(1)}`
    }
    return { d }
  })

  const stroke = { stroke: C.ink, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const showBody = layer !== 'hands'
  const showArms = layer !== 'body'

  return (
    <Svg height={height} pointerEvents="none" style={style} viewBox={`0 0 ${BUDDY_VB.w} ${BUDDY_VB.h}`} width={width}>
      {showBody && legs ? <Path d="M104 132v58M102 190h-16M136 132v58M138 190h16" strokeWidth={4.5} {...stroke} /> : null}
      {showBody ? (
        <G>
          <Rect fill={C.blue} height={112} rx={26} width={120} x={60} y={20} />
          <Path d="M70 32 120 70 170 32" fill="none" stroke={C.blueFlap} strokeLinecap="round" strokeLinejoin="round" strokeWidth={7} />
          <AEllipse animatedProps={eyeProps} cx={100} cy={78} fill="#fff" rx={13} stroke={C.ink} strokeWidth={2.4} />
          <AEllipse animatedProps={eyeProps2} cx={140} cy={75} fill="#fff" rx={13} stroke={C.ink} strokeWidth={2.4} />
          <ACircle animatedProps={pupilL} fill={C.ink} r={6} />
          <ACircle animatedProps={pupilR} fill={C.ink} r={6} />
          <Path d={MOUTH[mood]} strokeWidth={3.2} {...stroke} />
        </G>
      ) : null}
      {showArms && arms === 'wave' ? (
        <G>
          <APath animatedProps={waveProps} strokeWidth={4.5} {...stroke} />
          <Path d="M62 90C42 92 34 112 36 134" strokeWidth={4.5} {...stroke} />
        </G>
      ) : null}
      {showArms && arms !== 'wave' && arms !== 'none' ? <Path d={ARMS[arms]} strokeWidth={4.2} {...stroke} /> : null}
      {showArms && letter ? (
        <G transform="rotate(-10 36 152)">
          <Rect fill="#fff" height={38} rx={5} stroke={C.ink} strokeWidth={2.2} width={56} x={8} y={134} />
          <Path d="M10 136l26 18 26-18" fill="none" stroke={C.ink} strokeWidth={1.8} />
          <Circle cx={52} cy={162} fill="none" r={6} stroke={C.green} strokeWidth={2.2} />
          <Path d={fingers(36, 130, 'down')} strokeWidth={3.4} {...stroke} />
        </G>
      ) : null}
    </Svg>
  )
}
