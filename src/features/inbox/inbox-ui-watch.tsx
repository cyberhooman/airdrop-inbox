import { Card } from 'heroui-native/card'
import { Switch } from 'heroui-native/switch'
import { useState } from 'react'
import { PermissionsAndroid, Platform, Text, View } from 'react-native'

import WalletWatch from '../../../modules/wallet-watch'
import { API_URL, type InboxCluster } from '@/features/inbox/data-access/inbox-api'

async function canNotify() {
  if (Platform.OS !== 'android' || Platform.Version < 33) return true
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
  return r === PermissionsAndroid.RESULTS.GRANTED
}

export function InboxUiWatch({ owner, cluster, rpcUrl }: { owner: string; cluster: InboxCluster; rpcUrl: string }) {
  const [on, setOn] = useState(() => WalletWatch?.isRunning() ?? false)
  if (!WalletWatch) return null

  async function toggle(next: boolean) {
    if (next && !(await canNotify())) return
    if (next) WalletWatch!.start(owner, API_URL, rpcUrl, cluster)
    else WalletWatch!.stop()
    setOn(next)
  }

  return (
    <Card className="p-4">
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <Text className="text-base font-semibold text-foreground">Buzz me when a token lands</Text>
          <Text className="text-xs text-foreground/60">Checks your wallet every 20 seconds, even with the app closed.</Text>
        </View>
        <Switch isSelected={on} onSelectedChange={(v) => void toggle(v)} />
      </View>
    </Card>
  )
}
