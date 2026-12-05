import { requireOptionalNativeModule } from 'expo'

export interface WalletWatchModule {
  start(owner: string, api: string, rpc: string, cluster: string): boolean
  stop(): boolean
  isRunning(): boolean
  lags(): string
}

// Android only. Null where the native module is missing (web, Expo Go).
export default requireOptionalNativeModule<WalletWatchModule>('WalletWatch')
