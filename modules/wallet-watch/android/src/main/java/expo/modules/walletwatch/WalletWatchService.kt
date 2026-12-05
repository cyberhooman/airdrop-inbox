package expo.modules.walletwatch

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.IBinder
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

// Foreground service: polls the wallet's token accounts, and when a new token shows up,
// asks our backend (CoinGecko data) what it is and posts a notification with the verdict.
class WalletWatchService : Service() {
  companion object {
    const val PREFS = "wallet-watch"
    private const val CH_WATCH = "wallet-watch"
    private const val CH_DROP = "new-tokens"
    private const val INTERVAL_MS = 20_000L // ponytail: polling; a websocket subscription would cut the lag further
    private const val MAINNET = "https://api.mainnet-beta.solana.com"
    private val PROGRAMS = listOf("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb")
    @Volatile var running = false
  }

  private var worker: Thread? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    intent?.getStringExtra("owner")?.let { owner ->
      val cluster = intent.getStringExtra("cluster") ?: "mainnet"
      val e = prefs.edit()
        .putString("api", intent.getStringExtra("api"))
        .putString("rpc", intent.getStringExtra("rpc")?.takeIf { it.isNotEmpty() } ?: MAINNET)
      // another wallet or cluster: take a new baseline
      if (prefs.getString("owner", null) != owner || prefs.getString("cluster", null) != cluster) e.remove("known")
      e.putString("owner", owner).putString("cluster", cluster).putBoolean("on", true).apply()
    }
    val owner = prefs.getString("owner", null)
    if (owner == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    createChannels()
    val n = Notification.Builder(this, CH_WATCH)
      .setSmallIcon(R.drawable.wallet_watch_icon)
      .setContentTitle("Watching your wallet")
      .setContentText("You get a buzz when a new token lands in ${owner.take(4)}…${owner.takeLast(4)}")
      .setOngoing(true)
      .setGroup("watching")
      .setContentIntent(openApp(null))
      .build()
    if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) else startForeground(1, n)
    if (worker?.isAlive != true) {
      running = true
      worker = thread(name = "wallet-watch") { loop() }
    }
    return START_STICKY
  }

  override fun onDestroy() {
    running = false
    worker?.interrupt()
    super.onDestroy()
  }

  private fun loop() {
    while (running) {
      try {
        tick()
      } catch (_: Exception) {
        // network blips: try again next round
      }
      try {
        Thread.sleep(INTERVAL_MS)
      } catch (_: InterruptedException) {
        return
      }
    }
  }

  private fun tick() {
    val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val owner = prefs.getString("owner", null) ?: return
    val api = prefs.getString("api", null) ?: return
    val rpc = prefs.getString("rpc", null) ?: MAINNET
    val cluster = prefs.getString("cluster", null) ?: "mainnet"
    val now = mints(owner, rpc)
    val known = prefs.getStringSet("known", null)
    if (known == null) { // first round is the baseline: no alerts for what was already there
      prefs.edit().putStringSet("known", now).apply()
      return
    }
    // Remember only what is there now, so a token that was burned and lands again buzzes again.
    if (now != known) prefs.edit().putStringSet("known", HashSet(now)).apply()
    (now - known).forEach { notifyNew(owner, api, cluster, it) }
  }

  // Mints with a balance, both token programs. Decimals 0 (NFTs, the Genesis Token) are skipped.
  private fun mints(owner: String, rpc: String): Set<String> {
    val out = HashSet<String>()
    for (program in PROGRAMS) {
      val body = JSONObject()
        .put("jsonrpc", "2.0").put("id", 1).put("method", "getTokenAccountsByOwner")
        .put("params", JSONArray().put(owner).put(JSONObject().put("programId", program)).put(JSONObject().put("encoding", "jsonParsed")))
      val value = JSONObject(http(rpc, body.toString())).getJSONObject("result").getJSONArray("value")
      for (i in 0 until value.length()) {
        val info = value.getJSONObject(i).getJSONObject("account").getJSONObject("data").getJSONObject("parsed").getJSONObject("info")
        val amt = info.getJSONObject("tokenAmount")
        if (amt.getInt("decimals") > 0 && amt.getString("amount") != "0") out.add(info.getString("mint"))
      }
    }
    return out
  }

  // the server's warnings, cut to what fits under a notification title
  private fun shortFlag(f: String) = when {
    f.startsWith("The name is an ad") -> "Its name is an ad."
    f.startsWith("The creator can freeze") -> "The creator can freeze it."
    f.startsWith("The creator can still print") -> "The creator can print more."
    f.startsWith("Marked as a honeypot") -> "Buyers cannot sell it."
    f.startsWith("10 wallets hold") -> "10 wallets hold most of it."
    else -> f.substringBefore(".") + "."
  }

  private fun usd(v: Double) = when {
    v >= 1000 -> "$" + String.format(java.util.Locale.US, "%.1fK", v / 1000)
    v >= 10 -> "$" + Math.round(v)
    else -> "$" + String.format(java.util.Locale.US, "%.2f", v)
  }

  private fun notifyNew(owner: String, api: String, cluster: String, mint: String) {
    val seenAt = System.currentTimeMillis() / 1000
    var title = "A new token landed in your wallet"
    var text = "Tap to see if it is worth anything."
    var detail = text
    try {
      val card = JSONObject(http("$api/api/inbox?owner=$owner&mint=$mint&cluster=$cluster", null)).getJSONArray("cards").getJSONObject(0)
      val sym = card.optString("symbol").takeIf { it.isNotEmpty() && it != "null" } ?: (mint.take(4) + "…")
      // a buzz is read in one glance: a short verdict on top, one short reason under it, the details when expanded
      val s = if (sym.length > 10) sym.take(9) + "…" else sym
      val flags = card.getJSONArray("flags")
      val sell = card.getString("action") == "sell"
      title = when {
        flags.length() > 0 -> "⚠ $s: be careful"
        sell -> "$s: worth about " + usd(card.optDouble("sell_usd", 0.0))
        else -> "$s: worthless"
      }
      text = when {
        flags.length() > 0 -> shortFlag(flags.getString(0)) + if (sell) " Read before you sell." else " Burn it."
        sell -> "Tap to sell it for USDC."
        else -> "Burn it, get 0.002 SOL back."
      }
      detail = text + "\n" + card.getString("why") + (0 until flags.length()).joinToString("") { "\n⚠ " + flags.getString(it) }
      val landed = card.optLong("landed_at", 0)
      if (landed > 0) getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong("lag_$mint", seenAt - landed).apply()
    } catch (_: Exception) {
      // keep the plain alert if the backend is slow
    }
    val n = Notification.Builder(this, CH_DROP)
      .setSmallIcon(R.drawable.wallet_watch_icon)
      .setContentTitle(title)
      .setContentText(text)
      .setStyle(Notification.BigTextStyle().bigText(detail))
      .setSubText("Data by CoinGecko")
      .setAutoCancel(true)
      .setGroup("buzz-$mint") // own group, so Android never bundles it under a summary that only opens the app
      .setContentIntent(openApp(mint))
      .build()
    (getSystemService(NOTIFICATION_SERVICE) as NotificationManager).notify(mint.hashCode(), n)
  }

  private fun openApp(mint: String?): PendingIntent {
    val i = packageManager.getLaunchIntentForPackage(packageName) ?: Intent()
    i.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
    if (mint != null) { // React Native only reads the link of a VIEW intent
      i.action = Intent.ACTION_VIEW
      i.data = Uri.parse("airdrop-inbox://?mint=$mint&t=${System.currentTimeMillis()}")
    }
    return PendingIntent.getActivity(this, mint?.hashCode() ?: 0, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun createChannels() {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
    nm.createNotificationChannel(NotificationChannel(CH_WATCH, "Wallet watch", NotificationManager.IMPORTANCE_LOW))
    nm.createNotificationChannel(NotificationChannel(CH_DROP, "New tokens", NotificationManager.IMPORTANCE_HIGH))
  }

  private fun http(url: String, body: String?): String {
    val c = URL(url).openConnection() as HttpURLConnection
    c.connectTimeout = 10_000
    c.readTimeout = 60_000
    if (body != null) {
      c.requestMethod = "POST"
      c.doOutput = true
      c.setRequestProperty("content-type", "application/json")
      c.outputStream.use { it.write(body.toByteArray()) }
    }
    return c.inputStream.bufferedReader().use { it.readText() }.also { c.disconnect() }
  }
}
