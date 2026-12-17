package kr.pcab.cam

import android.annotation.SuppressLint
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * 컴퓨존 모바일 재고조사를 조립QC 안에서 열고, 그 위에 편한 입력 화면(cz_inv.js)을 덧댐.
 *  - 페이지는 컴퓨존 웹 그대로 (로그인은 사원 본인이 이 화면에서 직접 · 앱은 비밀번호를 저장하지 않음)
 *  - 덧대는 화면은 웹(cz_inv.js)에서 켤 때마다 받아 옴 → 모양·문구 수정은 APK 없이 반영
 *  - 저장은 사원이 누를 때만, 컴퓨존 [저장] 버튼을 그대로 누름
 *  - compuzone.co.kr 이외 주소는 열지 않고, 덧대는 화면은 m.compuzone.co.kr/s_manager/ 에만 넣음
 */
class InvActivity : AppCompatActivity() {

    companion object {
        private const val START = "https://m.compuzone.co.kr/s_manager/assemble_main.htm"
        private const val JS_URL = "https://kic02309.github.io/PCAssemblyBuild/cz_inv.js"
        private const val JS_MARK = "PCAB-INV"
        private const val JS_FILE = "cz_inv.js"
    }

    private lateinit var web: WebView
    private val io = Executors.newSingleThreadExecutor()
    private val ui = Handler(Looper.getMainLooper())
    private var js: String? = null      // 덧대는 화면 (못 받으면 "" = 컴퓨존 원래 화면)
    private var waiting = false         // 페이지가 먼저 끝나서 js 를 기다리는 중
    private val show = Runnable { web.alpha = 1f }

    private fun dp(v: Float): Int = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics).toInt()
    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_SHORT).show()

    private fun target(url: String?): Boolean {
        val u = Uri.parse(url ?: return false)
        return u.scheme == "https" && u.host == "m.compuzone.co.kr" && (u.path ?: "").startsWith("/s_manager/")
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val dark = Color.parseColor("#18181B")
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(dark) }
        val bar = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(4f), 0, dp(4f), 0) }
        fun barBtn(t: String, onClick: () -> Unit) = TextView(this).apply {
            text = t; setTextColor(Color.parseColor("#F4F4F5")); textSize = 15f; setPadding(dp(12f), dp(12f), dp(12f), dp(12f))
            isClickable = true; setOnClickListener { onClick() }
        }
        val wrap = ViewGroup.LayoutParams.WRAP_CONTENT
        val match = ViewGroup.LayoutParams.MATCH_PARENT
        bar.addView(barBtn("← 조립QC") { finish() }, LinearLayout.LayoutParams(wrap, wrap))
        bar.addView(TextView(this), LinearLayout.LayoutParams(0, wrap, 1f))
        bar.addView(barBtn("↻") { web.loadUrl(START) }, LinearLayout.LayoutParams(wrap, wrap))   // 보던 구역은 화면이 기억함
        web = WebView(this).apply { setBackgroundColor(dark) }
        root.addView(bar, LinearLayout.LayoutParams(match, wrap))
        root.addView(web, LinearLayout.LayoutParams(match, 0, 1f))
        setContentView(root)

        CookieManager.getInstance().setAcceptCookie(true)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            allowFileAccess = false
            allowContentAccess = false
        }
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                if (CzActivity.allowed(u)) return false
                val h = (u.host ?: "").lowercase()
                if (u.scheme == "http" && (h == "compuzone.co.kr" || h.endsWith(".compuzone.co.kr"))) { view.loadUrl(u.buildUpon().scheme("https").build().toString()); return true }
                toast("조립QC에서는 컴퓨존 화면만 열 수 있어요")
                return true
            }
            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                waiting = false
                ui.removeCallbacks(show)
                if (target(url) && js != "") { view.alpha = 0f; ui.postDelayed(show, 8000) }   // 원래 화면이 잠깐 비치지 않게 (늦어도 8초 뒤엔 보임)
            }
            override fun onPageFinished(view: WebView, url: String?) { inject() }
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                // 입력 화면 → 보던 구역 목록 · 목록 → 조립QC · 컴퓨존 원래 화면 → 이전 쪽
                web.evaluateJavascript("(window.__pcabInvBack&&window.__pcabInvBack())||'web'") { r ->
                    when {
                        r != null && r.contains("stay") -> {}
                        r != null && r.contains("exit") -> finish()
                        web.canGoBack() -> web.goBack()
                        else -> finish()
                    }
                }
            }
        })
        loadJs()
        web.loadUrl(START)
    }

    private fun inject() {
        val code = js
        if (!target(web.url) || code == "") { ui.removeCallbacks(show); show.run(); return }
        if (code == null) { waiting = true; return }
        web.evaluateJavascript(code) { ui.removeCallbacks(show); show.run() }
    }

    /** 최신 화면을 받고, 안 되면 지난번에 받은 것 · 그것도 없으면 컴퓨존 원래 화면 */
    private fun loadJs() {
        io.execute {
            val f = File(filesDir, JS_FILE)
            val ok = { s: String? -> s != null && s.length in 1000..300000 && s.contains(JS_MARK) }
            val got = try {
                val c = URL(JS_URL + "?t=" + System.currentTimeMillis()).openConnection() as HttpURLConnection
                c.connectTimeout = 5000; c.readTimeout = 5000; c.useCaches = false
                try { if (c.responseCode == 200) c.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() } else null } finally { c.disconnect() }
            } catch (_: Throwable) { null }
            val use = if (ok(got)) { try { f.writeText(got!!) } catch (_: Throwable) {}; got!! }
            else { val old = try { if (f.exists()) f.readText() else null } catch (_: Throwable) { null }; if (ok(old)) old!! else "" }
            ui.post {
                if (isFinishing || isDestroyed) return@post
                js = use
                if (use.isEmpty()) toast("편한 화면을 받지 못해 컴퓨존 원래 화면으로 열어요")
                if (waiting || use.isEmpty()) { waiting = false; inject() }
            }
        }
    }

    override fun onPause() { try { CookieManager.getInstance().flush() } catch (_: Throwable) {}; super.onPause() }
    override fun onDestroy() { ui.removeCallbacksAndMessages(null); io.shutdown(); try { web.destroy() } catch (_: Throwable) {}; super.onDestroy() }
}
