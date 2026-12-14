package com.emo.deskpanel

import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.AlarmManager
import android.app.AlertDialog
import android.app.KeyguardManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.AlarmClock
import android.text.format.DateFormat
import android.util.Log
import android.view.Gravity
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Surface
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.emo.BuildConfig
import com.emo.MainActivity
import com.emo.R
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.TimeUnit

/**
 * Hosts the PhoneBox desk panel WebView, native AgentLink (USB adb reverse + TLS-pinned Wi-Fi),
 * AgentStream (SSE), and Bridge (@JavascriptInterface) inside EMO's ReactActivity.
 *
 * Also broadcasts live AgentStream events to [streamListener] so EMO's companion eyes and voice
 * layer react in real time even while the WebView panel is hidden.
 */
class DeskPanelHost private constructor(private val activity: Activity) : SensorEventListener {

    private val appContext: Context = activity.applicationContext
    private lateinit var web: WebView
    private var failureView: TextView? = null
    private var attachedContainer: FrameLayout? = null

    private val hasWeb get() = ::web.isInitialized
    private val panelLanguageTag = Regex("auto|[a-z]{2}(-[A-Za-z]{2,4})?")
    private val gitHubRepo = Regex("[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})/[A-Za-z0-9._-]{1,100}")
    private val panelPreferences by lazy { activity.getSharedPreferences("panel-ui", Context.MODE_PRIVATE) }

    @Volatile var panelVisible: Boolean = false
    @Volatile private var panelPageReady: Boolean = false
    private val panelVisibilityHandler = Handler(Looper.getMainLooper())
    private val pauseHiddenWebViewRunnable = Runnable {
        if (!destroyed && hasWeb && !panelVisible && panelPageReady) {
            web.visibility = View.INVISIBLE
            web.evaluateJavascript("window.onAppPause && window.onAppPause(true)", null)
            web.onPause()
        }
    }
    @Volatile var streamListener: ((event: String, data: String) -> Unit)? = null
    @Volatile var edgeSlideBackListener: (() -> Unit)? = null
    @Volatile var openWifiTabListener: (() -> Unit)? = null

    fun hostActivity(): Activity = activity

    private fun pairingContext(): Context {
        val tag = panelPreferences.getString("language", null) ?: return activity
        return activity.createConfigurationContext(Configuration(activity.resources.configuration).apply {
            setLocale(Locale.forLanguageTag(tag))
        })
    }

    @Volatile private var destroyed = false
    private val dictation by lazy {
        Dictation(activity) { script ->
            if (!destroyed && hasWeb) web.evaluateJavascript(script, null)
        }
    }
    private val haVoiceTtsLazy = lazy {
        HaVoiceTts(activity) { active ->
            activity.runOnUiThread {
                if (!destroyed && hasWeb) {
                    web.evaluateJavascript("window.onHaVoiceSpeechChanged && window.onHaVoiceSpeechChanged($active)", null)
                }
            }
        }
    }
    private val haVoiceTts by haVoiceTtsLazy

    lateinit var link: AgentLink
        private set
    private lateinit var stream: AgentStream

    private val haVoiceRequestGate = Any()
    private val haVoiceRequests = mutableMapOf<Int, Future<*>>()
    private val haVoiceExecutor = Executors.newCachedThreadPool { r ->
        Thread(r, "ha-voice-request").apply { isDaemon = true }
    }

    private fun cancelHaVoiceRequest(requestId: Int) {
        if (requestId <= 0) return
        synchronized(haVoiceRequestGate) {
            haVoiceRequests.remove(requestId)?.cancel(true)
        }
    }

    private fun cancelHaVoiceRequests() {
        synchronized(haVoiceRequestGate) {
            haVoiceRequests.values.forEach { it.cancel(true) }
            haVoiceRequests.clear()
        }
    }

    @Volatile private var resumed = false
    @Volatile private var graphicsState = SafeGraphics.State()
    @Volatile private var safeGraphics = false
    @Volatile private var volumeKeysFlipPages = true

    private val sensors by lazy { activity.getSystemService(Context.SENSOR_SERVICE) as SensorManager? }
    private val light = LightRelay()
    private val sensorHandler = Handler(Looper.getMainLooper())
    private val lightFlush = Runnable { flushLight() }
    private val torch by lazy { Torch(appContext) }
    private var near: Boolean? = null

