package kr.pcab.cam

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.util.Size
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.GridLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * v1.0.10 : 컴퓨존 '조립완료 사진 업로드' 페이지를 조립QC 안에서 열기.
 *  - 페이지는 컴퓨존 웹 그대로 (로그인은 사원 본인이 이 화면에서 직접 · 앱은 비밀번호를 저장하지 않음, 컴퓨존 쿠키만 유지)
 *  - [사진 등록하기]로 파일 선택이 열리면 → 화면 주소의 OrderNo 로 Pictures/조립검수 에서 '주문번호-…' 사진을 찾아 미리 골라 보여줌
 *  - 등록(= 고객 알림톡)은 앱이 누르지 않음. 사원이 확인하고 직접 누름
 *  - compuzone.co.kr 이외 주소는 이 화면에서 열지 않음
 * v1.0.17 : 목록·주문 화면 위에 보기 좋은 화면(cz_up.js, A·B·C 중 검수 설정에서 고름)을 덧댐
 *  - cz_up.js 는 웹에서 켤 때마다 받아 옴 → 모양 수정은 APK 없이 · 못 받으면 컴퓨존 원래 화면
 *  - 덧댄 화면의 [등록]도 컴퓨존 [등록] 버튼을 그대로 누름 (요청을 따로 만들지 않음)
 */
class CzActivity : AppCompatActivity() {

