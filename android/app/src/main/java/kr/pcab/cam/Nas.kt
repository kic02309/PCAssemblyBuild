package kr.pcab.cam

import android.content.Context
import android.net.Uri
import android.provider.MediaStore
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequest
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URL
import java.net.URLEncoder
import java.security.KeyStore
import java.security.cert.X509Certificate
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.net.ssl.HttpsURLConnection
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager

/**
 * v1.0.7 : 검수 사진 → 사내 시놀로지 NAS 자동 업로드 (File Station API)
 *  - 사원마다 NAS 아이디·비밀번호를 한 번 입력 → 비밀번호는 안드로이드 키 저장소(AES-GCM)로 암호화해서 이 폰에만 저장
 *  - 찍은 사진은 '보낼 목록'(filesDir/nas_queue.json)에 쌓임 → NAS에 닿으면(회사 와이파이) 순서대로 전송
 *  - 앱이 꺼져 있어도 WorkManager 가 15분마다 + 와이파이 연결 시 다시 시도
 *  - 폴더: {조립완료 사진}/2026년/12월/15일/{이름}/{주문번호}/파일 — 있으면 그 폴더로, 없으면 생성 (create_parents)
 *  - 같은 이름 파일이 이미 있으면 덮어쓰지 않고 '올림'으로 처리
 */
object Nas {
    const val HOST = "192.168.250.146"
    const val PORT = 6060
    private const val TOP = "조립완료 사진"
    private const val KEY = "pcab_nas_pw"
    private const val P = "nas"
    private const val KEEP_DAYS = 45L
    private val lock = Any()

    // ───────── 설정 ─────────
    private fun sp(c: Context) = c.getSharedPreferences(P, Context.MODE_PRIVATE)
    fun isOn(c: Context) = sp(c).getBoolean("on", false)
    fun setOn(c: Context, on: Boolean) { sp(c).edit().putBoolean("on", on).apply(); if (on) { periodic(c); now(c) } }
    fun account(c: Context): String = sp(c).getString("id", "") ?: ""
    private fun password(c: Context): String = try { dec(sp(c).getString("pw", "") ?: "") } catch (_: Throwable) { "" }
    fun clearAccount(c: Context) { sp(c).edit().remove("id").remove("pw").remove("base").remove("authBad").putBoolean("on", false).apply() }

    fun state(c: Context): String {
        val s = sp(c); var wait = 0; var done = 0
        synchronized(lock) { val q = load(c); for (i in 0 until q.length()) { val st = q.getJSONObject(i).optInt("s"); if (st == 0) wait++ else if (st == 1) done++ } }
        return JSONObject().put("on", s.getBoolean("on", false)).put("id", s.getString("id", "")).put("has", !s.getString("pw", "").isNullOrEmpty())
            .put("base", s.getString("base", "")).put("wait", wait).put("sent", done).put("last", s.getLong("last", 0)).put("err", s.getString("err", ""))
            .put("errT", s.getLong("errT", 0)).put("authBad", s.getBoolean("authBad", false)).put("host", "$HOST:$PORT").toString()
    }

    // ───────── 보낼 목록 ─────────
    private fun qf(c: Context) = File(c.filesDir, "nas_queue.json")
    private fun load(c: Context): JSONArray = try { JSONArray(qf(c).readText()) } catch (_: Throwable) { JSONArray() }
    private fun save(c: Context, q: JSONArray) { val f = qf(c); val t = File(c.filesDir, "nas_queue.tmp"); t.writeText(q.toString()); t.renameTo(f) }

    /** 사진 1장을 보낼 목록에 추가 (꺼져 있거나 계정이 없으면 무시) */
    fun add(c: Context, uri: String, order: String, name: String) {
        if (!isOn(c) || account(c).isEmpty()) return
        if (uri.isBlank() || order.isBlank()) return
        synchronized(lock) {
            val q = load(c)
            for (i in 0 until q.length()) if (q.getJSONObject(i).optString("u") == uri) return
            again.set(true)
            q.put(JSONObject().put("u", uri).put("o", clean(order)).put("n", clean(name).ifBlank { account(c) }).put("t", System.currentTimeMillis()).put("s", 0))
            save(c, q)
        }
        now(c)
    }

