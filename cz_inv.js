/* PCAB-INV v1 (v36.23 웹 미회수 다시 붙이면 새로 받음) — 조립QC : 컴퓨존 모바일 재고조사 화면 위에 덧대는 화면
 *  - 앱(InvActivity)이 컴퓨존 모바일 재고 화면에만 넣어 실행 (주소는 앱이 확인 · 이 파일에는 적지 않음). 이 파일만 배포하면 APK 없이 바뀜
 *  - 저장은 컴퓨존 화면의 수량 칸을 채우고 컴퓨존 [저장] 버튼을 대신 누름 (저장 요청을 따로 만들지 않음)
 *  - 컴퓨존의 [이전상품]/[다음 상품]도 저장 주소로 전송되므로 절대 누르지 않음
 *  - 대상 : 매출처 조립부품 · 아이웍스 / 추천조립 / 부품 (일반은 제외)
 *  - 화면 구조가 예상과 다르면 덧대지 않고 컴퓨존 원래 화면을 그대로 둠
 */
(function () {
  'use strict';
  var BASE = location.pathname.replace(/[^\/]*$/, ''), CUST = '34097', KEY = 'pcabInv';
  var TABS = { iworks: '아이웍스', recom: '추천조립', parts: '부품' };
  if (location.protocol !== 'https:' || !/^\/[^\/]+\/$/.test(BASE)) return;
  if (window.__pcabInv) return;
  window.__pcabInv = 1;

  var page = location.pathname.slice(BASE.length);
  var st = read();
  function read() { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function put(o) { for (var k in o) st[k] = o[k]; try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function num(s) { var n = parseInt(String(s).replace(/[^\d-]/g, ''), 10); return isNaN(n) ? 0 : n; }
  function txt(el) { return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  /* v36.04 : 붙여넣은 미회수 (컴퓨존 반납 집계표 → 상품코드별 미회수 합) · 저장은 사람이 상품마다 */
  var PK = 'pcabInvPre';
  // v36.05 : 12-16 · 12-17 아이웍스 · 추천조립 반납 집계표 미회수 (한 번만 넣음 · 지우면 다시 안 생김)
  // v36.09 : 재고조사 전용 앱(조립 재고조사)은 예전 기본값을 넣지 않고 업무데이터에 붙여넣은 미회수(window.__pcabInvSrv)를 씀
  if (window.__pcabInvApp) try { localStorage.setItem('pcabInvSeed1', '1'); localStorage.setItem('pcabInvSeed2', '1'); } catch (e) { }
  try { if (!localStorage.getItem('pcabInvSeed1')) { var S0 = {'1087286':{q:4,area:'Y-1'},'1136477':{q:10,area:'Y-2'},'1178100':{q:1,area:'Y-4'},'1221380':{q:1,area:'Y-15'},'1339166':{q:2,area:'Y-17'},'1250689':{q:2,area:'Y-18'},'1379621':{q:2,area:'Y-22'},'1327553':{q:13,area:'Z-1'},'1147970':{q:7,area:'Z-2'},'1295714':{q:11,area:'Z-11'},'1364574':{q:15,area:'Z-26'},'1275550':{q:1,area:'Z-29'},'1382967':{q:2,area:'Z-38'}}, P0 = JSON.parse(localStorage.getItem(PK) || '{}') || {}; for (var k0 in S0) if (!P0[k0]) P0[k0] = S0[k0]; localStorage.setItem(PK, JSON.stringify(P0)); localStorage.setItem('pcabInvSeed1', '1'); localStorage.setItem('pcabInvSeed2', '1'); } } catch (e) { }
  // v36.06 : v36.05 기본값이 총수량이었음 → 아직 그대로인 것만 미회수 값으로 고침 (사람이 고쳤거나 저장한 건 건드리지 않음)
  try { if (!localStorage.getItem('pcabInvSeed2')) { var O1 = {'1087286':{q:13,area:'Y-1'},'1136477':{q:26,area:'Y-2'},'1178100':{q:2,area:'Y-4'},'1087288':{q:1,area:'Y-11'},'1221380':{q:1,area:'Y-15'},'1339166':{q:2,area:'Y-17'},'1250689':{q:2,area:'Y-18'},'1379621':{q:2,area:'Y-22'},'1378214':{q:1,area:'Y-37'},'1327553':{q:26,area:'Z-1'},'1147970':{q:16,area:'Z-2'},'1295714':{q:25,area:'Z-11'},'1364574':{q:22,area:'Z-26'},'1275550':{q:1,area:'Z-29'},'1392846':{q:2,area:'Z-34'},'1382967':{q:4,area:'Z-38'}}, N1 = {'1087286':{q:4,area:'Y-1'},'1136477':{q:10,area:'Y-2'},'1178100':{q:1,area:'Y-4'},'1221380':{q:1,area:'Y-15'},'1339166':{q:2,area:'Y-17'},'1250689':{q:2,area:'Y-18'},'1379621':{q:2,area:'Y-22'},'1327553':{q:13,area:'Z-1'},'1147970':{q:7,area:'Z-2'},'1295714':{q:11,area:'Z-11'},'1364574':{q:15,area:'Z-26'},'1275550':{q:1,area:'Z-29'},'1382967':{q:2,area:'Z-38'}}, P1 = JSON.parse(localStorage.getItem(PK) || '{}') || {}; for (var k1 in O1) if (P1[k1] && P1[k1].q === O1[k1].q) { if (N1[k1]) P1[k1] = N1[k1]; else delete P1[k1]; } if (Object.keys(P1).length) localStorage.setItem(PK, JSON.stringify(P1)); else localStorage.removeItem(PK); localStorage.setItem('pcabInvSeed2', '1'); } } catch (e) { }
  function preGet() { try { return JSON.parse(localStorage.getItem(PK) || '{}') || {}; } catch (e) { return {}; } }
  // v36.18 : ＋ 누르고 저장한 상품 = '더하기 중' (상품코드 → 칸) · 다시 열면 바로 더해짐
  function addGet() { try { return JSON.parse(localStorage.getItem('pcabInvAdd') || '{}') || {}; } catch (e) { return {}; } }
  function addSet(o) { try { localStorage.setItem('pcabInvAdd', JSON.stringify(o)); } catch (e) { } }
  function exGet() { try { return JSON.parse(localStorage.getItem('pcabInvEx') || '{}') || {}; } catch (e) { return {}; } }
  function exSet(o) { try { var k = Object.keys(o); while (k.length > 400) delete o[k.shift()]; localStorage.setItem('pcabInvEx', JSON.stringify(o)); } catch (e) { } }
  function preSet(o) { try { if (o && Object.keys(o).length) localStorage.setItem(PK, JSON.stringify(o)); else localStorage.removeItem(PK); } catch (e) { } }
  // v36.09 : 업무데이터 '부품 미회수 수량' (앱이 서버에서 받아 넣어 줌 {d, rows:[[상품코드, 구역, 수량]]}) — 날짜마다 한 번만 합침 · 폰에서 붙여넣은 값이 먼저 · 저장한 건 다시 안 채움
  // v36.23 : 미회수는 웹 붙여넣기만 씀(사용자 12/18) → 날짜당 1회 대신 붙여넣은 내용이 바뀌면 통째로 새 값으로 바꿈
  try { var SV = window.__pcabInvSrv; if (SV && SV.d && Array.isArray(SV.rows) && localStorage.getItem('pcabInvSrvD') !== (SV.d + '|' + JSON.stringify(SV.rows))) { var P1 = {}; SV.rows.forEach(function (r) { var c = String(r[0]), q = num(r[2]); if (q > 0) P1[c] = { q: q, area: String(r[1] || '') }; }); preSet(P1); localStorage.setItem('pcabInvSrvD', SV.d + '|' + JSON.stringify(SV.rows)); } } catch (e) { }
  // v36.64 : 부품 불량 미리 채우기 (업무데이터 inv_pre 의 bad {d, rows:[[상품코드, 구역, 수량]]} · 그날 것만 내려옴) — 내용이 바뀌면 통째로 바꾸고, 저장한 상품은 다시 안 채움
  function badGet() { try { return JSON.parse(localStorage.getItem('pcabInvBad') || '{}') || {}; } catch (e) { return {}; } }
  function badSet(o) { try { if (o && Object.keys(o).length) localStorage.setItem('pcabInvBad', JSON.stringify(o)); else localStorage.removeItem('pcabInvBad'); } catch (e) { } }
  try { var SB = window.__pcabInvSrv && window.__pcabInvSrv.bad; if (SB && Array.isArray(SB.rows)) { var bk = String(SB.d) + '|' + JSON.stringify(SB.rows); if (localStorage.getItem('pcabInvBadD') !== bk) { var B1 = {}; SB.rows.forEach(function (r) { var q = num(r[2]); if (q > 0) B1[String(r[0])] = { q: q, area: String(r[1] || '') }; }); badSet(B1); localStorage.setItem('pcabInvBadD', bk); } } } catch (e) { }
  function preParse(t) {   // 줄마다 [구역, 상품코드, 미회수, 회수완료, 반납 …, 총] · 머리글 줄은 건너뜀
    var out = [], skip = false;
    String(t || '').split(/\r?\n/).forEach(function (ln) {
      if (/반납/.test(ln) && !/\d{5,9}/.test(ln) && /\d{1,2}-\d{1,2}/.test(ln)) skip = /프리미엄/.test(ln);   // v36.07 : 표 머리글(12-17 ○○반납) · 프리미엄반납 표는 빼기
      if (skip) return;
      var c = ln.split(/\s+/).filter(function (x) { return x !== ''; }), i;
      for (i = 0; i < c.length - 1; i++) if (/^[A-Za-z]{1,3}-\d{1,4}$/.test(c[i]) && /^\d{5,9}$/.test(c[i + 1])) break;
      if (i >= c.length - 1) return;
      var u = c[i + 2];   // v36.06 : 미회수 = 상품코드 바로 뒤 한 칸 (그 뒤는 회수완료 · 반납 · 총)
      if (u === undefined || !/^-?\d+$/.test(u)) return;
      out.push({ area: c[i].toUpperCase(), code: c[i + 1], q: num(u) });
    });
    return out;
  }
  function tabOf(v) { v = String(v || '').replace(/^tab_/, ''); return TABS[v] ? v : ''; }

  /* ── 이동 ── */
  function listUrl(tab, areas) { return BASE + 'assemble_inventory_list.htm?onTab=tab_' + tab + '&OriginCustomerNo=' + CUST + '&assembleArea=' + areas + '&submitType='; }
  /* 구역 글자는 컴퓨존에서 매번 받아 옴. 못 받으면 일부 구역만 열지 않고 다시 하게 함 (조사 누락 방지) */
  function go(tab) {
    tab = TABS[tab] ? tab : 'iworks';
    mount('<div class="no">불러오는 중</div>');
    var done = false, bad = function () { if (done) return; done = true; mount('<div class="no">구역을 불러오지 못했어요</div><button class="save" data-re>다시 불러오기</button>'); box.onclick = function (e) { if (e.target.closest('[data-re]')) go(tab); }; };
    setTimeout(bad, 12000);
    fetch(BASE + 'assemble_function.php?actype=assemble_Area&onTab=tab_' + tab + '&OriginCustomerNo=' + CUST, { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw 0; return r.text(); })
      .then(function (h) {
        if (done) return;
        var d = new DOMParser().parseFromString(h, 'text/html');
        var a = [].map.call(d.querySelectorAll('.step3[data-area]'), function (b) { return b.getAttribute('data-area'); }).filter(function (x) { return x && x !== 'empty'; });
        if (!a.length) return bad();
        done = true; put({ areas: a.join(','), areasTab: tab }); location.replace(listUrl(tab, st.areas));
      }).catch(bad);
  }

  /* ── 덧대는 틀 ── */
  var CSS = ':host{all:initial}*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}'
    + '.w{position:fixed;inset:0;display:flex;flex-direction:column;background:#18181b;color:#f4f4f5;font-family:-apple-system,"Noto Sans KR","Malgun Gothic",sans-serif;text-align:center;user-select:none;-webkit-user-select:none}'
    + 'button{font:inherit;color:inherit;background:none;border:0;text-align:center}small{font-weight:400}'
    + '.top{flex:none;height:46px;line-height:46px;font-size:16px;font-weight:700;position:relative}.top .tip{position:absolute;right:14px;top:0;font-size:11px;color:#8b8b94}.top button{position:absolute;left:8px;top:0;height:46px;padding:0 10px;font-size:15px;font-weight:400;color:#b4b4bc}'
    /* 입력 */
    + '.id{flex:none;margin:0 14px;border-radius:16px;overflow:hidden;background:#242428}.id small{font-size:13px;color:#b9c6da;margin-right:8px}'
    + '.id .z{background:#2d4f86;height:46px;line-height:46px}.id .z b{font-size:28px;vertical-align:middle}.id .z small{vertical-align:middle}.id .n{padding:8px 10px 9px}.id .n b{display:block;font-size:18px;line-height:23px;word-break:keep-all;overflow-wrap:anywhere}.id .n span{display:block;font-size:18px;line-height:23px;font-weight:700;margin-top:2px}.id .n span small{color:#a1a1aa}'
    + '.sum{flex:none;display:flex;margin:10px 14px 8px;background:#1d2a3d;border:1px solid #2d4f86;border-radius:16px;padding:9px 0}.sum div{flex:1;font-size:13px;color:#a9b4c4}.sum b{display:block;font-size:25px;line-height:31px;color:#fff}.sum .x b{color:#8b95a5}.sum .neg b,.sum .neg{color:#ff7b7b}.sum .pos b,.sum .pos{color:#6ea8ff}.sum .zero b,.sum .zero{color:#5fd39a}'
    + '.g{flex:none;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 14px}.f{background:#242428;border:2px solid transparent;border-radius:14px;height:58px;font-size:13px;color:#a1a1aa}.f b{display:block;font-size:21px;line-height:26px;color:#fff}.f.on{border-color:#3f8cff;background:#1d2a3d;color:#8fbcff}'
    + '.m{flex:none;display:flex;gap:8px;margin:8px 14px 0}.m .f{flex:1.1;height:64px}.m .f b{font-size:25px;line-height:31px}.m .p{flex:1;height:64px;border-radius:14px;background:#3f8cff;font-size:13px;color:#fff}.m .p b{display:block;font-size:21px;line-height:27px}.m .p:disabled{background:#242428;color:#71717a}'
    + '.key{flex:1;min-height:176px;max-height:290px;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(4,1fr);gap:7px;margin:auto 14px 0;padding-top:10px;width:calc(100% - 28px)}.key button{background:#242428;border-radius:14px;font-size:25px;font-weight:600}.key button:active{background:#3a3a42}.key .k{font-size:16px;color:#a1a1aa}'
    + '.msg{flex:none;min-height:24px;line-height:24px;font-size:13px;color:#ffb454;margin:0 14px}.save{flex:none;margin:0 14px 14px;height:56px;border-radius:16px;background:#3f8cff;color:#fff;font-size:18px;font-weight:700}.save:disabled{background:#2d4f86;color:#b9c6da}'
    /* 목록 */
    + '.seg{flex:none;display:flex;gap:6px;margin:0 14px}.seg button{flex:1;height:42px;border-radius:12px;background:#242428;font-size:15px;color:#b4b4bc}.seg .on{background:#1d2a3d;color:#8fbcff;font-weight:700}'
    + '.ch{flex:none;display:grid;gap:6px;margin:8px 14px}.ch button{min-width:0;height:46px;border-radius:12px;background:#242428;font-size:17px;font-weight:700}.ch small{font-size:12px;color:#a1a1aa;margin-left:5px}.ch .on{background:#3f8cff}.ch .on small{color:#e3eeff}'
    + '.ok{flex:none;margin:0 14px 6px;height:38px;line-height:38px;border-radius:10px;background:#173527;color:#5fd39a;font-size:15px;font-weight:700}'
    + '.r{display:grid;grid-template-columns:70px 1fr 64px 84px;align-items:center;width:100%;font-size:16px}.h{flex:none;margin:0 14px;width:calc(100% - 28px);height:26px;font-size:12px;color:#a1a1aa}'
    + '.ls{flex:1;overflow-y:auto;padding:0 14px;-webkit-overflow-scrolling:touch}.ls .r{height:54px;border-bottom:1px solid #26262b}.ls .r b{font-size:16px}.ls .r:active{background:#242428}.ls .now{background:#1d2a3d;border-radius:12px}.ls .z0{color:#71717a}'
    + '.go{color:#6ea8ff;font-size:14px}.neg{color:#ff7b7b;font-weight:700}.pos{color:#6ea8ff;font-weight:700}.zero{color:#5fd39a;font-weight:700}.sp{height:34px;line-height:34px;font-size:12px;color:#71717a}.raw{display:block;width:100%;height:52px;font-size:13px;color:#71717a}.no{padding:60px 0;color:#a1a1aa;font-size:15px}'
    + '.w{background:#0e1014}.top{color:#fff}.id{background:linear-gradient(135deg,#1d4ed8,#4338ca);border:1px solid #6366f1;box-shadow:0 6px 18px rgba(59,91,219,.35)}.id .z{background:none;height:54px;line-height:58px}.id .z small{color:#c7d2fe;font-size:14px}.id .z b{font-size:32px;color:#fff}.id .n{background:rgba(10,14,40,.35);margin:0 8px 8px;border-radius:12px;padding:8px 8px 9px}.id .n span small{color:#c7d2fe}.sum{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;background:none;border:0;padding:0;margin:10px 14px 8px}.sum div{border-radius:14px;padding:8px 0 7px;font-size:13px;font-weight:700;border:2px solid transparent}.sum div b{font-size:28px;line-height:33px}.sum div:before{display:inline-block;width:14px;height:14px;margin-right:4px;vertical-align:-2px;border-radius:50%;content:\'\';font-size:11px;line-height:14px;color:#fff}.sum div:nth-child(1){background:#1e3a8a;border-color:#3b82f6;color:#bfdbfe}.sum div:nth-child(1) b{color:#fff}.sum div:nth-child(1):before{background:#3b82f6;border-radius:3px}.sum div:nth-child(2){background:#065f46;border-color:#10b981;color:#a7f3d0}.sum div:nth-child(2) b{color:#fff}.sum div:nth-child(2):before{background:#10b981;content:\'✓\'}.sum .x{background:#27272a;border-color:#52525b;color:#d4d4d8}.sum .x b{color:#d4d4d8}.sum .x:before{background:#71717a;content:\'−\'}.sum .x.neg{background:#7f1d1d;border-color:#ef4444;color:#fecaca}.sum .x.neg b{color:#fff}.sum .x.neg:before{background:#ef4444;content:\'!\'}.sum .x.pos{background:#1e3a8a;border-color:#3b82f6;color:#bfdbfe}.sum .x.pos b{color:#fff}.sum .x.pos:before{background:#3b82f6;content:\'+\'}.sum .x.zero{background:#065f46;border-color:#10b981;color:#a7f3d0}.sum .x.zero b{color:#fff}.sum .x.zero:before{background:#10b981;content:\'✓\'}.f{background:#22252d;border-color:#2f333d;color:#b4b8c2}.f.on{border-color:#60a5fa;background:#1e40af;color:#dbeafe;box-shadow:0 0 0 3px rgba(96,165,250,.3),0 4px 14px rgba(37,99,235,.4)}.f.on b{color:#fff}.m .p{background:linear-gradient(135deg,#2563eb,#60a5fa);box-shadow:0 4px 16px rgba(37,99,235,.5);color:#fff;font-weight:700}.key button{background:#22252d;border:1px solid #2f333d}.save{background:linear-gradient(135deg,#2563eb,#60a5fa);box-shadow:0 4px 16px rgba(37,99,235,.5)}.save:before{content:\'✓\';display:inline-block;width:24px;height:24px;line-height:24px;border-radius:50%;background:#fff;color:#2563eb;font-size:15px;margin-right:8px;vertical-align:1px}.seg button{background:#22252d;border:1px solid #2f333d}.seg .on{background:linear-gradient(135deg,#2563eb,#60a5fa);border-color:#60a5fa;color:#fff;box-shadow:0 4px 14px rgba(37,99,235,.4)}.ch button{background:#22252d;border:1px solid #2f333d}.ch .on{background:#2563eb;border-color:#60a5fa}.h{color:#9ca3af}.ls .r{border-bottom-color:#22252d}.ls .now{background:linear-gradient(90deg,#1e40af,#1e3a8a);border:1px solid #3b82f6;border-radius:12px}.go{color:#34d399;font-weight:700}.key{grid-template-columns:repeat(4,1fr)}.key .z0{grid-column:span 3}.key .pm{background:#1e3a8a;border-color:#3b82f6;color:#bfdbfe;font-size:22px;font-weight:700}.save{margin:0}.sv{flex:none;display:flex;gap:8px;margin:0 14px 14px}.sv .save{flex:1}.mv{flex:none;width:72px;height:56px;border-radius:16px;background:#22252d;border:1px solid #3b4252;font-size:26px;font-weight:700;line-height:24px;color:#e5e7eb}.mv small{display:block;font-size:11px;font-weight:400;color:#9ca3af}.mv:disabled{opacity:.4}.save:disabled{background:#2d4f86}.f.c-ea_defect{color:#fca5a5}.f.c-ea_UnCollected{color:#fcd34d}.f.c-ea_Collected{color:#5eead4}.f.c-ea_RealStock,.f.c-ea_complete{color:#93c5fd}.f.c-ea_parts{color:#c4b5fd}.f.on.c-ea_defect{background:#7f1d1d;border-color:#ef4444;box-shadow:0 0 0 3px rgba(239,68,68,.3);color:#fecaca}.f.on.c-ea_UnCollected{background:#78350f;border-color:#f59e0b;box-shadow:0 0 0 3px rgba(245,158,11,.3);color:#fde68a}.f.on.c-ea_Collected{background:#134e4a;border-color:#14b8a6;box-shadow:0 0 0 3px rgba(20,184,166,.3);color:#99f6e4}.f.on.c-ea_RealStock,.f.on.c-ea_complete{background:#1e40af;border-color:#60a5fa;color:#dbeafe}.f.on.c-ea_parts{background:#4c1d95;border-color:#8b5cf6;box-shadow:0 0 0 3px rgba(139,92,246,.3);color:#ddd6fe}.pa{flex:none;margin:0 14px 6px;height:38px;border-radius:10px;background:#3a2a06;border:1px solid #f59e0b;color:#fcd34d;font-size:14px;font-weight:700}.pa small{color:#d6b25e;margin-left:4px}.pq{display:block;font-style:normal;font-size:11px;line-height:13px;color:#fcd34d;font-weight:700}.pw{position:absolute;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:flex-start;justify-content:center;padding:40px 12px}.pb{width:100%;max-height:100%;overflow-y:auto;background:#1b1e25;border:1px solid #3b4252;border-radius:18px;padding:14px;text-align:left}.pb b{display:block;font-size:17px;text-align:center}.pb small{display:block;font-size:12px;color:#9ca3af;margin:6px 0 8px;text-align:center}.pb textarea{width:100%;height:150px;background:#0e1014;color:#e5e7eb;border:1px solid #3b4252;border-radius:10px;padding:8px;font:12px monospace;user-select:text;-webkit-user-select:text}.pr p{font-size:14px;margin-top:6px;text-align:center}.pr .okp{color:#fcd34d;font-weight:700}.pr .ng{color:#ff7b7b;font-weight:700}.pr .ml{font-size:12px;color:#d4d4d8;font-weight:400}.pbt{display:flex;gap:6px;margin-top:10px}.pbt button{flex:1;height:44px;border-radius:12px;background:#22252d;border:1px solid #3b4252;font-size:14px}.pbt .on{background:#2563eb;border-color:#60a5fa;font-weight:700}'
    // v36.10 : 엄지 쪽 배치 · Inven 안내 줄
    + '.key{flex:none;height:172px;min-height:0;max-height:none;margin:auto 14px 0;gap:6px;padding-top:8px}.key button{font-size:20px}.key{grid-template-rows:repeat(4,minmax(0,1fr))}.key .p{display:flex;align-items:center;justify-content:center;gap:8px;line-height:1;font-size:13px}.key .p b{display:inline;font-size:22px;line-height:1}.id{margin-top:4px}.key .pm{font-size:19px}.id{flex:none;display:flex;flex-direction:column}.id .n{flex:1;display:flex;flex-direction:column;justify-content:center;padding:12px 10px 13px}.id .n b{font-size:20px;line-height:26px}.sum{margin-top:auto}.sum b{font-size:28px;line-height:34px}.sum div{padding:4px 0}.key .p{grid-column:span 2;border-radius:14px;background:#163a2c;border:1px solid #34d399;color:#a7f3d0;font-size:13px;font-weight:700;line-height:16px}.key .p b{display:block;font-size:22px;line-height:26px}.key .ad{background:#2e2a1a;border-color:#a16207;color:#fde68a;font-size:24px;font-weight:700}.key .ad2{grid-column:span 2;font-size:17px}.key .p.p1{grid-column:span 1;flex-direction:column;gap:0;font-size:11px;line-height:12px}.key .p.p1 b{font-size:18px;line-height:20px}.msg.ex .ec{display:inline-block;min-width:26px;padding:0 6px;margin:0 1px;border-radius:7px;background:rgba(253,230,138,.12);border:1px solid rgba(253,230,138,.4);color:#fde68a;font:inherit;line-height:20px}.msg.ex .ec.on{background:#fde68a;color:#1c1917;border-color:#fde68a}.msg.ex small{font-size:11px;color:#d6b25e;font-weight:400}.msg.ex{color:#fde68a;font-weight:700;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.key .p:disabled{background:#22252d;border-color:#2f333d;color:#71717a}'
    + '.g{margin:8px 14px 8px}.g .f{height:64px}.g .f b{font-size:24px;line-height:30px}.g4{grid-template-columns:1fr 1fr 1.4fr}.g4 .c-ea_RealStock b{font-size:27px}.msg{min-height:20px;line-height:20px}'
    // v36.16 : 분류마다 색 (아이웍스 파랑 · 추천조립 보라 · 부품 청록) — 위 버튼은 옅게 · 고른 것은 진하게, 구역 버튼은 고른 분류 색
    + '.seg .tt-iworks{background:#16213b;border-color:#2c4a8a;color:#93c5fd}.seg .tt-recom{background:#221a36;border-color:#4a3578;color:#c4b5fd}.seg .tt-parts{background:#122b28;border-color:#1f5f58;color:#5eead4}'
    + '.seg .tt-iworks.on{background:linear-gradient(135deg,#2563eb,#60a5fa);border-color:#93c5fd;color:#fff}.seg .tt-recom.on{background:linear-gradient(135deg,#7c3aed,#a78bfa);border-color:#c4b5fd;color:#fff;box-shadow:0 4px 14px rgba(124,58,237,.4)}.seg .tt-parts.on{background:linear-gradient(135deg,#0d9488,#2dd4bf);border-color:#5eead4;color:#fff;box-shadow:0 4px 14px rgba(13,148,136,.4)}'
    + '.ch.c-iworks button{background:#16213b;border-color:#2c4a8a}.ch.c-recom button{background:#221a36;border-color:#4a3578}.ch.c-parts button{background:#122b28;border-color:#1f5f58}'
    + '.ch.c-iworks .on{background:#2563eb;border-color:#93c5fd}.ch.c-recom .on{background:#7c3aed;border-color:#c4b5fd}.ch.c-parts .on{background:#0d9488;border-color:#5eead4}.ch .on small{color:#fff}'
    + '.gh{display:flex;align-items:center;gap:8px;height:32px;margin-top:10px;padding-left:12px;border-radius:10px;font-size:14px;font-weight:700;text-align:left}.gh small{font-size:12px;font-weight:400;opacity:.75}.ls .gh:first-child{margin-top:2px}'
    + '.ls.c-iworks .gh{background:#16213b;color:#93c5fd;border-left:4px solid #3b82f6}.ls.c-recom .gh{background:#221a36;color:#c4b5fd;border-left:4px solid #8b5cf6}.ls.c-parts .gh{background:#122b28;color:#5eead4;border-left:4px solid #14b8a6}'
    + '.ls .r.alt{background:rgba(255,255,255,.025)}'
    + '.pi{flex:none;margin:2px 14px 6px;font-size:13px;color:#fcd34d}.f.c-ea_defect:not(.on){background:#2b1719;border-color:#6b2a30}.f.c-ea_UnCollected:not(.on){background:#2b2414;border-color:#6b5520}.f.c-ea_RealStock:not(.on),.f.c-ea_complete:not(.on){background:#17213b;border-color:#2c4a8a}.f.c-ea_parts:not(.on){background:#221a36;border-color:#4a3578}';
  var host = null, box = null;
  function mount(html) {
    if (!host) {
      host = document.createElement('div'); host.id = 'pcab-inv'; host.style.cssText = 'position:fixed;inset:0;z-index:2147483000';
      var sh = host.attachShadow({ mode: 'open' }), s = document.createElement('style'); s.textContent = CSS; sh.appendChild(s);
      box = document.createElement('div'); box.className = 'w'; sh.appendChild(box); document.body.appendChild(host);
      document.documentElement.style.overflow = 'hidden';
    }
    box.innerHTML = html;
  }
  function unmount() { if (host) host.remove(); host = box = null; document.documentElement.style.overflow = ''; }
  function rawMode(why) {   // 컴퓨존 원래 화면 그대로 + 돌아오는 단추
    unmount();
    var b = document.createElement('button'); b.textContent = why ? why : '재고조사 편한 화면으로';
    b.style.cssText = 'position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:2147483000;background:#18181b;color:#fff;border:0;border-radius:20px;padding:10px 18px;font-size:14px;white-space:nowrap';
    b.onclick = function () { put({ raw: 0 }); go(st.tab); };
    document.body.appendChild(b);
  }

  /* ── 목록 ── */
  function readList() {
    var tb = [].filter.call(document.querySelectorAll('table'), function (t) { var h = [].map.call(t.querySelectorAll('th'), txt); return h.indexOf('상품코드') >= 0 && h.indexOf('재고') >= 0 && h.indexOf('구역') >= 0; })[0];
    if (!tb) return null;
    var H = [].map.call(tb.querySelectorAll('th'), txt), ix = function (n) { return H.indexOf(n); }, out = [];
    [].forEach.call(tb.rows, function (r) {
      if (r.cells.length !== H.length || r.querySelector('th')) return;
      var code = txt(r.cells[ix('상품코드')]), m = /exec_stock\(\s*'?(\d+)'?\s*,\s*'?(\d+)'?\s*\)/.exec(r.innerHTML);
      if (!/^\d+$/.test(code) || !m || m[1] !== code) return;
      var real = txt(r.cells[ix('실사')]), area = txt(r.cells[ix('구역')]);
      out.push({ code: code, no: m[2], area: area, L: area.split('-')[0], n: num(area.split('-')[1]), stock: num(txt(r.cells[ix('재고')])), real: num(real), diff: num(txt(r.cells[ix('차이')])), done: num(real) !== 0 || (ix('로그') >= 0 && txt(r.cells[ix('로그')]) !== '') });
    });
    return out;
  }
  function diffHtml(d) { return '<span class="' + (d < 0 ? 'neg' : d > 0 ? 'pos' : 'zero') + '">' + (d > 0 ? '+' : '') + d + '</span>'; }
  function listPage() {
    var f = document.Product_form, tab = f && f.onTab ? tabOf(f.onTab.value) : '', cust = f && f.OriginCustomerNo ? f.OriginCustomerNo.value : '';
    if (!tab || cust !== CUST) return rawMode('');
    var all = readList(), empty = !all && /검색된 재고가 없습니다/.test(document.body.textContent);
    if ((!all && !empty) || typeof window.exec_stock !== 'function') return rawMode('화면이 바뀌어 원래 화면으로 열었어요');
    all = all || [];
    all.sort(function (a, b) { return (a.stock === 0) - (b.stock === 0) || (a.L < b.L ? -1 : a.L > b.L ? 1 : 0) || a.n - b.n; });
    var Ls = all.map(function (x) { return x.L; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort();
    var L = st.tab === tab && Ls.indexOf(st.L) >= 0 ? st.L : '';
    var saved = st.saved && st.tab === tab ? st.area : '', cur = st.tab === tab ? st.code : '';
    put({ tab: tab, L: L, saved: 0 });
    var PRE = preGet(), BAD = badGet();
    function draw(center) {
      var V = all.filter(function (x) { return !L || x.L === L; }), left = function (l) { return all.filter(function (x) { return (!l || x.L === l) && x.stock !== 0 && !x.done; }).length; };
      var zero = false, pl = '', gi = 0, rows = V.map(function (x) {
        var sp = !zero && x.stock === 0 ? (zero = true, pl = '', '<div class="sp">재고 0</div>') : '';
        // v36.17 : 전체 목록에서 구역 글자가 바뀌면 구분 줄 (R 구역 · 3건) + 구역마다 바탕 번갈아
        if (!L && x.L !== pl) { pl = x.L; gi++; var gn = V.filter(function (y) { return y.L === x.L && (y.stock === 0) === (x.stock === 0); }).length; sp += '<div class="gh">' + esc(x.L) + ' 구역<small>' + gn + '</small></div>'; }
        return sp + '<button class="r' + (!L && gi % 2 === 0 ? ' alt' : '') + '' + (x.code === cur ? ' now' : '') + (x.stock === 0 && !x.done ? ' z0' : '') + '" data-c="' + x.code + '" data-n="' + x.no + '"><b>' + esc(x.area) + '</b><span>' + x.code + (PRE[x.code] ? '<i class="pq">미회수 ' + PRE[x.code].q + '</i>' : '') + (BAD[x.code] ? '<i class="pq" style="color:#f87171">불량 ' + BAD[x.code].q + '</i>' : '') + '</span><b>' + x.stock + '</b>' + (x.done ? diffHtml(x.diff) : '<span class="go">입력</span>') + '</button>';
      }).join('');
      var hit = all.filter(function (x) { return PRE[x.code]; }).length, pn = Object.keys(PRE).length, bn = Object.keys(BAD).length, bh = all.filter(function (x) { return BAD[x.code]; }).length;
      mount('<div class="top">재고조사<small class="tip">구역 옆 숫자 = 남은 건수</small></div><div class="seg">' + Object.keys(TABS).map(function (t) { return '<button data-t="' + t + '" class="tt-' + t + (t === tab ? ' on' : '') + '">' + TABS[t] + '</button>'; }).join('') + '</div>'
        + '<div class="ch c-' + tab + '" style="grid-template-columns:repeat(' + (Ls.length < 5 ? Ls.length + 1 : Ls.length < 8 ? 4 : 5) + ',1fr)">' + [''].concat(Ls).map(function (l) { return '<button data-l="' + l + '" class="' + (l === L ? 'on' : '') + '">' + (l || '전체') + '<small>' + left(l) + '</small></button>'; }).join('') + '</div>'
        + (window.__pcabInvApp   // v36.10 : Inven 앱은 붙여넣기 버튼 없음 (미회수는 업무데이터에서 넣음) · 받은 게 있으면 안내만
          ? (pn ? '<div class="pi">업무데이터 미회수 ' + pn + '건 · 이 목록 ' + hit + '건</div>' : '')
          : '<button class="pa" data-pa>' + (pn ? '미회수 붙여넣은 ' + pn + '건 · 이 목록 ' + hit + '건 <small>보기 · 바꾸기</small>' : '미회수 붙여넣기 <small>반납 집계표</small>') + '</button>')
        + (bn ? '<div class="pi">업무데이터 불량 ' + bn + '건 · 이 목록 ' + bh + '건</div>' : '')
        + (saved ? '<div class="ok">' + esc(saved) + (st.endMsg ? '' : ' 저장됨') + '</div>' : '')
        + '<div class="r h"><span>구역</span><span>상품코드</span><span>전산</span><span>차이</span></div><div class="ls c-' + tab + '">' + (rows || '<div class="no">재고가 없습니다</div>') + '<button class="raw" data-raw>컴퓨존 원래 화면 보기</button></div>');
      if (center) { var n = box.querySelector('.now'); if (n) n.scrollIntoView({ block: 'center' }); }
    }
    if (st.mv && st.tab === tab) {   // v36.03 : 입력 화면 ‹ › = 목록 순서대로 이전/다음 상품 열기
      var mv = st.mv, VV = all.filter(function (x) { return !L || x.L === L; }), ci = -1;
      VV.forEach(function (x, i) { if (x.code === cur) ci = i; });
      put({ mv: '' });
      var nx = ci >= 0 ? VV[ci + (mv === 'next' ? 1 : -1)] : null;
      if (nx) { mount('<div class="no">' + (mv === 'next' ? '다음' : '이전') + ' 상품 여는 중 · ' + esc(nx.area) + '</div>'); put({ code: nx.code, area: nx.area, tab: tab }); window.exec_stock(+nx.code, +nx.no); return; }
      saved = (saved ? saved + ' 저장됨 · ' : '') + (mv === 'next' ? '마지막 상품이에요' : '첫 상품이에요'); st.endMsg = 1;
    }
    draw(true);
    box.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) { if (b.dataset.t === tab) return; put({ tab: b.dataset.t, L: '', code: '', area: '', saved: 0 }); return go(b.dataset.t); }
      if (b.hasAttribute('data-l')) { L = b.dataset.l; saved = ''; put({ L: L }); return draw(false); }
      if (b.hasAttribute('data-raw')) { put({ raw: 1 }); return rawMode(''); }
      if (b.hasAttribute('data-pa') && !window.__pcabInvApp) return paste();
      if (b.dataset.c) { var x = all.filter(function (y) { return y.code === b.dataset.c && y.no === b.dataset.n; })[0]; if (!x) return; put({ code: x.code, area: x.area, tab: tab }); window.exec_stock(+x.code, +x.no); }
    };
    window.__pcabInvBack = function () { return 'exit'; };
    function paste() {   // 붙여넣기 창 : 읽기 → 결과(넣을 것 · 못 찾은 것) → 목록에 표시
      var n = Object.keys(PRE).length;
      box.insertAdjacentHTML('beforeend', '<div class="pw"><div class="pb"><b>미회수 붙여넣기</b><small>컴퓨존 반납 집계표를 그대로 붙여 넣으세요 · 구역 · 상품코드 바로 뒤 미회수 숫자만 읽어 미회수 칸에만 넣어요 (저장은 상품마다 직접)</small>'
        + '<textarea placeholder="Y-1  1087286  4  0  9 ..."></textarea><div class="pr"></div><div class="pbt">' + (n ? '<button data-pc>붙여넣은 ' + n + '건 지우기</button>' : '') + '<button data-px>닫기</button><button class="on" data-pg>읽기</button></div></div></div>');
      var w = box.querySelector('.pw'), ta = w.querySelector('textarea'), pr = w.querySelector('.pr');
      w.onclick = function (e) {
        e.stopPropagation();
        var b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-px')) { w.remove(); return draw(false); }
        if (b.hasAttribute('data-pc')) { PRE = {}; preSet(PRE); w.remove(); return draw(false); }
        if (b.hasAttribute('data-pg')) {
          var rows = preParse(ta.value), sum = {}, miss = [], ok = 0;
          rows.forEach(function (r) { var k = r.code; if (!sum[k]) sum[k] = { area: r.area, q: 0 }; sum[k].q += r.q; });
          Object.keys(sum).forEach(function (k) {
            if (!sum[k].q) return;
            var hit = all.filter(function (x) { return x.code === k; })[0];
            if (hit) { PRE[k] = { q: sum[k].q, area: hit.area }; ok++; } else miss.push(sum[k].area + ' ' + k + ' (' + sum[k].q + ')');
          });
          preSet(PRE);
          pr.innerHTML = rows.length ? '<p>읽은 줄 ' + rows.length + ' · 미회수 있는 상품 ' + (ok + miss.length) + '건</p><p class="okp">목록에 표시 ' + ok + '건</p>' + (miss.length ? '<p class="ng">못 찾은 ' + miss.length + '건 (이 구분 목록에 없음)</p><p class="ml">' + miss.map(esc).join('<br>') + '</p>' : '') : '<p class="ng">읽을 줄이 없어요 · 구역 · 상품코드가 있는 표를 붙여 주세요</p>';
          if (rows.length) { b.textContent = '목록 보기'; b.removeAttribute('data-pg'); b.setAttribute('data-px', ''); }
        }
      };
    }
  }

  /* ── 수량 입력 ── */
  var KNOWN = { parts: ['ea_defect', 'ea_UnCollected', 'ea_Collected', 'ea_RealStock'], body: ['ea_complete', 'ea_parts', 'ea_defect'] };
  var NAME = { ea_defect: '불량', ea_UnCollected: '미회수', ea_Collected: '회수', ea_RealStock: '실사', ea_complete: '실사(완료)', ea_parts: '실사(부품)' };
  function detailPage() {
    var f = document.Product_form, info = {}, $ = window.jQuery;
    [].forEach.call(document.querySelectorAll('table tr'), function (r) { if (r.cells.length >= 2) info[txt(r.cells[0])] = txt(r.cells[1]); });
    var ids = f ? [].map.call(f.querySelectorAll('input[type=text]'), function (i) { return i.id; }).sort().join() : '';
    var kind = ids === KNOWN.parts.slice().sort().join() ? 'parts' : ids === KNOWN.body.slice().sort().join() ? 'body' : '';
    var btn = f && document.querySelector('button[onclick^="saveAssemble("]'), code = info['상품코드'], area = info['구역'] || '';
    // 화면에 보이는 상품 = 저장되는 상품인지 세 곳(표 · 숨은 칸 · 저장 버튼)을 맞춰 봄
    var same = btn && f.ProductNo && code && f.ProductNo.value === code && (/\((\d+)\)/.exec(btn.getAttribute('onclick')) || [])[1] === code;
    if (!kind || !same || !$ || typeof window.resultSum !== 'function' || info['재고수량'] === undefined) return rawMode('화면이 바뀌어 원래 화면으로 열었어요');
    if (st.code && st.code !== code) return rawMode('고른 상품과 달라 원래 화면으로 열었어요');
    put({ code: code, area: area });
    var sx = null, sv = '', ah = false, X = {}, F = KNOWN[kind], V = {}, stock = num(info['재고수량']), sel = '', fresh = true, mvTo = '', touched = false, busy = false, msg = '', late = null;
    F.forEach(function (k) { V[k] = Math.max(0, num(document.getElementById(k).value)); if (V[k]) touched = true; });
    if (kind === 'parts') V.ea_Collected = 0;   // v36.11 : 회수 칸 없앰 (사용자 12/17) · 저장할 때 회수는 0
    var PRE = preGet(), pre = kind === 'parts' && PRE[code] ? PRE[code].q : 0;
    if (pre) { V.ea_UnCollected = pre; touched = true; msg = '붙여넣은 미회수 ' + pre + '개를 넣었어요 · 확인 후 저장'; }
    var BAD = badGet(), bad = kind === 'parts' && BAD[code] ? BAD[code].q : 0;
    if (bad && !V.ea_defect) { V.ea_defect = bad; touched = true; msg = (pre ? '미회수 ' + pre + '개 · ' : '') + '불량 ' + bad + '개를 넣었어요 · 확인 후 저장'; }
    var sum = function () { return F.reduce(function (a, k) { return a + V[k]; }, 0); };
    var rest = function () { return stock - (sum() - V.ea_RealStock); };
    var cell = function (k) { return '<button class="f c-' + k + (k === sel ? ' on' : '') + '" data-f="' + k + '">' + NAME[k] + '<b>' + V[k] + '</b></button>'; };
    var back = function () { if (busy) return; var t = st.tab || (kind === 'parts' ? 'parts' : 'iworks'); if (st.areasTab === t && st.areas) location.replace(listUrl(t, st.areas)); else go(t); };
    // v36.19 : 더한 숫자를 눌러 그 숫자만 고침 (노란 테두리 = 고치는 중 · 숫자판으로 새로 입력 · 비운 뒤 삭제 = 그 항목 빼기)
    function exOn() { return sel && X[sel] && X[sel].l.length; }
    function exHtml() {
      var e = X[sel];
      return '<small>' + esc(NAME[sel]) + '</small> ' + e.l.map(function (q, i) { return '<button class="ec' + (i === e.ed ? ' on' : '') + '" data-e="' + i + '">' + (i === e.ed && e.es !== null ? (e.es || '_') : q) + '</button>'; }).join(' + ')
        + (e.ed >= 0 ? ' = ' + V[sel] + ' <small>고치는 중</small>' : ' + ' + (e.c ? '<button class="ec" data-e="' + e.l.length + '">' + e.c + '</button> = ' + V[sel] : '_' + (ah ? ' <small>고치려면 지움</small>' : '')));
    }
    function draw() {
      var s = sum(), d = s - stock, cls = !touched ? '' : d < 0 ? ' neg' : d > 0 ? ' pos' : ' zero', word = !touched ? '차이' : d < 0 ? -d + '개 부족' : d > 0 ? d + '개 많음' : '딱 맞음', r = kind === 'parts' ? rest() : 0;
      mount('<div class="top"><button data-b>‹ ' + esc(st.L || '전체') + ' 목록</button>수량 입력</div>'
        + '<div class="id"><div class="z"><small>구역</small><b>' + esc(area || '-') + '</b></div><div class="n"><b>' + esc(info['상품명']) + '</b><span><small>상품코드</small>' + esc(code) + '</span></div></div>'
        + '<div class="sum"><div>전산 재고<b>' + stock + '</b></div><div>입력 합계<b>' + s + '</b></div><div class="x' + cls + '">' + word + '<b>' + (d > 0 ? '+' : '') + d + '</b></div></div>'
        // v36.10 : 엄지 쪽으로 — 숫자판 아래, 저장 바로 위에 입력 칸 (실사는 오른쪽 끝 · 남은 수량 넣기는 숫자판 맨 아래 오른쪽)
        + '<div class="msg' + (!msg && exOn() ? ' ex' : '') + '">' + (msg ? esc(msg) : exOn() ? exHtml() : '') + '</div>'
        + '<div class="key">' + [[1, 2, 3, '+'], [4, 5, 6, '-'], [7, 8, 9, 'b']].map(function (r) { return r.map(function (n) { return n === '-' ? '<button class="pm" data-k="-">▼</button>' : n === '+' ? '<button class="pm" data-k="+">▲</button>' : n === 'b' ? '<button class="k" data-k="b">삭제</button>' : '<button data-k="' + n + '">' + n + '</button>'; }).join(''); }).join('')
        + '<button class="k" data-k="c">지움</button><button data-k="0">0</button>' + (kind === 'parts' ? '<button class="ad" data-k="a">＋</button><button class="p p1" data-r' + (r < 0 ? ' disabled' : '') + '>' + (r < 0 ? '초과' : '남은 수량') + '<b>' + r + '</b></button>' : '<button class="ad ad2" data-k="a">＋ 더하기</button>') + '</div>'
        + (kind === 'parts'
          ? '<div class="g g4">' + ['ea_defect', 'ea_UnCollected', 'ea_RealStock'].map(cell).join('') + '</div>'
          : '<div class="g">' + ['ea_defect', 'ea_parts', 'ea_complete'].map(cell).join('') + '</div>')
        + '<div class="sv"><button class="mv" data-mv="prev"' + (busy ? ' disabled' : '') + '>‹<small>' + (touched ? '저장·이전' : '이전') + '</small></button><button class="save" data-s' + (busy ? ' disabled' : '') + '>' + (busy ? '저장 중' : esc(area || code) + ' 저장') + '</button><button class="mv" data-mv="next"' + (busy ? ' disabled' : '') + '>›<small>' + (touched ? '저장·다음' : '다음') + '</small></button></div>');
    }
    function end(m) { clearTimeout(late); busy = false; msg = m; draw(); }
    function save(mv) {
      if (busy) return;
      sx = sel && X[sel] && X[sel].l.length ? { f: sel, l: X[sel].l.concat(X[sel].c ? [num(X[sel].c)] : []) } : null;
      mvTo = mv || ''; sv = sel && X[sel] && X[sel].l.length && !X[sel].c ? sel : '';
      F.forEach(function (k) { document.getElementById(k).value = V[k]; });
      try { window.resultSum(); } catch (e) { }
      if (F.some(function (k) { return document.getElementById(k).value !== String(V[k]); })) return end('수량이 들어가지 않았어요 · 다시 눌러 주세요');
      busy = true; msg = ''; draw();
      late = setTimeout(function () { end('응답이 없어요 · 목록에서 저장됐는지 확인해 주세요'); }, 12000);
      btn.click();   // 컴퓨존 [저장] 그대로
    }
    $(document).ajaxComplete(function (e, xhr, o) {
      if (!busy || !o || String(o.url).indexOf('assemble_function.php') < 0) return;
      if (xhr && xhr.status === 200 && xhr.responseText === 'success') {   // 컴퓨존이 초기 화면으로 보냄 → 그 화면에서 보던 구역으로 되돌림
        clearTimeout(late); var A = addGet(); if (sv) A[code] = sv; else delete A[code]; addSet(A); var XS = exGet(); if (sx) XS[code] = sx; else delete XS[code]; exSet(XS); if (pre) { var P2 = preGet(); delete P2[code]; preSet(P2); } if (bad) { var B2 = badGet(); delete B2[code]; badSet(B2); } put({ saved: 1, mv: mvTo }); setTimeout(function () { busy = false; back(); }, mvTo ? 1200 : 2500);
      } else end('저장되지 않았어요 · 다시 눌러 주세요');
    });
    // v36.18 : 더하기로 열기 — ＋ 하고 저장한 상품, 또는 본체가 전산보다 부족하면(사용자 12/18, 부품은 아님) 실사(완료)에 바로 더함
    (function () {
      var A = addGet(), f = A[code] && V[A[code]] > 0 ? A[code] : kind !== 'parts' && V.ea_complete > 0 && sum() < stock ? 'ea_complete' : '';
      var XS = exGet()[code], ok = XS && XS.f === f && XS.l.reduce(function (a, q) { return a + q; }, 0) === V[f];
      if (f) { sel = f; X[f] = { l: ok ? XS.l.slice() : [V[f]], c: '' }; fresh = false; ah = true; }
    })();
    draw();
    box.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || busy) return;
      if (b.hasAttribute('data-b')) return back();
      if (b.hasAttribute('data-s')) return save();
      if (b.dataset.mv) { if (touched) return save(b.dataset.mv); put({ saved: 0, mv: b.dataset.mv }); return back(); }   // 입력했으면 저장 후 이동 · 안 했으면 그냥 이동
      msg = ''; ah = false;
      if (b.dataset.e) { var E = X[sel]; if (E) { if (E.c) { E.l.push(num(E.c)); E.c = ''; } E.ed = +b.dataset.e === E.ed ? -1 : +b.dataset.e; E.es = null; } draw(); return; }
      if (b.dataset.f) { if (X[sel]) X[sel].ed = -1; sel = b.dataset.f; fresh = true; }
      else if (b.hasAttribute('data-r')) { X.ea_RealStock = null; V.ea_RealStock = Math.max(0, rest()); sel = 'ea_RealStock'; fresh = true; touched = true; }
      else if (b.dataset.k) {
        var k = b.dataset.k;
        if (!sel) { msg = '아래에서 넣을 칸(' + (kind === 'parts' ? '불량 · 미회수 · 실사' : '불량 · 실사') + ')을 먼저 골라 주세요'; draw(); return; }
        if (k === '-' || k === '+') { V[sel] = Math.max(0, V[sel] + (k === '+' ? 1 : -1)); X[sel] = null; fresh = true; touched = true; draw(); return; }
        // v36.18 : ＋ = 계산기처럼 더하기 (위치 여러 곳 → 칸에는 합계, 위 줄에 10 + 10 + 10 = 30)
        var e = X[sel] || (X[sel] = { l: [], c: '' }), tot = function () { return e.l.reduce(function (a, q) { return a + q; }, 0) + num(e.c || 0); };
        if (e.ed >= 0 && k !== 'a' && k !== 'c') {   // 고치는 중
          var t = e.es === null ? '' : e.es;
          if (k === 'b') { if (!t && e.es !== null) { e.l.splice(e.ed, 1); e.ed = -1; } else t = (e.es === null ? String(e.l[e.ed]) : t).slice(0, -1); }
          else if (t.length < 5) t = (t === '0' ? '' : t) + k;
          if (e.ed >= 0) { e.es = t; e.l[e.ed] = num(t || 0); }
          if (!e.l.length && e.c) { e.l = []; }
          V[sel] = tot(); fresh = false; touched = true; draw(); return;
        }
        e.ed = -1;
        if (fresh && !(e.l.length && tot() === V[sel])) { e.l = []; e.c = k === 'a' || k === 'b' ? String(V[sel] || '') : ''; }
        if (k === 'a') { if (e.c) { e.l.push(num(e.c)); e.c = ''; } }
        else if (k === 'c') { e.l = []; e.c = ''; }
        else if (k === 'b') { if (e.c) e.c = e.c.slice(0, -1); else if (e.l.length) e.c = String(e.l.pop()); }
        else if (e.c.length < 5) e.c = (e.c === '0' ? '' : e.c) + k;
        V[sel] = tot(); fresh = false; touched = true;
      }
      draw();
    };
    window.__pcabInvBack = function () { back(); return 'stay'; };
  }

  /* ── 시작 ── */
  window.__pcabInvBack = function () { return 'web'; };
  if (page === 'login.htm') { put({ wait: 1 }); return; }   // 로그인은 사원이 직접
  if (st.raw) return rawMode('');
  if (page === 'assemble_inventory_list.htm') { put({ wait: 0 }); return listPage(); }
  if (page === 'assemble_inventory_detail.htm') return detailPage();
  if (page === 'assemble_main.htm' || st.wait) { put({ wait: 0 }); go(st.tab); }
})();