    private val assetLoader by lazy {
        WebViewAssetLoader.Builder()
            .setHttpAllowed(true)
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(activity))
            .addPathHandler("/phoneicons/", PhoneApps.IconHandler(PhoneApps.iconDir(activity)))
            .build()
    }

    private fun livePhoneApps(): PhoneApps? {
        if (destroyed) return null
        val apps = phoneApps
        if (destroyed) {
            apps.close()
            return null
        }
        return apps
    }

    private val phoneAppsLazy = lazy {
        PhoneApps(activity) {
            activity.runOnUiThread {
                if (!destroyed && hasWeb) web.evaluateJavascript("window.dispatchEvent(new Event('phoneapps'))", null)
            }
        }
    }
    private val phoneApps by phoneAppsLazy

    private val appUpdateLazy = lazy {
        AppUpdate.onState = { state ->
            activity.runOnUiThread {
                if (!destroyed && hasWeb) web.evaluateJavascript("window.onAppUpdate && window.onAppUpdate(${JSONObject.quote(state)})", null)
            }
        }
        AppUpdate(activity, link)
    }

    // --------------------------------------------------------------------------- power standby

    @Volatile private var standbyMode = "off"
    @Volatile private var standbyGraceMs = 30_000L
    @Volatile private var standbyAgentDataAt = 0L
    @Volatile private var standbyUsbLink = false
    @Volatile private var standbyPlugged = true
    @Volatile private var standbyHostAlive = true
    @Volatile private var standbyFromAgent = false
    @Volatile private var standbyHostLocked = false
    @Volatile private var standbyLostSince = 0L
    @Volatile private var standbyDestroyed = false
    @Volatile private var standbyAgentWakeAt = 0L
    private val standbyAgentWakeWindowMs = 15_000L
    private val standbyHealthPollMs = 2_000L
    private val standbyPollMs = 15_000L
    private val standbySilenceMs = 12_000L
    private val standbyHandler = Handler(Looper.getMainLooper())
    private val standbyProbes = Executors.newSingleThreadExecutor()
    private val fdChecks = Executors.newSingleThreadScheduledExecutor()
    private var standbyPowerReceiver: BroadcastReceiver? = null
    private var standbyUsbReceiver: BroadcastReceiver? = null
    private var standbyScreenReceiver: BroadcastReceiver? = null

    private fun standbyApplyKeepAwake() {
        val w = activity.window
        if (standbyMode == "off" || standbyHostAlive) w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else w.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        w.decorView.requestLayout()
    }

    private fun applyStandbySetting(mode: String, graceSec: Int) {
        if (standbyDestroyed) return
        val m = when (mode.trim().lowercase()) {
            "power" -> "power"
            "data" -> "data"
            else -> "off"
        }
        val g = graceSec.coerceIn(3, 600)
        if (m == standbyMode && g * 1000L == standbyGraceMs) return
        standbyMode = m
        standbyGraceMs = g * 1000L
        standbyFromAgent = true
        Log.i(TAG, "power standby: mode=$standbyMode grace=${g}s")
        standbyHandler.post {
            standbyHostAlive = true
            standbyLostSince = 0L
            standbyApplyKeepAwake()
            if (standbyMode == "off") {
                standbyHandler.removeCallbacks(standbyTick)
                standbyUnregisterReceivers()
            } else {
                standbyStartMonitoring()
            }
        }
    }

    private fun applyHostLocked(locked: Boolean) {
        if (standbyDestroyed || locked == standbyHostLocked) return
        standbyHostLocked = locked
        Log.i(TAG, "power standby: the computer is ${if (locked) "locked" else "unlocked"}")
        if (standbyMode == "off") return
        standbyHandler.post {
            standbyHandler.removeCallbacks(standbyTick)
            standbyHandler.post(standbyTick)
        }
    }

    private fun standbyPluggedFrom(sticky: Intent?): Boolean {
        val st = sticky?.getIntExtra(BatteryManager.EXTRA_STATUS, BatteryManager.BATTERY_STATUS_UNKNOWN)
            ?: BatteryManager.BATTERY_STATUS_UNKNOWN
        return (sticky?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0 ||
            st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL
    }

    private fun standbyReadUsbLink(): Boolean = try {
        val u = activity.registerReceiver(null, IntentFilter("android.hardware.usb.action.USB_STATE"))
        u != null && (u.getBooleanExtra("configured", false) || u.getBooleanExtra("connected", false))
    } catch (_: Exception) {
        false
    }

    private fun standbyRegisterReceivers() {
        if (standbyPowerReceiver != null || standbyUsbReceiver != null || standbyScreenReceiver != null) return
        val battery = object : BroadcastReceiver() {
            override fun onReceive(context: Context?, intent: Intent?) {
                val now = standbyPluggedFrom(intent)
                if (now == standbyPlugged) return
                standbyPlugged = now
                standbyHandler.removeCallbacks(standbyTick)
                standbyHandler.post(standbyTick)
            }
        }
        val usb = object : BroadcastReceiver() {
            override fun onReceive(context: Context?, intent: Intent?) {
                val up = intent?.getBooleanExtra("configured", false) == true ||
                    intent?.getBooleanExtra("connected", false) == true
                if (up == standbyUsbLink) return
                standbyUsbLink = up
                standbyHandler.removeCallbacks(standbyTick)
                standbyHandler.post(standbyTick)
            }
        }
        val screen = object : BroadcastReceiver() {
            override fun onReceive(context: Context?, intent: Intent?) {
                if (intent?.action == Intent.ACTION_SCREEN_OFF) {
                    standbyAgentWakeAt = 0L
                    return
                }
                if (standbyMode == "off") return
                standbyDismissKeyguard()
                standbyHandler.removeCallbacks(standbyTick)
                standbyHandler.post(standbyTick)
            }
        }
        standbyScreenReceiver = screen
        standbyPowerReceiver = battery
        standbyUsbReceiver = usb
        val screenFilter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(Intent.ACTION_SCREEN_OFF)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            activity.registerReceiver(battery, IntentFilter(Intent.ACTION_BATTERY_CHANGED), Context.RECEIVER_NOT_EXPORTED)
            activity.registerReceiver(usb, IntentFilter("android.hardware.usb.action.USB_STATE"), Context.RECEIVER_NOT_EXPORTED)
            activity.registerReceiver(screen, screenFilter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            activity.registerReceiver(battery, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            activity.registerReceiver(usb, IntentFilter("android.hardware.usb.action.USB_STATE"))
            activity.registerReceiver(screen, screenFilter)
        }
        standbyPlugged = standbyPluggedFrom(activity.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED)))
        standbyUsbLink = standbyReadUsbLink()
    }

    private fun standbyUnregisterReceivers() {
        standbyPowerReceiver?.let { runCatching { activity.unregisterReceiver(it) } }
        standbyUsbReceiver?.let { runCatching { activity.unregisterReceiver(it) } }
        standbyScreenReceiver?.let { runCatching { activity.unregisterReceiver(it) } }
        standbyPowerReceiver = null
        standbyUsbReceiver = null
        standbyScreenReceiver = null
    }

    private fun standbyStartMonitoring() {
        if (standbyDestroyed || standbyMode == "off") return
        standbyRegisterReceivers()
        standbyHandler.removeCallbacks(standbyTick)
        standbyHandler.post(standbyTick)
    }

    private fun standbyReconcile() {
        val absent = standbyHostLocked || when (standbyMode) {
            "power" -> !standbyPlugged
            "data" -> SystemClock.elapsedRealtime() - standbyAgentDataAt >= standbySilenceMs
            else -> false
        }
        if (!absent) {
            standbyLostSince = 0L
            if (!standbyHostAlive) {
                standbyHostAlive = true
                standbyApplyKeepAwake()
                standbyWakePanel()
            }
            return
        }
        if (standbyLostSince == 0L) {
            standbyLostSince = SystemClock.elapsedRealtime()
            return
        }
        if (standbyHostAlive && SystemClock.elapsedRealtime() - standbyLostSince >= standbyGraceMs) {
            standbyHostAlive = false
            standbyApplyKeepAwake()
        }
    }

    private val standbyTick = object : Runnable {
        override fun run() {
            if (standbyDestroyed || standbyMode == "off") return
            standbyUsbLink = standbyReadUsbLink()
            standbyReconcile()
            if (!standbyHostAlive) standbyProbe()
            standbyHandler.postDelayed(this, if (standbyHostAlive) standbyHealthPollMs else standbyPollMs)
        }
    }

    private fun markHostAnswer() {
        if (standbyDestroyed) return
        standbyAgentDataAt = SystemClock.elapsedRealtime()
        if (StandbyPolicy.tickOnHostAnswer(standbyMode, standbyHostAlive, standbyHostLocked)) {
            standbyHandler.removeCallbacks(standbyTick)
            standbyHandler.post(standbyTick)
        }
    }

    private fun standbyExecute(task: Runnable) {
        if (standbyDestroyed) return
        try {
            standbyProbes.execute(task)
        } catch (_: RejectedExecutionException) {
        }
    }

    private fun standbyProbe() {
        standbyExecute {
            try {
                val reply = link.request("GET", "/api/state")
                reply.body.use { }
                if (reply.code < 400) markHostAnswer()
            } catch (_: Exception) {
            }
        }
    }

    private fun standbyNoteAgentWake(i: Intent?) {
        if (i?.getBooleanExtra("agentWake", false) != true) return
        standbyAgentWakeAt = SystemClock.elapsedRealtime()
        standbyDismissKeyguard()
    }

    private fun standbyMayDismissKeyguard(): Boolean {
        val at = standbyAgentWakeAt
        return standbyMode != "off" && standbyHostAlive && at != 0L &&
            SystemClock.elapsedRealtime() - at < standbyAgentWakeWindowMs
    }

    private fun standbyDismissKeyguard() {
        if (!standbyMayDismissKeyguard()) return
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        try {
            (activity.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager)?.requestDismissKeyguard(activity, null)
        } catch (e: Exception) {
            Log.w(TAG, "keyguard dismiss failed: $e")
        }
    }

    private fun standbyWakePanel() {
        activity.startActivity(
            Intent(activity, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        )
        standbyDismissKeyguard()
    }

    // --------------------------------------------------------------------------- lifecycle

    @SuppressLint("SetJavaScriptEnabled")
    fun onCreate(savedInstanceState: Bundle?) {
        activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        decideGraphics()
        link = AgentLink(activity)
        if (lastRunLogged.compareAndSet(false, true)) Thread({ logLastRun() }, "fd-last-run").apply { isDaemon = true }.start()
        fdChecks.scheduleWithFixedDelay({ checkFds() }, 1, 1, TimeUnit.MINUTES)
        val watchdog = MainThreadWatchdog(
            now = { SystemClock.uptimeMillis() },
            post = { standbyHandler.post(it) },
            report = { silent -> logStall(silent) }
        )
        fdChecks.scheduleWithFixedDelay(
            { try { watchdog.tick() } catch (_: Throwable) {} },
            MainThreadWatchdog.TICK_MS,
            MainThreadWatchdog.TICK_MS,
            TimeUnit.MILLISECONDS
        )
        stream = AgentStream(link, retryMaxMs = PANEL_STREAM_RETRY_MAX_MS) { event, data ->
            markHostAnswer()
            streamListener?.invoke(event, data)
            val js = "window.onAgentStream && window.onAgentStream(${JSONObject.quote(event)}, ${JSONObject.quote(data)})"
            activity.runOnUiThread { if (!destroyed && hasWeb) web.evaluateJavascript(js, null) }
        }

        val panel = createPanelWebView()
        if (panel == null) {
            showWebViewFailure()
        } else {
            web = panel
            if (panelPreferences.getBoolean(STORAGE_MOVED, false)) loadPanel() else moveStorage()
        }
        hideSystemUi()
        if (savedInstanceState == null) standbyNoteAgentWake(activity.intent)
        handlePairingLink(activity.intent)
    }

    fun attachToContainer(container: FrameLayout) {
        attachedContainer = container
        val view: View? = when {
            hasWeb -> web
            failureView != null -> failureView
            else -> null
        }
        view?.let {
            (it.parent as? ViewGroup)?.removeView(it)
            if (it === web) {
                it.visibility = if (panelVisible) View.VISIBLE else View.INVISIBLE
            }
            container.addView(
                it,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
        }
    }

    fun updatePanelVisibility(visible: Boolean) {
        panelVisible = visible
        panelVisibilityHandler.post {
            panelVisibilityHandler.removeCallbacks(pauseHiddenWebViewRunnable)
            if (destroyed || !hasWeb) return@post
            if (visible) {
                web.visibility = View.VISIBLE
                web.onResume()
                web.evaluateJavascript("window.onAppPause && window.onAppPause(false)", null)
            } else {
                panelVisibilityHandler.postDelayed(pauseHiddenWebViewRunnable, 420L)
            }
        }
    }

    fun detachFromContainer(container: FrameLayout) {
        if (attachedContainer === container) {
            attachedContainer = null
            panelVisible = false
        }
        val view: View? = when {
            hasWeb -> web
            failureView != null -> failureView
            else -> null
        }
        if (view != null && view.parent === container) {
            container.removeView(view)
        }
    }

    fun openConnectionSettingsDialog() = activity.runOnUiThread { showConnectionSettings() }
    fun triggerPastePairingLink() = activity.runOnUiThread { pastePairingLink() }
    fun openBridgeActivity() = activity.runOnUiThread {
        activity.startActivity(Intent(activity, BridgeActivity::class.java))
    }

    fun getConnectionSummaryJson(): String {
        val pcs = runCatching { JSONArray(link.pcsJson()) }.getOrElse { JSONArray() }
        return JSONObject()
            .put("route", link.route.name.lowercase())
            .put("pcs", pcs)
            .toString()
    }

    fun getWifiStateJson(): String {
        val pcs = runCatching { JSONArray(link.pairedSummaryJson()) }.getOrElse { JSONArray() }
        return JSONObject()
            .put("route", link.route.name.lowercase())
            .put("usbConnected", link.route == AgentLink.Route.USB)
            .put("activeId", link.activePc()?.id)
            .put("pcs", pcs)
            .toString()
    }

    fun scanWifiComputersJson(): String {
        val list = link.scanWifiComputers()
        return JSONArray().apply { list.forEach { put(it.json()) } }.toString()
    }

    fun selectWifiComputer(id: String, foundHost: String?): Boolean {
        if (!foundHost.isNullOrBlank()) {
            link.setFoundHost(id, foundHost)
        }
        if (!PhoneNotificationListener.changeComputer { link.select(id) }) return false
        ClipboardService.sync(appContext)
        activity.runOnUiThread {
            if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
            stream.stop()
            if (resumed) stream.start()
            if (hasWeb) web.reload()
        }
        return true
    }

    fun forgetWifiComputer(id: String): Boolean {
        PhoneNotificationListener.changeComputer { link.forget(id); true }
        ClipboardService.sync(appContext)
        activity.runOnUiThread {
            if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
            stream.stop()
            if (resumed) stream.start()
            if (hasWeb) web.reload()
        }
        return true
    }

    fun pairWithLink(rawUrl: String): String? {
        val err = link.claimRawPairingLink(rawUrl)
        if (err == null) {
            ClipboardService.sync(appContext)
            activity.runOnUiThread {
                if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
                stream.stop()
                if (resumed) stream.start()
                if (hasWeb) web.reload()
            }
        }
        return err
    }

    fun wakeWifiComputer(id: String): Boolean = link.wake(id)

    fun getDeviceBatteryJson(): String {
        val i = activity.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = i?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = i?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val pct = if (level >= 0 && scale > 0) (level * 100 / scale) else 0
        val plugged = (i?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0
        val voltageMv = i?.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0) ?: 0
        val bm = appContext.getSystemService(Context.BATTERY_SERVICE) as? BatteryManager
        val currentUa = bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW) ?: 0
        // Average/signed current differs slightly by OEM; magnitude * mV gives instantaneous power estimate in Watts
        val wattsRaw = kotlin.math.abs(currentUa.toDouble() / 1_000_000.0) * (voltageMv.toDouble() / 1000.0)
        val watts = if (wattsRaw in 0.05..150.0) Math.round(wattsRaw * 10.0) / 10.0 else null
        return JSONObject()
            .put("level", pct)
            .put("plugged", plugged)
            .put("watts", watts)
            .toString()
    }

    fun getPhoneMediaJson(): String {
        if (!BridgePrefs.phoneMediaEnabled(appContext)) return "null"
        return PhoneMediaMonitor.current()
    }

    fun getPhoneMediaArtUri(artId: Int): String {
        if (artId <= 0 || !BridgePrefs.phoneMediaEnabled(appContext)) return ""
        return PhoneMediaMonitor.art(artId)
    }

    fun controlPhoneMedia(action: String): Boolean {
        if (!BridgePrefs.phoneMediaEnabled(appContext)) return false
        return PhoneMediaMonitor.control(action, 0L)
    }

    fun navigatePanelBack(): Boolean {
        if (!hasWeb || !panelVisible) return false
        web.evaluateJavascript("window.onAndroidBack && window.onAndroidBack()", null)
        return true
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createPanelWebView(): WebView? {
        val panel = try {
            WebView(activity)
        } catch (e: Exception) {
            Log.e(TAG, "WebView failed to start", e)
            return null
        }
        panel.setBackgroundColor(0xFF000000.toInt())
        applyGraphicsLayer(panel)
        with(panel.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            textZoom = 100
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        }
        panel.isVerticalScrollBarEnabled = false
        panel.isHorizontalScrollBarEnabled = false
        panel.isHapticFeedbackEnabled = false
        panel.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                if (message.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    Log.e("EMOWeb", "${message.sourceId()}:${message.lineNumber()} ${message.message()}")
                }
                return true
            }
        }
        panel.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val url = request.url
                if (url.host == ASSET_HOST && url.path?.startsWith("/agent/") == true) {
                    return if (fromPanel(request)) proxy(request) else FORBIDDEN()
                }
                if (url.host == ASSET_HOST && url.path?.startsWith("/phoneicons/") == true &&
                    (request.method != "GET" || !fromPanel(request))
                ) return FORBIDDEN()
                val r = assetLoader.shouldInterceptRequest(url)
                if (r != null && url.path?.endsWith(".js") == true) r.mimeType = "text/javascript"
                if (r != null && !request.isForMainFrame && r.mimeType in DOCUMENT_TYPES) return FORBIDDEN()
                if (r == null && url.host == ASSET_HOST) return FORBIDDEN()
                return r
            }

            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) = giveKey(view, url)
            override fun onPageFinished(view: WebView, url: String?) {
                if (storageMove != 0) moveStorageStep(view, url) else {
                    panelPageReady = true
                    giveKey(view, url)
                    notifySystemTheme(view)
                    if (!panelVisible) {
                        panelVisibilityHandler.removeCallbacks(pauseHiddenWebViewRunnable)
                        panelVisibilityHandler.postDelayed(pauseHiddenWebViewRunnable, 1200L)
                    }
                }
            }

            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                Log.w(TAG, "panel renderer gone: rebuilding the WebView")
                recoverPanelWebView(view)
                return true
            }
        }
        if (documentStartKey) {
            WebViewCompat.addDocumentStartJavaScript(panel, panelBootstrap(), setOf(PANEL_ORIGIN))
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            panel.setDefaultFocusHighlightEnabled(false)
        }
        panel.addJavascriptInterface(Bridge(), "Android")
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        return panel
    }

    private fun decideGraphics() {
        try {
            val now = System.currentTimeMillis()
            val saved = SafeGraphics.load(panelPreferences)
            val exits = if (SafeGraphics.needsHistory(saved)) recentExits() else emptyList()
            val decision = SafeGraphics.decide(saved, exits, now, activity.packageName)
            graphicsState = decision.state
            safeGraphics = decision.safe
            if (decision.state != saved) SafeGraphics.save(panelPreferences, decision.state)
            if (decision.tellUser) {
                Toast.makeText(activity, pairingContext().getString(R.string.safe_graphics_on), Toast.LENGTH_LONG).show()
            }
        } catch (e: Throwable) {
            Log.w(TAG, "safe graphics: could not decide", e)
        }
    }

    private fun recentExits(): List<SafeGraphics.ExitRecord> {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                val am = activity.getSystemService(ActivityManager::class.java)
                return am?.getHistoricalProcessExitReasons(activity.packageName, 0, 0).orEmpty().map {
                    SafeGraphics.ExitRecord(it.timestamp, it.reason, it.processName, it.description)
                }
            }
        } catch (_: Throwable) {
        }
        return emptyList()
    }

    private fun applyGraphicsLayer(panel: WebView) {
        panel.setLayerType(if (safeGraphics) View.LAYER_TYPE_SOFTWARE else View.LAYER_TYPE_NONE, null)
    }

    private fun chooseGraphics(mode: SafeGraphics.Mode): String {
        val state = SafeGraphics.choose(mode, System.currentTimeMillis())
        SafeGraphics.save(panelPreferences, state)
        graphicsState = state
        safeGraphics = SafeGraphics.isSafe(state)
        activity.runOnUiThread { if (!destroyed && hasWeb) applyGraphicsLayer(web) }
        return SafeGraphics.json(state, safeGraphics)
    }

    private fun showWebViewFailure() {
        failureView = TextView(activity).apply {
            text = activity.getString(R.string.webview_failed)
            setTextColor(0xFFFFFFFF.toInt())
            setBackgroundColor(0xFF000000.toInt())
            textSize = 20f
            gravity = Gravity.CENTER
            setPadding(48, 48, 48, 48)
        }
        attachedContainer?.let { attachToContainer(it) }
    }

    private fun recoverPanelWebView(gone: WebView) {
        if (destroyed || activity.isFinishing || activity.isDestroyed || gone !== web) return
        val parentContainer = gone.parent as? FrameLayout ?: attachedContainer
        (gone.parent as? ViewGroup)?.removeView(gone)
        gone.destroy()
        val fresh = createPanelWebView() ?: run {
            showWebViewFailure()
            return
        }
        web = fresh
        parentContainer?.let { attachToContainer(it) }
        hideSystemUi()
        standbyApplyKeepAwake()
        loadPanel()
    }

    fun onNewIntent(intent: Intent) {
        standbyNoteAgentWake(intent)
        handlePairingLink(intent)
    }

    private fun handlePairingLink(intent: Intent?) {
        val pairing = AgentLink.PairLink.parse(intent?.data) ?: return
        intent?.data = null
        confirmPairing(pairing)
    }

    private fun pastePairingLink() {
        if (activity.isFinishing || activity.isDestroyed) return
        val context = pairingContext()
        val item = (activity.getSystemService(Context.CLIPBOARD_SERVICE) as? android.content.ClipboardManager)?.primaryClip
            ?.takeIf { it.itemCount > 0 }?.getItemAt(0)
        when (val result = PairingClipboard.accept(item?.text ?: item?.uri?.toString())) {
            is PairingClipboard.Result.Link -> confirmPairing(result.link)
            else -> AlertDialog.Builder(activity).setTitle(context.getString(R.string.pair_failed_title))
                .setMessage(context.getString(if (result is PairingClipboard.Result.Empty) R.string.pair_paste_empty else R.string.pair_paste_invalid))
                .setPositiveButton(context.getString(R.string.ok), null).setOnDismissListener { hideSystemUi() }.show().pairingButtons(context)
        }
    }

    private fun confirmPairing(pairing: AgentLink.PairLink) {
        if (activity.isFinishing || activity.isDestroyed) return
        val context = pairingContext()
        AlertDialog.Builder(activity)
            .setTitle(context.getString(R.string.pair_title))
            .setMessage(context.getString(R.string.pair_message, pairing.pc, pairing.hosts.joinToString(), pairing.port, pairing.check))
            .setPositiveButton(context.getString(R.string.pair_positive)) { _, _ -> pair(pairing, context) }
            .setNegativeButton(context.getString(R.string.pair_negative), null)
            .setOnDismissListener { hideSystemUi() }
            .show()
            .pairingButtons(context)
    }

    private fun AlertDialog.pairingButtons(context: Context): AlertDialog = apply {
        window?.decorView?.layoutDirection = context.resources.configuration.layoutDirection
        listOf(AlertDialog.BUTTON_POSITIVE, AlertDialog.BUTTON_NEGATIVE).forEach { getButton(it)?.isAllCaps = false }
    }

    private fun showConnectionSettings() {
        if (activity.isFinishing || activity.isDestroyed) return
        val context = pairingContext()
        val info = link.connectionInfo()
        if (info == null) {
            AlertDialog.Builder(activity).setTitle(context.getString(R.string.conn_title))
                .setMessage(context.getString(R.string.conn_not_paired))
                .setPositiveButton(context.getString(R.string.ok), null)
                .setNeutralButton(context.getString(R.string.pair_paste)) { _, _ -> pastePairingLink() }
                .setOnDismissListener { hideSystemUi() }.show().pairingButtons(context)
                .also { it.getButton(AlertDialog.BUTTON_NEUTRAL)?.isAllCaps = false }
            return
        }
        val none = context.getString(R.string.conn_none)
        val via = when (link.route) {
            AgentLink.Route.USB -> "USB"
            AgentLink.Route.WIFI -> "Wi-Fi"
            AgentLink.Route.NONE -> context.getString(R.string.conn_route_none)
        }
        val pad = (20 * activity.resources.displayMetrics.density).toInt()
        val input = android.widget.EditText(activity).apply {
            setText(info.manual.joinToString(", "))
            hint = context.getString(R.string.conn_hint)
            isSingleLine = true
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_VARIATION_URI
        }
        val body = android.widget.LinearLayout(activity).apply {
            orientation = android.widget.LinearLayout.VERTICAL
            setPadding(pad, pad / 2, pad, 0)
            addView(TextView(context).apply {
                text = context.getString(
                    R.string.conn_message,
                    info.name.ifBlank { "PC" },
                    info.paired.joinToString().ifBlank { none },
                    info.found ?: none,
                    via
                )
            })
            addView(input)
            addView(android.widget.CheckBox(activity).apply {
                text = context.getString(R.string.conn_auto)
                isChecked = link.autoSearch
                setOnCheckedChangeListener { _, on -> link.autoSearch = on }
            })
            addView(TextView(context).apply {
                text = context.getString(R.string.conn_auto_hint)
                alpha = 0.7f
            })
        }
        val reconnect = {
            stream.stop()
            if (resumed) stream.start()
        }
        var settings: AlertDialog? = null
        body.addView(android.widget.Button(activity).apply {
            text = context.getString(R.string.pair_paste)
            isAllCaps = false
            setOnClickListener { settings?.dismiss(); pastePairingLink() }
        })
        AlertDialog.Builder(activity)
            .setTitle(context.getString(R.string.conn_title))
            .setView(android.widget.ScrollView(activity).apply { addView(body) })
            .setPositiveButton(context.getString(R.string.conn_save)) { _, _ ->
                val saved = link.setManualHosts(info.id, input.text.toString())
                Toast.makeText(context, context.getString(if (saved == null) R.string.conn_invalid else R.string.conn_saved), Toast.LENGTH_LONG).show()
                if (saved != null) reconnect()
            }
            .setNeutralButton(context.getString(R.string.conn_search)) { _, _ ->
                Toast.makeText(context, context.getString(R.string.conn_searching), Toast.LENGTH_LONG).show()
                Thread {
                    val found = link.discover(info.id)
                    activity.runOnUiThread {
                        if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
                        Toast.makeText(
                            context,
                            if (found != null) context.getString(R.string.conn_found, found)
                            else context.getString(R.string.conn_not_found),
                            Toast.LENGTH_LONG
                        ).show()
                        if (found != null) reconnect()
                    }
                }.start()
            }
            .setNegativeButton(context.getString(R.string.pair_negative), null)
            .setOnDismissListener { hideSystemUi() }
            .show()
            .pairingButtons(context)
            .also { settings = it; it.getButton(AlertDialog.BUTTON_NEUTRAL)?.isAllCaps = false }
    }

    private fun pair(pairing: AgentLink.PairLink, context: Context) {
        Toast.makeText(context, context.getString(R.string.pair_progress, pairing.pc), Toast.LENGTH_SHORT).show()
        Thread {
            val problem = link.claim(pairing)
            activity.runOnUiThread {
                if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
                if (problem == null) {
                    Toast.makeText(context, context.getString(R.string.pair_done, pairing.pc), Toast.LENGTH_LONG).show()
                    stream.stop()
                    if (resumed) stream.start()
                    if (hasWeb) web.reload()
                } else {
                    AlertDialog.Builder(activity).setTitle(context.getString(R.string.pair_failed_title))
                        .setMessage(problem.message(context))
                        .setPositiveButton(context.getString(R.string.ok), null)
                        .setOnDismissListener { hideSystemUi() }
                        .show()
                        .pairingButtons(context)
                }
            }
        }.start()
    }

    private fun fromPanel(req: WebResourceRequest): Boolean =
        req.requestHeaders.keys.any { it.equals(PANEL_HEADER, ignoreCase = true) } ||
            (req.method == "GET" && req.url.path in READ_ONLY_IMAGES)

    private fun proxy(req: WebResourceRequest): WebResourceResponse {
        val path = req.url.encodedPath!!.removePrefix("/agent")
        val query = req.url.encodedQuery?.let { "?$it" } ?: ""
        val wait = req.requestHeaders.entries.firstOrNull { it.key.equals(TIMEOUT_HEADER, ignoreCase = true) }?.value
        val r = link.request(req.method, path + query, AgentLink.panelReadTimeout(wait, path + query))
        if (r.code < 400) markHostAnswer()
        val ct = r.contentType ?: "application/octet-stream"
        val mime = ct.substringBefore(';').trim()
        val charset = if (ct.contains("charset=")) ct.substringAfter("charset=").trim() else null
        val status = if (r.code in 100..599 && r.code !in 300..399) r.code else 502
        val headers = NO_STORE.toMutableMap()
        r.headers.forEach { (name, value) -> if (name.lowercase() in PASSED_HEADERS) headers[name] = value }
        if (req.url.path in READ_ONLY_IMAGES) {
            if (headers.keys.none { it.equals("Content-Security-Policy", ignoreCase = true) }) {
                headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox"
            }
            if (headers.keys.none { it.equals("X-Content-Type-Options", ignoreCase = true) }) {
                headers["X-Content-Type-Options"] = "nosniff"
            }
        }
        return WebResourceResponse(mime, charset, status, if (status < 400) "OK" else "Error", headers, r.body)
    }

    fun onWindowFocusChanged(hasFocus: Boolean) {
        if (hasFocus) hideSystemUi()
    }

    @Suppress("DEPRECATION")
    private fun hideSystemUi() {
        val window = activity.window
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_FULLSCREEN
        }
    }

    private var mouseAsFinger = false
    private var edgeSwipeTracking = false
    private var edgeSwipeTriggered = false
    private var edgeStartX = 0f
    private var edgeStartY = 0f

    fun dispatchTouchEvent(event: MotionEvent, superDispatch: (MotionEvent) -> Boolean): Boolean {
        if (panelVisible && event.pointerCount == 1) {
            val density = activity.resources.displayMetrics.density
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    edgeSwipeTracking = event.x <= 32f * density
                    edgeSwipeTriggered = false
                    edgeStartX = event.x
                    edgeStartY = event.y
                }
                MotionEvent.ACTION_MOVE -> {
                    if (edgeSwipeTracking && !edgeSwipeTriggered) {
                        val dx = event.x - edgeStartX
                        val dy = kotlin.math.abs(event.y - edgeStartY)
                        if (dx >= 48f * density && dy < dx * 0.65f) {
                            edgeSwipeTriggered = true
                            edgeSwipeTracking = false
                            edgeSlideBackListener?.invoke()
                            val cancel = MotionEvent.obtain(event).apply { action = MotionEvent.ACTION_CANCEL }
                            try {
                                superDispatch(cancel)
                            } finally {
                                cancel.recycle()
                            }
                            return true
                        }
                    }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    edgeSwipeTracking = false
                    if (edgeSwipeTriggered) {
                        edgeSwipeTriggered = false
                        return true
                    }
                }
            }
        }
        if (!panelVisible || Build.VERSION.SDK_INT < 23 || event.getToolType(0) != MotionEvent.TOOL_TYPE_MOUSE) {
            return superDispatch(event)
        }
        if (event.actionMasked == MotionEvent.ACTION_DOWN) {
            mouseAsFinger = event.buttonState and (MotionEvent.BUTTON_SECONDARY or MotionEvent.BUTTON_TERTIARY) == 0
        }
        if (!mouseAsFinger) return superDispatch(event)
        return try {
            sendAsFinger(event, event.action, superDispatch)
        } finally {
            if (event.actionMasked == MotionEvent.ACTION_UP || event.actionMasked == MotionEvent.ACTION_CANCEL) {
                mouseAsFinger = false
            }
        }
    }

    private fun sendAsFinger(event: MotionEvent, action: Int, superDispatch: (MotionEvent) -> Boolean): Boolean {
        val n = event.pointerCount
        val props = Array(n) { i ->
            MotionEvent.PointerProperties().also {
                event.getPointerProperties(i, it)
                it.toolType = MotionEvent.TOOL_TYPE_FINGER
            }
        }
        val coords = Array(n) { i -> MotionEvent.PointerCoords().also { event.getPointerCoords(i, it) } }
        val finger = MotionEvent.obtain(
            event.downTime, event.eventTime, action, n, props, coords, event.metaState, 0,
            event.xPrecision, event.yPrecision, event.deviceId, event.edgeFlags, InputDevice.SOURCE_TOUCHSCREEN, event.flags
        )
        return try {
            superDispatch(finger)
        } finally {
            finger.recycle()
        }
    }

    fun dispatchGenericMotionEvent(
        event: MotionEvent,
        superGeneric: (MotionEvent) -> Boolean,
        superTouch: (MotionEvent) -> Boolean
    ): Boolean {
        if (panelVisible && Build.VERSION.SDK_INT >= 23 && mouseAsFinger && event.getToolType(0) == MotionEvent.TOOL_TYPE_MOUSE &&
            (event.actionMasked == MotionEvent.ACTION_BUTTON_PRESS || event.actionMasked == MotionEvent.ACTION_BUTTON_RELEASE) &&
            event.actionButton == MotionEvent.BUTTON_PRIMARY
        ) {
            if (event.actionMasked == MotionEvent.ACTION_BUTTON_RELEASE && event.buttonState != 0) {
                mouseAsFinger = false
                sendAsFinger(event, MotionEvent.ACTION_UP, superTouch)
            }
            return true
        }
        return superGeneric(event)
    }

    fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val key = when (event.keyCode) {
            KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_VOLUME_DOWN -> VolumeKeys.page(event.keyCode, displayRotation())
            else -> null
        }
        if (key == null || !volumeKeysFlipPages || !panelVisible || !hasWeb) return false
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
            web.evaluateJavascript("window.onAndroidKey && window.onAndroidKey('$key')", null)
        }
        return true
    }

    private fun displayRotation(): Int =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) activity.display?.rotation ?: Surface.ROTATION_0
        else @Suppress("DEPRECATION") activity.windowManager.defaultDisplay.rotation

    private fun checkFds() {
        try {
            val counts = FdCensus.take()
            panelPreferences.edit().putString(FD_CENSUS_KEY, "${System.currentTimeMillis()} ${FdCensus.summary(counts)}").apply()
            fdWatch.check(counts)?.let { Log.w(TAG, "open file descriptors: $it") }
        } catch (_: Throwable) {
        }
    }

    private fun logStall(silentMs: Long) {
        try {
            Log.w(TAG, "main thread silent for ${silentMs / 1000} s\n" + MainThreadWatchdog.stack(Looper.getMainLooper().thread))
            Thread.getAllStackTraces().keys.filter { it.name.startsWith("JavaBridge") }
                .forEach { Log.w(TAG, "page bridge: " + MainThreadWatchdog.stack(it)) }
            Log.w(TAG, "open file descriptors: ${FdCensus.summary(FdCensus.take())}")
        } catch (_: Throwable) {
        }
    }

    private fun logLastRun() {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                val am = activity.getSystemService(ActivityManager::class.java)
                am?.getHistoricalProcessExitReasons(activity.packageName, 0, 1)?.firstOrNull()?.let {
                    Log.i(TAG, "previous run ended: reason ${it.reason}, ${it.description ?: "no description"}")
                }
            }
            val saved = panelPreferences.getString(FD_CENSUS_KEY, null) ?: return
            val at = saved.substringBefore(' ').toLongOrNull()
            Log.i(TAG, "last descriptor count${at?.let { " (" + java.util.Date(it) + ")" } ?: ""}: ${saved.substringAfter(' ')}")
        } catch (_: Throwable) {
        }
    }

    fun onConfigurationChanged(newConfig: Configuration) {
        if (!destroyed && hasWeb) notifySystemTheme(web)
    }

    private fun notifySystemTheme(view: WebView) = view.evaluateJavascript("window.onAndroidTheme && window.onAndroidTheme()", null)

    fun onResume() {
        ClipboardService.sync(appContext)
        resumed = true
        AppUpdate.onPanelResumed()
        if (standbyMode != "off") {
            standbyHandler.removeCallbacks(standbyTick)
            standbyHandler.post(standbyTick)
        }
        standbyDismissKeyguard()
        link.searchesAutomatically = true
        stream.start()
        if (hasWeb) {
            if (panelVisible) {
                web.visibility = View.VISIBLE
                web.onResume()
                web.evaluateJavascript("window.onAppPause && window.onAppPause(false)", null)
            } else {
                web.visibility = View.INVISIBLE
                if (panelPageReady) web.onPause() else web.onResume()
            }
            notifySystemTheme(web)
            PhoneMediaMonitor.onChange = { json -> pushPhoneMedia(json) }
            pushPhoneMedia(if (BridgePrefs.phoneMediaEnabled(appContext)) PhoneMediaMonitor.current() else "null")
        }
        hideSystemUi()
        sensors?.getDefaultSensor(Sensor.TYPE_LIGHT)?.let { sensors?.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL) }
        sensors?.getDefaultSensor(Sensor.TYPE_PROXIMITY)?.let { sensors?.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL) }
    }

    fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        val granted = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED
        if (requestCode == Dictation.PERMISSION_REQUEST) {
            dictation.onPermission(granted)
        }
    }

    private fun pushPhoneMedia(json: String) {
        if (destroyed || !hasWeb) return
        web.evaluateJavascript("window.onPhoneMedia && window.onPhoneMedia(${JSONObject.quote(json)})", null)
    }

    fun onPause() {
        synchronized(torch) {
            resumed = false
            torch.set(false)
        }
        cancelHaVoiceRequests()
        link.searchesAutomatically = false
        PhoneMediaMonitor.onChange = null
        dictation.cancel(0)
        if (haVoiceTtsLazy.isInitialized()) haVoiceTts.stop()
        sensors?.unregisterListener(this)
        sensorHandler.removeCallbacks(lightFlush)
        stream.stop()
        if (hasWeb) {
            web.evaluateJavascript("window.onAppPause && window.onAppPause(true)", null)
            web.onPause()
        }
    }

    fun onDestroy() {
        destroyed = true
        resumed = false
        panelVisibilityHandler.removeCallbacks(pauseHiddenWebViewRunnable)
        streamListener = null
        edgeSlideBackListener = null
        openWifiTabListener = null
        cancelHaVoiceRequests()
        haVoiceExecutor.shutdownNow()
        PhoneMediaMonitor.onChange = null
        standbyDestroyed = true
        standbyHandler.removeCallbacks(standbyTick)
        standbyUnregisterReceivers()
        standbyProbes.shutdownNow()
        fdChecks.shutdownNow()
        dictation.cancel(0)
        if (haVoiceTtsLazy.isInitialized()) haVoiceTts.destroy()
        if (phoneAppsLazy.isInitialized()) phoneApps.close()
        if (appUpdateLazy.isInitialized()) {
            AppUpdate.onState = null
            appUpdateLazy.value.close()
        }
        sensors?.unregisterListener(this)
        sensorHandler.removeCallbacks(lightFlush)
        stream.stop()
        link.trackpadSocket.close()
        link.close()
        if (hasWeb) {
            (web.parent as? ViewGroup)?.removeView(web)
            web.destroy()
        }
        if (currentHost === this) currentHost = null
    }

    override fun onSensorChanged(e: SensorEvent) {
        when (e.sensor.type) {
            Sensor.TYPE_LIGHT -> {
                val lux = e.values[0]
                val now = SystemClock.elapsedRealtime()
                if (light.offer(lux, now)) {
                    sensorHandler.removeCallbacks(lightFlush)
                    sendLight(lux)
                } else scheduleLightFlush(now)
            }
            Sensor.TYPE_PROXIMITY -> {
                val isNear = e.values[0] < minOf(5f, e.sensor.maximumRange)
                if (isNear == near) return
                near = isNear
                if (hasWeb) web.evaluateJavascript("window.onAndroidSensor && window.onAndroidSensor('proximity', $isNear)", null)
            }
        }
    }

    private fun sendLight(lux: Float) {
        if (destroyed || !hasWeb) return
        web.evaluateJavascript("window.onAndroidSensor && window.onAndroidSensor('light', $lux)", null)
    }

    private fun scheduleLightFlush(now: Long) {
        sensorHandler.removeCallbacks(lightFlush)
        val at = light.dueAt() ?: return
        sensorHandler.postDelayed(lightFlush, maxOf(0L, at - now))
    }

    private fun flushLight() {
        val now = SystemClock.elapsedRealtime()
        light.flush(now)?.let { sendLight(it) } ?: scheduleLightFlush(now)
    }

    override fun onAccuracyChanged(sensor: Sensor, accuracy: Int) {}

    private val bridgeKey = java.util.UUID.randomUUID().toString()
    private val documentStartKey by lazy {
        runCatching { WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) }.getOrDefault(false)
    }

    private fun panelBootstrap(): String {
        val configuration = activity.resources.configuration
        val languages = JSONArray()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val locales = configuration.locales
            for (index in 0 until locales.size()) languages.put(locales[index].toLanguageTag())
        } else {
            @Suppress("DEPRECATION")
            languages.put(configuration.locale.toLanguageTag())
        }
        val safeClass = if (safeGraphics) "(function(){" +
            "var f=function(){var e=document.documentElement;if(e)e.classList.add('safe-gfx');return !!e;};" +
            "if(!f())new MutationObserver(function(m,o){if(f())o.disconnect();}).observe(document,{childList:true});})();" else ""
        return "if(window.top===window){window.__phoneboxKey='$bridgeKey';window.__phoneboxLanguages=$languages;$safeClass}"
    }

    private fun loadPanel() = web.loadUrl("$PANEL_ORIGIN/assets/www/index.html")

    private var storageMove = 0
    private var movedStorage = "null"

    private fun moveStorage() {
        storageMove = 1
        web.loadUrl("https://$ASSET_HOST/assets/www/storage-move.html")
    }

    private fun moveStorageStep(view: WebView, url: String?) {
        if (storageMove == 1 && url?.startsWith("https://$ASSET_HOST/") == true) {
            storageMove = 2
            view.evaluateJavascript("JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))") { saved ->
                if (destroyed) return@evaluateJavascript
                movedStorage = saved ?: "null"
                view.loadUrl("$PANEL_ORIGIN/assets/www/storage-move.html")
            }
        } else if (storageMove == 2 && url?.startsWith("$PANEL_ORIGIN/") == true) {
            storageMove = 0
            val overwrite = panelPreferences.getBoolean(STORAGE_MOVE_FAILED, false)
            val write = "(() => { try { const old = JSON.parse($movedStorage) || {};" +
                " const done = new Set(JSON.parse(localStorage.getItem('$MOVED_KEYS') || '[]'));" +
                " for (const [k, v] of Object.entries(old)) {" +
                "  if (k === '$MOVED_KEYS' || done.has(k)) continue;" +
                "  if ($overwrite || localStorage.getItem(k) === null) localStorage.setItem(k, v);" +
                "  done.add(k); localStorage.setItem('$MOVED_KEYS', JSON.stringify([...done])); }" +
                " localStorage.removeItem('$MOVED_KEYS'); return true; } catch (_) { return false; } })()"
            view.evaluateJavascript(write) { written ->
                if (destroyed) return@evaluateJavascript
                if (movedStorage != "null" && written == "true") panelPreferences.edit().putBoolean(STORAGE_MOVED, true).apply()
                else panelPreferences.edit().putBoolean(STORAGE_MOVE_FAILED, true).apply()
                loadPanel()
            }
        }
    }

    private fun giveKey(view: WebView, url: String?) {
        if (!documentStartKey && url?.startsWith("$PANEL_ORIGIN/") == true) {
            view.evaluateJavascript(panelBootstrap(), null)
        }
    }

    private fun sendAlarmShowIntent(show: PendingIntent): Boolean = try {
        if (Build.VERSION.SDK_INT >= 34) {
            val options = android.app.ActivityOptions.makeBasic()
                .setPendingIntentBackgroundActivityStartMode(android.app.ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED)
            show.send(activity, 0, null, null, null, null, options.toBundle())
        } else show.send()
        true
    } catch (_: Exception) {
        false
    }

    inner class Bridge {
        private fun ok(key: String) = key == bridgeKey
        private fun phoneMediaOn() = BridgePrefs.phoneMediaEnabled(appContext)

        private val validTrackpadTypes = setOf("move", "click", "rightClick", "mousedown", "mouseup", "scroll", "hscroll") +
            listOf("swipe3up", "swipe3down", "swipe3left", "swipe3right", "swipe4up", "swipe4down", "swipe4left", "swipe4right", "spread", "pinch")

        @JavascriptInterface
        fun phoneMedia(key: String): String = if (ok(key) && phoneMediaOn()) PhoneMediaMonitor.current() else "null"

        @JavascriptInterface
        fun phoneMediaArt(key: String, id: Int): String = if (ok(key) && phoneMediaOn()) PhoneMediaMonitor.art(id) else ""

        @JavascriptInterface
        fun phoneAudio(key: String): String = if (ok(key) && phoneMediaOn()) PhoneMediaMonitor.audioJson(appContext) else "null"

        @JavascriptInterface
        fun phoneVolume(key: String, percent: Int): Boolean = ok(key) && phoneMediaOn() && PhoneMediaMonitor.setVolume(appContext, percent)

        @JavascriptInterface
        fun phoneMute(key: String): Boolean = ok(key) && phoneMediaOn() && PhoneMediaMonitor.toggleMute(appContext)

        @JavascriptInterface
        fun phoneMediaControl(key: String, action: String, ms: Double): Boolean =
            ok(key) && phoneMediaOn() && PhoneMediaMonitor.control(action, if (ms.isFinite()) ms.toLong() else 0L)

        @JavascriptInterface
        fun phoneQueue(key: String): String = if (ok(key) && phoneMediaOn()) PhoneMediaMonitor.queue() else "null"

        @JavascriptInterface
        fun phoneQueuePlay(key: String, id: String): Boolean {
            if (!ok(key) || !phoneMediaOn()) return false
            val queueId = PhoneMediaModel.queueId(id) ?: return false
            return PhoneMediaMonitor.playQueued(queueId)
        }

        @JavascriptInterface
        fun trackpad(key: String, type: String, dx: Float, dy: Float, delta: Float) {
            if (!ok(key) || type !in validTrackpadTypes) return
            val cleanDx = if (dx.isFinite()) dx else 0f
            val cleanDy = if (dy.isFinite()) dy else 0f
            val cleanDelta = if (delta.isFinite()) delta else 0f
            link.sendTrackpad(type, cleanDx, cleanDy, cleanDelta)
        }

        @JavascriptInterface
        fun setLanguage(key: String, tag: String) {
            if (!ok(key) || !panelLanguageTag.matches(tag)) return
            val language = when (tag) {
                "auto" -> null
                "zh" -> "zh-CN"
                "zh-Hant" -> "zh-TW"
                "pt" -> "pt-PT"
                else -> tag
            }
            if (panelPreferences.getString("language", null) != language) {
                panelPreferences.edit().putString("language", language).apply()
            }
        }

        @JavascriptInterface
        fun setBrightness(key: String, value: Float) {
            if (!ok(key)) return
            activity.runOnUiThread {
                val lp = activity.window.attributes
                lp.screenBrightness =
                    if (value < 0f) WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE else value.coerceIn(0.01f, 1f)
                activity.window.attributes = lp
            }
        }

        @JavascriptInterface
        fun setTorch(key: String, on: Boolean): Boolean = ok(key) && synchronized(torch) { (!on || resumed) && torch.set(on) }

        @JavascriptInterface
        fun haptic(key: String) {
            if (!ok(key)) return
            val v = activity.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator? ?: return
            if (!v.hasVibrator()) return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) v.vibrate(VibrationEffect.createOneShot(14, VibrationEffect.DEFAULT_AMPLITUDE))
            else @Suppress("DEPRECATION") v.vibrate(14)
        }

        @JavascriptInterface
        fun buzz(key: String, pattern: String) {
            if (!ok(key)) return
            vibratePattern(pattern, 0)
        }

        @JavascriptInterface
        fun buzzAtStrength(key: String, pattern: String, percent: Int) {
            if (!ok(key) || percent !in 1..100) return
            vibratePattern(pattern, percent)
        }

        private fun vibratePattern(pattern: String, percent: Int) {
            val v = activity.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator? ?: return
            val timings = pattern.split(',').mapNotNull { it.trim().toLongOrNull() }.toLongArray()
            if (!v.hasVibrator() || timings.isEmpty()) return
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val effect = if (percent > 0 && v.hasAmplitudeControl()) {
                    val amplitude = (percent * 255 + 50) / 100
                    val levels = IntArray(timings.size) { i -> if (i % 2 == 0) 0 else amplitude }
                    VibrationEffect.createWaveform(timings, levels, -1)
                } else VibrationEffect.createWaveform(timings, -1)
                v.vibrate(effect)
            } else @Suppress("DEPRECATION") v.vibrate(timings, -1)
        }

        @JavascriptInterface
        fun graphics(key: String): String = if (ok(key)) SafeGraphics.json(graphicsState, safeGraphics) else "null"

        @JavascriptInterface
        fun setGraphics(key: String, mode: String): String {
            if (!ok(key)) return "null"
            val chosen = SafeGraphics.Mode.values().firstOrNull { it.value == mode } ?: return "null"
            return chooseGraphics(chosen)
        }

        @JavascriptInterface
        fun setStandby(key: String, mode: String, graceSec: Int) {
            if (!ok(key)) return
            applyStandbySetting(mode, graceSec)
        }

        @JavascriptInterface
        fun setHostLocked(key: String, locked: Boolean) {
            if (!ok(key)) return
            applyHostLocked(locked)
        }

        @JavascriptInterface
        fun battery(key: String): String {
            if (!ok(key)) return "{}"
            val i = activity.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            val level = i?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
            val scale = i?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
            val pluggedType = i?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0
            val temp = (i?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) ?: 0) / 10.0
            val source = when (pluggedType) {
                BatteryManager.BATTERY_PLUGGED_USB -> "usb"
                BatteryManager.BATTERY_PLUGGED_AC -> "ac"
                BatteryManager.BATTERY_PLUGGED_WIRELESS -> "wireless"
                else -> ""
            }
            val usb = try {
                activity.registerReceiver(null, IntentFilter("android.hardware.usb.action.USB_STATE"))?.let { u ->
                    JSONObject()
                        .put("connected", u.getBooleanExtra("connected", false))
                        .put("configured", u.getBooleanExtra("configured", false))
                        .put("adb", u.getBooleanExtra("adb", false))
                }
            } catch (_: Exception) {
                null
            }
            return JSONObject()
                .put("level", if (level >= 0) level * 100 / scale else -1)
                .put("plugged", pluggedType != 0)
                .put("temp", temp)
                .put("source", source)
                .put("usb", usb ?: JSONObject.NULL)
                .toString()
        }

        @JavascriptInterface
        fun transport(key: String): String = if (ok(key)) link.route.name.lowercase() else ""

        @JavascriptInterface
        fun setVolumeKeys(key: String, enabled: Boolean) {
            if (ok(key)) volumeKeysFlipPages = enabled
        }

        @JavascriptInterface
        fun is24Hour(key: String): Boolean = if (ok(key)) DateFormat.is24HourFormat(activity) else true

        @JavascriptInterface
        fun sensors(key: String): String = if (!ok(key)) "{}" else JSONObject()
            .put("light", sensors?.getDefaultSensor(Sensor.TYPE_LIGHT) != null)
            .put("proximity", sensors?.getDefaultSensor(Sensor.TYPE_PROXIMITY) != null)
            .toString()

        @JavascriptInterface
        fun openBridge(key: String) {
            if (!ok(key)) return
            activity.runOnUiThread { activity.startActivity(Intent(activity, BridgeActivity::class.java)) }
        }

        @JavascriptInterface
        fun openPhoneMedia(key: String) {
            if (!ok(key)) return
            activity.runOnUiThread {
                activity.startActivity(
                    Intent(activity, BridgeActivity::class.java)
                        .putExtra(BridgeActivity.EXTRA_MEDIA_ONLY, true)
                )
            }
        }

        @JavascriptInterface
        fun openGitHubPullRequest(key: String, repo: String, number: Int): Boolean {
            if (!ok(key) || number <= 0 || !gitHubRepo.matches(repo) || repo.endsWith("/.") || repo.endsWith("/..")) return false
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/$repo/pull/$number"))
                .addCategory(Intent.CATEGORY_BROWSABLE)
            activity.runOnUiThread {
                try {
                    activity.startActivity(intent)
                } catch (_: android.content.ActivityNotFoundException) {
                }
            }
            return true
        }

        @JavascriptInterface
        fun nextAlarm(key: String): String {
            if (!ok(key)) return "null"
            val next = (activity.getSystemService(Context.ALARM_SERVICE) as? AlarmManager)?.nextAlarmClock ?: return "null"
            return JSONObject().put("at", next.triggerTime).toString()
        }

        @JavascriptInterface
        fun openAlarms(key: String, create: Boolean): Boolean {
            if (!ok(key)) return false
            val show = if (create) null else (activity.getSystemService(Context.ALARM_SERVICE) as? AlarmManager)?.nextAlarmClock?.showIntent
            val intent = Intent(if (create) AlarmClock.ACTION_SET_ALARM else AlarmClock.ACTION_SHOW_ALARMS)
            activity.runOnUiThread {
                if (show != null && sendAlarmShowIntent(show)) return@runOnUiThread
                try {
                    activity.startActivity(intent)
                } catch (_: android.content.ActivityNotFoundException) {
                    Toast.makeText(activity, R.string.no_clock_app, Toast.LENGTH_SHORT).show()
                } catch (_: SecurityException) {
                }
            }
            return true
        }

        @JavascriptInterface
        fun setPinned(key: String, on: Boolean) {
            if (!ok(key)) return
            activity.runOnUiThread {
                val am = activity.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
                val pinned = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    val mode = am.lockTaskModeState
                    if (mode == ActivityManager.LOCK_TASK_MODE_LOCKED) return@runOnUiThread
                    mode == ActivityManager.LOCK_TASK_MODE_PINNED
                } else {
                    @Suppress("DEPRECATION") am.isInLockTaskMode
                }
                try {
                    if (on && !pinned) activity.startLockTask() else if (!on && pinned) activity.stopLockTask()
                } catch (_: Exception) {
                }
            }
        }

        @JavascriptInterface
        fun pcs(key: String): String = if (ok(key)) link.pcsJson() else "[]"

        @JavascriptInterface
        fun setPcLook(key: String, id: String, icon: String, color: String): Boolean = ok(key) && link.setLook(id, icon, color)

        @JavascriptInterface
        fun connectionSettings(key: String) {
            if (ok(key)) activity.runOnUiThread { showConnectionSettings() }
        }

        @JavascriptInterface
        fun selectPc(key: String, id: String) {
            if (!ok(key) || !PhoneNotificationListener.changeComputer { link.select(id) }) return
            bridgeFollowsComputer()
            activity.runOnUiThread {
                if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread
                stream.stop()
                if (resumed) stream.start()
                if (hasWeb) web.reload()
            }
        }

        @JavascriptInterface
        fun forgetPc(key: String, id: String) {
            if (!ok(key)) return
            PhoneNotificationListener.changeComputer { link.forget(id); true }
            bridgeFollowsComputer()
        }

        private fun bridgeFollowsComputer() {
            ClipboardService.sync(appContext)
        }

        @JavascriptInterface
        fun canWake(key: String): Boolean = ok(key) && link.canWake()

        @JavascriptInterface
        fun wakePc(key: String, id: String): Boolean = ok(key) && link.wake(id)

        @JavascriptInterface
        fun setOrientation(key: String, mode: String) {
            if (!ok(key)) return
            activity.runOnUiThread {
                val want = when (mode) {
                    "portrait" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
                    "auto" -> ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR
                    else -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                }
                if (activity.requestedOrientation != want) activity.requestedOrientation = want
            }
        }

        @JavascriptInterface
        fun setHomeScreen(key: String, on: Boolean) {
            if (!ok(key)) return
            val alias = ComponentName(activity, "${activity.packageName}.HomeAlias")
            val want = if (on) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
            if (activity.packageManager.getComponentEnabledSetting(alias) != want) {
                activity.packageManager.setComponentEnabledSetting(alias, want, PackageManager.DONT_KILL_APP)
            }
        }

        @JavascriptInterface
        fun systemTheme(key: String): String = when {
            !ok(key) -> ""
            activity.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_NO -> "light"
            else -> "dark"
        }

        @JavascriptInterface
        fun version(key: String): String = if (ok(key)) activity.packageManager.getPackageInfo(activity.packageName, 0).versionName ?: "" else ""

        @JavascriptInterface
        fun canListen(key: String): Boolean = ok(key) && dictation.available()

        @JavascriptInterface
        fun listen(key: String, lang: String, offline: Boolean): Int =
            if (!ok(key)) 0 else dictation.start(lang.take(20).filter { it.isLetterOrDigit() || it == '-' }, offline)

        @JavascriptInterface
        fun stopListening(key: String, id: Int) {
            if (ok(key) && id > 0) dictation.stop(id)
        }

        @JavascriptInterface
        fun cancelListening(key: String, id: Int) {
            if (ok(key) && id > 0) dictation.cancel(id)
        }

        @JavascriptInterface
        fun postHaVoice(key: String, requestId: Int, pathAndQuery: String, body: String, timeout: Int): Boolean {
            if (!ok(key) || destroyed || !resumed || !HaVoiceRequest.accepted(requestId, pathAndQuery, body, timeout)) return false
            return try {
                synchronized(haVoiceRequestGate) {
                    val future = haVoiceExecutor.submit {
                        try {
                            val reply = link.request("POST", pathAndQuery, body.toByteArray(Charsets.UTF_8), "application/json", timeout)
                            val text = try {
                                reply.body.bufferedReader(Charsets.UTF_8).use { it.readText().take(64 * 1024) }
                            } catch (_: Exception) {
                                ""
                            }
                            val deliver = synchronized(haVoiceRequestGate) { haVoiceRequests.remove(requestId) != null }
                            if (deliver && !destroyed && resumed) {
                                val script = HaVoiceRequest.resultScript(requestId, reply.code, text)
                                activity.runOnUiThread {
                                    if (!destroyed && resumed && hasWeb) web.evaluateJavascript(script, null)
                                }
                            }
                        } catch (_: Exception) {
                            val deliver = synchronized(haVoiceRequestGate) { haVoiceRequests.remove(requestId) != null }
                            if (deliver && !destroyed && resumed) {
                                val script = HaVoiceRequest.resultScript(requestId, 0, "")
                                activity.runOnUiThread {
                                    if (!destroyed && resumed && hasWeb) web.evaluateJavascript(script, null)
                                }
                            }
                        }
                    }
                    haVoiceRequests[requestId] = future
                }
                true
            } catch (_: RejectedExecutionException) {
                false
            }
        }

        @JavascriptInterface
        fun cancelHaVoice(key: String, requestId: Int) {
            if (ok(key)) cancelHaVoiceRequest(requestId)
        }

        @JavascriptInterface
        fun speakHaVoice(key: String, text: String, lang: String): Boolean {
            if (!ok(key) || destroyed || !resumed) return false
            activity.runOnUiThread {
                if (ok(key) && !destroyed && resumed) {
                    haVoiceTts.speak(text, lang.take(20).filter { it.isLetterOrDigit() || it == '-' })
                }
            }
            return true
        }

        @JavascriptInterface
        fun stopHaVoice(key: String) {
            activity.runOnUiThread {
                if (ok(key) && haVoiceTtsLazy.isInitialized()) haVoiceTts.stop()
            }
        }

        @JavascriptInterface
        fun phoneApps(key: String): String = if (ok(key)) livePhoneApps()?.list() ?: "[]" else "[]"

        @JavascriptInterface
        fun launchApp(key: String, pkg: String): Boolean = ok(key) && livePhoneApps()?.launch(pkg) == true

        @JavascriptInterface
        fun updateApp(key: String) {
            if (ok(key)) activity.runOnUiThread { if (!destroyed) appUpdateLazy.value.start() }
        }

        @JavascriptInterface
        fun returnToEmo(key: String) {
            if (ok(key)) activity.runOnUiThread { if (!destroyed) edgeSlideBackListener?.invoke() }
        }

        @JavascriptInterface
        fun openWifiTab(key: String) {
            if (ok(key)) activity.runOnUiThread { if (!destroyed) openWifiTabListener?.invoke() }
        }
    }

    companion object {
        private const val TAG = "EMOPanel"
        private const val ASSET_HOST = "appassets.androidplatform.net"
        private const val PANEL_ORIGIN = "http://$ASSET_HOST"
        private const val STORAGE_MOVED = "storage-moved-to-http"
        private const val STORAGE_MOVE_FAILED = "storage-move-to-http-failed"
        private const val MOVED_KEYS = "phonebox-storage-move-done"
        private val NO_STORE = mapOf("Cache-Control" to "no-store")
        private const val PANEL_HEADER = "X-PhoneBox-Panel"
        private const val TIMEOUT_HEADER = "X-PhoneBox-Timeout"
        private val fdWatch = FdCensus.Watch.forSdk(Build.VERSION.SDK_INT)
        private val lastRunLogged = java.util.concurrent.atomic.AtomicBoolean(false)
        const val PANEL_STREAM_RETRY_MAX_MS = 30_000L
        private const val FD_CENSUS_KEY = "fd-census"
        private val READ_ONLY_IMAGES = setOf(
            "/agent/api/art", "/agent/api/controls/radio-logo", "/agent/api/apps/icon",
            "/agent/api/discord/img", "/agent/api/shortcuts/icon", "/agent/api/steam/cover", "/agent/api/wallpaper"
        )
        private val PASSED_HEADERS = setOf("content-security-policy", "x-content-type-options")
        private val DOCUMENT_TYPES = setOf("text/html", "application/xhtml+xml", "image/svg+xml", "text/xml", "application/xml")
        private fun FORBIDDEN() = WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", NO_STORE, ByteArrayInputStream(ByteArray(0)))

        @Volatile var currentHost: DeskPanelHost? = null
            private set

        fun create(activity: Activity): DeskPanelHost = DeskPanelHost(activity).also { currentHost = it }
    }
}
