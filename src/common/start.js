


  // v34.56 : 토요 수당근무 확정 안내 팝업 (토요일 1~2일 전 · 대상자 + 담당 매니저 · 그날 확인하면 닫힘)
  async function satPop() {
    if (!S.me || isRO()) return; let r; try { r = await api('satPlan', { op: 'pop' }); } catch (e) { return; }
    const x = (r.list || [])[0]; if (!x) return;
    const C = { '1그룹': '#2563eb', '2그룹': '#059669', '3그룹': '#7c3aed', '4그룹': '#db2777', '라인': '#0891b2', '제조': '#a16207', '안정화': '#4d7c0f', '지원': '#64748b', '출력': '#c2410c', '영상': '#0f766e' };
    const me = S.me.name, myP = x.pay.find(p => p[0] === me), myD = x.duty.some(p => p[0] === me), dd = x.d;
    // v34.87 : 팝업 간소화 — 본인 상태 크게 · 그룹별 한 줄(펼치기 없음) · 수당은 끝나는 시각별 묶음
    const GO = ['1그룹', '2그룹', '3그룹', '4그룹', '라인', '제조', '안정화', '지원', '출력', '영상'], go = g => (GO.indexOf(g) + 1) || 99;
    const lines = list => { const B = {}; list.forEach(p => (B[p[1] || '기타'] = B[p[1] || '기타'] || []).push(p[0])); return Object.keys(B).sort((a, b) => go(a) - go(b)).map(g => `<div class="gl"><b style="color:${C[g] || '#64748b'}">● ${esc(g)}</b><div>${B[g].map(n => n === me ? `<em>${esc(n)}</em>` : esc(n)).join(' · ')}</div></div>`).join(''); };
    const HC = { 12: ['#e0f2fe', '#0369a1'], 13: ['#ccfbf1', '#0f766e'], 14: ['#dcfce7', '#15803d'], 15: ['#fef3c7', '#b45309'], 16: ['#ffedd5', '#c2410c'], 17: ['#ffe4e6', '#be123c'], 18: ['#ede9fe', '#6d28d9'] };
    const hs = Array.from(new Set(x.pay.map(p => +p[2]))).sort((a, b) => a - b);
    const myG = (x.duty.concat(x.pay).find(p => p[0] === me) || [])[1] || (S.me.grp || '');
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal sppop"><div style="text-align:center;font-size:13px;color:#64748b">📢 ${+dd.slice(5, 7)}월 ${+dd.slice(8)}일(토) 근무 안내</div>
      ${myP ? `<div class="me2 p"><div class="k">수당근무</div><div class="t">09:00 ~ ${myP[2]}:00</div><small>${esc(me)} 님${myG ? ' · ' + esc(myG) : ''}</small></div>` : myD ? `<div class="me2"><div class="k">토요근무</div><div class="t">09:00 ~ 18:00</div><small>${esc(me)} 님${myG ? ' · ' + esc(myG) : ''}</small></div>` : ''}
      ${x.duty.length ? `<div class="sc">토요근무 <span>${x.duty.length}명</span></div>${lines(x.duty)}` : ''}
      ${x.pay.length ? `<div class="sc">수당근무 <span>${hs.map(h => `<span class="hb" style="background:${(HC[h] || ['#f1f5f9'])[0]};color:${(HC[h] || [0, '#475569'])[1]}">${h}시까지 ${x.pay.filter(p => +p[2] === h).length}명</span>`).join('')}</span></div>${hs.length > 1 ? hs.map(h => `<div style="font-size:12px;font-weight:700;color:${(HC[h] || [0, '#475569'])[1]};margin-top:4px">${h}시까지</div>${lines(x.pay.filter(p => +p[2] === h))}`).join('') : lines(x.pay)}` : ''}
      <button class="primary" style="width:100%;padding:12px;margin-top:12px;border-radius:999px;font-size:15px" id="spok">확인했습니다</button></div>`;
    document.body.appendChild(bg);
    bg.querySelector('#spok').onclick = async () => { try { await api('satPlan', { op: 'ack', d: dd }); } catch (e) { } bg.remove(); };
  }
  async function boot(pre, options) {
    if (!S.token) return renderLogin();
    try {
      const r = pre && pre.me ? pre : await api('me', { withDay: true });
      S.ddDate = null; S._ddDateToday = null;
      S.me = r.me; S.periods = r.periods; S.workPeriodsAt = Date.now(); S.today = r.today || S.today; S.rates = r.rates || [];
      attReset(); S.stCache = {}; S.stv = null;                                           // v28.53 : 로그인할 때 앞 계정 자료 비움
      try { const gc = await api('goalCfg'); S.goals = gc.goals || []; S.hw = gc.hw || []; } catch (e) { S.goals = []; S.hw = []; }   // v28.51 : SQL 전이면 기본 기준(90/80) · v28.72 휴일근무일
      hwApply();
      S.prEd = false; S.prP = null; await prWho();                                        // v28.63 : 생산업무 담당자
      S.wt = null; S.wtv = null; await wtLoad(); S.pa = null; S.pav = null; await paLoad(); S.df = null; S.dfv = null; await dfLoadAuth(); S.sp = null; S.spD = null; await spLoad(); S.srv=null;S.sr=null;await srLoad();                                          // v28.55 : 업무표 사용자
      S.mgD = null; S.mgv = null; S.mgPanel = false; ['mgtab', 'mgpanel'].forEach(i => { const x = document.getElementById(i); if (x) x.remove(); });   // v28.59 : 매니저 관리
      S.pc = {};
      if (r.day && r.day.period) S.pc[pcKey(r.me.id, r.day.period.ym)] = { t: Date.now(), period: r.day.period, target: r.day.target, canEdit: r.day.canEdit, canSetTarget: r.day.canSetTarget, days: r.day.days || {}, asm: r.day.asm || {} };
      let d0 = S.today;
      try { const pend = Object.values(draftMap()).filter(x => x.owner === S.me.id && x.uid === S.me.id).sort((a, b) => b.at - a.at)[0]; if (pend) d0 = pend.date; } catch (e) { }
      const pend0 = Object.values(draftMap()).some(x => x.owner === S.me.id && x.uid === S.me.id);
      let v0 = isRO() ? 'home' : !pend0 && isPhone() && !S.pcMode ? 'mhome' : isManager() && !pend0 ? 'dash' : wtSelf() ? 'wt' : canPmob() && !pend0 && window.matchMedia && matchMedia('(max-width:700px)').matches ? 'pmob' : canSmob() && !pend0 && window.matchMedia && matchMedia('(max-width:700px)').matches ? 'smob' : 'input';   // v28.63 : 라인 인원 폰 = 간편 입력
      try {                                                               // 새로고침(F5) : 보던 화면 그대로
        const lv = sessionStorage.getItem('lastView'), me = S.me;
        const okv = isRO() ? ['home', 'dash', 'manage', 'stats', 'people', 'leave', 'acc', 'accpre', 'education', 'wt', 'mgr', 'prod', 'line', 'linestats', 'org', 'pa', 'sr', 'sp', 'qcr'].concat(dfStatCan() ? ['df'] : []) : ['input', 'month', 'leave', 'dash', 'acc', 'accpre', 'education', 'wt', 'mgr', 'prod', 'line', 'linestats', 'pmob', 'smob', 'qc', 'qc1', 'mhome', 'mdash', 'qcr', 'qcp', 'org', 'sp'].concat(canPa() ? ['pa'] : []).concat(srCan() ? ['sr'] : []).concat(dfCan() ? ['df'] : []).concat(isManager() ? ['manage', 'ptarget'] : []).concat(isAdm0() ? ['goal'] : []).concat(can('people') ? ['people'] : []).concat(canHub() ? ['admin'] : []).concat(can('stats') ? ['stats'] : []).concat(me.hr ? ['hr'] : []).concat(canSetPage() ? ['settings'] : []);
        if (!pre && !pend0 && lv && okv.includes(lv)) v0 = lv;
        history.replaceState({ v: v0 }, '');
      } catch (e) { }
      if((loCentralSession||loMonSeat)&&canLine()&&!r.mustChange)v0='line';
      if(APPCAM&&!r.mustChange)v0='qc1';   // v31.74 : 검수 카메라 앱은 바로 1차 검수
      S.layout = null; shell(layoutOf(v0)); go(v0, { date: d0, _pop: true }); setTimeout(() => { if(S.me) void updateEduBadge(true); },900);
      setTimeout(() => { void bkRemind(); }, 2500); setTimeout(() => { void satPop(); }, 1800);   // v34.56
      if(!S.pv&&!S.mpv)setTimeout(()=>void srPollNotices(),2000);
      if(options?.freshLogin&&!S.pv&&!S.mpv){const loginToken=S.token;setTimeout(()=>{void loginSchedulePopup(loginToken);},1600);}
      if (canMgr() && !isRO()) setTimeout(() => { void mgLoad(); }, 1200);
      if (isRO() && S.me.role === '관리자' && !S.pv) api('mgCan').then(r => { if (r && r.can === false) { S.mgNo = true; const v = S.view || 'home'; shell(S.layout); go(v === 'mgr' ? 'home' : v); } }).catch(() => { });   // v28.70 : 이사 = 매니저 관리 숨김                 // v28.59 : 이번 주 할 일                                           // v28.56 : 월 백업 알림
      if (!pre && S.me && S.me.role === '관리자' && !isRO() && !r.mustChange) setTimeout(() => { void pendingPopup(); }, 3500);   // v29.72 : 가입 승인 대기 알림
      if (!pre && r.mustChange) changePin('임시 비밀번호이거나 쉬운 비밀번호입니다. 본인만 아는 <b>새 번호로 바꿔야</b> 쓸 수 있습니다.', true);   // 새로고침해도 다시
      if (isManager()) setTimeout(() => { if (window.Leave) window.Leave.prefetch().then(updateBadge).catch(() => { }); }, 600);
    } catch (e) { if (S.token) { toast(e.message, true); } renderLogin(); }
  }
  window.addEventListener('popstate', async e => {               // 브라우저 [뒤로] : 앱 안의 이전 화면으로
    const v = e.state && e.state.v; if (!S.me || !v || v === S.view) return;
    if (S.target && v !== 'input') { if (!(await saveFirst())) { history.pushState({ v: S.view }, ''); return; } S.target = null; S.day = null; }
    go(v, { _pop: true });
  });
  if (window.Leave) window.Leave.init({ api, modal, toast, confirmBox, esc, $, $$, S, saveBlob, go, updateBadge, isManager, gcol, gdot, ghd, colFilter, loadLib, asmModal });   // v35.35 : 공식 야근 = 야근조사 화면
  if (window.EDU) window.EDU.init({api,modal,toast,confirmBox,S,loadLib,pageHead,gdot,updateBadge:()=>updateEduBadge(false)});
  if (window.PRESHIP) window.PRESHIP.init({ api, modal, toast, confirmBox, S, saveBlob, loadLib, pageHead });
  if (window.ACC) window.ACC.init({ api, modal, toast, confirmBox, S, C, saveBlob, go, gdot, gcol, loadLib, pageHead, normName, peopleNames: () => ((S._ppl && S._ppl.rows) || []).map(x => x.name), updateAccBadge });
  if (window.HR) window.HR.init({ api, modal, toast, confirmBox, S, saveBlob, C, minsYm, minsOf, dLabel, go, gcol, gdot, colFilter, adjOn, adjYm, adjItems, goalOf, curPeriod, refreshWorkPeriods, monthlyActivityReport, monthlyPersonReport });   // v28.52 : 지원 보정
  // 열린 화면을 오래 유지할 때 날짜가 바뀌어도 전날 알림이 남지 않도록 주기적 갱신.
  // v28.56 : 화면을 안 보고 있을 때(최소화 · 다른 탭 · 화면 꺼짐)는 알림 확인을 쉼 → 서버 호출 줄이기 · 다시 보면 바로 1번 확인
  const pollBadges = () => { S._pollAt = Date.now(); if (S.me && S.me.acc) void updateAccBadge(); if (S.me) void updateEduBadge(false); };
  setInterval(() => { if (!document.hidden && document.hasFocus && (document.hasFocus() || Date.now() - (S._pollAt || 0) > 5 * 60000)) pollBadges(); }, 60000);   // v36.33 : 3분 → 1분 (서버 유료 전환)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - (S._pollAt || 0) > 60000) pollBadges(); });
  // Read-only summary uses an initial load and the explicit refresh button only.

  let supportReviewBusy = false;
  const supportReviewSnooze = new Map();
  const supportReviewDeferred = new Set();
  const supportReviewEditing = new Set();
  const SUPPORT_REVIEW_SNOOZE_MS = 30 * 60 * 1000;
  async function pollSupportReviews(force = false) {
    if (supportReviewBusy || !S.me || !S.token || S.pv || S.mpv || isRO() || S.me.role !== '매니저' || document.hidden || document.querySelector('.modal-bg,.hr-ov')) return;
    const period = periodOf(S.today);
    if (!period || !adjOn(period.ym)) return;
    supportReviewBusy = true;
    const token = S.token;
    try {
      const response = await api('attList', { from: period.start, to: S.today, pend: '1' });   // v36.20 : 미확인 건만 받음 (51KB → 약 3KB)
      if (token !== S.token) return;
      const rows = (response.reviews || []).filter(r => !r.decision && (S.me.mg || []).includes(r.group));
      let button = $('#support-review-open');
      if (!button && $('#ddasg')) {
        button = document.createElement('button');
        button.id = 'support-review-open';
        $('#ddasg').after(button);
      }
      if (button) {
        button.textContent = '기타시간 확인 ' + rows.length + '건';
        button.onclick = () => pollSupportReviews(true);
      }
      const row = rows.find(r => {
        const k = token + '|' + r.name + '|' + r.date + '|' + JSON.stringify(r.snapshot);
        return force || (!supportReviewEditing.has(k) && Date.now() >= (supportReviewSnooze.get(k) || 0));
      });
      if (!row) { if(force) toast('확인 대기 중인 기타시간이 없습니다'); return; }
      const key = token + '|' + row.name + '|' + row.date + '|' + JSON.stringify(row.snapshot);
      const p = periodOf(row.date);
      const month = await api('getMonth', { userId: row.userId, ym: p.ym });
      if (token !== S.token) return;
      const items = month.days.map(d => ({date:d.date,sum:C.daySummary(d.doc,minsYm(p.ym),d.date)}));
      const att = await attOf(p.ym);
      const n = nmKey(row.name);
      const previewAtt = { ...att, reviews: { ...att.reviews, [n]: { ...(att.reviews?.[n] || {}), [row.date]: {...row,decision:'support'} } } };
      let previous = null;
      const pv = prevYmP(p.ym);
      if (pv) {
        const before = await gmOf(row.userId,pv);
        const prior = C.calcMonth(before.days.map(d=>({date:d.date,sum:C.daySummary(d.doc,minsYm(pv),d.date)})),0,minsYm(pv));
        if(prior.ev>0)previous=prior.f7;
      }
      const result = adjOne(row.name,p.ym,items,previous,previewAtt,row.group);
      const adjusted = result.items.find(x=>x.date===row.date);
      const original = items.find(x=>x.date===row.date);
      if(!original)return;
      const raw = att.half?.[n]?.[row.date] ? halfDaySummary(original.sum) : original.sum;
      const min = C.otherMinOf(raw), valid = adjusted?._adj?.kind==='adjusted';
      const reasons = (row.snapshot.reasons || []).map(x=>'<div>'+esc((C.OTHER.find(([k])=>k===x.k)||[])[1]||x.k)+' · '+esc(x.m)+'분 · '+esc(x.r||'')+'</div>').join('');
      const detail = C.OTHER.filter(([k])=>C.num(row.snapshot.other?.[k])>0).map(([k,label])=>'<div>'+esc(label)+' '+C.num(row.snapshot.other[k])+'분</div>').join('');
      const mustDecide = supportReviewDeferred.has(key) && Date.now() >= (supportReviewSnooze.get(key) || 0);
      if (!mustDecide) {
        supportReviewDeferred.add(key);
        supportReviewSnooze.set(key, Date.now() + SUPPORT_REVIEW_SNOOZE_MS);
      }
      modal('<h3>기타시간 매니저 확인</h3><p><b>'+esc(row.name)+'</b> · '+esc(row.group)+' · '+esc(row.date)+' · 합계 <b>'+min+'분</b></p><div>'+detail+'</div><div class="note">'+(reasons||'작성된 사유 없음')+'</div><p>기타시간 적용 환산 <b>'+f2(C.sumDay(raw,minsYm(p.ym)).f7)+'</b> · 지원 보정 후 <b>'+(valid?f2(C.sumDay(adjusted.sum,minsYm(p.ym)).f7):'기준 평균 산정 대기')+'</b></p><p class="muted">입력된 '+min+'분에 대한 보정입니다. 처리 결과는 입력 시간·사유와 함께 기록됩니다.</p><div class="acts"><button data-edit>시간 수정</button><button data-other>기타시간 유지</button><button class="primary" data-support '+(valid?'':'disabled')+'>지원 평균 보정</button>'+(mustDecide?'':'<button data-n>나중에</button>')+'</div>',
      (bg,close)=>{
        $('.modal',bg).style.width='min(620px, calc(100vw - 32px))';
        $('.acts',bg).style.flexWrap='wrap';
        if (mustDecide) bg._lock = true; // 재알림은 바깥 클릭·Esc로 닫지 않고 처리 선택 필요
        const later = $('[data-n]',bg);
        if (later) later.onclick=()=>{supportReviewSnooze.set(key, Date.now() + SUPPORT_REVIEW_SNOOZE_MS);close();toast('30분 후 다시 알려드립니다');};
        $('[data-edit]',bg).onclick=async()=>{
          supportReviewEditing.add(key); // 수정 화면으로 이동하면 같은 내용 자동 재알림 중단, 미저장 건은 여전히 수동 확인 가능
          close();
          try { await openUser({id:row.userId,name:row.name,group:row.group,role:'일반'},'day',row.date); }
          catch(e) { supportReviewEditing.delete(key); toast(e.message,true); }
        };
        const decide=async decision=>{
          bg.querySelectorAll('button').forEach(b=>b.disabled=true);
          try{
            await api('supportTimeReview',{name:row.name,date:row.date,decision,snapshot:row.snapshot});
            attReset();S._mcache={};S._pmRes=null;dropPc(row.userId);close();
            toast(row.name+' · '+(decision==='support'?'지원 평균 보정':'기타시간 유지')+' 확인 완료');
            if(S.view==='dash')await renderDash();
            else if(S.view==='input')await loadDay(S.date);
          }catch(e){toast(e.message,true);if(bg.isConnected){bg.querySelectorAll('button').forEach(b=>b.disabled=false);if(!valid)$('[data-support]',bg).disabled=true;}}
        };
        $('[data-other]',bg).onclick=()=>decide('other');
        $('[data-support]',bg).onclick=()=>decide('support');
      });
    } catch(e) { if(force)toast(e.message,true); }
    finally { supportReviewBusy=false; }
  }
  setInterval(()=>pollSupportReviews(),60000);   // v30.76 : 15초 → 1분 (창을 다시 누르면 바로 확인)
  window.addEventListener('focus',()=>pollSupportReviews());

