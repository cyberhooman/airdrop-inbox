import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'

import { useOwner } from '@/features/inbox/data-access/use-inbox-state'
import { InboxHome } from '@/features/inbox/inbox-home'
import { InboxWelcome } from '@/features/inbox/inbox-welcome'
import { IntroOverlay } from '@/features/look/intro'
import { ToastHost } from '@/features/look/toast'

export default function Index() {
  const { owner } = useOwner()
  // a buzz opens airdrop-inbox://?mint=<mint>&t=<ms>, and t changes on every tap, even for the same token
  const { mint, t } = useLocalSearchParams<{ mint?: string; t?: string }>()
  useEffect(() => {
    if (owner && mint) router.push({ pathname: '/letters', params: { mint, t } })
  }, [owner, mint, t])
  // the toast lives inside each screen: Android draws the screen stack over anything placed beside it
  return (
    <>
      {owner ? <InboxHome /> : <InboxWelcome />}
      <ToastHost />
      {/* a cold start opened from a buzz goes straight to the letter */}
      <IntroOverlay skip={!!mint} />
    </>
  )
}
