package kr.pcab.cam

import android.Manifest
import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Rect
import android.media.AudioManager
import android.media.ToneGenerator
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.content.Intent
import android.provider.MediaStore
import android.util.Size
import android.view.MotionEvent
import android.view.OrientationEventListener
import android.view.Surface
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Bitmap
import android.graphics.Matrix
import android.graphics.Typeface
import java.io.ByteArrayOutputStream
import android.graphics.ImageDecoder
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.OptIn
import androidx.appcompat.app.AppCompatActivity
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.core.resolutionselector.AspectRatioStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.barcode.BarcodeScanner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * 조립 검수 카메라 — 화면/판정 로직은 업무데이터 웹(1차 검수)이 담당하고,
 * 이 앱은 카메라 + 휴대폰 내장 글자/바코드 인식만 맡는다 (웹 수정만으로 대부분 개선 가능).
 *
 * JS 브리지 (window.PCABCam)
 *  start(pct, mode)  카메라를 화면 위쪽 pct% 높이로 켬. mode = "doc"(전표: 글자+바코드) | "cmos"(글자만)
 *  stop()            카메라 끄기
 *  pause(on)         실시간 인식 잠시 멈춤/재개 (카메라 화면은 유지)
 *  shot(save, tag)   고화질 1장 촬영 → save=true면 앨범(Pictures/조립검수)에 저장 → 그 사진을 다시 인식해서 결과 전달
 *  stamp(uri, json)  저장된 사진 위에 주문번호 박스 + 사양 결과 칩을 그려 같은 파일에 덮어쓰기 (json: {order, items:[{st:"ok|bad|wait", t:"문구"}]})
 *  torch(on)         손전등
 *  beep(kind)        짧은 확인음 (ok | bad)
 *  frame(state)      맞춤 틀 색: 0 대기(흰색) 1 읽는 중(노랑) 2 일치(초록) 3 불일치(빨강)
 *  version()         앱 버전
 *  nasAdd/nasState/nasSetOn/nasLogin/nasLogout/nasNow/nasBattery  (v1.0.7) 사내 NAS 자동 업로드 — Nas.kt
 *  czOpen(order)/czMarks()  (v1.0.10) 컴퓨존 조립완료 사진 업로드 화면을 앱 안에서 · 주문 사진 미리 고르기 — CzActivity.kt
 *  czInv()  컴퓨존 재고조사 + 덧대는 입력 화면(cz_inv.js) — InvActivity.kt
 * 결과는 window.__cam(json) 으로 전달:
 *  {k:"live"|"shot"|"err"|"state", w, h, ms, lines:[[text,l,t,r,b]...], codes:[[value,l,t,r,b]...], uri, tag, msg}
 */
class MainActivity : AppCompatActivity() {

    companion object {
        const val START_URL = "https://kic02309.github.io/PCAssemblyBuild/?app=cam"
    }

    private lateinit var root: FrameLayout
    private lateinit var previewView: PreviewView
    private lateinit var camBox: FrameLayout
    private lateinit var overlay: FrameOverlay
    private lateinit var web: WebView

    private var provider: ProcessCameraProvider? = null
    private var camera: Camera? = null
    private var capture: ImageCapture? = null
    @Volatile private var fitMode = false   // v1.0.6 : 미리보기 FIT (보이는 화면 = 사진)
    @Volatile private var fitWant = false   // v1.0.x : 웹이 바란 FIT (Full 비율이면 FILL 로 덮어씀)
    @Volatile private var topFrac = -1f      // v1.0.15 : 미리보기(사진) 윗변을 화면 높이의 이 비율 위치로 올림 (가운데보다 위일 때만 · -1 = 가운데)
    @Volatile private var shiftY = 0f        // 그만큼 올린 px (음수) — 화면 위치 계산에 더함
    @Volatile private var ratio = "916"      // v1.0.x : 사진 비율 34 (3:4) · 916 (9:16) · full (화면 꽉 · 9:16 에서 좌우 자름)
    private var analysisUse: ImageAnalysis? = null
    @Volatile private var rot = Surface.ROTATION_0
    // 화면은 세로 고정 · 휴대폰을 옆으로 눕혀 찍어도(CMOS 가로 모니터) 글자가 바로 서도록 인식 방향을 맞춤
    private val orient by lazy {
        object : OrientationEventListener(this) {
            override fun onOrientationChanged(d: Int) {
                if (d == ORIENTATION_UNKNOWN) return
                val r = when (d) { in 45 until 135 -> Surface.ROTATION_270; in 135 until 225 -> Surface.ROTATION_180; in 225 until 315 -> Surface.ROTATION_90; else -> Surface.ROTATION_0 }
                if (r != rot) { rot = r; analysisUse?.targetRotation = r; capture?.targetRotation = r; runOnUiThread { overlay.setRot(r) }; emit(JSONObject().put("k", "rot").put("r", r)) }   // 웹 화면 글자도 눕힌 방향에 맞춰 돌림
            }
        }
    }
    private val camExec: ExecutorService = Executors.newSingleThreadExecutor()

