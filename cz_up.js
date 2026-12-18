/* PCAB-UP v1 (v36.20) — 조립QC : 컴퓨존 '조립완료 사진 업로드' 목록·주문 화면 위에 덧대는 화면 (A 어두운 톤 · B 흰색 · C 한 건씩)
 *  - 앱(CzActivity 1.0.17+)이 m.compuzone.co.kr/s_manager/assemble_upload_list.htm · assemble_upload_img.htm 에만 넣어 실행. 이 파일만 배포하면 APK 없이 바뀜
 *  - 모양은 검수 설정 '컴퓨존 > 사진 업로드 화면' (앱이 window.__pcabUpSkin 으로 넣어 줌)
 *  - 사진 올림 여부 = 컴퓨존 목록의 연보라 줄(#ccccf3) 그대로 (서버 기준)
 *  - 컴퓨존 원래 화면은 사진을 고르자마자 [저장 하기]를 스스로 누름(=고객 알림톡). 덧댄 화면에서는 그걸 붙잡아 두고 [등록]을 눌러야 컴퓨존 저장을 그대로 부름
 *  - 화면 구조가 예상과 다르면 덧대지 않고 컴퓨존 원래 화면을 그대로 둠 · [원래 화면]으로 언제든 돌아갈 수 있음
 */