    companion object {
        const val LIST_URL = "https://m.compuzone.co.kr/s_manager/assemble_upload_list.htm"
        const val EXTRA_ORDER = "order"
        private const val PREF = "cz"
        private const val KEY_MARKS = "marks"
        private const val KEY_REGS = "regs"
        private const val KEY_SKIN = "skin"
        private const val JS_URL = "https://kic02309.github.io/PCAssemblyBuild/cz_up.js"
        private const val JS_MARK = "PCAB-UP"
        private const val JS_FILE = "cz_up.js"

        /** 덧대는 화면 모양 A · B · C · off(컴퓨존 원래 화면) — 기본 A */
        fun skin(ctx: Context): String = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KEY_SKIN, "A").let { if (it == "A" || it == "B" || it == "C" || it == "off") it else "A" }
        fun setSkin(ctx: Context, v: String) { if (v == "A" || v == "B" || v == "C" || v == "off") ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KEY_SKIN, v).apply() }

        /** 덧댄 화면에서 [등록]을 누른 주문 {주문번호: 시각(ms)} — 등록 성공 여부는 컴퓨존 응답을 따로 확인하지 않음 */
        fun regs(ctx: Context): JSONObject = try {
            JSONObject(ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KEY_REGS, "{}") ?: "{}")
        } catch (_: Throwable) { JSONObject() }
        fun reg(ctx: Context, order: String) {
            if (!Regex("^\\d{6,10}$").matches(order)) return
            val m = regs(ctx); m.put(order, System.currentTimeMillis())
            if (m.length() > 600) { val keys = m.keys().asSequence().toList().sortedBy { m.optLong(it) }; keys.take(m.length() - 500).forEach { m.remove(it) } }
            ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KEY_REGS, m.toString()).apply()
        }

        fun allowed(u: Uri?): Boolean {
            if (u == null) return false
            val h = (u.host ?: return false).lowercase()
            return u.scheme == "https" && (h == "compuzone.co.kr" || h.endsWith(".compuzone.co.kr"))
        }

        /** 주소에서 OrderNo (숫자만) */
        fun orderOf(url: String?): String {
            if (url.isNullOrBlank()) return ""
            return try {
                val u = Uri.parse(url)
                val v = u.queryParameterNames.firstOrNull { it.equals("OrderNo", true) }?.let { u.getQueryParameter(it) } ?: ""
                if (Regex("^\\d{6,10}$").matches(v)) v else ""
            } catch (_: Throwable) { "" }
        }

        /** 컴퓨존에 사진을 넣은 주문 {주문번호: 넣은 시각(ms)} — '넣기'를 누른 시점 기준 (등록 성공 여부는 모름) */
        fun marks(ctx: Context): JSONObject = try {
            JSONObject(ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KEY_MARKS, "{}") ?: "{}")
        } catch (_: Throwable) { JSONObject() }

        fun mark(ctx: Context, order: String) {
            if (order.isBlank()) return
            val m = marks(ctx); m.put(order, System.currentTimeMillis())
            if (m.length() > 600) {   // 오래된 것부터 정리
                val keys = m.keys().asSequence().toList().sortedBy { m.optLong(it) }
                keys.take(m.length() - 500).forEach { m.remove(it) }
            }
            ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString(KEY_MARKS, m.toString()).apply()
        }
    }

    private lateinit var web: WebView
    private lateinit var titleView: TextView
    private var hint = ""   // 조립QC에서 누른 주문 (목록에서 그 줄을 노랗게 표시)
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private val io = Executors.newSingleThreadExecutor()
    private val ui = Handler(Looper.getMainLooper())
    private lateinit var bar: LinearLayout
    @Volatile private var held = false  // 덧댄 화면에서는 [등록]을 눌러야 올라감 · 원래 화면은 고르자마자 올라감
    private var js: String? = null      // 덧대는 화면 (못 받으면 "" = 컴퓨존 원래 화면)
    private var waiting = false
    private val show = Runnable { web.alpha = 1f }

    /** 덧대는 대상 : 목록(assemble_upload_list) · 주문(assemble_upload_img) */
    private fun target(url: String?): Boolean {
        val u = try { Uri.parse(url ?: return false) } catch (_: Throwable) { return false }
        val p = (u.path ?: "").lowercase()
        return u.scheme == "https" && u.host == "m.compuzone.co.kr" && (p.endsWith("/s_manager/assemble_upload_list.htm") || p.endsWith("/s_manager/assemble_upload_img.htm"))
    }

    /** cz_up.js 가 부르는 통로 (컴퓨존 화면에서만 · 읽기는 사진 장수·기록만, 쓰기는 '등록 누름' 기록과 위 띠 색만) */
    inner class Up {
        /** 주문번호 쉼표 목록 → {주문번호: 조립QC 사진 장수} */
        @JavascriptInterface fun counts(csv: String): String = try { countPhotos(csv.split(',').map { it.trim() }.filter { Regex("^\\d{6,10}$").matches(it) }.toSet()).toString() } catch (_: Throwable) { "{}" }
        @JavascriptInterface fun marks(): String = try { CzActivity.marks(applicationContext).toString() } catch (_: Throwable) { "{}" }
        @JavascriptInterface fun regs(): String = try { CzActivity.regs(applicationContext).toString() } catch (_: Throwable) { "{}" }
        @JavascriptInterface fun reg(order: String) { try { CzActivity.reg(applicationContext, order) } catch (_: Throwable) {} }
        @JavascriptInterface fun hint(): String = hint
        /** 덧댄 화면이 컴퓨존 자동 저장을 붙잡고 있는지 (사진 고르기 창 안내 문구용) */
        @JavascriptInterface fun hold(on: Boolean) { held = on }
        /** 위 띠 색 (덧댄 화면과 맞춤) · "#RRGGBB" */
        @JavascriptInterface fun theme(bg: String, fg: String) { runOnUiThread { try { bar.setBackgroundColor(Color.parseColor(bg)); val c = Color.parseColor(fg); for (i in 0 until bar.childCount) (bar.getChildAt(i) as? TextView)?.setTextColor(c) } catch (_: Throwable) {} } }
        /** 띠 가운데 글자 (덧댄 화면이 자기 제목을 그리면 "" ) */
        @JavascriptInterface fun title(t: String) { runOnUiThread { try { titleView.text = t } catch (_: Throwable) {} } }
    }

    private val pickLauncher = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val d = r.data
        val out: Array<Uri>? = if (r.resultCode != Activity.RESULT_OK || d == null) null else {
            val c = d.clipData
            if (c != null && c.itemCount > 0) Array(c.itemCount) { c.getItemAt(it).uri } else d.data?.let { arrayOf(it) }
        }
        deliver(out)
    }

    private fun dp(v: Float): Int = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics).toInt()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        hint = (intent.getStringExtra(EXTRA_ORDER) ?: "").filter { it.isDigit() }

        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.WHITE) }
        bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#0F1E3D")); setPadding(dp(4f), 0, dp(4f), 0)
        }
        fun barBtn(t: String, onClick: () -> Unit) = TextView(this).apply {
            text = t; setTextColor(Color.WHITE); textSize = 15f; setPadding(dp(12f), dp(14f), dp(12f), dp(14f))
            isClickable = true; setOnClickListener { onClick() }
        }
        val back = barBtn("← 조립QC") { finish() }
        titleView = TextView(this).apply {
            setTextColor(Color.parseColor("#AFC4E8")); textSize = 13f; gravity = Gravity.CENTER; maxLines = 1
        }
        val reload = barBtn("↻") { web.reload() }
        bar.addView(back, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        bar.addView(titleView, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        bar.addView(reload, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        web = WebView(this)
        web.addJavascriptInterface(Up(), "PcabUp")
        root.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(web, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)

        CookieManager.getInstance().setAcceptCookie(true)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            allowFileAccess = false
            allowContentAccess = true
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                if (allowed(u)) return false
                // 컴퓨존이 http 주소로 보내면 https 로 바꿔 엶 (이 앱은 http 를 막아 둠)
                val h = (u.host ?: "").lowercase()
                if (u.scheme == "http" && (h == "compuzone.co.kr" || h.endsWith(".compuzone.co.kr"))) { view.loadUrl(u.buildUpon().scheme("https").build().toString()); return true }
                // 컴퓨존 밖 주소는 이 화면에서 열지 않음 (전화·문자 등은 폰 기본 앱으로)
                if (u.scheme == "tel" || u.scheme == "sms" || u.scheme == "mailto") { try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (_: Throwable) {} }
                else toast("조립QC에서는 컴퓨존 화면만 열 수 있어요")
                return true
            }
            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
                waiting = false; held = false
                ui.removeCallbacks(show)
                if (target(url) && js != "" && skin(applicationContext) != "off") { view.alpha = 0f; ui.postDelayed(show, 8000) }   // 원래 화면이 잠깐 비치지 않게 (늦어도 8초 뒤엔 보임)
                else resetBar()
            }
            override fun onPageFinished(view: WebView, url: String?) {
                showTitle(url)
                if (target(url) && skin(applicationContext) != "off") { inject(); return }
                ui.removeCallbacks(show); show.run()
                if (hint.isNotEmpty() && (url ?: "").contains("assemble_upload_list", true)) {
                    // 목록에서 조립QC가 가리킨 주문 줄을 노랗게 · 화면 가운데로 (표시만, 누르지 않음)
                    view.evaluateJavascript("""(function(o){try{var t=[].slice.call(document.querySelectorAll('tr')).filter(function(r){return (r.innerText||'').indexOf(o)>=0;});t.forEach(function(r){r.style.outline='3px solid #f0a020';r.style.background='#fff4d6';});if(t[0])t[0].scrollIntoView({block:'center'});}catch(e){}})('$hint')""", null)
                }
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = cb
                val order = orderOf(view.url)
                val multi = params.mode == FileChooserParams.MODE_OPEN_MULTIPLE
                if (order.isEmpty()) { openGallery(params, multi); return true }
                io.execute {
                    val list = try { findPhotos(order) } catch (_: Throwable) { emptyList() }
                    runOnUiThread {
                        if (isFinishing) { deliver(null); return@runOnUiThread }
                        if (list.isEmpty()) { toast("조립QC에 주문 $order 사진이 없어요 · 갤러리에서 골라 주세요"); openGallery(params, multi) }
                        else showSheet(order, list, multi, params)
                    }
                }
                return true
            }
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
        })
        showTitle(null)
        if (skin(applicationContext) != "off") loadJs() else js = ""
        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(LIST_URL)
    }

    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); web.saveState(outState) }
    override fun onPause() { try { CookieManager.getInstance().flush() } catch (_: Throwable) {}; super.onPause() }
    override fun onDestroy() { ui.removeCallbacksAndMessages(null); deliver(null); io.shutdown(); try { web.destroy() } catch (_: Throwable) {}; super.onDestroy() }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_SHORT).show()

    private fun resetBar() {
        try { bar.setBackgroundColor(Color.parseColor("#0F1E3D")); for (i in 0 until bar.childCount) (bar.getChildAt(i) as? TextView)?.setTextColor(Color.WHITE); titleView.setTextColor(Color.parseColor("#AFC4E8")) } catch (_: Throwable) {}
    }

    private fun inject() {
        val code = js
        if (code == "") { ui.removeCallbacks(show); show.run(); return }
        if (code == null) { waiting = true; return }
        val sk = skin(applicationContext)
        web.evaluateJavascript("window.__pcabUpSkin='$sk';\n$code") { ui.removeCallbacks(show); show.run() }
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
                if (waiting || use.isEmpty()) { waiting = false; if (target(web.url)) inject() }
            }
        }
    }

    /** Pictures/조립검수 에서 주문별 사진 장수 (이름이 '주문번호-…' 인 것) */
    private fun countPhotos(orders: Set<String>): JSONObject {
        val out = JSONObject()
        if (orders.isEmpty()) return out
        val re = Regex("^(\\d{6,10})(\\D|$)")
        contentResolver.query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, arrayOf(MediaStore.Images.Media.DISPLAY_NAME),
            MediaStore.Images.Media.RELATIVE_PATH + " LIKE ?", arrayOf("Pictures/조립검수%"), null)?.use { c ->
            while (c.moveToNext()) {
                val o = re.find(c.getString(0) ?: continue)?.groupValues?.get(1) ?: continue
                if (o in orders) out.put(o, out.optInt(o, 0) + 1)
            }
        }
        return out
    }

    private fun showTitle(url: String?) {
        val o = orderOf(url)
        titleView.text = when {
            o.isNotEmpty() -> "주문 $o"
            hint.isNotEmpty() -> "올릴 주문 $hint"
            else -> "컴퓨존 사진 업로드"
        }
    }

    /** 파일 선택 결과는 꼭 한 번만 돌려줌 (안 돌려주면 다음 [사진 등록하기]가 안 열림) */
    private fun deliver(v: Array<Uri>?) { val c = fileCb; fileCb = null; try { c?.onReceiveValue(v) } catch (_: Throwable) {} }

    private fun openGallery(params: WebChromeClient.FileChooserParams, multi: Boolean) {
        try {
            val i = params.createIntent().apply { if (multi) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true) }
            pickLauncher.launch(i)
        } catch (_: Throwable) {
            try { pickLauncher.launch(Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multi)) }
            catch (_: Throwable) { deliver(null); toast("갤러리를 열 수 없어요") }
        }
    }

    /** Pictures/조립검수 에서 이름이 '주문번호-…' 인 사진 (찍은 순서대로) */
    private fun findPhotos(order: String): List<Pair<Uri, String>> {
        val out = ArrayList<Pair<Uri, String>>()
        val re = Regex("^" + order + "(\\D|$)")
        contentResolver.query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            arrayOf(MediaStore.Images.Media._ID, MediaStore.Images.Media.DISPLAY_NAME),
            MediaStore.Images.Media.RELATIVE_PATH + " LIKE ? AND " + MediaStore.Images.Media.DISPLAY_NAME + " LIKE ?",
            arrayOf("Pictures/조립검수%", "$order%"), MediaStore.Images.Media.DATE_ADDED + " ASC")?.use { c ->
            while (c.moveToNext()) {
                val name = c.getString(1) ?: continue
                if (!re.containsMatchIn(name)) continue
                out.add(Pair(ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, c.getLong(0)), name.replace(Regex("\\.jpe?g$", RegexOption.IGNORE_CASE), "")))
            }
        }
        return out
    }

    /** 주문 사진 고르기 창 — 그 주문 사진만 보여주고 사원이 직접 고름 (한 장씩만 받는 화면이면 1장만)
     *  v1.0.13 : 갤러리식 — 길게 누르기 = 선택 시작 · 선택 중에는 짧게 눌러도 선택/해제 · 아무것도 안 골랐을 때 짧게 누르기 = 크게 보기(안에서 선택 · 지우기) */
    private fun showSheet(order: String, list0: List<Pair<Uri, String>>, multi: Boolean, params: WebChromeClient.FileChooserParams) {
        val items = list0.toMutableList()
        val sel = LinkedHashSet<Uri>()   // 미리 고르지 않음 · 사원이 눌러서 직접 고름
        val thumbs = HashMap<Uri, android.graphics.Bitmap>()
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18f), dp(16f), dp(18f), dp(4f)) }
        box.addView(TextView(this).apply { text = "주문 $order"; textSize = 21f; setTypeface(typeface, Typeface.BOLD); setTextColor(Color.parseColor("#1F2A44")); gravity = Gravity.CENTER })
        val sub = TextView(this).apply { textSize = 13f; setTextColor(Color.parseColor("#667085")); gravity = Gravity.CENTER; setPadding(0, dp(2f), 0, dp(4f)) }
        box.addView(sub)
        box.addView(TextView(this).apply {
            text = if (held) "넣은 뒤 [등록]을 눌러야 고객에게 보내져요" else "넣기를 누르면 바로 올라가고 고객에게 알림톡이 가요"
            textSize = 12f; setTextColor(Color.parseColor("#D33A3A")); gravity = Gravity.CENTER; setPadding(0, 0, 0, dp(10f))
        })
        val grid = GridLayout(this).apply { columnCount = 3 }
        val cell = (resources.displayMetrics.widthPixels - dp(100f)) / 3
        var dlg: AlertDialog? = null
        fun refresh() {
            val n = sel.size
            sub.text = (if (items.isEmpty()) "남은 사진이 없어요 · 갤러리에서 고르거나 닫아 주세요" else if (n == 0) "조립QC 사진 ${items.size}장 · 길게 눌러 고르세요 (짧게 누르면 크게 보기)" else "조립QC 사진 ${items.size}장 · ${n}장 선택 · 눌러서 더 고르기") + if (multi) "" else " · 이 화면은 한 번에 1장씩 받아요"
            for (k in 0 until grid.childCount) {
                val fr = grid.getChildAt(k) as FrameLayout; val u = fr.tag as Uri; val on = sel.contains(u)
                fr.getChildAt(0).alpha = if (on) 1f else 0.35f
                fr.getChildAt(2).visibility = if (on) View.VISIBLE else View.INVISIBLE
            }
            dlg?.getButton(AlertDialog.BUTTON_POSITIVE)?.let { it.text = if (n > 0) "${n}장 넣기" else "넣기"; it.isEnabled = n > 0 }
        }
        lateinit var rebuild: () -> Unit
        fun toggle(p: Pair<Uri, String>) {
            if (multi) { if (!sel.remove(p.first)) sel.add(p.first) } else { if (sel.contains(p.first)) sel.clear() else { sel.clear(); sel.add(p.first) } }
            refresh()
        }
        fun askDelete(p: Pair<Uri, String>, after: () -> Unit) {
            AlertDialog.Builder(this).setTitle("이 사진을 지울까요?").setMessage(p.second + "\n폰에서도 지워지고 되돌릴 수 없어요.")
                .setNegativeButton("취소", null)
                .setPositiveButton("지우기") { _, _ ->
                    val ok = try { contentResolver.delete(p.first, null, null) > 0 } catch (_: Throwable) { false }
                    if (ok) { items.remove(p); sel.remove(p.first); thumbs.remove(p.first); rebuild(); after() } else toast("지우지 못했어요")
                }.show()
        }
        rebuild = {
            grid.removeAllViews()
            items.forEach { p ->
                val fr = FrameLayout(this).apply { tag = p.first }
                val im = ImageView(this).apply { scaleType = ImageView.ScaleType.CENTER_CROP; setBackgroundColor(Color.parseColor("#D9DEE7")) }
                fr.addView(im, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                val nm = TextView(this).apply { text = p.second.removePrefix(order).ifBlank { p.second }; textSize = 11f; setTextColor(Color.WHITE); setShadowLayer(3f, 0f, 1f, Color.BLACK); setPadding(dp(4f), 0, dp(4f), dp(2f)) }
                fr.addView(nm, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL))
                val ck = TextView(this).apply {
                    text = "✓"; textSize = 13f; setTextColor(Color.WHITE); gravity = Gravity.CENTER
                    background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Color.parseColor("#2B56A8")); setStroke(dp(1.5f), Color.WHITE) }
                }
                fr.addView(ck, FrameLayout.LayoutParams(dp(24f), dp(24f), Gravity.TOP or Gravity.END).apply { setMargins(0, dp(4f), dp(4f), 0) })
                fr.setOnClickListener { if (sel.isNotEmpty()) toggle(p) else showBig(p, { sel.contains(p.first) }, { toggle(p) }, { done2 -> askDelete(p, done2) }) }   // 한 장이라도 고르면 선택 모드 (짧게 눌러도 선택/해제) · 모두 해제하면 다시 크게 보기
                fr.setOnLongClickListener { toggle(p); try { fr.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS) } catch (_: Throwable) {}; true }
                grid.addView(fr, GridLayout.LayoutParams().apply { width = cell; height = cell; setMargins(dp(2f), dp(2f), dp(2f), dp(2f)) })
                val cached = thumbs[p.first]
                if (cached != null) im.setImageBitmap(cached)
                else io.execute {
                    val bmp = try { contentResolver.loadThumbnail(p.first, Size(320, 320), null) } catch (_: Throwable) { null }
                    if (bmp != null) runOnUiThread { thumbs[p.first] = bmp; im.setImageBitmap(bmp) }
                }
            }
            refresh()
        }
        box.addView(ScrollView(this).apply { addView(grid) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        var done = false
        val d = AlertDialog.Builder(this)
            .setView(box)
            .setPositiveButton("넣기") { _, _ ->
                done = true
                val out = items.map { it.first }.filter { sel.contains(it) }.toTypedArray()
                if (out.isEmpty()) deliver(null) else { mark(applicationContext, order); deliver(out) }
            }
            .setNeutralButton("갤러리에서 직접 고르기") { _, _ -> done = true; openGallery(params, multi) }
            .setNegativeButton("취소") { _, _ -> done = true; deliver(null) }
            .setOnDismissListener { if (!done) deliver(null) }
            .create()
        dlg = d
        d.show()
        rebuild()
    }

    /** 크게 보기 — 화면 가득 한 장 · 아래 [선택] [지우기] [닫기] */
    private fun showBig(p: Pair<Uri, String>, isSel: () -> Boolean, onToggle: () -> Unit, onDelete: (() -> Unit) -> Unit) {
        val dl = android.app.Dialog(this, android.R.style.Theme_Black_NoTitleBar_Fullscreen)
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.BLACK) }
        root.addView(TextView(this).apply { text = p.second; setTextColor(Color.WHITE); textSize = 14f; gravity = Gravity.CENTER; setPadding(dp(14f), dp(14f), dp(14f), dp(14f)) })
        val im = ImageView(this).apply { scaleType = ImageView.ScaleType.FIT_CENTER }
        root.addView(im, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; setPadding(dp(10f), dp(10f), dp(10f), dp(16f)) }
        fun btn(t: String, bg: String, on: () -> Unit) = TextView(this).apply {
            text = t; setTextColor(Color.WHITE); textSize = 16f; gravity = Gravity.CENTER; setPadding(0, dp(14f), 0, dp(14f))
            background = GradientDrawable().apply { cornerRadius = dp(12f).toFloat(); setColor(Color.parseColor(bg)) }
            setOnClickListener { on() }
        }
        lateinit var selB: TextView
        fun paint() { val on = isSel(); selB.text = if (on) "✓ 선택됨" else "선택"; (selB.background as GradientDrawable).setColor(Color.parseColor(if (on) "#2B56A8" else "#3A3A40")) }
        selB = btn("선택", "#3A3A40") { onToggle(); paint() }
        val lp = { LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply { setMargins(dp(4f), 0, dp(4f), 0) } }
        row.addView(selB, lp())
        row.addView(btn("지우기", "#B3261E") { onDelete { dl.dismiss() } }, lp())
        row.addView(btn("닫기", "#3A3A40") { dl.dismiss() }, lp())
        root.addView(row)
        paint()
        dl.setContentView(root)
        dl.show()
        io.execute {
            val bmp = try {
                android.graphics.ImageDecoder.decodeBitmap(android.graphics.ImageDecoder.createSource(contentResolver, p.first)) { dec, info, _ ->
                    val big = maxOf(info.size.width, info.size.height); var sz = 1; while (big / (sz * 2) >= 1800) sz *= 2
                    dec.setTargetSampleSize(sz)
                }
            } catch (_: Throwable) { null }
            if (bmp != null) runOnUiThread { im.setImageBitmap(bmp) }
        }
    }
}
