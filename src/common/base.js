  const C = window.Core;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const f2 = v => (v == null || !isFinite(v)) ? '-' : (Math.round(v * 100) / 100).toFixed(2);
  // v36.85 : 근무일 = 평일 + 토요 + 공식 야근(510분 = 1일) — 평가평균이 나누는 일수와 같게 소수로 표시 · 계산은 그대로
  const wdN = v => String(Math.round((+v || 0) * 100) / 100), wdTot = m => m.c4 + m.d4 + (m.ot || 0), wdTip = m => `평일 ${wdN(m.c4)} · 토요 ${wdN(m.d4)}${m.ot > 0 ? ` · 공식 야근 ${wdN(m.ot)}일 (${m.otMin}분)` : ''}`;
  const pct = v => (v == null || !isFinite(v)) ? '-' : (Math.round(v * 1000) / 10).toFixed(1) + '%';
  const ymLabel = ym => ym ? (ym.slice(2, 4) + '년 ' + (+ym.slice(5, 7)) + '월') : '';
  const dLabel = s => { const d = new Date(s + 'T00:00:00'); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + C.WD[d.getDay()] + ')'; };
  const APP = $('#app');
  // v33.52 : 조립QC(2번째 검수 앱) 판별 — 앱 자체 표시 PCABQC 가 가장 확실 · 예전 설치본은 주소 ui=2 · 저장소 표시
  const IS_QC = /PCABCam\//.test(navigator.userAgent) && (() => { const u = /PCABQC\//.test(navigator.userAgent), q = /[?&]ui=2\b/.test(location.search); try { if (u || q) localStorage.setItem('q1v2', '1'); return u || q || localStorage.getItem('q1v2') === '1'; } catch (e) { return u || q; } })();

  const S = {
    token: sessionStorage.getItem('tk') || (IS_QC ? (() => { try { return localStorage.getItem('tkq') || ''; } catch (e) { return ''; } })() : ''),   // v33.52 : 조립QC 는 앱을 닫아도 로그인 유지 (서버 14시간 제한) me: null, periods: [], today: C.ymd(new Date()),
    view: 'input', target: null, date: null, day: null, dirty: false, saving: false, timer: null,
    monthYm: null, manageYm: null, manageGroup: '',
  };

  // 업무데이터 입력 전용 전체화면: 저장 중인 데이터·표의 글씨·열 너비는 변경하지 않는다.
  function setInputFocus(enabled) {
    const on = !!enabled && S.view === 'input';
    document.body.classList.toggle('input-focus', on);
    const b = $('#inputFocus');
    if (b) {
      b.textContent = on ? '⤢ 전체화면 해제' : '⛶ 전체화면';
      b.setAttribute('aria-pressed', String(on));
      b.title = on ? '일반 화면으로 돌아가기 (Esc)' : '상단·왼쪽 메뉴를 숨기고 입력 영역 확장';
    }
    fitSoon();
    if (on) {
      // 브라우저가 허용하면 진짜 전체화면, 허용하지 않으면 메뉴 숨김 모드로 동작.
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          const p = document.documentElement.requestFullscreen();
          if (p && p.catch) p.catch(() => {});
        }
      } catch (_) { /* 사이트 내부 확장은 이미 활성화됨 */ }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      try { const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
    }
  }
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.classList.contains('input-focus')) setInputFocus(false);
  });
  // v29.46 : 전체화면일 때 표가 화면 너비보다 넓으면 표만 자동 축소 (24인치 등). 최소 70%, 넓은 화면은 100% 그대로.
  function fitGrid() {
    const t = document.querySelector('#main .gridwrap > #grid'), w = t && t.parentElement, bt = $('#inputFocus');
    if (!t) return;
    const on = document.body.classList.contains('input-focus');
    t.style.zoom = '';
    let z = 1;
    if (on) {
      const need = t.scrollWidth, have = w.clientWidth - 2;
      if (need > have && need > 0) z = Math.max(0.7, Math.floor(have / need * 1000) / 1000);
      if (z < 1) t.style.zoom = String(z);
    }
    if (bt) bt.textContent = on ? (z < 1 ? `⤢ 전체화면 해제 · ${Math.round(z * 100)}%` : '⤢ 전체화면 해제') : '⛶ 전체화면';
  }
  let fitRaf = 0;
  const fitSoon = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(() => requestAnimationFrame(fitGrid)); };
  window.addEventListener('resize', fitSoon);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !document.fullscreenElement && document.body.classList.contains('input-focus') && !document.querySelector('.modal-bg, .hr-ov')) setInputFocus(false);
  });

  // ------------------------------------------------ 공통
  function toast(msg, err) {
    const t = $('#toast'); t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
    clearTimeout(toast._t); toast._t = setTimeout(() => (t.className = ''), err ? 3800 : 2200);
  }
  // 같은 요청을 다시 보내도 결과가 같은 것만 자동 재시도
  const SAFE_RETRY = new Set(['me', 'lvGet', 'getDay', 'saveDay', 'deleteDay', 'getMonth', 'getPeriodDays', 'setTarget', 'listUsers', 'listDates', 'ping', 'login', 'logout', 'register', 'backup']);
  const API_HEADERS = () => { const h = { apikey: SB_KEY, 'Content-Type': 'application/json' }; if (/^eyJ/.test(SB_KEY)) h.Authorization = 'Bearer ' + SB_KEY; return h; };
  function perf() { /* v29.00: on-screen developer timing retired. */ }
  // v28.54 : 관리자 '직급별 화면 미리보기' — 읽기만 허용, 저장·수정 요청은 보내지 않음
  const PV_READ = new Set(['me', 'logout', 'orgView', 'prGet', 'prWho', 'listUsers', 'getMonth', 'getDay', 'getPeriodDays', 'listDates', 'daily', 'people', 'roster', 'stats', 'boardInfo', 'mfgList', 'mfgCheck', 'attList', 'goalCfg',
    'hrMeta', 'hrMonth', 'hrRank', 'hrCfg', 'hrHistory', 'hrAtt', 'hrMyAtt', 'hrLog', 'hrExportAll', 'lvGet', 'lvActualSyncInfo', 'eduList', 'eduNotice', 'accNotice', 'accList', 'accItem', 'accXlInfo', 'bkList', 'wtList', 'wtGet', 'mgList', 'calList', 'previewPeople', 'previewCheck', 'previewAccounts']);   // v34.29 : satPay 는 읽기/쓰기 모두 서버가 관리자만 허용
  const PV_COND = new Set(['editReq', 'asmOt', 'autoBkKey', 'trash', 'accAdmins']);   // 값 없이 부르면 조회
  const pvRead = (a, d) => (a === 'satPlan' && d && ['get', 'pop'].includes(d.op)) || (a === 'otPlan' && d && ['get', 'stats'].includes(d.op)) || (a === 'mfgStock' && d && ['get', 'saved'].includes(d.op)) || (a === 'lo' && ['can','get','probe','watch','stats'].includes(d?.op)) || (S.pv&&a==='pa'&&['srCan','srGet','srStats','srAutoList','srAutoStats'].includes(d?.op)) || (S.pv?.mode==='lead' && ((a==='defect' && d && ['can','stats'].includes(d.op)) || (a==='pa' && d && ['can','get'].includes(d.op)))) || PV_READ.has(a) || (a === 'pre' && d && ['get', 'rep'].includes(d.op)) || (a === 'sp3') || (a === 'sp' && d && ['can', 'get', 'hist'].includes(d.op)) || (a === 'prMob' && d && d.op === 'list') || (PV_COND.has(a) && !['op', 'mode', 'min', 'id', 'name', 'names'].some(k => d && d[k] != null && d[k] !== ''));
  // v35.99 : 전송량 절약 — 무거운 조회는 같은 요청이면 1분 안에는 받은 것을 다시 씀 · 저장·수정 요청을 보내면 모두 비움
  const API_CACHE = new Map(), API_CACHE_ACT = new Set(['listUsers', 'getMonth', 'attList', 'mgList', 'daily', 'accList', 'hrMonth', 'hrRank', 'people', 'roster', 'orgView', 'stats', 'getPeriodDays', 'listDates', 'boardInfo', 'eduList', 'wtList', 'calList', 'hrMeta', 'hrAtt']);
  async function api(action, data) {
    const ck = API_CACHE_ACT.has(action) && !S.pv && !S.mpv ? action + '|' + (S.token || '') + '|' + JSON.stringify(data || {}) : '';
    if (ck) { const c = API_CACHE.get(ck); if (c && Date.now() - c.t < 60000) return JSON.parse(c.v); }   // v37.03 : 큰 자료도 5분 → 1분 (서버 유료 전환)
    else if (!pvRead(action, data)) API_CACHE.clear();
    const out = await apiRaw(action, data);
    if (ck && out && out.ok !== false) { try { API_CACHE.set(ck, { t: Date.now(), v: JSON.stringify(out) }); if (API_CACHE.size > 60) API_CACHE.delete(API_CACHE.keys().next().value); } catch (e) { } }
    return out;
  }
  async function apiRaw(action, data) {
    if (S.mpv && !pvRead(action, data)) throw new Error('모바일 미리보기에서는 저장되지 않습니다');
    if (S.pv && !pvRead(action, data)) throw new Error('미리보기 중에는 저장·수정되지 않습니다 (아래 [내 화면으로 돌아가기])');
    if (!SB_URL || SB_URL.indexOf('__') === 0) throw new Error('설치가 끝나지 않았습니다: index.html 의 SB_URL / SB_KEY 를 설정하세요');
    const tk0 = S.token;
    const staffPreview = !!(S.pv && S.pv.mode === 'staff' && !['previewCheck','previewPeople','previewAccounts'].includes(action));
    const previewRpc = staffPreview || action === 'previewPeople' || action === 'previewCheck';
    if (action === 'previewAccounts' && realMe().role !== '관리자') throw new Error('권한이 없습니다');
    const body = JSON.stringify({ req: Object.assign({}, data || {}, { action: action === 'previewAccounts' ? 'people' : action === 'previewPeople' ? 'people' : action === 'previewCheck' ? 'check' : action, token: tk0 }, staffPreview ? {previewUserId:S.pv.userId} : {}) });
    const tries = SAFE_RETRY.has(action) ? 3 : 1;
    let res = null, last = '', fatal = '';
    for (let t = 0; t < tries && !res && !fatal; t++) {
      if (t) await new Promise(r => setTimeout(r, 600 * t + Math.random() * 400));
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 20000), t0 = performance.now();
      try {
        const r = await fetch(SB_URL + '/rest/v1/rpc/' + (previewRpc ? 'staff_preview' : 'api'), { method: 'POST', headers: API_HEADERS(), body, signal: ac.signal });
        const txt = await r.text(); let j = null;
        try { j = JSON.parse(txt); } catch (e) { }
        if (r.ok && j && typeof j === 'object' && 'ok' in j) { res = j; perf(action, performance.now() - t0, j._ms); }
        else if (r.status === 401 || r.status === 403) fatal = '서버 접속 키 오류 (index.html SB_KEY 확인)';
        else if (r.status === 404) fatal = previewRpc ? '사원 미리보기 SQL을 먼저 적용해 주세요' : '서버 설정이 안 되어 있습니다 (Supabase SQL 확인)';
        else { last = 'server'; console.warn('[업무데이터] 서버 응답 오류', r.status, txt.slice(0, 300)); }
      } catch (e) { last = navigator.onLine === false ? 'offline' : e.name === 'AbortError' ? 'timeout' : 'net'; console.warn('[업무데이터] 연결 오류', e); }
      finally { clearTimeout(tm); }
    }
    if (fatal) throw new Error(fatal);
    if (!res) {
      if (last === 'offline') throw new Error('인터넷이 끊겼습니다. 연결을 확인해 주세요');
      if (tries === 1) throw new Error('연결이 불안정합니다. 결과 확인 후 다시 누르세요');
      throw new Error('연결이 불안정합니다 (자동 재시도 ' + tries + '회 실패). 잠시 후 다시 해주세요');
    }
    if (!res.ok) {
      // 로그아웃 뒤 늦게 도착한 응답(예전 토큰)은 무시 : 새 로그인 화면 입력이 지워지지 않도록
      if (tk0 && tk0 === S.token && /로그인이 (필요|만료)/.test(res.msg || '')) {
        // 로그인 만료 때 저장 못 한 입력은 잠시 보관했다가 다시 로그인하면 복구
        keepDraft();
        logout(true);
      }
      throw Object.assign(new Error(res.msg || '오류'), action === 'lo' ? {serverRejected:true} : {});
    }
    try {   // v34.29 : 토요 수당근무 표시 — 서버가 보낸 pay 를 doc 에 저장되지 않는 값(_pay)으로 붙여서 daySummary 가 이어받게
      const mark = x => { if (x && x.pay && x.doc && typeof x.doc === 'object') Object.defineProperty(x.doc, '_pay', { value: 1, enumerable: false, configurable: true, writable: true }); };
      if (action === 'getMonth' && res && Array.isArray(res.days)) res.days.forEach(mark);
      else if (action === 'getPeriodDays' && res && res.days && typeof res.days === 'object') Object.values(res.days).forEach(mark);
    } catch (e) { }
    if (['saveDay','deleteDay','setTarget','setTargetGroup'].includes(action)) manageReads = new WeakMap();
    if (['lvSaveLeave','lvDelLeave','lvConfirm','lvSetDuty','lvSatUndo','lvImport','lvSaveStaff','attConfirm','ddAsgSave'].includes(action) || action==='ddOff' && data && (data.kind || data.op==='del')) {
      attReset(); S._teamRows=null; S._chkC=null;
    }
    return res;
  }
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const bgs = document.querySelectorAll('.modal-bg'); const top = bgs[bgs.length - 1]; if (!top || top._lock) return;
    const cx = top.querySelector('[data-n], [data-c]'); if (cx) cx.click(); else top.remove();
  });
  function modal(html, onMount, cls) {
    const bg = document.createElement('div'); bg.className = 'modal-bg' + (/\bdrawer\b/.test(cls || '') ? ' dr' : '');
    bg.innerHTML = '<div class="modal ' + (cls || '') + '">' + html + '</div>';
    document.body.appendChild(bg);
    const close = () => bg.remove();
    // bg._guard : 닫기 전에 물어볼 함수 (저장 안 한 내용) · bg._lock : 바깥 눌러도 안 닫힘
    bg.addEventListener('mousedown', async e => { if (e.target !== bg || bg._lock) return; if (bg._guard && !(await bg._guard())) return; close(); });
    onMount && onMount(bg, close);
    return close;
  }
  function confirmBox(msg, okText, noText) {
    return new Promise(res => {
      modal('<h3>확인</h3><div style="line-height:1.6">' + msg + '</div><div class="acts"><button data-n>' + (noText || '취소') + '</button><button class="primary" data-y>' + (okText || '확인') + '</button></div>', (bg, close) => {
        $('[data-n]', bg).onclick = () => { close(); res(false); };
        $('[data-y]', bg).onclick = () => { close(); res(true); };
      });
    });
  }
  const periodOf = date => S.periods.find(p => p.start <= date && (p.status === '진행' || date <= p.end)) || null;
  const curPeriod = () => S.periods.find(p => p.status === '진행') || S.periods[S.periods.length - 1] || null;
  let workPeriodRead = null;
  async function refreshWorkPeriods() {
    const token = S.token;
    if (!token || Date.now() - (S.workPeriodsAt || 0) < 30000) return;
    if (workPeriodRead?.token === token) return workPeriodRead.promise;
    const read = {token};
    workPeriodRead = read;
    read.promise = api('me').then(r => {
      if (token !== S.token || !Array.isArray(r.periods)) return;
      S.periods = r.periods;
      S.today = r.today || S.today;
      S.workPeriodsAt = Date.now();
    }).catch(() => {}).finally(() => {
      if (workPeriodRead === read) workPeriodRead = null;
    });
    return read.promise;
  }
  const isManager = () => S.me && S.me.role !== '일반';
  // 그룹 색 (모든 화면 공통 · 행 왼쪽 띠 + 그룹 앞 점)
  const GCOL = { '1그룹': '#2563eb', '2그룹': '#e2701e', '3그룹': '#7c3aed', '4그룹': '#db2777', '라인': '#0891b2', '제조': '#a16207', '안정화': '#324a91', '지원': '#64748b', '출력': '#c2410c', '영상': '#a21caf', '팀장': '#334155' };
  const gcol = g => GCOL[g] || '#94a3b8';
  const gdot = g => `<span class="gdot" style="background:${gcol(g)}"></span>${esc(g || '')}`;
  // ---- v28.51 : 팀 목표 · 달성 기준 (귀속월마다, 안 바꾸면 다음 달로 이어짐) · 목표 기준 [개인 | 팀]
  const goalOf = ym => { let g = null; (S.goals || []).forEach(x => { if (ym && x.ym <= ym) g = x; });
    return g ? { ym: g.ym, team: g.team != null && +g.team > 0 ? +g.team : null, ok: +g.ok || 90, warn: +g.warn || 80 } : { ym: null, team: null, ok: 90, warn: 80 }; };
  // v28.99: retain any previously saved custom target in each selector.
  const targetChoices = value => [...new Set(C.TARGETS.concat(+value > 0 ? [+value] : []))].sort((a, b) => a - b);
  const canMonthlyExport = () => isAdm0() && !isRO() && !S.pv;
  const tMode = () => { if (S.view === 'dash') return 'p';   /* v35.24 : 일일 현황은 개인 목표 고정 (저장값은 그대로) */ if (!S.tmode) { try { S.tmode = localStorage.getItem('tmode') === 't' ? 't' : 'p'; } catch (e) { S.tmode = 'p'; } } return S.tmode; };
  const setTMode = m => { S.tmode = m === 't' ? 't' : 'p'; try { localStorage.setItem('tmode', S.tmode); } catch (e) { } };
  const effT = (pt, ym) => tMode() === 't' ? (goalOf(ym).team || 0) : (+pt || 0);          // 지금 기준의 목표
  const pctR = (v, t) => Math.round(v / t * 1000) / 10;                                    // 소수 첫째 자리 (89.9 = 주의)
  const lvOf = (v, t, ym) => { if (!(t > 0)) return null; const p = pctR(v, t), g = goalOf(ym); return p >= g.ok ? 'ok' : p >= g.warn ? 'warn' : 'bad'; };
  const LVC = { ok: 'r-hi', warn: 'r-mid', bad: 'r-lo' };

  // ---- v28.52 : 지원 보정 · 출근 확인 (2026년 11월 귀속부터) — 계산은 core.adjustMonth 하나만 씀
  const adjOn = ym => !!ym && ym >= C.ADJ_START;
  const prevYmP = ym => { const L = S.periods.map(p => p.ym).sort(), i = L.indexOf(ym); return i > 0 ? L[i - 1] : null; };
  const periodRange = ym => { const p = S.periods.find(x => x.ym === ym); return p ? { from: p.start, to: p.end || S.today } : null; };
  const nmKey = n => normName(n || '');
  // 출근 확인 · 업무배정 · 휴무 (귀속월 단위, 권한 범위만)
  async function attOf(ym) {
    S._att = S._att || {}; if (S._att[ym] && Date.now()-S._att[ym].loadedAt<20000) return S._att[ym];
    const rg = periodRange(ym); if (!rg) return null; const tk = S.token;
    let r; try { r = await api('attList', { from: rg.from, to: rg.to }); } catch (e) { r = { conf: [], asg: [], off: [], roster: [], err: e.message }; }   // v28.53 : 실패는 기억하지 않음 (다음에 다시 조회)
    const A = { reviews: {}, conf: {}, asg: {}, off: {}, half: {}, offk: {}, roster: {}, by: {}, rg, rosterKnown: Array.isArray(r.roster) && !r.err, loadedAt: Date.now(), err: r.err || '' };
    (r.conf || []).forEach(([n, d, k, by, at]) => { n = nmKey(n); (A.conf[n] = A.conf[n] || {})[d] = k; (A.by[n] = A.by[n] || {})[d] = by + ' · ' + String(at || '').slice(5, 16); });
    (r.asg || []).forEach(([n, d, t]) => { n = nmKey(n); (A.asg[n] = A.asg[n] || {})[d] = t; });
    (r.off || []).forEach(([n, a, b, k]) => { n = nmKey(n); for (let d = a; d <= b; d = C.addDays(d, 1)) { (A.off[n] = A.off[n] || {})[d] = true; (A.offk[n] = A.offk[n] || {})[d] = k; } });
    (r.half || []).forEach(([n, a, b]) => { n = nmKey(n); for (let d = a; d <= b; d = C.addDays(d, 1)) (A.half[n] ||= {})[d] = true; });
    (r.roster || []).forEach(([n, g, t, st, inr]) => (A.roster[nmKey(n)] = { grp: g, title: t, status: st, inr }));
    (r.reviews || []).forEach(x=>{ const n=nmKey(x.name); (A.reviews[n] ||= {})[x.date]=x; });
    A.hol = new Set(r.hol || []);
    A.pay = {}; (r.pay || []).forEach(([n, d, hh]) => { (A.pay[nmKey(n)] ||= {})[d] = +hh || true; });   // v34.30 : 토요 수당근무 확인된 날
    if (A.err || tk !== S.token) return A;                                              // 다른 계정으로 바뀌었으면 기억하지 않음
    return (S._att[ym] = A);
  }
  const attReset = () => { manageReads = new WeakMap(); S._att = {}; S._adj = {}; S._gm = {}; S._inAdj = {}; if (S.stv) { S.stv.key = ''; S.stv.data = null; } };   // v28.53 : 입력 화면 · 통계까지
  // 한 사람 한 귀속월 : 원본 items → 보정 결과 (prev = 직전 귀속월 평균)
  const usesSupportAverage = group => ['1그룹', '2그룹', '3그룹', '4그룹', '라인', '제조'].includes(String(group || '').trim());
  function halfDaySummary(sum) {
    if (!sum || C.num(sum.d) === 0.5) return sum;
    const ot = C.num(sum.h7) / 60 / 8.5;
    return { ...sum, d: 0.5, f7: sum.t ? sum.f7 : C.num(sum.e2) / (0.5 + ot) };
  }
  function adjOne(name, ym, items, prev, A, group) {
    const n = nmKey(name), half = A?.half?.[n] || {};
    const work = items.map(it => half[it.date] ? { ...it, sum: halfDaySummary(it.sum) } : it);
    return C.adjustMonth(work, { ym, mins: minsYm(ym), prev, conf: A?.conf?.[n], asg: A?.asg?.[n], off: A?.off?.[n], half, reviews: A?.reviews?.[n], pay: A?.pay?.[n], supportAverage: usesSupportAverage(A?.roster?.[n]?.grp || group) });
  }
  // 매니저 이상 : 귀속월 전체 인원 (월 목록 자료) → { by: {이름: 결과} }
  async function adjYm(ym, depth) {
    if (!adjOn(ym) || !isMgrUser()) return null;
    S._adj = S._adj || {}; S._mcache = S._mcache || {}; const tk = S.token;
    let r = S._mcache['M|' + ym]; if (!r) { r = await api('listUsers', { ym }); S._mcache['M|' + ym] = r; }
    const A = await attOf(ym), c = S._adj[ym]; if (c && c.src === r && c.A === A) return c;
    const pv = prevYmP(ym); let prevAvg = {};
    if (pv && (depth || 0) < 24) {
      if (adjOn(pv)) { const P = await adjYm(pv, (depth || 0) + 1); if (P) Object.keys(P.by).forEach(n => (prevAvg[n] = P.by[n].avg)); }
      else { let q = S._mcache['M|' + pv]; if (!q) { try { q = await api('listUsers', { ym: pv }); S._mcache['M|' + pv] = q; } catch (e) { q = { users: [] }; } }
        q.users.forEach(u => { if (u.items.length) { const m = C.calcMonth(u.items, 0, minsYm(pv)); prevAvg[nmKey(u.name)] = m.ev > 0 ? m.f7 : null; } }); }
    }
    const by = {};
    r.users.concat((r.pending || []).map(p => ({ name: p.name, items: [] }))).forEach(u => { const n = nmKey(u.name); by[n] = adjOne(n, ym, u.items, prevAvg[n] ?? null, A, u.group); });
    const out = { src: r, by, A }; if (tk !== S.token || !A || A.err) return out;            // v28.53 : 계정 바뀜 · 확인 자료 실패면 기억 안 함
    return (S._adj[ym] = out);
  }
  // 한 사람 (사원 본인 화면 · 개인 월 화면) : getMonth 자료로 같은 계산
  async function gmOf(uid, ym) { S._gm = S._gm || {}; const k = uid + '|' + ym; if (!S._gm[k]) S._gm[k] = api('getMonth', { userId: uid, ym }).catch(e => { delete S._gm[k]; throw e; }); return S._gm[k]; }
  async function adjPerson(u, ym, items, depth) {
    if (!adjOn(ym)) return null;
    const pv = prevYmP(ym); let prev = null;
    if (pv && (depth || 0) < 24) {
      try { const g = await gmOf(u.id, pv), it = g.days.map(d => ({ date: d.date, sum: C.daySummary(d.doc, minsYm(pv), d.date) }));
        if (adjOn(pv)) { const x = await adjPerson(u, pv, it, (depth || 0) + 1); prev = x ? x.avg : null; }
        else if (it.length) { const m = C.calcMonth(it, 0, minsYm(pv)); prev = m.ev > 0 ? m.f7 : null; } } catch (e) { prev = null; }
    }
    return adjOne(u.name, ym, items, prev, await attOf(ym), u.group || u.grp);
  }
  // v36.90 : 지원 보정을 거치지 않는 화면에 수당근무 퇴근 시간만 붙임 (실제평균용)
  async function payHours(name, ym, items) { if (ym < '2026-12' || !items.some(it => it.sum && it.sum.pay)) return items; try { const A = await attOf(ym), P = (A && A.pay[nmKey(name)]) || {}; items.forEach(it => { if (it.sum && it.sum.pay && +P[it.date] > 1) it.sum.ph = +P[it.date]; }); } catch (e) { } return items; }
  // 날짜 범위의 귀속월 목록 · 미리 준비
  const ymsIn = (from, to) => S.periods.filter(p => p.start <= to && (p.end || S.today) >= from).map(p => p.ym);
  async function adjPrep(from, to) { if (!isMgrUser()) return; if (S._dirtyAtt) { S._dirtyAtt = false; attReset(); } for (const ym of ymsIn(from, to)) if (adjOn(ym)) { try { await adjYm(ym); } catch (e) { } } }
  // 준비된 결과로 items 바꾸기 (+ 확인으로 생긴 가상 근무일) — 동기
  function adjItems(name, items, from, to) {
    const n = nmKey(name), out = [], seen = new Set();
    (items || []).forEach(it => { const p = periodOf(it.date), A = p && S._adj && S._adj[p.ym], x = A && A.by[n];
      const y = x && x.items.find(z => z.date === it.date); seen.add(it.date); out.push(y ? { date: it.date, sum: y.sum, _adj: y._adj } : it); });
    Object.values(S._adj || {}).forEach(A => { const x = A.by[n]; if (x) x.items.forEach(z => { if (z._adj && z._adj.virtual && !seen.has(z.date) && (!from || z.date >= from) && (!to || z.date <= to)) { seen.add(z.date); out.push({ date: z.date, sum: z.sum, _adj: z._adj }); } }); });
    return out.sort((a, b) => a.date < b.date ? -1 : 1);
  }

  // ---- v28.52 : 출근 판정 · 팀 효율 (11월 귀속부터 · 매니저 이상 화면)
  //  휴무 = 빼기 / 입력 있음 = 그날 점수(보정 포함) / 출근 확인 = 0점 / 지원·교육 확인·업무배정 = 평균 대체(보정 결과) / 휴무 답 = 빼기
  //  매니저 평일 미입력·실적 0은 휴무·업무배정·확인 기록이 없으면 자동 출근으로 처리한다.
  const isWorkdayA = (d, A) => { const w = new Date(d + 'T00:00:00').getDay(); return w !== 0 && w !== 6 && !(A && A.hol && A.hol.has(d)); };
  // v29.33: account retention is independent of current roster membership.
  // Preserve real day records and explicit confirmation history; do not invent attendance for removed staff.
  const attRosterCurrent = (A, n) => !A || !A.rosterKnown ||
    (Object.prototype.hasOwnProperty.call(A.roster, n) && A.roster[n].status !== '퇴사');
  function teamDays(ym, from, to) {
    const X = S._adj && S._adj[ym]; if (!X) return null;
    const A = X.A, rg = A.rg, lo = from > rg.from ? from : rg.from, hi0 = to < rg.to ? to : rg.to, hi = hi0 < S.today ? hi0 : S.today, rows = [];
    const autoManager = { st: '매니저 (자동 출근)', inc: true, score: 0, auto: true };
    X.src.users.forEach(u => {
      if (u.group === '팀장' || wtOnU(u, ym)) return;                                   // v28.55 : 업무표 사용자 = 팀 효율 · 확인 필요에서 뺌
      const n = nmKey(u.name), res = X.by[n], byD = {}, ro = A.roster[n] || {}, title = u.title || ro.title || '', st = ro.status || '';
      const attendanceRequired = attRosterCurrent(A, n), manager = title === '매니저', supportAverage = usesSupportAverage(ro.grp || u.group);
      (res ? res.items : u.items).forEach(it => (byD[it.date] = it));
      for (let d = lo; d <= hi; d = C.addDays(d, 1)) {
        const it = byD[d], c = (A.conf[n] || {})[d] || '', off = (A.off[n] || {})[d] || st === '육아' || st === '병가', wk = isWorkdayA(d, A);
        const row = { uid: u.id, name: u.name, grp: u.group, title, date: d, conf: c, by: (A.by[n] || {})[d] || '' };
        const assignment = A.asg[n]?.[d];
        const unscoredSupport = !supportAverage && (c === 'support' || (!c && !!assignment));
        if (!off && unscoredSupport && (!it || Math.abs(C.sumDay(it.sum, minsYm(ym)).e2) <= 1e-9)) {
          rows.push({ ...row, st: '지원', inc: false, score: null });
          continue;
        }
        if (it) { const v = C.sumDay(it.sum, minsYm(ym)), z = !(Math.abs(v.e2) > 1e-9), aj = it._adj;
          if (off && z) continue;                                                          // v28.53 : 휴무일 0점 기록 = 휴무 (실적이 있으면 실제로 일한 것으로 출근)
          if (manager && z && c === 'leave') {
            rows.push({ ...row, st: '휴무 등록 대기', inc: false, score: null, lvwait: true });
            continue;
          }
          if (manager && z && wk && attendanceRequired && !c && !aj?.kind) {
            rows.push({ ...row, ...autoManager });
            continue;
          }
          rows.push(Object.assign(row, { st: aj && aj.kind ? aj.reason : z ? '실적 0' : '입력', inc: true, score: z ? 0 : v.f7, pend: attendanceRequired && z && !(aj && aj.kind) && c !== 'present' && d < S.today, zero: z, adj: aj || null })); continue; }
        if (!attendanceRequired && !c) continue;
        if (off) continue;
        if (c === 'present') { rows.push(Object.assign(row, { st: '출근 확인', inc: true, score: 0 })); continue; }
        if (c === 'leave') { rows.push(Object.assign(row, { st: '휴무 등록 대기', inc: false, score: null, lvwait: true })); continue; }
        if (!wk) continue;
        if (manager) { rows.push({ ...row, ...autoManager }); continue; }
        if (d >= S.today) continue;
        rows.push(Object.assign(row, { st: '미입력 · 확인 필요', inc: false, score: null, pend: true }));
      }
    });
    return rows;
  }
