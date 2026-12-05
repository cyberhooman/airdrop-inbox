package expo.modules.walletwatch

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

// After a reboot or an app update, start the buzz again if the user had it on.
class WalletWatchBoot : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    if (!ctx.getSharedPreferences(WalletWatchService.PREFS, Context.MODE_PRIVATE).getBoolean("on", false)) return
    val i = Intent(ctx, WalletWatchService::class.java) // no extras: the service reads owner and cluster from its prefs
    if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i)
  }
}
