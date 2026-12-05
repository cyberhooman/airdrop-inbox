import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Button } from 'heroui-native/button'
import { useState } from 'react'
import { Text, TextInput, View } from 'react-native'

import { InboxFeature } from '@/features/inbox/inbox-feature'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

// A busy public wallet with plenty of airdrops, so a judge with an empty test wallet can see the triage.
const SAMPLE_WALLET = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY'
const isAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const [draft, setDraft] = useState('')
  const [looking, setLooking] = useState<string | null>(null)

  if (account) {
    return (
      <ShellUiPage>
        <WalletFeatureConnected account={account} wallet={wallet} />
      </ShellUiPage>
    )
  }

  return (
    <ShellUiPage>
      <View className="gap-2 pt-4">
        <Text className="text-3xl font-bold text-foreground">Every token that lands, judged.</Text>
        <Text className="text-base text-foreground/70">
          Airdrops pile up in your wallet. Some are worth money, most are dead, a few are traps. Airdrop Inbox checks each one with CoinGecko data
          and tells you: sell it, burn it, or leave it.
        </Text>
      </View>
      <WalletUiConnectButton connect={connect} size="lg">
        Connect Wallet
      </WalletUiConnectButton>
      <View className="gap-2">
        <Text className="text-sm text-foreground/60">Or look at any wallet, read-only</Text>
        <View className="flex-row gap-2">
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            className="flex-1 rounded-xl border border-foreground/20 px-3 py-2 text-foreground"
            onChangeText={setDraft}
            placeholder="Wallet address"
            placeholderTextColor="#888"
            value={draft}
          />
          <Button isDisabled={!isAddress(draft.trim())} onPress={() => setLooking(draft.trim())} variant="outline">
            <Button.Label>Look</Button.Label>
          </Button>
        </View>
        <Button onPress={() => setLooking(SAMPLE_WALLET)} size="sm" variant="ghost">
          <Button.Label>Try a sample wallet</Button.Label>
        </Button>
      </View>
      {looking ? <InboxFeature owner={looking} /> : null}
    </ShellUiPage>
  )
}
