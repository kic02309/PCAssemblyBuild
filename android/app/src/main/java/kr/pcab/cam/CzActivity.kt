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
import android.provider.MediaStore
import android.util.Size
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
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
import java.util.concurrent.Executors

/**
 * v1.0.10 : 컴퓨존 '조립완료 사진 업로드' 페이지를 조립QC 안에서 열기.
 *  - 페이지는 컴퓨존 웹 그대로 (로그인은 사원 본인이 이 화면에서 직접 · 앱은 비밀번호를 저장하지 않음, 컴퓨존 쿠키만 유지)
 *  - [사진 등록하기]로 파일 선택이 열리면 → 화면 주소의 OrderNo 로 Pictures/조립검수 에서 '주문번호-…' 사진을 찾아 미리 골라 보여줌
 *  - 등록(= 고객 알림톡)은 앱이 누르지 않음. 사원이 확인하고 직접 누름
 *  - compuzone.co.kr 이외 주소는 이 화면에서 열지 않음
 */
class CzActivity : AppCompatActivity() {

    companion object {
        const val LIST_URL = "https://m.compuzone.co.kr/s_manager/assemble_upload_list.htm"
        const val EXTRA_ORDER = "order"
        private const val PREF = "cz"
        private const val KEY_MARKS = "marks"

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
        val bar = LinearLayout(this).apply {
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
            override fun onPageFinished(view: WebView, url: String?) {
                showTitle(url)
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
        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(LIST_URL)
    }

    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); web.saveState(outState) }
    override fun onPause() { try { CookieManager.getInstance().flush() } catch (_: Throwable) {}; super.onPause() }
    override fun onDestroy() { deliver(null); io.shutdown(); try { web.destroy() } catch (_: Throwable) {}; super.onDestroy() }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_SHORT).show()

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

    /** 주문 사진 고르기 창 — 그 주문 사진만 보여주고 사원이 직접 고름 (한 장씩만 받는 화면이면 1장만) */
    private fun showSheet(order: String, list: List<Pair<Uri, String>>, multi: Boolean, params: WebChromeClient.FileChooserParams) {
        val sel = BooleanArray(list.size)   // v1.0.11 : 미리 고르지 않음 · 사원이 눌러서 직접 고름
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(18f), dp(16f), dp(18f), dp(4f)) }
        box.addView(TextView(this).apply { text = "주문 $order"; textSize = 21f; setTypeface(typeface, Typeface.BOLD); setTextColor(Color.parseColor("#1F2A44")); gravity = Gravity.CENTER })
        val sub = TextView(this).apply { textSize = 13f; setTextColor(Color.parseColor("#667085")); gravity = Gravity.CENTER; setPadding(0, dp(2f), 0, dp(10f)) }
        box.addView(sub)
        box.addView(TextView(this).apply {
            text = "넣은 뒤 컴퓨존 화면에서 [등록]을 직접 눌러야 고객에게 보내집니다"
            textSize = 12f; setTextColor(Color.parseColor("#D33A3A")); gravity = Gravity.CENTER; setPadding(0, 0, 0, dp(10f))
        })
        val grid = GridLayout(this).apply { columnCount = 3 }
        val cell = (resources.displayMetrics.widthPixels - dp(100f)) / 3
        val checks = ArrayList<TextView>(); val imgs = ArrayList<ImageView>()
        var dlg: AlertDialog? = null
        fun refresh() {
            val n = sel.count { it }
            sub.text = (if (n == 0) "조립QC 사진 ${list.size}장 · 올릴 사진을 눌러 고르세요" else "조립QC 사진 ${list.size}장 · ${n}장 선택") + if (multi) "" else " · 이 화면은 한 번에 1장씩 받아요"
            list.indices.forEach { i -> checks[i].visibility = if (sel[i]) View.VISIBLE else View.INVISIBLE; imgs[i].alpha = if (sel[i]) 1f else 0.35f }
            dlg?.getButton(AlertDialog.BUTTON_POSITIVE)?.let { it.text = if (n > 0) "${n}장 넣기" else "넣기"; it.isEnabled = n > 0 }
        }
        list.forEachIndexed { i, p ->
            val fr = FrameLayout(this)
            val im = ImageView(this).apply { scaleType = ImageView.ScaleType.CENTER_CROP; setBackgroundColor(Color.parseColor("#D9DEE7")) }
            fr.addView(im, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            val nm = TextView(this).apply { text = p.second.removePrefix(order).ifBlank { p.second }; textSize = 11f; setTextColor(Color.WHITE); setShadowLayer(3f, 0f, 1f, Color.BLACK); setPadding(dp(4f), 0, dp(4f), dp(2f)) }
            fr.addView(nm, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL))
            val ck = TextView(this).apply {
                text = "✓"; textSize = 13f; setTextColor(Color.WHITE); gravity = Gravity.CENTER
                background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Color.parseColor("#2B56A8")); setStroke(dp(1.5f), Color.WHITE) }
            }
            fr.addView(ck, FrameLayout.LayoutParams(dp(24f), dp(24f), Gravity.TOP or Gravity.END).apply { setMargins(0, dp(4f), dp(4f), 0) })
            fr.setOnClickListener {
                if (multi) sel[i] = !sel[i] else { sel.fill(false); sel[i] = true }
                refresh()
            }
            grid.addView(fr, GridLayout.LayoutParams().apply { width = cell; height = cell; setMargins(dp(2f), dp(2f), dp(2f), dp(2f)) })
            checks.add(ck); imgs.add(im)
            io.execute {
                val bmp = try { contentResolver.loadThumbnail(p.first, Size(320, 320), null) } catch (_: Throwable) { null }
                if (bmp != null) runOnUiThread { im.setImageBitmap(bmp) }
            }
        }
        box.addView(ScrollView(this).apply { addView(grid) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        var done = false
        val d = AlertDialog.Builder(this)
            .setView(box)
            .setPositiveButton("넣기") { _, _ ->
                done = true
                val out = list.indices.filter { sel[it] }.map { list[it].first }.toTypedArray()
                if (out.isEmpty()) deliver(null) else { mark(applicationContext, order); deliver(out) }
            }
            .setNeutralButton("갤러리에서 직접 고르기") { _, _ -> done = true; openGallery(params, multi) }
            .setNegativeButton("취소") { _, _ -> done = true; deliver(null) }
            .setOnDismissListener { if (!done) deliver(null) }
            .create()
        dlg = d
        d.show()
        refresh()
    }
}
