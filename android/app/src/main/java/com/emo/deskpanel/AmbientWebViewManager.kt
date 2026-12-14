package com.emo.deskpanel

import android.annotation.SuppressLint
import android.content.Context
import android.view.MotionEvent
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import org.json.JSONObject

/**
 * Fullscreen ambient media WebView container for Relax & Inspire ("Vibes") mode.
 * Supports YouTube IFrame ambient video streams (with nocookie base URL for reliable Android WebView
 * playback) and an offline WebAudio procedural soundscape engine (White/Pink/Brown/Rain/Ocean/Lofi).
 */
class AmbientWebViewManager : SimpleViewManager<AmbientWebViewManager.AmbientContainer>() {

    class AmbientContainer(context: Context) : FrameLayout(context) {
        var interactive: Boolean = false
        private var web: WebView? = null
        private var loadedSignature: String = ""
        private var currentMuted: Boolean = false
        private var currentPlaying: Boolean = true

        @SuppressLint("SetJavaScriptEnabled")
        private fun ensureWebView(): WebView {
            web?.let { return it }
            return WebView(context).apply {
                setBackgroundColor(0xFF000000.toInt())
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.mediaPlaybackRequiresUserGesture = false
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                settings.userAgentString =
                    "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
                isVerticalScrollBarEnabled = false
                isHorizontalScrollBarEnabled = false
                webChromeClient = WebChromeClient()
                webViewClient = WebViewClient()
                layoutParams = LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                this@AmbientContainer.addView(this)
                web = this
            }
        }

        override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
            // When Interactions toggle is OFF, prevent the WebView from swallowing taps/swipes
            return !interactive
        }

        override fun onTouchEvent(event: MotionEvent): Boolean {
            return if (interactive) super.onTouchEvent(event) else false
        }

        fun applyConfig(rawJson: String?) {
            if (rawJson.isNullOrBlank()) return
            val obj = runCatching { JSONObject(rawJson) }.getOrNull() ?: return
            val kind = obj.optString("kind", "audio")
            val videoId = obj.optString("videoId", "")
            val preset = obj.optString("audioPreset", "rain")
            val muted = obj.optBoolean("muted", false)
            val playing = obj.optBoolean("playing", true)
            interactive = obj.optBoolean("interactive", false)

            val w = ensureWebView()
            val sig = if (kind == "youtube") "yt:$videoId" else "au:$preset"
            if (sig != loadedSignature) {
                loadedSignature = sig
                currentMuted = muted
                currentPlaying = playing
                if (kind == "youtube" && videoId.isNotBlank()) {
                    val safeId = videoId.filter { it.isLetterOrDigit() || it == '-' || it == '_' }.take(20)
                    w.loadDataWithBaseURL(
                        "https://www.youtube-nocookie.com",
                        buildYoutubeHtml(safeId, muted, playing),
                        "text/html",
                        "utf-8",
                        null
                    )
                } else {
                    w.loadDataWithBaseURL(
                        "https://emo.standby.local",
                        buildAudioEngineHtml(preset, muted, playing),
                        "text/html",
                        "utf-8",
                        null
                    )
                }
                return
            }

            if (muted != currentMuted) {
                currentMuted = muted
                w.evaluateJavascript("window.__setMuted && window.__setMuted($muted)", null)
            }
            if (playing != currentPlaying) {
                currentPlaying = playing
                w.evaluateJavascript("window.__setPlaying && window.__setPlaying($playing)", null)
            }
        }

        fun dispose() {
            loadedSignature = ""
            web?.let { w ->
                runCatching { w.loadUrl("about:blank") }
                runCatching { w.onPause() }
                runCatching { removeView(w) }
                runCatching { w.destroy() }
            }
            web = null
        }

        private fun buildYoutubeHtml(videoId: String, muted: Boolean, playing: Boolean): String {
            val muteInt = if (muted) 1 else 0
            val autoInt = if (playing) 1 else 0
            return """
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
  .wrap { position: fixed; inset: 0; overflow: hidden; }
  iframe {
    position: absolute; top: 50%; left: 50%;
    width: 112vw; height: 112vh;
    min-width: 177.78vh; min-height: 56.25vw;
    transform: translate(-50%, -50%);
    border: 0;
  }
</style>
</head>
<body>
<div class="wrap"><div id="player"></div></div>
<script src="https://www.youtube.com/iframe_api"></script>
<script>
  var ytPlayer = null;
  var wantMuted = ${muted};
  var wantPlaying = ${playing};
  function onYouTubeIframeAPIReady() {
    ytPlayer = new YT.Player('player', {
      videoId: '$videoId',
      playerVars: {
        autoplay: $autoInt,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        loop: 1,
        modestbranding: 1,
        playlist: '$videoId',
        playsinline: 1,
        rel: 0,
        mute: $muteInt
      },
      events: {
        onReady: function(e) {
          if (wantMuted) e.target.mute(); else e.target.unMute();
          if (wantPlaying) e.target.playVideo(); else e.target.pauseVideo();
        },
        onStateChange: function(e) {
          if (e.data === YT.PlayerState.ENDED && wantPlaying) {
            e.target.playVideo();
          }
        }
      }
    });
  }
  window.__setMuted = function(m) {
    wantMuted = !!m;
    if (!ytPlayer || !ytPlayer.mute) return;
    if (wantMuted) ytPlayer.mute(); else ytPlayer.unMute();
  };
  window.__setPlaying = function(p) {
    wantPlaying = !!p;
    if (!ytPlayer || !ytPlayer.playVideo) return;
    if (wantPlaying) ytPlayer.playVideo(); else ytPlayer.pauseVideo();
  };
</script>
</body>
</html>
""".trimIndent()
        }

