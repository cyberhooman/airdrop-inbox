import { useEffect, useRef, useState } from 'react'
import { Text, type StyleProp, type TextStyle } from 'react-native'

// Rolls from the last value to the new one, so 54 dead tokens count down to 0 after a clean-up.
export function CountUp({ to, format, style, ms = 1100 }: { to: number; format: (n: number) => string; style?: StyleProp<TextStyle>; ms?: number }) {
  const from = useRef(0)
  const [v, setV] = useState(0)
  useEffect(() => {
    const start = from.current
    const t0 = Date.now()
    let raf = 0
    const step = () => {
      const p = Math.min(1, (Date.now() - t0) / ms)
      setV(start + (to - start) * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(step)
      else from.current = to
    }
    raf = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(raf)
      from.current = to
    }
  }, [to, ms])
  return (
    <Text accessibilityLabel={format(to)} style={style}>
      {format(v)}
    </Text>
  )
}
