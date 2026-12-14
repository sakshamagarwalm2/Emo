package com.emo.deskpanel

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * React Native bridge for PhoneBox desktop-agent connectivity, pairing, and live SSE event
 * forwarding into EMO's companion state machine.
 */
class DeskPanelModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val modelDownloader = Executors.newSingleThreadExecutor()
    private val wifiExecutor = Executors.newSingleThreadExecutor()
    private val activeDownloads = java.util.Collections.synchronizedSet(mutableSetOf<String>())

    override fun getName(): String = "DeskPanelModule"

    override fun initialize() {
        super.initialize()
        attachStreamListener()
    }

    override fun invalidate() {
        DeskPanelHost.currentHost?.let { host ->
            host.streamListener = null
            host.wakeWordListener = null
            host.edgeSlideBackListener = null
            host.openWifiTabListener = null
        }
        super.invalidate()
    }

    private fun attachStreamListener() {
        DeskPanelHost.currentHost?.let { host ->
            host.streamListener = { event, data ->
                if (reactContext.hasActiveReactInstance()) {
                    val params = Arguments.createMap().apply {
                        putString("event", event)
                        putString("data", data)
                    }
                    reactContext
                        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit("DeskPanelStreamEvent", params)
                }
            }
            host.wakeWordListener = { type, active, text ->
                if (reactContext.hasActiveReactInstance()) {
                    val params = Arguments.createMap().apply {
                        putString("type", type)
                        putBoolean("active", active)
                        if (text != null) putString("text", text)
                    }
                    reactContext
                        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit("WakeWordEvent", params)
                }
            }
            host.edgeSlideBackListener = {
                if (reactContext.hasActiveReactInstance()) {
                    reactContext
                        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit("DeskPanelSlideToEmo", null)
                }
            }
            host.openWifiTabListener = {
                if (reactContext.hasActiveReactInstance()) {
                    reactContext
                        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                        .emit("DeskPanelOpenWifiTab", null)
                }
            }
        }
    }

    @ReactMethod
    fun bindStream(promise: Promise) {
        attachStreamListener()
        promise.resolve(DeskPanelHost.currentHost != null)
    }

    @ReactMethod
    fun getConnectionSummary(promise: Promise) {
        val host = DeskPanelHost.currentHost
        if (host == null) {
            promise.resolve("{\"route\":\"none\",\"pcs\":[]}")
            return
        }
        promise.resolve(host.getConnectionSummaryJson())
    }

    @ReactMethod
    fun getWifiState(promise: Promise) {
        val host = DeskPanelHost.currentHost
        if (host == null) {
            promise.resolve("{\"route\":\"none\",\"usbConnected\":false,\"pcs\":[]}")
            return
        }
        promise.resolve(host.getWifiStateJson())
    }

    @ReactMethod
    fun scanWifiComputers(promise: Promise) {
        val host = DeskPanelHost.currentHost
        if (host == null) {
            promise.resolve("[]")
            return
        }
        wifiExecutor.execute {
            try {
                promise.resolve(host.scanWifiComputersJson())
            } catch (e: Exception) {
                promise.reject("WIFI_SCAN_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun selectWifiComputer(id: String, foundHost: String?, promise: Promise) {
        val host = DeskPanelHost.currentHost
        if (host == null) {
            promise.resolve(false)
            return
        }
        wifiExecutor.execute {
            try {
                promise.resolve(host.selectWifiComputer(id, foundHost))
            } catch (e: Exception) {
                promise.reject("WIFI_SELECT_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun forgetWifiComputer(id: String, promise: Promise) {
        val host = DeskPanelHost.currentHost
        if (host == null) {
            promise.resolve(false)
            return
        }
        wifiExecutor.execute {
            promise.resolve(host.forgetWifiComputer(id))
        }
    }

    @ReactMethod
    fun pairWithLink(rawUrl: String, promise: Promise) {
        val host = DeskPanelHost.currentHost
        if (host == null) {
            promise.reject("NO_HOST", "Panel host unavailable")
            return
        }
        wifiExecutor.execute {
            try {
                val err = host.pairWithLink(rawUrl)
                if (err == null) promise.resolve(true)
                else promise.reject("PAIR_FAILED", err)
            } catch (e: Exception) {
                promise.reject("PAIR_FAILED", e.message, e)
            }
        }
    }

    @ReactMethod
    fun wakeWifiComputer(id: String, promise: Promise) {
        val host = DeskPanelHost.currentHost
        promise.resolve(host?.wakeWifiComputer(id) == true)
    }

    @ReactMethod
    fun getClipboardText(promise: Promise) {
        val cm = reactContext.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as? android.content.ClipboardManager
        val text = cm?.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(reactContext)?.toString()
        promise.resolve(text ?: "")
    }

    @ReactMethod
    fun openConnectionSettings() {
        DeskPanelHost.currentHost?.openConnectionSettingsDialog()
    }

    @ReactMethod
    fun pastePairingLink() {
        DeskPanelHost.currentHost?.triggerPastePairingLink()
    }

    @ReactMethod
    fun openBridgeSettings() {
        DeskPanelHost.currentHost?.openBridgeActivity()
    }

    @ReactMethod
    fun setPanelVisible(visible: Boolean) {
        DeskPanelHost.currentHost?.updatePanelVisibility(visible)
    }

    @ReactMethod
    fun navigatePanelBack(promise: Promise) {
        val host = DeskPanelHost.currentHost
        if (host == null) {
            promise.resolve(false)
            return
        }
        reactContext.runOnUiQueueThread {
            promise.resolve(host.navigatePanelBack())
        }
    }

    @ReactMethod
    fun startWakeWord() {
        attachStreamListener()
        DeskPanelHost.currentHost?.wakeWord?.start()
    }

    @ReactMethod
    fun stopWakeWord() {
        DeskPanelHost.currentHost?.wakeWord?.stop()
    }

    @ReactMethod
    fun triggerActiveListening() {
        attachStreamListener()
        DeskPanelHost.currentHost?.wakeWord?.triggerManualActive()
    }

    @ReactMethod
    fun resumeWakeWord() {
        DeskPanelHost.currentHost?.wakeWord?.resumeStandby()
    }

    @ReactMethod
    fun getModelPath(filename: String, promise: Promise) {
        val safeName = File(filename).name
        val modelsDir = File(reactContext.filesDir, "models")
        val target = File(modelsDir, safeName)
        if (target.exists() && target.length() > 1_000_000L) {
            promise.resolve(target.absolutePath)
        } else {
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun downloadModel(urlStr: String, filename: String, promise: Promise) {
        val safeName = File(filename).name
        val modelsDir = File(reactContext.filesDir, "models").apply { mkdirs() }
        val target = File(modelsDir, safeName)
        if (target.exists() && target.length() > 10_000_000L) {
            promise.resolve(target.absolutePath)
            return
        }
        if (!activeDownloads.add(safeName)) {
            promise.reject("DOWNLOAD_IN_PROGRESS", "Download already queued for $safeName")
            return
        }
        modelDownloader.execute {
            val tempFile = File(modelsDir, "$safeName.part")
            var conn: HttpURLConnection? = null
            try {
                var currentUrl = urlStr
                var redirects = 0
                while (redirects < 5) {
                    val u = URL(currentUrl)
                    conn = (u.openConnection() as HttpURLConnection).apply {
                        instanceFollowRedirects = false
                        connectTimeout = 20_000
                        readTimeout = 30_000
                    }
                    val code = conn.responseCode
                    if (code in 300..399) {
                        val next = conn.getHeaderField("Location") ?: break
                        currentUrl = URL(u, next).toString()
                        conn.disconnect()
                        redirects++
                    } else {
                        break
                    }
                }
                val activeConn = conn ?: throw IllegalStateException("No connection")
                val code = activeConn.responseCode
                if (code !in 200..299) {
                    throw IllegalStateException("HTTP $code")
                }
                val total = activeConn.contentLengthLong
                var downloaded = 0L
                var lastPct = -1
                activeConn.inputStream.use { input ->
                    FileOutputStream(tempFile).use { output ->
                        val buf = ByteArray(32 * 1024)
                        while (true) {
                            val n = input.read(buf)
                            if (n <= 0) break
                            output.write(buf, 0, n)
                            downloaded += n
                            if (total > 0) {
                                val pct = ((downloaded * 100) / total).toInt()
                                if (pct != lastPct && (pct % 5 == 0 || pct == 100)) {
                                    lastPct = pct
                                    if (reactContext.hasActiveReactInstance()) {
                                        val params = Arguments.createMap().apply {
                                            putString("filename", safeName)
                                            putInt("progress", pct)
                                            putDouble("bytes", downloaded.toDouble())
                                            putDouble("total", total.toDouble())
                                        }
                                        reactContext
                                            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                                            .emit("ModelDownloadProgress", params)
                                    }
                                }
                            }
                        }
                    }
                }
                if (tempFile.exists() && tempFile.length() > 10_000_000L) {
                    if (target.exists()) target.delete()
                    tempFile.renameTo(target)
                    promise.resolve(target.absolutePath)
                } else {
                    throw IllegalStateException("Incomplete model download")
                }
            } catch (e: Exception) {
                tempFile.delete()
                promise.reject("MODEL_DOWNLOAD_FAILED", e.message, e)
            } finally {
                conn?.disconnect()
                activeDownloads.remove(safeName)
            }
        }
    }

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for RN NativeEventEmitter compatibility
        attachStreamListener()
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for RN NativeEventEmitter compatibility
    }
}
