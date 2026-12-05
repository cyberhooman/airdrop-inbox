import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'
import { View } from 'react-native'

import { InboxFeature } from '@/features/inbox/inbox-feature'
import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'

export function WalletFeatureConnected({
  account,
  wallet,
}: {
  account: Account
  wallet: ReturnType<typeof useMobileWallet>
}) {
  return (
    <View className="gap-4">
      <WalletFeatureAccount account={account} disconnect={wallet.disconnect} />
      <InboxFeature getSigner={wallet.getTransactionSigner} owner={account.address} />
    </View>
  )
}
