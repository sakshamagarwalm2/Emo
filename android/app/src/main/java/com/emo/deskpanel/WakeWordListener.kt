package com.emo.deskpanel

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONObject
import org.vosk.Model
import org.vosk.Recognizer
import org.vosk.android.RecognitionListener
import org.vosk.android.SpeechService
import org.vosk.android.StorageService
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.Locale
import kotlin.math.sqrt

/**
 * 100% silent offline hybrid voice pipeline:
 * 1) Indian-English Vosk wake-word standby ("Hello Emo" / "OK Emo") with zero Google chimes.
 * 2) Once activated, records 16kHz PCM audio with RMS VAD (waits for 2.2s of silence after
 *    speech ends) and writes a WAV file for multilingual OpenAI Whisper (Indian English /
 *    Hinglish / Hindi) transcription via whisper.rn.
 */
class WakeWordListener(
    private val activity: Activity,
    private val onEvent: (type: String, active: Boolean, text: String?) -> Unit
) : RecognitionListener {

    private val handler = Handler(Looper.getMainLooper())
    private var model: Model? = null
    private var modelLoading = false
    private var speechService: SpeechService? = null

    @Volatile private var enabled = false
    @Volatile private var resumed = false
    @Volatile private var activeListening = false
    @Volatile private var capturingAudio = false
    private var captureThread: Thread? = null
    private var wakeSeenInCurrentUtterance = false
    private var lastGreetingAt = 0L

    private val greetingOnlyRegex = Regex(
        """(?:^|\s)(hello|helo|halo|ok|okay|o\s+k|o\s+k\s+e|hey|hi|hlo)$"""
    )

    private val followUpEmoRegex = Regex(
        """^\s*(?:emo|imo|imu|emu|elmo|emma|email|e\s*mail|m\s+o|momo|more|mo)\b"""
    )

    private val wakeRegex = Regex(
        """\b(hello|helo|halo|ok|okay|o\s+k|o\s+k\s+e|hey|hi|hlo)\s+(?:(?:e|i|a|im|em|el|al|am)\s*(?:mo|more|ma|mail|mull|mil|mu|mow|me|momo|o)|he\b|e\b|ee\b|mo|more|ma|mow|momo|imo|imu|emu|elmo|emma|email|memo|ammo|m\s+o)\b"""
    )

    private val wakePhrases = listOf(
        "hello emo", "ok emo", "okay emo", "hey emo", "hi emo", "helo emo",
        "hello imo", "ok imo", "okay imo", "hey imo", "hi imo",
        "hello emu", "ok emu", "okay emu", "hey emu", "hi emu",
        "hello elmo", "ok elmo", "okay elmo", "hey elmo", "hi elmo",
        "hello emma", "ok emma", "okay emma", "hey emma",
        "hello email", "ok email", "okay email", "hey email",
        "hello e mail", "ok e mail", "okay e mail", "hey e mail",
        "hello memo", "ok memo", "okay memo", "hey memo",
        "hello ammo", "ok ammo", "okay ammo", "hey ammo",
        "hello i'm oh", "ok i'm oh", "okay i'm oh", "hey i'm oh",
        "okay he", "hello he", "o k emo", "o k e mo", "o k e more"
    )

    fun hasAudioPermission(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
        return activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    }

    fun start() {
        handler.post {
            enabled = true
            if (!hasAudioPermission()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    activity.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), PERMISSION_REQUEST)
                }
                return@post
            }
            if (!capturingAudio) ensureModelAndStart()
        }
    }

    fun stop() {
        handler.post {
            enabled = false
            stopActiveCapture()
            stopService()
            if (activeListening) {
                activeListening = false
                onEvent("state", false, null)
            }
        }
    }

    fun resumeStandby() {
        handler.post {
            if (!enabled || !resumed || capturingAudio) return@post
            if (activeListening) {
                activeListening = false
                onEvent("state", false, null)
            }
            ensureModelAndStart()
        }
    }

    fun triggerManualActive() {
        handler.post {
            if (!hasAudioPermission()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    activity.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), PERMISSION_REQUEST)
                }
                return@post
            }
            enabled = true
            enterActiveCapture()
        }
    }

    fun onResume() {
        handler.post {
            resumed = true
            if (enabled && hasAudioPermission() && !capturingAudio) {
                ensureModelAndStart()
            }
        }
    }

    fun onPause() {
        handler.post {
            resumed = false
            stopActiveCapture()
            stopService()
            if (activeListening) {
                activeListening = false
                onEvent("state", false, null)
            }
        }
    }

    fun onDestroy() {
        handler.post {
            enabled = false
            resumed = false
            stopActiveCapture()
            stopService()
            runCatching { model?.close() }
            model = null
        }
    }

    fun onPermissionResult(requestCode: Int, granted: Boolean) {
        if (requestCode != PERMISSION_REQUEST) return
        if (granted && enabled && resumed && !capturingAudio) {
            handler.post { ensureModelAndStart() }
        }
    }

    private fun ensureModelAndStart() {
        if (!enabled || !resumed || capturingAudio) return
        if (speechService != null) return

        val readyModel = model
        if (readyModel != null) {
            startService(readyModel)
            return
        }

        if (modelLoading) return
        modelLoading = true
        StorageService.unpack(
            activity.applicationContext,
            "model-en-in",
            "vosk-model-en-in",
            { loaded ->
                handler.post {
                    modelLoading = false
                    model = loaded
                    if (enabled && resumed && hasAudioPermission() && !capturingAudio) {
                        startService(loaded)
                    }
                }
            },
            { err ->
                handler.post {
                    modelLoading = false
                    Log.e(TAG, "Failed to unpack Indian English Vosk model", err)
                }
            }
        )
    }

    private fun startService(readyModel: Model) {
        if (speechService != null || capturingAudio) return
        try {
            val recognizer = Recognizer(readyModel, SAMPLE_RATE.toFloat())
            val svc = SpeechService(recognizer, SAMPLE_RATE.toFloat())
            speechService = svc
            svc.startListening(this)
            Log.i(TAG, "Silent Indian-English Vosk wake-word listener started")
        } catch (e: IOException) {
            Log.e(TAG, "Failed to start Vosk SpeechService", e)
        }
    }

    private fun stopService() {
        val svc = speechService ?: return
        speechService = null
        runCatching { svc.stop() }
        runCatching { svc.shutdown() }
    }

    private fun enterActiveCapture() {
        if (capturingAudio) return
        stopService()
        wakeSeenInCurrentUtterance = false
        capturingAudio = true
        activeListening = true
        onEvent("wake", true, null)

        val worker = Thread({
            recordUtteranceForWhisper()
        }, "emo-whisper-capture").apply { isDaemon = true }
        captureThread = worker
        worker.start()
    }

    private fun stopActiveCapture() {
        capturingAudio = false
        captureThread?.interrupt()
        captureThread = null
    }

    private fun recordUtteranceForWhisper() {
        val minBuf = AudioRecord.getMinBufferSize(
            SAMPLE_RATE,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(SAMPLE_RATE / 2)

        val recorder = try {
            AudioRecord(
                MediaRecorder.AudioSource.VOICE_RECOGNITION,
                SAMPLE_RATE,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                minBuf * 2
            )
        } catch (e: Exception) {
            Log.e(TAG, "AudioRecord init failed", e)
            handler.post {
                capturingAudio = false
                activeListening = false
                onEvent("state", false, null)
                ensureModelAndStart()
            }
            return
        }

        if (recorder.state != AudioRecord.STATE_INITIALIZED) {
            recorder.release()
            handler.post {
                capturingAudio = false
                activeListening = false
                onEvent("state", false, null)
                ensureModelAndStart()
            }
            return
        }

        val pcmOut = ByteArrayOutputStream()
        val buf = ShortArray(1600) // 100ms chunks at 16kHz
        val startMs = System.currentTimeMillis()
        var speechDetected = false
        var lastSpeechMs = startMs

        try {
            recorder.startRecording()
            while (capturingAudio && enabled && resumed) {
                val read = recorder.read(buf, 0, buf.size)
                if (read <= 0) continue

                var sumSq = 0.0
                for (i in 0 until read) {
                    val sample = buf[i].toDouble()
                    sumSq += sample * sample
                    pcmOut.write(buf[i].toInt() and 0xFF)
                    pcmOut.write((buf[i].toInt() shr 8) and 0xFF)
                }
                val rms = sqrt(sumSq / read)
                val now = System.currentTimeMillis()
                if (rms >= VAD_RMS_THRESHOLD) {
                    speechDetected = true
                    lastSpeechMs = now
                }

                val elapsed = now - startMs
                val silenceSinceSpeech = now - lastSpeechMs
                if (speechDetected && silenceSinceSpeech >= POST_SPEECH_SILENCE_MS) {
                    break
                }
                if (!speechDetected && elapsed >= INITIAL_SILENCE_TIMEOUT_MS) {
                    break
                }
                if (elapsed >= MAX_ACTIVE_WINDOW_MS) {
                    break
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "Audio capture stopped: ${e.message}")
        } finally {
            runCatching { recorder.stop() }
            runCatching { recorder.release() }
        }

        val pcmBytes = pcmOut.toByteArray()
        val wavFile = File(activity.cacheDir, "emo_utterance.wav")
        val hasAudio = speechDetected && pcmBytes.size > SAMPLE_RATE // > 0.5s

        if (hasAudio) {
            writeWav(wavFile, pcmBytes, SAMPLE_RATE)
        }

        handler.post {
            capturingAudio = false
            activeListening = false
            if (hasAudio && enabled && resumed) {
                Log.i(TAG, "Captured ${pcmBytes.size / (SAMPLE_RATE * 2.0)}s audio for Whisper: ${wavFile.absolutePath}")
                onEvent("audio_ready", false, wavFile.absolutePath)
            } else {
                onEvent("state", false, null)
                ensureModelAndStart()
            }
        }
    }

    private fun writeWav(outFile: File, pcmData: ByteArray, sampleRate: Int) {
        val totalAudioLen = pcmData.size
        val totalDataLen = totalAudioLen + 36
        val byteRate = sampleRate * 2
        val header = ByteArray(44)
        header[0] = 'R'.code.toByte(); header[1] = 'I'.code.toByte(); header[2] = 'F'.code.toByte(); header[3] = 'F'.code.toByte()
        header[4] = (totalDataLen and 0xff).toByte()
        header[5] = ((totalDataLen shr 8) and 0xff).toByte()
        header[6] = ((totalDataLen shr 16) and 0xff).toByte()
        header[7] = ((totalDataLen shr 24) and 0xff).toByte()
        header[8] = 'W'.code.toByte(); header[9] = 'A'.code.toByte(); header[10] = 'V'.code.toByte(); header[11] = 'E'.code.toByte()
        header[12] = 'f'.code.toByte(); header[13] = 'm'.code.toByte(); header[14] = 't'.code.toByte(); header[15] = ' '.code.toByte()
        header[16] = 16; header[17] = 0; header[18] = 0; header[19] = 0
        header[20] = 1; header[21] = 0
        header[22] = 1; header[23] = 0
        header[24] = (sampleRate and 0xff).toByte()
        header[25] = ((sampleRate shr 8) and 0xff).toByte()
        header[26] = ((sampleRate shr 16) and 0xff).toByte()
        header[27] = ((sampleRate shr 24) and 0xff).toByte()
        header[28] = (byteRate and 0xff).toByte()
        header[29] = ((byteRate shr 8) and 0xff).toByte()
        header[30] = ((byteRate shr 16) and 0xff).toByte()
        header[31] = ((byteRate shr 24) and 0xff).toByte()
        header[32] = 2; header[33] = 0
        header[34] = 16; header[35] = 0
        header[36] = 'd'.code.toByte(); header[37] = 'a'.code.toByte(); header[38] = 't'.code.toByte(); header[39] = 'a'.code.toByte()
        header[40] = (totalAudioLen and 0xff).toByte()
        header[41] = ((totalAudioLen shr 8) and 0xff).toByte()
        header[42] = ((totalAudioLen shr 16) and 0xff).toByte()
        header[43] = ((totalAudioLen shr 24) and 0xff).toByte()

        FileOutputStream(outFile).use { fos ->
            fos.write(header)
            fos.write(pcmData)
        }
    }

    override fun onPartialResult(hypothesis: String?) {
        if (capturingAudio) return
        val partial = parseField(hypothesis, "partial")
        if (partial.isEmpty()) return
        Log.i(TAG, "partial: $partial")
        val lower = partial.lowercase(Locale.ROOT).trim()
        if (!wakeSeenInCurrentUtterance && matchesWakePhrase(lower)) {
            wakeSeenInCurrentUtterance = true
            lastGreetingAt = 0L
            handler.post { enterActiveCapture() }
        }
    }

    override fun onResult(hypothesis: String?) {
        if (capturingAudio) return
        val text = parseField(hypothesis, "text")
        if (text.isEmpty()) return
        Log.i(TAG, "result: $text")
        val lower = text.lowercase(Locale.ROOT).trim()
        wakeSeenInCurrentUtterance = false
        if (matchesWakePhrase(lower)) {
            lastGreetingAt = 0L
            handler.post { enterActiveCapture() }
        } else if (greetingOnlyRegex.containsMatchIn(lower)) {
            lastGreetingAt = System.currentTimeMillis()
        } else {
            lastGreetingAt = 0L
        }
    }

    override fun onFinalResult(hypothesis: String?) {
        onResult(hypothesis)
    }

    override fun onError(exception: Exception?) {
        Log.w(TAG, "Vosk listener error: ${exception?.message}")
        handler.post {
            stopService()
            if (enabled && resumed && hasAudioPermission() && !capturingAudio) {
                handler.postDelayed({ ensureModelAndStart() }, 1000L)
            }
        }
    }

    override fun onTimeout() {}

    private fun parseField(jsonStr: String?, key: String): String {
        if (jsonStr.isNullOrBlank()) return ""
        return try {
            JSONObject(jsonStr).optString(key, "").trim()
        } catch (_: Exception) {
            ""
        }
    }

    private fun matchesWakePhrase(lower: String): Boolean {
        if (wakePhrases.any { lower.contains(it) } || wakeRegex.containsMatchIn(lower)) {
            return true
        }
        val withinWindow = (System.currentTimeMillis() - lastGreetingAt) <= 1800L
        return withinWindow && followUpEmoRegex.containsMatchIn(lower)
    }

    companion object {
        private const val TAG = "EMOWakeWord"
        const val PERMISSION_REQUEST = 4102
        private const val SAMPLE_RATE = 16000
        private const val VAD_RMS_THRESHOLD = 450.0
        private const val POST_SPEECH_SILENCE_MS = 2200L
        private const val INITIAL_SILENCE_TIMEOUT_MS = 7000L
        private const val MAX_ACTIVE_WINDOW_MS = 20_000L
    }
}