    /** 사진첩 표시용 : uri → 0 대기 · 1 올림 */
    fun marks(c: Context): Map<String, Int> {
        val m = HashMap<String, Int>()
        synchronized(lock) { val q = load(c); for (i in 0 until q.length()) { val o = q.getJSONObject(i); val s = o.optInt("s"); if (s == 0 || s == 1) m[o.optString("u")] = s } }
        return m
    }

    private fun clean(s: String) = s.replace(Regex("[\\\\/:*?\"<>|\\n\\r\\t]"), "").trim()

    // ───────── 예약 (앱이 꺼져 있어도) ─────────
    fun periodic(c: Context) {
        val req = PeriodicWorkRequest.Builder(NasWorker::class.java, 15, TimeUnit.MINUTES)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.UNMETERED).build()).build()
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("nas-periodic", ExistingPeriodicWorkPolicy.KEEP, req)
    }
    fun now(c: Context, any: Boolean = false) {
        val req = OneTimeWorkRequest.Builder(NasWorker::class.java).setInitialDelay(if (any) 0 else 3, TimeUnit.SECONDS)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(if (any) NetworkType.CONNECTED else NetworkType.UNMETERED).build()).build()
        WorkManager.getInstance(c).enqueueUniqueWork("nas-now", ExistingWorkPolicy.APPEND_OR_REPLACE, req)
    }
    fun boot(c: Context) { if (isOn(c) && account(c).isNotEmpty()) { periodic(c); now(c) } }

    // ───────── 비밀번호 암호화 (안드로이드 키 저장소) ─────────
    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getEntry(KEY, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
        val g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        g.init(KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        return g.generateKey()
    }
    private fun enc(s: String): String {
        val ci = Cipher.getInstance("AES/GCM/NoPadding"); ci.init(Cipher.ENCRYPT_MODE, key())
        return Base64.encodeToString(ci.iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(ci.doFinal(s.toByteArray()), Base64.NO_WRAP)
    }
    private fun dec(s: String): String {
        if (s.isEmpty()) return ""
        val (iv, ct) = s.split(":").let { Base64.decode(it[0], Base64.NO_WRAP) to Base64.decode(it[1], Base64.NO_WRAP) }
        val ci = Cipher.getInstance("AES/GCM/NoPadding"); ci.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
        return String(ci.doFinal(ct))
    }

    // ───────── 시놀로지 API ─────────
    class NasErr(msg: String, val code: Int = 0) : Exception(msg)
    private class Api(val base: String, val paths: Map<String, Pair<String, Int>>) {
        var sid = ""
        fun url(api: String) = base + "/webapi/" + (paths[api]?.first ?: "entry.cgi")
        fun ver(api: String, want: Int) = minOf(want, paths[api]?.second ?: want)
    }

    private fun reachable(): Boolean = try { Socket().use { it.connect(InetSocketAddress(HOST, PORT), 2500) }; true } catch (_: Throwable) { false }

    private val trustAll: SSLContext by lazy {
        // 사내 NAS 는 자체 인증서인 경우가 많음 → 이 주소(HOST)에만 인증서 확인 생략
        SSLContext.getInstance("TLS").apply { init(null, arrayOf<TrustManager>(object : X509TrustManager {
            override fun checkClientTrusted(a: Array<X509Certificate>, b: String) {}
            override fun checkServerTrusted(a: Array<X509Certificate>, b: String) {}
            override fun getAcceptedIssuers(): Array<X509Certificate> = arrayOf()
        }), null) }
    }
    private fun open(u: String): HttpURLConnection {
        val c = URL(u).openConnection() as HttpURLConnection
        if (c is HttpsURLConnection && c.url.host == HOST) { c.sslSocketFactory = trustAll.socketFactory; c.setHostnameVerifier { h, _ -> h == HOST } }
        c.connectTimeout = 5000; c.readTimeout = 60000
        return c
    }
    private fun read(c: HttpURLConnection): JSONObject {
        val code = c.responseCode
        val txt = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
        c.disconnect()
        return try { JSONObject(txt) } catch (_: Throwable) { throw NasErr("NAS 응답을 읽지 못했어요 (HTTP $code)") }
    }
    private fun enc8(s: String) = URLEncoder.encode(s, "UTF-8")
    private fun form(m: Map<String, String>) = m.entries.joinToString("&") { enc8(it.key) + "=" + enc8(it.value) }
    private fun post(u: String, m: Map<String, String>): JSONObject {
        val c = open(u); c.requestMethod = "POST"; c.doOutput = true
        c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded; charset=utf-8")
        c.outputStream.use { it.write(form(m).toByteArray()) }
        return read(c)
    }
    private fun ok(j: JSONObject, what: String): JSONObject {
        if (j.optBoolean("success")) return j.optJSONObject("data") ?: JSONObject()
        val code = j.optJSONObject("error")?.optInt("code") ?: 0
        throw NasErr("$what 실패 (코드 $code)", code)
    }

    private fun connect(): Api {
        var last: Throwable? = null
        for (scheme in listOf("http", "https")) {
            val base = "$scheme://$HOST:$PORT"
            try {
                val j = post("$base/webapi/query.cgi", mapOf("api" to "SYNO.API.Info", "version" to "1", "method" to "query",
                    "query" to "SYNO.API.Auth,SYNO.FileStation.List,SYNO.FileStation.Upload,SYNO.FileStation.CreateFolder"))
                val d = ok(j, "NAS 확인"); val m = HashMap<String, Pair<String, Int>>()
                d.keys().forEach { k -> val o = d.getJSONObject(k); m[k] = o.optString("path", "entry.cgi") to o.optInt("maxVersion", 2) }
                return Api(base, m)
            } catch (e: Throwable) { last = e }
        }
        throw NasErr("NAS에 연결하지 못했어요 · 회사 와이파이인지 확인해 주세요" + (last?.message?.let { " ($it)" } ?: ""))
    }
    private fun login(a: Api, id: String, pw: String) {
        val j = post(a.url("SYNO.API.Auth"), mapOf("api" to "SYNO.API.Auth", "version" to a.ver("SYNO.API.Auth", 6).toString(), "method" to "login",
            "account" to id, "passwd" to pw, "session" to "FileStation", "format" to "sid"))
        if (!j.optBoolean("success")) {
            val code = j.optJSONObject("error")?.optInt("code") ?: 0
            throw NasErr(when (code) { 400 -> "아이디 또는 비밀번호가 맞지 않아요"; 401 -> "계정이 사용 중지되어 있어요"; 402 -> "이 계정은 파일 접근 권한이 없어요"; 403, 404, 406 -> "2단계 인증 계정은 아직 지원하지 않아요"; 407 -> "로그인 시도가 많아 NAS가 잠시 막았어요 · 잠시 뒤 다시"; else -> "로그인 실패 (코드 $code)" }, code)
        }
        a.sid = j.getJSONObject("data").getString("sid")
    }
    private fun logout(a: Api) { try { if (a.sid.isNotEmpty()) post(a.url("SYNO.API.Auth"), mapOf("api" to "SYNO.API.Auth", "version" to a.ver("SYNO.API.Auth", 6).toString(), "method" to "logout", "session" to "FileStation", "_sid" to a.sid)) } catch (_: Throwable) {} }

    private fun list(a: Api, path: String?): List<String> {
        val m = HashMap<String, String>(); m["api"] = "SYNO.FileStation.List"; m["version"] = a.ver("SYNO.FileStation.List", 2).toString(); m["_sid"] = a.sid
        if (path == null) { m["method"] = "list_share"; m["limit"] = "200" } else { m["method"] = "list"; m["folder_path"] = path; m["filetype"] = "dir"; m["limit"] = "2000" }
        val d = ok(post(a.url("SYNO.FileStation.List"), m), "폴더 보기")
        val arr = d.optJSONArray(if (path == null) "shares" else "files") ?: JSONArray()
        return (0 until arr.length()).map { arr.getJSONObject(it).optString("path") }
    }
    /** '조립완료 사진' 폴더를 공유 폴더들에서 찾음 (PC 드라이브 이름과 실제 공유 폴더 이름이 다를 수 있음) */
    private fun findBase(a: Api): String {
        val shares = list(a, null).sortedBy { if (it.contains("조립")) 0 else 1 }
        for (s in shares.take(40)) {
            val kids = try { list(a, s) } catch (_: Throwable) { continue }
            kids.firstOrNull { it.substringAfterLast('/') == TOP }?.let { return it }
        }
        throw NasErr("'$TOP' 폴더를 찾지 못했어요 · 이 계정에 그 폴더 권한이 있는지 확인해 주세요")
    }
    private fun mkdir(a: Api, parent: String, name: String) {
        val j = post(a.url("SYNO.FileStation.CreateFolder"), mapOf("api" to "SYNO.FileStation.CreateFolder", "version" to a.ver("SYNO.FileStation.CreateFolder", 2).toString(),
            "method" to "create", "folder_path" to JSONArray().put(parent).toString(), "name" to JSONArray().put(name).toString(), "force_parent" to "true", "_sid" to a.sid))
        ok(j, "폴더 만들기")
    }
    private fun upload(a: Api, c: Context, dir: String, fileName: String, uri: Uri) {
        val b = "----pcab" + System.nanoTime()
        val u = a.url("SYNO.FileStation.Upload") + "?api=SYNO.FileStation.Upload&version=" + a.ver("SYNO.FileStation.Upload", 2) + "&method=upload&_sid=" + enc8(a.sid)
        // 길이를 미리 알려 주고 보냄 (NAS 쪽이 chunked 업로드를 거부하는 경우가 있음)
        val img = (try { c.contentResolver.openInputStream(uri) } catch (_: Throwable) { null } ?: throw NasErr("사진 파일 없음", -1)).use { it.readBytes() }
        val head = ("--$b\r\nContent-Disposition: form-data; name=\"path\"\r\n\r\n$dir\r\n" +
            "--$b\r\nContent-Disposition: form-data; name=\"create_parents\"\r\n\r\ntrue\r\n" +
            "--$b\r\nContent-Disposition: form-data; name=\"overwrite\"\r\n\r\nfalse\r\n" +
            "--$b\r\nContent-Disposition: form-data; name=\"file\"; filename=\"${fileName.replace("\"", "")}\"\r\nContent-Type: image/jpeg\r\n\r\n").toByteArray()
        val tail = "\r\n--$b--\r\n".toByteArray()
        val h = open(u); h.requestMethod = "POST"; h.doOutput = true; h.setFixedLengthStreamingMode(head.size + img.size + tail.size)
        h.setRequestProperty("Content-Type", "multipart/form-data; boundary=$b")
        h.outputStream.use { o -> o.write(head); o.write(img); o.write(tail) }
        val j = read(h)
        if (j.optBoolean("success")) return
        val code = j.optJSONObject("error")?.optInt("code") ?: 0
        if (code == 414) return   // 같은 이름 파일이 이미 있음 = 이미 올라간 것으로 봄 (덮어쓰지 않음)
        throw NasErr("업로드 실패 (코드 $code)", code)
    }

    /** 계정 확인 (설정 화면 [연결 확인 후 저장]) → 성공하면 암호화 저장 + 자동 업로드 켬 */
    fun test(c: Context, id: String, pw: String): JSONObject {
        val r = JSONObject().put("k", "nas")
        try {
            if (id.isBlank() || pw.isEmpty()) throw NasErr("아이디와 비밀번호를 넣어 주세요")
            if (!reachable()) throw NasErr("NAS에 닿지 않아요 · 회사 와이파이에서 다시 확인해 주세요")
            val a = connect(); login(a, id.trim(), pw)
            try {
                val base = findBase(a)
                sp(c).edit().putString("id", id.trim()).putString("pw", enc(pw)).putString("base", base).putBoolean("on", true).remove("err").remove("authBad").apply()
                periodic(c); now(c)
                r.put("ok", true).put("base", base).put("msg", "연결됨 · '$TOP' 폴더 쓰기 준비 완료")
            } finally { logout(a) }
        } catch (e: Throwable) { r.put("ok", false).put("msg", e.message ?: e.javaClass.simpleName) }
        return r
    }

    private fun day(t: Long): String = SimpleDateFormat("yyyy년/M월/d일", Locale.KOREA).format(Date(t))

    /** 보낼 목록 전송 (WorkManager 에서 호출) */
    private val running = java.util.concurrent.atomic.AtomicBoolean(false)
    private val again = java.util.concurrent.atomic.AtomicBoolean(false)
    /** v1.0.12 : 전송 중에 새 사진이 들어오거나 다른 예약이 겹치면, 지금 전송이 끝난 직후 목록을 다시 보고 이어서 보냄 */
    fun run(c: Context) {
        if (!running.compareAndSet(false, true)) { again.set(true); return }
        try { var n = 0; do { again.set(false); runOnce(c); n++ } while (again.get() && n < 5) } finally { running.set(false) }
        if (again.getAndSet(false)) now(c)
    }
    private fun runOnce(c: Context) {
        if (!isOn(c)) return
        val id = account(c); val pw = password(c)
        if (id.isEmpty() || pw.isEmpty()) return
        if (sp(c).getBoolean("authBad", false)) return   // 비밀번호가 틀린 상태 → 다시 입력할 때까지 시도 안 함 (NAS 자동 차단 방지)
        val pending = synchronized(lock) { val q = load(c); (0 until q.length()).map { q.getJSONObject(it) }.filter { it.optInt("s") == 0 } }
        if (pending.isEmpty()) { prune(c); return }
        if (!reachable()) { note(c, "NAS에 닿지 않음 · 회사 와이파이에서 자동 전송"); return }
        val a = try { connect().also { login(it, id, pw) } } catch (e: Throwable) {
            if (e is NasErr && e.code in listOf(400, 401, 402, 403, 404, 406)) { sp(c).edit().putBoolean("authBad", true).apply(); note(c, (e.message ?: "로그인 실패") + " · NAS 계정을 다시 입력해 주세요") }
            else note(c, e.message ?: "연결 실패"); return }
        try {
            var base = sp(c).getString("base", "") ?: ""
            if (base.isEmpty()) { base = findBase(a); sp(c).edit().putString("base", base).apply() }
            val made = HashSet<String>()
            for (it in pending) {
                val uri = Uri.parse(it.optString("u"))
                val fname = try { c.contentResolver.query(uri, arrayOf(MediaStore.Images.Media.DISPLAY_NAME), null, null, null)?.use { q -> if (q.moveToFirst()) q.getString(0) else null } } catch (_: Throwable) { null }
                if (fname == null) { mark(c, it.optString("u"), 2); continue }   // 폰에서 지운 사진 (흔들림 삭제 등) → 건너뜀
                val dir = base + "/" + day(it.optLong("t")) + "/" + it.optString("n") + "/" + it.optString("o")
                try {
                    try { upload(a, c, dir, fname, uri) }
                    catch (e: NasErr) {
                        if (e.code == -1) { mark(c, it.optString("u"), 2); continue }
                        if (made.contains(dir)) throw e
                        mkdir(a, dir.substringBeforeLast('/'), dir.substringAfterLast('/')); made.add(dir)   // 업로드가 폴더를 못 만들면 직접 만들고 한 번 더
                        upload(a, c, dir, fname, uri)
                    }
                    mark(c, it.optString("u"), 1)
                    sp(c).edit().putLong("last", System.currentTimeMillis()).remove("err").apply()
                } catch (e: Throwable) { note(c, e.message ?: "업로드 실패"); if (e is NasErr && e.code in listOf(105, 106, 107, 119)) break }
            }
        } catch (e: Throwable) { note(c, e.message ?: "전송 실패") }
        finally { logout(a) }
        prune(c)
    }
    private fun note(c: Context, m: String) { sp(c).edit().putString("err", m).putLong("errT", System.currentTimeMillis()).apply() }
    private fun mark(c: Context, u: String, s: Int) = synchronized(lock) {
        val q = load(c); for (i in 0 until q.length()) { val o = q.getJSONObject(i); if (o.optString("u") == u) { o.put("s", s); if (s == 1) o.put("at", System.currentTimeMillis()) } }; save(c, q)
    }
    /** 올린 지 오래된 기록 정리 (대기 중인 건 지우지 않음) */
    private fun prune(c: Context) = synchronized(lock) {
        val q = load(c); val cut = System.currentTimeMillis() - TimeUnit.DAYS.toMillis(KEEP_DAYS); val out = JSONArray()
        for (i in 0 until q.length()) { val o = q.getJSONObject(i); if (o.optInt("s") == 0 || o.optLong("t") > cut) out.put(o) }
        if (out.length() != q.length()) save(c, out)
    }
}

class NasWorker(ctx: Context, p: WorkerParameters) : Worker(ctx, p) {
    override fun doWork(): Result { try { Nas.run(applicationContext) } catch (_: Throwable) {}; return Result.success() }
}
