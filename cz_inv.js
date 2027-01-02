/* PCAB-INV v1 (v38.02 음성 재고조사 · 입력칸을 기본 글칸으로(삼성 키보드 음성) · 최종값 불러오기 · 말한 시각 · 말하는 동안 로그인 유지 · 키보드 🎤로 말하면 전산과 바로 비교 · 닫을 때 모아서 저장) — 조립QC : 컴퓨존 모바일 재고조사 화면 위에 덧대는 화면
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
  // v38.00 : 음성 재고조사 화면 (v38.02 : 예전 .ok .g 와 이름이 겹쳐 38px로 눌리던 것 고침 · 글씨 크기를 키워도 안 겹치게 줄 높이는 비율로 · 키보드가 열려 낮아지면 위 숫자·아래 버튼 숨김)
  CSS += '.vgo{flex:none;margin:0 14px 8px;min-height:50px;padding:6px 8px;border-radius:14px;background:linear-gradient(135deg,#0f766e,#14b8a6);border:1px solid #5eead4;color:#fff;font-size:17px;line-height:1.25;font-weight:700;box-shadow:0 4px 14px rgba(20,184,166,.35)}.vgo small{display:block;font-size:11px;font-weight:400;color:#ccfbf1;margin-top:1px}'
    + '.top.vroot{display:flex;align-items:center;gap:6px;height:auto;min-height:46px;line-height:1.3;padding:4px 8px}.top.vroot button{position:static;height:auto;min-height:36px;line-height:1.3}.top.vroot [data-vx]{flex:none;padding:0 6px}.vtt{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.top .vtb{flex:none;padding:0 10px;border-radius:999px;background:#2e2a1a;border:1px solid #a16207;color:#fde68a;font-size:13px;font-weight:700;white-space:nowrap}.top .vtb.on{background:#f59e0b;color:#1c1917}.top.vt{color:#fcd34d}.top .vun{display:none}'
    + '.vtn{flex:none;margin:0 14px 8px;padding:6px 8px;border-radius:10px;background:#3a2a06;border:1px solid #f59e0b;color:#fde68a;font-size:13px;line-height:1.35;font-weight:700}'
    + '.vs{flex:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 14px 8px}.vs div{border-radius:12px;background:#1b1e25;border:1px solid #2f333d;padding:5px 2px;font-size:12px;line-height:1.3;color:#9ca3af;min-width:0}.vs b{display:block;font-size:22px;line-height:1.2;color:#fff}.vs .k-ok b{color:#5fd39a}.vs .k-ng b{color:#ff7b7b}'
    + '.vcd{flex:none;margin:0 14px}.vk{margin-bottom:8px;padding:8px 10px 9px;border-radius:14px;background:#1b1e25;border:1px solid #2f333d;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:10px;align-items:center}.vz{grid-row:span 2;text-align:center;min-width:58px;max-width:92px}.vz b{display:block;font-size:22px;line-height:1.2;color:#fff;white-space:nowrap}.vz small{display:block;font-size:11px;line-height:1.3;color:#9ca3af;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.vn{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:center;column-gap:6px;row-gap:2px;min-width:0}.vn span{white-space:nowrap}.vn b{font-size:26px;line-height:1.15;color:#fff}.vn .vg{color:#cbd5e1}.vn small{font-size:12px;color:#9ca3af;margin-left:2px}.vn .sl{color:#4b5563;font-size:20px}.vn em{font-style:normal;font-size:13px;line-height:1.5;font-weight:700;padding:0 8px;border-radius:999px;white-space:nowrap}'
    + '.vbar{height:8px;border-radius:999px;background:#2f333d;overflow:hidden;margin-top:5px}.vbar i{display:block;height:100%;border-radius:999px}.vbr{grid-column:1 / span 2;font-size:12px;line-height:1.35;color:#9ca3af;margin-top:5px;overflow-wrap:anywhere}'
    + '.vk.k-ok{border-color:#10b981}.vk.k-ok em{background:#064e3b;color:#a7f3d0}.vk.k-ok .vbar i{background:#10b981}.vk.k-lo em{background:#3a2a06;color:#fde68a}.vk.k-lo .vbar i{background:#f59e0b}.vk.k-hi{border-color:#ef4444}.vk.k-hi em{background:#7f1d1d;color:#fecaca}.vk.k-hi .vbar i{background:#ef4444}'
    + '.vc{flex:1 1 0;min-height:48px;overflow-y:auto;padding:4px 14px 8px;-webkit-overflow-scrolling:touch;text-align:left}.vm{display:flex;align-items:flex-end;gap:5px;margin:6px 0}.vm span{display:block;max-width:82%;min-width:0;padding:8px 11px;border-radius:14px;font-size:15px;line-height:1.4;word-break:keep-all;overflow-wrap:anywhere}.vm small{display:block;font-size:12px;line-height:1.35;color:#9ca3af;margin-top:2px}.vtm{flex:none;font-style:normal;font-size:11px;line-height:1.3;color:#6b7280;padding-bottom:2px}'
    + '.vm.u{justify-content:flex-end}.vm.u span{background:#2563eb;color:#fff;border-bottom-right-radius:4px}.vm.a span{background:#1f232b;border:1px solid #2f333d;color:#e5e7eb;border-bottom-left-radius:4px}.vm.k-ok span{border-color:#10b981;background:#0f2a22}.vm.k-ng span{border-color:#ef4444;background:#2b1719}.vm.k-ask span{border-color:#f59e0b;color:#fde68a}.vm.k-err span{color:#fca5a5}.vm.k-info span{color:#cbd5e1}'
    + '.vp{display:inline-block;font-style:normal;font-size:12px;line-height:1.55;font-weight:700;padding:0 7px;border-radius:999px;margin-right:4px;white-space:nowrap;vertical-align:1px}.vp.k-ok{background:#10b981;color:#052e22}.vp.k-ng{background:#ef4444;color:#fff}'
    + '.vh{margin:14px 2px;padding:12px;border-radius:14px;background:#1b1e25;border:1px dashed #3b4252;color:#cbd5e1;font-size:14px;line-height:1.6;text-align:center}.vh b{display:block;font-size:15px;color:#fff;margin-bottom:4px}.vh small{display:block;color:#5eead4;font-size:13px;margin-top:6px}'
    + '.vpw{flex:none}.vpk{display:grid;gap:6px;margin:0 14px 6px}.vpk.two{grid-template-columns:1fr 1fr}.vpk button{min-height:46px;border-radius:12px;background:#2e2a1a;border:1px solid #a16207;color:#fde68a;font-size:15px;line-height:1.3;font-weight:700;padding:6px 8px}.vpk button b{display:inline-block;width:1.5em;height:1.5em;line-height:1.5em;border-radius:50%;background:#fde68a;color:#1c1917;font-size:13px}.vpk small{display:block;font-size:12px;font-weight:400;color:#d6b25e;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.vi{flex:none;display:flex;gap:6px;margin:0 14px 8px;-webkit-user-select:text;user-select:text}.vin{display:block;flex:1;min-width:0;min-height:50px;height:auto;border-radius:14px;background:#0e1014;border:2px solid #14b8a6;color:#fff;font-family:-apple-system,"Noto Sans KR",sans-serif;font-size:17px;line-height:1.3;padding:12px;outline:none;resize:none;overflow:hidden;white-space:nowrap;text-align:left;user-select:text;-webkit-user-select:text}.vin::placeholder{color:#6b7280;font-size:14px}.vi button{flex:none;width:64px;border-radius:14px;background:#22252d;border:1px solid #3b4252;font-size:15px;color:#e5e7eb}'
    + '.vst{flex:none;margin:-4px 14px 6px;font-size:12px;line-height:1.35;color:#6b7280;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vst.on{color:#5eead4}'
    + '.vb{flex:none;display:flex;gap:8px;margin:0 14px 14px}.vb .vu{flex:none;width:92px;min-height:56px;border-radius:16px;background:#22252d;border:1px solid #3b4252;font-size:16px;color:#e5e7eb}.vb .save{flex:1;margin:0;height:auto;min-height:56px;line-height:1.25;padding:6px}'
    + '.vb .vfb{width:auto;padding:0 10px;font-size:14px;white-space:nowrap}.vft{display:block;width:100%;height:120px;background:#0e1014;color:#e5e7eb;border:1px solid #3b4252;border-radius:10px;padding:8px;font-family:monospace;font-size:14px;line-height:1.4;user-select:text;-webkit-user-select:text;resize:none}.vfh{font-size:13px;line-height:1.4;color:#cbd5e1;margin:8px 0 2px;text-align:center}.vfh em{font-style:normal;color:#ff7b7b;font-weight:700}'
    + '.vr.vfl{grid-template-columns:54px minmax(0,1fr) minmax(0,1.3fr);text-align:left;column-gap:6px;padding:5px 0}.vr.vfl b{text-align:center}.vr.vfl i{display:block;font-size:11px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.vfs{font-size:12px;line-height:1.35}.vfl.k-ok .vfs{color:#5fd39a}.vfl.k-ng .vfs{color:#fca5a5}.vfl.k-err .vfs{color:#fcd34d;font-weight:700}.vfl.k-info .vfs{color:#9ca3af}'
    + '.vpw2{padding:12px 10px;align-items:stretch}.vpw2 .pb{display:flex;flex-direction:column;max-height:100%}.vpw2 .pb>*{flex:none}.vpw2 .vfr{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}.vpw2 .vl{flex:1 1 auto;min-height:60px;max-height:none}.vpw2 .vft{height:96px}.vpw2 .pbt{margin-top:8px}.vpw2 .pbt button{height:auto;min-height:44px;line-height:1.25;padding:4px}'
    + '.vl{max-height:46vh;overflow-y:auto;margin:4px 0}.vr{display:grid;grid-template-columns:56px minmax(0,1fr) 62px 84px;align-items:center;min-height:38px;padding:3px 0;border-bottom:1px solid #2f333d;font-size:14px;line-height:1.3;text-align:center}.vr span{overflow-wrap:anywhere}.vr i{font-style:normal;color:#ff7b7b;font-size:11px}.vr small{color:#9ca3af;font-size:11px}'
    // 키보드가 열려 화면이 낮아지면 : 위 숫자판 · 아래 버튼 · 안내 숨기고 대화 · 카드 · 입력칸만
    + '@media (max-height:560px){.vs,.vb,.vh,.vtn{display:none}.vk{padding:5px 10px 6px}.vbr{display:none}.vz b{font-size:19px}.vn b{font-size:21px}}'
    + '@media (max-height:380px){.vcd{display:none}}';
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
      var nmI = H.indexOf('상품명') >= 0 ? H.indexOf('상품명') : H.indexOf('품명'), nm = nmI >= 0 ? txt(r.cells[nmI]) : '';
      if (nm) vNameSet(code, nm);
      out.push({ name: nm, code: code, no: m[2], area: area, L: area.split('-')[0], n: num(area.split('-')[1]), stock: num(txt(r.cells[ix('재고')])), real: num(real), diff: num(txt(r.cells[ix('차이')])), done: num(real) !== 0 || (ix('로그') >= 0 && txt(r.cells[ix('로그')]) !== '') });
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
    if (st.vq && st.vq.tab === tab && vRun(tab, all)) return;   // v38.00 : 모아서 저장 중이면 다음 상품으로
    var VD = vGet(tab).E;
    function draw(center) {
      var V = all.filter(function (x) { return !L || x.L === L; }), left = function (l) { return all.filter(function (x) { return (!l || x.L === l) && x.stock !== 0 && !x.done; }).length; };
      var zero = false, pl = '', gi = 0, rows = V.map(function (x) {
        var sp = !zero && x.stock === 0 ? (zero = true, pl = '', '<div class="sp">재고 0</div>') : '';
        // v36.17 : 전체 목록에서 구역 글자가 바뀌면 구분 줄 (R 구역 · 3건) + 구역마다 바탕 번갈아
        if (!L && x.L !== pl) { pl = x.L; gi++; var gn = V.filter(function (y) { return y.L === x.L && (y.stock === 0) === (x.stock === 0); }).length; sp += '<div class="gh">' + esc(x.L) + ' 구역<small>' + gn + '</small></div>'; }
        return sp + '<button class="r' + (!L && gi % 2 === 0 ? ' alt' : '') + '' + (x.code === cur ? ' now' : '') + (x.stock === 0 && !x.done ? ' z0' : '') + '" data-c="' + x.code + '" data-n="' + x.no + '"><b>' + esc(x.area) + '</b><span>' + x.code + (PRE[x.code] ? '<i class="pq">미회수 ' + PRE[x.code].q + '</i>' : '') + (BAD[x.code] ? '<i class="pq" style="color:#f87171">불량 ' + BAD[x.code].q + '</i>' : '') + (VD[x.code] ? '<i class="pq" style="color:' + (VD[x.code].st === 'ok' ? '#5fd39a' : VD[x.code].st === 'fail' ? '#ff7b7b' : '#93c5fd') + '">말함 ' + vCalc(VD[x.code], tab === 'parts' ? 'parts' : 'body', PRE, BAD).tot + (VD[x.code].st === 'ok' ? ' 저장됨' : VD[x.code].st === 'fail' ? ' 저장 안 됨' : ' 저장 전') + '</i>' : '') + '</span><b>' + x.stock + '</b>' + (x.done ? diffHtml(x.diff) : '<span class="go">입력</span>') + '</button>';
      }).join('');
      var hit = all.filter(function (x) { return PRE[x.code]; }).length, pn = Object.keys(PRE).length, bn = Object.keys(BAD).length, bh = all.filter(function (x) { return BAD[x.code]; }).length;
      mount('<div class="top">재고조사<small class="tip">구역 옆 숫자 = 남은 건수</small></div><div class="seg">' + Object.keys(TABS).map(function (t) { return '<button data-t="' + t + '" class="tt-' + t + (t === tab ? ' on' : '') + '">' + TABS[t] + '</button>'; }).join('') + '</div>'
        + '<div class="ch c-' + tab + '" style="grid-template-columns:repeat(' + (Ls.length < 5 ? Ls.length + 1 : Ls.length < 8 ? 4 : 5) + ',1fr)">' + [''].concat(Ls).map(function (l) { return '<button data-l="' + l + '" class="' + (l === L ? 'on' : '') + '">' + (l || '전체') + '<small>' + left(l) + '</small></button>'; }).join('') + '</div>'
        + (window.__pcabInvApp   // v36.10 : Inven 앱은 붙여넣기 버튼 없음 (미회수는 업무데이터에서 넣음) · 받은 게 있으면 안내만
          ? (pn ? '<div class="pi">업무데이터 미회수 ' + pn + '건 · 이 목록 ' + hit + '건</div>' : '')
          : '<button class="pa" data-pa>' + (pn ? '미회수 붙여넣은 ' + pn + '건 · 이 목록 ' + hit + '건 <small>보기 · 바꾸기</small>' : '미회수 붙여넣기 <small>반납 집계표</small>') + '</button>')
        + (bn ? '<div class="pi">업무데이터 불량 ' + bn + '건 · 이 목록 ' + bh + '건</div>' : '')
        + (saved ? '<div class="ok">' + esc(saved) + (st.endMsg ? '' : ' 저장됨') + '</div>' : '')
        + '<button class="vgo" data-voice>🎤 말로 세기' + (function () { var n = Object.keys(VD).filter(function (c) { return VD[c].st !== 'ok'; }).length; return n ? '<small>저장 전 ' + n + '건</small>' : '<small>구역 · 수량을 말하면 전산과 바로 비교</small>'; })() + '</button>'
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
    var listClick = box.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-voice')) return openVoice();
      if (b.dataset.t) { if (b.dataset.t === tab) return; put({ tab: b.dataset.t, L: '', code: '', area: '', saved: 0 }); return go(b.dataset.t); }
      if (b.hasAttribute('data-l')) { L = b.dataset.l; saved = ''; put({ L: L }); return draw(false); }
      if (b.hasAttribute('data-raw')) { put({ raw: 1 }); return rawMode(''); }
      if (b.hasAttribute('data-pa') && !window.__pcabInvApp) return paste();
      if (b.dataset.c) { var x = all.filter(function (y) { return y.code === b.dataset.c && y.no === b.dataset.n; })[0]; if (!x) return; put({ code: x.code, area: x.area, tab: tab }); window.exec_stock(+x.code, +x.no); }
    };
    window.__pcabInvBack = function () { return 'exit'; };
    function openVoice() { voiceUI(tab, all, PRE, BAD, function () { VD = vGet(tab).E; draw(false); box.onclick = listClick; }); }
    if (st.vOpen === tab) openVoice();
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

  /*VP-BEGIN 음성 재고조사 — 말 알아듣기 (화면 없음 · 시험 가능) */
  var VL = [['더블유','W'],['더블류','W'],['떠블유','W'],['에이치','H'],['에이취','H'],['에이','A'],['애이','A'],['에프','F'],['애프','F'],['엑스','X'],['액스','X'],['와이','Y'],['제트','Z'],['젯트','Z'],['제드','Z'],['젯','Z'],['제이','J'],['재이','J'],['케이','K'],['캐이','K'],['께이','K'],['큐','Q'],['에스','S'],['애스','S'],['엘','L'],['앨','L'],['엠','M'],['앰','M'],['엔','N'],['앤','N'],['알','R'],['브이','V'],['뷔','V'],['비','B'],['삐','B'],['씨','C'],['시','C'],['디','D'],['띠','D'],['피','P'],['티','T'],['유','U'],['아이','I'],['쥐','G'],['지','G'],['오','O'],['이','E'],['케','K']];
  var VCONF = { B: 'DPVEGT', D: 'BPTEG', P: 'BDTE', V: 'BE', E: 'BDPGT', T: 'DPBE', G: 'ZJCDE', C: 'ZGS', Z: 'CGJ', J: 'GZ', M: 'N', N: 'M', O: '', S: 'CFX', F: 'S', X: 'S' };
  var VSD = { '일': 1, '이': 2, '삼': 3, '사': 4, '오': 5, '육': 6, '륙': 6, '칠': 7, '팔': 8, '구': 9 };
  var VNU = [['하나', 1], ['한', 1], ['둘', 2], ['두', 2], ['셋', 3], ['세', 3], ['석', 3], ['넷', 4], ['네', 4], ['넉', 4], ['다섯', 5], ['여섯', 6], ['일곱', 7], ['여덟', 8], ['여덜', 8], ['아홉', 9]];
  var VNT = [['열', 10], ['스물', 20], ['스무', 20], ['서른', 30], ['마흔', 40], ['쉰', 50], ['예순', 60], ['일흔', 70], ['여든', 80], ['아흔', 90]];
  function vNorm(s) { return String(s || '').toUpperCase().replace(/[０-９Ａ-Ｚ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); }).replace(/[.,!?~·"'“”‘’()\[\]:;]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function vStarts(s, i, w) { return s.substr(i, w.length) === w; }
  function vSp(s, i) { while (i < s.length && (s[i] === ' ' || s[i] === '-' || s[i] === '_')) i++; return i; }
  // 숫자 읽기 : 아라비아 · 한자어(이십오) · 고유어(스물다섯) · 영/공/없음 → [{v, e(끝 위치)}] (짧은 것부터 여러 해석)
  function vNums(s, i, area) {
    var out = [], m;
    if (area) { var en = /^(원|투|쓰리|포|파이브|식스|세븐|에잇|나인|텐)(?![가-힣])/.exec(s.slice(i)); if (en) return [{ v: ['원', '투', '쓰리', '포', '파이브', '식스', '세븐', '에잇', '나인', '텐'].indexOf(en[1]) + 1, e: i + en[1].length }]; }
    if ((m = /^\d+/.exec(s.slice(i)))) { var d = m[0]; if (area) for (var k = 1; k <= d.length && k <= 4; k++) out.push({ v: +d.slice(0, k), e: i + k }); else out.push({ v: +d, e: i + d.length }); return out; }
    if (!area) { var z = /^(영|공|빵|제로|없음|없어요|없어|없다|없고)/.exec(s.slice(i)); if (z) return [{ v: 0, e: i + z[0].length }]; }
    // 한자어 : [천][백][십][일]
    var j = i, v = 0, got = false, a;
    a = VSD[s[j]]; if (s[j + (a ? 1 : 0)] === '백') { v += (a || 1) * 100; j += a ? 2 : 1; got = true; }
    a = VSD[s[j]]; if (s[j + (a ? 1 : 0)] === '십') { v += (a || 1) * 10; j += a ? 2 : 1; got = true; }
    a = VSD[s[j]]; if (a) { v += a; j += 1; got = true; }
    if (got) out.push({ v: v, e: j });
    if (area && VSD[s[i]] && VSD[s[i + 1]] && s[i + 1] !== '십') out.push({ v: VSD[s[i]] * 10 + VSD[s[i + 1]], e: i + 2 });   // 이오 = 25 (한 자씩)
    if (!area) {   // 고유어
      var t = 0, jj = i;
      for (var q = 0; q < VNT.length; q++) if (vStarts(s, jj, VNT[q][0])) { t = VNT[q][1]; jj += VNT[q][0].length; break; }
      for (var u = 0; u < VNU.length; u++) if (vStarts(s, jj, VNU[u][0])) { t += VNU[u][1]; jj += VNU[u][0].length; break; }
      if (t && jj > i) out.push({ v: t, e: jj });
    }
    return out;
  }
  // 글자 읽기 : 영문 1~3자 · 한글 알파벳 이름 1자 → [{L, e}]
  function vLets(s, i) {
    var out = [], m = /^[A-Z]{1,3}/.exec(s.slice(i));
    if (m) { for (var k = m[0].length; k >= 1; k--) out.push({ L: m[0].slice(0, k), e: i + k, lat: 1 }); return out; }
    if (i > 0 && /[가-힣]/.test(s[i - 1])) return out;   // 낱말 중간은 구역 글자로 안 봄 (예: '불량이' 의 '이')
    for (var q = 0; q < VL.length; q++) if (vStarts(s, i, VL[q][0])) out.push({ L: VL[q][1], e: i + VL[q][0].length });
    return out;
  }
  // 구역 후보 찾기 : Z = {'K-25': true ...} · 있는 구역만 · 비슷한 글자(B↔D 등)는 fz 로 표시
  function vZones(s, Z) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
      vLets(s, i).forEach(function (l) {
        var j = vSp(s, l.e);
        if (j - l.e > 1) return;
        vNums(s, j, true).forEach(function (n) {
          var e = n.e; if (s[e] === '번') e++;
          var nx = s[e];
          if (nx && /[A-Z]/.test(nx)) return;
          var nm = l.L + '-' + n.v, hit = Z[nm] ? nm : '';
          var near = [];
          if (!hit && l.L.length === 1) (VCONF[l.L] || '').split('').forEach(function (c) { if (c && Z[c + '-' + n.v]) near.push(c + '-' + n.v); });
          if (hit || near.length) out.push({ z: hit, near: near, s: i, e: e, glued: j === l.e && !l.lat ? 1 : 0, nlen: n.e - j, lat: l.lat || 0 });
        });
      });
    }
    // 겹치면 : 정확한 것 > 영문 > 긴 것 · 앞에서부터
    out.sort(function (a, b) { return a.s - b.s || (!!b.z - !!a.z) || (b.lat - a.lat) || (b.e - a.e); });
    var pick = [], end = -1;
    out.forEach(function (c) { if (c.s >= end) { pick.push(c); end = c.e; } });
    return pick;
  }
  // 구역 뒤 명령 : [칸] 수량 [추가/빼기] … 여러 개 가능 (실사 5 불량 1)
  var VF = [[/^(불량품|불량|분량|부량|불랑|불양|뿔량)/, 'd'], [/^(미회수|미 회수|미회소|미해수)/, 'u'], [/^(실사|재고|정상|완료|완제품|완성)/, 'r'], [/^(부품)/, 'p']];
  function vCmd(s) {
    var i = 0, f = '', ops = [], pick = 0, add = 0, sub = 0, m;
    while (i < s.length) {
      if (s[i] === ' ') { i++; continue; }
      var rest = s.slice(i), hit = false;
      for (var q = 0; q < VF.length; q++) if ((m = VF[q][0].exec(rest))) { f = VF[q][1]; i += m[0].length; hit = true; break; }
      if (hit) continue;
      if ((m = /^(첫\s?번째|첫째|첫번|1번째|일번|위에|위쪽)/.exec(rest))) { pick = 1; i += m[0].length; continue; }
      if ((m = /^(두\s?번째|둘째|두번|2번째|이번|아래|밑에)/.exec(rest))) { pick = 2; i += m[0].length; continue; }
      if ((m = /^(세\s?번째|셋째|3번째)/.exec(rest))) { pick = 3; i += m[0].length; continue; }
      if ((m = /^(취소|아니 아니|아니야|아니다|잘못|틀렸)/.exec(rest))) { return { ops: [], pick: pick, fOnly: '', cancel: 1 }; }
      if ((m = /^(추가|더하기|더해|더|플러스|\+|합쳐)/.exec(rest))) { add = 1; if (ops.length) ops[ops.length - 1].add = 1; i += m[0].length; continue; }
      if ((m = /^(빼기|빼|마이너스|차감)/.exec(rest))) { sub = 1; if (ops.length) ops[ops.length - 1].sub = 1; i += m[0].length; continue; }
      var ns = vNums(s, i, false);
      if (ns.length) { var n = ns[ns.length - 1]; ops.push({ f: f || 'r', q: n.v, add: 0, sub: 0 }); f = ''; i = n.e; continue; }
      i++;
    }
    if (ops.length === 1 && add) ops[0].add = 1;
    if (ops.length === 1 && sub) ops[0].sub = 1;
    return { ops: ops, pick: pick, fOnly: !ops.length && f ? f : '' };
  }
  var VCMD = [[/^(음+|어+|아+|으+|흠|그+|저기|저|에|그러니까|잠깐|잠깐만)$/, 'noise'], [/^(취소|최소|취쏘|치소|취서|취소해|지워|지워줘|삭제|방금 거 취소|방금 거 지워)(요|해요|해줘|해 줘)?$/, 'undo'], [/^(다시|다시요|다시 할게|다시 말할게|다시할게|다시 할게요)$/, 'again'], [/^(네|예|응|어|맞아|맞아요|그래|오케이|OK|맞습니다|넵|엉)$/, 'yes'], [/^(아니|아니요|아뇨|노|틀려|아니야|NO)$/, 'no'], [/^(저장|저장해|저장해줘|저장하기|끝|종료|다 했어|다했어)$/, 'save']];
  // 한 번 말한 것 → 할 일 목록 [{type:'zone', z, near, cmd} | {type:'undo'|...} | {type:'qty', cmd} | {type:'?' }]
  // 모델명 · 상품코드로 찾기 : P = [{c: 상품코드, t: [모델 글자들]}] → 말 속 낱말이 맞는 상품들
  function vToks(name) {   // '아이웍스X-0317 (14100/내장그래픽)' → ['X0317', '0317', '14100'] · 'R52247' · 'I51716M'
    var o = [];
    vNorm(name).replace(/[()\/\[\],]/g, ' ').split(' ').forEach(function (w) {
      w = w.replace(/^[가-힣_]+/, '').replace(/[가-힣_]+$/, '');
      var parts = w.split(/[-_]/).filter(function (x) { return x; }), all = parts.join('');
      if (/\d/.test(all) && all.length >= 3) o.push(all);
      parts.forEach(function (x) { if (/\d{3,}/.test(x) && x !== all) o.push(x); });
    });
    return o.filter(function (x, i, a) { return a.indexOf(x) === i; });
  }
  function vProds(s, P) {
    var out = [], re = /[A-Z0-9]+(?:[ -][A-Z0-9]+)?/g, m;
    while ((m = re.exec(s))) {
      var w = m[0], cands = [w.replace(/[ -]/g, ''), w.split(/[ -]/)[0]], st = m.index;
      for (var k = 0; k < cands.length; k++) {
        var t = cands[k], e = st + (k ? w.split(/[ -]/)[0].length : w.length), nx = s.slice(e).replace(/^ /, '');
        if (t.length < 3 || !/\d/.test(t) || /^(개|대|EA)/.test(nx)) continue;
        if (/^\d{1,2}$/.test(t)) continue;
        var hit = P.filter(function (p) { return p.c === t || (/^\d{6,8}$/.test(t) ? false : p.t.indexOf(t) >= 0); });
        if (!hit.length && /^\d{4,5}$/.test(t)) hit = P.filter(function (p) { return p.c.slice(-t.length) === t; });   // 상품코드 끝자리
        if (hit.length) { out.push({ codes: hit.map(function (p) { return p.c; }), w: t, s: st, e: e }); re.lastIndex = e; break; }
      }
    }
    return out;
  }
  function vParse(raw, Z, P) {
    var s = vNorm(raw).replace(/ (은|는|에|요|이요|입니다|있어요|있음)( |$)/g, ' '), t = s.replace(/\s/g, '');
    if (!t) return [];
    for (var q = 0; q < VCMD.length; q++) if (VCMD[q][0].test(s) || VCMD[q][0].test(t)) return [{ type: VCMD[q][1] }];
    var ps = vProds(s, P || []), zs = vZones(s, Z).filter(function (z) { return !ps.some(function (p) { return z.s < p.e && p.s < z.e; }); }), out = [];
    ps.forEach(function (p) { zs.push({ prod: p, s: p.s, e: p.e }); });
    zs.sort(function (a, b) { return a.s - b.s; });
    if (!zs.length) {
      var nz = /(^|[^A-Z])([A-Z]{1,2}) ?-? ?(\d{1,3})(?![\d개])/.exec(s);
      if (!nz) for (var q2 = 0; q2 < VL.length && !nz; q2++) { var mm = new RegExp('(^| )' + VL[q2][0] + ' ?(\\d{1,3}|[일이삼사오육칠팔구십]{1,3})(?=[ -]|$)').exec(s); if (mm && VL[q2][0].length > 1) nz = [0, '', VL[q2][1], mm[2]]; }
      if (nz) return [{ type: 'nozone', z: nz[2] + '-' + nz[3] }];
      var c0 = vCmd(s);
      if (c0.ops.filter(function (o) { return o.f === 'r'; }).length > 1) return [{ type: '?' }];
      if (c0.ops.length || c0.pick) return [{ type: 'qty', cmd: c0 }];
      return [{ type: '?' }];
    }
    zs.forEach(function (z, k) { var c = vCmd(s.slice(z.e, k + 1 < zs.length ? zs[k + 1].s : s.length)); out.push(z.prod ? { type: 'prod', codes: z.prod.codes, w: z.prod.w, cmd: c } : { type: 'zone', z: z.z, near: z.near, cmd: c }); });
    return out;
  }
  // 최종값 목록 읽기 : 한 줄에 한 상품 — [분류] 구역|상품코드 수량 [불량 n] [미회수 n] [부품 n]
  //   예) 부품 K-25 5 · 웍스 J-21 3 불량 1 · 추천 C-17 1380006 7 · 1087286 4   (분류 : 부품 / 웍스·아이웍스 / 추천·추천조립, 없으면 지금 목록)
  function vFinal(text) {
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (ln, idx) {
      var raw = ln.trim(); if (!raw || /^#/.test(raw)) return;
      var s = vNorm(raw).replace(/^\d+[.)]\s+/, '').replace(/(\d)\s*(개|EA|대)/g, '$1').replace(/[:=]/g, ' ').replace(/\s+/g, ' ').trim(), w = s.split(' '), o = { raw: raw, n: idx + 1, cat: '', z: '', code: '', r: null, d: null, u: null, p: null, err: '' };
      var c0 = w[0] || '';
      if (/^(부품|PARTS)$/.test(c0)) { o.cat = 'parts'; w.shift(); } else if (/^(웍스|아이웍스|IWORKS|워크스)$/.test(c0)) { o.cat = 'iworks'; w.shift(); } else if (/^(추천|추천조립|RECOM)$/.test(c0)) { o.cat = 'recom'; w.shift(); }
      var i = 0, key = 'r';
      if (w[i] && /^[A-Z]{1,3}-?\d{1,4}$/.test(w[i])) { o.z = w[i].replace(/^([A-Z]+)-?/, '$1-').replace(/-0+(\d)/, '-$1'); i++; }
      if (w[i] && /^\d{6,8}$/.test(w[i]) && (o.z || w.length > i + 1)) { o.code = w[i]; i++; }
      for (; i < w.length; i++) {
        var t = w[i];
        if (/^(불량|불량품)$/.test(t)) { key = 'd'; continue; } if (/^(미회수)$/.test(t)) { key = 'u'; continue; } if (/^(부품)$/.test(t)) { key = 'p'; continue; } if (/^(실사|완료|수량|재고)$/.test(t)) { key = 'r'; continue; }
        if (/^\d{1,5}$/.test(t)) { if (o[key] != null) { o.err = '숫자가 겹쳐요'; break; } o[key] = +t; key = 'r'; continue; }
        o.err = '읽을 수 없는 말 "' + t + '"'; break;
      }
      if (!o.err && !o.z && !o.code) o.err = '구역이나 상품코드가 없어요';
      if (!o.err && o.r == null && o.d == null && o.u == null && o.p == null) o.err = '수량이 없어요';
      out.push(o);
    });
    return out;
  }
  /*VP-END*/

  /* ── v38.00 음성 재고조사 : 목록 화면 위 대화창 · 말한 수량은 폰에 쌓이고 전산과 바로 비교 · 닫을 때 모아서 컴퓨존 [저장]을 차례로 누름 ── */
  var VK = 'pcabInvVoice';
  function vAll() { try { return JSON.parse(localStorage.getItem(VK) || '{}') || {}; } catch (e) { return {}; } }
  function vGet(tab) { var A = vAll(), D = A[tab] || {}; D.E = D.E || {}; D.log = D.log || []; D.U = D.U || []; return D; }
  function vPut(tab, D) { try { var A = vAll(); D.log = D.log.slice(-150); D.U = D.U.slice(-40); A[tab] = D; localStorage.setItem(VK, JSON.stringify(A)); } catch (e) { } }
  function vHm(t) { if (!t) return ''; var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function vDay() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function vNames() { try { return JSON.parse(localStorage.getItem('pcabInvNm') || '{}') || {}; } catch (e) { return {}; } }
  function vNameSet(c, n) { try { var N = vNames(); if (N[c] === n || !n) return; N[c] = String(n).slice(0, 80); var k = Object.keys(N); while (k.length > 1500) delete N[k.shift()]; localStorage.setItem('pcabInvNm', JSON.stringify(N)); } catch (e) { } }
  var VAC = null;
  function vBeep(kind) {   // 이어폰 소리 : 맞음 딩동(올라감) · 다름 뚜뚜(내려감) · 못 알아들음 낮은 삐삐 · 물어봄 띵
    try {
      if (!VAC) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return; VAC = new C(); }
      if (VAC.state === 'suspended') VAC.resume();
      if (kind === 'none') return;
      var S = { ok: [[880, 0.11], [1320, 0.2]], ng: [[620, 0.16], [392, 0.26]], err: [[196, 0.12], [0, 0.06], [196, 0.12]], ask: [[990, 0.16]], save: [[660, 0.08], [880, 0.08], [1320, 0.16]] }[kind] || [[660, 0.1]];
      var t = VAC.currentTime + 0.02;
      S.forEach(function (x) { if (x[0]) { var o = VAC.createOscillator(), g = VAC.createGain(); o.type = 'sine'; o.frequency.value = x[0]; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + x[1]); o.connect(g); g.connect(VAC.destination); o.start(t); o.stop(t + x[1] + 0.02); } t += x[1] + 0.03; });
    } catch (e) { }
  }
  function vSay(t) { try { if (window.PcabVoice && window.PcabVoice.speak) window.PcabVoice.speak(String(t)); } catch (e) { } }   // 새 앱(음성 답변)이 있을 때만 말로 답함
  // 한 상품의 합계 · 전산과 비교 (부품 : 실사 + 불량 + 미회수 · 본체 : 실사(완료) + 실사(부품) + 불량)
  function vCalc(e, kind, PRE, BAD) {
    var r = e.r || 0, d = e.d != null ? e.d : kind === 'parts' && BAD[e.c] ? BAD[e.c].q : 0, u = kind === 'parts' ? (e.u != null ? e.u : PRE[e.c] ? PRE[e.c].q : 0) : 0, p = kind === 'parts' ? 0 : e.p || 0;
    var tot = r + d + u + p, diff = tot - e.s;
    return { r: r, d: d, u: u, p: p, tot: tot, diff: diff, word: diff === 0 ? '맞음' : diff < 0 ? -diff + '개 부족' : diff + '개 많음', k: diff === 0 ? 'ok' : 'ng' };
  }
  function vLine(e, kind, PRE, BAD) {
    var c = vCalc(e, kind, PRE, BAD), P = [];
    P.push((kind === 'parts' ? '실사 ' : '완료 ') + (e.l && e.l.length > 1 ? e.l.join('+') + '=' : '') + c.r);
    if (c.p) P.push('부품 ' + c.p); if (c.d) P.push('불량 ' + c.d); if (c.u) P.push('미회수 ' + c.u);
    return { t: e.a + ' · ' + P.join(' · ') + (P.length > 1 ? ' = ' + c.tot : '') + ' / 전산 ' + e.s, w: c.word, k: c.k, c: c };
  }
  function voiceUI(tab, all, PRE, BAD, redraw) {
    var kind = tab === 'parts' ? 'parts' : 'body', D = vGet(tab), day = vDay();
    Object.keys(D.E).forEach(function (c) { var e = D.E[c]; if (e.st === 'ok' && e.day !== day) delete D.E[c]; });
    var Z = {}, NM = vNames(), P = [];
    all.forEach(function (x) { Z[x.area] = true; var n = x.name || NM[x.code] || ''; P.push({ c: x.code, t: n ? vToks(n) : [] }); });
    var pend = null, ctx = D.ctx || '', last = '', lastAt = 0, comp = false, tmr = null, off = 0, TM = false;   // TM = 음성 테스트 (따로 보관 · 저장 안 함)
    function testMode(on) {
      save(); TM = on; pend = null; ctx = ''; last = '';
      if (on) { D = { E: {}, log: [], U: [] }; log('a', '음성 테스트예요 · 말하면 알아듣고 전산과 비교만 해요 · 컴퓨존에는 저장 안 돼요', 'info'); }
      else D = vGet(tab);
      mount(''); draw(true);
    }
    put({ vOpen: tab });
    vBeep('none');   // 소리 켜기 : '말로 세기'를 누른 손짓에 맞춰 한 번 (입력칸을 누를 때는 소리 장치를 건드리지 않음)
    function byCode(c) { return all.filter(function (x) { return x.code === c; })[0]; }
    function nameOf(x) { return x.name || NM[x.code] || ''; }
    function log(w, t, k, sub) { D.log.push({ w: w, t: t, k: k || '', s: sub || '', at: Date.now() }); }
    function sum() { var n = 0, ok = 0, ng = 0, un = 0; Object.keys(D.E).forEach(function (c) { var e = D.E[c]; n++; if (e.st !== 'ok') un++; if (vCalc(e, kind, PRE, BAD).diff === 0) ok++; else ng++; }); return { n: n, ok: ok, ng: ng, un: un }; }
    function apply(x, cmd, how) {   // how : 말한 그대로 적용 · 되돌리기 기록
      var e = D.E[x.code], prev = e ? JSON.parse(JSON.stringify(e)) : null, note = '';
      if (!e) e = D.E[x.code] = { c: x.code, n: x.no, a: x.area, s: x.stock, r: null, l: [], d: null, u: null, p: null, st: '', res: '', day: day, done: x.done ? 1 : 0 };
      e.s = x.stock; e.n = x.no; e.a = x.area; e.day = day;
      cmd.ops.forEach(function (o) {
        if (o.f === 'r') {
          var before = vCalc(e, kind, PRE, BAD);
          if (o.sub) { e.r = Math.max(0, (e.r || 0) - o.q); e.l = [e.r]; note = '뺌'; }
          else if (o.add || (e.r != null && e.st !== 'ok' && before.diff < 0)) { e.r = (e.r || 0) + o.q; e.l = (e.l && e.l.length ? e.l : e.r - o.q ? [e.r - o.q] : []).concat([o.q]); if (!o.add) note = '부족해서 더했어요 · 고치려면 "취소"'; }
          else { if (e.r != null && e.r !== o.q) note = e.r + ' → ' + o.q + ' 로 바꿨어요'; e.r = o.q; e.l = [o.q]; }
        } else {
          var key = o.f === 'd' ? 'd' : o.f === 'u' ? 'u' : kind === 'parts' ? 'r' : 'p';
          if (key === 'u' && kind !== 'parts') return;
          var cur = e[key] != null ? e[key] : key === 'd' && kind === 'parts' && BAD[e.c] ? BAD[e.c].q : key === 'u' && PRE[e.c] ? PRE[e.c].q : 0;
          e[key] = Math.max(0, o.add ? cur + o.q : o.sub ? cur - o.q : o.q);
        }
      });
      e.st = ''; e.res = ''; e.t = Date.now();
      D.U.push({ c: x.code, prev: prev }); ctx = x.code; D.ctx = ctx; D.ctxAt = Date.now();
      var L = vLine(e, kind, PRE, BAD), nm = nameOf(x);
      log('a', L.t + ' → ' + L.w, L.k, (how ? how + ' · ' : '') + (note ? note + ' · ' : '') + (e.done ? '전에 저장된 상품 · ' : '') + (nm ? nm.slice(0, 26) : x.code));
      vBeep(L.k); vSay(x.area + ' ' + (L.c.r) + '개, ' + L.w);
      return L;
    }
    function ask(t, opts, cmd, kindp) { pend = { opts: opts, cmd: cmd, k: kindp || 'pick' }; log('a', t, 'ask'); vBeep('ask'); vSay(t); }
    function target(list, cmd, label) {   // 상품 하나로 정해지면 적용 · 여럿이면 물어봄
      if (cmd.pick && list.length > 1) list = list[cmd.pick - 1] ? [list[cmd.pick - 1]] : list;
      if (list.length === 1) { if (cmd.ops.length) apply(list[0], cmd); else { ctx = list[0].code; D.ctx = ctx; D.ctxAt = Date.now(); log('a', list[0].area + ' · 몇 개예요? (전산 ' + list[0].stock + ')', 'ask', nameOf(list[0]).slice(0, 26)); vBeep('ask'); } return; }
      ask(label + ' 상품이 ' + list.length + '개예요 · 골라 주세요 ("첫째" "둘째" 또는 눌러서)', list.map(function (x) { return x.code; }), cmd);
    }
    function handle(raw) {
      raw = String(raw || '').trim(); if (!raw) return;
      var nrm = vNorm(raw);
      if (/^(개|개요|대|요|이요|입니다|EA|번|에|은|는)$/.test(nrm)) return;   // 끊겨 들어온 '개' 같은 조각은 조용히 버림
      if (nrm === last && Date.now() - lastAt < 5000) return;   // 키보드가 같은 말을 두 번 넣는 경우
      last = nrm; lastAt = Date.now();
      log('u', raw); ping();
      var acts = vParse(raw, Z, P);
      if (!acts.length) return;
      acts.forEach(function (a) {
        if (a.type === 'undo' || a.type === 'again') {
          var u = D.U.pop(); pend = null;
          if (!u) { log('a', '되돌릴 게 없어요', 'err'); vBeep('err'); return; }
          if (u.prev) D.E[u.c] = u.prev; else delete D.E[u.c];
          var x = byCode(u.c); log('a', (x ? x.area : u.c) + ' 방금 것 취소했어요' + (u.prev ? ' (' + vLine(u.prev, kind, PRE, BAD).t + ')' : ''), 'info');
          if (a.type === 'again') { ctx = u.c; log('a', '다시 말해 주세요', 'ask'); }
          vBeep('ask'); return;
        }
        if (a.type === 'noise') { D.log.pop(); return; }   // '음' '어' 같은 소리는 기록도 안 함
        if (a.type === 'save') return confirmSave();
        if (a.type === 'yes' || a.type === 'no') {
          if (!pend || pend.k !== 'near') { D.log.pop(); return; }
          var pp = pend; pend = null;
          if (a.type === 'no') { log('a', '넣지 않았어요 · 다시 말해 주세요', 'info'); vBeep('ask'); return; }
          return target(all.filter(function (x) { return x.area === pp.opts[0]; }), pp.cmd, pp.opts[0]);
        }
        if (a.type === 'qty') {
          if (pend && pend.k === 'pick' && a.cmd.pick && !a.cmd.ops.length) { var c1 = pend.opts[a.cmd.pick - 1], pc = pend.cmd; pend = null; if (!c1) { log('a', '그 번호는 없어요', 'err'); vBeep('err'); return; } return target([byCode(c1)], pc, ''); }
          if (pend && pend.k === 'pick' && a.cmd.ops.length && !a.cmd.pick) { pend.cmd = a.cmd; log('a', '어느 상품인지 먼저 골라 주세요', 'ask'); vBeep('ask'); return; }
          var cx = ctx && Date.now() - (D.ctxAt || 0) < 120000 && byCode(ctx);
          if (!cx) { log('a', '어느 구역인지 같이 말해 주세요 · 예) K25 5개', 'err'); vBeep('err'); return; }
          return target([cx], a.cmd, cx.area);
        }
        if ((a.type === 'zone' || a.type === 'prod' || a.type === 'qty') && a.cmd.cancel) { pend = null; log('a', '방금 말한 건 넣지 않았어요', 'info'); vBeep('ask'); return; }
        if (a.type === 'zone') {
          pend = null;
          if (!a.z) return ask(a.near[0] + ' 말씀이세요? ("네" / "아니")', [a.near[0]], a.cmd, 'near');
          return target(all.filter(function (x) { return x.area === a.z; }), a.cmd, a.z);
        }
        if (a.type === 'nozone') { log('a', a.z + ' 구역은 지금 ' + TABS[tab] + ' 목록에 없어요 · 구역이나 분류를 확인해 주세요', 'err'); vBeep('err'); return; }
        if (a.type === 'prod') { pend = null; return target(all.filter(function (x) { return a.codes.indexOf(x.code) >= 0; }), a.cmd, a.w); }
        log('a', '못 알아들었어요 · 구역(또는 모델명)과 수량을 같이 말해 주세요', 'err'); vBeep('err');
      });
    }
    // 말로 한 줄 넣을 때마다(1분에 한 번까지) 컴퓨존에 읽기만 하는 요청(구역 목록)을 보내 로그인이 안 풀리게 · 창을 닫으면 안 보냄 · 저장·새로고침 없음
    var pingAt = 0, loggedOut = false;
    function ping() {
      if (Date.now() - pingAt < 60000) return; pingAt = Date.now();
      try {
        fetch(BASE + 'assemble_function.php?actype=assemble_Area&onTab=tab_' + tab + '&OriginCustomerNo=' + CUST, { credentials: 'same-origin', cache: 'no-store' })
          .then(function (r) { return r.ok ? r.text().then(function (h) { return { u: r.url || '', h: h }; }) : null; })
          .then(function (x) {
            if (!x) return;
            var out = /login\.htm/.test(x.u) || !/data-area/.test(x.h);
            if (out && !loggedOut) { loggedOut = true; log('a', '컴퓨존 로그인이 풀린 것 같아요 · 센 수량은 폰에 그대로 있어요 · 저장 전에 ↻ 눌러 다시 로그인해 주세요', 'err'); vBeep('err'); save(); if (box && box.querySelector('.vroot')) draw(); }
            else if (!out) loggedOut = false;
          }).catch(function () { });
      } catch (e) { }
    }
    window.__pcabVoiceIn = function (t) { handle(t); save(); draw(); };   // 새 앱의 음성 인식 결과도 같은 길로
    function save() { if (!TM) vPut(tab, D); }
    function card() {   // 방금 말한 구역 : 전산 N개 중 지금까지 센 수 (말할 때마다 바뀜)
      var x = ctx && byCode(ctx), e = x && D.E[x.code];
      if (!x) return '';
      var c = e ? vCalc(e, kind, PRE, BAD) : { tot: 0, diff: -x.stock, r: 0, d: 0, u: 0, p: 0 }, st0 = x.stock, pct = st0 > 0 ? Math.min(100, Math.round(c.tot / st0 * 100)) : c.tot ? 100 : 0;
      var k = c.diff === 0 ? 'ok' : c.diff < 0 ? 'lo' : 'hi', w = c.diff === 0 ? '맞음' : c.diff < 0 ? -c.diff + '개 남음' : c.diff + '개 많음';
      var br = [];
      if (e) { br.push((kind === 'parts' ? '실사 ' : '완료 ') + (e.l && e.l.length > 1 ? e.l.join('+') : c.r)); if (c.p) br.push('부품 ' + c.p); if (c.d) br.push('불량 ' + c.d); if (c.u) br.push('미회수 ' + c.u); }
      return '<div class="vk k-' + k + '"><div class="vz"><b>' + esc(x.area) + '</b><small>' + esc((nameOf(x) || x.code).slice(0, 18)) + '</small></div>'
        + '<div class="vn"><span><b>' + c.tot + '</b><small>개 셈</small></span><span class="sl">/</span><span><b class="vg">' + st0 + '</b><small>개 전산</small></span><em>' + w + '</em></div>'
        + '<div class="vbar"><i style="width:' + pct + '%"></i></div>' + (br.length ? '<div class="vbr">' + esc(br.join(' · ')) + (e && e.st === 'ok' ? ' · 저장됨' : '') + (e && e.t ? ' · 마지막 ' + vHm(e.t) : '') + '</div>' : '<div class="vbr">아직 안 셈 · 수량을 말해 주세요</div>') + '</div>';
    }
    function pill(k, w) { return '<em class="vp k-' + k + '">' + esc(w) + '</em>'; }
    function draw(keep) {   // 틀(입력칸)은 한 번만 만들고 안쪽만 바꿈 → 키보드 음성 입력이 끊기지 않게
      var S = sum();
      if (!box || !box.querySelector('.vroot')) {
        mount('<div class="top vroot' + (TM ? ' vt' : '') + '"><button data-vx>‹ 목록</button><span class="vtt">' + (TM ? '음성 테스트 중' : '말로 세기 · ' + esc(TABS[tab])) + '</span><button class="vtb' + (TM ? ' on' : '') + '" data-vt>' + (TM ? '테스트 끝' : '🧪 테스트') + '</button><small class="tip vun"></small></div>' + (TM ? '<div class="vtn">테스트 중 · 여기서 말한 건 저장되지 않고 테스트를 끝내면 지워져요</div>' : '') + '<div class="vs"></div><div class="vcd"></div><div class="vc"></div><div class="vpw"></div>'
          + '<div class="vi"><textarea class="vin" rows="1" placeholder="누르고 키보드 🎤 · 예) K25 5개"></textarea><button data-vg>넣기</button></div><div class="vst">입력칸을 누르고 키보드의 🎤 를 눌러 말해요</div>'
          + '<div class="vb"><button class="vu" data-vu>↶ 취소</button><button class="vu vfb" data-vf>📋 최종값</button><button class="save" data-vs></button></div>');
        bindInput(box.querySelector('.vin'));
      }
      var ch = D.log.slice(-60).map(function (m) {
        if (m.w === 'u') return '<div class="vm u"><i class="vtm">' + vHm(m.at) + '</i><span>' + esc(m.t) + '</span></div>';
        var k = m.k;
        return '<div class="vm a k-' + k + '"><span>' + (k === 'ok' || k === 'ng' ? pill(k, k === 'ok' ? '✓ 맞음' : '다름') + ' ' : '') + esc(m.t) + (m.s ? '<small>' + esc(m.s) + '</small>' : '') + '</span><i class="vtm">' + vHm(m.at) + '</i></div>';
      }).join('');
      var pb = pend && pend.k === 'pick' ? '<div class="vpk">' + pend.opts.map(function (c, i) { var x = byCode(c) || {}; return '<button data-vk="' + i + '"><b>' + (i + 1) + '</b> ' + esc(x.area || '') + ' · ' + esc(c) + '<small>' + esc((nameOf(x) || '').slice(0, 24)) + ' · 전산 ' + (x.stock || 0) + '</small></button>'; }).join('') + '</div>'
        : pend && pend.k === 'near' ? '<div class="vpk two"><button data-vy>네, ' + esc(pend.opts[0]) + '</button><button data-vn>아니요</button></div>' : '';
      box.querySelector('.vun').textContent = TM ? '' : S.un ? '저장 전 ' + S.un + '건' : '';
      box.querySelector('.vs').innerHTML = '<div><b>' + S.n + '</b>센 상품</div><div class="k-ok"><b>' + S.ok + '</b>맞음</div><div class="k-ng"><b>' + S.ng + '</b>다름</div>';
      box.querySelector('.vc').innerHTML = ch || '<div class="vh"><b>이렇게 말해 보세요</b>K25 5개 · 케이 이십오 다섯 개<br>K25 불량 하나 추가 · 3개 더<br>3181 2개 (모델명) · 1087286 4개 (상품코드)<br>잘못 들었으면 "취소" · "다시"<br><small>아래 입력칸을 누르고 키보드의 🎤 를 눌러 말해요</small></div>';
      box.querySelector('.vpw').innerHTML = pb;
      box.querySelector('.vcd').innerHTML = card();
      var sb = box.querySelector('[data-vs]'); sb.disabled = TM || !S.un; sb.textContent = TM ? '테스트 중 · 저장 안 함' : S.un ? '닫고 저장 ' + S.un + '건' : '저장할 것 없음';
      var c = box.querySelector('.vc'); c.scrollTop = c.scrollHeight;
      if (keep) { try { box.querySelector('.vin').focus(); } catch (e) { } }
    }
    function stat(t, on) { var e = box && box.querySelector('.vst'); if (e) { e.textContent = t; e.className = 'vst' + (on ? ' on' : ''); } }
    function flush(ni, force) {   // 키보드 음성 입력이 끝나면(잠깐 멈춤) 새로 들어온 글자만 처리 · 조합 중(밑줄)이면 끝날 때까지 기다림
      clearTimeout(tmr); tmr = null;
      if (comp && !force) return;
      var v = ni.value.replace(/\r?\n/g, ' '), nw = v.slice(off).trim();
      if (!nw) { if (!comp && /\n/.test(ni.value)) { ni.value = ''; off = 0; seen = ''; } return; }
      off = v.length; handle(nw); save();
      if (!comp) { ni.value = ''; off = 0; }
      seen = ni.value;
      stat('받은 말 : ' + nw, true);
      draw(false);
    }
    var seen = '', poll = null, burst = 0;
    function complete(t) { var a = vParse(t, Z, P); return a.length && a.every(function (x) { return x.type !== '?' && x.type !== 'noise' && (!x.cmd || x.cmd.ops.length || x.cmd.pick || x.cmd.cancel); }) && !/[0-9]$/.test(t.trim()) || /(개|대|취소|다시)\s*$/.test(t.trim()); }
    function bindInput(ni) {
      function changed(byPoll) {
        var grew = ni.value.length - seen.length; if (grew >= 2) burst = Date.now();   // 한 번에 2글자 이상 = 음성 입력으로 봄 (손으로 칠 땐 한 글자씩)
        seen = ni.value;
        if (ni.value.length < off) off = 0;
        var nw = ni.value.slice(off).trim();
        if (nw) stat('듣는 중 : ' + nw, true);
        clearTimeout(tmr);
        if (/\n/.test(ni.value)) { comp = false; return flush(ni, true); }   // 키보드의 엔터 = 바로 넣기
        var voice = Date.now() - burst < 4000;
        // 음성 : 잠깐 멈추면 넣음 · 손으로 칠 때 : 엔터/넣기, 또는 3초 멈췄고 '구역+수량'처럼 끝난 말일 때만
        tmr = setTimeout(function () { if (voice || complete(ni.value.slice(off))) flush(ni, comp); else stat('다 쳤으면 엔터나 [넣기]', false); }, voice ? (comp ? 2200 : 1100) : 3000);
      }
      ni.addEventListener('compositionstart', function () { comp = true; });
      ni.addEventListener('compositionend', function () { comp = false; changed(); });
      ni.addEventListener('input', function () { changed(); });
      ni.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); comp = false; flush(ni, true); } });
      // 어떤 키보드는 글자를 넣고도 input 신호를 안 보냄 → 눌려 있는 동안 0.6초마다 글자가 바뀌었는지 직접 확인
      ni.addEventListener('focus', function () { clearInterval(poll); poll = setInterval(function () { if (!ni.isConnected) return clearInterval(poll); if (ni.value !== seen) changed(true); }, 600); });
      ni.addEventListener('blur', function () { clearInterval(poll); poll = null; if (ni.value.slice(off).trim()) { comp = false; tmr = setTimeout(function () { flush(ni, true); }, 300); } });
    }
    function startSave(codes) { save(); put({ vOpen: tab, vq: { tab: tab, list: codes, i: 0, ok: 0, ng: 0 } }); vBeep('save'); return vRun(tab, all); }
    // 최종값 불러오기 : 붙여넣은 목록 → 줄마다 미리보기(맞음·다름·못 찾음·다른 분류·여럿) → [넣고 저장] 한 번 → 실사(부품)/완료(본체)를 그 값으로 바꾸고 차례로 저장
    function finalUI() {
      if (TM) { log('a', '테스트 중에는 최종값을 불러오지 않아요 · "테스트 끝" 뒤에 해 주세요', 'info'); draw(); return; }
      var keep = ''; try { keep = localStorage.getItem('pcabInvFinal') || ''; } catch (e) { }
      box.insertAdjacentHTML('beforeend', '<div class="pw vpw2"><div class="pb"><b>최종값 불러오기</b><small>예) 부품 K-25 5 · 웍스 J-21 3 불량 1 · 1087286 4<br>적은 값으로 바꿔 넣어요 (더하지 않음)</small><textarea class="vft" placeholder="부품 K-25 5&#10;부품 Z-1 8 미회수 2">' + esc(keep) + '</textarea><div class="vfr"></div><div class="pbt"><button data-fx>닫기</button><button class="on" data-fr>읽기</button></div></div></div>');
      var w = box.querySelector('.pw'), ta = w.querySelector('.vft'), rr = w.querySelector('.vfr'), plan = [];
      function read() {
        try { localStorage.setItem('pcabInvFinal', ta.value); } catch (e) { }
        plan = [];
        var R = vFinal(ta.value), other = 0, bad = 0;
        var html = R.map(function (o) {
          var st0 = '', k = 'err', x = null;
          if (o.err) st0 = o.err;
          else if (o.cat && o.cat !== tab) { st0 = TABS[o.cat] + ' 목록에서 불러와요'; k = 'info'; other++; }
          else {
            var L0 = all.filter(function (y) { return o.code ? y.code === o.code && (!o.z || y.area === o.z) : y.area === o.z; });
            if (!L0.length) st0 = (o.code || o.z) + ' 가 ' + TABS[tab] + ' 목록에 없어요';
            else if (L0.length > 1) st0 = o.z + ' 에 상품이 ' + L0.length + '개 · 상품코드를 같이 적어 주세요 (' + L0.map(function (y) { return y.code; }).join(', ') + ')';
            else if (plan.some(function (p) { return p.x.code === L0[0].code; })) st0 = '같은 상품이 두 줄이에요';
            else {
              x = L0[0];
              var e0 = D.E[x.code], ne = { c: x.code, s: x.stock, r: o.r != null ? o.r : e0 ? e0.r : null, d: o.d != null ? o.d : e0 ? e0.d : null, u: o.u != null ? o.u : e0 ? e0.u : null, p: o.p != null ? o.p : e0 ? e0.p : null };
              var cc = vCalc(ne, kind, PRE, BAD); k = cc.k;
              st0 = cc.tot + ' / 전산 ' + x.stock + ' · ' + cc.word + (e0 && e0.r != null && o.r != null && e0.r !== o.r ? ' · 말한 ' + e0.r + ' → ' + o.r : '');
              plan.push({ x: x, o: o });
            }
          }
          if (k === 'err' && !(o.cat && o.cat !== tab)) bad++;
          return '<div class="vr vfl k-' + k + '"><b>' + esc(o.z || (x && x.area) || '-') + '</b><span>' + esc(o.code || (x && x.code) || '') + '<i>' + esc(o.raw) + '</i></span><span class="vfs">' + esc(st0) + '</span></div>';
        }).join('');
        rr.innerHTML = R.length ? '<div class="vfh">' + TABS[tab] + ' ' + plan.length + '건 넣음' + (bad ? ' · <em>못 넣는 ' + bad + '줄</em>' : '') + (other ? ' · 다른 분류 ' + other + '줄' : '') + '</div><div class="vl">' + html + '</div>' : '<div class="vfh"><em>읽을 줄이 없어요</em></div>';
        var go = w.querySelector('[data-fr]'); go.textContent = plan.length ? '넣고 저장 ' + plan.length + '건' : '읽기'; go.toggleAttribute('data-fg', !!plan.length);
      }
      ta.addEventListener('input', function () { var g = w.querySelector('[data-fr]'); g.textContent = '읽기'; g.removeAttribute('data-fg'); });
      w.onclick = function (ev) {
        ev.stopPropagation(); var b = ev.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-fx')) { w.remove(); return; }
        if (b.hasAttribute('data-fg') && plan.length) {   // 미리보기에서 한 번 확인 = 그 값으로 바꿔 넣고 바로 저장 시작
          plan.forEach(function (p) {
            var x = p.x, o = p.o, e = D.E[x.code], prev = e ? JSON.parse(JSON.stringify(e)) : null;
            if (!e) e = D.E[x.code] = { c: x.code, n: x.no, a: x.area, s: x.stock, r: null, l: [], d: null, u: null, p: null, st: '', res: '', day: day, done: x.done ? 1 : 0 };
            e.s = x.stock; e.n = x.no; e.a = x.area; e.day = day; e.st = ''; e.res = ''; e.t = Date.now();
            if (o.r != null) { e.r = o.r; e.l = [o.r]; } if (o.d != null) e.d = o.d; if (o.u != null) e.u = o.u; if (o.p != null) e.p = o.p;
            D.U.push({ c: x.code, prev: prev });
          });
          log('a', '최종값 ' + plan.length + '건 불러옴 · 저장 시작', 'info');
          return startSave(plan.map(function (p) { return p.x.code; }));
        }
        if (b.hasAttribute('data-fr')) return read();
      };
    }
    function confirmSave() {
      if (TM) { log('a', '테스트 중에는 저장하지 않아요 · 위의 "테스트 끝"을 누르면 실제 세기로 돌아가요', 'info'); draw(); return; }
      var L = Object.keys(D.E).map(function (c) { return D.E[c]; }).filter(function (e) { return e.st !== 'ok'; });
      if (!L.length) { log('a', '저장할 게 없어요', 'info'); draw(); return; }
      L.sort(function (a, b) { return a.a < b.a ? -1 : a.a > b.a ? 1 : 0; });
      var rows = L.map(function (e) { var x = vLine(e, kind, PRE, BAD); return '<div class="vr"><b>' + esc(e.a) + '</b><span>' + esc(e.c) + (e.st === 'fail' ? ' <i>저장 안 됨</i>' : '') + '</span><span>' + x.c.tot + '<small>/' + e.s + '</small></span>' + pill(x.k, x.k === 'ok' ? '맞음' : x.w) + '</div>'; }).join('');
      box.insertAdjacentHTML('beforeend', '<div class="pw vpw2"><div class="pb"><b>컴퓨존에 저장할까요?</b><small>' + L.length + '건을 차례로 열어 컴퓨존 [저장]을 눌러요 · 다른 것은 ＋더하기 상태로 남겨요</small><div class="vl">' + rows + '</div><div class="pbt"><button data-vc>계속 세기</button><button data-vq>닫기만 (기록 남김)</button><button class="on" data-vgo>저장 시작</button></div></div></div>');
      var w = box.querySelector('.pw');
      w.onclick = function (ev) {
        ev.stopPropagation(); var b = ev.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-vc')) { w.remove(); return; }
        if (b.hasAttribute('data-vq')) { save(); put({ vOpen: '' }); return close(); }
        if (b.hasAttribute('data-vgo')) return startSave(L.map(function (e) { return e.c; }));
      };
    }
    function close() { window.__pcabVoiceIn = null; window.__pcabInvBack = function () { return 'exit'; }; redraw(); }
    box.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-vt')) return testMode(!TM);
      if (b.hasAttribute('data-vx')) { if (TM) testMode(false); save(); put({ vOpen: '' }); return close(); }
      if (b.hasAttribute('data-vs')) return confirmSave();
      if (b.hasAttribute('data-vf')) return finalUI();
      if (b.hasAttribute('data-vu')) { handle('취소'); last = ''; save(); return draw(); }
      if (b.hasAttribute('data-vg')) { var ni = box.querySelector('.vin'); comp = false; return flush(ni, true); }
      if (b.dataset.vk !== undefined && pend) { var c = pend.opts[+b.dataset.vk], pc = pend.cmd; pend = null; target([byCode(c)], pc, ''); save(); return draw(true); }
      if (b.hasAttribute('data-vy') && pend) { handle('네'); last = ''; save(); return draw(true); }
      if (b.hasAttribute('data-vn') && pend) { handle('아니'); last = ''; save(); return draw(true); }
    };
    window.__pcabInvBack = function () { if (TM) { testMode(false); return 'stay'; } save(); put({ vOpen: '' }); close(); return 'stay'; };
    if (st.vqMsg) { log('a', st.vqMsg, st.vqMsgK || 'info'); put({ vqMsg: '', vqMsgK: '' }); save(); }
    draw();
  }
  // 모아서 저장 : 목록 ↔ 상세를 오가며 한 건씩 (상세에서 컴퓨존 [저장] · 성공하면 목록으로 돌아와 다음 것)
  function vRun(tab, all) {
    var q = st.vq; if (!q || q.tab !== tab) return false;
    var D = vGet(tab);
    while (q.i < q.list.length) {
      var c = q.list[q.i], e = D.E[c], x = all.filter(function (y) { return y.code === c; })[0];
      if (!e || e.st === 'ok') { q.i++; continue; }
      if (!x || x.area !== e.a) { e.st = 'fail'; e.res = '목록에서 못 찾음'; q.ng++; q.i++; vPut(tab, D); continue; }
      put({ vq: q, code: x.code, area: x.area, tab: tab });
      mount('<div class="no">자동 저장 ' + (q.i + 1) + ' / ' + q.list.length + ' · ' + esc(x.area) + ' 여는 중</div>');
      window.exec_stock(+x.code, +x.no);
      return true;
    }
    put({ vq: null, vqMsg: '저장 끝 · ' + q.list.length + '건 중 ' + q.ok + '건 저장' + (q.ng ? ' · 못 한 것 ' + q.ng + '건 (목록에 "저장 안 됨")' : ''), vqMsgK: q.ng ? 'err' : 'ok' });
    vBeep(q.ng ? 'err' : 'save');
    return false;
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
    // v38.00 : 모아서 저장 중인데 화면이 이상하면 저장하지 않고 멈춤
    var VQ = st.vq && st.vq.list ? st.vq : null, vStop = function (m) { if (!st.vq) return; put({ vq: null, vqMsg: m, vqMsgK: 'err' }); VQ = null; };
    if (VQ && (!kind || !same || !$ || typeof window.resultSum !== 'function' || info['재고수량'] === undefined || (st.code && st.code !== code))) vStop('자동 저장을 멈췄어요 · 컴퓨존 화면이 예상과 달라요 (' + (code || '?') + ')');
    if (!kind || !same || !$ || typeof window.resultSum !== 'function' || info['재고수량'] === undefined) return rawMode('화면이 바뀌어 원래 화면으로 열었어요');
    if (st.code && st.code !== code) return rawMode('고른 상품과 달라 원래 화면으로 열었어요');
    put({ code: code, area: area });
    vNameSet(code, info['상품명']);
    var VE = null;
    if (VQ) {
      VE = VQ.list[VQ.i] === code ? vGet(VQ.tab).E[code] : null;
      if (!VE || VE.c !== code || VE.a !== area || (VQ.tab === 'parts') !== (kind === 'parts')) { vStop('자동 저장을 멈췄어요 · 열린 상품(' + code + ' · ' + (area || '-') + ')이 말한 것과 달라요'); VE = null; }
    }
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
    function end(m) {
      clearTimeout(late); busy = false; msg = m; draw();
      if (auto) { var Dv = vGet(VQ.tab); if (Dv.E[code]) { Dv.E[code].st = 'fail'; Dv.E[code].res = m; vPut(VQ.tab, Dv); } auto = null; vStop(VE.a + ' 저장 못 함 · ' + m + ' · 나머지는 멈췄어요'); setTimeout(back, 1800); }
    }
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
        clearTimeout(late);
        if (auto) {   // v38.00 : 모아서 저장 — 결과를 대화 기록에 남기고 다음 상품으로
          var s2 = sum(), d2 = s2 - stock, Dv = vGet(VQ.tab), ev = Dv.E[code];
          if (ev) { ev.st = 'ok'; ev.res = d2 === 0 ? '맞음' : d2 < 0 ? -d2 + '개 부족' : d2 + '개 많음'; ev.s = stock; Dv.log.push({ w: 'a', t: area + ' 저장됨 · 합계 ' + s2 + ' / 전산 ' + stock, k: d2 === 0 ? 'ok' : 'ng', s: ev.res + (d2 ? ' · ＋더하기 상태로 남김' : ''), at: Date.now() }); vPut(VQ.tab, Dv); }
          VQ.ok++; VQ.i++; put({ vq: VQ });
        }
        var A = addGet(); if (sv) A[code] = sv; else delete A[code]; addSet(A); var XS = exGet(); if (sx) XS[code] = sx; else delete XS[code]; exSet(XS); if (pre) { var P2 = preGet(); delete P2[code]; preSet(P2); } if (bad) { var B2 = badGet(); delete B2[code]; badSet(B2); } put({ saved: 1, mv: auto ? '' : mvTo }); setTimeout(function () { busy = false; back(); }, auto ? 500 : mvTo ? 1200 : 2500);
      } else end('저장되지 않았어요 · 다시 눌러 주세요');
    });
    var auto = null;
    if (VE) {   // v38.00 : 말한 수량 넣기 — 말하지 않은 칸은 그대로(미회수 · 불량 미리 채운 값 포함)
      var RF = kind === 'parts' ? 'ea_RealStock' : 'ea_complete';
      if (VE.r != null) V[RF] = VE.r;
      if (VE.d != null) V.ea_defect = VE.d;
      if (kind === 'parts' && VE.u != null) V.ea_UnCollected = VE.u;
      if (kind !== 'parts' && VE.p != null) V.ea_parts = VE.p;
      if (kind === 'parts') V.ea_Collected = 0;
      touched = true;
      var L0 = VE.l && VE.l.length && VE.l.reduce(function (a, q) { return a + q; }, 0) === V[RF] ? VE.l.slice() : [V[RF]];
      if (sum() !== stock && V[RF] > 0) { sel = RF; X[RF] = { l: L0, c: '' }; fresh = false; }   // 안 맞으면 ＋더하기 상태로 저장 → 다음에 열면 이어서 더함
      auto = { n: VQ.i + 1, of: VQ.list.length };
      msg = '자동 저장 ' + auto.n + ' / ' + auto.of + ' · 멈추려면 아무 곳이나 누르세요';
    }
    // v36.18 : 더하기로 열기 — ＋ 하고 저장한 상품, 또는 본체가 전산보다 부족하면(사용자 12/18, 부품은 아님) 실사(완료)에 바로 더함
    if (!VE) (function () {
      var A = addGet(), f = A[code] && V[A[code]] > 0 ? A[code] : kind !== 'parts' && V.ea_complete > 0 && sum() < stock ? 'ea_complete' : '';
      var XS = exGet()[code], ok = XS && XS.f === f && XS.l.reduce(function (a, q) { return a + q; }, 0) === V[f];
      if (f) { sel = f; X[f] = { l: ok ? XS.l.slice() : [V[f]], c: '' }; fresh = false; ah = true; }
    })();
    draw();
    var autoT = auto ? setTimeout(function () { if (auto) save(); }, 700) : null;
    box.onclick = function (e) {
      if (auto && !busy) { clearTimeout(autoT); auto = null; vStop('자동 저장을 멈췄어요 (화면을 눌러서) · 남은 것은 다시 "닫고 저장"'); msg = '자동 저장을 멈췄어요 · 이 상품은 저장 안 됨'; draw(); return; }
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
