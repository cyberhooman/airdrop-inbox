import { useStore } from '@nanostores/react'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { atom } from 'nanostores'
import { useEffect, useRef, useState } from 'react'
import { Dimensions, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Ellipse, Path } from 'react-native-svg'

import { C } from '@/features/look/theme'

// Cold start: the whole screen is the envelope's face (the same frame Android's splash shows, see make_icons.py),
// then the blue shrinks onto the buddy of the first screen and hands over to it.
type Rect = { x: number; y: number; w: number; h: number }
export const $intro = atom<'play' | 'done'>('play')
const $target = atom<Rect | null>(null)
const U0 = 4 / 3 // dp per buddy unit on the splash face
const DELAY = 650 // hold the face a beat after Android's splash hands over, then move
const MORPH = 820

// The first screen's buddy reports where its body sits, so the blue lands exactly on it: onLayout={onIntroTarget}.
type Measurable = { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void }
export function onIntroTarget(e: LayoutChangeEvent) {
  ;(e.currentTarget as unknown as Measurable).measureInWindow?.((x, y, w, h) => {
    if (w > 0) $target.set({ x: x + (w * 60) / 240, y: y + (h * 20) / 230, w: (w * 120) / 240, h: (h * 112) / 230 })
  })
}

// Read once when a screen mounts: is the intro still running on top of it?
export const useIntroPlaying = () => useState(() => $intro.get() === 'play')[0]

const hide = () => void SplashScreen.hideAsync().catch(() => {})

export function IntroOverlay({ skip }: { skip?: boolean }) {
  const reduce = useReducedMotion()
  const phase = useStore($intro)
  const win = Dimensions.get('window')
  const p = useSharedValue(0)
  const W = useSharedValue(win.width)
  const H = useSharedValue(win.height)
  const tx = useSharedValue(win.width / 2 - 62)
  const ty = useSharedValue(win.height * 0.28)
  const tw = useSharedValue(124)
  const th = useSharedValue(116)
  const started = useRef(false)

  useEffect(() => {
    if (skip || reduce) {
      // opened from a buzz, or animations are off: straight to the screen
      $intro.set('done')
      hide()
      return
    }
    // the screen's buddy can move while we run (a home screen swaps its buddy when the data lands): glide after it
    const aim = (t: Rect, glide: boolean) => {
      const g = (v: number) => (glide ? withTiming(v, { duration: 260 }) : v)
      tx.set(g(t.x))
      ty.set(g(t.y))
      tw.set(g(t.w))
      th.set(g(t.h))
    }
    let poll: ReturnType<typeof setInterval> | undefined
    const start = () => {
      if (started.current) return
      started.current = true
      const t = $target.get()
      if (t) aim(t, false)
      p.set(withDelay(DELAY, withTiming(1, { duration: MORPH, easing: Easing.linear })))
      // done when the morph really ends (the UI thread can start it late), at most 4 s
      const t0 = Date.now()
      poll = setInterval(() => {
        if (p.get() >= 0.999 || Date.now() - t0 > 4000) {
          clearInterval(poll)
          $intro.set('done')
        }
      }, 40)
    }
    const off = $target.listen((t) => {
      if (!t) return
      if (started.current) aim(t, true)
      else start()
    })
    const fallback = setTimeout(start, 700) // no buddy reported in time: shrink to the usual spot
    if ($target.get()) start()
    return () => {
      off()
      clearTimeout(fallback)
      if (poll) clearInterval(poll)
    }
  }, [skip, reduce, p, tx, ty, tw, th])

  const body = useAnimatedStyle(() => {
    const t = p.value
    const k = t * t * t * (t * (t * 6 - 15) + 10)
    const s = Math.min(1, t * 1.33) // the height lands first, so the blue reads as an envelope sooner
    const kh = s * s * s * (s * (s * 6 - 15) + 10)
    return {
      left: tx.value * k,
      top: ty.value * kh,
      width: W.value + (tw.value - W.value) * k,
      height: H.value + (th.value - H.value) * kh,
      borderRadius: ((tw.value * 26) / 120) * k,
    }
  })
  const face = useAnimatedStyle(() => {
    const t = p.value
    const k = t * t * t * (t * (t * 6 - 15) + 10)
    const s = Math.min(1, t * 1.33)
    const kh = s * s * s * (s * (s * 6 - 15) + 10)
    const w = W.value + (tw.value - W.value) * k
    const h = H.value + (th.value - H.value) * kh
    const cx = tx.value * k + w / 2
    const cy = ty.value * kh + h / 2
    const u = U0 + (tw.value / 120 - U0) * kh
    return { left: cx - 120 * U0, top: cy - 76 * U0, transform: [{ scale: u / U0 }] }
  })

  if (skip || reduce || phase === 'done') return null
  return (
    <View
      onLayout={(e) => {
        W.set(e.nativeEvent.layout.width)
        H.set(e.nativeEvent.layout.height)
        hide() // the first frame matches the splash, so the hand-over is invisible
      }}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]}
    >
      <StatusBar style="light" />
      <Animated.View style={[{ position: 'absolute', backgroundColor: C.blue }, body]} />
      <Animated.View style={[{ position: 'absolute', width: 240 * U0, height: 152 * U0 }, face]}>
        <Svg height={152 * U0} viewBox="0 0 240 152" width={240 * U0}>
          <Path d="M70 32 120 70 170 32" fill="none" stroke={C.blueFlap} strokeLinecap="round" strokeLinejoin="round" strokeWidth={7} />
          <Ellipse cx={100} cy={78} fill="#fff" rx={13} ry={14} stroke={C.ink} strokeWidth={2.4} />
          <Ellipse cx={140} cy={75} fill="#fff" rx={13} ry={14} stroke={C.ink} strokeWidth={2.4} />
          <Circle cx={102} cy={80} fill={C.ink} r={6} />
          <Circle cx={142} cy={77} fill={C.ink} r={6} />
          <Path d="M110 104q10 8 20 0" fill="none" stroke={C.ink} strokeLinecap="round" strokeWidth={3.2} />
        </Svg>
      </Animated.View>
    </View>
  )
}
