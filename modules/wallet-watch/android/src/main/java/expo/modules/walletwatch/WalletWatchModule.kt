package expo.modules.walletwatch

import android.content.Context
import android.content.Intent
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class WalletWatchModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  override fun definition() = ModuleDefinition {
    Name("WalletWatch")

    Function("start") { owner: String, api: String, rpc: String, cluster: String ->
      val i = Intent(ctx, WalletWatchService::class.java)
        .putExtra("owner", owner).putExtra("api", api).putExtra("rpc", rpc).putExtra("cluster", cluster)
      if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i)
      true
    }

    Function("stop") {
      ctx.getSharedPreferences(WalletWatchService.PREFS, Context.MODE_PRIVATE).edit().putBoolean("on", false).apply()
      ctx.stopService(Intent(ctx, WalletWatchService::class.java))
      WalletWatchService.running = false
      true
    }

    Function("isRunning") { WalletWatchService.running }

    // Seconds from the token's block time to our notification, one entry per token we alerted on.
    Function("lags") {
      val p = ctx.getSharedPreferences(WalletWatchService.PREFS, Context.MODE_PRIVATE)
      val o = JSONObject()
      p.all.filterKeys { it.startsWith("lag_") }.forEach { (k, v) -> o.put(k.removePrefix("lag_"), v) }
      o.toString()
    }
  }
}