    private val textRec: TextRecognizer by lazy { TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build()) }
    private val barcodeRec: BarcodeScanner by lazy {
        BarcodeScanning.getClient(
            BarcodeScannerOptions.Builder()
                .setBarcodeFormats(Barcode.FORMAT_CODE_128, Barcode.FORMAT_CODE_39, Barcode.FORMAT_CODE_93, Barcode.FORMAT_ITF, Barcode.FORMAT_EAN_13, Barcode.FORMAT_QR_CODE)
                .build()
        )
    }

    @Volatile private var mode = "off"          // off | doc | cmos
    @Volatile private var paused = false
    private val busy = AtomicBoolean(false)
    @Volatile private var lastRun = 0L
    private var pendingStart: Pair<Int, String>? = null
    private var tone: ToneGenerator? = null

    private val permLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        val p = pendingStart
        pendingStart = null
        if (ok && p != null) startCamera(p.first, p.second)
        else if (!ok) emit(JSONObject().put("k", "err").put("msg", "카메라 권한이 필요합니다. 설정 → 앱 → 조립 검수 카메라 → 권한에서 카메라를 허용하세요."))
    }

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        // 카메라(전체 화면) 위에 웹 화면을 투명하게 겹침 → 안내·버튼은 웹이 카메라 위에 그림
        root = FrameLayout(this).apply { setBackgroundColor(Color.parseColor("#0F1E3D")) }
        previewView = PreviewView(this).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FILL_CENTER
            setBackgroundColor(Color.BLACK)   // v1.0.6 : FIT 일 때 남는 칸 = 검정
            visibility = View.GONE
        }
        web = WebView(this)
        overlay = FrameOverlay(this)
        camBox = FrameLayout(this).apply { visibility = View.GONE }
        camBox.addView(previewView, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        previewView.addOnLayoutChangeListener { _, l, t, r, b, ol, ot, orr, ob -> if (r - l != orr - ol || b - t != ob - ot) applyShift() }   // v1.0.15 : 크기 바뀌면 위치 다시
        camBox.addView(overlay, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        previewView.visibility = View.VISIBLE
        root.addView(camBox, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        root.addView(web, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
        web.setBackgroundColor(Color.TRANSPARENT)
        setContentView(root)

        // 화면을 누르면 그 자리에 초점
        previewView.setOnTouchListener { v, ev ->
            if (ev.action == MotionEvent.ACTION_UP) {
                val cam = camera
                if (cam != null) {
                    val pt = previewView.meteringPointFactory.createPoint(ev.x, ev.y)
                    cam.cameraControl.startFocusAndMetering(FocusMeteringAction.Builder(pt).build())
                }
                v.performClick()
            }
            true
        }

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            userAgentString = "$userAgentString PCABCam/${appVersion()}"
        }
        web.webViewClient = WebViewClient()
        web.webChromeClient = WebChromeClient()
        web.addJavascriptInterface(Bridge(), "PCABCam")
        try { Nas.boot(applicationContext) } catch (_: Throwable) {}   // v1.0.7 : NAS 자동 업로드 예약 (켜져 있을 때만)
        // 켤 때마다 최신 화면 (웹 수정이 바로 반영되게)
        if (savedInstanceState == null) web.loadUrl(START_URL + "&t=" + System.currentTimeMillis()) else web.restoreState(savedInstanceState)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("(window.__appBack&&window.__appBack())||'exit'") { r ->
                    if (r == null || r.contains("exit")) finish()
                }
            }
        })
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onResume() { super.onResume(); if (orient.canDetectOrientation()) orient.enable() }
    override fun onPause() { orient.disable(); super.onPause() }

    override fun onDestroy() {
        try { provider?.unbindAll() } catch (_: Exception) {}
        camExec.shutdown()
        tone?.release()
        super.onDestroy()
    }

    private fun appVersion(): String = try {
        packageManager.getPackageInfo(packageName, 0).versionName ?: "?"
    } catch (_: Exception) { "?" }

    private fun emit(o: JSONObject) {
        val s = o.toString()
        runOnUiThread { web.evaluateJavascript("window.__cam&&window.__cam($s)", null) }
    }

    // ───────────── 카메라 ─────────────
    private fun startCamera(pct: Int, m: String) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            pendingStart = Pair(pct, m)
            permLauncher.launch(Manifest.permission.CAMERA)
            return
        }
        mode = m
        paused = false
        camBox.visibility = View.VISIBLE
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)   // 검수 중 화면 꺼짐 방지
        overlay.setRot(rot); overlay.setKind("", 0f, 1f); emit(JSONObject().put("k", "rot").put("r", rot))
        root.requestLayout()

        if (provider != null && camera != null) { emit(JSONObject().put("k", "state").put("msg", "on")); return }
        provider?.let { bindCam(it); return }
        val fut = ProcessCameraProvider.getInstance(this)
        fut.addListener({
            try { val p = fut.get(); provider = p; bindCam(p) }
            catch (e: Exception) { emit(JSONObject().put("k", "err").put("msg", "카메라를 켜지 못했습니다: ${e.message}")) }
        }, ContextCompat.getMainExecutor(this))
    }

    /** 미리보기 · 인식 · 촬영 묶기 — 셋 다 같은 비율(같은 화각)이어야 화면 위치 계산이 맞음 */
    private fun bindCam(p: ProcessCameraProvider) {
        try {
            val r43 = ratio == "34"
            val asp = if (r43) AspectRatioStrategy.RATIO_4_3_FALLBACK_AUTO_STRATEGY else AspectRatioStrategy.RATIO_16_9_FALLBACK_AUTO_STRATEGY
            val preview = Preview.Builder().setResolutionSelector(ResolutionSelector.Builder().setAspectRatioStrategy(asp).build()).build().also { it.setSurfaceProvider(previewView.surfaceProvider) }
            val analysis = ImageAnalysis.Builder()
                .setResolutionSelector(
                    ResolutionSelector.Builder()
                        .setAspectRatioStrategy(asp)
                        .setResolutionStrategy(ResolutionStrategy(if (r43) Size(1440, 1080) else Size(1920, 1080), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
                        .build()
                )
                .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                .build()
            analysis.setAnalyzer(camExec) { proxy -> analyze(proxy) }
            analysis.targetRotation = rot; analysisUse = analysis
            val cap = ImageCapture.Builder()
                .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)   // 속도 우선 : 누른 뒤 저장까지 지연 줄임
                .setResolutionSelector(ResolutionSelector.Builder().setAspectRatioStrategy(asp).setResolutionStrategy(ResolutionStrategy(if (r43) Size(3264, 2448) else Size(3840, 2160), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)).build())   // 약 800만 화소 (글자 읽기에 충분 · 용량 절감)
                .build()
            cap.targetRotation = rot
            capture = cap
            p.unbindAll()
            camera = try {
                p.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis, cap)
            } catch (e: Exception) {
                // 일부 기종: 세 가지를 동시에 못 켬 → 미리보기 + 인식만
                capture = null
                p.bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, preview, analysis)
            }
            previewView.postDelayed({ applyShift() }, 300)
            emit(JSONObject().put("k", "state").put("msg", "on").put("capture", capture != null).put("ratio", ratio))
        } catch (e: Exception) {
            emit(JSONObject().put("k", "err").put("msg", "카메라를 켜지 못했습니다: ${e.message}"))
        }
    }

    private fun applyFit() { fitMode = fitWant && ratio != "full"; previewView.scaleType = if (fitMode) PreviewView.ScaleType.FIT_CENTER else PreviewView.ScaleType.FILL_CENTER; applyShift() }

    /** v1.0.15 : 3:4 처럼 화면보다 짧은 미리보기 → 가운데 대신 위 막대 바로 아래로 (삼성 카메라처럼) */
    private fun applyShift() {
        var ty = 0f
        try {
            val vw = previewView.width.toFloat(); val vh = previewView.height.toFloat()
            val r = capture?.resolutionInfo?.resolution
            if (fitMode && topFrac >= 0f && vw > 0f && vh > 0f && r != null && r.width > 0 && r.height > 0) {
                val a = maxOf(r.width, r.height).toFloat() / minOf(r.width, r.height)
                val cw = minOf(vw, vh / a); val ch = cw * a
                ty = minOf(0f, topFrac * vh - (vh - ch) / 2f)
            }
        } catch (_: Exception) { ty = 0f }
        shiftY = ty; previewView.translationY = ty
    }


    /** Full : 저장된 9:16 사진에서 화면에 보이던 만큼만 남김 (좌우 자름) → 같은 파일에 덮어씀 */
    private fun cropToView(uri: Uri) {
        val vw = previewView.width.toFloat(); val vh = previewView.height.toFloat(); if (vw <= 0f || vh <= 0f) return
        val b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(contentResolver, uri)) { dec, _, _ -> dec.allocator = ImageDecoder.ALLOCATOR_SOFTWARE }
        val extra = (360 - rot * 90) % 360
        val d = rotate(b, (360 - extra) % 360)   // 화면 방향
        val s = maxOf(vw / d.width, vh / d.height); val cw = (vw / s).toInt().coerceIn(1, d.width); val ch = (vh / s).toInt().coerceIn(1, d.height)
        if (d.width - cw < 8 && d.height - ch < 8) return
        val out = Bitmap.createBitmap(d, (d.width - cw) / 2, (d.height - ch) / 2, cw, ch, Matrix().apply { postRotate(extra.toFloat()) }, true)
        val bos = ByteArrayOutputStream(); out.compress(Bitmap.CompressFormat.JPEG, 92, bos)
        contentResolver.openOutputStream(uri, "wt")?.use { it.write(bos.toByteArray()) }
    }

    private fun stopCamera() {
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        mode = "off"
        try { provider?.unbindAll() } catch (_: Exception) {}
        camera = null
        capture = null
        camBox.visibility = View.GONE
        overlay.setKind("", 0f, 1f)
        emit(JSONObject().put("k", "state").put("msg", "off"))
    }

    @OptIn(ExperimentalGetImage::class)
    private fun analyze(proxy: ImageProxy) {
        val m = mode
        val now = SystemClock.elapsedRealtime()
        val media = proxy.image
        if (m == "off" || paused || media == null || now - lastRun < (if (m == "free") 700 else 250) || !busy.compareAndSet(false, true)) {   // free(본체 사진) = 글자만 · 0.7초마다 (그래픽카드 GEFORCE/RADEON 확인)
            proxy.close(); return
        }
        lastRun = now
        val pm = try { inFrameMap(rotate(proxy.toBitmap(), proxy.imageInfo.rotationDegrees)) } catch (e: Exception) { proxy.close(); busy.set(false); return }
        proxy.close()
        val bmp = pm.first; val toView = pm.second
        val img = InputImage.fromBitmap(bmp, 0)
        val w = bmp.width; val h = bmp.height
        runRecognition(img, m == "doc") { out ->
            busy.set(false)
            if (toView != null) {   // AR : 글자 칸마다 화면 위치(0~1) [x0,y0,x1,y1]
                fun conv(a: JSONArray?): JSONArray { val o = JSONArray(); if (a == null) return o
                    for (i in 0 until a.length()) { val e = a.getJSONArray(i); val r = RectF(e.getDouble(1).toFloat(), e.getDouble(2).toFloat(), e.getDouble(3).toFloat(), e.getDouble(4).toFloat()); toView.mapRect(r)
                        o.put(JSONArray().put(r.left.toDouble()).put(r.top.toDouble()).put(r.right.toDouble()).put(r.bottom.toDouble())) }
                    return o }
                out.put("sl", conv(out.optJSONArray("lines"))).put("sc", conv(out.optJSONArray("codes")))
            }
            out.put("k", "live").put("w", w).put("h", h).put("ms", SystemClock.elapsedRealtime() - now)
            if (mode != "off" && !paused) emit(out)
        }
    }

    /** 글자(+바코드) 인식 → JSON {lines, codes} */
    private fun runRecognition(img: InputImage, withCodes: Boolean, done: (JSONObject) -> Unit) {
        val tText: Task<Text> = textRec.process(img)
        val tasks = mutableListOf<Task<*>>(tText)
        val tCode: Task<List<Barcode>>? = if (withCodes) barcodeRec.process(img) else null
        if (tCode != null) tasks.add(tCode)
        Tasks.whenAllComplete(tasks).addOnCompleteListener(camExec) {
            val out = JSONObject()
            val lines = JSONArray()
            if (tText.isSuccessful) {
                for (b in tText.result.textBlocks) for (ln in b.lines) {
                    val r = ln.boundingBox ?: Rect()
                    lines.put(JSONArray().put(ln.text).put(r.left).put(r.top).put(r.right).put(r.bottom))
                }
            } else out.put("textErr", tText.exception?.message ?: "?")
            out.put("lines", lines)
            val codes = JSONArray()
            if (tCode != null && tCode.isSuccessful) {
                for (bc in tCode.result) {
                    val r = bc.boundingBox ?: Rect()
                    codes.put(JSONArray().put(bc.rawValue ?: "").put(r.left).put(r.top).put(r.right).put(r.bottom))
                }
            }
            out.put("codes", codes)
            done(out)
        }
    }

    private fun rotate(b: Bitmap, deg: Int): Bitmap {
        if (deg % 360 == 0) return b
        return Bitmap.createBitmap(b, 0, 0, b.width, b.height, Matrix().apply { postRotate(deg.toFloat()) }, true)
    }
    /**
     * 틀 안만 잘라냄. b = 중력 기준으로 바로 선 사진(휴대폰을 눕혔으면 그만큼 돌아간 상태).
     * 화면(세로 고정) 방향으로 되돌려 틀 위치로 자른 뒤, 다시 글자가 바로 서게 돌림. 틀보다 사방 6% 넉넉하게.
     */
    private fun inFrame(b: Bitmap): Bitmap = inFrameMap(b).first

    /**
     * 틀 안만 잘라냄 + 잘라낸 사진의 점 → 화면 위치(0~1) 변환표 (AR 표시용).
     * b = 중력 기준으로 바로 선 사진. 틀이 없으면 자르지 않고 변환표만 만듦.
     */
    private fun inFrameMap(b: Bitmap): Pair<Bitmap, Matrix?> {
        val vw = overlay.vw.takeIf { it > 0f } ?: previewView.width.toFloat(); val vh = overlay.vh.takeIf { it > 0f } ?: previewView.height.toFloat()
        if (vw <= 0f || vh <= 0f) return Pair(b, null)
        val extra = (360 - rot * 90) % 360
        val fr = overlay.fr
        val dw = if (extra % 180 == 0) b.width.toFloat() else b.height.toFloat(); val dh = if (extra % 180 == 0) b.height.toFloat() else b.width.toFloat()
        val s = if (fitMode) minOf(vw / dw, vh / dh) else maxOf(vw / dw, vh / dh); val dx = (vw - dw * s) / 2; val dy = (vh - dh * s) / 2 + (if (fitMode) shiftY else 0f)   // v1.0.15 : 위로 올린 만큼 · 미리보기 FILL_CENTER · v1.0.6 FIT_CENTER
        var l = 0f; var t = 0f; var w = dw; var h = dh
        val out: Bitmap
        if (fr != null) {
            val d = rotate(b, (360 - extra) % 360)                   // 화면 방향
            val mx = fr.width() * vw * 0.06f; val my = fr.height() * vh * 0.06f
            l = ((fr.left * vw - mx - dx) / s).coerceIn(0f, dw - 2); t = ((fr.top * vh - my - dy) / s).coerceIn(0f, dh - 2)
            val r = ((fr.right * vw + mx - dx) / s).coerceIn(l + 1, dw); val btm = ((fr.bottom * vh + my - dy) / s).coerceIn(t + 1, dh)
            l = l.toInt().toFloat(); t = t.toInt().toFloat(); w = (r - l).toInt().coerceAtLeast(1).toFloat(); h = (btm - t).toInt().coerceAtLeast(1).toFloat()
            out = Bitmap.createBitmap(d, l.toInt(), t.toInt(), w.toInt(), h.toInt(), Matrix().apply { postRotate(extra.toFloat()) }, true)
        } else out = b
        // 앞으로 : 잘린 조각(0..w,0..h)을 extra 만큼 돌린 뒤 0,0 으로 당김 → 그 반대로 되돌리면 조각 좌표 → +l,t → 화면
        val fwd = Matrix().apply { postRotate(extra.toFloat()) }
        val rr = RectF(0f, 0f, w, h); fwd.mapRect(rr); fwd.postTranslate(-rr.left, -rr.top)
        val inv = Matrix(); if (!fwd.invert(inv)) return Pair(out, null)
        inv.postTranslate(l, t); inv.postScale(s, s); inv.postTranslate(dx, dy); inv.postScale(1f / vw, 1f / vh)
        return Pair(out, inv)
    }

    /** v1.0.x : 선명도 점수(0~100, 높을수록 선명) — 가로 800px 로 줄여 회색조 변화량을 5x5 흐림 뒤와 비교 (흐린 사진일수록 흐려져도 변화가 안 줄어 점수가 낮음) */
    private fun sharpScore(src: Bitmap): Double {
        val w = 800; val h = maxOf(8, (src.height * w.toFloat() / src.width).toInt())
        val sm = Bitmap.createScaledBitmap(src, w, h, true)
        val px = IntArray(w * h); sm.getPixels(px, 0, w, 0, 0, w, h); if (sm !== src) sm.recycle()
        val a = FloatArray(w * h) { i -> val c = px[i]; 0.299f * ((c shr 16) and 255) + 0.587f * ((c shr 8) and 255) + 0.114f * (c and 255) }
        val tmp = FloatArray(w * h); val b = FloatArray(w * h)
        for (y in 0 until h) for (x in 0 until w) { var t = 0f; for (d in -2..2) t += a[y * w + (x + d).coerceIn(0, w - 1)]; tmp[y * w + x] = t / 5f }
        for (y in 0 until h) for (x in 0 until w) { var t = 0f; for (d in -2..2) t += tmp[(y + d).coerceIn(0, h - 1) * w + x]; b[y * w + x] = t / 5f }
        fun grad(m: FloatArray): Double { var g = 0.0; for (y in 0 until h - 1) for (x in 0 until w - 1) { val i = y * w + x; g += Math.abs(m[i + 1] - m[i]) + Math.abs(m[i + w] - m[i]) }; return g }
        val g1 = grad(a); if (g1 <= 0.0) return 0.0
        return (1.0 - grad(b) / g1) * 100.0
    }

    private fun photoRows(limit: Int): String {
        val arr = org.json.JSONArray()
        val q = contentResolver.query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            arrayOf(MediaStore.Images.Media._ID, MediaStore.Images.Media.DISPLAY_NAME, MediaStore.Images.Media.DATE_ADDED),
            MediaStore.Images.Media.RELATIVE_PATH + " LIKE ?", arrayOf("Pictures/조립검수%"), MediaStore.Images.Media.DATE_ADDED + " DESC")
        val nas = try { Nas.marks(this) } catch (_: Throwable) { emptyMap() }   // v1.0.7 : NAS 전송 표시 (s: 0 대기 · 1 올림)
        q?.use { c -> var n = 0; while (c.moveToNext() && n < limit) {
            val id = c.getLong(0); val u = android.content.ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id)
            val o = JSONObject().put("u", u.toString()).put("n", c.getString(1) ?: "").put("t", c.getLong(2)); nas[u.toString()]?.let { o.put("s", it) }
            arr.put(o); n++ } }
        return arr.toString()
    }
    private fun photoData(uri: String, px: Int, q: Int): String {
        val u = Uri.parse(uri)
        val bmp = ImageDecoder.decodeBitmap(ImageDecoder.createSource(contentResolver, u)) { dec, info, _ ->
            val big = maxOf(info.size.width, info.size.height); var s = 1; while (big / (s * 2) >= px) s *= 2
            dec.setTargetSampleSize(s); dec.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }
        val bo = ByteArrayOutputStream(); bmp.compress(Bitmap.CompressFormat.JPEG, q, bo)
        return "data:image/jpeg;base64," + android.util.Base64.encodeToString(bo.toByteArray(), android.util.Base64.NO_WRAP)
    }

    private fun takeShot(save: Boolean, tag: String) {
        val cap = capture
        if (cap == null) { emit(JSONObject().put("k", "err").put("msg", "이 기종은 고화질 촬영을 지원하지 않습니다.").put("tag", tag)); return }
        val t0 = SystemClock.elapsedRealtime()
        if (save) {
            // v1.0.14 : 웹이 "종류|파일이름"으로 주면 그 이름 그대로 (예: 29091416-1) · 같은 이름이 있으면 폰이 (1)을 붙임
            val name = if (tag.contains("|")) tag.substringAfter("|") else "검수_" + SimpleDateFormat("yyyyMMdd_HHmmss", Locale.KOREA).format(Date()) + (if (tag.isNotBlank()) "_$tag" else "")
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, name.replace(Regex("[^0-9A-Za-z가-힣_\\-]"), "_"))
                put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/조립검수")
            }
            val opts = ImageCapture.OutputFileOptions.Builder(contentResolver, MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values).build()
            cap.takePicture(opts, camExec, object : ImageCapture.OnImageSavedCallback {
                override fun onImageSaved(res: ImageCapture.OutputFileResults) {
                    val uri: Uri? = res.savedUri
                    if (uri == null) { emit(JSONObject().put("k", "shot").put("tag", tag).put("saved", false)); return }
                    if (ratio == "full") try { cropToView(uri) } catch (_: Throwable) {}
                    try {
                        val src = ImageDecoder.decodeBitmap(ImageDecoder.createSource(contentResolver, uri)) { dec, info, _ ->
                            val big = maxOf(info.size.width, info.size.height); var s = 1; while (big / (s * 2) >= 2600) s *= 2
                            dec.setTargetSampleSize(s); dec.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                        }
                        val sharp = try { sharpScore(src) } catch (_: Throwable) { -1.0 }
                        val img = InputImage.fromBitmap(inFrame(src), 0)
                        runRecognition(img, true) { out ->
                            if (sharp >= 0) out.put("sharp", Math.round(sharp * 10) / 10.0)
                            out.put("k", "shot").put("tag", tag).put("saved", true).put("uri", uri.toString())
                                .put("w", img.width).put("h", img.height).put("ms", SystemClock.elapsedRealtime() - t0)
                            emit(out)
                        }
                    } catch (e: Exception) {
                        emit(JSONObject().put("k", "shot").put("tag", tag).put("saved", true).put("uri", uri.toString()).put("msg", e.message ?: ""))
                    }
                }
                override fun onError(e: ImageCaptureException) {
                    emit(JSONObject().put("k", "err").put("tag", tag).put("msg", "사진 저장 실패: ${e.message}"))
                }
            })
        } else {
            cap.takePicture(camExec, object : ImageCapture.OnImageCapturedCallback() {
                @OptIn(ExperimentalGetImage::class)
                override fun onCaptureSuccess(image: ImageProxy) {
                    val media = image.image
                    if (media == null) { image.close(); emit(JSONObject().put("k", "err").put("tag", tag).put("msg", "촬영 실패")); return }
                    val bmp = try { inFrame(rotate(image.toBitmap(), image.imageInfo.rotationDegrees)) } catch (e: Exception) { image.close(); emit(JSONObject().put("k", "err").put("tag", tag).put("msg", "촬영 실패")); return }
                    image.close()
                    val img = InputImage.fromBitmap(bmp, 0); val w = bmp.width; val h = bmp.height
                    runRecognition(img, true) { out ->
                        out.put("k", "shot").put("tag", tag).put("saved", false).put("w", w).put("h", h).put("ms", SystemClock.elapsedRealtime() - t0)
                        emit(out)
                    }
                }
                override fun onError(e: ImageCaptureException) {
                    emit(JSONObject().put("k", "err").put("tag", tag).put("msg", "촬영 실패: ${e.message}"))
                }
            })
        }
    }

    // v1.0.x : 저장된 CMOS 사진 위에 주문번호(좌상단 파랑) + 사양 결과 칩(좌하단)을 그려서 같은 파일에 덮어씀
    private fun stampPhoto(uriStr: String, json: String) {
        try {
            val j = JSONObject(json); val order = j.optString("order"); val arr = j.optJSONArray("items") ?: JSONArray()
            val uri = Uri.parse(uriStr)
            val bmp = ImageDecoder.decodeBitmap(ImageDecoder.createSource(contentResolver, uri)) { dec, info, _ ->
                val big = maxOf(info.size.width, info.size.height); var s = 1; while (big / s > 4600) s *= 2
                dec.setTargetSampleSize(s); dec.allocator = ImageDecoder.ALLOCATOR_SOFTWARE; dec.isMutableRequired = true
            }
            val cv = Canvas(bmp); val W = bmp.width.toFloat(); val H = bmp.height.toFloat(); val u = W / 1600f
            val fill = Paint(Paint.ANTI_ALIAS_FLAG); val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 2f * u }
            val tp = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = Typeface.DEFAULT_BOLD }
            val pad = 14f * u; val rad = 12f * u; val mg = 26f * u
            if (order.isNotBlank()) {
                tp.textSize = 34f * u; tp.color = Color.WHITE
                val t = "주문번호  $order"; val tw = tp.measureText(t); val fm = tp.fontMetrics; val th = fm.descent - fm.ascent
                val r = RectF(mg, mg, mg + tw + 2 * pad + 6f * u, mg + th + 2 * pad)
                fill.color = Color.argb(205, 20, 90, 200); line.color = Color.argb(200, 170, 210, 255)
                cv.drawRoundRect(r, rad, rad, fill); cv.drawRoundRect(r, rad, rad, line)
                cv.drawText(t, r.left + pad + 3f * u, r.top + pad - fm.ascent, tp)
            }
            val n = arr.length(); tp.textSize = 30f * u
            val fm = tp.fontMetrics; val th = fm.descent - fm.ascent; val ch = th + 2 * pad; val gap = 10f * u; val ic = th * 0.8f
            val maxW = W * 0.66f
            var y = H - mg - ch
            for (i in n - 1 downTo 0) {
                val o = arr.getJSONObject(i); val st = o.optString("st"); var t = o.optString("t")
                while (t.length > 4 && tp.measureText(t) + ic + 3 * pad > maxW) t = t.substring(0, t.length - 2) + "…"
                val cw = tp.measureText(t) + ic + 3 * pad
                val r = RectF(mg, y, mg + cw, y + ch)
                val (f, s2, tc) = when (st) {
                    "ok" -> Triple(Color.argb(200, 12, 70, 40), Color.argb(170, 120, 220, 160), Color.rgb(225, 250, 235))
                    "bad" -> Triple(Color.argb(210, 130, 25, 25), Color.argb(200, 255, 150, 150), Color.rgb(255, 232, 232))
                    else -> Triple(Color.argb(205, 110, 80, 10), Color.argb(190, 255, 210, 120), Color.rgb(255, 240, 210))
                }
                fill.color = f; line.color = s2; cv.drawRoundRect(r, rad, rad, fill); cv.drawRoundRect(r, rad, rad, line)
                val ip = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 4f * u; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND; color = tc }
                val ix = r.left + pad; val iy = r.top + (ch - ic) / 2
                val p = Path()
                when (st) {
                    "ok" -> { p.moveTo(ix, iy + ic * 0.55f); p.lineTo(ix + ic * 0.38f, iy + ic * 0.92f); p.lineTo(ix + ic, iy + ic * 0.12f) }
                    "bad" -> { p.moveTo(ix + ic * 0.1f, iy + ic * 0.1f); p.lineTo(ix + ic * 0.9f, iy + ic * 0.9f); p.moveTo(ix + ic * 0.9f, iy + ic * 0.1f); p.lineTo(ix + ic * 0.1f, iy + ic * 0.9f) }
                    else -> { p.moveTo(ix + ic * 0.5f, iy + ic * 0.1f); p.lineTo(ix + ic * 0.5f, iy + ic * 0.62f); p.moveTo(ix + ic * 0.5f, iy + ic * 0.9f); p.lineTo(ix + ic * 0.5f, iy + ic * 0.92f) }
                }
                cv.drawPath(p, ip)
                tp.color = tc; cv.drawText(t, ix + ic + pad, r.top + pad - fm.ascent, tp)
                y -= ch + gap
            }
            val bos = ByteArrayOutputStream(); bmp.compress(Bitmap.CompressFormat.JPEG, 92, bos)
            contentResolver.openOutputStream(uri, "wt")?.use { it.write(bos.toByteArray()) } ?: throw Exception("파일을 열 수 없음")
            emit(JSONObject().put("k", "stamp").put("saved", true))
        } catch (e: Throwable) {
            emit(JSONObject().put("k", "stamp").put("saved", false).put("msg", e.message ?: e.javaClass.simpleName))
        }
    }

    // ───────────── JS 브리지 ─────────────
    inner class Bridge {
        @JavascriptInterface fun start(pct: Int, m: String) { runOnUiThread { startCamera(pct, if (m == "cmos" || m == "free") m else "doc") } }
        @JavascriptInterface fun frame(state: Int) { runOnUiThread { overlay.setState(state) } }
        /** 맞춤 틀: kind = "" (없음 · 화면 전체 인식) / "doc" 세로 / "cmos" 가로 · top~bottom = 틀이 들어갈 세로 범위(0~1) · 틀이 있으면 틀 안만 인식 */
        @JavascriptInterface fun setFrame(kind: String, top: Double, bottom: Double) { runOnUiThread { overlay.setKind(if (kind == "doc" || kind == "cmos") kind else "", top.toFloat(), bottom.toFloat()) } }
        /** 화면 비율 위치(0~1)에 초점 */
        @JavascriptInterface fun focus(x: Double, y: Double) { runOnUiThread {
            val cam = camera ?: return@runOnUiThread
            val pt = previewView.meteringPointFactory.createPoint((x * previewView.width).toFloat(), (y * previewView.height).toFloat() - shiftY)
            cam.cameraControl.startFocusAndMetering(FocusMeteringAction.Builder(pt).build())
        } }
        @JavascriptInterface fun stop() { runOnUiThread { stopCamera() } }
        @JavascriptInterface fun pause(on: Boolean) { paused = on }
        @JavascriptInterface fun setMode(m: String) { mode = if (m == "cmos") "cmos" else if (m == "off") "off" else "doc" }
        @JavascriptInterface fun shot(save: Boolean, tag: String) { runOnUiThread { takeShot(save, tag) } }
        @JavascriptInterface fun stamp(uri: String, json: String) { camExec.execute { stampPhoto(uri, json) } }
        @JavascriptInterface fun torch(on: Boolean) { runOnUiThread { camera?.cameraControl?.enableTorch(on) } }
        @JavascriptInterface fun beep(kind: String) {
            runOnUiThread {
                try {
                    val t = tone ?: ToneGenerator(AudioManager.STREAM_NOTIFICATION, 80).also { tone = it }
                    t.startTone(if (kind == "bad") ToneGenerator.TONE_PROP_NACK else ToneGenerator.TONE_PROP_ACK, 200)
                } catch (_: Exception) {}
            }
        }
        @JavascriptInterface fun photoList(limit: Int): String = try { photoRows(limit) } catch (e: Throwable) { "[]" }
        @JavascriptInterface fun photoThumb(uri: String, px: Int): String = try { photoData(uri, px, 70) } catch (e: Throwable) { "" }
        @JavascriptInterface fun photoFull(uri: String, px: Int): String = try { photoData(uri, px, 85) } catch (e: Throwable) { "" }
        @JavascriptInterface fun photoDelete(uri: String): Boolean = try { contentResolver.delete(Uri.parse(uri), null, null) > 0 } catch (e: Throwable) { false }
        @JavascriptInterface fun version(): String = appVersion()
        // ── v1.0.7 : NAS 자동 업로드 ──
        /** 사진을 보낼 목록에 추가 (도장 찍기 뒤에 실행되도록 같은 작업 줄에 넣음) */
        @JavascriptInterface fun nasAdd(uri: String, order: String, name: String) { try { camExec.execute { try { Nas.add(applicationContext, uri, order, name) } catch (_: Throwable) {} } } catch (_: Throwable) {} }
        @JavascriptInterface fun nasState(): String = try { Nas.state(applicationContext) } catch (_: Throwable) { "{}" }
        @JavascriptInterface fun nasSetOn(on: Boolean) { try { Nas.setOn(applicationContext, on) } catch (_: Throwable) {} }
        /** 계정 확인 후 저장 → 결과는 __cam({k:"nas", ok, msg}) */
        @JavascriptInterface fun nasLogin(id: String, pw: String) { Thread { emit(try { Nas.test(applicationContext, id, pw) } catch (e: Throwable) { JSONObject().put("k", "nas").put("ok", false).put("msg", e.message ?: "") }) }.start() }
        @JavascriptInterface fun nasLogout() { try { Nas.clearAccount(applicationContext) } catch (_: Throwable) {} }
        @JavascriptInterface fun nasNow() { try { Nas.now(applicationContext, true) } catch (_: Throwable) {} }
        /** 배터리 최적화 제외 여부 · 요청 (삼성 절전이 백그라운드 전송을 막지 않게) */
        @JavascriptInterface fun nasBatteryOk(): Boolean = try { (getSystemService(Context.POWER_SERVICE) as android.os.PowerManager).isIgnoringBatteryOptimizations(packageName) } catch (_: Throwable) { false }
        @JavascriptInterface fun nasBattery() { runOnUiThread { try { startActivity(Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) } catch (_: Throwable) { try { startActivity(Intent(android.provider.Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } catch (_: Throwable) {} } } }
        // v1.0.10 : 컴퓨존 '조립완료 사진 업로드'를 앱 안에서 열기 (CzActivity) · order = 목록에서 표시할 주문 (없으면 "")
        @JavascriptInterface fun czOpen(order: String) { runOnUiThread { try { startActivity(Intent(this@MainActivity, CzActivity::class.java).putExtra(CzActivity.EXTRA_ORDER, order)) } catch (_: Throwable) {} } }
        // 컴퓨존 재고조사를 편한 화면으로 열기 (InvActivity)
        @JavascriptInterface fun czInv() { runOnUiThread { try { startActivity(Intent(this@MainActivity, InvActivity::class.java)) } catch (_: Throwable) {} } }
        // v1.0.17 : 사진 업로드 덧대는 화면 모양 A · B · C · off
        @JavascriptInterface fun czSkinGet(): String = try { CzActivity.skin(applicationContext) } catch (_: Throwable) { "A" }
        @JavascriptInterface fun czSkinSet(v: String) { try { CzActivity.setSkin(applicationContext, v) } catch (_: Throwable) {} }
        @JavascriptInterface fun czMarks(): String = try { CzActivity.marks(applicationContext).toString() } catch (_: Throwable) { "{}" }
        @JavascriptInterface fun versionCode(): Int = try { @Suppress("DEPRECATION") packageManager.getPackageInfo(packageName, 0).versionCode } catch (_: Exception) { 0 }
        /** 확대 0~1 (0 = 기본) */
        @JavascriptInterface fun zoom(r: Double) { runOnUiThread { try { camera?.cameraControl?.setLinearZoom(r.toFloat().coerceIn(0f, 1f)) } catch (_: Exception) {} } }
        /** 배율 범위 (예: {"min":0.6,"max":10,"r":1}) — 0.6 = 초광각 (기기가 지원할 때만) */
        @JavascriptInterface fun zoomInfo(): String = try {
            val z = camera?.cameraInfo?.zoomState?.value
            if (z == null) "{}" else JSONObject().put("min", z.minZoomRatio.toDouble()).put("max", z.maxZoomRatio.toDouble()).put("r", z.zoomRatio.toDouble()).toString()
        } catch (_: Exception) { "{}" }
        /** v1.0.6 : 미리보기 = 찍히는 사진 전체 (FIT) 켜기/끄기 — 조립QC 웹이 켬 · 예전 화면은 그대로(FILL) */
        @JavascriptInterface fun setFit(on: Boolean) { runOnUiThread { fitWant = on; applyFit() } }
        /** v1.0.x : 사진 비율 34 · 916 · full — 바뀌면 카메라 다시 묶음 (켜져 있을 때만) */
        @JavascriptInterface fun setRatio(r: String) { runOnUiThread { try {
            val v = if (r == "34" || r == "full") r else "916"; if (v == ratio) return@runOnUiThread
            ratio = v; applyFit(); val p = provider; if (p != null && camera != null) bindCam(p)
        } catch (_: Exception) {} } }
        @JavascriptInterface fun ratio(): String = ratio
        @JavascriptInterface fun setPreviewTop(f: Double) { runOnUiThread { topFrac = if (f >= 0.0 && f < 0.5) f.toFloat() else -1f; applyShift() } }
        /** 찍히는 사진 비율 (긴 변 / 짧은 변) — 모르면 0 */
        @JavascriptInterface fun photoAspect(): Double = try { if (ratio == "full" && previewView.width > 0) maxOf(previewView.width, previewView.height).toDouble() / minOf(previewView.width, previewView.height) else run { val r = capture?.resolutionInfo?.resolution; if (r == null || r.width <= 0 || r.height <= 0) 0.0 else maxOf(r.width, r.height).toDouble() / minOf(r.width, r.height) } } catch (_: Exception) { 0.0 }
        /** 배율 직접 지정 (0.6 · 1 · 2 · 3 …) — 범위 밖이면 가장 가까운 값 */
        @JavascriptInterface fun zoomTo(r: Double) { runOnUiThread { try {
            val c = camera ?: return@runOnUiThread; val z = c.cameraInfo.zoomState.value
            val v = if (z == null) r.toFloat() else r.toFloat().coerceIn(z.minZoomRatio, z.maxZoomRatio)
            c.cameraControl.setZoomRatio(v)
        } catch (_: Exception) {} } }
        /** 밝기 보정 (EV, 예: -0.7 = 조금 어둡게 → 모니터 글자 번짐 줄임) */
        @JavascriptInterface fun exposure(ev: Double) { runOnUiThread { try {
            val c = camera ?: return@runOnUiThread; val st = c.cameraInfo.exposureState
            if (!st.isExposureCompensationSupported) return@runOnUiThread
            val step = st.exposureCompensationStep.toFloat(); val r = st.exposureCompensationRange
            val idx = if (step > 0f) Math.round(ev.toFloat() / step).coerceIn(r.lower, r.upper) else 0
            c.cameraControl.setExposureCompensationIndex(idx)
        } catch (_: Exception) {} } }
        /** 진동 (ms) */
        @JavascriptInterface fun vibrate(ms: Int) { try {
            @Suppress("DEPRECATION") val v = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
            v.vibrate(VibrationEffect.createOneShot(ms.toLong().coerceIn(10, 600), VibrationEffect.DEFAULT_AMPLITUDE))
        } catch (_: Exception) {} }
        /** 외부 브라우저로 열기 (앱 업데이트 받기) */
        /** v1.0.14 : 카메라 화면은 상태바 · 아래 막대까지 꽉 차게 (투명) */
        @JavascriptInterface fun immersive(on: Boolean) { runOnUiThread { try {
            @Suppress("DEPRECATION") window.decorView.systemUiVisibility = if (on) (View.SYSTEM_UI_FLAG_LAYOUT_STABLE or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION) else 0
            val c = if (on) Color.TRANSPARENT else Color.rgb(15, 30, 61); window.statusBarColor = c; window.navigationBarColor = c
        } catch (_: Exception) {} } }
        /** 상태바 · 아래 막대 높이 (dp) → 웹이 버튼을 그만큼 띄움 */
        @JavascriptInterface fun insets(): String = try {
            val d = resources.displayMetrics.density; val w = window.decorView.rootWindowInsets
            @Suppress("DEPRECATION") JSONObject().put("t", (w?.systemWindowInsetTop ?: 0) / d).put("b", (w?.stableInsetBottom ?: 0) / d).toString()
        } catch (_: Exception) { "{\"t\":24,\"b\":24}" }
        @JavascriptInterface fun openUrl(url: String) { runOnUiThread { try { if (url.startsWith("https://")) startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (_: Exception) {} } }
    }
}

/** 카메라 화면 위 맞춤 틀 — 전표는 세로 틀, CMOS는 모니터 모양 가로 틀 (휴대폰을 눕히면 같이 돌아감) */
class FrameOverlay(ctx: Context) : View(ctx) {
    private var mode = "off"
    private var state = 0
    private var rot = 0
    private val dim = Paint().apply { color = Color.argb(60, 0, 0, 0) }
    private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.ROUND }
    private val txt = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; textAlign = Paint.Align.CENTER; isFakeBoldText = true }
    private val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(150, 0, 0, 0) }
    init { isClickable = false; isFocusable = false }
    @Volatile var fr: RectF? = null      // 틀 위치 (화면 대비 0~1) · 인식할 때 이 안만 자름
    @Volatile var vw = 0f
    @Volatile var vh = 0f
    private var band0 = 0f
    private var band1 = 1f
    fun setKind(k: String, top: Float, bottom: Float) { mode = k; state = 0; band0 = top.coerceIn(0f, 0.9f); band1 = bottom.coerceIn(band0 + 0.1f, 1f); if (k != "doc" && k != "cmos") fr = null; invalidate() }
    fun setState(s: Int) { state = s; invalidate() }
    fun setRot(r: Int) { rot = r; invalidate() }

    override fun onDraw(c: Canvas) {
        if (mode != "doc" && mode != "cmos") { fr = null; return }
        val W = width.toFloat(); val H = height.toFloat(); if (W <= 0 || H <= 0) return
        val side = rot == 1 || rot == 3   // 휴대폰을 옆으로 눕힘
        // 틀 비율(가로/세로, 화면 기준): 전표 = A4 세로, CMOS = 16:9 모니터
        var ar = if (mode == "doc") 1f / 1.414f else 16f / 9f
        if (side) ar = 1f / ar
        val bandH = H * (band1 - band0)
        // v1.0.x : 가로로 눕혔을 때는 틀을 최대한 크게 (제목·사양표는 틀 위에 반투명으로 겹침)
        var fw = W * (if (side) 0.97f else 0.88f); var fh = fw / ar
        val cap = if (side) 0.99f else 0.94f
        if (fh > bandH * cap) { fh = bandH * cap; fw = fh * ar }
        val l = (W - fw) / 2; val t = H * band0 + (bandH - fh) / 2
        val r = RectF(l, t, l + fw, t + fh)
        vw = W; vh = H; fr = RectF(r.left / W, r.top / H, r.right / W, r.bottom / H)
        val hole = Path().apply { fillType = Path.FillType.EVEN_ODD; addRect(0f, 0f, W, H, Path.Direction.CW); addRoundRect(r, 18f, 18f, Path.Direction.CW) }
        c.drawPath(hole, dim)
        val col = when (state) { 1 -> Color.rgb(250, 204, 21); 2 -> Color.rgb(90, 155, 248); 3 -> Color.rgb(239, 68, 68); else -> Color.WHITE }
        // v1.0.12 : 스캔 틀 = 둥근 모서리 4개만 (B612 · 인스타 느낌)
        line.color = col; line.strokeWidth = W * 0.011f; line.setShadowLayer(6f, 0f, 1f, Color.argb(90, 0, 0, 0))
        val k = minOf(fw, fh) * 0.16f; val rr = minOf(k * 0.55f, 36f)
        listOf(Pair(r.left, r.top), Pair(r.right, r.top), Pair(r.left, r.bottom), Pair(r.right, r.bottom)).forEach { (x, y) ->
            val sx = if (x == r.left) 1f else -1f; val sy = if (y == r.top) 1f else -1f
            val pth = Path().apply { moveTo(x, y + sy * k); lineTo(x, y + sy * rr); quadTo(x, y, x + sx * rr, y); lineTo(x + sx * k, y) }
            c.drawPath(pth, line)
        }
    }
}
