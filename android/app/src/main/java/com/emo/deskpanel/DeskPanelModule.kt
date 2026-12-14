package com.emo.deskpanel

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID
import java.util.concurrent.Executors

/**
 * React Native bridge for PhoneBox desktop-agent connectivity, StandBy hardware telemetry,
 * Open-Meteo weather/daylight data, local/downloaded photo slides, and Phone Media control.
 */
class DeskPanelModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val ioExecutor = Executors.newSingleThreadExecutor()
    private val wifiExecutor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "DeskPanelModule"

    override fun initialize() {
        super.initialize()
        attachStreamListener()
    }

    override fun invalidate() {
        DeskPanelHost.currentHost?.let { host ->
            host.streamListener = null
            host.edgeSlideBackListener = null
            host.openWifiTabListener = null
        }
        pendingPhotoPromise = null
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
    fun getDeviceStatus(promise: Promise) {
        val host = DeskPanelHost.currentHost
        if (host == null) {
            promise.resolve("{\"level\":100,\"plugged\":false,\"watts\":null}")
            return
        }
        promise.resolve(host.getDeviceBatteryJson())
    }

    @ReactMethod
    fun getPhoneMediaSnapshot(promise: Promise) {
        val host = DeskPanelHost.currentHost
        if (host == null) {
            promise.resolve("null")
            return
        }
        val raw = host.getPhoneMediaJson()
        if (raw == "null") {
            promise.resolve("null")
            return
        }
        val obj = runCatching { JSONObject(raw) }.getOrNull()
        if (obj != null) {
            val artId = obj.optInt("artId", 0)
            if (artId > 0) {
                val art = host.getPhoneMediaArtUri(artId)
                if (art.isNotBlank()) obj.put("artDataUri", art)
            }
            promise.resolve(obj.toString())
        } else {
            promise.resolve(raw)
        }
    }

    @ReactMethod
    fun controlPhoneMedia(action: String, promise: Promise) {
        promise.resolve(DeskPanelHost.currentHost?.controlPhoneMedia(action) == true)
    }

    private var cachedApproxLocation: String? = null

    @ReactMethod
    fun fetchApproxLocation(promise: Promise) {
        cachedApproxLocation?.let {
            promise.resolve(it)
            return
        }
        ioExecutor.execute {
            var conn: HttpURLConnection? = null
            try {
                val url = URL("https://ipwho.is/?fields=success,latitude,longitude,city")
                conn = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 4500
                    readTimeout = 4500
                }
                if (conn.responseCode in 200..299) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val obj = JSONObject(body)
                    if (obj.optBoolean("success", false)) {
                        cachedApproxLocation = body
                        promise.resolve(body)
                        return@execute
                    }
                }
                promise.resolve("null")
            } catch (_: Exception) {
                promise.resolve("null")
            } finally {
                conn?.disconnect()
            }
        }
    }

    @ReactMethod
    fun fetchWeather(lat: Double, lon: Double, unit: String, promise: Promise) {
        ioExecutor.execute {
            var conn: HttpURLConnection? = null
            try {
                val tempUnit = if (unit.lowercase() == "fahrenheit") "fahrenheit" else "celsius"
                val url = URL(
                    "https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon" +
                        "&current=temperature_2m,apparent_temperature,weather_code,is_day,relative_humidity_2m" +
                        "&hourly=temperature_2m,weather_code,is_day&forecast_hours=8" +
                        "&daily=temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset" +
                        "&temperature_unit=$tempUnit&timezone=auto"
                )
                conn = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 8000
                    readTimeout = 8000
                }
                if (conn.responseCode !in 200..299) {
                    promise.reject("WEATHER_HTTP", "HTTP ${conn.responseCode}")
                    return@execute
                }
                val body = conn.inputStream.bufferedReader().use { it.readText() }
                promise.resolve(body)
            } catch (e: Exception) {
                promise.reject("WEATHER_ERR", e.message, e)
            } finally {
                conn?.disconnect()
            }
        }
    }

    @ReactMethod
    fun listSavedPhotos(promise: Promise) {
        ioExecutor.execute {
            val dir = photosDir(reactContext)
            val arr = JSONArray()
            dir.listFiles()
                ?.filter { it.isFile && it.length() > 1024 }
                ?.sortedByDescending { it.lastModified() }
                ?.forEach { arr.put("file://${it.absolutePath}") }
            promise.resolve(arr.toString())
        }
    }

    @ReactMethod
    fun deleteSavedPhoto(uriStr: String, promise: Promise) {
        ioExecutor.execute {
            val cleanPath = uriStr.removePrefix("file://")
            val dirPath = photosDir(reactContext).absolutePath
            val target = File(cleanPath)
            val deleted = target.absolutePath.startsWith(dirPath) && target.exists() && target.delete()
            promise.resolve(deleted)
        }
    }

    @ReactMethod
    fun downloadWallpaper(urlStr: String, nameHint: String, promise: Promise) {
        ioExecutor.execute {
            var conn: HttpURLConnection? = null
            try {
                val safeBase = nameHint.replace(Regex("[^A-Za-z0-9_-]"), "_").take(32).ifBlank { "slide" }
                val dest = File(photosDir(reactContext), "${safeBase}_${System.currentTimeMillis()}.jpg")
                var current = urlStr.trim()
                var hops = 0
                while (hops < 5) {
                    val u = URL(current)
                    conn = (u.openConnection() as HttpURLConnection).apply {
                        instanceFollowRedirects = false
                        connectTimeout = 10_000
                        readTimeout = 15_000
                        setRequestProperty("User-Agent", "Mozilla/5.0")
                    }
                    val code = conn.responseCode
                    if (code in 300..399) {
                        val loc = conn.getHeaderField("Location") ?: break
                        current = URL(u, loc).toString()
                        conn.disconnect()
                        hops++
                    } else break
                }
                val active = conn ?: throw IllegalStateException("No connection")
                if (active.responseCode !in 200..299) throw IllegalStateException("HTTP ${active.responseCode}")
                val ct = active.contentType.orEmpty().lowercase()
                if (!ct.contains("image")) throw IllegalStateException("URL did not return an image")
                active.inputStream.use { inp ->
                    FileOutputStream(dest).use { out ->
                        inp.copyTo(out)
                    }
                }
                if (dest.length() < 1024) {
                    dest.delete()
                    throw IllegalStateException("Empty image")
                }
                promise.resolve("file://${dest.absolutePath}")
            } catch (e: Exception) {
                promise.reject("WALLPAPER_DOWNLOAD_ERR", e.message, e)
            } finally {
                conn?.disconnect()
            }
        }
    }

    @ReactMethod
    fun pickLocalPhotos(promise: Promise) {
        val activity = DeskPanelHost.currentHost?.hostActivity()
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "MainActivity unavailable")
            return
        }
        pendingPhotoPromise = promise
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "image/*"
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        activity.startActivityForResult(intent, PHOTO_PICK_REQUEST)
    }

    @ReactMethod
    fun addListener(eventName: String) {
        attachStreamListener()
    }

    @ReactMethod
    fun removeListeners(count: Int) {
    }

    companion object {
        private const val PHOTO_PICK_REQUEST = 9182
        @Volatile private var pendingPhotoPromise: Promise? = null

        private fun photosDir(context: Context): File =
            File(context.filesDir, "standby_photos").apply { mkdirs() }

        fun handleActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
            if (requestCode != PHOTO_PICK_REQUEST) return
            val promise = pendingPhotoPromise ?: return
            pendingPhotoPromise = null
            if (resultCode != Activity.RESULT_OK || data == null) {
                promise.resolve("[]")
                return
            }
            val uris = mutableListOf<Uri>()
            data.clipData?.let { clip ->
                for (i in 0 until clip.itemCount) {
                    uris.add(clip.getItemAt(i).uri)
                }
            } ?: data.data?.let { uris.add(it) }

            Executors.newSingleThreadExecutor().execute {
                val outArr = JSONArray()
                val dir = photosDir(activity.applicationContext)
                for (u in uris) {
                    try {
                        val target = File(dir, "photo_${UUID.randomUUID().toString().take(8)}.jpg")
                        activity.contentResolver.openInputStream(u)?.use { inp ->
                            FileOutputStream(target).use { out -> inp.copyTo(out) }
                        }
                        if (target.exists() && target.length() > 1024) {
                            outArr.put("file://${target.absolutePath}")
                        } else {
                            target.delete()
                        }
                    } catch (_: Exception) {
                    }
                }
                promise.resolve(outArr.toString())
            }
        }
    }
}