(function () {
  'use strict';
  var BASE = '/s_manager/';
  if (location.hostname !== 'm.compuzone.co.kr' || location.pathname.indexOf(BASE) !== 0) return;
  if (window.__pcabUp) return;
  window.__pcabUp = 1;
  var SK = String(window.__pcabUpSkin || 'A');
  if (SK === 'off') return;
  if (SK !== 'B' && SK !== 'C') SK = 'A';
  var page = location.pathname.slice(BASE.length).toLowerCase();
  var B = window.PcabUp || null;
  function call(fn) { try { if (B && typeof B[fn] === 'function') return B[fn].apply(B, [].slice.call(arguments, 1)); } catch (e) { } return null; }
  function J(s, d) { try { return JSON.parse(s || '') || d; } catch (e) { return d; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function txt(el) { return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { } return null; }
  var OFF = 'pcabUpOff:' + location.pathname + location.search;   // [원래 화면]을 누른 화면은 그 화면에서만 덧대지 않음
  if (ss(OFF) === '1') return;

  /* ── 색 (A 어두운 · B 흰색 · C 남색 머리) ── */
  var TH = {
    A: { bar: '#111317', barFg: '#F4F4F5', bg: '#111317', card: '#1b1e25', line: '#262a33', fg: '#e8ecf3', sub: '#98a2b3', ac: '#2f6bff', acFg: '#fff', ok: '#4ade80', okBg: '#0f3a2c', wr: '#ffd43b', wrBg: '#3a2a10', hl: '#f0a020', hlBg: '#2a2213', thumb: '#2a2f3a', red: '#ff8787', soft: '#1e2a4a', softFg: '#a5b8ff' },
    B: { bar: '#FFFFFF', barFg: '#1F2A44', bg: '#ffffff', card: '#ffffff', line: '#eef0f4', fg: '#1f2a44', sub: '#98a2b3', ac: '#2563eb', acFg: '#fff', ok: '#16a34a', okBg: '#ecfdf3', wr: '#b54708', wrBg: '#fffaeb', hl: '#f79009', hlBg: '#fffaeb', thumb: '#eef1f6', red: '#d92d20', soft: '#f2f4f7', softFg: '#2563eb' },
    C: { bar: '#1E2B55', barFg: '#FFFFFF', bg: '#f4f6fa', card: '#ffffff', line: '#e7eaf0', fg: '#1f2a44', sub: '#98a2b3', ac: '#2b55d4', acFg: '#fff', ok: '#16a34a', okBg: '#ecfdf3', wr: '#b54708', wrBg: '#fffaeb', hl: '#f79009', hlBg: '#fffaeb', thumb: '#e6eaf2', red: '#d92d20', soft: '#eaf0ff', softFg: '#2b55d4' }
  }[SK];
  var V = ''; for (var k in TH) V += '--' + k + ':' + TH[k] + ';';
  var CSS = ':host{all:initial}*{box-sizing:border-box;margin:0;padding:0}'
    + '.w{position:fixed;inset:0;overflow-y:auto;-webkit-overflow-scrolling:touch;background:var(--bg);color:var(--fg);font-family:-apple-system,"Noto Sans KR","Malgun Gothic",sans-serif;text-align:center;user-select:none;-webkit-user-select:none;padding-bottom:90px;' + V + '}'
    + 'button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}'
    + '.ds{display:flex;align-items:center;justify-content:space-between;padding:10px 8px 2px;font-size:13px;color:var(--sub)}'
    + '.ds button{font-size:20px;padding:4px 14px;color:var(--sub)}.ds b{color:var(--fg);font-size:16px;font-weight:700}'
    + '.ds .md{display:flex;flex-direction:column;align-items:center;gap:2px}'
    + '.st{position:relative;display:inline-block;font-size:12.5px;color:var(--sub)}.st select{position:absolute;inset:0;opacity:0;width:100%}.st u{text-decoration:none;border-bottom:1px dotted var(--sub)}'
    + '.kp{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px 12px 6px}'
    + '.kp div{border-radius:12px;padding:8px 0 7px;font-size:12px;border:1.5px solid}.kp b{display:block;font-size:24px;font-weight:800;color:var(--fg);margin-top:1px}.kp small{font-size:12px;font-weight:600;margin-left:2px;opacity:.75}'
    + '.k1{background:#1e2a4a;border-color:#3b5bdb;color:#a5b8ff}.k2{background:#0f3a2c;border-color:#12b886;color:#8ce99a}.k3{background:#3a2a10;border-color:#f59f00;color:#ffd43b}'
    + '.li{padding:4px 12px;display:flex;flex-direction:column;gap:7px}'
    + '.c{background:var(--card);border-radius:12px;padding:10px 12px;display:flex;align-items:center;gap:10px;border:1.5px solid var(--card);text-align:left;width:100%}'
    + '.c .no{font-size:11.5px;color:var(--sub);background:var(--line);border-radius:6px;padding:3px 6px;min-width:44px;text-align:center}'
    + '.c .o{flex:1;min-width:0}.c .o b{font-size:18px;font-weight:700;letter-spacing:.3px;display:block}.c .o span{font-size:11.5px;color:var(--sub)}'
    + '.go{background:var(--ac);color:var(--acFg);border-radius:9px;padding:8px 11px;font-size:13px;font-weight:700;white-space:nowrap}.go.gr{background:var(--line);color:var(--fg)}'
    + '.dn{color:var(--ok);font-size:13px;font-weight:700;text-align:right;white-space:nowrap}.dn small{display:block;color:var(--sub);font-weight:500;font-size:11px}'
    + '.c.hl{border-color:var(--hl);background:var(--hlBg)}.c.done{opacity:.62}'
    + '.sg{display:flex;margin:10px 14px;background:#f2f4f7;border-radius:10px;padding:3px}.sg button{flex:1;padding:7px 0;font-size:13px;color:#667085;border-radius:8px}.sg button.on{background:#fff;color:#1f2a44;font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.08)}.sg b{font-size:15px;margin-left:3px}'
    + '.hd,.r{display:grid;grid-template-columns:44px 1fr 50px 74px;align-items:center}'
    + '.hd{font-size:11.5px;color:var(--sub);padding:6px 12px;border-bottom:1px solid var(--line)}'
    + '.r{padding:12px;border-bottom:1px solid #f2f4f7;font-size:13px;width:100%}.r .o{font-size:16px;font-weight:700;letter-spacing:.3px}.r .s{color:var(--sub);font-size:12px}.r .p{font-weight:600}.r .p small{color:var(--sub);font-weight:400}'
    + '.lk{color:var(--ac);font-weight:700;font-size:13px}.r.hl{background:var(--hlBg)}.r.hl .o:before{content:"●";color:var(--hl);font-size:9px;vertical-align:middle;margin-right:4px}.r .ok{color:var(--ok);font-weight:700;font-size:12.5px}'
    + '.pg{background:#1e2b55;color:#c7d2fe;padding:4px 16px 14px;font-size:12.5px;text-align:left}.pg b{color:#fff;font-size:15px}.pg .md{display:flex;justify-content:space-between;align-items:center}'
    + '.pg .st{color:#c7d2fe}.pg .st u{border-color:#c7d2fe}.pg .ln{height:7px;background:rgba(255,255,255,.18);border-radius:4px;margin-top:8px;overflow:hidden}.pg .ln i{display:block;height:100%;background:#4ade80;border-radius:4px}'
    + '.pg .dn2{display:flex;gap:4px}.pg .dn2 button{color:#c7d2fe;font-size:18px;padding:0 8px}'
    + '.nx{margin:12px;background:#fff;border-radius:16px;padding:14px;box-shadow:0 2px 8px rgba(30,43,85,.08)}.nx small{font-size:12px;color:#667085}.nx b{display:block;font-size:30px;font-weight:800;margin:2px 0}.nx span{font-size:12.5px;color:#475467}'
    + '.nx .go{display:block;width:100%;margin-top:12px;border-radius:12px;padding:12px;font-size:16px}'
    + '.lt{margin:0 12px;font-size:12px;color:var(--sub);padding:8px 4px 4px;text-align:left}'
    + '.rr{margin:0 12px;display:flex;justify-content:space-between;align-items:center;padding:10px 6px;border-bottom:1px solid var(--line);font-size:13px;width:calc(100% - 24px);text-align:left}'
    + '.rr b{font-size:15px;font-weight:700;margin-right:6px}.rr span{color:var(--sub);font-size:11.5px}.rr em{font-style:normal;font-size:12.5px;color:#475467}.rr .ok{color:var(--ok);font-weight:700}.rr.hl{background:var(--hlBg)}'
    + '.em{padding:40px 20px;color:var(--sub);font-size:14px;line-height:1.6}'
    /* 주문 화면 */
    + '.hero{margin:12px;border-radius:16px;padding:14px;background:linear-gradient(135deg,#2f5bea,#5b3fd8);color:#fff}.hero small{font-size:12px;color:#c7d2fe}.hero b{display:block;font-size:30px;font-weight:800;margin:2px 0;letter-spacing:.5px}.hero span{display:inline-block;background:rgba(0,0,0,.25);border-radius:8px;padding:3px 10px;font-size:12px}'
    + '.ord{padding:16px 0 4px}.ord small{color:#667085;font-size:12.5px}.ord b{display:block;font-size:30px;font-weight:800;letter-spacing:.5px}'
    + '.sts{display:flex;justify-content:center;gap:6px;align-items:center;font-size:12px;color:var(--sub);margin:6px 0 12px}.sts i{font-style:normal;display:inline-flex;align-items:center;gap:4px}.sts u{text-decoration:none;width:18px;height:18px;border-radius:50%;background:#eef0f4;display:inline-flex;align-items:center;justify-content:center;font-size:11px;color:#667085;font-weight:700}.sts .d u{background:var(--ok);color:#fff}.sts .c2{color:var(--fg);font-weight:700}.sts .c2 u{background:var(--ac);color:#fff}.sts s{text-decoration:none;color:#d0d5dd}'
    + '.ob{margin:12px;background:var(--card);border-radius:16px;padding:12px;text-align:left}.oh{display:flex;align-items:center;justify-content:space-between}.oh b{font-size:24px;font-weight:800}.oh span{font-size:12px;color:#667085;background:#eef1f6;border-radius:6px;padding:3px 8px}'
    + '.tg{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:0 12px}.ob .tg{padding:0;margin-top:8px}.B .tg{grid-template-columns:repeat(3,1fr);padding:0 14px}'
    + '.th{aspect-ratio:1;border-radius:8px;position:relative;background:var(--thumb) center/cover no-repeat;outline:2.5px solid var(--ac)}.th i{position:absolute;top:5px;right:5px;width:18px;height:18px;border-radius:50%;font-size:11px;display:flex;align-items:center;justify-content:center;font-weight:800;font-style:normal;background:var(--ac);color:#fff}'
    + '.th.old{outline:0;opacity:.85}'
    + '.stp{display:flex;align-items:center;gap:8px;margin:12px 12px 0;background:var(--card);border-radius:12px;padding:11px 12px;font-size:13.5px;width:calc(100% - 24px);text-align:left}'
    + '.stp i{font-style:normal;width:22px;height:22px;border-radius:50%;background:var(--ac);color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;flex:none}.stp i.ok{background:#12b886}'
    + '.stp em{font-style:normal;margin-left:auto;color:var(--ok);font-weight:700;font-size:13px}.stp em.ac{color:var(--ac)}'
    + '.s1{margin-top:10px;font-size:13px;font-weight:700;display:flex;align-items:center}.s1 i{font-style:normal;display:inline-flex;width:20px;height:20px;border-radius:50%;background:var(--ac);color:#fff;align-items:center;justify-content:center;font-size:11px;margin-right:6px}.s1 i.ok{background:var(--ok)}.s1 small{font-weight:500;color:#667085;margin-left:4px}'
    + '.pick{display:block;width:calc(100% - 24px);margin:12px 12px 0;border:2px dashed var(--ac);color:var(--ac);border-radius:14px;padding:16px;font-size:16px;font-weight:700}.ob .pick{width:100%;margin:8px 0 0}'
    + '.reg{display:block;width:calc(100% - 24px);margin:10px 12px 0;background:var(--ac);color:#fff;border-radius:14px;padding:13px;font-size:17px;font-weight:800}.reg small{display:block;font-size:11.5px;font-weight:500;opacity:.85;margin-top:2px}.reg:disabled{opacity:.35}.ob .reg{width:100%;margin:10px 0 0}'
    + '.wr{margin:8px 14px 0;font-size:11.5px;color:var(--red)}'
    + '.info{margin:12px 14px 0;font-size:13px;color:#475467;padding:8px 0;border-top:1px dashed #e4e7ec;border-bottom:1px dashed #e4e7ec}.info b{color:var(--ac)}.info button{color:var(--ac)}'
    + '.olds{margin:14px 12px 0;text-align:left}.olds p{font-size:12.5px;color:var(--ok);font-weight:700;margin-bottom:6px}.olds .tg{padding:0}'
    + '.nv{position:fixed;left:12px;right:12px;bottom:12px;display:flex;gap:8px}.nv button{flex:1;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:11px 0;font-size:14px;font-weight:600}.nv .n{flex:2;border-color:var(--ac);color:var(--softFg);background:var(--soft)}.nv .n small{display:block;font-weight:500;font-size:11px;color:var(--sub)}.nv button:disabled{opacity:.35}'
    + '.raw{display:block;margin:18px auto 0;font-size:12px;color:var(--sub);text-decoration:underline;padding:6px 12px}'
    + '.busy{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;color:#fff;font-size:17px;font-weight:700}'
    + '.auto{margin:10px 12px 0;padding:10px;border-radius:12px;background:var(--okBg);color:var(--ok);font-size:13.5px;font-weight:700}.auto button{margin-left:8px;color:var(--sub);text-decoration:underline;font-weight:500}';

  var host, root;
  function mount(html) {
    if (!host) {
      host = document.createElement('div'); host.id = 'pcab-up'; host.style.cssText = 'position:fixed;inset:0;z-index:2147483000';
      var sh = host.attachShadow({ mode: 'open' }), s = document.createElement('style'); s.textContent = CSS; sh.appendChild(s);
      root = document.createElement('div'); root.className = 'w ' + SK; sh.appendChild(root);
      (document.body || document.documentElement).appendChild(host);
    }
    var y = root.scrollTop; root.innerHTML = html; root.scrollTop = y;
  }
  function rawView() { call('hold', false); ss(OFF, '1'); if (host) host.remove(); host = null; if (orig) window.save_img = orig; call('theme', '#0F1E3D', '#FFFFFF'); }
  call('theme', TH.bar, TH.barFg);

  /* ── 목록 ── */
  var LK = 'pcabUpList';
  function hm(s) { var m = String(s || '').match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*$/); return m ? m[1].padStart(2, '0') + ':' + m[2] : ''; }
  function wd(d) { try { return '일월화수목금토'[new Date(d + 'T00:00:00').getDay()]; } catch (e) { return ''; } }
  function addDay(d, n) { var t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + n); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
  function imgUrl(o) { return BASE + 'assemble_upload_img.htm?OrderNo=' + o.o + '&ListNo=' + o.l + '&Table=' + o.t; }

  if (page === 'assemble_upload_list.htm') {
    var F = document.getElementById('global_form'), tbl = document.querySelector('.table_tt1 table'), sel = F && F.querySelector('select[name=schStaff]'), dt = document.getElementById('SearchDate'), td = document.getElementById('today');
    if (!F || !tbl || !sel || !dt) { call('theme', '#0F1E3D', '#FFFFFF'); return; }   // 구조가 다르면 원래 화면
    var npl = document.getElementById('notPhotoList');
    // 지난 날짜는 컴퓨존이 '사진 미첨부만'을 기본으로 켬 → 올린 것도 보이게 한 번 끔
    if (npl && npl.checked) {
      var gk = 'pcabUpAll:' + dt.value + ':' + sel.value;
      if (ss(gk) !== '1') { ss(gk, '1'); npl.checked = false; npl.value = 'N'; F.submit(); return; }
    }
    var rows = [], bad = false;
    [].slice.call(tbl.rows).forEach(function (r) {
      var b = r.querySelector('button[onclick*="uploadPage"]'); if (!b) return;
      var m = (b.getAttribute('onclick') || '').match(/uploadPage\(\s*'(\d+)'\s*,\s*'(\d{6,12})'\s*,\s*'(\w+)'/);
      if (!m || r.cells.length < 4) { bad = true; return; }
      var sp = r.cells[1].querySelector('span'), t2 = txt(r.cells[2]);
      rows.push({ l: m[1], o: m[2], t: m[3], s: sp ? txt(sp) : '', end: hm(t2.split('~').pop()), done: /ccccf3/i.test(r.getAttribute('style') || '') });
    });
    if (bad) { call('theme', '#0F1E3D', '#FFFFFF'); return; }
    var cnt = J(call('counts', rows.map(function (x) { return x.o; }).join(',')), {});
    var hint = String(call('hint') || ''), today = td ? td.value : '', day = dt.value;
    var uniq = {}, upd = {}; rows.forEach(function (x) { uniq[x.o] = 1; if (x.done) upd[x.o] = 1; });
    var N = Object.keys(uniq).length, D = Object.keys(upd).length, L = N - D;
    ss(LK, JSON.stringify(rows.map(function (x) { return { o: x.o, l: x.l, t: x.t, s: x.s, done: x.done }; })));
    var tab = ss('pcabUpTab') || 'left';
    function staffSel(cls) { return '<span class="st ' + (cls || '') + '"><u>담당자 ' + esc(sel.value) + '</u><select data-staff>' + [].slice.call(sel.options).map(function (o) { return '<option' + (o.value === sel.value ? ' selected' : '') + '>' + esc(o.value) + '</option>'; }).join('') + '</select></span>'; }
    function pc(x) { var n = cnt[x.o] || 0; return n; }
    function draw() {
      var todo = rows.filter(function (x) { return !x.done; }), done = rows.filter(function (x) { return x.done; });
      var h = '';
      if (SK === 'A') {
        h += '<div class="ds"><button data-day="-1">‹</button><div class="md"><b>' + esc(day.slice(5)) + ' (' + wd(day) + ')</b>' + staffSel() + '</div><button data-day="1"' + (day >= today ? ' style="visibility:hidden"' : '') + '>›</button></div>';
        h += '<div class="kp"><div class="k1">주문<b>' + N + '<small>건</small></b></div><div class="k2">올림<b>' + D + '<small>건</small></b></div><div class="k3">남음<b>' + L + '<small>건</small></b></div></div><div class="li">';
        todo.concat(done).forEach(function (x) {
          var n = pc(x);
          h += '<button class="c' + (x.o === hint && !x.done ? ' hl' : '') + (x.done ? ' done' : '') + '" data-go="' + x.l + '"><span class="no">' + esc(x.s || '–') + '</span><div class="o"><b>' + x.o + '</b><span>' + (x.done ? '' : n ? '조립QC 사진 ' + n + '장' : '조립QC 사진 없음 · 갤러리에서') + (x.end ? (x.done ? '' : ' · ') + '완료 ' + x.end : '') + '</span></div>'
            + (x.done ? '<span class="dn">✓ 올림</span>' : '<span class="go' + (n ? '' : ' gr') + '">올리기 ›</span>') + '</button>';
        });
        h += '</div>';
      } else if (SK === 'B') {
        h += '<div class="ds"><button data-day="-1">‹</button><div class="md"><b>' + (+day.slice(5, 7)) + '월 ' + (+day.slice(8)) + '일 (' + wd(day) + ')</b>' + staffSel() + '</div><button data-day="1"' + (day >= today ? ' style="visibility:hidden"' : '') + '>›</button></div>';
        h += '<div class="sg"><button data-tab="left"' + (tab === 'left' ? ' class="on"' : '') + '>남은<b>' + L + '</b></button><button data-tab="done"' + (tab === 'done' ? ' class="on"' : '') + '>완료<b>' + D + '</b></button><button data-tab="all"' + (tab === 'all' ? ' class="on"' : '') + '>전체<b>' + N + '</b></button></div>';
        h += '<div class="hd"><span>순번</span><span>주문번호</span><span>조립QC</span><span></span></div>';
        var show = tab === 'left' ? todo : tab === 'done' ? done : todo.concat(done);
        show.forEach(function (x) { var n = pc(x);
          h += '<button class="r' + (x.o === hint && !x.done ? ' hl' : '') + '" data-go="' + x.l + '"><span class="s">' + esc(x.s || '–') + '</span><span class="o">' + x.o + '</span><span class="p">' + (n ? n + '<small>장</small>' : '<small>–</small>') + '</span>' + (x.done ? '<span class="ok">✓ 올림</span>' : '<span class="lk">올리기 ›</span>') + '</button>'; });
        if (!show.length) h += '<div class="em">' + (tab === 'left' && N ? '모두 올렸어요 ✓' : '주문이 없어요') + '</div>';
      } else {
        var nxt = todo.filter(function (x) { return x.o === hint; })[0] || todo[0];
        h += '<div class="pg"><div class="md"><span class="dn2"><button data-day="-1">‹</button>' + esc(day.slice(5)) + ' (' + wd(day) + ')<button data-day="1"' + (day >= today ? ' style="visibility:hidden"' : '') + '>›</button></span>' + staffSel() + '</div><div style="margin-top:6px"><b>' + D + '</b> / ' + N + '건 올림</div><div class="ln"><i style="width:' + (N ? Math.round(100 * D / N) : 0) + '%"></i></div></div>';
        if (nxt) { var nn = pc(nxt); h += '<div class="nx"><small>다음 올릴 주문</small><b>' + nxt.o + '</b><span>' + esc(nxt.s ? nxt.s + ' · ' : '') + (nn ? '조립QC 사진 ' + nn + '장' : '조립QC 사진 없음') + '</span><button class="go" data-go="' + nxt.l + '">바로 올리기 ›</button></div>'; }
        else h += '<div class="em">' + (N ? '오늘 주문을 모두 올렸어요 ✓' : '주문이 없어요') + '</div>';
        var rest = todo.filter(function (x) { return x !== nxt; });
        if (rest.length) { h += '<div class="lt">남은 주문 ' + rest.length + '</div>'; rest.forEach(function (x) { var n = pc(x); h += '<button class="rr' + (x.o === hint ? ' hl' : '') + '" data-go="' + x.l + '"><div><b>' + x.o + '</b><span>' + esc(x.s) + '</span></div><em' + (n ? '' : ' style="color:#98a2b3"') + '>' + (n ? n + '장 ›' : '사진 없음 ›') + '</em></button>'; }); }
        if (done.length) { h += '<div class="lt" style="margin-top:6px">올림 ' + done.length + '</div>'; done.forEach(function (x) { h += '<button class="rr" data-go="' + x.l + '"><div><b style="color:#98a2b3">' + x.o + '</b><span>' + esc(x.s) + '</span></div><em class="ok">✓ 올림</em></button>'; }); }
      }
      if (!N && SK !== 'C') h += '<div class="em">이 날짜에 주문이 없어요</div>';
      h += '<button class="raw" data-raw>컴퓨존 원래 화면</button>';
      mount(h);
      var hl = root.querySelector('.hl'); if (hl && !draw.did) { draw.did = 1; try { hl.scrollIntoView({ block: 'center' }); } catch (e) { } }
    }
    function submit(d, staff) {
      if (d) dt.value = d; if (staff) sel.value = staff;
      var n = document.getElementById('notPhotoList');
      if (n) { n.checked = false; n.value = 'N'; } else { var i = document.createElement('input'); i.type = 'hidden'; i.name = 'notPhotoList'; i.value = 'N'; F.appendChild(i); }
      ss('pcabUpAll:' + dt.value + ':' + sel.value, '1');
      F.submit();
    }
    call('title', '조립완료 사진');
    draw();
    root.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-raw')) return rawView();
      if (t.dataset.day) { var nd = addDay(day, +t.dataset.day); if (nd > today || nd < '2026-01-04') return; return submit(nd); }
      if (t.dataset.tab) { tab = t.dataset.tab; ss('pcabUpTab', tab); return draw(); }
      if (t.dataset.go) { var o = rows.filter(function (x) { return x.l === t.dataset.go; })[0]; if (o) location.href = imgUrl(o); }
    });
    root.addEventListener('change', function (e) { var s = e.target.closest('select[data-staff]'); if (s) submit('', s.value); });
    return;
  }

  /* ── 주문 화면 ── */
  if (page !== 'assemble_upload_img.htm') return;
  var G = document.getElementById('global_form'), fi = document.getElementById('selectfile');
  var on = G && G.querySelector('input[name=OrderStateNo]'), ln = G && G.querySelector('input[name=ListNo]'), tb = G && G.querySelector('input[name=Table]');
  if (!G || !fi || !on || !ln || typeof window.file_select !== 'function' || typeof window.save_img !== 'function' || !window.list || !window.list.items) { call('theme', '#0F1E3D', '#FFFFFF'); return; }
  var orig = window.save_img, held = false, busy = false;
  var order = on.value, lno = ln.value;
  var olds = [].slice.call(document.querySelectorAll('#p_image_list li img')).map(function (i) { return i.getAttribute('src') || ''; });
  var L2 = J(ss(LK), []), idx = -1; L2.forEach(function (x, i) { if (x.l === lno) idx = i; });
  var me = idx >= 0 ? L2[idx] : { o: order, l: lno, t: tb ? tb.value : 'OrderState', s: '' };
  var nQC = (J(call('counts', order), {})[order]) || 0;
  // 방금 [등록]하고 다시 열린 화면 → 올라갔는지 확인
  var just = ss('pcabUpJust') === lno; if (just) ss('pcabUpJust', null);
  if (just && olds.length && idx >= 0) { L2[idx].done = true; ss(LK, JSON.stringify(L2)); }
  function nextOf(dir) {
    if (idx < 0) return null;
    if (SK === 'C' && dir > 0) { for (var i = idx + 1; i < L2.length; i++) if (!L2[i].done) return L2[i]; for (i = 0; i < idx; i++) if (!L2[i].done) return L2[i]; return null; }
    var j = idx + dir; return j >= 0 && j < L2.length ? L2[j] : null;
  }
  var urls = [];
  function picked() { var f = window.list.files; urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) { } }); urls = []; for (var i = 0; i < f.length; i++) urls.push(URL.createObjectURL(f[i])); return urls; }
  var autoT = null, autoOn = SK === 'C' && just && olds.length > 0;
  function draw2() {
    var P = held ? picked() : [], n = P.length, nx = nextOf(1), pv = nextOf(-1), h = '';
    var thumbs = function (a, old) { return '<div class="tg">' + a.map(function (u, i) { return '<div class="th' + (old ? ' old' : '') + '" style="background-image:url(\'' + esc(u) + '\')">' + (old ? '' : '<i>' + (i + 1) + '</i>') + '</div>'; }).join('') + '</div>'; };
    var pickBtn = n ? '' : '<button class="pick" data-pick>＋ 사진 고르기' + (nQC ? ' (조립QC ' + nQC + '장)' : '') + '</button>';
    var regBtn = '<button class="reg" data-reg' + (n ? '' : ' disabled') + '>' + (n ? n + '장 등록' : '등록') + '<small>누르면 고객에게 알림톡이 갑니다</small></button>';
    var oldBox = olds.length ? '<div class="olds"><p>✓ 이미 올린 사진 ' + olds.length + '장' + (just ? ' · 방금 올렸어요' : '') + '</p>' + thumbs(olds, true) + '</div>' : '';
    var autoBox = autoOn && nx ? '<div class="auto">올렸어요 ✓ 2초 뒤 다음 주문<button data-stop>멈춤</button></div>' : '';
    if (SK === 'A') {
      h += '<div class="hero"><small>주문</small><b>' + esc(order) + '</b><span>' + esc(me.s ? me.s + ' · ' : '') + (nQC ? '조립QC 사진 ' + nQC + '장' : '조립QC 사진 없음') + '</span></div>';
      h += autoBox + oldBox;
      if (n) h += '<div style="margin-top:12px">' + thumbs(P) + '</div><button class="stp" data-pick><i class="ok">✓</i>사진 고르기 <em>' + n + '장 넣음 · 다시 고르기</em></button>';
      else h += pickBtn;
      h += regBtn + '<div class="wr">※ [등록]은 컴퓨존 [저장 하기]를 그대로 누르는 것과 같아요</div>';
    } else if (SK === 'B') {
      h += '<div class="ord"><small>' + esc(me.s ? me.s + ' · ' : '') + (nQC ? '조립QC 사진 ' + nQC + '장' : '조립QC 사진 없음') + '</small><b>' + esc(order) + '</b></div>';
      h += '<div class="sts"><i class="' + (n ? 'd' : 'c2') + '"><u>' + (n ? '✓' : '1') + '</u>사진 고르기</i><s>—</s><i class="' + (n ? 'c2' : '') + '"><u>2</u>등록</i><s>—</s><i class="' + (olds.length ? 'd' : '') + '"><u>' + (olds.length ? '✓' : '3') + '</u>완료</i></div>';
      h += autoBox;
      if (n) h += thumbs(P) + '<div class="info">' + n + '장 넣음 · <button data-pick>다시 고르기</button></div>'; else h += pickBtn;
      h += oldBox + regBtn + '<div class="wr">※ 등록하면 고객에게 알림톡으로 사진이 발송됩니다</div>';
    } else {
      h += '<div class="pg" style="padding-top:8px">' + (idx >= 0 ? (idx + 1) + ' / ' + L2.length + '번째 주문' : '') + '<div class="ln"><i style="width:' + (L2.length ? Math.round(100 * L2.filter(function (x) { return x.done; }).length / L2.length) : 0) + '%"></i></div></div>';
      h += autoBox + '<div class="ob"><div class="oh"><b>' + esc(order) + '</b>' + (me.s ? '<span>' + esc(me.s) + '</span>' : '') + '</div>';
      if (n) h += '<button class="s1" data-pick><i class="ok">✓</i>사진 고르기<small>' + n + '장 넣음 · 다시 고르기</small></button>' + thumbs(P);
      else h += '<div class="s1"><i>1</i>사진 고르기<small>' + (nQC ? '조립QC ' + nQC + '장' : '조립QC 사진 없음') + '</small></div>' + pickBtn;
      h += '<div class="s1" style="margin-top:14px"><i>2</i>등록</div>' + regBtn + '<div class="wr">※ 등록하면 고객에게 알림톡으로 사진이 발송됩니다</div></div>';
      if (olds.length) h += oldBox;
    }
    h += '<button class="raw" data-raw>컴퓨존 원래 화면 (사진 지우기 등)</button>';
    if (busy) h += '<div class="busy">올리는 중…</div>';
    h += '<div class="nv"><button data-nav="-1"' + (pv ? '' : ' disabled') + '>‹ 이전</button><button class="n" data-nav="1"' + (nx ? '' : ' disabled') + '>' + (nx ? '다음 주문 ›<small>' + esc(nx.o) + '</small>' : idx >= 0 ? '마지막 주문' : '목록 ›') + '</button></div>';
    mount(h);
  }
  // 컴퓨존은 사진을 고르자마자 저장(=알림톡)함 → 덧댄 화면에서는 붙잡아 두고 [등록] 때 원래 저장을 부름
  call('hold', true);
  window.save_img = function () { if (window.list.files.length) { held = true; autoOn = false; clearTimeout(autoT); draw2(); } else orig(); };
  function clearPick() { try { while (window.list.items.length) window.list.items.remove(0); fi.files = window.list.files; } catch (e) { } held = false; }
  call('title', '사진 올리기');
  draw2();
  if (autoOn && nextOf(1)) autoT = setTimeout(function () { var x = nextOf(1); if (x && autoOn) location.href = imgUrl(x); }, 2000);
  root.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t || busy) return;
    if (t.hasAttribute('data-raw')) { clearTimeout(autoT); return rawView(); }
    if (t.hasAttribute('data-stop')) { autoOn = false; clearTimeout(autoT); return draw2(); }
    if (t.hasAttribute('data-pick')) { autoOn = false; clearTimeout(autoT); clearPick(); draw2(); try { window.file_select(); } catch (x) { } return; }
    if (t.hasAttribute('data-reg')) {
      if (!held || !window.list.files.length) return;
      busy = true; draw2(); ss('pcabUpJust', lno); call('reg', order);
      try { fi.files = window.list.files; orig(); } catch (x) { busy = false; draw2(); }
      return;
    }
    if (t.dataset.nav) { clearTimeout(autoT); var x = nextOf(+t.dataset.nav); if (x) location.href = imgUrl(x); else if (idx < 0) location.href = BASE + 'assemble_upload_list.htm'; }
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { busy = false; draw2(); } });
})();