        private fun buildAudioEngineHtml(preset: String, muted: Boolean, playing: Boolean): String {
            return """
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no"/>
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #040508; overflow: hidden; }
  canvas { display: block; width: 100%; height: 100%; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
  const PRESET = ${JSONObject.quote(preset)};
  let wantMuted = ${muted};
  let wantPlaying = ${playing};

  // Particle visuals (rain streaks / warm embers / stars / ocean waves)
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;
  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  window.addEventListener('resize', resize); resize();

  const pts = Array.from({ length: 65 }, () => ({
    x: Math.random(), y: Math.random(),
    v: 0.25 + Math.random() * 0.75,
    r: 1 + Math.random() * 2.5,
    a: 0.15 + Math.random() * 0.6
  }));

  function draw() {
    ctx.fillStyle = PRESET === 'rain' ? 'rgba(6, 10, 22, 0.28)'
      : PRESET === 'brown' ? 'rgba(18, 11, 5, 0.25)'
      : PRESET === 'pink' ? 'rgba(18, 8, 16, 0.25)'
      : PRESET === 'ocean' ? 'rgba(4, 14, 24, 0.22)'
      : 'rgba(6, 7, 12, 0.25)';
    ctx.fillRect(0, 0, W, H);
    pts.forEach(p => {
      const x = p.x * W, y = p.y * H;
      if (PRESET === 'rain') {
        ctx.strokeStyle = 'rgba(125, 185, 255, ' + p.a + ')';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 1, y + 14 * p.v); ctx.stroke();
        p.y += 0.012 * p.v; if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
      } else if (PRESET === 'brown') {
        ctx.fillStyle = 'rgba(255, 175, 92, ' + p.a + ')';
        ctx.beginPath(); ctx.arc(x, y, p.r * 2.2, 0, Math.PI * 2); ctx.fill();
        p.y -= 0.0012 * p.v; p.x += Math.sin(Date.now() * 0.001 + p.r) * 0.0005;
        if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
      } else if (PRESET === 'ocean') {
        ctx.fillStyle = 'rgba(86, 204, 242, ' + (p.a * 0.55) + ')';
        ctx.beginPath(); ctx.arc(x, H * 0.55 + Math.sin(p.x * 8 + Date.now() * 0.0015) * 40 * p.v, p.r * 1.4, 0, Math.PI * 2); ctx.fill();
        p.x += 0.0008 * p.v; if (p.x > 1.05) p.x = -0.05;
      } else {
        ctx.fillStyle = PRESET === 'pink' ? 'rgba(232, 160, 210, ' + p.a + ')' : 'rgba(210, 224, 255, ' + p.a + ')';
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill();
        p.y += 0.0004 * p.v; if (p.y > 1.02) { p.y = -0.02; p.x = Math.random(); }
      }
    });
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  // Offline WebAudio Synthesizer
  let ac = null, master = null, started = false;
  function ensureAudio() {
    if (started) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      ac = new Ctx();
      master = ac.createGain();
      master.gain.value = (wantMuted || !wantPlaying) ? 0 : 0.35;
      master.connect(ac.destination);

      const len = ac.sampleRate * 4;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const out = buf.getChannelData(0);
      let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0,lastOut=0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (PRESET === 'brown') {
          out[i] = (lastOut + (0.02 * w)) / 1.02; lastOut = out[i]; out[i] *= 3.0;
        } else if (PRESET === 'pink' || PRESET === 'rain' || PRESET === 'ocean') {
          b0 = 0.99886*b0 + w*0.0555179; b1 = 0.99332*b1 + w*0.0750759;
          b2 = 0.96900*b2 + w*0.1538520; b3 = 0.86650*b3 + w*0.3104856;
          b4 = 0.55000*b4 + w*0.5329522; b5 = -0.7616*b5 - w*0.0168980;
          out[i] = (b0+b1+b2+b3+b4+b5+b6+w*0.5362)*0.08; b6 = w*0.115926;
        } else {
          out[i] = w * 0.18;
        }
      }
      const src = ac.createBufferSource();
      src.buffer = buf; src.loop = true;

      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = PRESET === 'rain' ? 2400 : PRESET === 'ocean' ? 950 : PRESET === 'brown' ? 480 : PRESET === 'pink' ? 1400 : 3200;

      if (PRESET === 'ocean') {
        const lfo = ac.createOscillator();
        const lfoGain = ac.createGain();
        lfo.frequency.value = 0.11;
        lfoGain.gain.value = 500;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
      }

      src.connect(filter);
      filter.connect(master);
      src.start();
      started = true;
    } catch (_) {}
  }

  function syncAudio() {
    if (!started) ensureAudio();
    if (ac && ac.state === 'suspended' && wantPlaying) ac.resume();
    if (master && ac) master.gain.setTargetAtTime((wantMuted || !wantPlaying) ? 0 : 0.35, ac.currentTime, 0.15);
  }
  ensureAudio();
  window.__setMuted = function(m) { wantMuted = !!m; syncAudio(); };
  window.__setPlaying = function(p) { wantPlaying = !!p; syncAudio(); };
</script>
</body>
</html>
""".trimIndent()
        }
    }

    override fun getName(): String = "AmbientVideoView"

    override fun createViewInstance(reactContext: ThemedReactContext): AmbientContainer =
        AmbientContainer(reactContext)

    @ReactProp(name = "sourceConfig")
    fun setSourceConfig(view: AmbientContainer, sourceConfig: String?) {
        view.applyConfig(sourceConfig)
    }

    override fun onDropViewInstance(view: AmbientContainer) {
        view.dispose()
        super.onDropViewInstance(view)
    }
}
