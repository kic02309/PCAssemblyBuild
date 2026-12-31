  // ------------------------------------------------ 로그인
  function renderLogin(tab) {
    tab = tab || 'login';
    APP.innerHTML = `
    <div class="login2">${thmBtn('lthm')}<section class="lhero lhero-ai"><div class="lbr"><b>조립팀 업무데이터<em class="lver" title="지금 열린 화면 버전 · 업데이트 후 숫자가 그대로면 Ctrl+F5">${APP_VER}</em></b><span>PC ASSEMBLY WORK</span></div>
      <div class="lcopy"><h1>조립팀 업무를 한눈에.</h1><p>일일 업무부터 실적 확인까지</p></div>
      <div class="lft" aria-hidden="true"></div></section>
    <section class="lform"><div class="login card">
      <div class="tabs"><button data-t="login" class="${tab === 'login' ? 'on' : ''}">로그인</button><button data-t="reg" class="${tab === 'reg' ? 'on' : ''}">처음 등록</button></div>
      ${tab === 'login' ? `
        <div class="fld"><label>이름</label><input id="ln" autocomplete="off" placeholder="예) 홍길동"></div>
        <div class="fld"><label>비밀번호 (숫자 4자리)</label><input id="lp" class="pin" type="password" maxlength="20" autocomplete="off"></div>
        <button class="primary" id="go">로그인</button>
        <div class="note">· 공용 PC입니다. 다 쓰면 꼭 <b>[로그아웃]</b>을 눌러주세요.<br>· 비밀번호 분실·첫 사용 매니저는 관리자에게 <b>임시 비밀번호</b>를 받으세요.<br>· 이름은 조직도 그대로 입력 (예: 홍길동2).</div>` : `
        <div class="fld"><label>이름 (조직도 이름 그대로)</label><input id="rn" autocomplete="off" placeholder="예) 홍길동 · 홍길동2"></div>
        <div class="fld"><label>비밀번호 (숫자 4자리)</label><input id="rp" class="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></div>
        <div class="fld"><label>비밀번호 확인</label><input id="rp2" class="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></div>
        <button class="primary" id="go">등록하고 시작</button>
        <div class="note">· <b>조직도(출근부)에 있는 이름</b>만 등록됩니다.<br>· 이미 등록했으면 [로그인] 탭을 쓰세요.<br>· 매니저·관리자는 등록 불필요.</div>`}
    </div></section></div>`;
    if (/PCABCam\//.test(navigator.userAgent)) {   // v31.77 : 조립 검수 앱 로그인 (매니저 이상 전용 · 이름 기억)
      tab = 'login'; document.body.classList.add('appcam');
      let nm = ''; try { nm = localStorage.getItem('q1name') || ''; } catch (e) { }
      APP.innerHTML = `<div class="login2 q1lg"><section class="lhero lhero-ai"><div class="lbr"><b>조립 검수<em class="lver">${APP_VER}</em></b><span>PC ASSEMBLY INSPECTION</span></div><div class="lft" aria-hidden="true"></div></section>
        <section class="lform"><div class="login card">
          <div class="fld"><label>이름</label><input id="ln" autocomplete="off" placeholder="예) 홍길동" value="${esc(nm)}"></div>
          <div class="fld"><label>비밀번호</label><input id="lp" class="pin" type="password" maxlength="20" autocomplete="off"></div>
          <button class="primary" id="go">로그인</button>
          <div class="note">· 매니저 이상만 사용할 수 있습니다.</div>
        </div></section></div>`;
      $('#ln').onchange = e => { try { localStorage.setItem('q1name', e.target.value.trim()); } catch (x) { } };
      setTimeout(() => { const f = nm ? $('#lp') : $('#ln'); if (f) f.focus(); }, 50);
    }
    $$('.tabs button').forEach(b => (b.onclick = () => renderLogin(b.dataset.t)));
    const go = $('#go');
    const rid = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);   // 같은 등록을 여러 번 보내도 계정은 하나
    let busy = false;
    const submit = async () => {
      if (busy) return;                                                                   // 기다리는 중 연타·Enter 무시
      busy = true; go.disabled = true; const label = go.textContent; go.textContent = '처리 중…';
      try {
        let r;
        if (tab === 'login') {
          r = await api('login', { name: $('#ln').value, pin: $('#lp').value, dev: devKind() });
          if (r.newPin) toast('새 비밀번호로 설정되었습니다');
          if (r.mustChange) S._mustChange = r.weakPin ? 'weak' : true;
        } else {
          if ($('#rp').value !== $('#rp2').value) throw new Error('비밀번호 확인이 다릅니다');
          if (window.weakPin($('#rp').value)) throw new Error(WEAK_PIN_MSG);
          r = await api('register', { name: $('#rn').value, pin: $('#rp').value, rid, dev: devKind() });
          if (r.pending) {                                                           // v29.72 : 관리자 승인 전에는 로그인 안 됨
            await confirmBox('<b>' + esc(r.name || $('#rn').value) + '</b> 님 등록 신청이 접수되었습니다.<br>관리자가 <b>승인</b>하면 [로그인] 탭에서 들어올 수 있습니다.', '알겠습니다');
            busy = false; go.disabled = false; go.textContent = label; renderLogin('login'); return;
          }
          if (r.again) await confirmBox('이미 등록된 계정 <b>' + esc(r.me.name) + '</b>(으)로 로그인합니다.<br>다음부터는 [로그인] 탭을 쓰세요.', '알겠습니다');
          else toast(r.me.name + ' · ' + r.me.group + '(으)로 등록되었습니다');
        }
        S.token = r.token; sessionStorage.setItem('tk', r.token); if (IS_QC) { try { localStorage.setItem('tkq', r.token); } catch (e) { } }
        await boot(r,{freshLogin:true});
        if (S._mustChange) { const w = S._mustChange === 'weak'; S._mustChange = false; changePin(w ? '쉬운 비밀번호(같은 숫자 · 연속 숫자)는 이제 쓸 수 없습니다. <b>새 번호로 바꿔 주세요.</b>' : '관리자가 준 <b>임시 비밀번호</b>입니다. 새 번호로 바꾸세요.', true); }
      } catch (e) { toast(e.message, true); busy = false; go.disabled = false; go.textContent = label; }
    };
    go.onclick = submit;
    $$('input', APP).forEach(i => i.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      const nx = i.id === 'ln' ? $('#lp') : i.id === 'rn' ? $('#rp') : i.id === 'rp' ? $('#rp2') : null;   // 다음 칸이 비어 있으면 그리로
      if (nx && !nx.value) { e.preventDefault(); nx.focus(); return; }
      submit();
    }));
    const first = $('input', APP); first && first.focus();
  }
  async function logout(silent) {
    if (!silent && S.view === 'sr' && !(await srGuard())) return;
    if (!silent && S.view === 'hr' && window.HR && !(await window.HR.guard())) return;
    if (!silent && S.view === 'education' && window.EDU && !(await window.EDU.guard())) return;   // v28.51 : 교육 편성 미저장
    if (!silent && S.dirty && !(await saveNow())) {
      if (!(await confirmBox('<b>저장 안 된 입력</b>이 있습니다 (인터넷 확인).<br>로그아웃하면 사라집니다.', '그래도 로그아웃'))) return;
    }
    if (!silent) { try { await api('logout'); } catch (e) { } }
    if (S.mgv?.pl) delete S.mgv.pl.recordDraft;
    loStop(true);
    setInputFocus(false);
    clearTimeout(S.timer);
    if (!silent) { try { sessionStorage.removeItem(DRAFT_KEY); sessionStorage.removeItem('pending'); } catch (e) { } }
    S.pv = null; S.mpv = null; { const b = document.getElementById('mpvbar'); if (b) b.remove(); } S.realMe = null; S.mgD = null; S.mgPanel = false; ['mgtab', 'mgpanel'].forEach(i => { const x = document.getElementById(i); if (x) x.remove(); }); document.body.classList.remove('pvmode'); { const b = document.getElementById('pvbar'); if (b) b.remove(); }   // v28.54
    if(srPopupClose){srPopupClose();srPopupClose=null;} S.srv=null;S.sr=null;
    S.token = ''; S.me = null; S.target = null; S.day = null; S.dirty = false; S._gm = {}; S._pmRes = null; S._bi = null; S._pbi = {}; S._wtd = null; S._mgBI = null; S.pc = {}; S._mcache = {}; S._mkey = null;
    attReset(); S.stCache = {}; S.stv = null; S._teamRows = null; S._dirtyAtt = false;   // v28.53 : 공용 PC — 앞사람 자료 남기지 않기
    // 공용 PC : 다음 사람에게 앞사람이 보던 날짜·달·필터·창이 남지 않게
    S.date = null; S.monthYm = null; S.manageYm = null; S.manageGroup = ''; S.mMode = null; S.mRange = null; S.mView = null; S.mSort = null;
    S.lastSide = null; S.view = null; S.layout = null; S._roster = null; S._musers = null; S._mlist = null; S.cal = null; S.loadSeq = (S.loadSeq || 0) + 1; S.monthSeq = (S.monthSeq || 0) + 1;
    document.querySelectorAll('.modal-bg, .hr-ov').forEach(x => x.remove()); try { hidePad(); } catch (e) { }
    if (window.Leave) window.Leave.reset();
    if (window.ACC) window.ACC.reset(); if (window.PRESHIP) window.PRESHIP.reset();
    if (window.EDU) window.EDU.reset(); updateEduBadge._shownFor=null;
    if (window.HR) window.HR.reset();
    sessionStorage.removeItem('tk'); try { sessionStorage.removeItem('lastView'); localStorage.removeItem('tkq'); } catch (e) { }
    renderLogin();
  }

  // ------------------------------------------------ 뼈대
  // 일반 인원 : 위쪽 메뉴 / 매니저·관리자 : 왼쪽 메뉴 (일일 입력·월 통계는 화면을 넓게 쓰도록 위쪽 메뉴)
  const IC = {
    dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    ppl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6 6 0 0 1 3.5 5.5"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
    hr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11l2 2 4-4M9 17h6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    org: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="5" rx="1.2"/><rect x="2.5" y="16" width="6" height="5" rx="1.2"/><rect x="15.5" y="16" width="6" height="5" rx="1.2"/><path d="M12 8v4M5.5 16v-4h13v4"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    clip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M8.5 10h7M8.5 14h7M8.5 18h4"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="13" height="12" rx="2"/><path d="M15.5 10.5l6-3.5v10l-6-3.5z"/></svg>',
    spi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16v11H4z"/><path d="M3 5h18v4H3zM10 13h4"/></svg>',   // v29.57 소모품 관리
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>',
  };
  // v37.71 : 위 메뉴 — 고른 것은 크고 굵게. 큰 글씨 자리를 미리 잡아 옆 메뉴가 안 밀림 · 누르는 순간 바로 표시(.tap)
  const navT = t => `<span class="nvt" data-t="${t}">${t}</span>`;
  document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('.czn button'); if (!b || b.classList.contains('on')) return; $$('.czn .tap').forEach(x => x.classList.remove('tap')); b.classList.add('tap'); setTimeout(() => b.classList.remove('tap'), 1500); });
  const SIDE_VIEWS = ['education', 'dash', 'manage', 'people', 'leave', 'hr', 'settings', 'admin', 'stats', 'mfg', 'mstk', 'acc', 'goal', 'ptarget', 'setperiod', 'setrates', 'setbackup', 'setimport', 'qcr', 'qc1', 'qcp'];
  // v30.81 : 운영 설정 = 인원 현황/관리 · 월 기간·마감 · 목표 · 항목별 분 · 백업·보관함 · 엑셀 가져오기 · 통계
  const impOwn = () => !isRO() && canSetPage() && !can('hr');   // v37.68 : 엑셀 가져오기는 백업 · 보관함 안에 있음 — 백업 권한 없이 기간 권한만 있는 사람에게만 따로 메뉴
  const SET_SECS = () => [['setperiod', '월 기간 · 마감', !!(S.me && S.me.period)], ['setrates', '항목별 분', !!(S.me && S.me.period)], ['setbackup', '백업 · 보관함', can('hr')], ['setimport', '엑셀 가져오기', impOwn()]];
  const isSetView = v => v === 'settings' || ['setperiod', 'setrates', 'setbackup', 'setimport'].includes(v);
  const ADM_MENU = () => [['people', '인원 현황/관리', can('people')], ['setperiod', '월 기간 · 마감', !!(S.me && S.me.period)], ['goal', '목표', isAdm0() && !isRO()], ['setrates', '항목별 분', !!(S.me && S.me.period)], ['setbackup', '백업 · 보관함', can('hr')], ['setimport', '엑셀 가져오기', impOwn()], ['stats', '통계', can('stats')], ['qc1', '1차 검수 현황', !!(S.me && ['관리자', '팀장'].includes(S.me.role))], ['qcp', '제품코드 목록', canQcp()]];
  // v28 : 관리자 · 보기 전용 관리자 · 추가 권한 받은 매니저
  const isAdm0 = () => !!(S.me && S.me.role === '관리자');
  const canQcp = () => !!(S.me && S.me.role === '관리자' && !S.me.ro && !S.me.readonly && !S.pv && !S.mpv);   // v31.38 : 제품코드 목록 = 관리자(보기 전용 아님)만 · 매니저 · 팀장 · 이사 안 보임
  const isRO = () => !!(S.me && S.me.ro);
  const ulistReq = () => curPeriod() ? { ym: curPeriod().ym } : { start: S.today, end: S.today };   // v28.30 : 인원 목록만 필요할 때 (귀속월 없어도)
  const can = p => !!(S.me && (S.me.role === '관리자' || (S.me.perms || []).includes(p)));
  const canHub = () => !!(S.me && (S.me.role === '관리자' || (S.me.perms || []).length));
  const canSettings = () => !!(S.me && (S.me.period || canHub()));
  const canSetPage = () => !!(S.me && (S.me.period || can('hr')));
  const PERM_L = { stats: '통계 보기', people: '인원 현황 / 관리 + 임시 비밀번호', period: '월 기간 마감 + 항목별 분', hr: '데이터 마감 관리 + 월 백업 받기', edu: '교육일정 등록·수정·최종 확정' };
  const PERM_D = { stats: '관리자 설정 → 통계', people: '명단 · 일반 인원 정보 수정 · 비밀번호 초기화', period: '이 달 시작 · 마감 · 마감 취소 · 항목 점수', hr: '전 파트 평가 · 마감 · 다운로드 · 기준 · 월 백업 파일 받기', edu: '교육 회차·대상자 편성 · 엑셀 업로드 · 저장 · 최종 확정' };
  // v28.10 : 보기 전용 (팀장 등) = 왼쪽 메뉴 없이 위쪽 막대 + 첫 화면 박스 5개
  const lvSecOf = t => t === 'ot' ? 'ot' : t === 'satpay' ? 'sat' : 'leave';   // v35.92 : 팀장 위 메뉴 연차 / 야근 / 토요·수당
  const RO_NAV = [['home', '처음 화면'], ['dash', '일일업무현황'], ['stats', '통계'], ['acc', '사고'], ['education', '교육일정'], ['leave', '연차', 'cal'], ['leave', '야근조사', 'ot'], ['leave', '수당근무', 'satpay'], ['people', '인원현황'], ['org', '조직도']];
  const layoutOf = view => isRO() ? 'ro' : 'side';      // v28.17 : 사원 · 매니저 · 관리자 모두 같은 틀 (왼쪽 분류 · 위 세부)
  // v28.54 : 직급별 화면 미리보기 (관리자만) — 팀장(보기 전용) · 매니저 · 사원 화면을 그대로 띄워 봄 · 저장은 막음
  const realMe = () => S.realMe || S.me;
  const canPv = () => { const r = realMe(); return !!(r && ['관리자', '매니저'].includes(r.role) && !r.ro); };
  const PVN = { lead: '팀장 보기', mgr: '매니저', staff: '사원' };
  const pvBtn = () => canPv() ? `<button id="pvb" class="pvb${S.pv ? ' on' : ''}" title="다른 직급 화면 미리보기 (저장 안 됨)">👁 ${S.pv ? esc(PVN[S.pv.mode] + (S.pv.mode === 'lead' ? '' : ' · ' + S.me.name)) : (realMe().role === '매니저' ? '사원 미리보기' : '직급 보기')} ▾</button>` : '';
  function pvClear() {
    S.target = null; S.day = null; S.dirty = false; S._gm = {}; S._pmRes = null; S._bi = null; S._pbi = {}; S._wtd = null; S._mgBI = null; S.pc = {}; S._mcache = {}; S._mkey = null;
    attReset(); S.stCache = {}; S.stv = null; S._teamRows = null; S._dirtyAtt = false;
    S.monthYm = null; S.manageYm = null; S.manageGroup = ''; S.mMode = null; S.mRange = null; S.mView = null; S.mSort = null;
    S.lastSide = null; S.view = null; S.layout = null; S._roster = null; S._musers = null; S._mlist = null; S.cal = null; S.personMonth = null; S.loadSeq = (S.loadSeq || 0) + 1; S.monthSeq = (S.monthSeq || 0) + 1;
    document.querySelectorAll('.modal-bg, .hr-ov').forEach(x => x.remove()); try { hidePad(); } catch (e) { }
    if (window.Leave) window.Leave.reset(); if (window.ACC) window.ACC.reset(); if (window.PRESHIP) window.PRESHIP.reset(); if (window.EDU) window.EDU.reset(); updateEduBadge._shownFor = null; if (window.HR) window.HR.reset();
  }
  async function pvSet(mode, acct) {
    const R = realMe();
    if (mode && (!canPv() || !['lead','mgr','staff'].includes(mode) || (R.role === '매니저' && mode !== 'staff') || (mode !== 'lead' && (!acct || acct.role !== (mode === 'staff' ? '일반' : '매니저'))))) throw new Error('미리보기 권한이 없습니다');
    if (!(await saveFirst())) return;
    // Check SQL readiness and server-authorized staff identity before changing the screen.
    if (mode === 'staff') { const v = await api('previewCheck', {previewUserId:acct.id}); acct = v.user; }
    let me;
    if (!mode) { S.pv = null; me = R; S.realMe = null; }
    else if (mode === 'lead') me = Object.assign({}, R, { ro: true, la: false, period: false, perms: [], acc: { scope: 'all', edit: false } });
    else if (mode === 'mgr') me = { id: acct.id, name: acct.name, group: acct.group, role: '매니저', mg: acct.mg || [], perms: acct.perms || [], ro: false, la: !!acct.la, period: !!acct.pa || (acct.perms || []).includes('period'), acc: { scope: 'all', edit: true }, hr: true };
    else me = { id: acct.id, name: acct.name, group: acct.group, role: '일반', mg: [], perms: [], ro: false, la: false, period: false, acc: { scope: 'self', edit: false }, hr: false };
    if (mode) { S.realMe = R; S.pv = { mode, userId: mode === 'staff' ? acct.id : null }; }
    pvClear(); document.body.classList.toggle('pvmode', !!mode);
    await boot({ me, periods: S.periods, today: S.today, rates: S.rates });
    pvBar(); toast(mode ? PVN[mode] + ' 화면 미리보기 — 저장·수정은 되지 않습니다' : '내 화면으로 돌아왔습니다');
  }
  function pvBar() {
    let b = document.getElementById('pvbar'); if (!S.pv) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'pvbar'; document.body.appendChild(b); }
    b.innerHTML = `<b>👁 미리보기</b><span>${esc(PVN[S.pv.mode])}${S.pv.mode === 'lead' ? '' : ' · ' + esc(S.me.name) + ' (' + esc(S.me.group) + ')'}</span><span class="muted">저장·수정 안 됨 · ${S.pv.mode === 'staff' ? '선택한 사원의 자료를 조회합니다' : '일부 개인 자료는 로그인한 본인 기준일 수 있음'}</span><button id="pvx" class="primary sm">내 화면으로 돌아가기</button>`;
    $('#pvx', b).onclick = () => pvSet(null);
  }
  // v28.95: full-group staff picker; permission is checked again by staff_preview.
  const pvGroups = (A, role) => [...new Set(A.filter(a => a.role === role).map(a => a.group || '미지정'))].sort((a,b)=>a.localeCompare(b,'ko',{numeric:true}));
  const pvMembers = (A, role, group) => A.filter(a => a.role === role && (a.group || '미지정') === group).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
  // v29.56 : 직급 보기 → 모바일 보기 (안정화 업무 / 라인생산 업무 폰 화면 · 저장은 막음)
  function mpvBar() {
    let b = document.getElementById('mpvbar'); if (!S.mpv) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'mpvbar'; document.body.appendChild(b); }
    b.innerHTML = `<b>📱 모바일 미리보기</b><span>${S.mpv === 'smob' ? '안정화 업무' : S.mpv === 'qc' ? '2차 검수' : S.mpv === 'mhome' ? '첫 화면 메뉴' : '라인생산 업무'} · 저장 안 됨</span><button id="mpvx" class="primary sm">닫기</button>`;
    $('#mpvx', b).onclick = () => { S.mpv = null; mpvBar(); go('dash'); };
  }
  function mpvOpen(kind) { S.mpv = kind; mpvBar(); go(kind); }
  async function pvPick() {
    if (!canPv()) return toast('미리보기 권한이 없습니다', true);
    const admin = realMe().role === '관리자';
    let P; try { P = await api(admin ? 'previewAccounts' : 'previewPeople'); } catch(e) { return toast(e.message, true); }
    const A = admin ? (P.rows || []).filter(x=>x.acct && x.acct.id).map(x=>Object.assign({name:x.name},x.acct)) : (P.users || []);
    const row = (role,id,label) => `<div class="pvr pv-select-row"><b>${label}</b><label>그룹<select id="${id}g" aria-label="${label} 그룹">${pvGroups(A,role).map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join('') || '<option value="">그룹 없음</option>'}</select></label><label>이름<select id="${id}" aria-label="${label} 이름"></select></label><button data-pm="${role === '일반' ? 'staff' : 'mgr'}" class="primary sm">보기</button></div>`;
    modal(`<h3>${admin ? '직급별 화면' : '사원 화면'} 미리보기</h3><div class="note">${admin ? '팀장·매니저·사원' : '담당 여부와 관계없이 전체 그룹 사원'} 화면을 선택합니다. <b>미리보기에서는 저장·수정·삭제할 수 없습니다.</b></div><div class="pvl">${admin ? '<button data-pm="lead"><b>팀장 보기</b><small>보기 전용 관리자 화면</small></button>' + row('매니저','pvm','매니저') : ''}${row('일반','pvs','사원')}${S.pv ? '<button data-pm="">내 화면으로 돌아가기</button>' : ''}<button data-mp="smob"><b>📱 모바일 보기 · 안정화 업무</b><small>폰 화면 그대로 · 저장 안 됨</small></button><button data-mp="pmob"><b>📱 모바일 보기 · 라인생산 업무</b><small>폰 화면 그대로 · 저장 안 됨</small></button></div><div class="acts"><button data-c>닫기</button></div>`, (bg,close)=>{
      const panel = $('.modal',bg); if(panel) panel.classList.add('pv-picker');
      $('[data-c]',bg).onclick=close;
      $$('[data-mp]',bg).forEach(b=>b.onclick=()=>{ close(); mpvOpen(b.dataset.mp); });
      for(const [role,id] of [['매니저','pvm'],['일반','pvs']]) {
        const g=$('#'+id+'g',bg), n=$('#'+id,bg); if(!g || !n) continue;
        const fill=()=>{n.innerHTML=pvMembers(A,role,g.value).map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('') || '<option value="">사원 없음</option>'; const b=$(`[data-pm="${role==='일반'?'staff':'mgr'}"]`,bg); b.disabled=!n.value;};
        g.onchange=fill; fill();
      }
      $$('[data-pm]',bg).forEach(b=>b.onclick=async()=>{
        const m=b.dataset.pm; let a=null;
        if(m==='mgr'||m==='staff') { const id=$(m==='mgr'?'#pvm':'#pvs',bg).value; a=A.find(x=>String(x.id)===id && x.role===(m==='mgr'?'매니저':'일반')); if(!a) return toast('사람을 고르세요',true); }
        b.disabled=true; try { await pvSet(m||null,a); close(); } catch(e) { b.disabled=false; toast(e.message,true); }
      });
    });
  }
  // v29.02: manager/admin sidebar labels and order; routes and visibility unchanged.
  function sideMenuEntries(m) {
    const ordered = ['관리자', '매니저'].includes(m.role);
    const items = [
      ['work', 'dash', ordered ? '업무현황' : '업무', IC.dash],
      canWtMenu() && ['video', 'wt', ordered ? '영상 편집' : '영상업무', IC.video],
      canMgr() && ['mgr', 'mgr', ordered ? '매니저관리' : '매니저 관리', IC.clip, '<i class="bd hide" id="mgbd"></i>'],
      ['leave', 'leave', ordered ? '연차&토요' : '연차 · 토요', IC.cal, '<i class="bd hide" id="lvbd"></i>'],
      canLine() && ['prod', canProd() ? 'prod' : 'line', ordered ? '라인 생산' : '라인생산', IC.box],
      ['education', 'education', ordered ? '교육 일정' : '교육일정', IC.cal, '<i class="bd hide" id="edubd"></i>'],
      ['org', 'org', '조직도', IC.org],
      canSp() && ['sp', 'sp', spTitle(), IC.spi],   // v29.57 : 소모품 관리 (조직도 밑)
      m.acc && ['acc', 'acc', ordered ? '사고 현황' : m.acc.scope === 'self' ? '내 사고' : '사고', IC.warn, '<i class="bd hide" id="acbd"></i>'],
      m.hr && ['hr', 'hr', '데이터 마감', IC.hr],
      (canSettings() || can('stats')) && (ADM_MENU().filter(x => x[2]).every(x => ['stats', 'qcr', 'qcp'].includes(x[0])) ? ['adm', 'stats', '통계', IC.chart] : ['adm', canHub() ? 'admin' : 'settings', '운영 설정', IC.gear])   // v30.82 : 통계 권한만 있으면 메뉴 이름 = 통계
    ].filter(Boolean);
    if (!ordered) return items;
    const order = ['work', 'mgr', 'acc', 'leave', 'prod', 'video', 'education', 'org', 'sp', 'hr', 'adm'];
    return order.map(cat => items.find(item => item[0] === cat)).filter(Boolean);
  }
  function shell(layout) {
    const m = S.me; layout = layout || S.layout || 'top'; S.layout = layout;
    document.body.classList.toggle('lay-top', layout === 'top');       // v28.2 : 입력 화면에선 응답시간 글자 숨김 (안내 문구와 겹침)
    if (layout === 'ro') {
      APP.innerHTML = `
      <header class="roh">
        <div class="logo">조립팀 업무데이터</div>
        <nav>${RO_NAV.concat(canWtMenu() ? [['wt', '영상업무']] : []).concat(canPa() ? [['pa', '프리미엄 사전안내']] : []).concat(dfStatCan() ? [['df',S.df?.role==='observer'?'조립 불량 관리':'조립 불량 통계']] : []).concat(srCan() ? [['sr','주문 사양검토']] : []).concat(canSp() ? [['sp', spTitle()]] : []).concat(canLine() ? (canProd() ? [['prod', '라인생산']] : []).concat([['line', '상황판']]) : []).concat(canMgr() ? [['mgr', '매니저 관리']] : []).map(([v, t, tb]) => `<button data-v="${v}"${tb ? ` data-tab="${tb}"` : ''}>${v === 'home' ? '🏠 ' : ''}${t}${v === 'acc' ? '<i class="bd hide" id="acbdro"></i>' : v === 'education' ? '<i class="bd hide" id="edubdro"></i>' : v === 'mgr' ? '<i class="bd hide" id="mgbd"></i>' : ''}</button>`).join('')}</nav>
        <div class="me"><b>${esc(m.name)}</b><span class="tag">보기 전용</span>${pvBtn()}
          <button id="pw">비밀번호 변경</button><button id="lo">로그아웃</button>${thmBtn()}</div>
      </header>
      <div class="content roc"><div id="proxy"></div><main id="main" class="pg"></main></div>`;
    } else if (layout === 'top') {
      APP.innerHTML = `
      <header>
        <div class="logo">조립팀 업무데이터</div>
        <nav>
          ${isManager() ? '<button data-v="back" class="back">← 관리 화면</button>' : '<button data-v="dash">일일 업무현황</button>'}
          <button data-v="input">업무데이터 입력</button>
          <button data-v="month">월 통계 · 엑셀</button>
          ${isManager() ? '' : '<button data-v="leave">연차 · 토요</button>'}
        </nav>
        <div class="me"><b>${esc(m.name)}</b><span class="tag">${esc(m.group)} · ${esc(m.role)}</span>
          <button id="pw">비밀번호 변경</button><button id="lo">로그아웃</button>${thmBtn()}</div>
      </header>
      <div id="proxy"></div>
      <main id="main"></main>`;
    } else {
      // v28.17 : 관리툴 느낌 틀 — 왼쪽 짙은 줄 = 큰 분류 · 위 흰 막대 = 그 분류의 세부 메뉴
      const rb = (cat, v, t, ic, extra) => `<button data-v="${v}" data-cat="${cat}" class="rb${cat === 'adm' ? ' adm' : ''}" title="${t}">${ic}<span>${t}</span>${extra || ''}</button>`;
      const today = new Date(), wd = '일월화수목금토'[today.getDay()];
      APP.innerHTML = `
      <div class="cz">
        <header class="czt">
          <div class="czl" title="화면 버전 ${APP_VER}"><b>조립팀 업무데이터<em class="czv">${APP_VER}</em></b><small>PC ASSEMBLY WORK</small></div>
          <nav class="czn"></nav>
          <span class="czd">${today.getMonth() + 1}월 ${today.getDate()}일 ${wd}요일</span>
          <div class="czu"><span class="av pclk" data-pc="${esc(m.name)}" title="내 카드">${esc(m.name.slice(0, 1))}</span><b class="pclk" data-pc="${esc(m.name)}" title="내 카드 (월 통계 · 연차)">${esc(m.name)}</b><span class="tag">${esc(m.group)} · ${esc(m.role)}</span>${pvBtn()}<button id="pw">비밀번호 변경</button>${isAdm0() ? thmBtn('czthm') + '<button id="lo" class="czlo" title="로그아웃">로그아웃</button>' : ''}</div>
        </header>
        <div class="czb">
          <aside class="czr">
            ${sideMenuEntries(m).map(item => rb(...item)).join('')}
            <div class="grow"></div>${isAdm0() ? '' : thmBtn('rb') + `<button id="lo" class="rb" title="로그아웃"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h11"/></svg><span>로그아웃</span></button>`}   <!-- v29.57 : 관리자는 다크모드 · 로그아웃을 이름 옆으로 -->
          </aside>
          <div class="content"><div id="proxy"></div><main id="main" class="pg"></main></div>
        </div>
      </div>`;
    }
    $$('[data-v]').forEach(b => (b.onclick = async () => {
      const leaveProxy = b.dataset.v === 'back' || (S.target && b.dataset.v === 'input');
      if (leaveProxy && S.target && !(await saveFirst())) return;              // 대신 입력한 내용을 먼저 저장
      if (b.dataset.v === 'back') { if (S.target) { S.target = null; S.day = null; } return go(S.lastSide || 'dash', {keepManageQuery:true}); }
      if (S.target && b.dataset.v === 'input') { S.target = null; S.day = null; }
      if (b.dataset.v === 'att') { if (window.HR && window.HR.quickAtt) window.HR.quickAtt(); return; }   // 화면 이동 없이 근태 입력 창
      if (b.dataset.tab) S.lvSec = b.dataset.tab;
      if (b.dataset.v === 'mgr' && S.mgv && S.view !== 'mgr') S.mgv.tab = 'fb';   // v36.28 : 매니저관리 메뉴로 들어오면 항상 파트 인원 관리부터
      go(b.dataset.v, b.dataset.tab ? { tab: b.dataset.tab } : undefined);
    }));
    $('#lo').onclick = () => logout();
    $('#pw').onclick = () => changePin();
    if ($('#pvb')) $('#pvb').onclick = () => pvPick();
    // v28.47 : 로고 = 처음 화면 (보기 전용 → 처음 화면 · 매니저·관리자 → 일일 업무현황 · 사원 → 업무데이터 입력)
    $$('.czl, header.roh .logo').forEach(el => { el.style.cursor = 'pointer'; el.title = '처음 화면으로'; el.onclick = async () => {
      if (S.target && !(await saveFirst())) return; S.target = null; S.day = null; go(isRO() ? 'home' : isManager() ? 'dash' : 'input'); }; });
    updateBadge();
    try { mgBadge(); } catch (e) { }
    void updateAccBadge();
    void updateEduBadge();
  }
  function setNav() {
    const cur = S.view;     // v28.10 : 보기 전용의 [조직도] = 인원 화면의 조직도 탭
    $$('[data-v]').forEach(b => b.classList.toggle('on', ((b.dataset.v === cur && (!b.dataset.tab || cur !== 'leave' || lvSecOf(S.lvSec) === lvSecOf(b.dataset.tab))) || (b.dataset.v === 'line' && cur === 'linestats') || (b.dataset.v === 'acc' && cur === 'accpre') || (b.dataset.v === 'dash' && S.view === 'manage') || (b.dataset.v === 'admin' && (isSetView(S.view) || S.view === 'people' || S.view === 'stats' || S.view === 'goal'))) && !(S.target && S.target.id !== S.me.id && b.dataset.v === 'input')));
    if ($('.czn')) {                                                      // v28.17 : 분류 켜짐 + 위 막대 세부 메뉴
      const v = S.view, cat = v === 'sp' ? 'sp' : v === 'mgr' ? 'mgr' : v === 'wt' ? 'video' : ['prod', 'line', 'linestats', 'pmob'].includes(v) ? 'prod' : v === 'org' ? 'org' : ['education'].includes(v) ? 'education' : ['leave'].includes(v) ? 'leave' : v === 'hr' ? 'hr' : ['acc', 'accpre'].includes(v) ? 'acc' : ['admin', 'settings', 'people', 'stats', 'qcr', 'qcp', 'goal', 'setperiod', 'setrates', 'setbackup', 'setimport'].includes(v) || (v === 'qc1' && ADM_MENU().some(x => x[0] === 'qc1' && x[2])) ? 'adm' : 'work';
      $$('.czr [data-cat]').forEach(b => b.classList.toggle('on', b.dataset.cat === cat));
      let it = cat === 'work' ? (isManager() ? [['dash', '일일 업무현황'], ['manage', '월 업무현황'], ['input', '업무데이터 입력'], ['mfg', '제조 내역']].concat(isRO() ? [] : [['ptarget', '개인 목표']])
          : wtSelf() ? [['dash', '일일 업무현황'], ['wt', '월간 업무표']] : [['dash', '일일 업무현황'], ['input', '업무데이터 입력'], ['month', '월 통계 · 엑셀']])
        : cat === 'adm' ? ADM_MENU().filter(x => x[2]).map(x => [x[0], x[1]])
        : cat === 'mgr' ? [] : cat === 'sp' ? [['sp', spTitle()]] : cat === 'video' ? [['wt', '월간 업무표']] : cat === 'prod' ? (canProd() ? [['prod', '라인생산']] : []).concat([['line', '상황판']]) : cat === 'org' ? [['org', '조직도']] : cat === 'education' ? [['education', '교육일정']] : cat === 'acc' ? (S.me.acc && S.me.acc.scope === 'self' ? [['acc', '내 사고']] : [['acc', '사고 현황'], ['accpre', '선출고 현황']])
        : [[cat, cat === 'leave' ? '연차 · 토요' : '데이터 마감']];
      if (cat === 'work' && canPa()) it = it.concat([['pa', '프리미엄 사전안내']]);   // v29.37
      if (cat === 'work' && dfCan()) it = it.concat([['df', '조립 불량 관리']]); // v29.81 : 사전안내 바로 오른쪽
      if (cat === 'work' && srCan()) it = it.concat([['sr','주문 사양검토']]);
      if (cat === 'work' && canSmob() && (isPhone() || S.mpv === 'smob')) it = it.concat([['smob', '📱 안정화 업무']]);   // v29.53 / v34.00 : 모바일 업무 = 폰에서만 탭
   // v30.90

      $('.czn').innerHTML = cat === 'mgr' ? mgTabs().map(([k, t]) => `<button data-mgt="${k}" class="${((S.mgv || {}).tab || 'fb') === k ? 'on' : ''}">${navT(t)}${k === 'cal' ? `<i class="mgtn${calAlerts().length ? '' : ' hide'}">${calAlerts().length}</i>` : ''}</button>`).join('') : it.map(([k, t]) => `<button data-go="${k}" class="${k === v ? 'on' : k === 'line' && v === 'linestats' ? 'lo-parent-on' : ''}${k === 'pa' ? ' pa-tab' : ''}">${navT(t)}${k === 'pa' && paNew() ? '<i class="pa-new">NEW</i>' : ''}</button>`).join('');
      const cn = $('.czn'), co = $('.on,.lo-parent-on', cn); if (co && cn.scrollWidth > cn.clientWidth) cn.scrollLeft = co.offsetLeft - cn.offsetLeft - 60;   // 넘칠 때도 고른 메뉴는 보이게
    }
    const p = $('#proxy'); if (!p) return;
    if (S.target && S.target.id !== S.me.id) {
      p.innerHTML = `<div class="proxy">✎ ${esc(S.target.name)} (${esc(S.target.group)}) 님 데이터 보는 중 <button id="back">인원 목록으로 돌아가기</button></div>`;
      $('#back').onclick = async () => { if (!(await saveFirst())) return; S.target = null; S.day = null; go(isRO() ? 'manage' : isManager() ? (S.lastSide || 'manage') : S.view); };
    } else p.innerHTML = '';
  }
  // 왼쪽 메뉴 연차 숫자 : 내가 처리할 것 (관리자 = 확정 대기 + 토요 요청, 매니저 = 우리 파트 확인 전 신청)
  function updateBadge() {
    const b = $('#lvbd'), c = window.Leave && window.Leave.counts && window.Leave.counts();
    if (!b || !c) return;
    const n = c.mine; b.textContent = n; b.classList.toggle('hide', !n);
  }
  // v6: 오늘(한국시간) 등록한 사고만 표시. 서버가 각 계정의 조회 권한으로 건수를 계산한다.
  // 브라우저에서 전체 건수를 받은 뒤 필터링하지 않아 일반 사원에게 타인 사고가 노출되지 않는다.
  async function updateAccBadge() {
    const token = S.token, uid = S.me && S.me.id;
    if (!token || !S.me || !S.me.acc || !document.querySelector('#acbd, #acbdro')) return;
    if (updateAccBadge._busy === token) return;
    updateAccBadge._busy = token;
    try {
      const data = await api('accNotice');
      if (token !== S.token || !S.me || uid !== S.me.id) return;
      const n = Math.max(0, Number(data.count) || 0);
      document.querySelectorAll('#acbd, #acbdro').forEach(b => {
        b.textContent = n > 99 ? '99+' : String(n);
        b.title = '오늘 등록된 사고 ' + n + '건';
        b.classList.toggle('hide', !n);
      });
    } catch (e) {
      // 연결 문제에서 기존 데이터/화면을 바꾸지 않음. 새로고침 또는 다음 확인 때 다시 조회.
      console.warn('[사고 알림] 당일 건수를 확인하지 못했습니다:', e && e.message);
    } finally {
      if (updateAccBadge._busy === token) updateAccBadge._busy = null;
    }
  }
  // 교육일정 D-1 및 당일 미확인 알림 (서버가 권한별 필터링)
  async function updateEduBadge(popOnFirst) {
    if (!S.token || !S.me || !document.querySelector('#edubd,#edubdro')) return;
    if (updateEduBadge._busy) { if (popOnFirst) updateEduBadge._pendingFor = S.token; return; }
    updateEduBadge._busy = true;
    const oldToken=S.token;
    try {
      const r=await api('eduNotice');
      if(oldToken!==S.token)return;
      const items=r.items||[], n=items.length;
      document.querySelectorAll('#edubd,#edubdro').forEach(b=>{b.textContent=n>99?'99+':String(n);b.classList.toggle('hide',!n);b.title='교육 하루 전·당일 미확인 일정 '+n+'건';});
      if((popOnFirst || updateEduBadge._pendingFor===oldToken) && n && !updateEduBadge._shownFor?.includes(oldToken)) {
        updateEduBadge._shownFor=[oldToken];
        if(window.EDU)window.EDU.noticePop(items);
      }
    }catch(e){console.warn('[교육 알림]',e.message);}finally{updateEduBadge._busy=false;if(updateEduBadge._pendingFor===oldToken)updateEduBadge._pendingFor=null;}
  }
  async function go(view, opt) {
    if (view === 'mstk') { if (msCanSee()) msOpen(); return; }   // v35.42 : 제조수량 = 창으로 (탭 없음)
    if(S.view==='line' && view!=='line' && LO.busy) return toast('공정 완료의 서버 응답을 기다리고 있습니다',true);
    if(S.view==='line' && view!=='line') loStop();
    if (view === 'att') { if (window.HR && window.HR.quickAtt) window.HR.quickAtt(); return; }   // 근태 입력 = 창만 열림
    if (S.view === 'education' && view !== 'education' && window.EDU && !(await window.EDU.guard())) { setNav(); return; }
    if (S.view === 'hr' && view !== 'hr' && window.HR && !(await window.HR.guard())) { setNav(); return; }   // 월말데이터 저장 안 한 점수
    if (S.view === 'sr' && view !== 'sr' && !(await srGuard())) { setNav(); return; }
    if (S.view === 'pa' && view !== 'pa' && !(await paGuard())) { setNav(); return; }
    if (S.view === 'df' && view !== 'df' && !(await dfGuard())) { setNav(); return; }   // v29.37 : 사전안내 저장 안 한 주문
    if (!(await saveFirst())) { setNav(); return; }
    if (view !== 'input' && document.body.classList.contains('input-focus')) setInputFocus(false);
    if (isRO()) {                                                        // v28.10 : 보기 전용은 박스 5개 화면만
      opt = opt || {};
      if (view === 'people' && !opt.tab && !opt._pop) opt.tab = 'list';
      if (view === 'people' && opt.tab) S.pTab = opt.tab;                  // 위쪽 막대 [인원 현황] / [조직도] 켜짐이 바로 맞게
      if (!['home', 'dash', 'manage', 'stats', 'people', 'leave', 'acc', 'accpre', 'education', 'wt', 'mgr', 'prod', 'line', 'linestats', 'org', 'pa', 'sr', 'sp', 'qcr', 'mstk'].includes(view) && !(view === 'df' && dfStatCan()) && !(S.target && ['input', 'month'].includes(view))) view = 'home';
    }
    if (view === 'admin' && canHub()) {                                    // v28.8 : 고르기 화면 없이 바로 (마지막에 본 탭 → 인원 → 설정 → 통계)
      const ok = k => { const m = ADM_MENU().find(x => x[0] === k); return !!(m && m[2]); };
      view = [S.admLast, ...ADM_MENU().map(x => x[0])].find(k => k && ok(k)) || 'settings';
    }
    if (view === 'setimport' && can('hr')) view = 'setbackup';             // v37.68 : 예전 주소 → 백업 · 보관함
    if (view === 'settings') view = (SET_SECS().find(x => x[2]) || ['setperiod'])[0];   // v30.81 : 예전 '기간 · 백업 · 설정' 주소 → 첫 세부 메뉴
    if (['people', 'stats', 'qcr', 'qcp', 'goal', 'setperiod', 'setrates', 'setbackup', 'setimport'].includes(view)) S.admLast = view;
    const lay = layoutOf(view);
    if (lay !== S.layout) shell(lay);
    if (lay === 'side' && !['input', 'month'].includes(view)) S.lastSide = view;     // 대신 입력에서 [돌아가기] = 그 전 관리 화면
    if (S.view !== view) { try { window.scrollTo(0, 0); } catch (e) { } }      // v28.21 : 화면 바꾸면 맨 위부터 (버튼 줄이 제목 뒤에 숨지 않게)
    if(view!=='pa'&&paStickyCleanup)paStickyCleanup();
    const entering = S.view !== view;
    S.view = view; setNav();
    try { sessionStorage.setItem('lastView', view); if (!(opt && opt._pop) && (history.state || {}).v !== view) history.pushState({ v: view }, ''); } catch (e) { }
    if (view === 'input' && !S.target && wtSelf() && !isManager()) view = 'wt';                // v28.55 : 업무표 사용자는 수량 입력 대신 업무표
    if (view === 'wt') { $('#proxy').innerHTML = ''; return canWtMenu() ? renderWt(opt) : go('dash'); }
    if (view === 'pa') { $('#proxy').innerHTML = ''; return canPa() ? renderPa(opt) : go('dash'); }   // v29.37 : 프리미엄 사전안내
    if (view === 'sr') { $('#proxy').innerHTML = ''; return srCan() ? renderSr() : go('dash'); }
    if (view === 'df') { $('#proxy').innerHTML = ''; return dfCan() ? renderDf() : go('dash'); }    // v29.81 : 조립 불량 관리
    if (view === 'sp') { $('#proxy').innerHTML = ''; return canSp() ? renderSp() : go('dash'); }   // v29.57 : 소모품 관리
    if (view === 'mgr') { $('#proxy').innerHTML = ''; return canMgr() ? renderMgr(opt) : go('dash'); }   // v28.59
    document.body.classList.toggle('pmobm', view === 'pmob' || view === 'smob' || view === 'qc' || view === 'qc1' || view === 'mhome' || view === 'mdash'); document.body.classList.toggle('qcm', view === 'qc' || view === 'qc1'); document.body.classList.toggle('mhomev', view === 'mhome' || view === 'mdash'); if (view !== 'qc1') { try { if (window.PCABCam) window.PCABCam.stop(); } catch (e) { } document.documentElement.classList.remove('q1camon'); document.body.classList.remove('q1camon'); if (S.q1) S.q1.camMode = null; } if (view !== 'qc') { try { qcCamClose(); } catch (e) { } }
    if (view === 'org') { $('#proxy').innerHTML = ''; return renderOrgView(); }
    if (view === 'line') { $('#proxy').innerHTML=''; return canLine() ? renderLine() : go('dash'); }
    if (view === 'linestats') { $('#proxy').innerHTML=''; return canLine() ? renderLineStats() : go('dash'); }
    if (view === 'prod') { $('#proxy').innerHTML = ''; return canProd() ? renderProd(opt) : go('dash'); }   // v28.63 : 생산업무
    if (view === 'pmob') { $('#proxy').innerHTML = ''; return canPmob() ? renderPmob() : go('dash'); }
    if (view === 'smob') { $('#proxy').innerHTML = ''; return canSmob() ? renderSmob() : go('dash'); }   // v29.53
    if (view === 'qc') { $('#proxy').innerHTML = ''; return go('dash'); }   // v36.37 : 2차 검수 안 씀 (기록은 서버에 보관)   // v30.90 : 조립 검수
    if (view === 'qc1') { $('#proxy').innerHTML = ''; return canQc1() ? renderQc1() : APPCAM ? ($('#main').innerHTML = `<div class="q1" style="padding-top:22vh;text-align:center"><h2>사용 권한 없음</h2><p>미리보기 화면에서는 쓸 수 없습니다</p><div class="q1-acts one"><button class="primary" id="go">로그아웃</button></div></div>`, document.body.classList.add('appcam'), $('#go').addEventListener('click', () => logout())) : go('dash'); }   // v31.74 : 1차 검수 (검수 카메라 앱)
    if (view === 'mhome') { $('#proxy').innerHTML = ''; return renderMhome(); }
    if (view === 'mdash') { $('#proxy').innerHTML = ''; return isMgrUser() ? renderMdash() : go('mhome'); }   // v36.31 : 폰 전용 일일 업무현황   // v30.91 : 휴대폰 첫 화면 메뉴
    if (view === 'qcr') { $('#proxy').innerHTML = ''; return go('dash'); }   // v36.37 : 검수 내역 안 씀
    if (view === 'qcp') { $('#proxy').innerHTML = ''; return canQcp() ? renderQcp() : go('dash'); }   // v31.36 : 제품코드 목록   // v30.92 : 검수 현황
    if (view === 'input') return loadDay((opt && opt.date) || S.date || S.today);
    if (view === 'month') return renderMonth(opt && opt.ym);
    if (entering && (view === 'manage' || view === 'hr')) {
      if (view === 'manage' && !opt?.keepManageQuery) {
        S.mMode = 'month';
        S.manageYm = null;
      }
      const token = S.token;
      await refreshWorkPeriods();
      if (S.view !== view || S.token !== token) return;
    }
    if (view === 'manage') return renderManage();
    if (view === 'dash') return renderDash(opt && opt.date);
    if (view === 'home') return renderRoHome();
    if (view === 'mfg') { $('#proxy').innerHTML = ''; return isManager() ? renderMfg(true) : go('dash'); }
    if (['setperiod', 'setrates', 'setbackup', 'setimport'].includes(view)) return (SET_SECS().find(x => x[0] === view) || [])[2] ? renderSettings(view) : go('dash');
    if (view === 'stats') { if (S.stv && $('.czn')) S.stv.key = ''; return can('stats') ? renderStats() : go('dash'); }   // v37.91 : 통계 메뉴를 다시 누르거나 돌아오면 새 자료 (1분 안은 받은 것)
    if (view === 'admin') return canHub() ? renderAdminHub() : go('settings');
    if (view === 'goal') return isAdm0() && !isRO() ? renderGoal() : go('dash');          // v28.51 : 팀 목표 · 달성 기준 (관리자만)
    if (view === 'ptarget') return isManager() && !isRO() ? renderPTarget() : go('dash');   // v28.51 : 개인 목표 (관리자 · 매니저)
    if (view === 'people') { $('#proxy').innerHTML = ''; return can('people') ? renderPeople(opt && opt.tab) : go('dash'); }
    if (view === 'leave') { $('#proxy').innerHTML = ''; return window.Leave.render($('#main'), opt && opt.tab); }
    if (view === 'hr') { $('#proxy').innerHTML = ''; return window.HR.render($('#main'), opt && opt.tab, entering); }
    if (view === 'acc') { $('#proxy').innerHTML = ''; return window.ACC.render($('#main'), opt); }
    if (view === 'accpre') { $('#proxy').innerHTML = ''; return window.PRESHIP.render($('#main'), opt); }   // v37.22 : 선출고 목록
    if (view === 'education') { $('#proxy').innerHTML = ''; return window.EDU.render($('#main')); }
  }
  // 저장 안 된 입력이 있으면 먼저 저장 · 실패하면 그래도 넘어갈지 물어봄 (true = 넘어가도 됨)
  // v33.97 : 새 버전 알림 — 화면을 켜 둔 채 예전 버전으로 계속 저장하는 일을 막음 (3분마다 · 창 다시 볼 때 확인)
  let verNew = null, verBusy = false, verTag = '', verLast = '';
  // v36.34 : 화면 파일(압축 1.3MB)을 매번 다시 받지 않고 머리글(ETag)만 확인 — 바뀌었을 때만 본문을 받음
  const verTagOf = r => (r.headers.get('etag') || r.headers.get('last-modified') || '').replace(/^W\//, '');
  async function verLatest() {
    if (verTag) { const h = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }); if (!h.ok) return ''; if (verTagOf(h) === verTag) return verLast; }
    const r = await fetch(location.pathname, { cache: 'no-cache' }); if (!r.ok) return '';
    const m = (await r.text()).match(/const APP_VER = '([^']+)'/); if (!m) return '';
    verTag = verTagOf(r); verLast = m[1]; return verLast;
  }
  window.__verLatest = verLatest;
  async function verCheck() {
    if (verBusy || verNew) return; verBusy = true;
    try { const v = await verLatest();
      if (v && v !== APP_VER) { verNew = v; if (!S.token || !S.me) return location.reload(); verPop(); } } catch (e) { } finally { verBusy = false; }
  }
  function verPop() {
    if (document.getElementById('verpop')) return;
    const d = document.createElement('div'); d.id = 'verpop';
    d.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9999;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;padding:6px 10px;border-radius:10px;display:flex;gap:8px;align-items:center;font-size:12px;box-shadow:0 2px 8px rgba(0,0,0,.08)';   // v36.21 : 새 버전 안내를 작게 (전송량 절약 — 급하지 않으면 다음에 열 때 적용)
    d.innerHTML = `<span>새 버전 ${esc(verNew)}</span><button type="button" style="background:#1d4ed8;color:#fff;border:0;border-radius:7px;padding:4px 9px;font-size:12px;cursor:pointer">적용</button>`;
    d.querySelector('button').onclick = async () => { try { if (!(await saveFirst())) return; } catch (e) { } location.reload(); };
    document.body.appendChild(d);
  }
  if (!/[?&]qtest=1/.test(location.search)) { setInterval(verCheck, 180000); document.addEventListener('visibilitychange', () => { if (!document.hidden) verCheck(); }); setTimeout(verCheck, 20000); }
  async function saveFirst() {
    if (!S.dirty && !S.saving) return true;
    const main = $('#main');
    if (main) { if (document.activeElement && main.contains(document.activeElement)) document.activeElement.blur(); main.classList.add('loading'); }   // 저장하는 동안 옛 화면에 입력하지 않게
    let ok = true;
    try {
      while (S.saving) await new Promise(r => setTimeout(r, 120));
      for (let k = 0; ok && S.dirty && k < 3; k++) ok = await saveNow();
    } finally { if (main) main.classList.remove('loading'); }
    if (ok && !S.dirty) return true;
    if (S.day?.conflict) { toast('저장 충돌이 있습니다. [저장]을 눌러 다시 확인하세요.', true); return false; }
    if (await confirmBox('<b>저장 안 된 입력</b>이 있습니다 (인터넷 확인).<br>이동하면 사라집니다. 이동할까요?', '그래도 이동')) { S.dirty = false; clearTimeout(S.timer); return true; }
    return false;
  }
  // 팀장(보기 전용) 화면은 위쪽 세부 메뉴가 없어서, 사고 · 선출고는 제목 자리에서 바꿔 봄
  const RO_PAIR = [['acc', '사고 현황', '사고'], ['accpre', '선출고 현황', '선출고']], roPair = t => isRO() && RO_PAIR.some(x => x[1] === t);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ropair]'); if (b && S.view !== b.dataset.ropair) go(b.dataset.ropair); });
  // v37.72 : 위 메뉴에 같은 이름이 켜져 있는 화면은 큰 제목 줄을 뺌 (PC 만 · 팀장 보기와 휴대폰은 그대로 · 읽기 도구용 글자로는 남김)
  //  ph-0 = 제목뿐이라 줄 전체를 뺌 · ph-s = 단추가 함께 있어 제목만 빼고 얇은 줄로
  const SLIM = ['mfg', 'acc', 'accpre', 'stats', 'people', 'goal', 'setperiod', 'setrates', 'setbackup', 'setimport', 'qc1', 'qcp', 'ptarget', 'pa', 'df', 'wt', 'education', 'org', 'prod', 'sp'];
  const slim = () => !!$('.czn') && window.innerWidth > 700 && SLIM.includes(S.view) && !(S.view === 'sp' && S.spMode);   // 소모품의 [재고 입력 내역]은 안쪽 화면이라 제목을 남김
  const phCls = t => !slim() ? '' : /<(button|input|select)|id="/.test(t.replace(/<div class="seg ddtabs">.*?<\/div>/, '')) ? ' ph-s' : ' ph-0';
  const slimTake = (box, q) => { const h = $('#main .ph.ph-s'); if (!h || !box) return; box.append(...$$(q, h)); h.className = 'ph ph-0'; };   // 제목 줄 단추를 아래 줄로 옮김
  const pageHead = (title, mid, right) => `<div class="ph${phCls((mid || '') + (right || ''))}">${roPair(title) ? `<h1 class="ropair" role="tablist">${RO_PAIR.map(([v, t, n]) => `<button type="button" role="tab" aria-selected="${t === title}" data-ropair="${v}" class="${t === title ? 'on' : ''}">${n}</button>`).join('<i></i>')}</h1>` : `<h1>${title}</h1>${mid || ''}`}<span style="flex:1"></span>${right || ''}</div>`;
  // 관리자 설정 안쪽 화면 머리 : ‹ 고르기 화면으로 + 옆 화면 바로 가기 (관리자만)
  const admHead = (title, cur, mid, right) => !canHub() || isRO() ? pageHead(title, mid, right)
    : `<div class="ph${phCls((mid || '') + (right || ''))}"><h1>${title}</h1><div class="seg admseg">${ADM_MENU().filter(x => x[2]).map(([k, t]) => `<button data-go="${k}" class="${cur === k ? 'on' : ''}">${t}</button>`).join('')}</div>${mid || ''}<span style="flex:1"></span>${right || ''}</div>`;
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-go]'); if (b && S.me && !b.classList.contains('on')) go(b.dataset.go, b.dataset.tab ? { tab: b.dataset.tab } : undefined); });   // v34.60 : data-tab
  pageHead.slim = slim;
  // 다크 / 밝은 모드 (이 PC에서 기억)
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const thmBtn = cls => `<button class="thm ${cls || ''}" title="다크 / 밝은 모드">${isDark() ? IC.sun : IC.moon}</button>`;
  function setTheme(t) {
    if (t === 'dark') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem('theme', t); } catch (e) { }
    $$('.thm').forEach(b => (b.innerHTML = t === 'dark' ? IC.sun : IC.moon));
  }
  // 제목 줄(.ph) 높이를 탭 줄 위치에 알려 줌 (작은 화면에서 제목 줄이 두 줄이 될 때)
  try { const ro = new ResizeObserver(es => es.forEach(e => document.documentElement.style.setProperty('--phh', Math.round(e.target.getBoundingClientRect().height) + 'px')));
    new MutationObserver(() => { const ph = document.querySelector('#main .ph'); if (ph && !ph._ro) { ph._ro = 1; ro.observe(ph); } }).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.thm')) setTheme(isDark() ? 'light' : 'dark'); });
  // v29.72 : 가입 승인 (관리자 · 보기 전용 제외) — 대기 인원이 있으면 로그인할 때 창으로 알림
  async function pendingPopup() {
    let L; try { L = (await api('pendingUsers')).list || []; } catch (e) { return; }
    if (!L.length) return;
    for (let i = 0; i < 150 && document.querySelector('.modal-bg'); i++) await new Promise(r => setTimeout(r, 800));   // 다른 창(월 백업 안내 등)이 닫힌 뒤에 띄움
    modal(`<h3>🛡 가입 승인 대기 <span class="muted">${L.length}명</span></h3>
      <div class="note" style="margin-bottom:8px">[처음 등록]으로 신청한 계정입니다. 본인이 맞는지 확인한 뒤 승인하세요. 승인 전에는 로그인할 수 없습니다.</div>
      <table class="list"><thead><tr><th>이름</th><th>그룹</th><th>신청 시각</th><th></th></tr></thead><tbody id="pdl">${L.map(u => `<tr data-u="${esc(u.id)}"><td><b>${esc(u.name)}</b></td><td>${esc(u.grp || '-')}</td><td class="muted">${esc(String(u.at || '').slice(5, 16).replace('T', ' '))}</td>
        <td style="white-space:nowrap"><button class="primary sm" data-ok="1">승인</button> <button class="danger sm" data-ok="0">거절</button></td></tr>`).join('')}</tbody></table>
      <div class="acts"><button data-c>나중에</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $$('[data-ok]', bg).forEach(b => (b.onclick = async () => {
        const tr = b.closest('tr'), ok = b.dataset.ok === '1', nm = tr.querySelector('b').textContent;
        if (!ok && !(await confirmBox('<b>' + esc(nm) + '</b> 님 신청을 거절할까요?<br><span class="muted">신청한 계정이 지워집니다.</span>', '거절'))) return;
        try { await api('userApprove', { userId: tr.dataset.u, ok }); tr.remove(); toast(nm + (ok ? ' 승인했습니다' : ' 거절했습니다')); if (!$('#pdl tr', bg)) close(); } catch (e) { toast(e.message, true); }
      }));
    }, 'mfm');
  }
  function changePin(msg, force) {
    const adm = S.me && S.me.role === '관리자';
    modal(`<h3>비밀번호 변경</h3>${typeof msg === 'string' ? '<div class="note" style="margin-bottom:10px">' + msg + '</div>' : ''}
      <div class="fld"><label>현재 비밀번호</label><input id="o" type="password" maxlength="20" ${adm ? '' : 'inputmode="numeric"'}></div>
      <div class="fld"><label>새 비밀번호 (${adm ? '숫자 4자리 또는 글자+숫자 8~20자' : '숫자 4자리'})</label><input id="n" type="password" maxlength="${adm ? 20 : 4}" ${adm ? '' : 'inputmode="numeric"'}></div>
      <div class="fld"><label>새 비밀번호 확인</label><input id="n2" type="password" maxlength="${adm ? 20 : 4}" ${adm ? '' : 'inputmode="numeric"'}></div>
      ${adm ? '<div class="muted" style="font-size:12.5px;line-height:1.6;margin-top:4px">긴 비밀번호 권장. 잊으면 Supabase에서만 복구되니 적어 두세요.</div>' : ''}
      <div class="acts">${force ? '<button data-out>로그아웃</button>' : '<button data-c>취소</button>'}<button class="primary" data-s>변경</button></div>`, (bg, close) => {
      if (force) { bg._lock = true; $('[data-out]', bg).onclick = () => { close(); logout(); }; } else $('[data-c]', bg).onclick = close;
      $$('input', bg).forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') $('[data-s]', bg).click(); }));
      $('[data-s]', bg).onclick = async () => {
        try {
          if ($('#n', bg).value !== $('#n2', bg).value) throw new Error('새 비밀번호 확인이 다릅니다');
          if (window.weakPin($('#n', bg).value)) throw new Error(WEAK_PIN_MSG);
          await api('changePin', { oldPin: $('#o', bg).value, newPin: $('#n', bg).value });
          close(); toast('비밀번호가 변경되었습니다');
        } catch (e) { toast(e.message, true); }
      };
    });
  }

