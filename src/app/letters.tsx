import { Redirect } from 'expo-router'

import { useOwner } from '@/features/inbox/data-access/use-inbox-state'
import { InboxDeck } from '@/features/inbox/inbox-deck'
import { ToastHost } from '@/features/look/toast'

export default function Letters() {
  const { owner } = useOwner()
  if (!owner) return <Redirect href="/" />
  return (
    <>
      <InboxDeck />
      <ToastHost />
    </>
  )
}
