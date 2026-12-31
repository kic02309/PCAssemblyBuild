/* ============================================================
 * 연차·토요근무 화면 (v16)
 *  - 인원 : 우리 파트 달력 + 연차 신청 + 토요근무 바꾸기 요청
 *  - 파트 매니저 : 파트 신청 확인 → [최종 확인] 한 번으로 관리자에게
 *  - 관리자·연차 권한자 : 확정 · 토요 배정 · 바꾸기 반영 · 마감
 * ============================================================ */
(function () {
  'use strict';
  const LC = window.LeaveCore;
  let A = null;
  const L = { tab: null, ym: null, data: null, year: null, ix: null, drag: null, part: '', showPend: true, counts: null };
  const GRADES = ['파트장', 'A', 'B', 'C', 'D', '정리', '안정화', '출력', '매니저', '영상', '계약', '육아휴직', '병가휴가', '근무제외'];
  const OFFS = ['', '직무제외', '계약', '육아휴직', '병가', '근무제외'];
  const leaveCategory = l => l && l.k != null ? l.k : LC.leaveKind(l) === '병가' ? '병가' : LC.leaveKind(l) === '경조' ? '경조사' : l && l.t ? '훈련' : '일반';
  const categoryField = (id, value='일반') => `<div class="fld lv-category"><label for="${id}">카테고리 <span class="muted">(사유 입력 후 선택 · 일반 연차는 기본값 유지)</span></label><select id="${id}" disabled>${[['일반','일반 연차 (기본)'],['훈련','훈련 (예비군·민방위)'],['경조사','경조사 (결혼·부모 사망)'],['병가','병가']].map(([k,t])=>`<option value="${k}" ${value===k?'selected':''}>${t}</option>`).join('')}</select></div>`;
  function bindCategory(bg, reasonId, categoryId) {
    const r=A.$('#'+reasonId,bg), c=A.$('#'+categoryId,bg);
    const update=()=>{c.disabled=!r.value.trim();if(c.disabled)c.value='일반';};
    r.addEventListener('input',update);update();
    const fit=()=>{r.style.height='auto';r.style.height=Math.max(64,r.scrollHeight+4)+'px';};r.classList.add('lvrs8');r.addEventListener('input',fit);fit();   // v36.54 : 사유 = 스크롤 없이 전부 보이게
  }
  const categoryReady = () => { if(D().categoryVersion===1)return true;A.toast('연차 v29.07 SQL 적용 후 화면을 새로고침하세요. 카테고리는 아직 저장되지 않습니다',true);return false; };
  const convertedFor = (sid,sat) => (D().leaves||[]).find(l=>l.st==='대체'&&l.s===sid&&l.as===sat);
  const blockedAlt = () => A.modal('<h3>날짜 이동 불가</h3><p>연차에서 전환된 대체휴무는 여기서 날짜를 이동할 수 없습니다.</p><div class="muted">변경이 필요하면 기존 기록에서 원래 연차로 되돌린 뒤 다시 처리하세요.</div><div class="acts"><button data-close>확인</button></div>',(bg,close)=>{A.$('[data-close]',bg).onclick=close;},'md');
  const PARTS = ['1그룹', '2그룹', '3그룹', '4그룹', '라인', '제조', '안정화', '지원·출력·기타'];
  const partOf = g => PARTS.includes(g) ? g : '지원·출력·기타';
  const md = d => (+d.slice(5, 7)) + '/' + (+d.slice(8, 10));
  const mdw = d => md(d) + '(' + LC.WD[LC.dow(d)] + ')';
  const ymLab = ym => ym.slice(0, 4) + '년 ' + (+ym.slice(5)) + '월';
  const nextYm = (ym, k) => { const d = LC.toD(ym + '-01'); d.setMonth(d.getMonth() + k); return LC.ymOf(LC.ymd(d)); };
  const stOf = l => l.st || '확정';
  const canCx = l => { const m = myStaff(); return !!m && l.s === m.id && !isClosed(LC.ymOf(l.d1)) && !isClosed(LC.ymOf(l.d2)) && (isPend(l) ? (l.st === '신청' || l.pb === '(본인 신청)') : stOf(l) === '확정' && !!l.rb && l.rb === me().name && l.d1 >= A.S.today); };   // v36.48 : 본인이 신청한 앞날 연차는 스스로 취소
  const isPend = l => ['신청', '파트확인'].includes(stOf(l));   // v28.32 : '대체' = 처리 끝난 상태
  const ST = { 신청: ['req', '파트 확인 전'], 파트확인: ['mgr', '관리자 확정 대기'], 확정: ['ok', '확정'], 대체: ['alt', '토요 대체'] };
  // v36.59 : 웹에서 신청한 연차 = 그 달 최종확인 전에는 "조율 중" (바로 확정으로 보이면 오해) · 최종확인 뒤 "확정"
  const adj9 = l => !!l.rb && ['확정', '대체'].includes(stOf(l)) && l.d2 >= A.S.today && !isClosed(LC.ymOf(l.d1));
  const reg9 = l => !!l.rb && ['확정', '대체'].includes(stOf(l)) && l.d1 >= A.S.today && isClosed(LC.ymOf(l.d1));
  const tag9 = l => { const st = stOf(l), t = `<span class="lst ${ST[st][0]}">${ST[st][1]}</span>`; return adj9(l) ? (st === '대체' ? t + ' ' : '') + '<span class="lst adj">조율 중</span>' : reg9(l) && st === '대체' ? t + ' <span class="lst ok">확정</span>' : t; };
  const rg9 = (a, b) => mdw(a) + (b && b !== a ? ' ~ ' + mdw(b) : '');
  const mv9 = l => l.od ? `<div class="mv9">📅 <s>${rg9(l.od, l.oe)}</s> → <b>${rg9(l.d1, l.d2)}</b>로 바뀌었습니다</div>` : '';
  const mine9 = () => { const m = myStaff(); if (!m) return ''; const a = D().leaves.filter(l => l.s === m.id && l.od && l.d2 >= A.S.today); return a.length ? `<div class="bn9"><b>신청한 연차 날짜가 바뀌었습니다</b>${a.map(l => `<span><s>${rg9(l.od, l.oe)}</s> → <b>${rg9(l.d1, l.d2)}</b></span>`).join('')}<small>${a.some(adj9) ? '최종확인 전이라 더 바뀔 수 있습니다' : '확정된 날짜로 관리툴에 등록하세요'}</small></div>` : ''; };

  function init(app) { A = app; }
  // v28.47 : 파트 여러 개 고르기 (관리자) · 매니저 · 사원은 하나씩
  const ptOn = p => p ? (L.part || '').split(',').includes(p) : !L.part;
  const ptPick = p => { if (!p) { L.part = ''; return; } if (!(A.S.me && A.S.me.role === '관리자')) { L.part = L.part === p ? '' : p; return; }
    const a = (L.part || '').split(',').filter(Boolean), i = a.indexOf(p); if (i >= 0) a.splice(i, 1); else a.push(p); L.part = a.join(','); };
  // 다른 사람이 신청·확인한 내용이 보이도록 20초 지난 자료는 다시 받음
  async function load(year, force) {
    if (!force && L.data && L.year === year && Date.now() - (L.at || 0) < 20000) return;
    const tk = A.S.token, r = await A.api('lvGet', { year });
    if (tk !== A.S.token) throw new Error('로그인이 바뀌었습니다');      // 로그아웃 뒤 늦게 온 응답은 버림
    L.data = r; L.year = year; L.at = Date.now(); reindex();
  }
  const D = () => L.data;
  const kv = () => L.data.kv || {};
  const me = () => A.S.me;
  const myStaff = () => D().me;
  const ownedGroups = () => Object.keys(D().owners || {}).filter(g => (D().owners[g] || []).includes(me().name));
  const isClosed = ym => (D().closed || []).includes(ym);
  function visibleLeaves() { return L.showPend || !D().all ? D().leaves : D().leaves.filter(l => !isPend(l)); }
  function reindex() {
    L.ix = LC.index(Object.assign({}, L.data, { leaves: visibleLeaves() }));
    L.calIx = LC.index(window.AttendanceCore.currentView(Object.assign({}, L.data, { leaves: visibleLeaves() })));
    L.counts = calcCounts();
    if (A && A.updateBadge) A.updateBadge();
  }
  const staffById = id => (L.ix.S || {})[id];
  // 사람 순서 (모든 화면 공통) : 그룹 순서 → 팀장 · 매니저 · 파트장 · 사원 → 사번(입사 순) → 이름
  const GORD = ['1그룹', '2그룹', '3그룹', '4그룹', '라인', '제조', '안정화', '지원', '출력', '영상', '팀장'];
  const orgKey = s => { const gi = GORD.indexOf(s.grp || ''), t = s.title || ''; return String(gi < 0 ? 99 : gi).padStart(2, '0') + (t === '팀장' ? 0 : t === '매니저' ? 1 : t === '파트장' ? 2 : 3) + (s.empno ? String(s.empno).padStart(12, '0') : '999999999999') + s.name; };
  const orgCmp = (a, b) => (orgKey(a) < orgKey(b) ? -1 : orgKey(a) > orgKey(b) ? 1 : 0);
  const staffList = () => D().staff.slice().sort(orgCmp);
  const curList = () => staffList().filter(s => s.cur !== false);        // 지금 명단에 있는 사람만 (이름 고르기 · 인원 목록)
  const capOf = d => { const c = (kv().caps || {})[LC.dow(d)]; return c ? +c : 0; };
  const isMgr = name => (D().staff||[]).some(s=>s.name===name&&s.title==='매니저') || L.ix.managers.has(name);
  const satColor = sat => { let i = LC.tableSaturdays(LC.ymOf(sat)).indexOf(sat); if (i < 0) i = LC.tableSaturdays(nextYm(LC.ymOf(sat), -1)).indexOf(sat); return 'wk' + (i < 0 ? 0 : i % 5); };

  // ------------------------------------------------------------ 숫자 (메뉴 빨간 숫자 · 대시보드)
  function calcCounts() {
    const d = L.data; if (!d) return null;
    const S = {}; (d.staff || []).forEach(s => (S[s.id] = s));
    const own = new Set(ownedGroups());
    const confirmWait = d.canEdit ? d.leaves.filter(l => stOf(l) === '파트확인').length : 0;
    const partWait = d.leaves.filter(l => stOf(l) === '신청' && S[l.s] && own.has(S[l.s].grp)).length;
    const swaps = d.canEdit ? (d.swaps || []).filter(w => w.st === '요청').length : 0;
    const H = LC.holidayMap(d.kv);
    const offList = (date, groups) => {
      const names = [];
      d.leaves.forEach(l => { if (!isPend(l) && l.d1 <= date && l.d2 >= date && S[l.s] && (!groups || !groups.length || groups.includes(S[l.s].grp))) names.push(S[l.s].name); });
      (d.duty || []).forEach(u => { if (u.a === date && S[u.s] && (!groups || !groups.length || groups.includes(S[u.s].grp))) names.push(S[u.s].name); });
      return names;
    };
    const t0 = A.S.today, t1 = LC.addDays(t0, 20), ym0 = t0.slice(0, 7), ym1 = t1.slice(0, 7);
    const emptySats = !d.canEdit || !L.ix ? [] : [...new Set(LC.monthSaturdays(ym0).concat(LC.monthSaturdays(ym1)))].filter(x => x >= t0 && x <= t1 && x.slice(0, 4) === String(L.year) && !H[x] && !(L.ix.duty[x] || []).length);
    return { canEdit: d.canEdit, confirmWait, partWait, swaps, emptySats, mine: confirmWait + swaps + partWait, H, off: date => new Set(offList(date)), offCount: (date, groups) => new Set(offList(date, groups)).size };
  }
  async function prefetch() {
    const y = +String(A.S.today).slice(0, 4);
    if (!L.data || L.year !== y) await load(y);
    return L.counts;
  }

  // ------------------------------------------------------------ 화면 틀
  async function render(main, tab) {
    L.main = main;
    if (tab) L.tab = ['swap', 'conf', 'part'].includes(tab) ? 'cal' : tab; if (A.S.me && A.S.me.ro) { A.S.lvSec = tab || A.S.lvSec || 'cal'; }   // v28.26 : 확정 대기 탭 없앰 → 파트 신청 확인 · 달력
    L.ym = L.ym || A.S.today.slice(0, 7);
    const y = +L.ym.slice(0, 4);
    if (!L.data || L.year !== y) {
      main.innerHTML = (A.isManager() ? `<div class="ph"><h1>${{ ot: '야근조사', satpay: '수당근무 조사' }[L.tab] || (A.S.me && A.S.me.ro ? '연차 현황' : '연차 · 토요')}</h1></div>` : '') + '<div class="muted" style="padding:30px">불러오는 중…</div>';
      try { await load(y); } catch (e) { if (A.S.view === 'leave' && L.main === main) main.innerHTML = '<div class="warn" style="margin:20px">' + A.esc(e.message) + '</div>'; return; }
      if (A.S.view !== 'leave' || L.main !== main || !document.body.contains(main)) return;   // 기다리는 동안 다른 화면으로 옮김
      return draw();
    }
    draw();
    if (Date.now() - (L.at || 0) >= 60000) {   /* v37.03 : 5분 → 1분 (서버 유료 전환) */                         // 먼저 보여주고 뒤에서 새로 받아 다시 그림 · v35.98 : 3초 → 1분 (연차 자료 1년치 525KB · 전송량 절약, 저장하면 바로 새로 받음)
      try { await load(y, true); } catch (e) { return; }
      if (A.S.view === 'leave' && L.main === main && document.body.contains(main) && !document.querySelector('.modal-bg')) draw();
    }
  }
  // v37.98 : 제목 줄 = 큰 제목(화면 이름) + 날짜만. 사원 화면은 큰 제목이 없어 날짜 뒤에 짧은 이름을 붙임
  const lvHd = (t, d, s) => { const h = A.$('.lvph h1'), y = A.$('.lvym'); if (h) h.textContent = t; if (y) y.textContent = h ? d : d + ' ' + s; };
  function tabsFor() {
    const d = D();
    if (!d.all) return [['ot', '야근조사'], ['satpay', '수당근무 조사'], ['cal', '휴가 · 근무'], ['sum', '내 합계']];   // v34.72 : 사원 = 수당근무 조사 보기 전용
    const t = [];
    // v36.48 : 파트 신청 확인 없앰 — 신청하면 바로 달력 · 담당자가 달력에서 조율 → 최종확인
    t.push(['cal', '휴가 · 근무', d.canEdit ? L.counts.swaps : 0]);                           // v28.26 : 토요 바꾸기 요청 · 월 마감 = 달력 위 if (myStaff() && !d.canEdit && !(A.S.me && A.S.me.ro)) t.push(['mine', '내 연차']);   // v28.10 : 보기 전용(팀장)은 신청 안 함          // v28 : 매니저 · 보기 전용 관리자 본인 연차
    t.push(['rec', '사유'], ['sat', '토요근무'], ['sum', '휴가 통계']); t.unshift(['ot', '야근조사'], ['satpay', '수당근무 조사']);   // v34.58 : 맨 앞 · 별도 음영   // v34.56 : 토요 수당근무 조사                     // v28.32 : 사유 기록부 = 달력 밑으로
    const act8 = d.full || ownedGroups().length;                                              // v36.55 : 실근무현황 업데이트 + 인원 · 설정 = 한 메뉴 (설정 권한이 없으면 업데이트만)
    if (d.canEdit) t.push(['set', act8 ? '업데이트 · 설정' : '인원 · 설정']); else if (act8) t.push(['actual', '실근무현황 업데이트']);
    if (A.S.me && A.S.me.ro) { const sec = A.S.lvSec === 'ot' ? 'ot' : A.S.lvSec === 'satpay' ? 'sat' : 'leave', f = t.filter(x => sec === 'ot' ? x[0] === 'ot' : sec === 'sat' ? x[0] === 'satpay' : !['ot', 'satpay'].includes(x[0]));   /* v35.94 : 토요근무 탭 = 연차 쪽 */ if (f.length) { t.length = 0; t.push(...f); } }   // v35.92 : 팀장 = 고른 메뉴 내용만
    return t;
  }
  function draw() {
    const d = D(), own = !d.all, main = L.main, tabs = tabsFor();
    if (L.tab === 'actual' && tabs.some(t => t[0] === 'set')) L.tab = 'set';
    if (!L.tab || !tabs.some(t => t[0] === L.tab)) L.tab = tabs[0][0];
    const closed = isClosed(L.ym), side = A.isManager();
    const one = own ? L.tab === 'cal' : side && ['cal', 'rec', 'sum'].includes(L.tab), mm = +L.ym.slice(5);   // v36.48 : 달력 · 사유 = 위 한 줄
    main.innerHTML = `
      ${one ? `<div class="ph lvph lv8h"><button id="lvp" class="ar" aria-label="이전 달">◀</button><b class="lvym">${ymLab(L.ym)}</b><button id="lvn" class="ar" aria-label="다음 달">▶</button><button id="lvt" hidden>이번 달</button>${L.tab === 'cal' ? `<span class="so8 vw8"><button data-vw="w" class="${L.vw === 'w' ? 'on' : ''}">주간</button><button data-vw="m" class="${L.vw === 'w' ? '' : 'on'}">월간</button></span>` : ''}
        <span id="lv8g" class="lv8g"></span><span style="flex:1"></span><span id="lv8s" class="lv8s"></span>
        ${own ? `${!closed && L.ym > A.S.today.slice(0, 7) ? `<span class="lst adj" title="최종확인 후 확정됩니다">${mm}월 조율 중</span>` : ''}<button data-l8="now">이번 달</button>` : `<details class="lv8m"><summary>더보기 ▾${d.canEdit && L.counts.swaps ? ` <b class="bad">${L.counts.swaps}</b>` : ''}</summary><div class="lv8p"><button data-l8="now">이번 달로</button><button id="lvxl">⬇ 엑셀 (${String(L.year).slice(2)}년 전체)</button>${d.canEdit ? '<button id="lvimp" title="연차 엑셀(xlsm)로 전체를 바꿉니다">원본 엑셀 가져오기</button><div id="cfside"></div>' : ''}</div></details>`}
        ${d.canEdit ? '<button id="lvadd">+ 연차 등록</button>' : ''}${myStaff() && !d.canEdit && !(A.S.me && A.S.me.ro) ? '<button id="lvreq" class="primary">+ 연차 신청</button>' : ''}
        ${d.canEdit ? `<button id="lvfin" class="fin${closed ? ' on' : ''}">${closed ? `🔒 ${mm}월 최종확인됨` : `✔ ${mm}월 최종확인`}</button>` : closed ? `<span class="chip closed">🔒 ${mm}월 최종확인됨</span>` : ''}
      </div>` : `
      ${side ? `<div class="ph lvph${['set', 'actual'].includes(L.tab) ? ' set8h' : ''}"><h1>${(tabs.find(t => t[0] === L.tab) || [])[1] || '연차 · 토요'}</h1>` : '<div class="toolbar lvbar">'}
        <button id="lvp" aria-label="이전 달">◀</button><b class="lvym">${ymLab(L.ym)}</b><button id="lvn" aria-label="다음 달">▶</button><button id="lvt">이번 달</button>
        ${closed ? '<span class="chip closed">🔒 최종확인됨</span>' : ''}
        <span style="flex:1"></span>
        ${L.tab === 'satpay' || L.tab === 'sat' || L.tab === 'ot' ? '<span id="spright" class="sprt"></span>' : `${d.canEdit ? '<button id="lvimp" title="연차 엑셀(xlsm)로 전체를 바꿉니다">원본 엑셀 가져오기</button>' : ''}
        ${!own ? `<button id="lvxl">⬇ 엑셀 (${String(L.year).slice(2)}년 전체)</button>` : ''}
        ${d.canEdit ? '<button class="primary" id="lvadd">+ 연차 등록</button>' : ''}`}
        ${myStaff() && (own || !d.canEdit) && !(A.S.me && A.S.me.ro) ? '<button class="primary big" id="lvreq">+ 연차 신청</button>' : ''}
      </div>`}
      ${A.S.me && A.S.me.ro && tabs.length === 1 ? '' : `<nav class="lvtabs">${tabs.map(([k, t, n]) => `<button data-lt="${k}" class="${L.tab === k ? 'on' : ''}${k === 'satpay' ? ' lvsp' : k === 'ot' ? ' lvsp lvot' : ['cal', 'rec'].includes(k) ? ' lvgv' : ''}">${t}${n ? ' <b>' + n + '</b>' : ''}</button>`).join('')}</nav>`}
      <div id="lvbody" class="${side || one ? 'pgb' : ''}"></div>`;
    { const cz = document.querySelector('.czn'), nv = main.querySelector('.lvtabs'); if (cz && nv) { nv.classList.add('top'); cz.replaceChildren(nv); nv.querySelectorAll('button').forEach(x => { const t = x.firstChild; if (t && t.nodeType === 3) { const z = document.createElement('span'); z.className = 'nvt'; z.dataset.t = z.textContent = t.textContent.trim(); t.replaceWith(z); } }); } }   // v28.19 : 탭 = 위 막대 세부 메뉴
    if (A.S.me && A.S.me.ro && tabs.length === 1 && window.innerWidth > 700) { const h = document.querySelector('header.roh'), ph = A.$('.lvph'); if (h && ph) ph.style.top = h.offsetHeight + (parseFloat(getComputedStyle(h).top) || 0) + 'px'; }   // v37.98 : 위 메뉴가 두 줄이면 내렸을 때 제목 · 날짜 단추가 메뉴 뒤에 숨던 것
    const go = k => { if (one && L.tab === 'cal' && L.vw === 'w') { L.wk = LC.addDays(wk8m(), 7 * k); L.ym = LC.ymOf(LC.addDays(L.wk, 3)); if (+L.ym.slice(0, 4) !== L.year) render(main); else draw(); return; }
      L.wk = null; const ny = +nextYm(L.ym, k).slice(0, 4); L.ym = nextYm(L.ym, k); if (ny !== L.year) render(main); else draw(); };
    A.$('#lvp').onclick = () => go(-1); A.$('#lvn').onclick = () => go(1);
    A.$$('[data-vw]').forEach(b => (b.onclick = () => { L.vw = b.dataset.vw; L.wk = null; draw(); }));
    A.$('#lvt').onclick = () => { L.wk = null; L.ym = A.S.today.slice(0, 7); render(main); };
    A.$$('[data-lt]').forEach(b => (b.onclick = () => { const was = L.tab; L.tab = b.dataset.lt; L.pAuto = false; (['satpay', 'ot'].includes(was) || ['satpay', 'ot'].includes(L.tab)) ? render(main) : draw(); }));   // v34.68 : 수당근무 조사 ↔ 다른 탭 = 위 날짜 줄 바꿈
    if (A.$('[data-l8=now]')) A.$('[data-l8=now]').onclick = () => A.$('#lvt').onclick();
    if (A.$('#lvfin')) A.$('#lvfin').onclick = () => finalCheck(!closed);
    if (A.$('#lvimp')) A.$('#lvimp').onclick = importXlsx;
    if (A.$('#lvxl')) A.$('#lvxl').onclick = exportXlsx;
    if (A.$('#lvadd')) A.$('#lvadd').onclick = () => leaveModal({ d1: A.S.today, d2: A.S.today });
    if (A.$('#lvreq')) A.$('#lvreq').onclick = () => requestModal({ d1: A.S.today, d2: A.S.today });
    ({ conf: drawConf, part: drawPart, cal: drawCal, mine: drawMine, rec: drawRec8, sat: () => { if (L.satStat) { L.spKind = 'duty'; spStats(); } else { L.spKind = null; drawSat(); spModeBtn(false); } }, satpay: () => { L.spKind = 'pay'; drawSatPay(); }, ot: () => drawOt(), sum: drawSum, actual: drawActual, set: () => { if (d.full || ownedGroups().length) { body().innerHTML = '<div id="act8"></div><div id="set8"></div>'; window.ActualAttendance.render(A.$('#act8'), { A, data: d, groups: ownedGroups(), reload: year => load(year, true) }); } drawSet(); } })[L.tab]();
  }

  // ------------------------------------------------------------ v34.56 : 토요 수당근무 조사 (조직도 형태 · 매니저 = 본인 그룹 · 팀장·관리자 = 전체 · 최종 확정 = 관리자)
  const SPG = ['1그룹', '2그룹', '3그룹', '4그룹', '라인', '제조', '안정화', '지원', '출력', '영상'];
  const SPC = { '1그룹': '#2563eb', '2그룹': '#e2701e', '3그룹': '#7c3aed', '4그룹': '#db2777', '라인': '#0891b2', '제조': '#a16207', '안정화': '#324a91', '지원': '#64748b', '출력': '#c2410c', '영상': '#a21caf' };
  const SPH = { 12: '#0369a1', 13: '#0e7490', 14: '#475569', 15: '#a14f06', 16: '#c2410c', 17: '#be123c', 18: '#6d28d9' };   // v34.83 : 마감 시간별 색 · v37.58 : 음영은 그룹 색 하나, 시간은 글씨 색으로만 (양매니저님 12/31)
  const sphS = h => SPH[h] ? `color:${SPH[h]} !important` : '';
  const spOffLab = k => !k ? k : ['일반', '휴가', '연차휴가'].includes(k) ? '연차' : k;   // v35.36 : 구분 '일반' = 연차 (일일 현황과 같은 이름)
  function spSat(off) { let d = L.spD; if (!d) { d = A.S.today; while (LC.dow(d) !== 6) d = LC.addDays(d, 1); } return off ? LC.addDays(d, off * 7) : d; }
  async function drawSatPay() {
    if (L.spStat) return spStats();
    const el = body(); L.spD = spSat(0); el.innerHTML = '<div class="muted" style="padding:20px">불러오는 중…</div>';
    let r; try { r = await A.api('satPlan', { op: 'get', d: L.spD }); } catch (e) { el.innerHTML = `<div class="note">${A.esc(e.message)}</div>`; return; }
    L.spR = r; L.spE = {}; spDraw();
  }
  // v34.72 : 수당근무 통계 (관리자·팀장) — 월 단위 · 숫자 표 · 토요 9~18시 (점심 1시간 제외)
  const spHrs = h => h === '미기록' || !h ? 0 : Math.max(0, +h - 9 - (+h >= 18 ? 1 : 0.5));   // v34.73 : 점심 = 18시까지 1시간 · 그 전 30분
  // v34.87 : 통계 = 조사 화면 배치(조직도 블록) + 이름 옆 횟수·시간 · 주간/월간/연간
  async function spStats() {
    const el = body(), T = A.S.today; L.spPer = L.spPer || 'm';
    if (L.spPer === 'w') L.spWd = L.spWd || spSat(0); else if (L.spPer === 'y') L.spY = L.spY || (L.spD || T).slice(0, 4); else L.spYm = L.spYm || (L.spD || T).slice(0, 7);
    const per = L.spPer, mEnd = ym => { const [y, m] = ym.split('-').map(Number), x = new Date(y, m, 0); return ym + '-' + String(x.getDate()).padStart(2, '0'); };
    const from = per === 'w' ? L.spWd : per === 'y' ? L.spY + '-01-01' : L.spYm + '-01', to = per === 'w' ? L.spWd : per === 'y' ? L.spY + '-12-31' : mEnd(L.spYm);
    el.innerHTML = '<div class="muted" style="padding:20px">불러오는 중…</div>';
    let r; try { r = await A.api('satPlan', { op: 'stats', ym: from.slice(0, 7), from, to }); } catch (e) { el.innerHTML = `<div class="note">${A.esc(e.message)}</div>`; return; }
    const P = {}, add = (n, g, h, d) => { const o = P[n] = P[n] || { c: 0, hr: 0, old: 0, ds: [] }; o.c++; if (h) o.hr += spHrs(h); else o.old++; o.ds.push(+d.slice(5, 7) + '/' + +d.slice(8) + (h ? ' ' + h + '시' : ' 미기록')); };
    const DS = [];
    const DU = L.spKind === 'duty';   // v34.88 : 토요근무 통계 = 대체휴무 있는 배정 횟수만
    r.days.forEach(dd => { let c = 0, h = 0; if (DU) { dd.duty.forEach(([n, g]) => { const o = P[n] = P[n] || { c: 0, hr: 0, old: 0, ds: [] }; o.c++; o.ds.push(+dd.d.slice(5, 7) + '/' + +dd.d.slice(8)); c++; }); if (c) DS.push({ d: dd.d, c, h: 0, conf: false }); return; }
      dd.pay.forEach(([n, g, hh]) => { add(n, g, hh, dd.d); c++; h += spHrs(hh); }); (dd.dold || []).concat(dd.old).forEach(([n, g]) => { add(n, g, null, dd.d); c++; }); if (c || dd.conf) DS.push({ d: dd.d, c, h, conf: dd.conf }); });
    const tc = Object.values(P).reduce((a, o) => a + o.c, 0), th = Object.values(P).reduce((a, o) => a + o.hr, 0), np = Object.keys(P).length;
    const G = {}; (r.staff || []).forEach(([n, g, t]) => (G[g] = G[g] || []).push({ n, t }));
    // v34.89 : 명단에 없는 사람(퇴사 등) '기타' 블록은 숨김
    const groups = SPG.filter(g => G[g]).concat(Object.keys(G).filter(g => !SPG.includes(g)));
    const blk = g => { const rows = G[g], mg = (rows.find(x => x.t === '매니저') || {}).n || ''; let c = 0, h = 0, p = 0;
      const tr = rows.map((x, i) => { const o = P[x.n]; if (o) { c += o.c; h += o.hr; p++; }
        return `<tr class="${o ? '' : 'z'}${o && o.c > 1 ? ' x2' : ''}" title="${o ? A.esc(o.ds.join(', ')) : ''}"><td class="no">${i + 1}</td><td class="${x.t === '매니저' ? 'mg' : x.t === '파트장' ? 'pl' : ''}">${A.esc(x.n)}</td><td class="c">${o ? o.c : '–'}</td><td class="h">${o ? (o.hr ? o.hr + 'h' : '') + (o.old ? `<i title="시간 미기록 ${o.old}회">*</i>` : '') : ''}</td></tr>`; }).join('');
      return `<div class="spblk st" style="--gc:${SPC[g] || '#475569'}"><div class="sphh"><div class="spmg">${mg ? A.esc(mg) + ' 매니저' : '&nbsp;'}</div><div class="spnm"><span>${A.esc(g)}</span> <small>${p}명 · <b>${c}</b>회${DU ? '' : ' · ' + h + 'h'}</small></div></div><table class="spt spst3${DU ? ' du' : ''}">${tr}</table></div>`; };
    const BH = {}; groups.forEach(g => (BH[g] = blk(g)));
    const bl = groups.filter(g => !(g === '출력' && BH['지원'])).map(g => g === '지원' && BH['출력'] ? `<div class="spcol">${BH['지원']}${BH['출력']}</div>` : BH[g]).join('');
    const MS = {}; if (per === 'y') DS.forEach(x => { const m = +x.d.slice(5, 7), o = MS[m] = MS[m] || { c: 0, h: 0 }; o.c += x.c; o.h += x.h; });
    const mx = Math.max(0, ...(per === 'y' ? Object.values(MS).map(o => o.c) : DS.map(x => x.c)));
    const chips = (per === 'y' ? Object.keys(MS).map(m => `<span class="${MS[m].c === mx ? 'mx' : ''}">${m}월 <b>${MS[m].c}</b>회${DU ? '' : ` · ${MS[m].h}h`}</span>`) : DS.map(x => `<span class="${x.c === mx && DS.length > 1 ? 'mx' : ''}">${+x.d.slice(5, 7)}/${+x.d.slice(8)}${x.conf ? ' <i>✓</i>' : ''} <b>${x.c}</b>명${DU ? '' : ` · ${x.h}h`}</span>`)).join('') || '<span class="muted">기록 없음</span>';
    el.innerHTML = `<div class="spsb${DU ? ' du' : ''}"><div class="tot"><div><b>${tc}</b><small>회</small></div>${DU ? '' : `<div><b>${th}</b><small>시간</small></div>`}<div><b>${np}</b><small>명</small></div></div><div class="chs">${chips}</div></div><div class="spwrap"><div class="sprow">${bl}</div></div><div class="spsbn">${DU ? '숫자 = 토요근무 횟수 (대체휴무 있는 배정)' : '숫자 = 수당근무 횟수 · 옆 = 근무 시간 (토요 9시 시작, 18시까지 점심 1시간·그 전 30분 제외)'} · 2회 이상 옅은 주황 · 이름에 마우스 = 날짜${Object.values(P).some(o => o.old) ? ' · * = 12/5 이전 방식 기록(시간 미기록)' : ''}</div>`;
    { const sb = A.$('.spsb', el), nt = A.$('.spsbn', el); if (sb && nt) sb.appendChild(nt); }
    { const ph = document.querySelector('.lvph'), t = ph ? ph.offsetHeight + (parseFloat(getComputedStyle(ph).top) || 0) : 0; A.$$('.sphh', el).forEach(x => (x.style.top = t + 'px')); }
    const KN = DU ? '토요근무 통계' : '수당근무 통계'; lvHd(KN, per === 'w' ? `${+L.spWd.slice(5, 7)}월 ${+L.spWd.slice(8)}일(토)` : per === 'y' ? `${L.spY}년` : `${L.spYm.slice(0, 4)}년 ${+L.spYm.slice(5)}월`, KN);
    const mv = k => { if (per === 'w') L.spWd = LC.addDays(L.spWd, 7 * k); else if (per === 'y') L.spY = String(+L.spY + k); else { const [y, m] = L.spYm.split('-').map(Number), x = new Date(y, m - 1 + k, 1); L.spYm = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); } spStats(); };
    A.$('#lvp').onclick = () => mv(-1); A.$('#lvn').onclick = () => mv(1);
    const lt = A.$('#lvt'); if (lt) { lt.textContent = per === 'w' ? '이번 주' : per === 'y' ? '올해' : '이번 달'; lt.onclick = () => { L.spWd = null; L.spYm = null; L.spY = null; L.spD = null; spStats(); }; }
    let pp = A.$('#spper'); if (!pp && lt) { pp = document.createElement('span'); pp.id = 'spper'; pp.className = 'sptg'; lt.after(pp); }
    if (pp) { pp.innerHTML = [['w', '주간'], ['m', '월간'], ['y', '연간']].map(([k, t]) => `<button type="button" data-spper="${k}" class="${per === k ? 'on' : ''}">${t}</button>`).join(''); A.$$('[data-spper]', pp).forEach(b => (b.onclick = () => { L.spPer = b.dataset.spper; spStats(); })); }
    ['spdays', 'spxl'].forEach(i => { const x = A.$('#' + i); if (x) x.remove(); });   // v34.89 : 합계·날짜 = 본문 요약 줄 · 엑셀 버튼 없앰
    spModeBtn(true);
  }
  function spModeBtn(stat) {
    let b = A.$('#spmode'); const cp = A.$('#spchip') || A.$('#lvt');
    if (!b && cp) { b = document.createElement('button'); b.id = 'spmode'; const rt = A.$('#spright'); if (rt) rt.appendChild(b); else cp.after(b); }   // v34.87 : 오른쪽 끝
    if (!b) return; b.textContent = stat ? (L.spKind === 'duty' ? '◀ 배정 화면' : '◀ 조사 화면') : '📊 통계';
    b.onclick = () => { if (L.tab === 'sat') { L.satStat = !stat; draw(); return; } L.spStat = !stat; if (L.spStat) spStats(); else drawSatPay(); };   // v34.88 : 토요근무 탭도 통계
    const cpx = A.$('#spchip'); if (cpx) cpx.style.display = stat ? 'none' : ''; const ix = A.$('#spinfo'); if (ix) ix.style.display = stat ? 'none' : '';
  }
  // v37.14 : 특이사항 = 한 줄 (자동 문구는 짧게 · 긴 글은 … 뒤 누르면 펼침)
  const spNt = t => String(t || '').replace(/^\d+\/\d+ 토요근무 → 수당 전환 \(대체 (\d+\/\d+) 삭제\)$/, '토요→수당 · 대체 $1 취소');
  const spNotes = (r, val) => { const N = r.staff.filter(z => val(z[0])[1]);
    return N.length ? `<div class="spnl"><b>특이사항 ${N.length}건</b><table class="spt spnt-t"><tr><th>그룹</th><th>이름</th><th>내용</th></tr>${N.map(z => `<tr><td style="border-left:4px solid ${SPC[z[1]] || '#94a3b8'}">${A.esc(z[1])}</td><td><b>${A.esc(z[0])}</b></td><td class="l"><div class="sp1" title="${A.esc(val(z[0])[1])}">${A.esc(spNt(val(z[0])[1]))}</div></td></tr>`).join('')}</table></div>` : ''; };
  const spNoteBind = el => { A.$$('.sp1', el).forEach(x => (x.onclick = () => x.classList.toggle('open'))); };
  function spDraw() {
    const el = body(), r = L.spR, E = L.spE, me = r.me, D0 = r.d;
    const dpay = new Set(r.dpay || []), hasH = n => !!((E[n] || r.plan[n] || [])[0]);   // v34.74 : 대체휴무 없는 토요 배정 = 수당 · 시간 입력 = 수당 우선
    const duty = new Set((r.duty || []).filter(n => !dpay.has(n) && !hasH(n)));
    r.old = Array.from(new Set((r.old || []).concat([...dpay].filter(n => !hasH(n)))));
    const G = {}; r.staff.forEach(([n, g, t, st]) => (G[g] = G[g] || []).push({ n, t, st }));
    const groups = SPG.filter(g => G[g]).concat(Object.keys(G).filter(g => !SPG.includes(g)));
    const canG = g => !r.conf && (me.adm || me.all || (me.mg || []).includes(g));   // v37.13 : 매니저 = 전체 그룹 수정 (확정은 관리자)
    const val = n => E[n] || r.plan[n] || [null, ''];
    const offOf = (n, st) => duty.has(n) ? null : spOffLab(r.off[n]) || (/육아|병가/.test(st) ? st : null);
    let tot = { duty: 0, pay: 0, h: {} }; const GS = {};
    const blk = g => {
      const rows = G[g], mg = (rows.find(x => x.t === '매니저') || {}).n || '', ed = canG(g); let k = 0, dk = 0, ok = 0;
      const tr = rows.map((x, i) => { const [hh, nt] = val(x.n), off = offOf(x.n, x.st); let v;
        if (duty.has(x.n)) { const al = (r.alt || {})[x.n];   // v35.60 : 토요근무 → 수당 전환 (대체일이 오늘 이후일 때만)
          v = ed && al ? `<td class="v t"><select data-spc="${A.esc(x.n)}"><option value="">토요근무</option>${al > (r.today || '') ? `<option value="conv">💰 수당 전환 (18시까지) · 대체 ${+al.slice(5, 7)}/${+al.slice(8)} 삭제</option>` : `<option value="" disabled>수당 전환 불가 (대체휴무 사용 ${+al.slice(5, 7)}/${+al.slice(8)})</option>`}</select></td>` : '<td class="v t">토요근무</td>'; /* v35.77 : 대체휴무 사용자 안내 */ tot.duty++; dk++; }
        else if (off) { v = `<td class="v off">${A.esc(off)}</td>`; ok++; }
        else if ((r.conv || []).includes(x.n) || (dpay.has(x.n) && !hh)) { v = ed && (r.conv || []).includes(x.n) ? `<td class="v p" style="color:#c2410c !important" title="토요근무 → 수당 (18시)"><select data-spu="${A.esc(x.n)}" style="color:#c2410c"><option value="">토요→수당</option><option value="unconv">↩ 토요근무로 되돌리기 (대체휴무 복구)</option></select></td>` : '<td class="v p" style="color:#c2410c !important" title="토요근무 → 수당 (18시)">토요→수당</td>';   /* v35.86 : 수당 전환 되돌리기 */ k++; tot.pay++; tot.h['토수'] = (tot.h['토수'] || 0) + 1; }   // v35.68 : 시간 표시 없음 · 18시 고정
        else if (!hh && (r.old || []).includes(x.n)) { v = '<td class="v p" title="이전 방식 기록 (근무 시간 없음)">수당 (시간 미기록)</td>'; k++; tot.pay++; tot.h['미기록'] = (tot.h['미기록'] || 0) + 1; }   // v34.72 : 지난 기록
        else { if (hh) { k++; tot.pay++; tot.h[hh] = (tot.h[hh] || 0) + 1; }
          v = ed ? `<td class="v ${hh ? 'p' : ''}" style="${sphS(hh)}"><select data-sph="${A.esc(x.n)}"><option value="">–</option>${[12, 13, 14, 15, 16, 17, 18].map(h => `<option value="${h}" ${+hh === h ? 'selected' : ''}>${h}시까지</option>`).join('')}</select></td>` : `<td class="v ${hh ? 'p' : 'x'}" style="${sphS(hh)}">${hh ? hh + '시까지' : '–'}</td>`; }
        return `<tr><td class="no">${i + 1}</td><td class="${x.t === '매니저' ? 'mg' : x.t === '파트장' ? 'pl' : ''}">${A.esc(x.n)}${nt ? `<i class="spdot" title="${A.esc(nt)}">●</i>` : ''}${ed ? `<button class="spnb" data-spn="${A.esc(x.n)}" title="특이사항">✎</button>` : ''}</td>${v}</tr>`; }).join('');
      GS[g] = [rows.length, dk, k, ok];
      return `<div class="spblk" style="--gc:${SPC[g] || '#475569'}"><div class="sphh"><div class="spmg">${mg ? A.esc(mg) + ' 매니저' : '&nbsp;'}</div><div class="spnm">${A.esc(g)} <small>(총 ${rows.length}명)</small></div></div><table class="spt">${tr}</table><div class="spft"><span style="color:#1d4ed8">토요 <b>${dk}</b>명</span> · <span style="color:#c2410c">수당 <b>${k}</b>명</span></div></div>`;
    };
    const BH = {}; groups.forEach(g => (BH[g] = blk(g)));   // v34.76 : 지원 + 출력 = 한 칸 위아래
    const bl = groups.filter(g => !(g === '출력' && BH['지원'])).map(g => g === '지원' && BH['출력'] ? `<div class="spcol">${BH['지원']}${BH['출력']}</div>` : BH[g]).join('');
    const hs = Object.keys(tot.h).sort((a, b) => a - b).map(h => `<tr><td class="l">　${h === '토수' ? '토요→수당' : h === '미기록' ? '시간 미기록' : h + '시까지'}</td><td>${tot.h[h]}</td></tr>`).join('');
    el.innerHTML = `      <div class="spwrap"><div class="sprow">${bl}</div>
      <div class="spsum"><div class="spk"><div><small>토요근무</small><b style="color:#1d4ed8">${tot.duty}</b></div><div><small>수당근무</small><b style="color:#c2410c">${tot.pay}</b></div><div><small>총 근무</small><b>${tot.duty + tot.pay}</b></div></div>
        ${Object.keys(tot.h).length ? `<div class="sphc">${Object.keys(tot.h).sort((a, b) => isNaN(a) - isNaN(b) || a - b).map(h => `<span style="${h === '토수' ? 'color:#c2410c !important' : sphS(h)}">${h === '미기록' ? '시간 미기록' : h === '토수' ? '토요→수당' : h + '시까지'} <b>${tot.h[h]}</b>명</span>`).join('')}</div>` : ''}
        <table class="spt spst2"><tr><th>그룹</th><th>총원</th><th>토요</th><th>수당</th><th>휴무</th></tr>${groups.map(g => { const v = GS[g] || [0, 0, 0, 0]; return `<tr><td class="l" style="border-left:4px solid ${SPC[g] || '#94a3b8'}">${A.esc(g)}</td><td>${v[0]}</td><td style="color:#1d4ed8">${v[1] || '–'}</td><td style="color:#c2410c">${v[2] || '–'}</td><td style="color:#c62828">${v[3] || '–'}</td></tr>`; }).join('')}<tr><td class="l tt">합계</td>${[0, 1, 2, 3].map(i => `<td class="tt">${groups.reduce((s0, g) => s0 + ((GS[g] || [])[i] || 0), 0)}</td>`).join('')}</tr></table>
        ${me.fadm ? `<button class="primary" id="spcf" style="margin-top:8px;width:100%">${r.conf ? '확정 취소' : '✔ 최종 확정'}</button>` : ''}</div></div>
      ${spNotes(r, val)}
      <div class="splg"><span class="p">○시까지 = 수당근무</span><span class="t">토요근무 = 배정 그대로 (대체 포함)</span><span class="off">휴가·병가·육아 (자동)</span><span>✎ = 특이사항 적기 · <i style="color:#ea580c;font-style:normal">●</i> = 특이사항 있음 (아래 목록)</span><span>고르면 바로 자동 저장 · 관리자 최종 확정 뒤에는 수정 잠김</span></div>`;
    { const ph = document.querySelector('.lvph'), t = ph ? ph.offsetHeight + (parseFloat(getComputedStyle(ph).top) || 0) : 0; A.$$('.sphh', el).forEach(h => (h.style.top = t + 'px')); const sm = A.$('.spsum', el); if (sm) sm.style.top = t + 'px'; }   // v34.70 : 처음부터 고정 위치 = 출렁임 없음   // v34.64 : 머리글 = 페이지 제목 줄 바로 아래 고정
    { lvHd('수당근무 조사', `${+D0.slice(5, 7)}월 ${+D0.slice(8)}일(토)`, '수당근무');   // v34.68 : 날짜 = 위 제목 줄 하나로
      A.$('#lvp').onclick = () => { L.spD = spSat(-1); drawSatPay(); }; A.$('#lvn').onclick = () => { L.spD = spSat(1); drawSatPay(); };
      const lt = A.$('#lvt'); if (lt) { lt.textContent = '이번 주'; lt.onclick = () => { L.spD = null; drawSatPay(); }; }
      ['spper', 'spdays', 'spxl'].forEach(i => { const x = A.$('#' + i); if (x) x.remove(); });
      let cp = A.$('#spchip'); if (!cp && lt) { cp = document.createElement('span'); cp.id = 'spchip'; const rt = A.$('#spright'); if (rt) rt.prepend(cp); else lt.after(cp); }
      if (cp) { cp.className = 'chip'; cp.style.cssText = r.conf ? 'background:#d3ddee;color:#1f3f74' : ''; cp.textContent = r.conf ? `✔ 최종 확정 (${r.confBy || ''})` : me.adm || (me.mg || []).length ? '조사중 · 확정 전까지 수정 가능' : '보기 전용'; }
      if (me.adm) spModeBtn(false); }
    { const nl = A.$('.spnl', el), sm = A.$('.spsum', el), lg = A.$('.splg', el);   // v34.78 : 특이사항 = 오른쪽 패널 아래 · 안내 = 제목 줄 ⓘ
      if (nl && sm) sm.appendChild(nl);
      if (lg) { const tip = [...lg.children].map(x => x.textContent).join('\n'); lg.remove(); let ib = A.$('#spinfo'); const at = A.$('#spchip') || A.$('#lvt');
        if (!ib && at) { ib = document.createElement('span'); ib.id = 'spinfo'; ib.className = 'chip'; ib.textContent = 'ⓘ 보는 법'; ib.style.cursor = 'help'; at.after(ib); } if (ib) ib.title = tip; } }
    spNoteBind(el);
    const gOf = n => (r.staff.find(z => z[0] === n) || [])[1];
    const sv = async (n, hh, nt) => { E[n] = [hh, nt]; spDraw();   // v34.57 : 바꾸면 바로 자동 저장
      try { L.spR = await A.api('satPlan', { op: 'save', d: D0, grp: gOf(n), rows: [{ name: n, hh: hh || '', note: nt || '' }] }); delete L.spE[n]; A.toast(n + ' 저장됨'); spDraw(); } catch (e) { delete L.spE[n]; A.toast(e.message, true); spDraw(); } };
    const cv = async (n, op) => { try { L.spR = await A.api('satPlan', { op, d: D0, name: n }); L.spE = {}; A.toast(n + (op === 'conv' ? ' 수당 전환 · 쉬는 날 취소 (신청한 연차였으면 연차로 복구)' : ' 토요근무로 되돌림 · 대체휴무 복구')); spDraw(); } catch (e) { A.toast(e.message, true); spDraw(); } };   // v35.60
    A.$$('[data-spc]', el).forEach(x => (x.onchange = () => { if (x.value === 'conv') cv(x.dataset.spc, 'conv'); }));
    A.$$('[data-spu]', el).forEach(x => (x.onchange = () => { if (x.value === 'unconv') cv(x.dataset.spu, 'unconv'); }));   // v35.86
    A.$$('[data-sph]', el).forEach(x => (x.onchange = () => { const n = x.dataset.sph; if (x.value === 'unconv') return cv(n, 'unconv'); sv(n, x.value ? +x.value : null, val(n)[1]); }));
    A.$$('[data-spn]', el).forEach(x => (x.onclick = () => { const n = x.dataset.spn, t = prompt(n + ' 특이사항 (비우면 삭제)', val(n)[1] || ''); if (t == null) return; sv(n, val(n)[0], t.trim()); }));
    if (A.$('#spcf')) A.$('#spcf').onclick = async () => {
      // v36.59 : 대체도 수당도 안 정한 사람 = 확정하면 수당이 되므로 먼저 확인
      if (!r.conf) { const cur = new Set((r.staff || []).map(x => x[0])), un = (r.dpay || []).filter(n => cur.has(n) && !((r.plan || {})[n] || [])[0]);
        if (un.length && !(await A.confirmBox(`<b>미정 ${un.length}명이 수당으로 처리됩니다</b><div class="un9">${un.map(n => `<span>${A.esc(n)}</span>`).join('')}</div><span class="muted">대체휴무로 할 사람이 있으면 취소하고 휴가 · 근무 달력에서 쉬는 날을 먼저 정하세요.</span>`, '수당으로 확정', '취소'))) return; }
      try { L.spR = await A.api('satPlan', { op: r.conf ? 'unconfirm' : 'confirm', d: D0 }); A.toast(r.conf ? '확정을 취소했습니다' : '최종 확정했습니다 · 목·금 로그인 때 안내됩니다'); spDraw(); } catch (e) { A.toast(e.message, true); } };
  }

  // ------------------------------------------------------------ v35.32 : 평일 야근조사 (수당근무 조사와 같은 조직도 형태 · 19:30~22:00 · 20:30 넘으면 간식)
  const OTM = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150], OT_SNACK = 60;
  const otHm = m => { const t = 19 * 60 + 30 + m; return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const otSty = m => { if (m == null) return ''; if (m === 0) return 'color:#64748b !important;font-weight:500';   // v35.40 : 야근 미참여 · v37.58 : 초록 대신 회색, 바탕은 그룹 색 (양매니저님 12/31)
    const h = Math.floor((19 * 60 + 30 + m) / 60); return `color:${{ 19: '#334155', 20: '#1d4ed8', 21: '#6d28d9', 22: '#be185d' }[h] || '#334155'} !important`; };   // v35.33 : 시간대별 색 · v35.34 : 간식 표시 없음
  function otDay(off) { let d = L.otD || A.S.today; while (LC.dow(d) === 0 || LC.dow(d) === 6) d = LC.addDays(d, LC.dow(d) === 6 ? 2 : 1); if (!off) return d; const st = off > 0 ? 1 : -1; let k = Math.abs(off); while (k) { d = LC.addDays(d, st); if (LC.dow(d) !== 0 && LC.dow(d) !== 6) k--; } return d; }
  async function drawOt() {
    if (L.otStat) return otStats();
    const el = body(); L.otD = otDay(0); el.innerHTML = '<div class="muted" style="padding:20px">불러오는 중…</div>';
    let r; try { r = await A.api('otPlan', { op: 'get', d: L.otD }); } catch (e) { el.innerHTML = `<div class="note">${A.esc(e.message)}</div>`; return; }
    L.otR = r; L.otE = {}; otDraw();
  }
  function otDraw() {
    const el = body(), r = L.otR, E = L.otE, me = r.me, D0 = r.d;
    const G = {}; r.staff.forEach(([n, g, t, st]) => (G[g] = G[g] || []).push({ n, t, st }));
    const groups = SPG.filter(g => G[g]).concat(Object.keys(G).filter(g => !SPG.includes(g)));
    const canG = g => !r.conf && (me.adm || me.all || (me.mg || []).includes(g));   // v37.13 : 매니저 = 전체 그룹 수정 (확정은 관리자)
    const val = n => E[n] || r.plan[n] || [null, ''];
    const offOf = (n, st) => spOffLab(r.off[n]) || (/육아|병가|휴직/.test(st || '') ? st : null);
    const tot = { ot: 0, sn: 0, att: 0, q: 0, h: {} }, GS = {};
    const blk = g => {
      const rows = G[g], mg = (rows.find(x => x.t === '매니저') || {}).n || '', ed = canG(g); let k = 0, sn = 0, ok = 0;
      const tr = rows.map((x, i) => { const [mm, nt] = val(x.n), off = offOf(x.n, x.st); let v;
        if (off) { v = `<td class="v off">${A.esc(off)}</td>`; ok++; }
        else { tot.att++; if (mm == null) tot.q++; if (mm > 0) { k++; tot.ot++; tot.h[mm] = (tot.h[mm] || 0) + 1; if (mm >= OT_SNACK) { sn++; tot.sn++; } }
          v = ed ? `<td class="v" style="${otSty(mm)}"><select data-otm="${A.esc(x.n)}"><option value="">확인중</option>${OTM.map(m => `<option value="${m}" style="${otSty(m)}" ${mm === m ? 'selected' : ''}>${m === 0 ? '야근 미참여' : otHm(m) + '까지'}</option>`).join('')}</select></td>`
            : `<td class="v ${mm > 0 ? 'p' : 'x'}" style="${otSty(mm)}">${mm == null ? '<span class="otq">확인중</span>' : mm === 0 ? '야근 미참여' : otHm(mm)}</td>`; }
        return `<tr><td class="no">${i + 1}</td><td class="${x.t === '매니저' ? 'mg' : x.t === '파트장' ? 'pl' : ''}">${A.esc(x.n)}${nt ? `<i class="spdot" title="${A.esc(nt)}">●</i>` : ''}${ed ? `<button class="spnb" data-otn="${A.esc(x.n)}" title="특이사항">✎</button>` : ''}</td>${v}</tr>`; }).join('');
      GS[g] = [rows.length, rows.length - ok, k, sn, ok];
      return `<div class="spblk" style="--gc:${SPC[g] || '#475569'}"><div class="sphh"><div class="spmg">${mg ? A.esc(mg) + ' 매니저' : '&nbsp;'}</div><div class="spnm">${A.esc(g)} <small>(총 ${rows.length}명)</small></div></div><table class="spt">${tr}</table><div class="spft"><span style="color:#0369a1">야근 <b>${k}</b>명</span> · <span style="color:#c2410c">간식 <b>${sn}</b>명</span></div></div>`;
    };
    const BH = {}; groups.forEach(g => (BH[g] = blk(g)));
    const bl = groups.filter(g => !(g === '출력' && BH['지원'])).map(g => g === '지원' && BH['출력'] ? `<div class="spcol">${BH['지원']}${BH['출력']}</div>` : BH[g]).join('');
    el.innerHTML = `<div class="spwrap"><div class="sprow">${bl}</div>
      <div class="spsum"><div class="spk"><div><small>간식 제공</small><b style="color:#c2410c">${tot.sn}</b></div><div><small>야근</small><b style="color:#0369a1">${tot.ot}</b></div><div><small>출근 인원</small><b>${tot.att}</b></div></div>${tot.q ? `<div class="otqn">확인중 <b>${tot.q}</b>명 · 아직 입력 안 한 사람</div>` : ''}
        ${Object.keys(tot.h).length ? `<div class="sphc">${Object.keys(tot.h).map(Number).sort((a, b) => a - b).map(m => `<span style="${otSty(m)}">${otHm(m)}까지 <b>${tot.h[m]}</b>명</span>`).join('')}</div>` : ''}
        <table class="spt spst2"><tr><th>그룹</th><th>출근</th><th>야근</th><th>간식</th><th>휴무</th></tr>${groups.map(g => { const v = GS[g] || [0, 0, 0, 0, 0]; return `<tr><td class="l" style="border-left:4px solid ${SPC[g] || '#94a3b8'}">${A.esc(g)}</td><td>${v[1]}</td><td style="color:#0369a1">${v[2] || '–'}</td><td style="color:#c2410c">${v[3] || '–'}</td><td style="color:#c62828">${v[4] || '–'}</td></tr>`; }).join('')}<tr><td class="l tt">합계</td>${[1, 2, 3, 4].map(i => `<td class="tt">${groups.reduce((s0, g) => s0 + ((GS[g] || [])[i] || 0), 0)}</td>`).join('')}</tr></table>
        ${me.fadm ? `<button class="primary" id="otcf" style="margin-top:8px;width:100%">${r.conf ? '확정 취소' : '✔ 최종 확정'}</button>` : ''}
        ${spNotes(r, val)}</div></div>`;
    { const ph = document.querySelector('.lvph'), t = ph ? ph.offsetHeight + (parseFloat(getComputedStyle(ph).top) || 0) : 0; A.$$('.sphh', el).forEach(h => (h.style.top = t + 'px')); const sm = A.$('.spsum', el); if (sm) sm.style.top = t + 'px'; }
    { lvHd('야근조사', `${+D0.slice(5, 7)}월 ${+D0.slice(8)}일(${['일', '월', '화', '수', '목', '금', '토'][LC.dow(D0)]})`, '야근');
      A.$('#lvp').onclick = () => { L.otD = otDay(-1); drawOt(); }; A.$('#lvn').onclick = () => { L.otD = otDay(1); drawOt(); };
      const lt = A.$('#lvt'); if (lt) { lt.textContent = '오늘'; lt.onclick = () => { L.otD = null; drawOt(); }; }
      ['spper', 'spdays', 'spxl'].forEach(i => { const x = A.$('#' + i); if (x) x.remove(); });
      let cp = A.$('#spchip'); if (!cp && lt) { cp = document.createElement('span'); cp.id = 'spchip'; const rt = A.$('#spright'); if (rt) rt.prepend(cp); else lt.after(cp); }
      if (cp) { cp.className = 'chip'; cp.style.cssText = r.conf ? 'background:#d3ddee;color:#1f3f74' : ''; cp.textContent = r.conf ? `✔ 최종 확정 (${r.confBy || ''}) · 개인 야근 · 식사 자동 반영` : me.adm || (me.mg || []).length ? '조사중 · 확정 전까지 수정 가능' : '보기 전용'; cp.title = '고르면 바로 자동 저장 · 20:30부터 간식 대상(자동 집계) · 관리자가 최종 확정하면 각자 업무데이터의 야근 · 식사가 조사대로 들어갑니다 (개인이 넣은 값도 조사 값으로 고침)'; }
      if (me.adm) otModeBtn(false);
      if (me.fadm && A.asmModal) { let ob = A.$('#otasm'); if (!ob) { ob = document.createElement('button'); ob.id = 'otasm'; ob.className = 'otasm'; const rt = A.$('#spright'); if (rt) rt.prepend(ob); }   // v35.35 : 공식 야근(조립 야근) = 일일 현황에서 옮김
        const show = m => { ob.textContent = m ? `🌙 공식 야근 ${m}분` : '🌙 공식 야근 등록'; ob.classList.toggle('on', !!m); };
        show(null); A.api('asmOt', { date: D0 }).then(x => show(x && x.min)).catch(() => { });
        ob.onclick = () => A.asmModal(D0 <= A.S.today ? D0 : A.S.today, m => show(m), D0); } }
    spNoteBind(el);
    const gOf = n => (r.staff.find(z => z[0] === n) || [])[1];
    const sv = async (n, mm, nt) => { E[n] = [mm, nt]; otDraw();
      try { L.otR = await A.api('otPlan', { op: 'save', d: D0, grp: gOf(n), rows: [{ name: n, mm: mm == null ? '' : mm, note: nt || '' }] }); if (A.S._fcOt) A.S._fcOt.at = 0; delete L.otE[n]; A.toast(n + ' 저장됨'); otDraw(); } catch (e) { delete L.otE[n]; A.toast(e.message, true); otDraw(); } };
    A.$$('[data-otm]', el).forEach(x => (x.onchange = () => { const n = x.dataset.otm; sv(n, x.value === '' ? null : +x.value, val(n)[1]); }));
    A.$$('[data-otn]', el).forEach(x => (x.onclick = () => { const n = x.dataset.otn, t = prompt(n + ' 특이사항 (비우면 삭제)', val(n)[1] || ''); if (t == null) return; sv(n, val(n)[0], t.trim()); }));
    if (A.$('#otcf')) A.$('#otcf').onclick = async () => { try { L.otR = await A.api('otPlan', { op: r.conf ? 'unconfirm' : 'confirm', d: D0 }); const fx = L.otR.fix || []; A.toast(r.conf ? '확정을 취소했습니다' : '최종 확정했습니다 · 각자 야근 · 식사 칸에 자동 반영'); otDraw(); if (!r.conf && fx.length) A.modal(`<h3>개인이 넣은 값 ${fx.length}명을 야근조사대로 고쳤습니다</h3><table class="spt" style="width:100%"><tr><th>이름</th><th>고치기 전</th><th>고친 뒤</th></tr>${fx.map(([n, o, m, o2, m2]) => `<tr><td>${A.esc(n)}</td><td>${+o}분 · 식사 ${A.esc(m)}</td><td><b>${+o2}분 · 식사 ${A.esc(m2)}</b></td></tr>`).join('')}</table>`); } catch (e) { A.toast(e.message, true); } };
  }
  function otModeBtn(stat) {
    let b = A.$('#spmode'); if (!b) { b = document.createElement('button'); b.id = 'spmode'; const rt = A.$('#spright'); if (rt) rt.appendChild(b); else return; }
    b.textContent = stat ? '◀ 조사 화면' : '📊 통계'; b.onclick = () => { L.otStat = !stat; drawOt(); };
    const cpx = A.$('#spchip'); if (cpx) cpx.style.display = stat ? 'none' : '';
  }
  async function otStats() {   // v35.39 : 귀속월 야근 통계 — 요약 카드 · 날짜별 · 그룹별 · 개인별(접기)
    const el = body(); L.otYm = L.otYm || ((A.S.periods || []).filter(p => p.start && p.start <= (L.otD || A.S.today)).sort((a, b) => (a.start < b.start ? 1 : -1))[0] || {}).ym || (L.otD || A.S.today).slice(0, 7);
    const [y, m] = L.otYm.split('-').map(Number), PP = (A.S.periods || []).find(p => p.ym === L.otYm && p.start);
    const from = PP ? PP.start : L.otYm + '-01', to = PP ? (PP.end || A.S.today) : L.otYm + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0');
    el.innerHTML = '<div class="muted" style="padding:20px">불러오는 중…</div>';
    let r; try { r = await A.api('otPlan', { op: 'stats', from, to }); } catch (e) { el.innerHTML = `<div class="note">${A.esc(e.message)}</div>`; return; }
    const P = {}; r.rows.forEach(([d, n, mm]) => { const o = P[n] = P[n] || { c: 0, mm: 0, sn: 0, ds: [] }; o.c++; o.mm += mm; if (mm >= OT_SNACK) o.sn++; o.ds.push(+d.slice(5, 7) + '/' + +d.slice(8) + ' ' + otHm(mm)); });
    const G = {}; r.staff.forEach(([n, g, t]) => (G[g] = G[g] || []).push({ n, t }));
    const groups = SPG.filter(g => G[g]).concat(Object.keys(G).filter(g => !SPG.includes(g)));
    const h1 = v => String(Math.round(v / 6) / 10), f2 = v => (Math.round(v * 100) / 100).toFixed(2), u = t => `<small>${t}</small>`;
    const AS = r.asm || {}, CF = r.conf || {}, H = (L.ix && L.ix.H) || {}, DD = {};
    let wd = 0; for (let t = from; t <= to; t = LC.addDays(t, 1)) if (LC.isWork(t, H)) wd++;
    r.rows.forEach(([d, , mm]) => { const o = DD[d] = DD[d] || { n: 0, sn: 0 }; o.n++; if (mm >= OT_SNACK) o.sn++; });
    const asmDs = Object.keys(AS).filter(d => +AS[d] > 0 && d >= from && d <= to), asmM = asmDs.reduce((a, d) => a + (+AS[d] || 0), 0), asmD = asmM / 60 / 8.5;
    const ds = [...new Set(asmDs.concat(Object.keys(DD)))].sort();
    const tc = r.rows.length, tm = r.rows.reduce((a, x) => a + x[2], 0), ts = r.rows.filter(x => x[2] >= OT_SNACK).length;
    const WD = ['일', '월', '화', '수', '목', '금', '토'], md2 = d => `<b>${+d.slice(5, 7)}/${+d.slice(8)}</b> (${WD[LC.dow(d)]})`;
    const dRows = ds.map(d => `<tr><td>${md2(d)}</td><td>${+AS[d] > 0 ? AS[d] + u('분') : '–'}</td><td>${DD[d] ? DD[d].n + u('명') : '–'}</td><td class="sn">${DD[d] ? DD[d].sn + u('개') : '–'}</td><td>${CF[d] ? '<span class="ok">✔</span>' : '<span class="mu">조사중</span>'}</td></tr>`).join('');
    const GS = groups.map(g => { let c = 0, mm = 0, sn = 0; G[g].forEach(x => { const o = P[x.n]; if (o) { c += o.c; mm += o.mm; sn += o.sn; } }); return { g, n: G[g].length, c, mm, sn }; });
    const gRows = GS.map(x => `<tr><td class="l"><i class="gd" style="background:${SPC[x.g] || '#94a3b8'}"></i><b>${A.esc(x.g)}</b></td><td>${x.n}${u('명')}</td><td>${x.c ? x.c + u('회') : '–'}</td><td>${x.c ? h1(x.mm) + u('시간') : '–'}</td><td>${x.c ? h1(x.mm / x.c) + u('시간') : '–'}</td><td class="sn">${x.sn ? x.sn + u('개') : '–'}</td></tr>`).join('');
    const sumN = GS.reduce((a, x) => a + x.n, 0);
    const maxC = Math.max(0, ...Object.values(P).map(o => o.c)), hi = c => maxC >= 2 && c >= Math.ceil(maxC * 0.8);
    const blk = g => { const rows = G[g], mg = (rows.find(x => x.t === '매니저') || {}).n || '', S0 = GS.find(x => x.g === g) || {};
      const tr = rows.map((x, i) => { const o = P[x.n]; return `<tr class="${o ? '' : 'z'}${o && hi(o.c) ? ' x2' : ''}" title="${o ? A.esc(o.ds.join(', ')) : ''}"><td class="no">${i + 1}</td><td class="${x.t === '매니저' ? 'mg' : x.t === '파트장' ? 'pl' : ''}">${A.esc(x.n)}</td><td class="c">${o ? `${o.c}회 · ${h1(o.mm)}h` : '–'}</td></tr>`; }).join('');
      return `<div class="spblk st" style="--gc:${SPC[g] || '#475569'}"><div class="sphh"><div class="spmg">${mg ? A.esc(mg) + ' 매니저' : '&nbsp;'}</div><div class="spnm"><span>${A.esc(g)}</span> <small><b>${S0.c || 0}</b>회 · ${h1(S0.mm || 0)}h</small></div></div><table class="spt">${tr}</table></div>`; };
    el.innerHTML = `<div class="ots"><div class="otk"><div class="c1"><small>공식 근무일수</small><b>${f2(wd + asmD)}${u('일')}</b><em>근무일 ${wd}일 + 공식 야근 ${f2(asmD)}일${PP && !PP.end ? ' · 오늘까지' : ''}</em></div><div><small>공식 야근</small><b>${asmDs.length}${u('일')} · ${asmM}${u('분')}</b><em>${asmDs.length ? asmDs.map(d => +d.slice(5, 7) + '/' + +d.slice(8)).join(', ') : '없음'}</em></div><div class="c2"><small>야근 연인원</small><b>${tc}${u('명')}</b><em>총 ${h1(tm)}시간</em></div><div class="c3"><small>간식</small><b>${ts}${u('개')}</b><em>20:30 이후 종료</em></div></div>
      <div class="otwr"><div class="otb"><h4>날짜별<small>${L.otYm.slice(5) * 1}월 귀속 · ${+from.slice(5, 7)}/${+from.slice(8)} ~ ${PP && !PP.end ? '오늘' : +to.slice(5, 7) + '/' + +to.slice(8)}</small></h4><table><tr><th>날짜</th><th>공식 야근</th><th>야근 인원</th><th>간식</th><th>확정</th></tr>${dRows || '<tr><td colspan="5" class="mu" style="padding:16px">기록 없음</td></tr>'}${ds.length ? `<tr class="tt"><td>합계</td><td>${asmM}${u('분')}</td><td>${tc}${u('명')}</td><td class="sn">${ts}${u('개')}</td><td></td></tr>` : ''}</table></div>
      <div class="otb"><h4>그룹별<small>조직도 순서</small></h4><table><tr><th class="l">그룹</th><th>총원</th><th>야근</th><th>시간</th><th>1인 평균</th><th>간식</th></tr>${gRows}<tr class="tt"><td class="l">합계</td><td>${sumN}${u('명')}</td><td>${tc}${u('회')}</td><td>${h1(tm)}${u('시간')}</td><td>${tc ? h1(tm / tc) + u('시간') : '–'}</td><td class="sn">${ts}${u('개')}</td></tr></table></div></div>
      <button type="button" class="otpp" id="otpp">${L.otPpl ? '▾' : '▸'} 개인별 보기 <small>(그룹별 사람마다 야근 횟수·시간 · 이름에 마우스를 올리면 날짜별 · 많이 한 사람 진하게)</small></button>
      ${L.otPpl ? `<div class="spwrap"><div class="sprow">${groups.map(blk).join('')}</div></div>` : ''}</div>`;
    A.$('#otpp', el).onclick = () => { L.otPpl = !L.otPpl; otStats(); };
    lvHd('야근 통계', `${y}년 ${m}월 귀속`, '야근 통계');
    const mv = k => { const x = new Date(y, m - 1 + k, 1); L.otYm = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); otStats(); };
    A.$('#lvp').onclick = () => mv(-1); A.$('#lvn').onclick = () => mv(1);
    const lt = A.$('#lvt'); if (lt) { lt.textContent = '이번 달'; lt.onclick = () => { L.otYm = null; otStats(); }; }
    otModeBtn(true);
  }
  function drawActual() { window.ActualAttendance.render(body(), { A, data: D(), groups: ownedGroups(), reload: year => load(year, true) }); }
  const body = () => A.$('#lvbody');
  const refresh = () => { reindex(); draw(); };

  // ------------------------------------------------------------ 조사 기간 안내 (월말 마지막 주)
  function surveyBanner() {
    const t = A.S.today, ym = t.slice(0, 7), last = LC.monthLast(ym);
    let mon = last; while (LC.dow(mon) !== 1) mon = LC.addDays(mon, -1);
    if (t < mon) return '';
    const nx = nextYm(ym, 1);
    return `<div class="lvsurvey">📣 지금은 <b>${ymLab(nx)} 연차 조사 기간</b>입니다 (${md(mon)} ~ ${md(last)}) · ${+nx.slice(5)}월 연차를 이번 주에 신청하세요</div>`;
  }

  // ------------------------------------------------------------ 달력
  function chipHtml(x, own) {
    const l = x.l, s = x.s || {}, st = stOf(l), mine = myStaff() && l.s === myStaff().id;
    const cls = 'lv' + (st === '신청' ? ' req' : st === '파트확인' ? ' mgr' : '') + (l.t ? ' tr' : '') + (own && mine ? ' me' : '');
    const tip = `${s.name || ''} ${md(l.d1)}${l.d2 !== l.d1 ? '~' + md(l.d2) : ''}${l.h ? ' ' + l.h + ' 반차' : ''} · ${ST[st][1]}${l.r ? ' · ' + l.r : ''}`;
    const kd = LC.leaveKind(l);                                                       // v28.21 : 출산 · 경조휴가 (연차 아님)
    return `<span class="${cls}${isMgr(s.name)?' lv-manager':''}${kd ? ' sp' : ''}" data-l="${l.id}" title="${A.esc(tip + (kd ? ' · ' + (kd==='유계결근'?kd:kd+'휴가') + ' (연차 일수 제외)' : ''))}">${A.esc(s.name || '?')}${isMgr(s.name)?'<small class="lv-manager-badge">매니저</small>':''}${l.t ? '(훈)' : ''}${kd ? '(' + kd + ')' : ''}${l.h ? '<i>' + l.h + '</i>' : ''}</span>`;
  }
  function otherActualWork(pf=()=>true) {
    const staff=Object.fromEntries((D().staff||[]).map(s=>[s.id,s]));
    const rows=(D().duty||[]).filter(u=>u.d.slice(0,7)===L.ym&&LC.dow(u.d)!==6&&window.AttendanceCore.isCurrentStaff(staff[u.s])&&pf(staff[u.s]));
    if(!rows.length)return '';
    return '<section class="card"><b>일요일·휴일 근무</b><div style="margin-top:10px">'+rows.map(u=>A.esc(mdw(u.d)+' '+staff[u.s].name)).join(' · ')+'</div></section>';
  }
  const lvGk = s => { const k = PARTS.indexOf(partOf((s || {}).grp)); return k < 0 ? 99 : k; };   // v31.09 : 이름 = 그룹순
  const lvSrt = (p, q) => lvGk(p.s) - lvGk(q.s) || String((p.s || {}).name || p.name || '').localeCompare(String((q.s || {}).name || q.name || ''), 'ko');
  // v36.48 : 달력 이름 칸 = 바탕색 구분(토요근무 · 대체휴무 = 같은 주 같은 색 · 연차 흰색 · 수당 주황 테두리 · 미정 빨간 점선) · v36.52 : 그룹 점 · 짝 날짜 · 수당 글씨는 빼고 마우스를 올리면 표시
  const dot8 = s => `<i class="d8" style="background:${A.gcol((s || {}).grp)}"></i>`;
  const wk8 = sat => 'kw' + ((Math.round(Date.parse(sat + 'T00:00:00Z') / 6048e5) % 6) + 6) % 6;                         // 토요일마다 다른 색 · 짝(대체휴무)은 같은 색
  const legend8 = () => '<span class="lg8"><span class="c8 k-lv">연차</span><span class="c8 kw0" title="토요일마다 색이 다르고, 그 대신 쉬는 날은 같은 색">토요근무</span><span class="c8 kw0" title="토요일마다 색이 다르고, 그 대신 쉬는 날은 같은 색">대체휴무</span><span class="c8 k-py">수당</span><span class="c8 k-un">미정</span></span>';
  function chip8(x, own) {
    const l = x.l, s = x.s || {}, st = stOf(l), mine = myStaff() && l.s === myStaff().id, kd = LC.leaveKind(l);
    const tip = `${s.name || ''} · ${s.grp || ''} · ${md(l.d1)}${l.d2 !== l.d1 ? '~' + md(l.d2) : ''}${l.h ? ' ' + l.h + ' 반차' : ''}${isPend(l) ? ' · ' + ST[st][1] : ''}${kd ? ' · ' + kd : l.t ? ' · 훈련' : ''}${l.r ? ' · ' + l.r : ''}`;
    return `<span class="lv c8 ${isPend(l) ? 'k-rq' : kd ? 'k-sp' : l.t ? 'k-tr' : 'k-lv'}${own && mine ? ' me8' : ''}${isMgr(s.name) ? ' lv-manager' : ''}" data-l="${l.id}" title="${A.esc(tip)}">${A.esc(s.name || '?')}${kd ? `<small>${kd}</small>` : l.t ? '<small>훈련</small>' : ''}${l.h ? `<small>${l.h}</small>` : ''}</span>`;
  }
  const pay8 = sd => new Set((D().pay || []).filter(p => p.d === sd).map(p => p.s));
  function sat8(sd, pf) {                                                  // 토요일 한 칸 : 대체 → 수당 → 미정 · 그룹순
    const py = pay8(sd), list = (L.calIx.duty[sd] || []).map(u => ({ u, s: staffById(u.s) })).filter(x => x.s && pf(x.s)).map(x => ({ ...x, k: x.u.a ? 'al' : py.has(x.s.id) ? 'py' : 'un' }));
    const has = new Set(list.map(x => x.s.id)); py.forEach(id => { const s = staffById(id); if (s && !has.has(id) && pf(s)) list.push({ u: null, s, k: 'py' }); });
    const o = { al: 0, py: 1, un: 2 }; return list.sort((a, b) => o[a.k] - o[b.k] || lvSrt(a, b));
  }
  async function finalCheck(on) {                                          // 최종확인 = 그 달 잠금 (lvClose)
    const m = +L.ym.slice(5), d = D(), pf = s => window.AttendanceCore.isCurrentStaff(s), sats = LC.monthSaturdays(L.ym);
    const un = sats.reduce((a, x) => a + sat8(x, pf).filter(z => z.k === 'un').length, 0), empty = sats.filter(x => !L.calIx.H[x] && !(L.ix.duty[x] || []).length);
    if (!(await A.confirmBox(on ? `<b>${ymLab(L.ym)} 연차 · 토요근무를 최종확인</b>합니다.<br>지금 달력 그대로 토요근무 횟수 · 대체휴무 · 휴가 통계의 기준이 됩니다.<br><span class="muted">확인한 뒤에는 신청 · 이동이 잠깁니다. 고칠 때는 다시 눌러 취소하세요.</span>${un ? `<br><b style="color:var(--red)">⚠ 대체 · 수당을 안 정한 사람 ${un}명</b>` : ''}${empty.length ? `<br><b style="color:var(--red)">⚠ 배정 안 된 토요일 ${empty.map(md).join(', ')}</b>` : ''}` : `<b>${m}월 최종확인을 취소</b>하고 다시 고칠 수 있게 합니다.`, on ? '최종확인' : '최종확인 취소', '닫기'))) return;
    try { const r = await A.api('lvClose', { ym: L.ym, close: on }); d.closed = r.closed; A.toast(on ? m + '월 최종확인했습니다' : '최종확인을 취소했습니다'); draw(); } catch (e) { A.toast(e.message, true); }
  }
  const groups8 = () => [''].concat(PARTS).map(p => `<button data-pt="${p}" class="pill${ptOn(p) ? ' on' : ''}">${p ? A.gdot(p) : '전체'}</button>`).join('');
  // v36.57 : 주간 보기의 월요일 (고른 주 → 오늘이 든 주 → 그 달 첫 주)
  const wk8m = () => { const mon = x => LC.addDays(x, -((LC.dow(x) + 6) % 7)); if (L.wk) return L.wk; const t = A.S.today; return LC.ymOf(t) === L.ym ? mon(t) : LC.screenWeeks(L.ym)[0][0]; };
  function drawCal() {
    const d = D(), own = !d.all, ym = L.ym, H = L.calIx.H, wkv = !!A.$('#lv8g') && L.vw === 'w', w0 = wkv ? wk8m() : '', weeks = wkv ? [0, 7].map(k => [0, 1, 2, 3, 4, 5].map(i => LC.addDays(w0, k + i))) : LC.screenWeeks(ym);
    const pf = s => window.AttendanceCore.isCurrentStaff(s) && (!L.part || L.part.split(',').includes(partOf(s.grp)));
    const conv = convMap();                                               // v28.32 : 토요 대체된 연차 (토요일|사람 → 연차)
    const one = !!A.$('#lv8g');
    let html = mine9() + (own ? surveyBanner() : one ? '' : `<div class="lvfilter"><span class="lb">파트</span>${groups8()}</div>`);
    if (!one) html += `<div class="lvlegend">${legend8()}<span style="flex:1"></span><span class="muted">같은 색 = 짝이 되는 날 · ${d.canEdit ? '빈 곳을 끌어 등록 · 이름을 끌어 옮기기' : own && myStaff() ? '날짜를 끌어 신청 · 이름 눌러 보기' : '이름을 누르면 내용 보기'}</span></div>`;
    // v31.11 : 병가 · 경조 · 출산 등 (연차 아닌 휴가) = 달력 위 한 줄로 따로 (날짜 칸에서는 빠짐 · 휴무 인원 숫자에는 그대로 포함)
    const LT = {}; weeks.forEach(days => days.forEach((dd, i) => { if (i > 4 || (!wkv && LC.ymOf(dd) !== ym)) return; LC.dayCell(L.calIx, dd).lv.filter(x => pf(x.s) && LC.leaveKind(x.l)).forEach(x => { const kd = LC.leaveKind(x.l), k = x.l.s + '|' + kd; (LT[k] = LT[k] || { x, kd, ds: [] }).ds.push({ d: dd, l: x.l }); }); }));
    const dgap = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
    const LTR = []; Object.values(LT).forEach(o => { o.ds.sort((p, q) => p.d < q.d ? -1 : 1); let run = []; o.ds.forEach(e => { if (run.length && (e.d === run[run.length - 1].d)) return; if (run.length && dgap(run[run.length - 1].d, e.d) > 4) { LTR.push({ x: o.x, kd: o.kd, ds: run }); run = []; } run.push(e); }); if (run.length) LTR.push({ x: o.x, kd: o.kd, ds: run }); });
    // v36.57 : 평일 5일 이상 이어지면 장기 → 달력 위 한 줄 · 짧은 병가 · 경조만 날짜 칸
    const RUN = L.calIx.long;
    const runOf = (l, x) => RUN[l.s + '|' + LC.leaveKind(l) + '|' + x], isLong = (l, x) => (runOf(l, x) || {}).n >= 5;
    LTR.sort((p, q) => (p.ds[0].d < q.ds[0].d ? -1 : p.ds[0].d > q.ds[0].d ? 1 : 0) || lvGk(p.x.s) - lvGk(q.x.s));
    const long8 = LTR.length ? `<div class="lvlong"><span class="lb">병가 · 경조 등</span>${LTR.map((r, k) => { const a = r.ds[0].d, b = r.ds[r.ds.length - 1].d, st = stOf(r.ds[0].l), me = own && myStaff() && r.x.l.s === myStaff().id;
      return `<button type="button" class="lvlg${st === '신청' ? ' req' : st === '파트확인' ? ' mgr' : ''}${me ? ' me' : ''}${isMgr(r.x.s.name) ? ' mg' : ''}" data-lg="${k}" title="${A.esc(r.x.s.name + ' · ' + r.kd + ' · ' + r.ds.length + '일' + (r.x.l.r ? ' · ' + r.x.l.r : ''))}"><b>${A.esc(r.x.s.name)}</b><em>${A.esc(r.kd)}</em><small>${md(a)}${b !== a ? ' ~ ' + md(b) : ''} · ${r.ds.length}일</small></button>`; }).join('')}</div>` : '';
    if (!one) html += long8;
    html += (one ? calTop(pf, LTR, runOf, wkv) : '') + `<div class="lvcal2 x8${wkv ? ' wkv' : ''}"><div class="lvhd2">${['월', '화', '수', '목', '금', '토'].map((w, i) => { const cp = i < 5 ? +((kv().caps || {})[i + 1] || 0) : 0;
      return `<div class="${w === '토' ? 'sat' : ''}">${w === '토' ? '토요근무' : w}${cp ? `<span class="hcap">상한 ${cp}</span>` : ''}</div>`; }).join('')}</div>`;
    let un8 = 0, ov8 = 0;
    weeks.forEach(days => {
      html += '<div class="lvwk2">';
      days.forEach((dd, i) => {
        const other = !wkv && LC.ymOf(dd) !== ym, hol = H[dd];
        if (i === 5) {
          const list = sat8(dd, pf), n8 = k => list.filter(x => x.k === k).length, sm = [['대체', 'al'], ['수당', 'py'], ['미정', 'un']].filter(z => n8(z[1])).map(z => z[0] + ' ' + n8(z[1])).join(' · ');
          if (!other) { un8 += n8('un'); }
          html += `<div class="lvd2 sat${other ? ' other' : ''}" data-sat="${dd}" title="누르면 명단 · 대체휴무일 보기${d.canEdit ? ' · 연차 이름을 여기로 끌면 토요 대체' : ''}"><div class="hd"><b class="dn">${md(dd)}</b>${hol ? `<span class="hn">${A.esc(hol)}</span>` : ''}${list.length ? `<span class="s8 ${wk8(dd)}">${list.length}명</span>` : ''}</div>
            ${list.length ? `<div class="st9">` + ['al', 'py', 'un'].map(k => list.filter(x => x.k === k)).filter(g => g.length).map(g => `<div class="sc9"><div class="lb9 ${g[0].k}">${{ al: '토요근무', py: '수당근무', un: '미정' }[g[0].k]} <b>${g.length}</b></div><div class="rw8">${g.map(x => { const cv = conv[dd + '|' + x.s.id], t = `${x.s.name} · ${x.s.grp || ''} · ${x.k === 'al' ? mdw(x.u.a) + ' 쉼' : x.k === 'py' ? '수당근무' : '대체 · 수당 미정'}${cv ? ' · ' + mdw(cv.d1) + ' 연차 신청에서 바꿈' + (cv.r ? ' · ' + cv.r : '') : ''}`; return `<span class="sw c8 k-${x.k}${x.k === 'al' ? ' ' + wk8(dd) : ''}${own && myStaff() && x.s.id === myStaff().id ? ' me8' : ''}${cv ? ' lvx' : ''}${isMgr(x.s.name) ? ' lv-manager' : ''}"${x.u ? ` data-sw="${dd}|${x.s.id}"` : ''} title="${A.esc(t)}">${A.esc(x.s.name)}</span>`; }).join('')}</div></div>`).join('') + '</div>' : other ? '' : '<div class="satc none">미배정</div>'}</div>`;
          return;
        }
        const c = LC.dayCell(L.calIx, dd), cap = capOf(dd), over = cap && c.off > cap; if (over && !other) ov8++;
        const lv = c.lv.filter(x => pf(x.s) && !LC.leaveKind(x.l)).sort(lvSrt), sp = c.lv.filter(x => pf(x.s) && LC.leaveKind(x.l) && (one ? !isLong(x.l, dd) : LC.ymOf(dd) !== ym)).sort(lvSrt), nl = one ? c.lv.filter(x => LC.leaveKind(x.l) && isLong(x.l, dd)).length : 0, al = c.al.filter(x => pf(x.s)).sort(lvSrt);
        html += `<div class="lvd2${other ? ' other' : ''}${hol ? ' hol' : ''}${over ? ' over' : ''}${dd === A.S.today ? ' today' : dd < A.S.today ? ' past' : ''}" data-d="${dd}">
          <div class="hd"><b class="dn">${md(dd)}</b>${hol ? `<span class="hn">${A.esc(hol)}</span>` : ''}${L.part ? (lv.length + al.length ? `<span class="n">휴무 ${lv.length + al.length}</span>` : '') : c.off ? `<span class="n${over ? ' red' : cap && c.off === cap ? ' full' : ''}"${over && d.canEdit ? ` data-ov="${dd}"` : ''} title="${[nl ? '장기휴무 ' + nl + '명은 빼고 센 인원' : '', over && d.canEdit ? '누르면 토요 대체로 정리' : ''].filter(Boolean).join(' · ')}">휴무 ${c.off}${cap ? '/' + cap : ''}${over && d.canEdit ? ' ↺' : ''}</span>` : ''}</div>
          ${(lv.length || al.length) && !wkv ? '<div class="lr9">' : ''}${!lv.length && (lv.length || al.length) && !wkv ? '<div class="wd9 em"><i class="yr">연차</i></div>' : ''}${lv.length ? `<div class="wd9"><i class="yr">연차</i>${wkv && !own ? `<div class="wl9">${lv.map(x => `<div>${chip8(x, own)}<span title="${A.esc(x.l.r || '')}">${A.esc(core8(x.l.r))}</span></div>`).join('')}</div>` : `<div class="rw8">${lv.map(x => chip8(x, own)).join('')}</div>`}</div>` : ''}${!al.length && (lv.length || al.length) && !wkv ? '<div class="wd9 em"><i class="al">대체</i></div>' : ''}${al.length ? `<div class="wd9"><i class="al">대체</i><div class="rw8">` : ''}${al.map(x => { const me = own && myStaff() && x.u.s === myStaff().id ? ' me8' : '', mg = isMgr(x.name) ? ' lv-manager' : '';
            if (x.u.actualLeave) return `<span class="sw c8 k-of${me}${mg}" data-l="${A.esc(x.u.actualLeave)}" title="${A.esc(x.name)} · 대체휴무">${A.esc(x.name)}</span>`;   // v36.97 : "대체" 글자 빼고 한 칸 (줄 이름 · 색으로 구분)
            const cv = conv[x.u.d + '|' + x.u.s]; return `<span class="sw c8 k-of ${wk8(x.u.d)}${me}${cv ? ' lvx' : ''}${mg}" data-u="${x.u.d}|${x.u.s}" title="${A.esc(`${x.name} · ${(x.s || {}).grp || ''} · ${mdw(x.u.d)} 토요근무의 대체휴무${cv ? ' (연차 신청에서 바꿈)' + (cv.r ? ' · ' + cv.r : '') : ''}`)}">${A.esc(x.name)}</span>`; }).join('')}${al.length ? '</div></div>' : ''}${(lv.length || al.length) && !wkv ? '</div>' : ''}${sp.length ? `<div class="tx9">${[...new Set(sp.map(x => LC.leaveKind(x.l)))].map(kd => `<i>${kd}</i>` + sp.filter(x => LC.leaveKind(x.l) === kd).map(x => `<span data-l="${x.l.id}" class="sp9" title="${A.esc(`${x.s.name} · ${x.s.grp || ''} · ${kd}`)}">${A.esc(x.s.name)}</span>`).join('')).join('')}</div>` : ''}</div>`;
      });
      html += '</div>';
    });
    html += '</div>';
    html += otherActualWork(pf);
    if (d.all && !one) html += calSummary(pf);
    if (d.all && !one) html += '<div id="lvrec" class="lvrecw"></div>';                       // v28.32 : 사유 기록부 = 달력 밑
    if (own) html = `<div class="lvown"><div class="lvownc">${html}</div><aside class="lvmine">${mineHtml()}</aside></div>`;
    body().innerHTML = html;
    if (one) {
      A.$('#lv8g').innerHTML = groups8(); const pn = visibleLeaves().filter(l => isPend(l) && l.d2 >= LC.monthFirst(ym) && l.d1 <= LC.monthLast(ym)).length;
      A.$('#lv8s').innerHTML = legend8() + (pn ? `<span class="s8b o">신청 <b>${pn}</b></span>` : '');
      if (wkv) { const y = A.$('.lvym'); if (y) y.textContent = `${md(w0)} ~ ${md(LC.addDays(w0, 12))}`; }
      if (d.canEdit) drawConf(A.$('#cfside'), 'side');
      const c8 = A.$('.lvcal2.x8'); if (c8) c8.style.minHeight = Math.max(420, window.innerHeight - (c8.getBoundingClientRect().top + window.scrollY) - 16) + 'px';
    }
    if (A.$('#lvrec')) drawRec(A.$('#lvrec'));
    A.$$('[data-pt]').forEach(b => (b.onclick = () => { ptPick(b.dataset.pt); drawCal(); }));
    if (A.$('#lvsp')) A.$('#lvsp').onchange = e => { L.showPend = e.target.checked; reindex(); drawCal(); };
    A.$$('[data-lg]').forEach(el => (el.onclick = () => { const r = LTR[+el.dataset.lg]; if (!r) return; if (r.ds.length === 1) return leaveModal({ edit: r.ds[0].l });
      A.modal(`<h3>${A.esc(r.x.s.name)} · ${A.esc(r.kd)} <span class="muted" style="font-size:13px;font-weight:500">${r.ds.length}일</span></h3><p class="muted">${d.canEdit ? '수정할 날짜를 누르세요.' : '날짜를 누르면 내용이 보입니다.'}</p><div class="lvlgd">${r.ds.map((e, j) => `<button type="button" data-lgd="${j}">${mdw(e.d)}</button>`).join('')}</div><div class="acts"><button data-n>닫기</button></div>`, (bg, close) => {
        A.$('[data-n]', bg).onclick = close; A.$$('[data-lgd]', bg).forEach(b => (b.onclick = () => { close(); leaveModal({ edit: r.ds[+b.dataset.lgd].l }); })); }); }));
    A.$$('.lvcal2 [data-l]').forEach(el => (el.onclick = ev => { ev.stopPropagation(); const l = d.leaves.find(x => x.id === el.dataset.l); if (l) leaveModal({ edit: l }); }));
    A.$$('.lvcal2 [data-u]').forEach(el => (el.onclick = ev => { ev.stopPropagation(); const [sd, sid] = el.dataset.u.split('|'); if (conv[el.dataset.u]) return altInfo(conv[el.dataset.u]); A.toast((staffById(sid) || {}).name + ' : ' + mdw(sd) + ' 토요근무 → ' + mdw(el.closest('[data-d]').dataset.d) + ' 대체휴무'); }));
    A.$$('.lvcal2 [data-sw].lvx').forEach(el => (el.onclick = ev => { ev.stopPropagation(); altInfo(conv[el.dataset.sw]); }));
    A.$$('.lvcal2 [data-ov]').forEach(el => (el.onclick = ev => { ev.stopPropagation(); overModal(el.dataset.ov, pf); }));
    A.$$('.lvcal2 [data-sat]').forEach(el => (el.onclick = () => satList(el.dataset.sat, pf)));
    A.$$('[data-gt]').forEach(b => (b.onclick = () => { L.tab = b.dataset.gt; draw(); }));
    A.$$('[data-sp]').forEach(b => (b.onclick = () => { L.part = b.dataset.sp; drawCal(); }));
    if (own) bindMine();
    if (d.canEdit || (own && myStaff())) bindDrag(d.canEdit ? (a, b) => leaveModal({ d1: a, d2: b }) : (a, b) => requestModal({ d1: a, d2: b }));
    if (d.canEdit && !own) bindDnd();
    // v28.18 : 토요근무 ↔ 대체휴무 같은 사람 강조 (마우스를 올리면 짝이 진한 테두리)
    const cal = A.$('.lvcal2');
    if (cal && !cal._pair) {
      cal._pair = true;
      const key = el => el.dataset.sw || el.dataset.u || '';
      cal.addEventListener('mouseover', e => { const el = e.target.closest('[data-sw],[data-u]'); if (!el) return; const k = key(el); A.$$('[data-sw],[data-u]', cal).forEach(x => x.classList.toggle('pair', key(x) === k)); });
      cal.addEventListener('mouseleave', () => A.$$('.pair', cal).forEach(x => x.classList.remove('pair')));
      cal.addEventListener('mouseout', e => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('[data-sw],[data-u]')) A.$$('.pair', cal).forEach(x => x.classList.remove('pair')); });
    }
  }
  // v36.53 : 본인이 신청한 날을 옮길 때 한 번 확인 (이름 · 신청한 날 · 사유 → 옮길 날)
  const askMove = (name, from, to, reason, sub, od) => A.confirmBox(`<div class="mv8"><div class="nm">${A.esc(name)}</div><div class="dt">연차 요청 <b>${from}</b><i>→</i><b class="to">${to}</b></div>${od ? `<div class="sb">처음 신청한 날 ${od}</div>` : ''}${sub ? `<div class="sb">${sub}</div>` : ''}${reason ? `<div class="rs">${A.esc(reason)}</div>` : ''}<div class="q">날짜 이동할까요?</div></div>`, '이동', '취소');
  // v28.3 : 이름을 끌어 옮기기 (확정 권한자) — 연차 날짜 · 대체휴무 날짜 · 토요근무 토요일
  function bindDnd() {
    const d = D(), H = L.ix.H, cal = A.$('.lvcal2'); if (!cal) return;
    const isW = x => LC.isWork(x, H), open = x => !isClosed(LC.ymOf(x));
    const wdays = l => { let n = 0; for (let t = l.d1; t <= l.d2; t = LC.addDays(t, 1)) if (isW(t)) n++; return Math.max(1, n); };
    const span = (a, n) => { let t = a, k = 1; while (k < n) { t = LC.addDays(t, 1); if (isW(t)) k++; } return t; };
    const altIn = (w, x) => x >= LC.addDays(w, -5) && x <= LC.addDays(w, 6) && isW(x) && open(x);     // 그 주 월~금 + 다음 주 월~금
    const hasLeave = (sid, a, b, skip) => d.leaves.some(l => l.s === sid && l.id !== skip && !l.h && l.d1 <= b && l.d2 >= a);
    const nm = sid => (staffById(sid) || {}).name || '';
    A.$$('[data-l]:not(.sp9)', cal).forEach(el => { const l = d.leaves.find(z => z.id === el.dataset.l); if (l && open(l.d1) && open(l.d2)) el.draggable = true; });
    A.$$('[data-u],[data-sw]', cal).forEach(el => { if (open((el.dataset.u || el.dataset.sw).split('|')[0])) el.draggable = true; });
    const cells = A.$$('.lvd2[data-d], .lvd2[data-sat]', cal);
    let src = null;
    const okAt = c => {                                         // 이 칸에 놓을 수 있나
      if (!src) return false;
      const x = c.dataset.d, w2 = c.dataset.sat;
      if (src.k === 'l' && w2) return !src.l.h && !src.l.t && !LC.leaveKind(src.l) && !isPend(src.l) && satCands(src.day).includes(w2);   // v28.32 : 토요일 칸 = 토요 대체
      if (src.k==='l' && src.l.st==='대체') return false;
      if (src.cv) return !!x && x !== src.cv.d1 && altIn(src.w, x) && open(src.cv.d1) && !hasLeave(src.s, x, x, src.cv.id) && !(d.duty || []).some(u => u.s === src.s && u.a === x);   // v36.53 : 토요 대체된 연차 = 쉬는 날만 옮기기
      if (src.k === 'l') { if (!x || x === src.l.d1 || !isW(x) || !open(x)) return false; const e = src.l.h ? x : span(x, src.n); return open(e) && !hasLeave(src.l.s, x, e, src.l.id); }
      if (src.k === 'a') return !!x && x !== src.a && altIn(src.w, x) && !hasLeave(src.s, x, x);
      if (src.k === 's') { if (x) return altIn(src.w, x) && !hasLeave(src.s, x, x);
        return !!w2 && w2 !== src.w && open(w2) && !H[w2] && !(L.ix.duty[w2] || []).some(u => u.s === src.s); }
      return false;
    };
    cal.addEventListener('dragstart', ev => {
      const el = ev.target.closest('[draggable=true]'); if (!el) return;
      if (el.dataset.l) { const l = d.leaves.find(z => z.id === el.dataset.l), dc = el.closest('[data-d]'); src = { k: 'l', l, n: wdays(l), day: dc ? dc.dataset.d : l.d1 }; }
      else if (el.dataset.u) { const [w, s] = el.dataset.u.split('|'), u = (L.ix.duty[w] || []).find(z => z.s === s); src = { k: 'a', w, s, a: u && u.a }; }
      else { const [w, s] = el.dataset.sw.split('|'), u = (L.ix.duty[w] || []).find(z => z.s === s); src = { k: 's', w, s, a: u && u.a }; }
      if (src.k !== 'l') src.cv = convertedFor(src.s, src.w) || null;
      const fixed = src.k==='l' && src.l.st==='대체';
      if (fixed) { ev.preventDefault();src=null;blockedAlt();return; }
      try { ev.dataTransfer.setData('text/plain', el.textContent); ev.dataTransfer.effectAllowed = 'move'; } catch (e) { }
      cells.forEach(c => c.classList.toggle('dropok', okAt(c))); cal.classList.add('dnd');
    });
    cal.addEventListener('dragend', () => { src = null; cal.classList.remove('dnd'); cells.forEach(c => c.classList.remove('dropok', 'dropon')); });
    cells.forEach(c => {
      c.addEventListener('dragover', ev => { if (c.classList.contains('dropok')) { ev.preventDefault(); c.classList.add('dropon'); } });
      c.addEventListener('dragleave', () => c.classList.remove('dropon'));
      c.addEventListener('drop', async ev => {
        ev.preventDefault(); const S0 = src; if (!S0 || !c.classList.contains('dropok')) return;
        const x = c.dataset.d, w2 = c.dataset.sat;
        try {
          if (S0.k === 'l' && w2) { cells.forEach(z => z.classList.remove('dropok', 'dropon')); await convertLeave(S0.l, S0.day, w2); return; }
          cells.forEach(z => z.classList.remove('dropok', 'dropon'));
          if (S0.cv) {                                          // v36.53 : 신청한 연차 → 토요 대체된 사람의 쉬는 날
            const l = S0.cv, from = l.d1;
            if (!(await askMove(nm(l.s), mdw(from), mdw(x), l.r, `${mdw(l.as)} 토요근무의 대체휴무입니다. 토요근무는 그대로입니다.`, l.od ? rg9(l.od, l.oe) : ''))) return;
            const mv = async (a, b) => { await A.api('lvSatAlt', { id: l.id, day: a, moveTo: b }); await load(L.year, true); reindex(); if (L.tab === 'cal') drawCal(); };
            await mv(from, x); undoBar(`${A.esc(nm(l.s))} ${md(from)} → <b>${md(x)}</b>`, () => mv(x, from)); return;
          }
          if (S0.k === 'l') {
            const e0 = S0.l.h ? x : span(x, S0.n), rg = (a, b) => mdw(a) + (b !== a ? '~' + mdw(b) : '');
            if (!(await askMove(nm(S0.l.s), rg(S0.l.d1, S0.l.d2) + (S0.l.h ? ' ' + S0.l.h : ''), rg(x, e0), S0.l.r, '', S0.l.od ? rg9(S0.l.od, S0.l.oe) : ''))) return;
            const l = S0.l, o = { d1: l.d1, d2: l.d2 }, e = l.h ? x : span(x, S0.n);
            const mv = async (a, b) => { const r = await A.api('lvSaveLeave', { id: l.id, staffId: l.s, d1: a, d2: b, half: l.h || '', reason: l.r || '', train: !!l.t, ...(l.k!=null?{category:l.k}:{}) });
              d.leaves = d.leaves.filter(z => z.id !== l.id).concat(r.leaves); reindex(); if (L.tab === 'cal') drawCal(); };
            await mv(x, e);
            undoBar(`${A.esc(nm(l.s))} ${md(o.d1)}${o.d2 !== o.d1 ? '~' + md(o.d2) : ''} → <b>${md(x)}${e !== x ? '~' + md(e) : ''}</b>`, () => mv(o.d1, o.d2));
          } else if (x) {                                       // 대체휴무 날짜 정하기 / 바꾸기
            const setAlt = async v => { const u = (d.duty || []).find(z => z.d === S0.w && z.s === S0.s); if (!u) throw new Error('토요근무 기록이 없습니다'); u.a = v || null; reindex();
              await A.api('lvSetDuty', { days: [{ d: S0.w, list: (L.ix.duty[S0.w] || []).map(z => ({ s: z.s, a: z.a || '' })) }] }); if (L.tab === 'cal') drawCal(); };
            await setAlt(x);
            undoBar(`${A.esc(nm(S0.s))} ${md(S0.w)} 토요근무 대체휴무 ${S0.a ? md(S0.a) + ' → ' : ''}<b>${md(x)}</b>`, () => setAlt(S0.a));
          } else if (w2) {                                      // 토요근무 다른 토요일로
            const mvSat = async (from, to, alt) => { const lf = (L.ix.duty[from] || []).filter(z => z.s !== S0.s), lt = (L.ix.duty[to] || []).filter(z => z.s !== S0.s);
              d.duty = d.duty.filter(z => !((z.d === from || z.d === to) && z.s === S0.s)).concat([{ d: to, s: S0.s, o: lt.length, a: alt || null }]); reindex();
              await A.api('lvSetDuty', { days: [{ d: from, list: lf.map(z => ({ s: z.s, a: z.a || '' })) }, { d: to, list: (L.ix.duty[to] || []).map(z => ({ s: z.s, a: z.a || '' })) }] }); if (L.tab === 'cal') drawCal(); };
            await mvSat(S0.w, w2, null);
            undoBar(`${A.esc(nm(S0.s))} 토요근무 ${md(S0.w)} → <b>${md(w2)}</b>${S0.a ? ' (대체휴무는 다시 정하세요)' : ''}`, () => mvSat(w2, S0.w, S0.a));
          }
        } catch (e) { A.toast(e.message, true); await load(L.year, true); reindex(); if (L.tab === 'cal') drawCal(); }
      });
    });
  }

  // ------------------------------------------------------------ v28.32 : 연차 → 토요근무 대체 (연차일 = 대체휴무) · 되돌리기
  const fixedOf = w => (D().leaves || []).filter(l => l.st === '대체' && l.as === w).map(l => l.s);   // v28.34 : 그 토요일 고정 인원 (연차 → 토요 대체)
  // 한 주 빈자리 채우기 : keep 은 그대로 두고 남은 칸만 규칙대로 뽑음 (대체휴무 날짜는 유지)
  async function fillWeek(w, keep) {
    const d = D(), ym = LC.ymOf(w), weeks = batchDates(ym).includes(w) ? batchDates(ym) : [w];
    const roster = d.staff.filter(x => x.roster), old = {}; (L.ix.duty[w] || []).forEach(u => (old[u.s] = u.a));
    const as = LC.makeAssigner({ roster, slots: kv().slots || [], weeks, lists: Object.fromEntries(weeks.map(x => [x, x === w ? keep : (L.ix.duty[x] || []).map(u => u.s)])), score: cumScore(weeks) });
    const r = as.assignOne(w, keep);
    d.duty = d.duty.filter(u => u.d !== w).concat(as.lists[w].map((id, i) => ({ d: w, s: id, o: i, a: old[id] || null }))); reindex();
    await A.api('lvSetDuty', { days: [{ d: w, list: (L.ix.duty[w] || []).map(u => ({ s: u.s, a: u.a || '' })) }] });
    return { added: as.lists[w].filter(id => !keep.includes(id)), short: r.short };
  }
  const convMap = () => { const m = {}; (D().leaves || []).forEach(l => { if (l.st === '대체' && l.as) m[l.as + '|' + l.s] = l; }); return m; };
  const open1 = l => !isClosed(LC.ymOf(l.d1)) && !isClosed(LC.ymOf(l.d2));
  // 그 날을 대체휴무로 할 수 있는 토요일 (토요일 -5일 ~ +8일 · 공휴일 · 마감 달 빼고) : 전 주 토요일이 먼저
  function satCands(day) {
    const H = L.ix.H, out = [];
    for (let k = -8; k <= 5; k++) { const t = LC.addDays(day, k); if (LC.dow(t) === 6 && !H[t] && !isClosed(LC.ymOf(t))) out.push(t); }
    return out.sort((a, b) => (a < day) === (b < day) ? (a < b ? 1 : -1) : a < day ? -1 : 1);
  }
  const satN = t => (L.ix.duty[t] || []).length;
  async function convertLeave(l, day, sat) {
    const s = staffById(l.s) || {}, on = (L.ix.duty[sat] || []).some(u => u.s === l.s);
    const msg = `<b>${A.esc(s.name || '')}</b> ${mdw(day)} 연차를<br><b>${mdw(sat)} 토요근무</b>로 바꾸고, ${mdw(day)}은 <b>대체휴무</b>로 합니다.<br>`
      + (on ? `<span class="muted">이미 ${md(sat)} 토요근무자라 대체휴무 날짜만 ${md(day)}로 바뀝니다.</span>` : `<span class="muted">${md(sat)} 토요근무 ${satN(sat)}명 → ${satN(sat) + 1}명</span>`)
      + (l.d1 !== l.d2 ? `<br><span class="muted">여러 날 연차라 ${md(day)} 하루만 바뀌고 나머지는 연차로 남습니다.</span>` : '')
      + '<br><span class="muted">연차 기록은 "토요 대체"로 남고, 언제든 원래 연차로 되돌릴 수 있습니다.</span>';
    if (!(await A.confirmBox(msg, '토요 대체'))) return false;
    try { await A.api('lvSatAlt', { id: l.id, day, sat }); await load(L.year, true); A.toast(s.name + ' ' + md(day) + ' 연차 → ' + md(sat) + ' 토요 대체'); }
    catch (e) { A.toast(e.message, true); return false; }
    // v28.34 : 한 달 한 번 — 같은 달 다른 토요일에도 근무가 있으면 빼고 그 자리를 다시 채울지
    const other = (D().duty || []).filter(u => u.s === l.s && u.d !== sat && LC.ymOf(u.d) === LC.ymOf(sat) && !fixedOf(u.d).includes(l.s) && !isClosed(LC.ymOf(u.d)));
    for (const u of other) {
      if (!(await A.confirmBox(`<b>${A.esc(s.name || '')}</b>은(는) 같은 달 <b>${mdw(u.d)}</b>에도 토요근무가 있습니다.<br>한 달 한 번이 되도록 <b>${md(u.d)}에서 빼고, 그 자리는 규칙대로 다른 사람으로 채울까요?</b><br><span class="muted">${md(u.d)} 인원 수는 그대로 유지됩니다.</span>`, '빼고 채우기', '그대로 두기'))) continue;
      try { const r = await fillWeek(u.d, (L.ix.duty[u.d] || []).map(x => x.s).filter(id => id !== l.s));
        A.toast(md(u.d) + ' : ' + s.name + ' 빠짐' + (r.added.length ? ' → ' + r.added.map(id => (staffById(id) || {}).name).join(', ') + ' 채움' : ' (채울 사람 없음)'), !r.added.length); }
      catch (e) { A.toast(e.message, true); await load(L.year, true); }
    }
    draw(); return true;
  }
  function satPick(l) {                                                  // [토요근무로 대체] : 날짜 · 토요일 고르기
    const H = L.ix.H, days = []; for (let t = l.d1; t <= l.d2; t = LC.addDays(t, 1)) if (LC.isWork(t, H) && !isClosed(LC.ymOf(t))) days.push(t);
    if (!days.length) return A.toast('바꿀 수 있는 날이 없습니다', true);
    const s = staffById(l.s) || {};
    A.modal(`<h3>↺ 토요근무로 대체 · ${A.esc(s.name || '')}</h3>
      ${days.length > 1 ? `<div class="fld"><label>바꿀 날 (연차 → 대체휴무)</label><select id="spd">${days.map(t => `<option value="${t}">${mdw(t)}</option>`).join('')}</select></div>` : `<div class="lvinfo"><b>${mdw(days[0])}</b> 연차 → 대체휴무</div>`}
      <div class="fld"><label>토요근무할 토요일</label><div id="sps" class="spsat"></div></div>
      <div class="acts"><button data-n>닫기</button></div>`, (bg, close) => {
      const dsel = () => (A.$('#spd', bg) ? A.$('#spd', bg).value : days[0]);
      const draw2 = () => { const c = satCands(dsel()); A.$('#sps', bg).innerHTML = c.map((t, i) => `<button class="${i === 0 ? 'primary' : ''}" data-st="${t}">${mdw(t)}${t < dsel() ? ' (전 주)' : ' (다음)'} · 지금 ${satN(t)}명${(L.ix.duty[t] || []).some(u => u.s === l.s) ? ' · 이미 근무자' : ''}</button>`).join('') || '<span class="muted">고를 수 있는 토요일이 없습니다 (마감 · 공휴일)</span>';
        A.$$('[data-st]', bg).forEach(b => (b.onclick = async () => { if (await convertLeave(l, dsel(), b.dataset.st)) close(); })); };
      if (A.$('#spd', bg)) A.$('#spd', bg).onchange = draw2; draw2();
      A.$('[data-n]', bg).onclick = close;
    }, 'md');
  }
  function overModal(day, pf) {                                          // 상한 넘은 날 : 그날 연차자 → 토요 대체
    const c = LC.dayCell(L.ix, day), cap = capOf(day), cands = satCands(day), sat0 = cands[0];
    const list = c.lv.filter(x => pf(x.s) && !x.l.h && !x.l.t && !LC.leaveKind(x.l) && !isPend(x.l) && open1(x.l));   // 경조 · 병가는 연차가 아니라 제외
    A.modal(`<h3>${mdw(day)} 휴무 ${c.off}${cap ? '/' + cap : ''} <span class="muted" style="font-size:13px;font-weight:500">상한보다 ${Math.max(0, c.off - cap)}명 많음</span></h3>
      <div class="muted" style="margin-bottom:8px">연차자를 토요근무로 돌리면 ${md(day)}은 대체휴무가 되어 연차 일수에서 빠집니다.${sat0 ? ` 기본 = <b>${mdw(sat0)}</b> (지금 ${satN(sat0)}명)` : ''}</div>
      ${sat0 ? '' : '<div class="banner warn" style="margin-bottom:8px">이 날은 고를 수 있는 토요일이 없습니다 (대체휴무는 토요일 -5일 ~ +8일 · 공휴일 · 마감된 달 제외)</div>'}
      <table class="list"><thead><tr><th>이름</th><th>그룹</th><th>사유</th><th></th></tr></thead><tbody>
      ${list.map(x => `<tr><td><b>${A.esc(x.s.name)}</b></td><td>${A.gdot(x.s.grp || '')}</td><td class="muted">${A.esc(x.l.r || '')}</td><td style="white-space:nowrap">${cands.slice(0, 2).map((t, i) => `<button class="sm${i === 0 ? ' primary' : ''}" data-cv="${x.l.id}|${t}">${md(t)} 토요 대체</button>`).join(' ')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted" style="padding:14px">바꿀 수 있는 연차가 없습니다 (반차 · 훈련 · 경조 · 병가 · 확인 전 신청 제외)</td></tr>'}</tbody></table>
      <div class="acts"><button data-n>닫기</button></div>`, (bg, close) => {
      A.$('[data-n]', bg).onclick = close;
      A.$$('[data-cv]', bg).forEach(b => (b.onclick = async () => { const [id, t] = b.dataset.cv.split('|'), l = D().leaves.find(z => z.id === id); if (l && await convertLeave(l, day, t)) { close(); if (LC.dayCell(L.ix, day).off > cap) overModal(day, pf); } }));
    }, 'otm');
  }
  function altInfo(l) {                                                  // 토요 대체된 연차 보기 · 되돌리기
    const d = D(), s = staffById(l.s) || {}, can = d.canEdit && open1(l) && !isClosed(LC.ymOf(l.as)), past = l.as < A.S.today;
    A.modal(`<h3>${A.esc(s.name || '')} <span class="lst alt">토요 대체</span></h3>${ctrLine(l.s, l.d1)}
      <div class="lvinfo" style="line-height:1.8"><b>${mdw(l.d1)}</b> 연차 신청 → <b>${mdw(l.as)} 토요근무</b> · <b>${mdw(l.d1)} 대체휴무</b></div>
      ${d.all || (myStaff() && myStaff().id === l.s) ? `<div style="margin:8px 0 2px" class="muted">원래 사유</div><div class="lvrt8">${A.esc(l.r || '-')}</div>` : ''}
      <div class="muted" style="margin-top:10px;font-size:12.5px">바꾼 사람 ${A.esc(l.ab || '-')} · ${A.esc((l.aa || '').slice(0, 16))}${l.rb ? ' · 신청 ' + A.esc(l.rb) : ''}</div>
      <div class="acts" style="justify-content:space-between"><div>${can ? '<button class="danger" data-ub>원래 연차로 되돌리기</button>' : ''}</div><button data-n>닫기</button></div>`, (bg, close) => {
      A.$('[data-n]', bg).onclick = close;
      if (A.$('[data-ub]', bg)) A.$('[data-ub]', bg).onclick = async () => {
        if (!(await A.confirmBox(`<b>${A.esc(s.name || '')}</b> ${mdw(l.d1)}을 다시 <b>연차</b>로 되돌립니다.<br>${mdw(l.as)} 토요근무에서 빠지고(원래 토요근무자였으면 대체휴무만 원래대로), 연차 일수에 다시 들어갑니다.` + (past ? `<br><b style="color:var(--red)">⚠ ${md(l.as)}은 이미 지난 토요일입니다. 실제로 근무했는지 확인하세요.</b>` : ''), '되돌리기'))) return;
        try { await A.api('lvSatUndo', { id: l.id }); close(); await load(L.year, true); draw(); A.toast('원래 연차로 되돌렸습니다'); } catch (e) { A.toast(e.message, true); }
      };
    }, 'md');
  }
  function undoBar(msg, undo) {
    let b = document.getElementById('lvundo'); if (b) b.remove();
    b = document.createElement('div'); b.id = 'lvundo'; b.innerHTML = `<span>✓ ${msg}</span><button>되돌리기</button>`; document.body.appendChild(b);
    const t = setTimeout(() => b.remove(), 9000);
    b.querySelector('button').onclick = async () => { clearTimeout(t); b.remove();
      try { await undo(); A.toast('되돌렸습니다'); } catch (e) { A.toast(e.message, true); await load(L.year, true); reindex(); if (L.tab === 'cal') drawCal(); } };
  }
  // v36.57 : 달력 위 한눈 요약 (아래 통계 4칸을 두 줄로) — 이 달 연차 · 그룹별 · 토요일별 · 상한 넘은 날 / 장기휴무
  function calTop(pf, LTR, runOf, wkv) {
    const d = window.AttendanceCore.currentView(D()), ym = L.ym, H = L.calIx.H, f = LC.monthFirst(ym), last = LC.monthLast(ym), c = L.counts || {}, fmt = n => String(Math.round(n * 10) / 10);
    const inM = d.leaves.filter(l => l.d2 >= f && l.d1 <= last && staffById(l.s) && !isPend(l) && !LC.leaveKind(l)), days = a => a.reduce((n, l) => n + LC.leaveDays(l, H, f, last), 0);
    const sats = LC.monthSaturdays(ym).filter(x => !H[x]).map(sd => { const u = sat8(sd, pf); return { sd, n: u.length, un: u.filter(x => x.k === 'un').length }; }), un = sats.reduce((a, x) => a + x.un, 0);
    const wd = []; for (let x = f; x <= last; x = LC.addDays(x, 1)) if (LC.isWork(x, H)) { const cell = LC.dayCell(L.calIx, x), cap = capOf(x); wd.push({ x, n: cell.off, cap, o: cap && cell.off > cap }); }
    const ov = wd.filter(x => x.o), top = wd.slice().sort((a, b) => b.n - a.n)[0];
    const G = {}; LTR.forEach((r, k) => { const o = runOf(r.ds[0].l, r.ds[0].d); if (!o || o.n < 5) return; (G[r.kd] = G[r.kd] || []).push({ k, n: r.x.s.name, t: ((A1, B1) => !A1 && !B1 ? '' : (A1 ? md(o.a) : '') + '~' + (B1 ? md(o.b) : ''))(wd.some(x => x.x < o.a), wd.some(x => x.x > o.b)) }); });
    const care = (D().care || []).filter(x => x.d1 <= last && x.d2 >= f).map(x => staffById(x.s)).filter((x, i, a) => x && a.indexOf(x) === i && pf(x)).sort((a, b) => orgCmp(a, b));   // v37.99 : 인원 명단과 업무배정 장기휴무 양쪽에 있는 사람 = 한 번만
    const todo = d.canEdit && c.swaps ? `<span class="o">바꾸기 요청 <b>${c.swaps}</b></span>` : '';
    const lg = [care.length ? `<span><i>육아</i>${care.map(x => A.esc(x.name)).join(' · ')}</span>` : ''].concat(Object.entries(G).map(([kd, a]) => `<span><i>${A.esc(kd)}</i>${a.map(x => `<a data-lg="${x.k}">${A.esc(x.n)}${x.t ? `<small>${x.t}</small>` : ''}</a>`).join(' · ')}</span>`)).filter(Boolean);
    return `<div class="tp9"><div><span class="h">${+ym.slice(5)}월 연차 <b>${fmt(days(inM.filter(l => pf(staffById(l.s)))))}</b>일</span><span class="g">${PARTS.map(p => { const n = days(inM.filter(l => partOf(staffById(l.s).grp) === p)); return `<span>${A.gdot(p)} <b>${fmt(n)}</b></span>`; }).join('')}</span>
      <span class="h">토요근무</span><span class="g">${sats.map(x => `<span>${md(x.sd)} <b>${x.n}</b>명</span>`).join('')}</span>${un ? `<span class="o">미정 <b>${un}</b>명</span>` : '<span class="k">미정 없음</span>'}${todo}
      ${L.part ? '' : ov.length ? `<span class="r" title="${ov.map(x => md(x.x) + ' ' + x.n + '/' + x.cap).join('  ')}">상한 넘은 날 <b>${ov.length}</b>일</span><span class="m">최다 ${md(top.x)} ${top.n}명</span>` : '<span class="k">상한 넘은 날 없음</span>'}</div>
      ${lg.length ? `<div class="lg"><span class="h">장기휴무</span>${lg.join('')}</div>` : ''}</div>`;
  }
  // 달력 아래 요약 (관리자·매니저) : 파트 버튼을 누르면 그 파트 기준
  function calSummary(pf) {
    const d = window.AttendanceCore.currentView(D()), ym = L.ym, H = L.calIx.H, f = LC.monthFirst(ym), last = LC.monthLast(ym), c = L.counts || {};
    const inM = d.leaves.filter(l => l.d2 >= f && l.d1 <= last && staffById(l.s));
    const mine = inM.filter(l => pf(staffById(l.s)));
    const days = list => list.filter(l => !LC.leaveKind(l)).reduce((a, l) => a + LC.leaveDays(l, H, f, last), 0);   // v28.21 : 출산 · 경조 제외
    const fmt = n => String(Math.round(n * 10) / 10);
    const ok = mine.filter(l => !isPend(l)), req = mine.filter(l => stOf(l) === '신청'), mg = mine.filter(l => stOf(l) === '파트확인');
    // ② 파트별 (확정 기준)
    const byP = PARTS.map(p => [p, days(inM.filter(l => !isPend(l) && partOf(staffById(l.s).grp) === p))]);
    const mx = Math.max(1, ...byP.map(x => x[1]));
    // ③ 토요근무
    const sats = LC.monthSaturdays(ym).map(sd => { const u = (L.calIx.duty[sd] || []).filter(x => pf(staffById(x.s))); return { sd, n: u.length, noAlt: sat8(sd, pf).filter(x => x.k === 'un').length }; });
    const noAlt = sats.reduce((a, x) => a + x.noAlt, 0);
    // ④ 주의할 날
    const wd = []; for (let x = f; x <= last; x = LC.addDays(x, 1)) if (LC.isWork(x, H)) {
      const cell = LC.dayCell(L.calIx, x), n = cell.lv.filter(y => pf(y.s)).length + cell.al.filter(y => pf(y.s)).length, cap = L.part ? 0 : capOf(x);
      wd.push({ x, n, over: cap && cell.off > cap, cap });
    }
    const over = wd.filter(x => x.over), top = wd.slice().sort((a, b) => b.n - a.n || LC.ko(a.x, b.x)).filter(x => x.n).slice(0, 3);
    // ⑤ 처리할 것
    const todo = [];
    if (d.canEdit && c.confirmWait) todo.push(`<button data-gt="cal" class="sm">확정 대기 <b>${c.confirmWait}</b>건 →</button>`);
    if (d.canEdit && c.swaps) todo.push(`<button data-gt="cal" class="sm">토요 바꾸기 요청 <b>${c.swaps}</b>건 →</button>`);
    if (c.partWait) todo.push(`<button data-gt="cal" class="sm">우리 파트 확인 전 <b>${c.partWait}</b>건 →</button>`);
    const ttl = (t, sub) => `<div class="st">${t}${sub ? `<span class="muted">${sub}</span>` : ''}</div>`;
    // v31.13 : 요약 4칸 간결하게 (처리할 것 = 첫 칸 아래 · 상한 넘은 날 = 작은 칩)
    return `<div class="lvsum lvs3">
      <div class="card">${ttl(ymLab(ym) + ' 연차', L.part ? A.esc(L.part) : '전체')}
        <div class="big"><b>${fmt(days(ok))}</b>일 <span class="muted">확정 ${ok.length}건</span></div>
        ${req.length + mg.length ? `<div class="chips"><span class="lv req">신청중 <b>${req.length + mg.length}</b></span></div>` : ''}
        <div class="todo3">${todo.length ? `<div class="todo2">${todo.join('')}</div>` : '<span class="okl">✓ 처리할 것 없음</span>'}${isClosed(ym) ? '<span class="muted">🔒 최종확인됨</span>' : ''}</div></div>
      <div class="card">${ttl('파트별 사용', '확정 · 일')}
        <div class="pbars">${byP.map(([p, n]) => `<div class="pbar${L.part === p ? ' on' : ''}" data-sp="${L.part === p ? '' : p}" title="누르면 ${L.part === p ? '전체' : p} 보기"><span>${p}</span><i><em style="width:${n / mx * 100}%"></em></i><b>${fmt(n)}</b></div>`).join('')}</div></div>
      <div class="card">${ttl('토요근무', noAlt ? `<span class="warnt">대체 미정 ${noAlt}명</span>` : '✓ 대체 모두 정함')}
        ${sats.map(x => `<div class="row"><span class="sw ${satColor(x.sd)}">${mdw(x.sd)}</span><span><b>${x.n}</b>명</span>${x.noAlt ? `<span class="nalt">미정 ${x.noAlt}</span>` : ''}</div>`).join('') || '<div class="muted">토요일 없음</div>'}</div>
      <div class="card">${ttl(L.part ? '휴무 많은 날' : '상한 넘은 날', L.part ? '' : over.length ? over.length + '일' : '')}
        ${L.part ? '' : over.length ? `<div class="ovs">${over.map(x => `<span class="lvov">${md(x.x)}<b>${x.n}/${x.cap}</b></span>`).join('')}</div>` : '<span class="okl">✓ 상한 넘는 날 없음</span>'}
        ${top.length ? `<div class="topl"><span class="muted">휴무 많은 날</span>${top.map(x => `<b>${md(x.x)}</b> ${x.n}명`).join(' · ')}</div>` : ''}</div>
    </div>`;
  }
  // 토요일 명단 (달력에서 토요일을 누르면)
  function satList(sd, pf) {
    const d = D(), list = (L.ix.duty[sd] || []).map(u => ({ u, s: staffById(u.s) })).filter(x => x.s && pf(x.s));
    const by = {}; list.forEach(x => { const p = partOf(x.s.grp) || '기타'; (by[p] = by[p] || []).push(x); });
    A.modal(`<h3>${mdw(sd)} 토요근무 ${list.length}명</h3>
      ${list.length ? Object.keys(by).map(p => `<div class="satg"><b>${A.esc(p)}</b><div class="rw">${by[p].map(x => `<span class="sw al${myStaff() && x.s.id === myStaff().id ? ' me' : ''}" title="${x.u.a ? '대체휴무 ' + md(x.u.a) : '대체휴무 미정'}">${A.esc(x.s.name)}${x.u.a ? ' <i>' + md(x.u.a) + '</i>' : ''}</span>`).join('')}</div></div>`).join('') : '<div class="muted" style="padding:10px 0">배정된 인원이 없습니다</div>'}
      <div class="muted" style="font-size:12px;margin-top:6px">이름 옆 날짜 = 대체휴무일</div>
      <div class="acts">${d.canEdit ? '<button data-go>토요근무 탭에서 고치기</button>' : ''}<button class="primary" data-n>닫기</button></div>`, (bg, close) => {
      A.$('[data-n]', bg).onclick = close;
      if (A.$('[data-go]', bg)) A.$('[data-go]', bg).onclick = () => { close(); L.tab = 'sat'; L.satFocus = sd; draw(); };
    }, 'md');
  }
  function bindDrag(open) {
    const cells = A.$$('.lvcal2 .lvd2[data-d]');
    const paint = () => { const [a, b] = L.drag ? [L.drag.a, L.drag.b].sort() : ['', '']; cells.forEach(c => c.classList.toggle('selc', !!L.drag && c.dataset.d >= a && c.dataset.d <= b)); };
    cells.forEach(c => {
      c.onmousedown = ev => { if (ev.button !== 0 || ev.target.closest('[data-l],[data-u],[data-ov]')) return; ev.preventDefault(); L.drag = { a: c.dataset.d, b: c.dataset.d }; paint(); };
      c.onmouseenter = () => { if (L.drag) { L.drag.b = c.dataset.d; paint(); } };
    });
    document.onmouseup = () => { if (!L.drag) return; const [a, b] = [L.drag.a, L.drag.b].sort(); L.drag = null; paint(); if (A.$('.lvcal2')) open(a, b); };
  }

  // ------------------------------------------------------------ 인원 : 내 신청 내역 · 내 토요근무
  function mineHtml() {
    const d = D(), my = myStaff();
    if (!my) return '<div class="card lvmc"><b>연차 인원표에 이름이 없습니다</b><div class="muted" style="margin-top:6px;line-height:1.6">로그인 이름과 같아야 합니다. 관리자에게 문의하세요.</div></div>';
    const today = A.S.today, from = LC.addDays(today, -40);
    const mine = d.leaves.filter(l => l.s === my.id && l.d2 >= from).sort((a, b) => LC.ko(b.d1, a.d1)).slice(0, 8);
    const duty = (d.duty || []).filter(u => u.s === my.id && u.d >= LC.addDays(today, -7)).sort((a, b) => LC.ko(a.d, b.d)).slice(0, 6);
    const sw = (d.swaps || []).filter(w => w.s === my.id);
    const owners = (d.owners || {})[my.grp] || [];
    return `<div class="card lvmc"><div class="lvmt"><b>내 신청 내역</b><span class="muted">최종확인 전에는 날짜가 바뀔 수 있음</span></div>
      ${mine.length ? mine.map(l => { return `<div class="lvmi"><div class="t"><b>${mdw(l.d1)}${l.d2 !== l.d1 ? ' ~ ' + mdw(l.d2) : ''}${l.h ? ' ' + l.h : ''}</b><span class="muted">${LC.leaveDays(l, L.ix.H)}일</span><span style="flex:1"></span>${tag9(l)}</div>${mv9(l)}
        <div class="r">${A.esc(l.r || '')}</div>${l.st === '대체' ? `<div class="nt">↺ ${mdw(l.as)} 토요근무 · ${mdw(l.d1)} 대체휴무로 바뀜 (연차 아님)</div>` : ''}${l.n ? `<div class="nt">💬 ${A.esc(l.n)}</div>` : ''}${reg9(l) ? '<div class="rg9">✓ 확정됐습니다 · 관리툴에 등록하세요</div>' : ''}${canCx(l) ? `<div class="a"><button data-cx="${l.id}" class="sm">신청 취소</button></div>` : ''}</div>`; }).join('') : '<div class="muted" style="padding:10px 0">최근 신청이 없습니다</div>'}
    </div>
    <div class="card lvmc"><div class="lvmt"><b>내 토요근무</b></div>
      ${duty.length ? duty.map(u => { const w = sw.find(x => x.d === u.d && x.st === '요청'), done = sw.filter(x => x.d === u.d && x.st !== '요청').pop();
        return `<div class="lvmd"><span class="sw ${satColor(u.d)}" style="font-weight:800">${mdw(u.d)}</span><span class="muted">${u.a ? '대체 ' + mdw(u.a) : pay8(u.d).has(my.id) ? '수당근무' : '대체휴무 미정'}</span><span style="flex:1"></span>
          ${w ? `<span class="lst mgr" title="${A.esc(swapText(w))}">요청중</span><button data-wx="${w.id}" class="sm">취소</button>` : isClosed(LC.ymOf(u.d)) ? '<span class="muted">🔒 마감</span>' : u.d >= today ? `<button data-sw="${u.d}" class="sm">바꾸기 요청</button>` : ''}</div>${done && !w ? `<div class="nt">${done.st === '반영' ? '✓ 반영됨' : '✕ 반려'} : ${A.esc(swapText(done))}${done.n ? ' · ' + A.esc(done.n) : ''}</div>` : ''}`; }).join('') : '<div class="muted" style="padding:10px 0">배정된 토요근무가 없습니다</div>'}
    </div>`;
  }
  function drawMine() {                                                  // v28 : 매니저 본인 연차 (사원 화면 오른쪽 칸과 같음)
    body().innerHTML = `<div class="lvmine lvmine2">${mineHtml()}</div>`;
    bindMine();
  }
  function swapText(w) {
    const o = staffById(w.o);
    return w.k === 'move' ? md(w.d) + ' → ' + md(w.to) + ' 로 옮기기' : w.k === 'swap' ? md(w.d) + ' ↔ ' + (o ? o.name : '?') + (w.od ? ' (' + md(w.od) + ')' : '') + ' 맞바꾸기' : md(w.d) + ' 대체휴무 → ' + md(w.to);
  }
  function bindMine() {
    const d = D();
    A.$$('[data-cx]').forEach(b => (b.onclick = async () => {
      const l = d.leaves.find(x => x.id === b.dataset.cx);
      if (!(await A.confirmBox(mdw(l.d1) + (l.d2 !== l.d1 ? ' ~ ' + mdw(l.d2) : '') + ' 신청을 취소할까요?', '신청 취소', '닫기'))) return;
      try { await A.api('lvCancel', { id: l.id }); d.leaves = d.leaves.filter(x => x.id !== l.id); A.toast('신청을 취소했습니다'); refresh(); } catch (e) { A.toast(e.message, true); }
    }));
    A.$$('[data-sw]').forEach(b => (b.onclick = () => swapModal(b.dataset.sw)));
    A.$$('[data-wx]').forEach(b => (b.onclick = async () => {
      if (!(await A.confirmBox('토요근무 바꾸기 요청을 취소할까요?', '요청 취소'))) return;
      try { await A.api('lvSwapCancel', { id: b.dataset.wx }); d.swaps = d.swaps.filter(x => x.id !== b.dataset.wx); A.toast('요청을 취소했습니다'); refresh(); } catch (e) { A.toast(e.message, true); }
    }));
  }

  // ------------------------------------------------------------ 인원 : 연차 신청 창
  function requestModal(o) {
    const d = D(), my = myStaff(); if (!my) return A.toast('연차 인원표에 이름이 없습니다. 관리자에게 문의하세요', true);
    const owners = (d.owners || {})[my.grp] || [];
    A.modal(`<h3>연차 신청 <span class="muted" style="font-size:13px;font-weight:400">${A.esc(my.name)} · ${A.esc(my.grp)}</span></h3>
      <div class="row" style="gap:10px;flex-wrap:nowrap">
        <div class="fld"><label>시작일</label><input type="date" id="rqd1" value="${o.d1}"></div>
        <div class="fld"><label>종료일</label><input type="date" id="rqd2" value="${o.d2}"></div>
      </div>
      <div class="fld"><label>구분</label><div class="segr" id="rqh"><button type="button" data-h="" class="on">종일</button><button type="button" data-h="오전">오전 반차</button><button type="button" data-h="오후">오후 반차</button></div></div>
      <div class="fld"><label for="rqr">사유 (필수)</label><textarea id="rqr" maxlength="200" rows="2" placeholder="상세 사유를 먼저 입력하세요 (기존 열람 권한 유지)"></textarea></div>
      ${categoryField('rqcat')}
      <div id="rqinfo" class="lvinfo"></div>
      <div class="acts"><button data-n>취소</button><button class="primary" data-y>신청</button></div>`, (bg, close) => {
      const $ = s => A.$(s, bg); let half = '';
      const info = () => {
        const d1 = $('#rqd1').value, d2 = $('#rqd2').value;
        const one = d1 && d1 === d2;
        A.$$('#rqh button', bg).forEach(b => { b.disabled = !one && b.dataset.h !== ''; });
        if (!one) { half = ''; A.$$('#rqh button', bg).forEach(b => b.classList.toggle('on', b.dataset.h === '')); }
        if (!d1 || !d2 || d2 < d1) { $('#rqinfo').innerHTML = '<span class="red">기간을 확인하세요</span>'; return; }
        const n = LC.leaveDays({ d1, d2, h: half }, L.ix.H);
        const dup = d.leaves.filter(l => l.s === my.id && l.d1 <= d2 && l.d2 >= d1 && !(half && l.h && l.h !== half && l.d1 === l.d2 && d1 === d2));
        $('#rqinfo').innerHTML = `<b>평일 ${n}일</b>${dup.length ? '<div class="lvw">⚠ 이미 신청·등록된 날짜와 겹칩니다</div>' : ''}<div class="muted" style="margin-top:4px">신청하면 <b>조율 중</b>으로 표시됩니다 · 최종확인이 끝나면 <b>확정</b> · 관리툴 등록은 확정 뒤에 하세요</div>`;
      };
      A.$$('#rqh button', bg).forEach(b => (b.onclick = () => { if (b.disabled) return; half = b.dataset.h; A.$$('#rqh button', bg).forEach(x => x.classList.toggle('on', x === b)); info(); }));
      bindCategory(bg,'rqr','rqcat');
      ['#rqd1', '#rqd2'].forEach(s => ($(s).onchange = () => { if (s === '#rqd1' && $('#rqd2').value < $('#rqd1').value) $('#rqd2').value = $('#rqd1').value; info(); }));
      info(); setTimeout(() => $('#rqr').focus(), 30);
      $('[data-n]').onclick = close;
      $('[data-y]').onclick = async () => {
        const btn = $('[data-y]'); if (btn.disabled) return;
        if (!$('#rqr').value.trim()) { A.toast('사유를 입력하세요',true);$('#rqr').focus();return; }
        if (!categoryReady()) return;
        if ($('#rqd1').value < A.S.today && !(await A.confirmBox('<b>지난 날짜</b>(' + mdw($('#rqd1').value) + ')를 신청합니다. 날짜가 맞나요?', '맞습니다', '다시 볼게요'))) return;
        btn.disabled = true;      // 두 번 눌러도 한 번만
        try {
          const r = await A.api('lvRequest', { d1: $('#rqd1').value, d2: $('#rqd2').value, half, reason: $('#rqr').value.trim(), category: $('#rqcat').value });
          d.leaves = d.leaves.concat(r.leaves); close(); A.toast('신청했습니다 · 조율 중 (최종확인 후 확정)'); refresh();
        } catch (e) { A.toast(e.message, true); btn.disabled = false; }
      };
    }, 'md');
  }

  // ------------------------------------------------------------ 인원 : 토요근무 바꾸기 요청 창
  function swapModal(sd) {
    const d = D(), my = myStaff(), u = (d.duty || []).find(x => x.d === sd && x.s === my.id) || {};
    const sats = []; [-2, -1, 1, 2, 3, 4, 5, 6].forEach(k => { const x = LC.addDays(sd, 7 * k); if (x >= A.S.today && !isClosed(LC.ymOf(x)) && !(d.duty || []).some(z => z.d === x && z.s === my.id)) sats.push(x); });   // 날짜 순 · 이미 근무하는 토요일 빼고
    const alts = []; for (let k = -5; k <= 8; k++) { const x = LC.addDays(sd, k); if (LC.isWork(x, L.ix.H)) alts.push(x); }
    A.modal(`<h3>토요근무 바꾸기 요청</h3>
      <div class="lvinfo">내 토요근무 : <b>${mdw(sd)}</b> · ${u.a ? '대체휴무 ' + mdw(u.a) : '대체휴무 미정'}</div>
      <div class="fld" style="margin-top:10px"><label>어떻게 바꿀까요?</label>
        <label class="swopt"><input type="radio" name="swk" value="move" checked><span>다른 토요일로 옮기기</span><select id="swto">${sats.map(x => `<option value="${x}">${mdw(x)}</option>`).join('')}</select></label>
        <label class="swopt"><input type="radio" name="swk" value="swap"><span>다른 사람과 맞바꾸기</span><input id="swo" list="swnl" placeholder="조율한 사람 이름" style="width:130px"><input type="date" id="swod" title="그 사람 토요일 (있으면)" style="width:140px"></label>
        <label class="swopt"><input type="radio" name="swk" value="alt"><span>대체휴무 날짜만 바꾸기</span><select id="swal">${alts.map(x => `<option value="${x}" ${x === u.a ? 'selected' : ''}>${mdw(x)}</option>`).join('')}</select></label>
      </div>
      <datalist id="swnl">${curList().map(s => `<option value="${A.esc(s.name)}">`).join('')}</datalist>
      <div class="fld"><label>사유 (필수)</label><input id="swr" maxlength="200" placeholder="예) 가족 행사 · 홍길동 님과 조율함"></div>
      <div class="muted" style="font-size:12.5px;line-height:1.6">상대방과 먼저 조율하세요 → <b>관리자에게 바로</b> 전달됩니다. 반영 전에는 기존 근무가 유지됩니다.</div>
      <div class="acts"><button data-n>취소</button><button class="primary" data-y>요청</button></div>`, (bg, close) => {
      const $ = s => A.$(s, bg);
      $('[data-n]').onclick = close;
      $('[data-y]').onclick = async () => {
        const k = (A.$('input[name=swk]:checked', bg) || {}).value;
        const req = { d: sd, kind: k, reason: $('#swr').value.trim() };
        if (!req.reason) { A.toast('사유를 입력하세요 (조율한 사람 등)', true); $('#swr').focus(); return; }
        if (k === 'move') req.to = $('#swto').value;
        if (k === 'alt') req.to = $('#swal').value;
        if (k === 'swap') { req.other = $('#swo').value.trim(); req.otherD = $('#swod').value; }
        const btn = $('[data-y]'); if (btn.disabled) return; btn.disabled = true;
        try { const r = await A.api('lvSwapReq', req); d.swaps = (d.swaps || []).concat(r.swap); close(); A.toast('요청했습니다 · 관리자가 반영하면 달력이 바뀝니다'); refresh(); } catch (e) { A.toast(e.message, true); btn.disabled = false; }
      };
    }, 'md');
  }

  // ------------------------------------------------------------ 연차 보기 · 등록 · 수정 (관리자)
  function leaveModal(o) {
    const d = D(), ed = o.edit, can = d.canEdit;
    if (ed && ed.st === '대체') return altInfo(ed);                      // v28.32
    const S = o.edit ? staffList() : curList();
    if (ed && !can) {                                                   // 보기 전용 (인원·매니저)
      const s = staffById(ed.s) || {}, st = stOf(ed), mine = myStaff() && ed.s === myStaff().id;
      A.modal(`<h3>${A.esc(s.name || '')} <span class="muted" style="font-size:13px;font-weight:400">${A.esc(s.grp || '')}</span></h3>
        <div class="lvinfo"><b>${mdw(ed.d1)}${ed.d2 !== ed.d1 ? ' ~ ' + mdw(ed.d2) : ''}</b> · ${LC.leaveDays(ed, L.ix.H)}일${ed.h ? ' (' + ed.h + ' 반차)' : ''}${ed.t ? ' · 훈련' : ''} · ${tag9(ed)}</div>${mv9(ed)}${reg9(ed) && mine ? '<div class="rg9">✓ 확정됐습니다 · 관리툴에 등록하세요</div>' : ''}
        ${d.all || mine ? `<div style="margin:10px 0 4px" class="muted">사유</div><div class="lvrt8">${A.esc(ed.r || '-')}</div>` : ''}
        ${ed.n && (d.all || mine) ? `<div class="nt" style="margin-top:8px">💬 ${A.esc(ed.n)}</div>` : ''}
        ${d.all ? `<div class="muted" style="margin-top:10px;font-size:12px">${ed.rb ? '신청 ' + A.esc(ed.rb) : '입력 ' + A.esc(ed.by || '')}${ed.pb ? ' · 파트 확인 ' + A.esc(ed.pb) : ''}</div>` : ''}
        <div class="acts">${canCx(ed) ? '<button class="danger" data-cx>신청 취소</button>' : ''}<button data-n>닫기</button></div>`, (bg, close) => {
        A.$('[data-n]', bg).onclick = close;
        if (A.$('[data-cx]', bg)) A.$('[data-cx]', bg).onclick = async () => {
          try { await A.api('lvCancel', { id: ed.id }); d.leaves = d.leaves.filter(x => x.id !== ed.id); close(); A.toast('신청을 취소했습니다'); refresh(); } catch (e) { A.toast(e.message, true); }
        };
      }, 'md');
      return;
    }
    const picked = ed ? [ed.s] : [], st = ed ? stOf(ed) : '확정';
    A.modal(`<h3>${ed ? '연차 수정' : '연차 등록'} ${ed && st !== '확정' ? `<span class="lst ${ST[st][0]}">${ST[st][1]}</span>` : ''}</h3>
      ${ed && ed.rb ? `<div class="muted" style="font-size:12.5px;margin:-6px 0 8px">신청 ${A.esc(ed.rb)} · ${A.esc((ed.at || '').slice(5, 16))}${ed.pb ? ' · 파트 확인 ' + A.esc(ed.pb) : ''}</div>` : ''}
      <div class="fld"><label>이름 ${ed ? '' : '<span class="muted">(여러 명 가능 · 이름 입력 후 Enter)</span>'}</label>
        <div class="lvpick" id="lvpk"></div>
        ${ed ? '' : `<input id="lvnm" list="lvnl" placeholder="이름 또는 그룹 (예: 김동, 1그룹)" autocomplete="off"><datalist id="lvnl">${S.map(s => `<option value="${A.esc(s.name)}">${A.esc(s.grp || '')} ${A.esc(s.grade || '')}</option>`).join('')}</datalist>`}</div>
      <div class="row" style="gap:10px;flex-wrap:nowrap">
        <div class="fld"><label>시작일</label><input type="date" id="lvd1" value="${ed ? ed.d1 : o.d1}"></div>
        <div class="fld"><label>종료일</label><input type="date" id="lvd2" value="${ed ? ed.d2 : o.d2}"></div>
        <div class="fld"><label>구분</label><select id="lvh"><option value="">종일</option><option value="오전" ${ed && ed.h === '오전' ? 'selected' : ''}>오전 반차</option><option value="오후" ${ed && ed.h === '오후' ? 'selected' : ''}>오후 반차</option></select></div>
      </div>
      <div class="fld"><label for="lvr">사유 (필수)</label><textarea id="lvr" maxlength="200" rows="2" placeholder="상세 사유를 먼저 입력하세요">${ed ? A.esc(ed.r || '') : ''}</textarea></div>
      ${categoryField('lvcat',leaveCategory(ed))}
      ${ed ? `<div class="fld" style="margin-top:6px"><label>조정 메모 <span class="muted">(변경 이유 · 인원에게 보임)</span></label><input id="lvnote" value="${A.esc(ed.n || '')}" maxlength="200" placeholder="예) 11/6 인원 많아 11/9 로 조정"></div>` : ''}
      <div id="lvinfo" class="lvinfo"></div>
      <div class="acts" style="justify-content:space-between"><div style="display:flex;gap:8px">${ed ? '<button class="danger" data-del>삭제</button>' : ''}${ed && !ed.h && !ed.t && !LC.leaveKind(ed) && open1(ed) ? '<button data-sa title="그 주 토요일 근무로 바꾸고 연차일은 대체휴무">↺ 토요근무로 대체</button>' : ''}</div><div style="display:flex;gap:8px"><button data-n>취소</button>${ed && st !== '확정' ? '<button data-yc>저장 + 확정</button>' : ''}<button class="primary" data-y>저장</button></div></div>`, (bg, close) => {
      const $ = s => A.$(s, bg);
      const drawPick = () => {
        $('#lvpk').innerHTML = picked.map(id => { const s = staffById(id) || {}; return `<span class="lc big">${A.esc(s.name || '?')} <small>${A.esc(s.grp || '')}</small>${ed ? '' : `<b data-rm="${id}">✕</b>`}</span>${ed || picked.length === 1 ? ctrLine(id, $('#lvd1').value) : ''}`; }).join('') || '<span class="muted">이름을 입력하세요</span>';
        A.$$('[data-rm]', bg).forEach(x => (x.onclick = () => { picked.splice(picked.indexOf(x.dataset.rm), 1); drawPick(); info(); }));
      };
      const addName = () => {
        const v = $('#lvnm').value.trim(); if (!v) return;
        let hit = S.filter(s => s.name === v);
        if (!hit.length && /그룹$|^(라인|제조|안정화|지원|출력|영상)$/.test(v)) hit = S.filter(s => s.grp === v && s.roster);
        if (!hit.length) hit = S.filter(s => s.name.indexOf(v) === 0);
        if (hit.length !== 1 && !hit.every(s => s.grp === v)) { A.toast(hit.length ? '여러 명이 맞습니다. 목록에서 고르세요' : '없는 이름입니다 (인원·설정에서 먼저 추가)', true); return; }
        hit.forEach(s => { if (!picked.includes(s.id)) picked.push(s.id); });
        $('#lvnm').value = ''; drawPick(); info();
      };
      if (!ed) { $('#lvnm').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addName(); } }); $('#lvnm').addEventListener('change', addName); setTimeout(() => $('#lvnm').focus(), 30); }
      bindCategory(bg,'lvr','lvcat');
      const info = () => {
        const d1 = $('#lvd1').value, d2 = $('#lvd2').value, h = $('#lvh');
        h.disabled = !(d1 && d1 === d2); if (h.disabled) h.value = '';
        if (!d1 || !d2 || d2 < d1) { $('#lvinfo').innerHTML = '<span class="red">기간을 확인하세요</span>'; return; }
        const n = LC.leaveDays({ d1, d2, h: h.value }, L.ix.H); let hol = 0; const msgs = [];
        for (let x = d1; x <= d2; x = LC.addDays(x, 1)) {
          if (L.ix.H[x] && LC.dow(x) >= 1 && LC.dow(x) <= 5) hol++;
          if (!LC.isWork(x, L.ix.H)) continue;
          const cap = capOf(x), cnt = LC.dayCell(L.ix, x).off + picked.filter(id => !(ed && id === ed.s && x >= ed.d1 && x <= ed.d2)).length;
          if (cap && cnt > cap) msgs.push(mdw(x) + ' 휴무 ' + cnt + '명 (상한 ' + cap + '명)');
        }
        const dup = [];
        picked.forEach(id => d.leaves.forEach(l => { if (l.s === id && (!ed || l.id !== ed.id) && l.d1 <= d2 && l.d2 >= d1) dup.push((staffById(id) || {}).name + ' ' + md(l.d1) + (l.d2 !== l.d1 ? '~' + md(l.d2) : '')); }));
        const satHit = []; picked.forEach(id => (d.duty || []).forEach(u => { if (u.s === id && u.a && u.a >= d1 && u.a <= d2) satHit.push((staffById(id) || {}).name + ' ' + md(u.a) + ' 대체휴무'); }));
        $('#lvinfo').innerHTML = `<b>평일 ${n}일</b>${hol ? ' <span class="muted">(공휴일 ' + hol + '일 제외)</span>' : ''}${picked.length > 1 ? ' × ' + picked.length + '명' : ''}` +
          (msgs.length ? `<div class="lvw">⚠ 요일별 상한 초과 — 저장되며 빨갛게 표시됩니다<br>${msgs.join(' · ')}</div>` : '') +
          (dup.length ? `<div class="lvw">⚠ 이미 등록된 연차와 겹침 : ${A.esc(dup.join(', '))}</div>` : '') +
          (satHit.length ? `<div class="lvw">⚠ 같은 날 대체휴무 : ${A.esc(satHit.join(', '))}</div>` : '');
      };
      ['#lvd1', '#lvd2', '#lvh'].forEach(s => ($(s).onchange = () => { if (s === '#lvd1' && $('#lvd2').value < $('#lvd1').value) $('#lvd2').value = $('#lvd1').value; info(); }));
      drawPick(); info();
      $('[data-n]').onclick = close;
      let saving = false;
      const save = async conf => {
        if (saving) return;                                    // 두 번 눌러 같은 연차가 두 번 생기지 않게
        if (!ed && $('#lvnm').value.trim()) addName();
        if (!picked.length) return A.toast('이름을 고르세요', true);
        if (!$('#lvr').value.trim()) { A.toast('사유를 입력하세요',true);$('#lvr').focus();return; }
        if (!categoryReady()) return;
        const req = { d1: $('#lvd1').value, d2: $('#lvd2').value, half: $('#lvh').value, reason: $('#lvr').value.trim(), category: $('#lvcat').value, train: $('#lvcat').value==='훈련' };
        if (ed) req.note = $('#lvnote').value.trim();
        saving = true; let r = null;
        try {
          r = ed ? await A.api('lvSaveLeave', Object.assign(req, { id: ed.id, staffId: ed.s })) : await A.api('lvSaveLeave', Object.assign(req, { staffIds: picked }));
          if (ed) d.leaves = d.leaves.filter(x => x.id !== ed.id);
          d.leaves = d.leaves.concat(r.leaves);
          if (conf) { await A.api('lvConfirm', { ids: r.leaves.map(x => x.id) }); r.leaves.forEach(x => (x.st = '확정')); }
          close(); A.toast((ed ? (conf ? '수정 + 확정' : '수정') : r.leaves.length + '명 등록') + ' 완료'); refresh();
        } catch (e) {
          if (r) { close(); A.toast('저장은 됐지만 확정하지 못했습니다 : ' + e.message, true); refresh(); }   // 저장된 건 다시 만들지 않음
          else { A.toast(e.message, true); saving = false; }
        }
      };
      $('[data-y]').onclick = () => save(false);
      if ($('[data-yc]')) $('[data-yc]').onclick = () => save(true);
      if ($('[data-sa]')) $('[data-sa]').onclick = () => { close(); satPick(ed); };   // v28.32
      if ($('[data-del]')) $('[data-del]').onclick = async () => {
        if (!(await A.confirmBox(A.esc((staffById(ed.s) || {}).name || '') + ' ' + md(ed.d1) + (ed.d2 !== ed.d1 ? '~' + md(ed.d2) : '') + ' 연차를 삭제할까요?' + (ed.rb ? '<br><span class="muted">인원이 신청한 건 · 삭제하면 인원 화면에서도 사라집니다.</span>' : ''), '삭제'))) return;
        try { await A.api('lvDelLeave', { id: ed.id }); d.leaves = d.leaves.filter(x => x.id !== ed.id); close(); A.toast('삭제했습니다'); refresh(); } catch (e) { A.toast(e.message, true); }
      };
    }, 'md lve8');
  }

  // ------------------------------------------------------------ 파트 매니저 : 파트 신청 확인
  function drawPart() {      // v28.18 : 위 = 큰 달력 (신청을 끌어 날짜 조율) · 아래 = 신청한 날짜 순 사유 목록
    const d = D(), groups = ownedGroups(), f = LC.monthFirst(L.ym), l = LC.monthLast(L.ym), H = L.ix.H;
    if (!groups.length) { body().innerHTML = '<div id="cfw"></div>'; drawConf(A.$('#cfw'), 'wait'); return; }   // v28.26 : 담당 파트 없는 관리자 = 확정 대기만
    const inG = x => { const s = staffById(x.s); return s && groups.includes(s.grp); };
    const pend = d.leaves.filter(x => stOf(x) === '신청' && inG(x));
    const list = pend.filter(x => x.d2 >= f && x.d1 <= l).sort((a, b) => LC.ko(a.at || '', b.at || '') || LC.ko(a.d1, b.d1));
    const other = {}; pend.filter(x => !(x.d2 >= f && x.d1 <= l)).forEach(x => (other[LC.ymOf(x.d1)] = (other[LC.ymOf(x.d1)] || 0) + 1));
    const sent = d.leaves.filter(x => stOf(x) !== '신청' && inG(x) && x.rb && x.d2 >= f && x.d1 <= l);
    const onDay = date => d.leaves.filter(x => x.d1 <= date && x.d2 >= date && inG(x));
    const alts = date => (d.duty || []).filter(u => u.a === date && inG(u));
    const gOff = date => onDay(date).length + alts(date).length;
    const peak = x => { let m = 0; for (let t = x.d1; t <= x.d2; t = LC.addDays(t, 1)) if (LC.isWork(t, H)) m = Math.max(m, gOff(t)); return m; };
    const days = []; for (let t = f; t <= l; t = LC.addDays(t, 1)) if (LC.dow(t) >= 1 && LC.dow(t) <= 5) days.push(t);
    if (!list.length && !L.pAuto && Object.keys(other).length) {                  // v28.86 : 이 달에 확인할 신청이 없고 다른 달에 있으면 그 달로 이동 (한 번만)
      L.pAuto = true; L.ym = Object.keys(other).sort()[0];
      if (+L.ym.slice(0, 4) !== L.year) render(L.main); else draw();
      return;
    }
    const gl = groups.join(' · '), nm = id => A.esc((staffById(id) || {}).name || '?');
    const lead = days.length ? LC.dow(days[0]) - 1 : 0;
    const cell = t => { const L0 = onDay(t), al = alts(t), n = L0.length + al.length, hol = !LC.isWork(t, H);
      return `<div class="pcd${hol ? ' hol' : ''}" data-pd="${t}"><div class="pdh"><span>${md(t)}</span>${n ? `<span class="pdn${n >= 3 ? ' hi' : ''}">휴무 ${n}명</span>` : ''}</div>
        ${L0.map(x => { const p = stOf(x) === '신청'; return `<span class="pch2 ${p ? 'req' : 'ok'}" ${p ? `draggable="true" data-pl="${x.id}"` : ''} data-pid="${x.id}" title="${nm(x.s)} · ${A.esc(x.r || '')}${x.h ? ' · ' + x.h : ''} · ${p ? '확인 전 (끌어서 옮기기)' : stOf(x)}">${nm(x.s)}${x.h ? '<i>' + x.h.slice(0, 1) + '</i>' : ''}</span>`; }).join('')}
        ${al.map(u => `<span class="pch2 alt" title="${nm(u.s)} · 토요근무 대체휴무">${nm(u.s)}</span>`).join('')}</div>`; };
    body().innerHTML = `<div class="lvpart2">${d.canEdit ? '<div id="cfw"></div>' : ''}
      <section class="card lvsec"><div class="lvst"><b>${A.esc(gl)} ${ymLab(L.ym)} 연차 신청 ${list.length}건</b><span class="muted">점선 = 확인 전 신청 · <b>끌어서 다른 날로 놓으면 날짜 조율</b> · 초록 = 넘긴 신청 · 주황 = 대체휴무 · 빨간 숫자 = 그날 파트 휴무 3명 이상</span></div>
        ${Object.keys(other).length ? `<div class="lvw" style="margin:0 0 10px">다른 달에도 확인 전 신청이 있습니다 : ${Object.keys(other).sort().map(m => `<a href="#" data-gm="${m}">${ymLab(m)} ${other[m]}건</a>`).join(' · ')}</div>` : ''}
        <div class="pcal">${['월', '화', '수', '목', '금'].map(w => `<b>${w}</b>`).join('')}${'<span></span>'.repeat(lead)}${days.map(cell).join('')}</div>
      </section>
      <section class="card lvsec"><div class="lvst"><b>신청 사유</b><span class="muted">신청한 날짜 순 · 줄을 누르면 달력에서 반짝</span></div>
        <table class="list lvtbl"><thead><tr><th>신청일</th><th>이름</th>${groups.length > 1 ? '<th>파트</th>' : ''}<th>기간</th><th class="num">일수</th><th>사유</th><th class="num">그날 파트 휴무</th><th></th></tr></thead><tbody>
        ${list.map(x => { const s = staffById(x.s) || {}, pk = peak(x); return `<tr class="click" data-pr="${x.id}"><td class="muted">${A.esc((x.at || '').slice(5, 10).replace('-', '/'))}</td><td><b>${A.esc(s.name || '?')}</b></td>${groups.length > 1 ? `<td>${A.gdot(s.grp || '')}</td>` : ''}<td>${mdw(x.d1)}${x.d2 !== x.d1 ? ' ~ ' + mdw(x.d2) : ''}${x.h ? ' ' + x.h : ''}</td>
          <td class="num">${LC.leaveDays(x, H)}</td><td class="rs">${A.esc(x.r || '')}${x.n ? '<div class="nt">💬 ' + A.esc(x.n) + '</div>' : ''}</td><td class="num"><span class="cnt ${pk >= 3 ? 'hi' : ''}">${pk}명${pk >= 3 ? ' ⚠' : ''}</span></td><td><button class="sm" data-pe="${x.id}">날짜 수정</button></td></tr>`; }).join('') || `<tr><td colspan="8" class="muted" style="padding:18px">확인할 신청이 없습니다</td></tr>`}
        </tbody></table>
        <div class="lvgo"><div><b>확인이 끝나면 한 번만 누르세요</b><span class="muted">${list.length}건이 한 번에 ${d.canEdit ? '확정됩니다 (관리자)' : '관리자에게 넘어갑니다'}</span></div>
          <button class="primary big" id="pcf" ${list.length ? '' : 'disabled'}>✓ ${A.esc(gl)} 최종 확인 → ${d.canEdit ? '바로 확정' : '관리자에게'} (${list.length}건)</button></div>
      </section>
      <section class="card lvsec"><div class="lvst"><b>이미 넘긴 신청 ${sent.length}건</b><span class="muted">관리자 확정 대기 ${sent.filter(x => stOf(x) === '파트확인').length} · 확정 ${sent.filter(x => stOf(x) === '확정').length}</span></div>
        <div class="muted" style="line-height:1.8">${sent.map(x => nm(x.s) + ' ' + md(x.d1) + (x.d2 !== x.d1 ? '~' + md(x.d2) : '') + (stOf(x) === '확정' ? ' ✓' : '')).join(' · ') || '없음'}</div></section>
    </div>`;
    if (d.canEdit) drawConf(A.$('#cfw'), 'wait');
    A.$$('[data-gm]').forEach(a => (a.onclick = e => { e.preventDefault(); const ny = +a.dataset.gm.slice(0, 4); L.ym = a.dataset.gm; if (ny !== L.year) render(L.main); else draw(); }));
    A.$$('[data-pe]').forEach(b => (b.onclick = e => { e.stopPropagation(); partEditModal(d.leaves.find(x => x.id === b.dataset.pe)); }));
    A.$$('[data-pr]').forEach(tr => (tr.onclick = () => A.$$(`[data-pid="${tr.dataset.pr}"]`).forEach(c => { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); c.scrollIntoView({ block: 'nearest' }); })));
    // 끌어 옮기기 : 근무일 수는 그대로 (3일 신청 → 놓은 날부터 근무일 3일)
    const cal = A.$('.pcal'); let src = null;
    const wdays = x => { let n = 0; for (let t = x.d1; t <= x.d2; t = LC.addDays(t, 1)) if (LC.isWork(t, H)) n++; return Math.max(1, n); };
    const span = (a, n) => { let t = a, k = 1; while (k < n) { t = LC.addDays(t, 1); if (LC.isWork(t, H)) k++; } return t; };
    cal.addEventListener('dragstart', e => { const c = e.target.closest('[data-pl]'); if (!c) return; src = d.leaves.find(x => x.id === c.dataset.pl); try { e.dataTransfer.setData('text/plain', c.dataset.pl); e.dataTransfer.effectAllowed = 'move'; } catch (er) { } });
    cal.addEventListener('dragover', e => { const c = e.target.closest('[data-pd]'); if (!c || !src || !LC.isWork(c.dataset.pd, H)) return; e.preventDefault(); A.$$('.pcd.over', cal).forEach(x => x.classList.remove('over')); c.classList.add('over'); });
    cal.addEventListener('dragend', () => { src = null; A.$$('.pcd.over', cal).forEach(x => x.classList.remove('over')); });
    cal.addEventListener('drop', async e => {
      const c = e.target.closest('[data-pd]'); if (!c || !src) return; e.preventDefault();
      const x = src, to = c.dataset.pd; src = null; A.$$('.pcd.over', cal).forEach(z => z.classList.remove('over'));
      if (to === x.d1 || !LC.isWork(to, H)) return;
      const d2 = span(to, wdays(x)), was = md(x.d1) + (x.d2 !== x.d1 ? '~' + md(x.d2) : '');
      try { const r = await A.api('lvPartEdit', { id: x.id, d1: to, d2, half: x.h || '', note: '매니저가 날짜 조율 (원래 ' + was + ')' }); Object.assign(x, r.leaves[0]);
        A.toast(nm(x.s) + ' ' + was + ' → ' + md(to) + (d2 !== to ? '~' + md(d2) : '') + ' 로 옮겼습니다'); refresh(); } catch (er) { A.toast(er.message, true); }
    });
    if (A.$('#pcf')) A.$('#pcf').onclick = async () => {
      if (L.pcBusy) return; L.pcBusy = true; setTimeout(() => (L.pcBusy = false), 800);
      if (!(await A.confirmBox(`<b>${A.esc(gl)} ${ymLab(L.ym)} 신청 ${list.length}건</b>을 최종 확인하고 ${d.canEdit ? '바로 확정합니다' : '관리자에게 넘깁니다'}.<br><span class="muted">넘긴 뒤에는 인원이 취소할 수 없습니다.</span>`, '최종 확인'))) return;
      L.pcBusy = true;
      try { const ids = list.map(x => x.id), r = await A.api('lvPartConfirm', { ids }); list.forEach(x => { x.st = '파트확인'; x.pb = me().name; });
        if (d.canEdit) { await A.api('lvConfirm', { ids }); list.forEach(x => (x.st = '확정')); }        // v28.26 : 관리자 담당 파트 = 바로 확정
        A.toast(r.n + (d.canEdit ? '건 확정' : '건을 관리자에게 넘겼습니다')); refresh(); } catch (e) { A.toast(e.message, true); }
      finally { setTimeout(() => (L.pcBusy = false), 800); }
    };
  }
  function partEditModal(x) {
    const s = staffById(x.s) || {};
    A.modal(`<h3>날짜 수정 — ${A.esc(s.name || '')}</h3>
      <div class="muted" style="margin-bottom:8px">원래 신청 : ${mdw(x.d1)}${x.d2 !== x.d1 ? ' ~ ' + mdw(x.d2) : ''}${x.h ? ' ' + x.h : ''} · ${A.esc(x.r || '')}</div>
      <div class="row" style="gap:10px;flex-wrap:nowrap"><div class="fld"><label>시작일</label><input type="date" id="pe1" value="${x.d1}"></div><div class="fld"><label>종료일</label><input type="date" id="pe2" value="${x.d2}"></div>
        <div class="fld"><label>구분</label><select id="peh"><option value="">종일</option><option ${x.h === '오전' ? 'selected' : ''}>오전</option><option ${x.h === '오후' ? 'selected' : ''}>오후</option></select></div></div>
      <div class="fld"><label>메모 <span class="muted">(인원 화면에 보임)</span></label><input id="pen" maxlength="100" placeholder="예) 13일은 오후 반차로 조율"></div>
      <div class="acts"><button data-n>취소</button><button class="primary" data-y>저장</button></div>`, (bg, close) => {
      A.$('[data-n]', bg).onclick = close;
      A.$('[data-y]', bg).onclick = async () => {
        const v = s => A.$(s, bg).value;
        try { const r = await A.api('lvPartEdit', { id: x.id, d1: v('#pe1'), d2: v('#pe2'), half: v('#peh'), note: v('#pen').trim() }); Object.assign(x, r.leaves[0]); close(); A.toast('날짜를 고쳤습니다'); refresh(); } catch (e) { A.toast(e.message, true); }
      };
    }, 'md');
  }

  // ------------------------------------------------------------ 관리자 : 확정 대기 · 토요 바꾸기 · 마감
  function drawConf(host, mode) {                       // v28.26 : mode 'wait' = 파트 신청 확인 안 · 'side' = 달력 위 (토요 바꾸기 · 마감)
    if (!host) return;
    const d = D(), f = LC.monthFirst(L.ym), l = LC.monthLast(L.ym), H = L.ix.H;
    const inM = x => x.d2 >= f && x.d1 <= l, pf = x => !L.part || L.part.split(',').includes(partOf((staffById(x.s) || {}).grp));
    const wait = d.leaves.filter(x => stOf(x) === '파트확인' && inM(x)), pre = d.leaves.filter(x => stOf(x) === '신청' && inM(x));
    const otherM = {}; d.leaves.filter(x => stOf(x) === '파트확인' && !inM(x)).forEach(x => (otherM[LC.ymOf(x.d1)] = (otherM[LC.ymOf(x.d1)] || 0) + 1));
    const list = wait.filter(pf).sort((a, b) => LC.ko(a.d1, b.d1));
    const peak = x => { let m = 0, cap = 0; for (let t = x.d1; t <= x.d2; t = LC.addDays(t, 1)) if (LC.isWork(t, H)) { const n = LC.dayCell(L.ix, t).off; if (n >= m) { m = n; cap = capOf(t); } } return { m, cap }; };
    const byPart = {}; wait.forEach(x => { const p = partOf((staffById(x.s) || {}).grp); byPart[p] = (byPart[p] || 0) + 1; });
    const prePart = {}; pre.forEach(x => { const p = partOf((staffById(x.s) || {}).grp); prePart[p] = (prePart[p] || 0) + 1; });
    const swaps = (d.swaps || []).filter(w => w.st === '요청').sort((a, b) => LC.ko(a.d, b.d));
    const overDays = []; for (let t = f; t <= l; t = LC.addDays(t, 1)) if (LC.isWork(t, H)) { const c = capOf(t), n = LC.dayCell(L.ix, t).off; if (c && n > c) overDays.push(md(t) + ' ' + n + '/' + c); }
    const emptySat = LC.monthSaturdays(L.ym).filter(s => !(L.ix.duty[s] || []).length);
    const closed = isClosed(L.ym), ready = !wait.length && !pre.length;
    const leftHtml = `<div class="lvcfw"><div class="lvst" style="margin:0 0 8px"><b>관리자 확정 대기 ${wait.length}건</b><span class="muted">매니저가 넘긴 신청 · 확정해야 달력 · 연차 일수에 들어갑니다</span></div>
      <div class="lvfilter"><span class="lb">파트</span>${[''].concat(PARTS).map(p => `<button data-pt="${p}" class="pill${ptOn(p) ? ' on' : ''}">${p ? A.gdot(p) : '전체'} ${p ? (byPart[p] || 0) : wait.length}${p && prePart[p] ? ' <small>· 확인 전 ' + prePart[p] + '</small>' : ''}</button>`).join('')}</div>
      ${Object.keys(otherM).length ? `<div class="lvw" style="margin:0 0 10px">다른 달 확정 대기 : ${Object.keys(otherM).sort().map(m => `<a href="#" data-gm="${m}">${ymLab(m)} ${otherM[m]}건</a>`).join(' · ')}</div>` : ''}
      <section class="card lvsec" style="padding:0;overflow:auto"><table class="list lvtbl"><thead><tr><th><input type="checkbox" id="cfa" aria-label="모두 선택"></th><th>이름</th><th>파트</th><th>기간</th><th class="num">일수</th><th>사유</th><th>파트 확인</th><th class="num">그날 전체</th><th></th></tr></thead><tbody>
        ${list.map(x => { const s = staffById(x.s) || {}, pk = peak(x), ov = pk.cap && pk.m > pk.cap; return `<tr><td><input type="checkbox" class="cfc" value="${x.id}" aria-label="선택"></td><td><b class="${isMgr(s.name) ? 'mgrt' : ''}">${A.esc(s.name || '?')}</b></td><td>${A.gdot(s.grp || '')}</td>
          <td>${mdw(x.d1)}${x.d2 !== x.d1 ? ' ~ ' + mdw(x.d2) : ''}${x.h ? ' ' + x.h : ''}${x.t ? ' <span class="tag tr">훈</span>' : ''}</td><td class="num">${LC.leaveDays(x, H)}</td>
          <td class="rs">${A.esc(x.r || '')}${x.n ? '<div class="nt">💬 ' + A.esc(x.n) + '</div>' : ''}</td><td class="muted">✓ ${A.esc(x.pb || '')}</td>
          <td class="num"><span class="cnt ${ov ? 'hi' : ''}">${pk.m}${pk.cap ? '/' + pk.cap : ''}</span></td>
          <td style="white-space:nowrap"><button class="sm" data-ce="${x.id}">수정</button> <button class="sm primary" data-c1="${x.id}">확정</button></td></tr>`; }).join('') || `<tr><td colspan="9" class="muted" style="padding:18px">${ymLab(L.ym)}${L.part ? ' ' + L.part : ''} 확정 대기 없음</td></tr>`}
      </tbody></table>
      <div class="lvgo"><span class="muted" style="flex:1">빨간 숫자 = 상한 초과</span><button id="cfs">선택한 건 확정</button><button class="primary" id="cfall" ${list.length ? '' : 'disabled'}>${L.part ? A.esc(L.part) + ' ' : ''}전체 확정 (${list.length}건)</button></div></section>
      ${pre.length ? `<details class="lvpre"><summary>파트 확인 전 신청 ${pre.length}건 <span class="muted">(${Object.keys(prePart).map(p => p + ' ' + prePart[p]).join(' · ')}) — 여기서 바로 확정 가능</span></summary>
        <div class="muted" style="line-height:1.9;padding:8px 2px">${pre.map(x => `<a href="#" data-ce="${x.id}">${A.esc((staffById(x.s) || {}).name || '?')} ${md(x.d1)}${x.d2 !== x.d1 ? '~' + md(x.d2) : ''}</a>`).join(' · ')}</div></details>` : ''}
    </div>`;
    const sideHtml = `<div class="lvcfside">
      <section class="card lvsec"><div class="lvst"><b>토요근무 바꾸기 요청 ${swaps.length}건</b></div>
        ${swaps.map(w => { const s = staffById(w.s) || {}; return `<div class="swc"><div><b>${A.esc(s.name || '?')}</b> <span class="muted">${A.gdot(s.grp || '')}</span></div><div>${A.esc(swapText(w))}</div>${w.r ? `<div class="muted" style="font-size:12.5px">${A.esc(w.r)}</div>` : ''}
          <div class="a"><button class="sm danger" data-wn="${w.id}">반려</button><button class="sm primary" data-wy="${w.id}">반영</button></div></div>`; }).join('') || '<div class="muted">없음</div>'}
      </section>
    </div>`;
    host.innerHTML = mode === 'side' ? sideHtml : leftHtml;
    if (mode !== 'side') A.$$('[data-pt]', host).forEach(b => (b.onclick = () => { ptPick(b.dataset.pt); draw(); }));
    A.$$('[data-gm]', host).forEach(a => (a.onclick = e => { e.preventDefault(); const ny = +a.dataset.gm.slice(0, 4); L.ym = a.dataset.gm; if (ny !== L.year) render(L.main); else draw(); }));
    A.$$('[data-ce]', host).forEach(b => (b.onclick = e => { e.preventDefault(); leaveModal({ edit: d.leaves.find(x => x.id === b.dataset.ce) }); }));
    const confirm = async ids => {
      if (!ids.length) return A.toast('확정할 건을 고르세요', true);
      try { const r = await A.api('lvConfirm', { ids }); ids.forEach(id => { const x = d.leaves.find(y => y.id === id); if (x) x.st = '확정'; }); A.toast(r.n + '건 확정'); refresh(); } catch (e) { A.toast(e.message, true); }
    };
    A.$$('[data-c1]').forEach(b => (b.onclick = () => confirm([b.dataset.c1])));
    if (A.$('#cfa')) A.$('#cfa').onchange = e => A.$$('.cfc').forEach(c => (c.checked = e.target.checked));
    if (A.$('#cfs')) A.$('#cfs').onclick = () => confirm(A.$$('.cfc:checked').map(c => c.value));
    if (A.$('#cfall')) A.$('#cfall').onclick = async () => { if (await A.confirmBox((L.part || '전체') + ' ' + list.length + '건을 확정합니다.', '확정')) confirm(list.map(x => x.id)); };
    const swapDo = (id, ok) => {
      const run = async note => {
        try { const r = await A.api('lvSwapDo', { id, ok, note }); const i = d.swaps.findIndex(x => x.id === id); d.swaps[i] = r.swap; if (ok) await load(L.year, true); A.toast(ok ? '반영했습니다 (토요 명단이 바뀌었습니다)' : '반려했습니다'); refresh(); } catch (e) { A.toast(e.message, true); }
      };
      if (ok) return run('');
      A.modal(`<h3>바꾸기 요청 반려</h3><div class="fld"><label>반려 이유 <span class="muted">(인원 화면에 보임)</span></label><input id="wnr" maxlength="100" placeholder="예) 그날 인원 부족"></div>
        <div class="acts"><button data-n>취소</button><button class="danger" data-y>반려</button></div>`, (bg, close) => {
        A.$('[data-n]', bg).onclick = close; A.$('[data-y]', bg).onclick = () => { const v = A.$('#wnr', bg).value.trim(); close(); run(v); };
      }, 'md');
    };
    A.$$('[data-wy]').forEach(b => (b.onclick = () => swapDo(b.dataset.wy, true)));
    A.$$('[data-wn]').forEach(b => (b.onclick = () => swapDo(b.dataset.wn, false)));
    const setClose = async close => {
      if (close && !(await A.confirmBox(`<b>${ymLab(L.ym)} 연차·토요근무를 마감</b>합니다.<br><span class="muted">마감 후에는 신청·수정·토요 배정이 모두 막힙니다.${overDays.length || emptySat.length ? '<br>⚠ 점검 항목에 경고가 있습니다.' : ''}</span>`, '마감'))) return;
      try { const r = await A.api('lvClose', { ym: L.ym, close }); d.closed = r.closed; A.toast(close ? '마감했습니다' : '마감을 풀었습니다'); draw(); } catch (e) { A.toast(e.message, true); }
    };
    if (A.$('#lvclose')) A.$('#lvclose').onclick = () => setClose(true);
    if (A.$('#lvopen')) A.$('#lvopen').onclick = () => setClose(false);
  }

  // ------------------------------------------------------------ 사유 기록부 (파트별 8칸 · 엑셀은 원본 3구역)
  // 표시 전용: 직원·구분·사유·상태가 같고 달력 날짜가 바로 이어지는 확정 기록만 한 줄로 묶는다.
  // 실제 저장 기록과 원래 ID는 변경하지 않는다. 연속 묶음에서 날짜별 수정도 가능하다.
  function groupRecRows(list) {
    const rows = [], tails = new Map();
    const ordered = list.slice().sort((a, b) => orgCmp(a.s, b.s) || LC.ko(a.x.d1, b.x.d1) || LC.ko(a.x.d2, b.x.d2));
    ordered.forEach(it => {
      const x = it.x, canGroup = stOf(x) === '확정' && !x.as && !x.aa && !x.ab;
      const key = canGroup ? JSON.stringify([x.s, LC.leaveKind(x), x.h || '', !!x.t, x.r || '', stOf(x), x.n || '']) : null;
      const prev = key === null ? null : tails.get(key);
      if (prev && LC.addDays(prev.d2, 1) === x.d1) {
        prev.d2 = x.d2;
        prev.items.push(it);
      } else {
        const row = { s: it.s, x, d1: x.d1, d2: x.d2, items: [it] };
        rows.push(row);
        if (key !== null) tails.set(key, row);
      }
    });
    return rows.sort((a, b) => orgCmp(a.s, b.s) || LC.ko(a.d1, b.d1) || LC.ko(a.d2, b.d2));
  }
  // v36.54 : 사유 목록에는 핵심만 한 줄 ("내용 :" "사유 :" 뒤 · 인사말 빼고) · 원문은 누르면 전부
  const core8 = t => { const v = String(t || '').replace(/\s+/g, ' ').trim(), m = v.match(/(?:사유|내용)\s*[:\-]\s*(.+?)(?=\s+-?\s*(?:위치|장소|일시|일자|날짜|일정|기간|대체근무|사유|내용)\s*:|\s+이와 같은|$)/) || v.match(/^사유\s+(.+?)(?=\s+(?:위치|장소|일시|일자|날짜)\s|$)/);
    return (m && m[1].trim()) || v; };
  // v36.56 : 재계약(입사일 기준 1년)부터 쓴 연차 — 서버 ctr : 지금 계약 · 다음 계약 (연차 담당 · 관리자만 받음)
  const ctrOf = (sid, day) => { const c = (D().ctr || {})[sid]; return !c ? null : (day && c.find(x => day >= x.a && day <= x.b)) || c[0]; };
  const ctrLine = (sid, day) => { const c = ctrOf(sid, day); if (!c) return D().ctr ? '<span class="ct8"><i>계약일 자료 없음</i></span>' : '';
    const v = (t, n, u, cl) => n || cl ? `<span class="${cl || ''}">${t} <b>${n}</b>${u}</span>` : '';
    return `<span class="ct8"><span title="${c.a} ~ ${c.b}">${c.n ? '재계약' : '입사'} <b>${+c.a.slice(5, 7)}/${+c.a.slice(8)}</b></span>${v('연차 사용', c.u, '일', 'mn')}${v('예정', c.p, '일')}${v('토요근무', c.w, '회')}${v('병가·경조·훈련', c.e, '일')}</span>`; };
  const reason8 = r => { const x = r.x, k = LC.leaveKind(x), can = D().canEdit;                  // 사유 크게 보기
    A.modal(`<div class="rv8"><div class="nm">${A.esc(r.s.name)} <small>${A.esc(r.s.grp || '')}</small></div>${ctrLine(r.s.id, r.d1)}<div class="dt">${mdw(r.d1)}${r.d2 !== r.d1 ? ' ~ ' + mdw(r.d2) : ''}<span class="tg8 ${kind8(x)[0]}">${kind8(x)[1]}</span>${x.st === '대체' ? `<em>${mdw(x.as)} 토요근무</em>` : ''}</div><div class="tx">${A.esc(x.r || '사유가 없습니다')}</div>${x.n ? `<div class="nt">💬 ${A.esc(x.n)}</div>` : ''}</div>
      <div class="acts">${can ? `<button data-e>${x.st === '대체' ? '자세히' : '수정'}</button>` : ''}<button class="primary" data-n>닫기</button></div>`, (bg, close) => { A.$('[data-n]', bg).onclick = close; if (A.$('[data-e]', bg)) A.$('[data-e]', bg).onclick = () => { close();
        if (r.items.length === 1) return leaveModal({ edit: x });
        A.modal(`<h3>${A.esc(r.s.name)} · ${mdw(r.d1)} ~ ${mdw(r.d2)}</h3><p class="muted">수정할 날짜를 누르세요.</p><div class="lvlgd">${r.items.map((it, j) => `<button type="button" data-j="${j}">${mdw(it.x.d1)}</button>`).join('')}</div><div class="acts"><button data-n>닫기</button></div>`, (b2, c2) => { A.$('[data-n]', b2).onclick = c2; A.$$('[data-j]', b2).forEach(b => (b.onclick = () => { c2(); leaveModal({ edit: r.items[+b.dataset.j].x }); })); }); }; }, 'md lve8'); };
  const kind8 = x => { const k = LC.leaveKind(x); return x.st === '대체' ? ['of', '대체'] : isPend(x) ? ['rq', '신청'] : k ? [/병가/.test(k) ? 'sk' : 'ev', k] : x.t ? ['tr', '훈련'] : ['yr', x.h ? x.h + '반차' : '연차']; };
  function drawRec8() {                                                    // v36.48 : 사유 = 별도 메뉴 · 날짜순 3단
    const d = D(), f = LC.monthFirst(L.ym), l = LC.monthLast(L.ym), q = (L.recQ || '').trim();
    const base = visibleLeaves().filter(x => x.d2 >= f && x.d1 <= l && x.r !== '대체주휴일').map(x => ({ x, s: staffById(x.s) })).filter(it => window.AttendanceCore.isCurrentStaff(it.s) && (!L.part || L.part.split(',').includes(partOf(it.s.grp))));
    const rows = groupRecRows(base.filter(it => !q || it.s.name.includes(q) || (it.x.r || '').includes(q))).sort((a, b) => LC.ko(a.d1, b.d1) || lvSrt(a, b));
    const line = (r, i) => { const x = r.x, k = kind8(x); return `<div class="r8" data-r8="${i}" title="누르면 사유 전체 보기"><span>${md(r.d1)}${r.d2 !== r.d1 ? '~' + md(r.d2) : ''}</span><b title="${A.esc(r.s.grp || '')}">${dot8(r.s)}${A.esc(r.s.name)}</b><span class="tg8 ${k[0]}">${k[1]}</span><span class="t">${A.esc(core8(x.r) || '–')}</span></div>`; };
    const w = body().clientWidth || 1600, n = w > 1350 ? 3 : w > 850 ? 2 : 1, per = Math.ceil(rows.length / n), hd = '<div class="r8 h"><span>날짜</span><b>이름</b><span>구분</span><span class="t">사유</span></div>';
    body().innerHTML = rows.length ? `<div class="rec8" style="--n:${n}">${Array.from({ length: n }, (_, c) => rows.slice(c * per, (c + 1) * per)).filter(z => z.length).map((z, c) => `<div class="card">${hd}${z.map((r, i) => line(r, c * per + i)).join('')}</div>`).join('')}</div>` : `<div class="card muted" style="padding:30px;text-align:center">${q ? '찾는 내용이 없습니다' : ymLab(L.ym) + ' 연차 기록이 없습니다'}</div>`;
    if (A.$('#lv8g')) { A.$('#lv8g').innerHTML = groups8(); if (!A.$('#lvq8')) { A.$('#lv8s').innerHTML = '<span class="s8b">전체 <b id="lvc8"></b>건</span><input id="lvq8" placeholder="이름 · 사유 검색">'; const i = A.$('#lvq8'); i.value = L.recQ || ''; const up = () => { L.recQ = i.value; drawRec8(); }; i.oninput = e => { if (!e.isComposing) up(); }; i.addEventListener('compositionend', up); } A.$('#lvc8').textContent = rows.reduce((a, r) => a + r.items.length, 0); if (d.canEdit && !A.$('#cfside').innerHTML) drawConf(A.$('#cfside'), 'side'); }
    A.$$('[data-pt]').forEach(b => (b.onclick = () => { ptPick(b.dataset.pt); drawRec8(); }));
    A.$$('[data-r8]').forEach(el => (el.onclick = () => reason8(rows[+el.dataset.r8])));
  }
  function drawRec(host) {
    const hb = host || body(), inCal = !!host;
    const d = D(), f = LC.monthFirst(L.ym), l = LC.monthLast(L.ym), H = L.ix.H;
    const satCnt = {}; LC.monthSaturdays(L.ym).forEach(sd => (L.ix.duty[sd] || []).forEach(u => (satCnt[u.s] = (satCnt[u.s] || 0) + 1)));
    const Z = {}; PARTS.forEach(p => (Z[p] = []));
    visibleLeaves().filter(x => x.d2 >= f && x.d1 <= l).forEach(x => { const s = staffById(x.s); if (s && (!inCal || window.AttendanceCore.isCurrentStaff(s)) && Z[partOf(s.grp)]) Z[partOf(s.grp)].push({ x, s }); });
    const PP = PARTS; // Record filtering is independent of the calendar filter; visibleLeaves still enforces the existing data scope.
    if (L.recPart && !PP.includes(L.recPart)) L.recPart='';
    const shown = L.recPart ? PP.filter(p=>p===L.recPart) : PP;
    const q = (L.recQ || '').trim(), recRows = new Map();
    let rowSeq = 0;
    const box = p => {
      const list = Z[p].filter(it => !q || it.s.name.includes(q) || (it.x.r || '').includes(q)).sort((a, b) => orgCmp(a.s, b.s) || LC.ko(a.x.d1, b.x.d1));
      const rows = groupRecRows(list);
      const days = list.filter(it => !isPend(it.x) && !LC.leaveKind(it.x)).reduce((a, it) => a + LC.leaveDays(it.x, H, f, l), 0);
      return `<div class="card lvz2" style="--gc:${A.gcol(p)}"><div class="lvzt"><b>${A.gdot(p)}</b><span class="muted">${list.length}건${list.length !== rows.length ? ' · 표시 ' + rows.length + '줄' : ''} · 확정 ${days}일</span></div><table class="list"><thead><tr><th>이름</th><th>기간</th><th>사유</th><th class="num">일수</th><th class="num">토요</th></tr></thead><tbody>
        ${rows.map(row => {
          const it = row.items[0], id = String(++rowSeq);
          recRows.set(id, row);
          const rowDays = row.items.reduce((a, v) => a + LC.leaveDays(v.x, H, f, l), 0);
          return `<tr class="click" data-rg="${id}"${row.items.length > 1 ? ' title="날짜별 기록을 선택해 수정할 수 있습니다"' : ''}><td><b class="${isMgr(it.s.name) ? 'mgrt' : ''}">${A.esc(it.s.name)}</b>${isMgr(it.s.name)?' <small class="lv-manager-badge">매니저</small>':''}${isPend(it.x) ? ` <span class="lst ${ST[stOf(it.x)][0]}">${stOf(it.x) === '신청' ? '확인 전' : '대기'}</span>` : ''}${it.x.st === '대체' ? ` <span class="lst alt" title="${A.esc((it.x.ab || '') + ' · ' + (it.x.aa || ''))}">토요 대체 ${md(it.x.as)}</span>` : ''}</td><td>${md(row.d1)}${row.d2 !== row.d1 ? '~' + md(row.d2) : ''}${it.x.h ? ' ' + it.x.h : ''}${it.x.t ? ' <span class="tag tr">훈</span>' : ''}${LC.leaveKind(it.x) ? ' <span class="tag sp">' + LC.leaveKind(it.x) + '</span>' : ''}${row.items.length > 1 ? ' <span class="tag" title="화면 표시만 묶음 · 원본 ' + row.items.length + '건 유지">' + row.items.length + '건 묶음</span>' : ''}</td><td class="rs">${A.esc(it.x.r || '')}</td>
          <td class="num"><b>${rowDays}</b></td><td class="num">${satCnt[it.s.id] || ''}</td></tr>`;
        }).join('') || '<tr><td colspan="5" class="muted" style="padding:14px">없음</td></tr>'}</tbody></table></div>`;
    };
    hb.innerHTML = `<div class="toolbar">${inCal ? `<b style="font-size:16px">사유 기록부 · ${ymLab(L.ym)}</b>` : ''}<input id="lvq" placeholder="이름·사유 검색" value="${A.esc(q)}" style="width:200px"><span class="muted">일수 = 평일 수(공휴일 제외, 반차 0.5) · 토요 = 토요근무 횟수 · 같은 사유의 연속 날짜는 묶어 표시(개별 기록 유지)${inCal ? ' · 줄을 누르면 수정' : ''}</span></div>
      <div class="lvrec-filter" role="group" aria-label="사유 기록부 그룹 선택">${[''].concat(PP).map(p=>`<button class="sm${(L.recPart||'')===p?' primary':''}" data-rec-part="${A.esc(p)}">${p?A.gdot(p):'전체'}</button>`).join('')}</div>
      <div class="lvzs2${L.recPart?' single':''}">${shown.map(box).join('')}</div>`;
    A.$$('[data-rec-part]',hb).forEach(b=>b.onclick=()=>{L.recPart=b.dataset.recPart;drawRec(host);});
    { const q = A.$('#lvq'), upd = () => { L.recQ = q.value; const pos = q.selectionStart; drawRec(host); const i = A.$('#lvq'); i.focus(); i.setSelectionRange(pos, pos); };
      q.oninput = e => { if (!e.isComposing) upd(); }; q.addEventListener('compositionend', upd); }
    A.$$('.lvz2 tr[data-rg]', hb).forEach(tr => (tr.onclick = () => {
      const row = recRows.get(tr.dataset.rg);
      if (!row) return;
      if (row.items.length === 1) { leaveModal({ edit: d.leaves.find(x => x.id === row.items[0].x.id) }); return; }
      A.modal(`<h3>${A.esc(row.s.name)} · ${mdw(row.d1)} ~ ${mdw(row.d2)}</h3>
        <div class="muted" style="margin-bottom:10px">화면에서만 ${row.items.length}건을 묶었습니다. 수정할 날짜를 선택하세요. 원본 기록은 각각 유지됩니다.</div>
        <div style="max-height:52vh;overflow:auto"><table class="list"><thead><tr><th>기간</th><th>사유</th><th class="num">일수</th><th></th></tr></thead><tbody>
        ${row.items.map(it => `<tr><td>${mdw(it.x.d1)}${it.x.d2 !== it.x.d1 ? ' ~ ' + mdw(it.x.d2) : ''}</td><td>${A.esc(it.x.r || '')}</td><td class="num">${LC.leaveDays(it.x, H, f, l)}</td><td><button class="sm" data-edit="${A.esc(it.x.id)}">${d.canEdit ? '수정' : '보기'}</button></td></tr>`).join('')}
        </tbody></table></div><div class="acts"><button data-n>닫기</button></div>`, (bg, close) => {
        A.$('[data-n]', bg).onclick = close;
        A.$$('[data-edit]', bg).forEach(b => (b.onclick = () => {
          const edit = d.leaves.find(x => x.id === b.dataset.edit);
          close(); if (edit) leaveModal({ edit });
        }));
      }, 'md');
    }));
  }

  // ------------------------------------------------------------ 토요근무
  const batchDates = ym => ((kv().batches || {})[ym] || LC.monthSaturdays(ym)).slice().sort();
  const cumScore = weeks => { const sc = {}, y = L.ym ? L.ym.slice(0, 4) : String(L.year); /* 배정하는 달의 연도 기준 */ (D().duty || []).forEach(u => { if (!weeks.includes(u.d) && u.d.slice(0, 4) === y) sc[u.s] = (sc[u.s] || 0) + 1; }); return sc; };
  function drawSat() {
    const d = D(), can = d.canEdit && !isClosed(L.ym), weeks = batchDates(L.ym), H = L.ix.H;
    const cnt = {}; weeks.forEach(w => (L.ix.duty[w] || []).forEach(u => (cnt[u.s] = (cnt[u.s] || 0) + 1)));
    const sc = cumScore(weeks);
    const roster = d.staff.filter(s => s.roster);
    const A_ = LC.makeAssigner({ roster, slots: kv().slots || [], weeks, lists: Object.fromEntries(weeks.map(w => [w, (L.ix.duty[w] || []).map(u => u.s)])), score: sc });
    const sm = A_.summary();
    const pendSw = (d.swaps || []).filter(w => w.st === '요청');
    const altOpts = (sd, cur) => {
      let o = '<option value="">대체휴무 -</option>';
      for (let k = -5; k <= 8; k++) {
        const x = LC.addDays(sd, k); if (!LC.isWork(x, H)) continue;
        const c = LC.dayCell(L.ix, x), cap = capOf(x);
        o += `<option value="${x}" ${x === cur ? 'selected' : ''}>${mdw(x)} · 휴무 ${c.off}${cap ? '/' + cap : ''}</option>`;
      }
      return o;
    };
    const slotN = ((kv().slots || []).filter(Boolean)).length;
    const col = w => {
      const list = (L.ix.duty[w] || []), fx = fixedOf(w);
      return `<div class="card lvsc${L.satFocus === w ? ' focus' : ''}" data-w="${w}"><div class="lvst"><b>${mdw(w)}</b> <span class="muted">${list.length}명</span>${H[w] ? ` <span class="lst" style="color:var(--bad,#c33)" title="공휴일 토요일 : 보통 근무 없음">${A.esc(H[w])}</span>` : ''}
        ${fx.length ? `<span class="lst alt" title="연차 → 토요 대체 인원은 고정 (다시 뽑아도 남음)">고정 ${fx.length}명</span>` : ''}
        ${can ? `<span style="flex:1"></span>${list.length < slotN && !H[w] ? `<button class="primary" data-fill="${w}" title="지금 명단은 두고 빈자리만 채우기">빈자리 ${slotN - list.length} 채우기</button>` : ''}<button data-re="${w}" title="이 주만 규칙대로 다시 뽑기 (고정 인원은 남음)">다시 뽑기</button><button data-clr="${w}">비우기</button>` : ''}</div>
        <div class="lvsl">${list.map(u => { const s = staffById(u.s) || {}, n = cnt[u.s] || 0, ps = pendSw.find(x => x.s === u.s && x.d === w); return `<div class="lvsr" data-s="${u.s}"><span class="gb g-${A.esc(s.grade || '')}">${A.esc(s.grade || '-')}</span>
          <b class="${n >= 3 ? 'c3' : n === 2 ? 'c2' : ''}${isMgr(s.name) ? ' mgrt' : ''}" title="이 묶음 ${n}회 · 올해 누적 ${sc[u.s] || 0}회">${A.esc(s.name || '?')}</b>${fx.includes(u.s) ? '<span class="lst alt" title="연차 → 토요 대체 (고정)">↺ 대체</span>' : ''}<small class="muted">${A.esc(s.grp || '')}</small>${ps ? `<span class="lst mgr" title="${A.esc(swapText(ps))}">바꾸기 요청</span>` : ''}
          ${can ? `<select class="alt" data-w="${w}" data-s="${u.s}" ${fx.includes(u.s) ? 'disabled title="대체휴무 = 원래 연차일 (바꾸려면 달력에서 되돌리기)"' : ''}>${altOpts(w, u.a)}</select><b class="x" data-w="${w}" data-s="${u.s}">✕</b>` : (u.a ? `<span class="muted">→ ${mdw(u.a)}</span>` : '')}</div>`; }).join('') || '<div class="muted" style="padding:10px">비어 있음</div>'}</div>
        ${can ? `<div class="lvsa duty-add-form"><label>이름 <input list="lvsn" data-duty-name="${w}" placeholder="이름 입력 또는 선택" autocomplete="off"></label><button type="button" class="primary" data-duty-add="${w}">추가</button><span role="status" data-duty-feedback="${w}"></span></div>` : ''}</div>`;
    };
    const around = []; for (let k = -1; k <= LC.monthSaturdays(L.ym).length; k++) { const base = LC.monthSaturdays(L.ym)[0] || LC.monthFirst(L.ym); around.push(LC.addDays(base, 7 * k)); }
    body().innerHTML = `
      <div class="toolbar">
        <b>배정 묶음 (${ymLab(L.ym)})</b>${around.map(s => `<label class="lvchk sm"><input type="checkbox" data-bd="${s}" ${weeks.includes(s) ? 'checked' : ''} ${can ? '' : 'disabled'}> ${md(s)}</label>`).join('')}
        <span style="flex:1"></span>
        ${can ? '<button class="primary" id="lvaN">빈 주 자동 배정</button><button id="lvaA">전체 다시 배정</button>' : ''}
        ${d.canEdit && pendSw.length ? `<button id="lvgsw">바꾸기 요청 ${pendSw.length}건 보기</button>` : ''}
      </div>
      <div class="lvsatsum">D 위 인원 <b>${sm.doneUp} / ${sm.nUp}</b>명 배정${sm.nUp - sm.doneUp > 0 ? ' <span class="muted">(미배정 ' + (sm.nUp - sm.doneUp) + '명 → 다음 달 우선)</span>' : ''} · D등급 ${sm.doneD}명 · 등급별 ${Object.entries(sm.byGrade).map(([k, v]) => k + ' ' + v).join(' · ')}
        <span class="muted"> · 이름 색 : <b class="c2">2회</b> <b class="c3">3회 이상</b> · 주당 구성 ${((kv().slots || []).filter(Boolean)).length}칸</span></div>
      <div class="lvsg">${weeks.map(col).join('') || '<div class="warn">배정 묶음에 토요일이 없습니다. 위에서 고르세요.</div>'}</div>${otherActualWork()}
      <datalist id="lvsn">${curList().map(s => `<option value="${A.esc(s.name)}">${A.esc(s.grade || '')} ${A.esc(s.grp || '')}</option>`).join('')}</datalist>`;
    if (A.$('#lvgsw')) A.$('#lvgsw').onclick = () => { L.tab = 'cal'; draw(); };
    if (!can) return;
    const save = async ws => {
      const days = ws.map(w => ({ d: w, list: (L.ix.duty[w] || []).map(u => ({ s: u.s, a: u.a || '' })) }));
      try { await A.api('lvSetDuty', { days }); } catch (e) { A.toast(e.message, true); await load(L.year, true); }
      reindex(); drawSat();
    };
    const setList = (w, ids, keepAlt) => {
      const old = {}, fx = fixedOf(w); (L.ix.duty[w] || []).forEach(u => (old[u.s] = u.a));
      d.duty = d.duty.filter(u => u.d !== w).concat(ids.map((id, i) => ({ d: w, s: id, o: i, a: keepAlt || fx.includes(id) ? old[id] || null : null })));   // 고정 인원 대체휴무는 늘 유지
      reindex();
    };
    A.$$('[data-bd]').forEach(c => (c.onchange = async () => {
      const set = new Set(weeks); if (c.checked) set.add(c.dataset.bd); else set.delete(c.dataset.bd);
      const b = Object.assign({}, kv().batches || {}); b[L.ym] = [...set].sort();
      try { await A.api('lvSetKv', { k: 'batches', v: b }); d.kv.batches = b; drawSat(); } catch (e) { A.toast(e.message, true); }
    }));
    const run = async all => {
      const lists = Object.fromEntries(weeks.map(w => [w, all ? fixedOf(w) : (L.ix.duty[w] || []).map(u => u.s)]));
      const as = LC.makeAssigner({ roster, slots: kv().slots || [], weeks, lists, score: cumScore(weeks) });
      const todo = all ? weeks : weeks.filter(w => !lists[w].filter(id => !fixedOf(w).includes(id)).length);   // 고정 인원만 있는 주 = 빈 주
      if (!todo.length) return A.toast('빈 주가 없습니다. [전체 다시 배정]이나 [다시 뽑기]를 쓰세요', true);
      if (!(await A.confirmBox((all ? '이 묶음의 <b>모든 주를 지우고</b> 처음부터 다시 뽑습니다.' : '빈 주 ' + todo.length + '개를 배정합니다.') + '<br><span class="muted">등급·그룹 고르게 · 올해 적게 한 사람 우선</span>', '배정'))) return;
      const res = todo.map(w => as.assignOne(w, fixedOf(w)));
      todo.forEach(w => setList(w, as.lists[w], false));
      const short = res.filter(r => r.short.length);
      A.toast(todo.length + '주 배정' + (short.length ? ' · 후보 부족 ' + short.map(r => md(r.week)).join(',') : ''), !!short.length);
      await save(todo);
    };
    A.$('#lvaN').onclick = () => run(false); A.$('#lvaA').onclick = () => run(true);
    A.$$('[data-re]').forEach(b => (b.onclick = async () => {
      const w = b.dataset.re;
      if ((L.ix.duty[w] || []).length && !(await A.confirmBox(mdw(w) + ' 명단을 지우고 다시 뽑습니다.<br><span class="muted">직접 넣은 사람과 대체휴무도 지워집니다.' + (fixedOf(w).length ? ' (↺ 토요 대체 ' + fixedOf(w).length + '명은 그대로 남음)' : '') + '</span>', '다시 뽑기'))) return;
      const as = LC.makeAssigner({ roster, slots: kv().slots || [], weeks, lists: Object.fromEntries(weeks.map(x => [x, (L.ix.duty[x] || []).map(u => u.s)])), score: cumScore(weeks) });
      const r = as.assignOne(w, fixedOf(w)); setList(w, as.lists[w], false);
      if (r.short.length) A.toast('후보 부족 : ' + r.short.join(','), true);
      await save([w]);
    }));
    A.$$('[data-clr]').forEach(b => (b.onclick = async () => { const fx = fixedOf(b.dataset.clr); if (!(await A.confirmBox(mdw(b.dataset.clr) + ' 명단을 모두 지울까요?' + (fx.length ? '<br><span class="muted">↺ 토요 대체 ' + fx.length + '명은 남습니다.</span>' : ''), '비우기'))) return; setList(b.dataset.clr, fx, false); await save([b.dataset.clr]); }));
    A.$$('[data-fill]').forEach(b => (b.onclick = async () => { const w = b.dataset.fill; try { const r = await fillWeek(w, (L.ix.duty[w] || []).map(u => u.s)); A.toast(md(w) + ' 빈자리 ' + r.added.length + '명 채움' + (r.short.length ? ' · 후보 부족 ' + r.short.join(',') : ''), !!r.short.length); } catch (e) { A.toast(e.message, true); await load(L.year, true); } drawSat(); }));
    A.$$('.lvsr .x').forEach(x => (x.onclick = async () => {
      const w=x.dataset.w,sid=x.dataset.s,u=(L.ix.duty[w]||[]).find(u=>u.s===sid);
      if(!u)return;
      const linked=(d.leaves||[]).filter(l=>l.st==='대체'&&l.as===w&&l.s===sid);
      if(linked.length>1)return A.toast('연결된 연차가 여러 건입니다. 원본 확인이 필요합니다',true);
      const lv=linked[0],person=staffById(sid)||{};
      const msg=`<b>${A.esc(person.name||'')}</b> ${mdw(w)} 토요근무를 삭제합니다.<br>`+
        (lv?`${mdw(lv.d1)} 대체휴무를 원래 연차로 복원합니다. 날짜·사유·전환 전 상태를 유지하고 연차 사용일수에 반영합니다.`:
         u.a?`${mdw(u.a)} 대체휴무 연결도 해제합니다.<br><b>연결된 원래 연차 기록이 없어 연차는 자동으로 만들지 않습니다.</b>`:'다른 인원의 배정은 유지합니다.')+
        (w<A.S.today?'<br><b>지난 토요일입니다. 실제 근무 여부를 확인하세요.</b>':'');
      if(!(await A.confirmBox(msg,lv?'토요근무 삭제 · 연차 복원':'토요근무 삭제')))return;
      x.style.pointerEvents='none';
      try{
        const result=await A.api('lvSatUndo',{dutyDate:w,staffId:sid,baseAlt:u.a||'',baseLeave:lv?.id||''});
        if(result.revision!==17)throw Error('v29.17 SQL을 먼저 적용한 뒤 새로고침하세요');
        await load(L.year,true);drawSat();
        if((D().duty||[]).some(r=>r.d===w&&r.s===sid))throw Error('삭제 후 재조회에 근무가 남아 있습니다. 다시 확인하세요');
        if(lv&&!(D().leaves||[]).some(l=>l.id===lv.id&&l.st!=='대체'))throw Error('원래 연차 복원 결과를 다시 확인하세요');
        A.toast(result.restored?'토요근무 삭제 · 원래 연차 복원 확인 완료':'토요근무 삭제 확인 완료 · 기존 연차 기록 유지');
      }catch(e){
        A.toast(e.message,true);
        try{await load(L.year,true);drawSat();}catch(refreshError){x.style.pointerEvents='';A.toast('재조회하지 못했습니다. 새로고침 후 확인하세요',true);}
      }
    }));
    A.$$('select.alt').forEach(sel => (sel.onchange = async () => {
      const u = d.duty.find(x => x.d === sel.dataset.w && x.s === sel.dataset.s); if (!u) return;
      u.a = sel.value || null;
      const lv = sel.value && d.leaves.find(l => l.s === u.s && l.d1 <= sel.value && l.d2 >= sel.value);
      if (lv) A.toast('같은 날 연차가 이미 있습니다 (' + md(lv.d1) + ')', true);
      // v29.35 : 이 사람의 대체휴무만 저장 (같은 토요일 다른 인원의 연결 상태가 막지 않음)
      sel.disabled = true;
      try {
        const res = await A.api('lvSetDuty', { setAlt: { d: sel.dataset.w, s: sel.dataset.s, a: sel.value || '' } });
        if (!res || res.revision !== 35) throw Error('v29.35 SQL을 먼저 적용한 뒤 다시 지정하세요');
        await load(L.year, true);
        const v = (D().duty || []).find(x => x.d === sel.dataset.w && x.s === sel.dataset.s);
        if (!v || (v.a || '') !== (sel.value || '')) throw Error('저장 결과를 확인하지 못했습니다. 새로고침 후 확인하세요');
        A.toast(sel.value ? '대체휴무 ' + mdw(sel.value) + ' 지정' : '대체휴무 지정 해제');
      } catch (e) { A.toast(e.message, true); try { await load(L.year, true); } catch (e2) { } }
      reindex(); drawSat();
    }));
    A.$$('[data-duty-name]').forEach(inp => {
      const w=inp.dataset.dutyName, btn=document.querySelector(`[data-duty-add="${w}"]`), feedback=document.querySelector(`[data-duty-feedback="${w}"]`);
      let busy=false;
      const say=(msg,bad=false)=>{feedback.textContent=msg;A.toast(msg,bad);};
      const add=async()=>{
        if(busy)return;
        const name=inp.value.trim(), matches=curList().filter(x=>x.name===name);
        if(!name){say('이름을 입력하거나 목록에서 선택하세요.',true);inp.focus();return;}
        if(matches.length!==1){say(matches.length?'같은 이름이 여러 명입니다. 명단의 이름을 확인하세요.':'명단에 없는 이름입니다. 목록에서 정확한 이름을 선택하세요.',true);inp.focus();return;}
        const staff=matches[0];
        if((L.ix.duty[w]||[]).some(u=>u.s===staff.id)){say('이미 이 날짜에 추가된 인원입니다.',true);return;}
        busy=true;btn.disabled=true;inp.disabled=true;feedback.textContent='추가 중…';
        try{
          if(weeks.some(day=>day!==w&&(L.ix.duty[day]||[]).some(u=>u.s===staff.id)) && !(await A.confirmBox(A.esc(staff.name)+' 님은 이 묶음의 다른 토요일에도 배정되어 있습니다. 추가할까요?','추가')))return;
          const result=await A.api('lvSetDuty',{addOne:{d:w,s:staff.id}});
          if(result.revision!==20)throw Error('v29.20 SQL을 먼저 적용한 뒤 다시 추가하세요.');
          await load(L.year,true);
          if(!D().duty.some(u=>u.d===w&&u.s===staff.id))throw Error('저장 결과를 확인하지 못했습니다. 새로고침 후 명단을 확인하세요.');
          drawSat();A.toast(staff.name+' 님을 추가했습니다.');
        }catch(e){say(e.message||'추가에 실패했습니다. 이름을 확인한 뒤 다시 시도하세요.',true);}
        finally{busy=false;btn.disabled=false;inp.disabled=false;if(feedback.textContent==='추가 중…')feedback.textContent='';}
      };
      btn.onclick=add;
      inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();add();}});
    });
  }

  // ------------------------------------------------------------ 개인별 합계 (선택 월 실적 · 연간 잔여)
  function drawSum() {
    const d = D(), y = String(L.year), f = LC.monthFirst(L.ym), l = LC.monthLast(L.ym), H = L.ix.H, own = !d.all, my = myStaff();
    const yf=y+'-01-01', yl=y+'-12-31', monthLabel=ymLab(L.ym);
    const base = own ? (my ? [my] : []) : staffList();
    const rows0 = base.map(s => {
      const all = d.leaves.filter(x => x.s === s.id && x.d2 >= f && x.d1 <= l), lv = all.filter(x => !isPend(x));
      const days = lv.filter(x => !x.t && !LC.leaveKind(x)).reduce((a, x) => a + LC.leaveDays(x, H, f, l), 0);
      const tr = lv.filter(x => (x.t || LC.leaveKind(x)) && LC.leaveKind(x)!=='대체' && LC.leaveKind(x)!=='유계결근' && x.st !== '대체').reduce((a, x) => a + LC.leaveDays(x, H, f, l), 0);   // v28.21 : 훈련 + 출산 · 경조 (연차 아님)
      const pend = all.filter(isPend).reduce((a, x) => a + LC.leaveDays(x, H, f, l), 0);
      const du = (d.duty || []).filter(u => u.s === s.id && u.d >= f && u.d <= l);
      const annualLv=d.leaves.filter(x=>x.s===s.id&&x.d2>=yf&&x.d1<=yl&&!isPend(x));
      const annualDays=annualLv.filter(x=>!x.t&&!LC.leaveKind(x)).reduce((a,x)=>a+LC.leaveDays(x,H,yf,yl),0);
      const annualDuties=(d.duty||[]).filter(u=>u.s===s.id&&u.d>=yf&&u.d<=yl);
      const annualAlt=annualDuties.filter(u=>u.a).length+annualLv.filter(x=>LC.leaveKind(x)==='대체'&&x.st!=='대체').reduce((a,x)=>a+LC.leaveDays(x,H,yf,yl),0);
      const alt=(d.duty||[]).filter(u=>u.s===s.id&&u.a>=f&&u.a<=l).length+lv.filter(x=>LC.leaveKind(x)==='대체'&&x.st!=='대체').reduce((a,x)=>a+LC.leaveDays(x,H,f,l),0);
      const trk = [...new Set(lv.filter(x => x.st !== '대체').map(x => x.t ? '훈련' : LC.leaveKind(x)).filter(k => k && k !== '대체' && k !== '유계결근'))][0] || '';
      return { s, days, trk, half: lv.filter(x => x.h).length, tr, pend, sat: du.length, alt, grant:s.grant, rem:s.grant!=null?s.grant-annualDays:null, annualUnused:annualDuties.length-annualAlt, n: all.length };
    }).filter(r => own || r.s.roster || r.n || r.sat).filter(r => own || !L.part || L.part.split(',').includes(partOf(r.s.grp)));   // v28.50 : 파트 고르기
    const SF2 = A.colFilter({ key: 'lvsum', scope: '.lvsum2', redraw: () => drawSum(), base: () => rows0, cols: [
      ['grp', '그룹', r => r.s.grp, GORD], ['grade', '등급', r => r.s.grade, GRADES],
      ['rem', '잔여', r => r.rem == null ? '' : r.rem < 0 ? '마이너스' : r.rem <= 2 ? '2일 이하' : '3일 이상', ['마이너스', '2일 이하', '3일 이상']]] });
    const rows = SF2.filter(rows0);
    const k = L.sumSort || 'grp';
    const SK = { name: r => r.s.name, grp: r => orgKey(r.s), days: r => -r.days, sat: r => -r.sat, rem: r => r.rem == null ? 1e9 : r.rem };
    rows.sort((a, b) => { const x = SK[k](a), z = SK[k](b); return typeof x === 'string' ? LC.ko(x, z) : x - z; });
    const th = (key, t, num, fk) => `<th class="${num ? 'num ' : ''}sort${k === key ? ' on' : ''}" data-k="${key}">${t}${fk && !own ? ' ' + SF2.ico(fk) : ''}</th>`;
    if (own) {                                     // v28.2 : 사원 본인은 숫자 칸 4개
      const r = rows[0];
      body().innerHTML = !r ? '<div class="muted" style="padding:20px">자료 없음</div>' : `<div class="muted" style="margin-bottom:8px">${monthLabel} · 선택 월 확정 실적 · 잔여는 연간 기준 · 칸을 누르면 내역</div>
        <div class="lvtiles" data-s="${r.s.id}">
          <div class="card"><span>연차 사용</span><b>${r.days}<small>일</small></b><em>${[r.half ? '반차 ' + r.half + '회 포함' : '', r.pend ? '신청중 ' + r.pend + '일' : '', r.tr ? '훈련·경조·병가 ' + r.tr + '일' : ''].filter(Boolean).join(' · ') || '&nbsp;'}</em></div>
          <div class="card"><span>잔여</span><b class="${r.rem != null && r.rem < 0 ? 'red' : ''}">${r.rem == null ? '-' : r.rem}<small>${r.rem == null ? '' : '일'}</small></b><em>${r.grant == null ? '부여일수 없음' : '부여 ' + r.grant + '일'}</em></div>
          <div class="card"><span>토요근무</span><b>${r.sat}<small>회</small></b><em>&nbsp;</em></div>
          <div class="card"><span>대체휴무</span><b>${r.alt}<small>회</small></b><em>${r.annualUnused > 0 ? '올해 아직 안 쓴 ' + r.annualUnused + '회' : '&nbsp;'}</em></div></div>`;
      const t = A.$('.lvtiles[data-s]'); if (t) t.onclick = () => sumDetail(r.s.id);
      return;
    }
    // v36.56 : 휴가 통계 = 그룹별 명단 (한 화면) · 이 달 연차 · 토요 · 대체 + 재계약부터 쓴 연차 · 이름을 누르면 전부
    const hasC = !!d.ctr, so = L.sum8 || 'grp', cum = r => { const c = ctrOf(r.s.id); return c ? c.u : -1; };
    const nm8 = r => `<span class="n" title="${A.esc(r.s.grp || '')}${r.s.grade ? ' · ' + A.esc(r.s.grade) : ''}">${so === 'grp' ? '' : dot8(r.s)}<b class="${isMgr(r.s.name) ? 'mg' : ''}">${A.esc(r.s.name)}</b>${r.tr ? `<small title="${r.tr}일">${r.trk}</small>` : ''}</span>`;
    const ln8 = r => { const c = ctrOf(r.s.id); return `<div class="s8r" data-s="${r.s.id}">${nm8(r)}<span class="y">${r.days || ''}${r.pend ? `<small>+${r.pend}</small>` : ''}</span><span>${r.sat || ''}</span><span>${r.alt || ''}</span>${hasC ? `<span class="c">${c ? +c.a.slice(5, 7) + '월' : '–'}</span><span class="u">${c ? c.u : ''}</span>` : ''}</div>`; };
    const hd8 = `<div class="s8r h"><span class="n">이름</span><span title="이 달 확정 연차(일)">연차</span><span title="이 달 토요근무(회)">토요</span><span title="이 달 대체휴무(회)">대체</span>${hasC ? '<span title="재계약하는 달 (입사일 기준)">재계약</span><span title="재계약한 날부터 오늘까지 쓴 연차(일)">누적</span>' : ''}</div>`;
    const sum = (g, f) => Math.round(g.reduce((a, x) => a + f(x), 0) * 10) / 10;
    let cols;
    if (so === 'grp') { const GG = GORD.filter(g => rows0.some(r => r.s.grp === g)).concat([...new Set(rows0.map(r => r.s.grp || ''))].filter(g => !GORD.includes(g)));
      const R1 = rows0.slice().sort((a, b) => orgCmp(a.s, b.s)), box = g => { const m = R1.filter(r => (r.s.grp || '') === g); return `<div class="s8c" style="--gc:${A.gcol(g)}"><div class="t"><b>${A.esc(g || '기타')}</b><span>${m.length}명</span><em>연차 ${sum(m, x => x.days)} · 토요 ${sum(m, x => x.sat)}</em></div>${hd8}${m.map(ln8).join('')}</div>`; };
      const big = GG.filter(g => rows0.filter(r => (r.s.grp || '') === g).length > 9), sm = GG.filter(g => !big.includes(g)); cols = big.map(box); let cur = [], n = 0;
      sm.forEach(g => { const k = rows0.filter(r => (r.s.grp || '') === g).length + 3; if (cur.length && n + k > 21) { cols.push(cur.map(box).join('')); cur = []; n = 0; } cur.push(g); n += k; }); if (cur.length) cols.push(cur.map(box).join('')); }
    else { const F = { days: r => r.days, sat: r => r.sat, cum }[so], R2 = rows0.slice().sort((a, b) => F(b) - F(a) || orgCmp(a.s, b.s)), w = body().clientWidth || 1600, n = Math.max(1, Math.min(6, Math.floor(w / 270))), per = Math.ceil(R2.length / n);
      cols = Array.from({ length: n }, (_, i) => R2.slice(i * per, (i + 1) * per)).filter(z => z.length).map(z => `<div class="s8c" style="--gc:#94a3b8">${hd8}${z.map(ln8).join('')}</div>`); }
    body().innerHTML = rows0.length ? `<div class="s8g${hasC ? '' : ' nc'}">${cols.map(c => `<div>${c}</div>`).join('')}</div>` : '<div class="card muted" style="padding:30px;text-align:center">자료 없음</div>';
    if (A.$('#lv8g')) { A.$('#lv8g').innerHTML = groups8();
      A.$('#lv8s').innerHTML = `<span class="s8b">${rows0.length}명 · 연차 <b>${sum(rows0, x => x.days)}</b>일 · 토요 <b>${sum(rows0, x => x.sat)}</b>회</span><span class="so8">${[['grp', '그룹별'], ['days', '연차순'], ['sat', '토요순']].concat(hasC ? [['cum', '누적순']] : []).map(([k, t]) => `<button data-so="${k}" class="${so === k ? 'on' : ''}">${t}</button>`).join('')}</span>`;
      A.$$('[data-so]').forEach(b => (b.onclick = () => { L.sum8 = b.dataset.so; drawSum(); }));
      if (d.canEdit && !A.$('#cfside').innerHTML) drawConf(A.$('#cfside'), 'side'); }
    A.$$('[data-pt]').forEach(b => (b.onclick = () => { ptPick(b.dataset.pt); drawSum(); }));
    A.$$('.s8r[data-s]').forEach(el => (el.onclick = () => sumDetail(el.dataset.s)));
    function sumDetail(sid) { {
      const s = staffById(sid), lv = d.leaves.filter(x => x.s === s.id && x.d2 >= f && x.d1 <= l).sort((a, b) => LC.ko(a.d1, b.d1));
      const du = (d.duty || []).filter(u => u.s === s.id && u.d >= f && u.d <= l);
      const ct = ctrOf(sid), rr = rows0.find(x => x.s.id === sid), used = !ct ? [] : (ct.l || []);
      A.modal(`<h3>${A.esc(s.name)} <span class="muted" style="font-size:13px">${A.esc(s.grp || '')}${s.grade ? ' · ' + A.esc(s.grade) : ''}</span></h3>${ctrLine(sid)}
        ${used.length ? `<div class="cd8">${used.map(x => `<span class="${x.slice(0, 10) > A.S.today ? 'pl' : ''}">${md(x.slice(0, 10))}${x.length > 10 ? ' 반차' : ''}</span>`).join('')}</div>` : ''}
        ${rr ? `<div class="muted" style="margin:10px 0 6px"><b style="color:var(--ink)">${monthLabel}</b> · 연차 ${rr.days}일${rr.half ? ' (반차 ' + rr.half + '회)' : ''}${rr.pend ? ' · 신청중 ' + rr.pend + '일' : ''}${rr.tr ? ' · 훈련·경조·병가 ' + rr.tr + '일' : ''} · 대체휴무 ${rr.alt}회${rr.grant != null ? ' · 부여 ' + rr.grant + '일 · 연간 잔여 ' + rr.rem + '일' : ''}</div>` : ''}
        <div style="max-height:60vh;overflow:auto"><table class="list"><thead><tr><th>기간</th><th class="num">일수</th><th>사유</th><th>상태</th></tr></thead><tbody>
        ${lv.map(x => `<tr class="click" data-l="${x.id}"><td>${mdw(x.d1)}${x.d2 !== x.d1 ? ' ~ ' + mdw(x.d2) : ''}${x.h ? ' ' + x.h : ''}${x.t ? ' (훈)' : ''}${x.st === '대체' ? ' (토요 대체 → ' + md(x.as) + ' 토요근무)' : LC.leaveKind(x) ? ' (' + LC.leaveKind(x) + (LC.leaveKind(x)==='유계결근'?'':'휴가') + ')' : ''}</td><td class="num">${LC.leaveDays(x, H, f, l)}</td><td>${A.esc(x.r || '')}</td><td>${tag9(x)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">연차 없음</td></tr>'}</tbody></table>
        <div style="margin-top:10px"><b>주말근무 ${du.length}회</b> <span class="muted">${du.map(u => md(u.d) + (u.a ? '→' + md(u.a) : '')).join(' · ')}</span></div></div>
        <div class="acts"><button data-n>닫기</button></div>`, (bg, close) => {
        A.$('[data-n]', bg).onclick = close;
        A.$$('tr[data-l]', bg).forEach(t => (t.onclick = () => { close(); leaveModal({ edit: d.leaves.find(x => x.id === t.dataset.l) }); }));
      }, 'md lve8');
    } }
  }

  // ------------------------------------------------------------ 인원·설정
  function drawSet() {
    const d = D(), K = kv(), caps = K.caps || {};
    const q = (L.setQ || '').trim();
    const list = curList().filter(s => !q || s.name.includes(q) || (s.grp || '').includes(q) || (s.grade || '') === q);
    const SF = A.colFilter({ key: 'lvset', scope: '.lvsetl', redraw: () => drawSet(), base: () => list.filter(s => s.roster || s.status !== '퇴사'), cols: [
      ['grp', '그룹', s => s.grp, GORD], ['title', '직책', s => s.title], ['grade', '연차 등급', s => s.grade, GRADES], ['off', '토요제외', s => s.off],
      ['roster', '토요명단', s => s.roster ? '포함' : '제외'], ['status', '상태', s => s.status]] });
    const sel = (cls, opts, v) => `<select class="${cls}">${opts.map(o => `<option ${o === (v || '') ? 'selected' : ''}>${o}</option>`).join('')}${v && !opts.includes(v) ? `<option selected>${A.esc(v)}</option>` : ''}</select>`;
    const row = s => `<tr data-id="${s.id}"><td><input class="f-name" value="${A.esc(s.name)}"></td><td><input class="f-grp w6" value="${A.esc(s.grp || '')}" list="lvgl"></td><td><input class="f-title w6" value="${A.esc(s.title || '')}"></td>
      <td>${sel('f-grade', [''].concat(GRADES), s.grade)}</td><td>${sel('f-off', OFFS, s.off)}</td><td style="text-align:center"><input type="checkbox" class="f-roster" ${s.roster ? 'checked' : ''}></td>
      <td><input class="f-status w6" value="${A.esc(s.status || '')}"></td><td><input class="f-grant w4" value="${s.grant == null ? '' : s.grant}" inputmode="decimal"></td>
      <td><input class="f-empno w8" value="${A.esc(s.empno || '')}"></td><td><input class="f-rank w5" value="${A.esc(s.rank || '')}"></td><td><input class="f-level w3" value="${A.esc(s.level || '')}"></td><td><input class="f-job w5" value="${A.esc(s.job || '')}"></td><td><input class="f-seq w3" value="${s.seq == null ? '' : s.seq}"></td>
      <td><b class="x" title="삭제 (기록이 없을 때만)">✕</b></td></tr>`;
    const hol = (K.holidays || []).slice().sort((a, b) => LC.ko(a.d, b.d));
    const own = d.owners || {};
    (A.$('#set8') || body()).innerHTML = `
      <div class="lvset">
        <details class="card lvsetd" ${L.setOpen || SF.n() ? 'open' : ''}><summary><b>인원 (토요 명단)</b> <span class="muted">${curList().length}명 · 토요명단 ${d.staff.filter(s => s.roster && s.cur !== false).length} · 고치는 곳은 [인원 관리]</span><span class="tg">명단 보기</span>${A.S.me && A.S.me.role === '관리자' ? '<button class="sm" id="lvgoppl">인원 관리로 가기</button>' : ''}</summary>
          ${SF.n() ? `<div class="toolbar">${SF.bar()}</div>` : ''}
          <div style="max-height:calc(100vh - 330px);overflow:auto"><table class="list lvsetl"><thead><tr><th>이름</th>${['grp', 'title', 'grade', 'off', 'roster', 'status'].map(k => SF.th(k)).join('')}<th class="num">부여일수</th></tr></thead>
          <tbody>${(() => { const L2 = SF.filter(list.filter(s => s.roster || s.status !== '퇴사')); return L2.map((s, i) => A.ghd(L2, i, x => x.grp || '', 8, g => [g.length + '명', '토요명단 ' + g.filter(x => x.roster).length]) + `<tr class="gc" style="--gc:${A.gcol(s.grp)}"><td><b>${A.esc(s.name)}</b></td><td>${A.gdot(s.grp || '').replace(/>[^<]*$/, '>')}</td><td>${A.esc(s.title || '')}</td><td>${A.esc(s.grade || '')}</td><td>${A.esc(s.off || '')}</td><td>${s.roster ? '✓' : '-'}</td><td>${A.esc(s.status || '')}</td><td class="num">${s.grant == null ? '' : s.grant}</td></tr>`).join(''); })()}</tbody></table></div></details>
        <div class="lvset2">
          <div class="card"><b>요일별 휴무 상한</b> <span class="muted">(연차+대체휴무 · 넘으면 빨갛게 표시)</span>
            <div class="row" style="gap:8px;margin-top:8px">${['월', '화', '수', '목', '금'].map((w, i) => `<label class="fld"><span>${w}</span><input class="capi w4" data-w="${i + 1}" value="${caps[i + 1] || ''}" inputmode="numeric"></label>`).join('')}<button id="lvcap">저장</button></div></div>
          <div class="card"><b>토요근무 주당 구성표</b> <span class="muted">(위에서부터 칸 순서)</span>
            <div class="lvslots">${(K.slots || Array(16).fill('')).map((x, i) => `<label>${i + 1} ${sel('slot', ['', '매니저', '파트장', '사원'], x)}</label>`).join('')}</div><button id="lvslot">저장</button></div>
          <div class="card"><b>매니저 표시 명단</b> <span class="muted">(파란 글씨 · 엑셀 AZ열)</span>
            <input id="lvmgr" value="${A.esc((K.managers || []).join(', '))}" style="width:100%;margin-top:6px"><button id="lvmg" style="margin-top:6px">저장</button></div>
          <div class="card"><b>공휴일</b> <span class="muted">(달력 빨간 표시 · 연차일수에서 제외)</span>
            <div class="lvhol">${hol.map(h => `<span class="lc big">${h.d.slice(0, 4) !== String(L.year) ? h.d.slice(2, 4) + '년 ' : ''}${md(h.d)} ${A.esc(h.n)} <b data-hd="${h.d}">✕</b></span>`).join('')}</div>
            <div class="row" style="gap:6px;margin-top:6px"><input type="date" id="lvhd"><input id="lvhn" placeholder="이름 (예: 회사 휴무)" style="width:160px"><button id="lvha">추가</button></div></div>
        </div>
      </div>`;
    if (A.$('#lvgoppl')) A.$('#lvgoppl').onclick = e => { e.preventDefault(); A.go('people'); };
    SF.bind();
    const dt = A.$('.lvsetd'); if (dt) dt.addEventListener('toggle', () => (L.setOpen = dt.open));
    if (A.$('#lvsq')) A.$('#lvsq').oninput = e => { L.setQ = e.target.value; const p = e.target.selectionStart; drawSet(); const i = A.$('#lvsq'); i.focus(); i.setSelectionRange(p, p); };
    const saveRow = tr => (tr._q = (tr._q || Promise.resolve()).then(() => saveRow1(tr)));   // 한 줄씩 차례로 (새 줄이 두 번 생기지 않게)
    const saveRow1 = async tr => {
      const g = c => A.$('.' + c, tr), s = d.staff.find(x => x.id === tr.dataset.id) || {};
      const st = { id: tr.dataset.id.startsWith('new') ? '' : tr.dataset.id, name: g('f-name').value.trim(), grp: g('f-grp').value.trim(), title: g('f-title').value.trim(), grade: g('f-grade').value,
        off: g('f-off').value, roster: g('f-roster').checked, status: g('f-status').value.trim(), grant: g('f-grant').value.trim(), empno: g('f-empno').value.trim(), rank: g('f-rank').value.trim(),
        level: g('f-level').value.trim(), job: g('f-job').value.trim(), seq: g('f-seq').value.trim(), memo: s.memo || '' };
      if (!st.name) return;
      try {
        const r = await A.api('lvSaveStaff', { staff: st });
        d.staff = d.staff.filter(x => x.id !== r.staff.id && x.id !== tr.dataset.id).concat(r.staff); tr.dataset.id = r.staff.id; reindex();
        tr.classList.add('saved'); setTimeout(() => tr.classList.remove('saved'), 600);
      } catch (e) { A.toast(e.message, true); }
    };
    A.$$('.lvst2 tbody tr').forEach(tr => {
      A.$$('input,select', tr).forEach(el => (el.onchange = () => saveRow(tr)));
      A.$('.x', tr).onclick = async () => {
        if (tr.dataset.id.startsWith('new')) { tr.remove(); return; }
        const s = d.staff.find(x => x.id === tr.dataset.id);
        if (!(await A.confirmBox(A.esc(s.name) + ' 을(를) 인원에서 지울까요?<br><span class="muted">연차·토요 기록이 있으면 지울 수 없습니다 (토요명단 체크만 끄세요).</span>', '삭제'))) return;
        try { await A.api('lvDelStaff', { id: s.id }); d.staff = d.staff.filter(x => x.id !== s.id); reindex(); drawSet(); } catch (e) { A.toast(e.message, true); }
      };
    });
    if (A.$('#lvsadd')) A.$('#lvsadd').onclick = () => {
      const tb = A.$('.lvst2 tbody'), tmp = document.createElement('tbody');
      tmp.innerHTML = row({ id: 'new' + Date.now(), name: '', roster: true }); const tr = tmp.firstElementChild; tb.prepend(tr);
      A.$$('input,select', tr).forEach(el => (el.onchange = () => saveRow(tr))); A.$('.x', tr).onclick = () => tr.remove(); A.$('.f-name', tr).focus();
    };
    const setKv = async (k, v, msg) => { try { await A.api('lvSetKv', { k, v }); d.kv[k] = v; reindex(); A.toast(msg); drawSet(); } catch (e) { A.toast(e.message, true); } };
    A.$('#lvcap').onclick = () => { const v = {}; A.$$('.capi').forEach(i => { if (+i.value > 0) v[i.dataset.w] = +i.value; }); setKv('caps', v, '요일별 상한을 저장했습니다'); };
    A.$('#lvslot').onclick = () => setKv('slots', A.$$('select.slot').map(s => s.value), '구성표를 저장했습니다');
    A.$('#lvmg').onclick = () => setKv('managers', A.$('#lvmgr').value.split(/[,\s]+/).map(x => x.trim()).filter(Boolean), '매니저 명단을 저장했습니다');
    A.$$('[data-hd]').forEach(x => (x.onclick = () => setKv('holidays', (K.holidays || []).filter(h => h.d !== x.dataset.hd), '공휴일을 지웠습니다')));
    A.$('#lvha').onclick = () => {
      const dd = A.$('#lvhd').value, n = A.$('#lvhn').value.trim() || '휴일'; if (!dd) return A.toast('날짜를 고르세요', true);
      setKv('holidays', (K.holidays || []).filter(h => h.d !== dd).concat({ d: dd, n }), '공휴일을 추가했습니다');
    };
  }

  // ------------------------------------------------------------ 엑셀 내보내기 (원본 양식 · 확정된 연차만)
  async function exportXlsx() {
    const d = D(), y = String(L.year), months = new Set(), leaves = d.leaves.filter(l => !isPend(l));
    leaves.forEach(x => { for (let t = x.d1; t <= x.d2; t = LC.addDays(t, 1)) if (t.slice(0, 4) === y) months.add(LC.ymOf(t)); });
    (d.duty || []).forEach(u => { if (u.d.slice(0, 4) === y) months.add(LC.ymOf(u.d)); });
    if (A.S.today.slice(0, 4) === y) months.add(A.S.today.slice(0, 7));
    if (!months.size) return A.toast('내보낼 자료가 없습니다', true);
    const sorted = [...months].sort(), list = []; for (let m = sorted[0]; m <= sorted[sorted.length - 1]; m = nextYm(m, 1)) list.push(m);
    const bym = Object.keys(kv().batches || {}).filter(k => k.slice(0, 4) === y).sort().pop() || L.ym;
    const pend = d.leaves.length - leaves.length;
    try {
      A.toast('엑셀 만드는 중…');
      // v28.20 : 원본 달력 양식 그대로 + 오른쪽은 파트별 연차 기록 (토요·시작·끝 시트와 사유 기록부·토요 표는 숨김)
      const r = await LC.buildXlsx(JSZip, LEAVE_TPL_B64, { year: L.year, months: list, staff: d.staff, leaves, duty: d.duty, kv: d.kv, batchYm: bym, clean: true });
      const blob = await r.zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      A.saveBlob(blob, y.slice(2) + '년 연차관리.xlsx');
      A.toast(list.length + '개월 엑셀을 받았습니다' + (pend ? ' · 확정 전 ' + pend + '건 제외' : ''));
    } catch (e) { A.toast('엑셀 만들기 실패 : ' + e.message, true); }
  }

  // ------------------------------------------------------------ 원본 엑셀 가져오기
  function importXlsx() {
    const fi = document.createElement('input'); fi.type = 'file'; fi.accept = '.xlsm,.xlsx';
    fi.onchange = async () => {
      const f = fi.files[0]; if (!f) return;
      let p; try { p = await LC.parseWorkbook(JSZip, await f.arrayBuffer()); } catch (e) { return A.toast('읽기 실패 : ' + e.message, true); }
      const co = p.info.calOnly;
      A.modal(`<h3>원본 엑셀 가져오기</h3><div class="muted">${A.esc(f.name)}</div>
        <table class="list" style="margin:10px 0"><tbody>
          <tr><td>월 시트</td><td><b>${p.info.months.length}개</b> <span class="muted">${p.info.months.map(m => +m.slice(5) + '월').join(', ')}</span></td></tr>
          <tr><td>인원</td><td><b>${p.staff.length}명</b> <span class="muted">(토요 명단 ${p.info.roster}명 포함)</span></td></tr>
          <tr><td>연차 기록</td><td><b>${p.leaves.length}건</b> <span class="muted">(중복 제거)</span></td></tr>
          <tr><td>토요근무</td><td><b>${p.duty.length}건</b> <span class="muted">(토요일 ${new Set(p.duty.map(u => u.d)).size}개 · 대체휴무 ${p.duty.filter(u => u.a).length}건)</span></td></tr>
          <tr><td>설정</td><td>주당 구성표 ${p.kv.slots.filter(Boolean).length}칸 · 매니저 ${p.kv.managers.length}명${Object.keys(p.kv.batches).length ? ' · 배정 묶음 ' + Object.keys(p.kv.batches).join(',') : ''}</td></tr>
        </tbody></table>
        ${co.length ? `<label class="lvchk"><input type="checkbox" id="lvco" checked> 기록부에는 없고 <b>달력에만 적힌 ${co.length}건</b>도 연차로 넣기 <span class="muted">(사유 "달력 직접 입력")</span></label><div class="muted" style="font-size:12px;margin:2px 0 8px">${A.esc(co.slice(0, 12).map(x => md(x.d) + ' ' + x.name).join(' · '))}${co.length > 12 ? ' …' : ''}</div>` : ''}
        ${p.info.warn.length ? `<div class="warn" style="font-size:12px">${A.esc(p.info.warn.slice(0, 6).join(' / '))}${p.info.warn.length > 6 ? ' …' : ''}</div>` : ''}
        <div class="warn">⚠ 지금 웹에 있는 <b>연차·토요 자료가 모두 이 파일 내용으로 바뀝니다.</b> (업무데이터는 그대로)${(() => { const n1 = (D() && D().leaves || []).filter(isPend).length, n2 = (D() && D().swaps || []).filter(w => w.st === '요청').length; return n1 + n2 ? '<br><b>처리 전 신청 ' + n1 + '건 · 토요 요청 ' + n2 + '건도 지워집니다.</b>' : ''; })()}<br>계속하려면 아래 칸에 <b>가져오기</b> 네 글자를 직접 입력하세요.</div>
        <input id="lvcf" placeholder="여기에 직접 입력 : 가져오기" autocomplete="off"><div class="acts"><button data-n>취소</button><button class="primary" data-y>가져오기</button></div>`, (bg, close) => {
        A.$('[data-n]', bg).onclick = close;
        A.$('[data-y]', bg).onclick = async () => {
          if (A.$('#lvcf', bg).value.normalize('NFC').replace(/\s+/g, '') !== '가져오기') { A.toast('아래 칸에 가져오기 네 글자를 직접 입력하세요', true); A.$('#lvcf', bg).focus(); return; }
          const leaves = p.leaves.slice();
          if (A.$('#lvco', bg) && A.$('#lvco', bg).checked) co.forEach(x => { const s = p.staff.find(z => z.name === x.name); if (s) leaves.push({ s: s.id, d1: x.d, d2: x.d, r: '달력 직접 입력', h: '', t: x.train }); });
          const kv2 = { slots: p.kv.slots, managers: p.kv.managers, batches: p.kv.batches };
          try {
            const body = { confirm: A.$('#lvcf', bg).value.normalize('NFC').replace(/\s+/g, ''), data: { staff: p.staff, leaves, duty: p.duty, kv: kv2 } };
            let r;
            try { r = await A.api('lvImport', body); }
            catch (e) {                                                   // 웹에서 넣은 연차가 사라지는 경우 한 번 더 확인
              if (!/^\[웹연차\]/.test(e.message)) throw e;
              if (!(await A.confirmBox('<b>' + A.esc(e.message.replace('[웹연차] ', '')) + '</b><br>보통은 다시 가져오지 않습니다. 필요하면 먼저 <b>[⬇ 엑셀 (전체)]</b>로 지금 내용을 받아 두세요.<br><span class="muted">바뀌기 전 자료는 관리자 설정 › 지운 자료 보관함에 180일 보관됩니다.</span>', '그래도 엑셀로 모두 바꾸기'))) return;
              r = await A.api('lvImport', Object.assign(body, { force: true }));
            }
            close(); A.toast('가져오기 완료 : 인원 ' + r.staff + ' · 연차 ' + r.leaves + ' · 토요 ' + r.duty);
            L.ym = p.info.months[p.info.months.length - 1]; L.data = null; L.tab = 'cal'; render(L.main);
          } catch (e) { A.toast(e.message, true); }
        };
      }, 'md');
    };
    fi.click();
  }

  window.Leave = { init, render, prefetch, counts: () => L.counts, reset: () => { if (window.ActualAttendance) window.ActualAttendance.reset(); L.data = null; L.year = null; L.counts = null; L.tab = null; L.ym = null; L.part = ''; L.pAuto = false; L.recQ = ''; L.recPart = ''; L.setQ = ''; L.showPend = true; L.sumSort = null; L.main = null; L.ix = null; } };
})();
