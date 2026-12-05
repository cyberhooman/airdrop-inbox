import '../global.css'

import { BagelFatOne_400Regular } from '@expo-google-fonts/bagel-fat-one'
import { BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque'
import { Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold } from '@expo-google-fonts/figtree'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router/stack'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { C } from '@/features/look/theme'

SplashScreen.preventAutoHideAsync().catch(() => {})

export default function Layout() {
  const [loaded, error] = useFonts({ BagelFatOne_400Regular, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, Figtree_400Regular, Figtree_600SemiBold, Figtree_700Bold })
  const ready = loaded || !!error
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(C.bg).catch(() => {})
    if (ready) SplashScreen.hideAsync().catch(() => {})
  }, [ready])
  if (!ready) return null

  // One job, so one stack and no tab bar: welcome or home, then the letters.
  return (
    <AppProviders>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }} />
      <StatusBar style="dark" />
    </AppProviders>
  )
}
