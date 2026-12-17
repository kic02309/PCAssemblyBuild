package kr.pcab.inv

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
 * Inven · 재고조사 (따로 설치하는 작은 앱) — 조립QC의 InvActivity 와 같은 화면 + 업무데이터 '부품 미회수 수량' 받기
 * 컴퓨존 모바일 재고조사를 열고, 그 위에 편한 입력 화면(cz_inv.js)을 덧댐.
 *  - 미회수 : 업무데이터 서버의 읽기 전용 통로(inv_pre · 상품코드 · 구역 · 수량만)에서 받아 cz_inv.js 앞에 window.__pcabInvSrv 로 넣음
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
        // 업무데이터 서버 (index.html 의 SB_URL · 공개용 publishable 키와 같음 — 비밀 아님) · 읽기 전용 함수 inv_pre 만 부름
        private const val PRE_URL = "https://yadjslslmprglcquyets.supabase.co/rest/v1/rpc/inv_pre"
        private const val PRE_KEY = "sb_publishable_5LoR30TsduFp6ivEaKNkXg_58Vbm2ur"
        fun allowed(u: Uri?): Boolean {
            if (u == null) return false
            val h = (u.host ?: return false).lowercase()
            return u.scheme == "https" && (h == "compuzone.co.kr" || h.endsWith(".compuzone.co.kr"))
        }
    }

    private lateinit var web: WebView
    private val io = Executors.newSingleThreadExecutor()
    private val ui = Handler(Looper.getMainLooper())
    private var js: String? = null      // 덧대는 화면 (못 받으면 "" = 컴퓨존 원래 화면)
    @Volatile private var pre: String = "null"   // 업무데이터 미회수 JSON (못 받으면 null → 폰에 있는 값만)
    private var waiting = false
    private lateinit var title: TextView
    private var leftAt = 0L   // 1.0.2 : 앱을 나갔다가 돌아오면 (2분 넘게) 화면 파일을 새로 받음         // 페이지가 먼저 끝나서 js 를 기다리는 중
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
        title = TextView(this).apply { text = "Inven · 재고조사"; setTextColor(Color.parseColor("#F4F4F5")); textSize = 15f; setPadding(dp(12f), dp(12f), dp(12f), dp(12f)) }
        bar.addView(title, LinearLayout.LayoutParams(wrap, wrap))
        bar.addView(TextView(this), LinearLayout.LayoutParams(0, wrap, 1f))
        bar.addView(barBtn("↻") { reload() }, LinearLayout.LayoutParams(wrap, wrap))   // 보던 구역은 화면이 기억함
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
                if (allowed(u)) return false
                val h = (u.host ?: "").lowercase()
                if (u.scheme == "http" && (h == "compuzone.co.kr" || h.endsWith(".compuzone.co.kr"))) { view.loadUrl(u.buildUpon().scheme("https").build().toString()); return true }
                toast("컴퓨존 화면만 열 수 있어요")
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
                // 입력 화면 → 보던 구역 목록 · 목록 → 앱 닫기 · 컴퓨존 원래 화면 → 이전 쪽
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
        loadPre()
        loadJs()
        web.loadUrl(START)
    }

    /** 1.0.2 : ↻ · 돌아왔을 때 — 미회수 · 화면 파일(cz_inv.js)을 다시 받은 뒤 지금 쪽을 다시 엶 */
    private fun reload() {
        js = null; waiting = false
        loadPre(); loadJs()
        val u = web.url
        web.loadUrl(if (u != null && allowed(Uri.parse(u))) u else START)
    }

    override fun onStop() { leftAt = System.currentTimeMillis(); super.onStop() }
    override fun onRestart() { super.onRestart(); if (leftAt > 0 && System.currentTimeMillis() - leftAt > 120000) reload() }

    private fun inject() {
        val code = js
        if (!target(web.url) || code == "") { ui.removeCallbacks(show); show.run(); return }
        if (code == null) { waiting = true; return }
        web.evaluateJavascript("window.__pcabInvApp=1;window.__pcabInvSrv=$pre;\n$code") { ui.removeCallbacks(show); show.run() }
    }

    /** 최신 화면을 받고, 안 되면 지난번에 받은 것 · 그것도 없으면 컴퓨존 원래 화면 */
    private fun loadJs() {
        io.execute {
            val f = File(filesDir, JS_FILE)
            val ok = { s: String? -> s != null && s.length in 1000..300000 && s.contains(JS_MARK) }
            val got = try {
                val c = URL(JS_URL + "?t=" + System.currentTimeMillis()).openConnection() as HttpURLConnection
                c.connectTimeout = 8000; c.readTimeout = 8000; c.useCaches = false
                c.setRequestProperty("Cache-Control", "no-cache")
                try { if (c.responseCode == 200) c.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() } else null } finally { c.disconnect() }
            } catch (_: Throwable) { null }
            val use = if (ok(got)) { try { f.writeText(got!!) } catch (_: Throwable) {}; got!! }
            else { val old = try { if (f.exists()) f.readText() else null } catch (_: Throwable) { null }; if (ok(old)) old!! else "" }
            ui.post {
                if (isFinishing || isDestroyed) return@post
                js = use
                // 1.0.2 : 받은 화면 버전을 위 줄에 표시 (예: Inven · v36.12) · 못 받아 지난 것을 쓰면 '(지난 화면)'
                val ver = Regex("\\(v(\\d+\\.\\d+)").find(use.take(200))?.groupValues?.get(1)
                title.text = "Inven" + (if (ver != null) " · v$ver" else "") + (if (!ok(got) && use.isNotEmpty()) " (지난 화면)" else "")
                if (use.isEmpty()) toast("편한 화면을 받지 못해 컴퓨존 원래 화면으로 열어요")
                if (waiting || use.isEmpty()) { waiting = false; inject() }
            }
        }
    }

    /** 업무데이터 '부품 미회수 수량' (가장 최근 날짜) — {d, rows:[[상품코드, 구역, 수량]]} · 형식이 다르면 버림 */
    private fun loadPre() {
        io.execute {
            val got = try {
                val c = URL(PRE_URL).openConnection() as HttpURLConnection
                c.connectTimeout = 5000; c.readTimeout = 5000; c.useCaches = false
                c.requestMethod = "POST"; c.doOutput = true
                c.setRequestProperty("apikey", PRE_KEY); c.setRequestProperty("Content-Type", "application/json")
                c.outputStream.use { it.write("{}".toByteArray()) }
                try { if (c.responseCode == 200) c.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() } else null } finally { c.disconnect() }
            } catch (_: Throwable) { null }
            val ok = got != null && got.length < 200000 && try { val o = org.json.JSONObject(got); o.optString("d").matches(Regex("\\d{4}-\\d{2}-\\d{2}")) && o.optJSONArray("rows") != null } catch (_: Throwable) { false }
            if (ok) pre = org.json.JSONObject(got!!).toString()   // 다시 만들어 넣음 (그대로 끼워 넣지 않음)
        }
    }

    override fun onPause() { try { CookieManager.getInstance().flush() } catch (_: Throwable) {}; super.onPause() }
    override fun onDestroy() { ui.removeCallbacksAndMessages(null); io.shutdown(); try { web.destroy() } catch (_: Throwable) {}; super.onDestroy() }
}
