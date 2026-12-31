  // ------------------------------------------------ 일일 업무현황 (오늘 기본 · 근무가 없는 날은 전 근무일)
  const DD_OFFCLS = { 연차: 'lv', 반차: 'lv', 훈련: 'lv', 병가: 'lv', 경조: 'lv', 출산: 'lv', 대체: 'lv', 육아: 'lv' };
  // v28.21 : 월 업무현황 그룹 버튼 — 팀장 빼고 · 영상(업무 구분) = 제조 · 출력 + 지원 = 한 버튼
  const MG_CHIPS = [['1그룹', ['1그룹']], ['2그룹', ['2그룹']], ['3그룹', ['3그룹']], ['4그룹', ['4그룹']], ['라인', ['라인']], ['제조', ['제조', '영상']], ['안정화', ['안정화']], ['출력·지원', ['출력', '지원']]];
  const mgChips = groups => { const used = new Set(MG_CHIPS.flatMap(c => c[1])); return MG_CHIPS.map(([t, gs]) => [t, gs.filter(g => groups.includes(g))]).filter(c => c[1].length).concat(groups.filter(g => !used.has(g) && g !== '팀장').map(g => [g, [g]])); };
  const lvKind = rs => window.LeaveCore && window.LeaveCore.leaveKind ? window.LeaveCore.leaveKind({ r: rs || '' }) : (/병가/.test(rs || '') ? '병가' : /출산|결혼|사망|장례|부고|조문|조사|경조/.test(rs || '') ? '경조' : '');   // v28.21
  const devKind = () => /Android|iPhone|iPod|Mobile|iPad/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent || '')) ? 'mobile' : 'pc';   // v33.94 : PC 1대 + 휴대폰 1대 로그인
  const isMgrUser = () => S.me && S.me.role !== '일반';
  const isAdm = () => S.me && S.me.role === '관리자';
  function dailyTabs(on) {
    if (!isMgrUser()) return '';
    return `<div class="seg ddtabs"><button data-dt="dash" class="${on === 'dash' ? 'on' : ''}">일일 현황</button><button data-dt="manage" class="${on === 'manage' ? 'on' : ''}">월 업무현황</button></div>`;
  }
  function bindDailyTabs() { $$('[data-dt]').forEach(b => (b.onclick = () => { if (b.dataset.dt !== S.view) go(b.dataset.dt); })); }
  // v28.95: compact, single-day date picker. Range aggregation remains an explicit admin action.
  const ddCanRange = () => !!(S.me && S.me.role === '관리자');
  function ddQuickDates(today, defaultDate) {
    const mon = C.addDays(today, -((new Date(today+'T00:00:00').getDay()+6)%7));
    const dates = [C.addDays(mon,-3), C.addDays(mon,-2), ...[0,1,2,3,4,5].map(i=>C.addDays(mon,i))].filter(d=>ddSatOk(d));   // v36.92 : 지난 날은 입력 있는 날만
    if (defaultDate && !dates.includes(defaultDate)) dates.push(defaultDate);
    return [...new Set(dates)].sort();
  }
  function ddQuickMount(bar, r) {
    if (!bar) return;
    const full = isMgrUser(), first = $('.czf-line',bar);
    const groups = $('.czf-groups',bar), groupLine = groups && groups.parentElement;
    // v28.96: retain existing event delegation while moving daily-only controls.
    const extra = first && $('.czf-extra',first);
    if (groupLine) {
      groupLine.classList.add('ddq-filters');
      if (extra) groupLine.appendChild(extra);
    }
    const todayButton = first && $('[data-czf-today]',first);
    if (todayButton) todayButton.remove(); // Today is already a date tile.
    if (!full && first) {
      first.remove();
      const pop=$('.czf-pop',bar); if(pop) pop.remove();
    }
    const anc=r.date&&r.date<=r.today?r.date:r.today;   // v34.11 : 날짜 카드는 보는 날짜 기준 주 · ‹ 하루 « 한 주
    const dates=ddQuickDates(anc,anc===r.today?r.prevWork:null), mon=C.addDays(anc,-((new Date(anc+'T00:00:00').getDay()+6)%7));
    const box=document.createElement('div'); box.className='ddq';
    const label=d=>`${+d.slice(5,7)}/${+d.slice(8)} (${C.WD[new Date(d+'T00:00:00').getDay()]})`;
    box.innerHTML=`<div class="ddq-head"><b>날짜 선택</b><span>${esc(label(r.date))} 업무현황</span>${!isMgrUser() ? `<label class="ddq-staff-pick">주간 날짜 <select id="ddStaffDate">${dates.filter(d=>d<=r.today).map(d=>`<option value="${d}" ${d===r.date?'selected':''}>${label(d)}</option>`).join('')}</select></label>` : ''}<small><i class="ddq-blue"></i>전 근무일 <i class="ddq-green"></i>오늘</small></div><div class="ddq-dates" role="group" aria-label="일일업무현황 날짜 선택">${dates.map(d=>{
      const def=d===r.prevWork, today=d===r.today, on=d===r.date, future=d>r.today;
      const status=def?'전 근무일'+(on?' ✓':''):today?'오늘'+(on?' ✓':''):on?'조회 중':future?'예정':new Date(d+'T00:00:00').getDay()===6?'토요근무':d<mon?'지난주':'';
      return `<button type="button" class="ddq-day${def?' ddq-default':''}${today?' ddq-today':''}${on?' ddq-selected':''}" data-ddq-date="${d}" aria-label="${d} ${esc(status)}" aria-pressed="${on}" ${future?'disabled':''}><strong>${label(d)}</strong><small>${esc(status)||'&nbsp;'}</small></button>`;
    }).join('')}</div>`;
    const layout=document.createElement('div'); layout.className='ddq-layout';
    const tiles=$('.ddq-dates',box);
    const sh=(d,n)=>{let x=C.addDays(d,n); if(!ddSatOk(x)||new Date(x+'T00:00:00').getDay()===0) x=ddStep(x,n<0?-1:1); return x;};   // v36.91
    const nb=(t,n,lab)=>{let x=sh(r.date,n); if(n>0&&x>r.today) x=n>1&&r.date<r.today?r.today:''; return `<button type="button" class="ddq-arr" ${x?`data-ddq-date="${x}"`:'disabled'} title="${lab}">${t}</button>`;};
    const nav=document.createElement('div'); nav.className='ddq-nav';
    nav.innerHTML=nb('«',-7,'이전 주')+nb('‹',-1,'이전 날')+'<span class="ddq-slot"></span>'+nb('›',1,'다음 날')+nb('»',7,'다음 주');
    if (full) { $('.ddq-slot',nav).replaceWith(tiles); layout.appendChild(nav); } else layout.appendChild(tiles);   // 사원은 기존처럼 이번 주 안에서만
    if (full && first) {
      first.classList.add('ddq-query');
      { const st=$('.czf-step',first), on=$('.czf-mode.on',first); if(st&&on&&/당일/.test(on.textContent)) st.style.display='none'; }   // v34.11 : 당일은 날짜 카드로 이동
      const spacer=$('.czf-spacer',first); if(spacer) spacer.remove();
      layout.appendChild(first);
    }
    box.appendChild(layout);
    bar.prepend(box);
    const staffPick = $('#ddStaffDate', box); if (staffPick) staffPick.onchange = e => { S.ddDate = e.target.value; renderDash(); };
    box.addEventListener('click',e=>{const b=e.target.closest('[data-ddq-date]'); if(!b || b.disabled || b.dataset.ddqDate===r.date) return; S.ddDate=b.dataset.ddqDate; renderDash();});
  }

  // v36.91 : 토요일은 입력이 있는 날만 멈춤 (서버 satDays · 목록을 아직 못 받았으면 예전처럼 건너뜀) · 일요일은 늘 건너뜀
  // v36.92 : 지난 날은 입력이 있는 날만 (평일 공휴일도 건너뜀) · 오늘부터는 평일만 · 일요일은 늘 건너뜀 · 목록(최근 400일)이 없거나 그 전 날짜면 예전 규칙
  const ddSatOk = d => { const w = new Date(d + 'T00:00:00').getDay(); if (w === 0) return false;
    const L = S.ddData, t = S.today || '';
    if (L && t && d >= C.addDays(t, -400)) return d >= t ? (w !== 6 || L.has(d)) : L.has(d);
    return w !== 6 || !!(S.ddSat && S.ddSat.has(d)); };
  const ddStep = (d, k) => { let x = C.addDays(d, k); for (let i = 0; i < 40; i++) { if (ddSatOk(x)) break; x = C.addDays(x, k); } return x; };   // v36.92 : 긴 연휴(최대 40일)도 건너뜀
  // 서버 자료 → 사람별 상태 · 환산
  // v28.89: read-only current production overlay. Never writes personal day records.
  function ddProdOverlay(P) {
    if (!P || !P.ver || !P.draft) return null;
    const R = prCalc(P);
    if (!R.items.length && !R.oth.length && !P.conf) return null;
    const status = P.status === 'confirmed' ? '확정' : P.status === 'changed' ? '재확정 필요' : '라인업무 진행중';
    const current = Object.fromEntries(R.ppl.filter(p => p.userId).map(p => [p.userId, p]));
    const old = Object.fromEntries((P.days || []).filter(d => d.prod).map(d => [d.userId, +d.prod.v || 0]));
    return { current, old, status, qty: R.qty, H: R.H, T: R.T, n: R.ppl.length, incomplete: R.iss.length > 0 };
  }
  // v29.30: display-only decomposition of the already corrected summary.
  // Average replacement is an evaluation component distinct from entered other time.
  const ddReplacement = a => a?.base != null && (a.kind === "support" || a.kind === "training") ? a.kind : null;
  const DD_CONVERSION_KEYS = ["asm", "ship", "mfg", "other", "support", "training"];
  function ddAdjustedConversion(raw, corrected, source, adjustment, mins){
    const original=source&&source.v===1?{...source}:null;
    if(!adjustment?.kind){
      if(!original||!raw||!corrected)return original;
      const before=(+raw.d||0)+(+raw.h7||0)/510,after=(+corrected.d||0)+(+corrected.h7||0)/510;
      if(!(before>0&&after>0)||before===after)return original;
      const scaled={...original};
      for(const k of ['asm','ship','mfg','other','production'])if(typeof scaled[k]==='number')scaled[k]*=before/after;
      return scaled;
    }
    if(!raw&&adjustment.virtual&&['support','training'].includes(adjustment.kind))raw={d:1,h7:0,t:{},o:{}};
    if(!['adjusted','support','training'].includes(adjustment.kind)||!raw||!corrected)return null;
    const replacement=ddReplacement(adjustment);
    if(replacement){
      const value=C.sumDay(corrected,mins).f7,cv={v:1,asm:0,ship:0,mfg:0,other:0,production:0,[replacement]:value};
      return ddConversionReady({v:value,cv})?cv:null;
    }
    if(!raw.t||!corrected.t)return null;
    const den=s=>(+s.d||0)+(+s.h7||0)/510,from=den(raw),to=den(corrected);
    if(!(to>0))return null;
    const other=C.otherMinOf(corrected)/30/to,rawValue=C.sumDay(raw,mins).f7,value=C.sumDay(corrected,mins).f7;
    const rawWork=C.sumDay({...raw,o:{}},mins).e2,work=C.sumDay({...corrected,o:{}},mins).e2;
    if(![other,rawValue,value,rawWork,work].every(Number.isFinite)||other<0)return null;
    if (Math.abs(rawWork) < 1e-8 && Math.abs(work) < 1e-8) {
      const cv={v:1,asm:0,ship:0,mfg:0,other:adjustment.kind==='adjusted'?0:other,support:adjustment.kind==='adjusted'?other:0,production:0};
      return ddConversionReady({v:value,cv})?cv:null;
    }
    // Average substitution may clear work counters; do not reuse old categories.
    if(adjustment.kind!=='adjusted'||!(from>0)||Math.abs(rawWork-work)>1e-6||!original)return null;
    const keys=['asm','ship','mfg','other'],values=keys.map(k=>original[k]);
    if(!values.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0)
      ||Math.abs(values.reduce((a,b)=>a+b,0)-rawValue)>1e-6)return null;
    const production=original.production==null?0:original.production;
    if(typeof production!=='number'||!Number.isFinite(production)||production<0)return null;
    const cv={...original,asm:original.asm*from/to,ship:original.ship*from/to,mfg:original.mfg*from/to,other:0,support:other,production:production*from/to};
    // Pending production is checked again after the existing live overlay.
    return ddConversionReady({v:value,cv:{...cv,production:0}})?cv:null;
  }
  // v29.35 : 확정된 라인 생산 환산(production)은 조립이 아니라 제조 구간으로 보여 줌 (합계는 그대로)
  function ddProdMfg(cv){
    if(!cv||!(cv.production>1e-8)||!(cv.asm>=cv.production-1e-9))return cv;
    return {...cv,asm:Math.max(0,cv.asm-cv.production),mfg:(cv.mfg||0)+cv.production};
  }
  // v29.69 : 안정화 파트 전용 · 표시 전용 — 출고 구간(출고 구분으로 입력한 줄의 환산)을 OS 설치 · 안정화 · 출고(검수) · 그 외 작업으로 나눔
  //   저장된 요약의 열별 개수(t)와 그 달 항목별 분으로 다시 계산하고, 합계가 기존 출고 환산과 정확히 같을 때만 나눔 (아니면 기존 표시 그대로)
  //   det = 그 외 작업의 항목별 [이름, 건수, 환산] (마우스를 올렸을 때 보여 줌)
  const DD_STAB_OTHER=[['재인증',['AC']],['바이오스',['AF']],['완충',['AH','AI']],['옵션 변경',['AJ','AK','AL','AM','AN']],['난이도 추가',['AO','AP','AQ','AR']],['반조 받음',['AS']],['개인포장',['AT']]];
  // v29.73 : '안정화(특수)' = 항목 설정에서 이름 붙인 추가 칸 → 안정화 건수 · 환산에 합침
  let DD_SPC=null;
  const ddSpecialCol=ym=>{const set=rateSet(ym)||(S.rates||[]).slice(-1)[0]||{},NM=set.names||{};return Object.keys(NM).find(c=>C.COL[c]&&C.COL[c].ext&&String(NM[c]).replace(/[\s\n]/g,'')==='안정화(특수)')||null;};
  function ddStabSplit(cv, s, M, f6){
    if(!cv||!s||!s.t||!(f6>0)||!(cv.ship>1e-8))return cv;
    const r10=s.r10||{};
    if(['C','D','D2','E','E2','G'].some(c=>(+r10[c]||0)>0))return cv;           // 출고(F) 이외 구분이 섞이면 나누지 않음
    if(cv.asm>1e-6||cv.mfg>1e-6)return cv;
    const MM=C.minsMap(M);                                                      // M = 그 달에 바꾼 항목만 있는 값 → 기본 분과 합쳐서 사용
    let all=(+s.gq||0)*0.1; for(const c in s.t)all+=(+s.t[c]||0)*(MM[c]||0)/30;
    if(Math.abs(all/f6-cv.ship)>1e-4)return cv;                                 // 열 단위 합계가 기존 출고 환산과 다르면 나누지 않음 (이중 계산 방지)
    const mm=c=>(+s.t[c]||0)*(MM[c]||0)/30/f6, os=mm('AA')+mm('AB'), st=mm('AD')+mm('AE')+(DD_SPC?mm(DD_SPC):0), ins=mm('AG');
    if(os<-1e-9||st<-1e-9||ins<-1e-9||os+st+ins>cv.ship+1e-6)return cv;
    const used=new Set(['AA','AB','AD','AE','AG']), det=[];
    if(DD_SPC)used.add(DD_SPC);
    DD_STAB_OTHER.forEach(([nm,cs0])=>{ const cs=cs0.filter(c=>c!==DD_SPC); let q=0,v=0; cs.forEach(c=>{used.add(c);q+=+s.t[c]||0;v+=mm(c);}); if(q>0||Math.abs(v)>1e-9)det.push([nm,q,v]); });
    let eq=0,ev=0; for(const c in s.t){ if(used.has(c))continue; eq+=+s.t[c]||0; ev+=mm(c); }                  // 위에 없는 나머지 항목 (추가 항목 등)
    if(eq>0||Math.abs(ev)>1e-9)det.push(['기타 항목',eq,ev]);
    return {...cv,os,st,ins,det};
  }
  function ddProdPerson(o, s, live, M) {
    const p = live.current[o.uid], old = live.old[o.uid] || 0;
    if (!p && !old) return;
    // Keep personal work, remove previous confirmed allocation, then add current allocation once.
    const base = s ? C.sumDay(s, M).e2 - old : 0;
    const f6 = s ? (+s.d || 0) + (+s.h7 || 0) / 60 / 8.5 : (o.half ? 0.5 : 1);
    o.v = f6 > 0 ? (base + (p ? p.p : 0)) / f6 : 0;
    o.oth = (o.oth || 0) + (f6 > 0 && p ? p.o / f6 : 0);
    o.q = o.q || 0;
    if(!s&&p&&f6>0)o.cv={asm:0,ship:0,mfg:0,other:0,production:0};
    if(o.cv&&f6>0){o.cv.mfg+=((p?p.p-p.o:0)-old)/f6;   /* v29.35 : 라인 생산 = 제조 */o.cv.other+=(p?p.o:0)/f6;o.cv.production=0;}
    o.lineState = p ? live.status : '재확정 필요';
    o.lineValue = p ? p.p : 0;
    if (!o.off && (!['매니저','팀장'].includes(o.title) || p)) o.kind = 'work';
  }
  function ddModel(r, liveView = false) {
    const N = s => normName(s || ''), off = {}, half = {}, why = {};
    const saturdayDuty = Array.isArray(r.satDuty) ? new Set(r.satDuty.map(N)) : null, saturdayPay = Array.isArray(r.satPay) ? new Set(r.satPay.map(N)) : new Set();   // v34.93 : 수당근무 명단
    (r.leaves || []).forEach(l => { const n = N(l.name); if (l.half) half[n] = l.half; else { off[n] = l.train ? '훈련' : lvKind(l.reason) || '연차'; why[n] = l.reason || ''; } });
    (r.alts || []).forEach(n => { if (!off[N(n)]) off[N(n)] = '대체'; });
    (r.offs || []).forEach(o => (off[N(o.name)] = o.kind));                                  // 병가 · 경조 (대시보드 입력)가 먼저
    const asg = {}; (r.asg || []).forEach(a => (asg[N(a.name)] = a.task));
    const notes = {}; (r.notes || []).forEach(n => (notes[N(n.name)] = n));
    const M = minsOf(r.date), num = v => +v || 0, GY = (periodOf(r.date) || curPeriod() || {}).ym; S._gym = GY; DD_SPC = ddSpecialCol(ymOfDate(r.date));
    const P = (r.people || []).map(p => {
      const o = Object.assign({}, p), st = p.status || '';
      o.ptarget = +p.target || 0; o.target = effT(o.ptarget, GY);                          // v28.51 : 목표 기준 [개인 | 팀]
      o.off = off[p.name] || (st === '육아' ? '육아' : st === '병가' ? '병가' : '');
      o.half = half[N(p.name)] || ''; o.task = asg[p.name] || ''; o.note = notes[p.name] || null;
      let s = p.sum && Object.keys(p.sum).length ? p.sum : null;
      const rawSum = s;
      if (o.half) s = halfDaySummary(s);
      { const A = !r.staff && S._adj && S._adj[GY], n = nmKey(p.name), x = A && A.by[n], y = x && x.items.find(z => z.date === r.date);
        o.supportWithoutAverage = !usesSupportAverage(p.grp) && (!!o.task || A?.A?.conf?.[n]?.[r.date] === 'support');   // v28.52 : 지원 보정 (매니저 이상 화면)
        if (y && y._adj) { s = y.sum; o.adj = y._adj; } }
      if (s) {
        const sd = C.sumDay(s, M), f6 = num(s.d) + num(s.h7) / 60 / 8.5, r10 = s.r10 || {};
        o.cv = ddProdMfg(ddAdjustedConversion(rawSum,s,p.conversion,o.adj,M));   // v29.35 : 라인 생산분 = 제조
        if(o.grp==='안정화'&&o.cv&&!o.adj)o.cv=ddStabSplit(o.cv,s,M,f6);            // v29.68 : 안정화 파트만 OS 설치 · 안정화 구분
        o.v = sd.f7; o.oth = f6 && !ddReplacement(o.adj) && o.adj?.kind !== 'adjusted' ? C.OTHER.reduce((a, [k]) => a + num((s.o || {})[k]), 0) / 30 / f6 : 0;
        { const P = C.qtyParts(s); o.q = P.asm; o.ban = P.ban; o.ship = P.ship; o.mq = P.mfg; o.qp = P; o.os = P.os; o.st = P.st;
          if(DD_SPC&&s.t)o.st+=+s.t[DD_SPC]||0;                                          // v29.73 : 안정화(특수) = 안정화 건수에 합침
          if(s.t&&f6>0){const MM=C.minsMap(M),mm=c=>(+s.t[c]||0)*(MM[c]||0)/30/f6; o.osC=mm('AA')+mm('AB'); o.stC=mm('AD')+mm('AE')+(DD_SPC?mm(DD_SPC):0);} }   // v29.73 : OS · 안정화 환산 (열 기준) / v29.51 os · st / v28.24 : 조립 / 반조 / 출고 / 제조 따로
      }
      o.kind = o.off ? 'off' : o.task && !o.supportWithoutAverage && o.adj?.kind !== 'support' ? 'sup' : s && o.v > 0 ? 'work' : o.supportWithoutAverage ? 'sup' : ['매니저', '팀장'].includes(p.title) ? 'mgr' : s ? 'zero' : 'none';
      if (liveView && r._prod && !(o.adj?.kind === 'support' && o.adj.base != null)) ddProdPerson(o, s, r._prod, M);
      if (saturdayDuty && !saturdayDuty.has(N(p.name)) && !o.off && saturdayPay.has(N(p.name))) {   // v34.93 : 수당근무 등록 · 입력 없음 → 휴무 아님, 따로 표시
        if (o.kind !== 'work' || !(o.v > 0)) { o.kind = 'pay'; o.pay = 1; }
      } else if (saturdayDuty && !saturdayDuty.has(N(p.name)) && !o.off) {
        o.off = '토요 미배정';
        // Keep actual production visible even when the employee is outside the duty roster.
        if (o.kind !== 'work' || !(o.v > 0)) o.kind = 'off';
      }
      return o;
    });
    // 라인 총량 : 출근한 라인 인원(휴무 · 업무지원 · 매니저 제외)에게 똑같이 나눔
    if (!(liveView && r._prod) && r.line && (r.line.conv != null || r.line.qty != null)) {
      const L = P.filter(p => p.grp === '라인' && !p.off && !p.task && !['매니저', '팀장'].includes(p.title));
      L.forEach(p => { if (p.adj?.kind === 'support' && p.adj.base != null) return; p.kind = 'work'; p.v = L.length ? num(r.line.conv) / L.length : 0; p.oth = 0; p.q = 0; p.mq = L.length ? Math.round(num(r.line.qty) / L.length * 10) / 10 : 0; p.lineSplit = true;   /* v29.35 : 라인 총량 = 제조 */p.cv=null; });
    }
    const body = P.filter(p => p.grp !== '팀장');
    const work = body.filter(p => p.kind === 'work'), tw = work.filter(p => p.target);
    const G = C.GROUP_LIST.filter(g => body.some(p => p.grp === g)).map(g => {
      const ek = p => p.empno ? String(p.empno).padStart(12, '0') : '999999999999';
      const L = body.filter(p => p.grp === g).sort((a, b) => listRank(a) - listRank(b) || ek(a).localeCompare(ek(b)) || a.name.localeCompare(b.name, 'ko')), w = L.filter(p => p.kind === 'work'), t = w.filter(p => p.target), th = t.filter(p => pctR(p.v, p.target) >= 100).length;   // v34.15 : 목표 달성 = 100% 이상
      const mg = (r.mgrs || {})[g] || L.filter(p => p.title === '매니저').map(p => p.disp).join('/');
      return { g, L, n: L.length, th, tn: t.length, att: L.filter(p => !p.off).length, w: w.length, sup: L.filter(p => p.kind === 'sup').length, mg,
        avg: w.length ? w.reduce((a, p) => a + p.v, 0) / w.length : null, tg: t.length ? t.reduce((a, p) => a + p.target, 0) / t.length : null,
        q: Math.round(w.reduce((a, p) => a + p.q, 0) * 10) / 10, mq: w.reduce((a, p) => a + (p.mq || 0), 0), ship: w.reduce((a, p) => a + (p.ship || 0), 0), ban: w.reduce((a, p) => a + (p.ban || 0), 0), os: w.reduce((a, p) => a + (p.os || 0), 0), st: w.reduce((a, p) => a + (p.st || 0), 0),
        osc: w.length && w.every(p => typeof p.osC === 'number') ? w.reduce((a, p) => a + p.osC, 0) / w.length : null, stc: w.length && w.every(p => typeof p.stC === 'number') ? w.reduce((a, p) => a + p.stC, 0) / w.length : null };
    });
    return { r, P, body, work, tw, G, total: P.length, off: P.filter(p => p.off), payN: P.filter(p => p.kind === 'pay').length, sup: P.filter(p => p.kind === 'sup'), none: body.filter(p => p.kind === 'none'),
      mgr: P.filter(p => p.kind === 'mgr'), zero: body.filter(p => p.kind === 'zero'),
      sumV: work.reduce((a, p) => a + p.v, 0), sumO: work.reduce((a, p) => a + p.oth, 0), sumQ: Math.round(work.reduce((a, p) => a + p.q, 0)), sumMQ: work.reduce((a, p) => a + (p.mq || 0), 0), sumShip: work.reduce((a, p) => a + (p.ship || 0), 0), sumBan: work.reduce((a, p) => a + (p.ban || 0), 0), sumOS: work.reduce((a, p) => a + (p.os || 0), 0), sumST: work.reduce((a, p) => a + (p.st || 0), 0),
      sumBy: C.ASM.map(c => [c, work.reduce((a, p) => a + (p.qp ? (p.qp.by.find(x => x[0] === c) || [0, 0])[1] : 0), 0)]),
      hit: tw.filter(p => pctR(p.v, p.target) >= 100).length, GY, tgAvg: tw.length ? tw.reduce((a, p) => a + p.target, 0) / tw.length : null,
      asgOff: P.filter(p => p.off && p.task), cvt: ddSummaryConv(work), sumOSC: work.reduce((a, p) => a + (p.osC || 0), 0), sumSTC: work.reduce((a, p) => a + (p.stC || 0), 0) };
  }
  // v29.73 : 오늘 전체 작업 구성 (환산 합계) — 조립 · 출고 · 제조 · OS · 안정화 · 기타시간. 구성 자료가 한 명이라도 없으면 null (기존 표시)
  //   OS · 안정화 환산은 해당 칸 기준으로 계산해 사람별로 조립/출고 환산에서 빼서 합계는 그대로 둠 (뺄 수 없으면 그대로 두고 별도 표시)
  function ddSummaryConv(work){
    if(!work.length||!work.every(ddConversionReady))return null;
    const t={asm:0,ship:0,mfg:0,other:0,support:0,training:0,os:0,st:0,osRaw:0,stRaw:0,carved:true};
    work.forEach(p=>{
      const cv=p.cv; t.mfg+=cv.mfg; t.other+=cv.other; t.support+=cv.support??0; t.training+=cv.training??0;
      let a=cv.asm, sh=cv.ship, os=0, st=0;
      if(typeof cv.os==='number'&&typeof cv.st==='number'){ os=cv.os; st=cv.st; sh-=os+st; }       // 안정화 파트 : 출고 구간에서 이미 나눔
      else if(typeof p.osC==='number'){ os=p.osC; st=p.stC||0; const x=os+st;
        if(x>1e-9){ if(a>=x-1e-9)a-=x; else if(sh>=x-1e-9)sh-=x; else { t.carved=false; os=0; st=0; } } }
      t.asm+=Math.max(0,a); t.ship+=Math.max(0,sh); t.os+=os; t.st+=st;
      t.osRaw+=p.osC||0; t.stRaw+=p.stC||0;
    });
    return t;
  }
  const f1d = v => v == null || !isFinite(v) ? '-' : (Math.round(v * 10) / 10).toFixed(1);
  const ddBar = (v, t, oth, col, sharedScale=0) => {
    const mx = Math.max(20,sharedScale), w = Math.min(100, v / mx * 100), wo = Math.min(w, oth / mx * 100), c = col || (t && lvOf(v, t, S._gym) === 'ok' ? '#1f5fbf' : '#e39a3b');   // v28.51 : 달성 기준
    return `<div class="ddtr"><i style="width:${Math.max(0,w-wo)}%;background:color-mix(in srgb,${c} 70%,var(--panel))"></i>${oth > 0.05 ? `<i class="o" style="left:${w - wo}%;width:${wo}%;background:color-mix(in srgb,${c} 20%,var(--panel))"></i>` : ''}${t ? `<b style="left:calc(${Math.min(100, t / mx * 100)}% - 1px)"></b>` : ''}</div>`;
  };

  // Display-only validation. Never infer missing categories from quantity ratios.
  function ddConversionReady(p){
    const cv=p.cv,vals=DD_CONVERSION_KEYS.map((k,i)=>i<4?cv?.[k]:cv?.[k]??0);
    return !!cv && vals.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0)
      && Number.isFinite(p.v) && Math.abs(vals.reduce((a,b)=>a+b,0)-p.v)<1e-6 && !(cv.production>1e-8);
  }
  function ddGroupForRole(group, role) {
    if (role === 'all') return group;
    const L = group.L.filter(TBF[role]);
    const workers = L.filter(p => p.kind === 'work');
    const targeted = workers.filter(p => p.target > 0);
    const avg = (people, value) => people.length ? people.reduce((sum, p) => sum + value(p), 0) / people.length : null;
    const total = key => workers.reduce((sum, p) => sum + (p[key] || 0), 0);
    const conversionAvg = key => workers.every(p => typeof p[key] === 'number') ? avg(workers, p => p[key]) : null;
    return { ...group, L, w: workers.length, tn: targeted.length,
      avg: avg(workers, p => p.v), tg: avg(targeted, p => p.target),
      q: Math.round(total('q') * 10) / 10, mq: total('mq'), ship: total('ship'),
      os: total('os'), st: total('st'), osc: conversionAvg('osC'), stc: conversionAvg('stC'),
      sup: L.filter(p => p.kind === 'sup').length };
  }

  // v30.64: Only the "group average conversion" display uses the support-excluded view.
  // Never mutate daily users, production quantities, the source group model, or stored values.
  function ddGroupWithoutSupport(group) {
    const L = [];
    let excludedCount = 0, removedSupport = 0, uncertain = false;
    const originalWorkers = group.L.filter(p => p.kind === 'work').length;
    for (const p of group.L) {
      if (p.kind !== 'work') { L.push(p); continue; }
      const ready = ddConversionReady(p);
      const supportDay = p.adj?.kind === 'support';
      const supportConfirmed = supportDay && p.adj.base != null;
      const adjustedSupport = p.adj?.kind === 'adjusted';
      const unadjustedAssignment = !!p.supportWithoutAverage && !!p.task;
      // Unknown support values must not silently be reported as production.
      if ((supportDay && !supportConfirmed) || (adjustedSupport && !ready) || (unadjustedAssignment && !ready)) {
        uncertain = true;
        L.push(p);
        continue;
      }
      const support = ready ? Math.min(Math.max(0, Number(p.cv.support) || 0), Math.max(0, p.v)) : 0;
      const production = ready ? (p.cv.asm + p.cv.ship + p.cv.mfg + p.cv.other + (p.cv.training || 0)) : null;
      const supportOnly = supportConfirmed || (ready && support > 0 && p.v - support < 1e-6)
        || (unadjustedAssignment && ready && production < 1e-6);
      if (supportOnly) {
        excludedCount++;
        removedSupport += Math.max(0, p.v);
        L.push({ ...p, kind: 'support-excluded' });
      } else {
        removedSupport += support;
        L.push({ ...p, v: Math.max(0, p.v - support), cv: ready ? { ...p.cv, support: 0 } : p.cv });
      }
    }
    // If a mixed-work support score cannot be separated, suppress the derived values.
    if (uncertain) return { ...group, pure: true, pureUnknown: true, avg: null, tg: null,
      originalWorkers, excludedCount, removedSupport };
    const workers = L.filter(p => p.kind === 'work');
    const targeted = workers.filter(p => p.target > 0);
    const average = (people, get) => people.length ? people.reduce((a, p) => a + get(p), 0) / people.length : null;
    const detailAvg = key => workers.every(p => typeof p[key] === 'number') ? average(workers, p => p[key]) : null;
    return { ...group, L, pure: true, originalWorkers, excludedCount, removedSupport,
      w: workers.length, tn: targeted.length,
      avg: average(workers, p => p.v), tg: average(targeted, p => p.target),
      osc: detailAvg('osC'), stc: detailAvg('stC') };
  }
  function ddGroupConversion(x){
    const workers=x.L.filter(p=>p.kind==='work');
    if(!workers.length||!workers.every(ddConversionReady))return null;
    const cv={production:0};
    for(const k of DD_CONVERSION_KEYS)cv[k]=workers.reduce((n,p)=>n+(p.cv[k]??0),0)/workers.length;
    if(workers.every(p=>typeof p.cv.os==='number'&&typeof p.cv.st==='number'&&typeof p.cv.ins==='number'&&Array.isArray(p.cv.det))){   // v29.69
      cv.os=workers.reduce((n,p)=>n+p.cv.os,0)/workers.length;cv.st=workers.reduce((n,p)=>n+p.cv.st,0)/workers.length;cv.ins=workers.reduce((n,p)=>n+p.cv.ins,0)/workers.length;
      const m={};workers.forEach(p=>p.cv.det.forEach(([nm,q,v])=>{const a=m[nm]||(m[nm]=[0,0]);a[0]+=q;a[1]+=v/workers.length;}));   // 건수 = 그룹 합계 · 환산 = 그룹 평균
      cv.det=Object.keys(m).map(nm=>[nm,m[nm][0],m[nm][1]]);
    }
    return ddConversionReady({v:x.avg,cv})?cv:null;
  }
  function ddGroupDisplay(x,scale){
    const cv=ddGroupConversion(x),hasAvg=Number.isFinite(x.avg),hasTarget=x.tg>0;
    const rate=hasAvg&&hasTarget?pctR(x.avg,x.tg):null;
    const fmt=n=>Number.isFinite(n)?n.toFixed(2):'—';
    const averages=[['support','지원'],['training','교육']].filter(([k])=>cv?.[k]>0).map(([k,label])=>'<span title="'+label+'일 평균 대체 환산"><i class="'+k+'-avg"></i>'+label+' <b>'+fmt(cv[k])+'</b></span>').join('');
    const context=`근무 실적 ${x.w}명 · 목표 설정 ${x.tn}명${x.sup?' · 지원 '+x.sup+'명':''}`;
    // v30.66: concise support-exclusion label; the per-person figure uses the ORIGINAL workforce denominator.
    const pureNote = x.pure && !x.pureUnknown
      ? (x.excludedCount === 0 && x.removedSupport < 1e-6
        ? '<div class="ddcombo-pure-note">지원 제외 없음 · 생산 평가 '+x.w+'명</div>'
        : '<div class="ddcombo-pure-note" title="지원 환산/인 = 제외된 지원 환산 합계 ÷ 제외 전 평가 인원. 목표·환산·달성률은 제외 후 평가 인원 기준으로 다시 계산합니다.">전담지원 '+x.excludedCount+'명 제외 · 지원환산 '+fmt(x.removedSupport/(x.originalWorkers||1))+'/인 제외 · 생산 평가 '+x.w+'명</div>') : '';
    const graphBody = x.pureUnknown
      ? '<div class="ddcombo-pure-warning">지원 구분 자료 부족 · 미포함 수치 산정 보류</div>'
      : !hasAvg && x.pure ? '<div class="ddcombo-pure-warning">지원 제외 후 생산 평가 인원 없음</div>'
      : hasAvg ? ddConversionBar({v:x.avg,target:x.tg,oth:0,cv,split:x.g==='안정화'},scale) : '<div class="ddconv"></div>';
    return `<div class="ddcombo-graph" title="${esc(context)}">${graphBody}${hasAvg&&cv&&x.g==='안정화'&&typeof cv.os==='number'?`<div class="ddsplit-lg" title="막대는 환산 비중 · 건수는 체크된 수량의 그룹 합계입니다 (한 대가 OS 설치·안정화에 함께 셈될 수 있어 서로 합치지 않습니다)"><span><i class="os"></i>OS 설치 <b>${x.os||0}</b>건${Number.isFinite(x.osc)?` <em>(환산 ${x.osc.toFixed(2)})</em>`:''}</span><span><i class="st"></i>안정화 <b>${x.st||0}</b>건${Number.isFinite(x.stc)?` <em>(환산 ${x.stc.toFixed(2)})</em>`:''}</span><span><i class="sh"></i>출고(검수)</span><span><i class="rest"></i>그 외 작업</span><span><i class="ot"></i>기타시간</span></div>`:''}${hasAvg&&!(cv&&x.g==='안정화'&&typeof cv.os==='number')&&(x.os||x.st)?`<div class="ddsplit-lg ddenv" title="건수는 그룹 합계 · 환산은 그룹 평균 (OS = O/S · D+M, 안정화 = 안정화 · 안+삭제 · 안정화(특수))">${x.os?`<span><i class="os"></i>OS 설치 <b>${x.os}</b>건${Number.isFinite(x.osc)?` <em>(환산 ${x.osc.toFixed(2)})</em>`:''}</span>`:''}${x.st?`<span><i class="st"></i>안정화 <b>${x.st}</b>건${Number.isFinite(x.stc)?` <em>(환산 ${x.stc.toFixed(2)})</em>`:''}</span>`:''}</div>`:''}${hasAvg&&!cv?'<small class="ddcombo-missing" title="항목별 환산 구성을 확인할 수 없어 기존 평균 합계를 표시합니다">구성 미확인 · 합계 표시</small>':''}${averages?'<div class="ddsplit-lg ddenv">'+averages+'</div>':''}${pureNote}</div>
      <div class="ddcombo-value" title="${esc(context)}"><span class="ddcombo-target" title="기존 목표 설정 인원의 평균 목표">목표 <b>${hasTarget?fmt(x.tg):'—'}</b></span><span class="ddcombo-current" title="기존 근무 실적 인원의 평균 환산">환산 <b>${fmt(x.avg)}</b></span><span class="ddcombo-rate ddr-${ddBand(rate)}" title="평균 환산 ÷ 평균 목표 × 100">${rate==null?'—':rate+'%'}</span></div>
      ${`<div class="ddcombo-qty" aria-label="그룹 수량"><span><b>${x.q??0}</b><small>조립</small></span><span class="s"><b>${x.ship||0}</b><small>출고</small></span><span class="m"><b>${x.mq||0}</b><small>제조</small></span></div>`}`;
  }
  function ddConversionBar(p, sharedScale=0){
    const cv=p.cv,keys=DD_CONVERSION_KEYS,names=['조립환산','출고환산','제조환산','기타시간 환산','지원 평균 대체','교육 평균 대체'];
    const vals=keys.map(k=>cv?.[k]??0);
    const ready=ddConversionReady(p);
    if(!ready)return ddBar(p.v,p.target,p.oth,'#8daed5',sharedScale).replace('<div class="ddtr">','<div class="ddtr ddconv-unavailable" title="항목별 구성 자료 없음 · 기존 합계 표시">');
    // v29.69 : 안정화 그룹은 출고 구간을 OS 설치 · 안정화 · 출고(검수) · 그 외 작업으로 나눠 그림 (합계는 그대로)
    const sp=!!p.split&&['os','st','ins'].every(k=>typeof cv[k]==='number')&&Array.isArray(cv.det)&&cv.os+cv.st+cv.ins<=cv.ship+1e-6;
    const rest=sp?Math.max(0,cv.ship-cv.os-cv.st-cv.ins):0;
    const restTip=sp?'그 외 작업 환산 '+rest.toFixed(2)+(cv.det.length?'\n'+cv.det.map(d=>d[0]+' '+d[1]+'건 · 환산 '+d[2].toFixed(2)).join('\n')+'\n(건수는 그룹 합계 · 환산은 그룹 평균)':''):'';
    const segs=sp?[['asm',vals[0],names[0]],['os',cv.os,'OS 설치 환산'],['st',cv.st,'안정화 환산'],['ship',cv.ins,'출고(검수) 환산'],['rest',rest,'그 외 작업 환산',restTip],['mfg',vals[2],names[2]],['other',vals[3],names[3]],['support',vals[4],names[4]],['training',vals[5],names[5]]]:keys.map((k,i)=>[k,vals[i],names[i]]);
    const scale=Math.max(20,sharedScale,p.v,p.target||0),filled=Math.max(0,Math.min(100,p.v/scale*100));
    const detail=segs.filter(g=>g[1]>0).map(g=>g[2]+' '+g[1].toFixed(2)).join(' · ');
    return `<div class="ddconv" role="img" tabindex="0" aria-label="${esc(detail)} · 합계 ${Number(p.v).toFixed(2)}" title="${esc(detail)}"><div class="ddconv-fill" style="width:${filled}%">${segs.map(g=>g[1]>0?`<span class="ddconv-seg ddconv-${g[0]}" style="flex:${g[1]}" title="${esc(g[3]||(g[2]+' '+g[1].toFixed(2)))}"><small>${g[1].toFixed(2)}</small></span>`:'').join('')}</div>${p.target>0?`<i class="ddconv-goal" style="left:${Math.min(100,p.target/scale*100)}%" aria-hidden="true"></i>`:''}</div>`;
  }

  function ddFeedbackSection(r, D) {
    const row=(n,legacy=false)=>{
      const p=D.P.find(p=>p.uid===n.userId||normName(p.name)===normName(n.name));
      const grp=n.group||(p&&p.grp)||'', name=(p&&p.disp)||n.name;
      return `<div class="nt"><div class="ddfeedback-person"><span class="ddfeedback-group">${gdot(grp)}</span><b class="ddfeedback-name">${esc(name)}</b></div><div><div class="r">${esc(n.na?'해당 없음':(n.note||n.reason||''))}</div><div class="f">${esc(n.fb||n.feedback||'')}</div><div class="by">${esc(n.by||'')} · ${esc(n.at||'')}${legacy?' · 이전 일일 특이사항':' · 작성완료'}</div></div></div>`;
    };
    return `<div class="card ddnotes ddfeedback"><h3 class="ddh">특이사항 · 업무 피드백<small>${esc(dLabel(r.date))} 기준 · 그룹업무관리 작성 내용 · 읽기 전용</small></h3>${r.feedbackVersion===1?((r.feedbacks||[]).map(n=>row(n)).join('')||'<div class="muted">해당 업무일에 작성된 피드백이 없습니다.</div>'):'<div class="warn">피드백 연동용 v28.97 SQL을 먼저 적용해 주세요.</div>'}${(r.notes||[]).length?`<details class="ddlegacy"><summary>이전 일일 특이사항 ${(r.notes||[]).length}건 · 보존 기록</summary>${r.notes.map(n=>row(n,true)).join('')}</details>`:''}</div>`;
  }
  const ddHead = h => $('.czn') && window.innerWidth > 700 ? h.replace('class="ph"', 'class="ph ph-0"') : h;   // v37.90 : PC 는 위 메뉴에 이름이 있어 큰 제목 줄을 뺌 (팀장 보기 · 휴대폰은 그대로)
  async function renderDash(requestedDate) {
    const main = $('#main'), staff = !isMgrUser();
    if (S._ddDateToday !== S.today) { S.ddDate = null; S._ddDateToday = S.today; }
    if (requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) S.ddDate = requestedDate > S.today ? S.today : requestedDate;
    if (!isMgrUser() && S.ddDate && !ddQuickDates(S.today).includes(S.ddDate)) S.ddDate = null;
    main.innerHTML = ddHead(pageHead('일일 업무현황', dailyTabs('dash'), '')) + '<div class="pgb" id="ddb"><div class="muted" style="padding:30px">불러오는 중…</div></div>';
    bindDailyTabs();
    const seq = S.ddSeq = (S.ddSeq || 0) + 1, tk = S.token;
    let r, lv = null;
    try { [r, lv] = await Promise.all([api('daily', { date: S.ddDate || '', satPrev: 1, def: 'today' }), !staff && window.Leave ? window.Leave.prefetch().catch(() => null) : null]); }
    catch (e) { const b = $('#ddb'); if (b && seq === S.ddSeq) b.innerHTML = '<div class="warn">' + esc(e.message) + '</div>'; return; }
    if (seq !== S.ddSeq || tk !== S.token || S.view !== 'dash') return;
    if (staff && r.dailyVersion !== 2) { $('#ddb').innerHTML = '<div class="warn">사원 날짜 선택용 v28.95 SQL을 먼저 적용해 주세요.</div>'; return; }
    if (S.ddDate && r.date !== S.ddDate) { $('#ddb').innerHTML = '<div class="warn">선택한 날짜와 서버 응답이 다릅니다. 새로고침 후 다시 확인해 주세요.</div>'; return; }
    S.ddDate = r.date; S._dd = r; if (Array.isArray(r.satDays)) S.ddSat = new Set(r.satDays); if (Array.isArray(r.dataDays)) S.ddData = new Set(r.dataDays); updateBadge();   // v36.91 · v36.92 : 입력 있는 날
    { const gy = (periodOf(r.date) || {}).ym, rg = gy && periodRange(gy);                         // v28.52 : 지원 보정 · 출근 확인 준비
      if (!staff && rg && adjOn(gy)) { await adjPrep(rg.from, rg.to); if (seq !== S.ddSeq || tk !== S.token || S.view !== 'dash') return; } }
    if (!staff) {
      try { r._prod = ddProdOverlay(await api('prGet', { date: r.date })); }
      catch (e) { r._prodError = true; }
      if (seq !== S.ddSeq || tk !== S.token || S.view !== 'dash') return;
    }
    drawDaily(r, lv);
  }
  // v28.2 : 체크사항 (매니저 = 담당 그룹 · 관리자 = 전체) — 기존 서버 자료만 사용
  async function ddChecks(r, D, lv) {
    const box = $('#ddchk'); if (!box) return;
    const adm = isAdm(), mine = r.myGroups || [], inS = p => adm || mine.includes(p.grp);
    const tk = S.token, seq = S.ddSeq, alive = () => tk === S.token && seq === S.ddSeq && document.body.contains(box);
    const md = d => +d.slice(5, 7) + '/' + +d.slice(8) + '(' + C.WD[new Date(d + 'T00:00:00').getDay()] + ')';
    const names = (L, n) => L.slice(0, n).map(p => esc(p.disp || p.name)).join(' · ') + (L.length > n ? ` 외 ${L.length - n}명` : '');
    const byG = L => { const o = {}; L.forEach(p => (o[p.grp] = (o[p.grp] || 0) + 1)); return Object.entries(o).map(([g, n]) => g + ' ' + n).join(' · '); };
    const C0 = S._chkC = S._chkC && S._chkC.tk === tk && Date.now() - S._chkC.at < 60000 ? S._chkC : { tk, at: Date.now() };
    const day = async d => d === r.date ? r : (C0['d' + d] = C0['d' + d] || api('daily', { date: d }));
    const it = [], ok = [];
    const groupCk = Object.create(null);
    let groupChecked = false;
    const grpStat = (g) => groupCk[g] || { none: 0, nt: 0, off: 0, sample: [] };
    const draw = () => {
      if (!alive()) return;
      const fold = (() => { try { return localStorage.getItem('chkFold') === '1'; } catch (e) { return false; } })();
      const act = it.filter(x => x.lv !== 'b' && !x.groupOnly);
      const common = it.filter(x => !x.groupOnly);
      // 그룹별 경고 수는 기존 '전 근무일 미입력/목표 미설정' 조회값을 재사용한다.
      $$('[data-ddgrp]', $('#main')).forEach(el => {
        const g = el.dataset.ddgrp, permitted = adm || mine.includes(g);
        if (!permitted) { el.innerHTML = '<span class="muted">담당 그룹 외</span>'; return; }
        if (!groupChecked) { el.innerHTML = '<span class="muted">확인 중…</span>'; return; }
        const v = grpStat(g);
        el.innerHTML = (v.none ? `<span class="dd-cstat warn">미입력 <b>${v.none}명</b></span>` : '') + (v.nt ? `<span class="dd-cstat warn">목표 미설정 <b>${v.nt}명</b></span>` : '') + '';   // v35.20 : 휴무는 그룹 이름 아래 (그날 기준 · 명단 툴팁) · v35.04 : 0 인 항목은 숨김
      });
      // 실적 없는 그룹도 경고가 있다면 공통 하단에 요약한다. 누락 방지.
      const active = new Set($$('[data-ddgrp]', $('#main')).map(el => el.dataset.ddgrp));
      const inactive = Object.entries(groupCk).filter(([g,v]) => !active.has(g) && (v.none || v.nt || v.off));
      const other = inactive.length && groupChecked ? `<div class="dd-other-checks"><b>그 외 그룹 (전 근무일)</b>${inactive.map(([g,v]) => `<span>${gdot(g)}${v.none ? ` 미입력 ${v.none}` : ''}${v.nt ? ` · 목표 미설정 ${v.nt}` : ''}${v.off ? ` · 휴무 ${v.off}` : ''}</span>`).join('')}</div>` : '';
      const row = (x, i) => `<button type="button" class="dd-common-ck ${x.lv}" data-ck="${i}" title="${esc(x.m || x.t)}"><span>${esc(x.t)}</span><b>${esc(x.n)}</b></button>`;
      box.className = 'ddcombo-shared-v7' + (fold ? ' fold' : '');
      box.innerHTML = other + `<div class="ddshared-line"><strong>공통 알림</strong>${act.length ? `<span class="ddshared-count">${act.length}</span>` : '<span class="ddshared-ok">✓ 이상 없음</span>'}<div class="ddshared-items">${fold ? '' : common.map(row).join('')}${!fold && ok.length ? `<span class="ddshared-ok">✓ ${ok.join(' · ')}</span>` : ''}${box._wait ? '<span class="muted">확인 중…</span>' : ''}</div><button type="button" class="ddshared-fold" id="ckf">${fold ? '펼치기 ▾' : '접기 ▴'}</button></div>`;
      { const bd = $('#bf-alert'); if (bd) { bd.textContent = act.length ? '🔔 ' + act.length : '🔔 ✓'; bd.classList.toggle('on', !!act.length); } }
      $('#ckf', box).onclick = () => { try { localStorage.setItem('chkFold', fold ? '0' : '1'); } catch (e) { } draw(); };
      $$('[data-ck]', box).forEach(el => (el.onclick = () => common[+el.dataset.ck]?.go()));
    };
    const ord = { r: 0, o: 1, b: 2 }, add = x => { it.push(x); it.sort((a, b) => ord[a.lv] - ord[b.lv]); };
    // 1) 연차
    if (lv) {
      if (lv.canEdit && (lv.confirmWait || lv.swaps)) add({ lv: 'r', t: lv.confirmWait ? '연차 신청' : '토요 바꾸기 요청', n: (lv.confirmWait || lv.swaps) + '건', m: lv.confirmWait && lv.swaps ? '토요근무 바꾸기 요청 ' + lv.swaps + '건' : '', go: () => go('leave', { tab: 'cal' }) });
      if (lv.partWait) add({ lv: 'r', t: '연차 파트 신청 확인', n: lv.partWait + '건', m: '확인하면 관리자 확정 대기로', go: () => go('leave', { tab: 'cal' }) });
      if (lv.canEdit && (lv.emptySats || []).length) add({ lv: 'o', t: '토요근무 빈 주', n: lv.emptySats.length + '주', m: lv.emptySats.map(md).join(' · ') + ' 배정 0명', go: () => go('leave', { tab: 'sat' }) });
    }
    // 2) 귀속월 진행 (관리자 · 기간 권한)
    const cp = (S.periods || []).find(p => p.status === '진행');
    if (cp && (isAdm0() || S.me.period)) { const n = Math.round((new Date(r.today + 'T00:00:00') - new Date(cp.start + 'T00:00:00')) / 864e5) + 1;
      add({ lv: 'b', t: ymLabel(cp.ym) + ' 귀속월', n: n + '일째', m: '진행 중 · ' + md(cp.start) + ' 시작', go: () => go('setperiod') }); }
      { const cy = (curPeriod() || {}).ym, rg = cy && periodRange(cy);                    // v28.52 : 출근 확인 필요 (담당 그룹 · 어제까지)
        if (adjOn(cy) && S._adj && S._adj[cy] && rg) { const T = teamDays(cy, rg.from, rg.to) || [], Pn = T.filter(x => x.pend && (adm || mine.includes(x.grp)));
          if (Pn.length) add({ lv: 'o', t: '출근 확인 필요', n: Pn.length + '건', m: Array.from(new Set(Pn.map(x => x.name))).slice(0, 6).map(esc).join(' · ') + ' <small>· 미입력 · 실적 0</small>', go: () => confirmModal(T, cy, () => renderDash()) }); } }
    if (isAdm0() && cp && cp.ym >= '2026-12') { api('satPay', { op: 'list', from: cp.start < '2026-12-01' ? '2026-12-01' : cp.start, to: r.today }).then(x => { const n = (x.cand || []).filter(c => !(x.pay || []).some(q => q[0] === c.name && q[1] === c.date)); if (n.length && alive()) { add({ lv: 'o', t: '토요 수당근무 확인', n: n.length + '명', m: Array.from(new Set(n.map(c => c.name))).slice(0, 6).map(esc).join(' · '), go: () => satPayModal(() => renderDash()) }); draw(); } }).catch(() => { }); }
    box._wait = true; draw();
    const jobs = [];
    // 3) 전 근무일 입력 안 한 사람 · 목표 없이 입력한 사람
    jobs.push(day(r.prevWork).then(rp => { const Dp = rp === r ? D : ddModel(rp);
      const none = Dp.none.filter(inS), offN = Dp.off.filter(p => inS(p) && p.grp !== '팀장').length, supN = Dp.sup.filter(inS).length;
      if (none.length) add({ lv: 'r', groupOnly: true, t: '입력 안 한 사람 (' + md(rp.date) + ')', n: none.length + '명', m: (adm ? byG(none) : names(none, 5)) + ` <small>· 휴무 ${offN} · 지원 ${supN} 빼고</small>`,
        go: () => { if (r.date !== rp.date) { S.ddDate = rp.date; renderDash(); } else { const g = $('.ddgroups'); if (g) g.scrollIntoView({ behavior: 'smooth' }); } } });
      else ok.push('전 근무일 입력 완료');
      const nt = Dp.work.filter(p => inS(p) && !p.target);
      if (nt.length) add({ lv: 'o', groupOnly: true, t: '목표 안 정함', n: nt.length + '명', m: (adm ? byG(nt) : names(nt, 5)) + ' <small>· 조립 입력은 함</small>', go: () => go('manage') });
      // 담당 범위 안의 그룹별 체크 건수: 표시할 그룹이 없더라도 아래 '그 외 그룹'에서 볼 수 있다.
      const put = (p, key) => { if (!p || !p.grp || !inS(p)) return; const x = groupCk[p.grp] || (groupCk[p.grp] = { none: 0, nt: 0, off: 0 }); x[key]++; };
      none.forEach(p => put(p, 'none'));
      nt.forEach(p => put(p, 'nt'));
      Dp.off.filter(inS).forEach(p => put(p, 'off'));
      groupChecked = true;
      draw();
    }).catch(() => { }));
    // 4) 오늘 업무배정
    if (!isRO()) jobs.push(day(r.today).then(rt => {
      if (!rt.workday) return; const Dt = rt === r ? D : ddModel(rt), ao = Dt.asgOff.filter(inS);
      if (!rt.asgAt) add({ lv: 'o', t: '오늘 업무배정', n: '아직 안 넣음', m: '[업무배정 · 휴무 입력]에서 오늘 지원 인원', go: () => { if (r.date !== rt.date) { S.ddDate = rt.date; renderDash(); } else ddAsgModal(r, D); } });
      if (ao.length) add({ lv: 'o', t: '배정했는데 휴무', n: ao.length + '명', m: names(ao, 5), go: () => { S.ddDate = rt.date; renderDash(); } });
    }).catch(() => { }));
    // v28.18 : 사원 지난 날짜 수정 요청
    if (!isRO()) jobs.push(api('editReq', {}).then(x => {
      const L = (x.list || []).filter(q => !q.done && q.uid !== S.me.id);
      if (L.length) add({ lv: 'r', t: '지난 날짜 수정 요청', n: L.length + '건', m: L.slice(0, 4).map(q => esc(q.name) + ' ' + md(q.date)).join(' · ') + (L.length > 4 ? ' 외' : ''), go: () => editReqModal(L) });
    }).catch(() => { }));
    // v29.31: Daily common notices omit HR progress; HR remains available in its own menu.
    // 6) 자동 백업 (관리자)
    if (isAdm0() && !isRO()) jobs.push((C0.bk = C0.bk || api('autoBkKey')).then(b => {
      const late = b.last && Date.now() - new Date(b.last.replace(' ', 'T') + '+09:00') > 2 * 864e5;
      if (!b.on || late) add({ lv: 'o', t: '자동 백업', n: !b.on ? '꺼짐' : '멈춤', m: !b.on ? '설정에서 켜 주세요' : '마지막 ' + esc(b.last.slice(5, 16)) + ' · GitHub 확인', go: () => go('setbackup') });
      else ok.push('자동 백업 정상' + (b.last ? ' (' + esc(b.last.slice(5, 16)) + ')' : ''));
    }).catch(() => { }));
    await Promise.all(jobs); box._wait = false; draw();
  }
  // v34.12 : 실적 요약 · 그룹별 평균 환산 [그래프형 / 숫자형] (PC마다 기억)
  const ddView = k => { try { const v = localStorage.getItem('ddView:' + k) || localStorage.getItem('ddView'); return v === 'num' ? 'num' : 'graph'; } catch (e) { return 'graph'; } };   // v34.14 : 칸마다 따로 (sum · grp)
  const ddViewBtns = k => `<span class="ddview-tg" role="group" aria-label="보기 방식"><button type="button" data-ddview="graph" data-ddvk="${k}" aria-pressed="${ddView(k) === 'graph'}">그래프형</button><button type="button" data-ddview="num" data-ddvk="${k}" aria-pressed="${ddView(k) === 'num'}">숫자형</button></span>`;

  // ---- v34.20 : 일일현황 페이스 체크 (시범) — 환산 = 평가 공식 그대로 · 기준 = 지난달 같은 요일 평균 / 지난주 같은 요일 · ±5% = 비슷
  S.ddPace = S.ddPace || { on: false, base: 'g', C: {} };
  if (S.ddFold == null) { try { S.ddFold = localStorage.getItem('ddfold') !== '0'; } catch (e) { S.ddFold = true; } }   // v35.04 : 날짜 카드 기본 접힘
  if (S.ddPace.base === 'm' || S.ddPace.base === 'w') S.ddPace.base = 'g';   // v34.95 : 목표 기준 · 최근 2주 평소만 사용
  const pKey = d => d + '|' + (S.ddPace.base === 'w' || S.ddPace.base === 'r' ? S.ddPace.base : 'm');   // v34.86 : r = 최근 2주 평일(본인 평소)   // v34.25 : 목표 기준(g)은 지난달 자료로 시간대 흐름을 씀
  const PACE_TYPES = ['C', 'D', 'D2', 'E', 'E2', 'F', 'G'];
  const paceEv = (ev, ym) => (ev || []).map(([m, rows]) => { const mins = minsYm(ym), d = C.calcDay({ rows }, 0, mins);
    return [m, d.e2, rows.reduce((a, r) => a + (PACE_TYPES.some(c => (r.m || {})[c]) ? (parseFloat(r.q) || 0) : 0), 0)]; });
  const paceCum = (ev, nm) => ev.reduce((a, [m, e, q]) => m <= nm ? [a[0] + e, a[1] + q] : a, [0, 0]);
  const paceQ = nm => nm >= 1170 ? nm : Math.floor(nm / 20) * 20;   // v34.90 : 기준은 20분 단위 (:00 :20 :40 · 19:30 마감)
  const paceHm = nm => nm >= 1440 ? '하루' : String(Math.floor(Math.min(nm, 1170) / 60)).padStart(2, '0') + ':' + String(Math.min(nm, 1170) % 60).padStart(2, '0');
  const paceSt = (t1, b1) => { const df = b1 > 0.05 ? (t1 - b1) / b1 * 100 : null; return [df, df == null ? 'eq' : df > 10 && t1 - b1 >= 1 ? 'up' : df < -10 && b1 - t1 >= 1 ? 'dn' : 'eq']; };   // v34.90 : ±10% 그리고 차이 1.0 이상
  function ddPaceLoad(r, cb) {
    const P = S.ddPace, key = pKey(r.date), c = P.C[key];
    if (c && (c.busy || (r.date !== r.today || Date.now() - c.at < 120000))) return c.busy ? null : cb();
    P.C[key] = { busy: true };
    api('fc', { op: 'pace3', d: r.date, base: P.base === 'w' || P.base === 'r' ? P.base : 'm', ym: ymOfDate(r.date) }).then(x => {
      const ymOf = d => ymOfDate(d), M = {};   // v34.22 : 귀속월 점수표
      (x.pace3 || []).forEach(u => { M[u.n] = { g: u.g, tg: +u.tg || 0, dd: u.dd == null ? 1 : +u.dd, om: +u.om || 0, t: paceEv(u.t, ymOf(r.date)), b: (u.b || []).map(([d, ev]) => [d, paceEv(ev, ymOf(d))]) }; });
      P.C[key] = { at: Date.now(), M, groups: x.groups || [] }; cb();
    }).catch(e => { delete P.C[key]; if (/매니저만/.test(e && e.message || '')) { P.deny = true; P.on = false; } toast(String(e && e.message || e), true); cb(); });
    return null;
  }
  function ddPaceOf(r, name) {
    const P = S.ddPace, c = P.C[pKey(r.date)]; if (!c || !c.M) return null;
    const u = c.M[name]; if (!u) return { none: '기록 없음' };
    const now = new Date(), live = r.date === r.today, nm = live ? now.getHours() * 60 + now.getMinutes() : 24 * 60;
    if (live && nm < 660) return { wait: true };
    const [t1, tq] = paceCum(u.t, nm), qn = live ? paceQ(nm) : nm;
    if (P.base === 'g') {   // 목표 기준 : (목표 × 근무일 − 기타시간 환산) × 지난달 같은 요일 팀 흐름에서 이 시각까지 입력된 비율
      const ym = ymOfDate(r.date), T = tMode() === 't' ? (goalOf(ym).team || u.tg) : u.tg; if (!(T > 0)) return { t1, tq, none: '목표 없음' };
      const sh = paceShare(c, qn); if (sh == null) return { t1, tq, none: '흐름 자료 없음' };
      const full = Math.max(0, T * (u.dd || 1) - (u.om || 0) / 30), b1 = full * sh, [df, st] = paceSt(t1, b1);
      return { t1, tq, b1, full, T, sh, goal: 1, df, st, qn };
    }
    const B = u.b.map(([, ev]) => paceCum(ev, qn));
    if (!B.length) return { t1, tq, none: P.base === 'w' ? '지난주 비교 없음' : P.base === 'r' ? '최근 2주 기록 없음' : '기준 없음' };
    const b1 = B.reduce((a, x) => a + x[0], 0) / B.length, bq = B.reduce((a, x) => a + x[1], 0) / B.length;
    const [df, st] = paceSt(t1, b1);
    return { t1, tq, b1, bq, days: B.length, df, st, qn };
  }
  function paceShare(c, nm) {   // 지난달 같은 요일 · 보이는 인원 전체의 '이 시각까지 입력된 환산 / 하루 환산'
    c.sh = c.sh || {}; if (nm in c.sh) return c.sh[nm]; let a = 0, z = 0;
    Object.values(c.M).forEach(u => u.b.forEach(([, ev]) => { const [x] = paceCum(ev, nm), [y] = paceCum(ev, 99999); a += x; z += y; }));
    return (c.sh[nm] = z > 0 ? Math.min(1, a / z) : null);
  }
  const ddPaceOn = () => !!(S.ddPace.on && !S.ddPace.deny);
  const ddBand = p => p == null ? '' : p >= 100 ? 'b1' : p >= 95 ? 'b2' : p >= 90 ? 'b3' : p >= 85 ? 'b4' : 'b5';   // v34.14 : 100↑ 네이비 · 95 파랑 · 90 초록 · 85 주황 · 그 밑 빨강
  function ddSumNum(D, prodWait) {
    const T = D.cvt, f2 = n => (Math.round(n * 10) / 10).toFixed(1), tot = T ? T.asm + T.ship + T.mfg + T.other + T.os + T.st + T.support + T.training : 0, pc = n => tot > 0 ? Math.round(n / tot * 100) + '%' : '';
    const segs = T ? [['조립', T.asm, '#4f7fd0'], ['출고', T.ship, '#c27a45'], ['제조', T.mfg, '#8b6fd0'], ['OS 설치', T.os, '#169e8f'], ['안정화', T.st, '#b08a1e'], ['기타시간', T.other, '#94a3b8'], ['지원', T.support, '#e07aa5'], ['교육', T.training, '#5fa79c']].filter(g => g[1] > 0.0001) : [];
    const cell = (lab, v, sub, col) => `<div class="ddn-c${col ? '' : ' tot'}"${col ? ` style="--c:${col}"` : ''}><small>${lab}</small><b>${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;   // v34.16 : 칸마다 자기 색 바탕 + 같은 계열 진한 숫자
    const q = [['조립', D.sumQ + '대', '#4f7fd0'], ['반조', D.sumBan + '대', '#64748b'], ['출고', D.sumShip + '대', '#c27a45'], ['제조', D.sumMQ + '대', '#8b6fd0'], ['OS 설치', (D.sumOS || 0) + '건', '#169e8f'], ['안정화', (D.sumST || 0) + '건', '#b08a1e']];
    return (segs.length ? `<div class="ddn-l">환산 구성</div><div class="ddn-g">${segs.map(g => cell(g[0], f2(g[1]), pc(g[1]), g[2])).join('')}${cell('합계 환산', f2(tot), '', '')}</div>` : '')
      + (segs.length ? '' : `<div class="ddn-l">처리 수량</div><div class="ddn-g">${q.map(x => cell(x[0], x[1], '', x[2])).join('')}</div>`);   // v35.22 : 처리 수량은 조립 실적 카드에만 · v35.24 : 환산 구성이 없는 화면(사원)은 처리 수량 표시
  }
  function ddGroupNum(groups, D, r) {
    const td = (v, c) => `<td class="${c || ''}">${v || v === 0 && c === 'k' ? v : (v ? v : '<i>–</i>')}</td>`;
    const rows = groups.filter(x => x.w || x.n).map(x => {
      const offL = (x.L || []).filter(p => p.kind === 'off'), off = offL.length, rate = x.avg != null && x.tg > 0 ? pctR(x.avg, x.tg) : null, lc = ddBand(rate);
      const tw = (x.L || []).filter(p => p.kind === 'work' && p.target > 0), nm = p => p.disp || p.name, pp = p => pctR(p.v, p.target);
      const hitL = tw.filter(p => pctR(p.v, p.target) >= 100), missL = tw.filter(p => pctR(p.v, p.target) < 100);
      const wkTip = (x.L || []).filter(p => !p.off).map(p => nm(p) + ' · ' + (p.kind === 'work' ? f1d(p.v) : p.kind === 'sup' ? '지원' : p.kind === 'mgr' ? (p.title || '매니저') : p.kind === 'zero' ? '실적 없음' : p.kind === 'support-excluded' ? '지원' : '미입력')).join('\n');
      const offTip = offL.map(p => nm(p) + ' (' + (p.off || '휴무') + ')').join('\n');
      const hcol = (lab, cls, L) => `<div class="hx ${cls}"><div class="hx-h">${lab} <b>${L.length}</b>명</div>${L.length ? L.slice().sort((a, b) => pp(b) - pp(a)).map(p => `<div class="hx-r"><span>${esc(nm(p))}</span><i>${f1d(p.v)}</i><em class="${ddBand(pp(p))}">${pp(p)}%</em></div>`).join('') : '<div class="hx-r hx-0">없음</div>'}</div>`;
      const hitTip = `<div class="hxw">${hcol('달성', 'ok', hitL)}${hcol('미달', 'no', missL)}</div>`;   // v34.18 : 달성 / 미달 두 칸
      const ln = x.g === '라인' && r._prod && r._prod.status !== '확정' ? r._prod.qty : 0;   // 확정되면 제조 칸에 들어가므로 중복 표시 안 함
      return `<tr style="--gc:${gcol(x.g)}"><td class="g"><b>${esc(x.g)}</b><small>${esc(x.mg || '')}</small></td><td class="l">${x.n || 0}</td><td${x.att ? ` data-xh="${esc(x.g)} 근무 ${x.att}명" data-xtip="${esc(wkTip)}"` : ''}><b>${x.att || 0}</b></td><td class="${off ? 'off' : ''}"${off ? ` data-xh="${esc(x.g)} 휴무 ${off}명" data-xtip="${esc(offTip)}"` : ''}>${off || '<i>–</i>'}</td>
        <td class="l"><b class="bd ${lc}">${f1d(x.avg)}</b> <span class="mut">/ ${x.tg > 0 ? f1d(x.tg) : '-'}</span></td><td class="pc">${rate == null ? '-' : `<span class="pill ${lc}">${rate}%</span>`}</td><td class="hit"${tw.length ? ` data-xh="${esc(x.g)} 목표 달성 (100% 이상)" data-xhtml="${esc(hitTip)}"` : ''}>${tw.length ? `<b>${hitL.length}</b><span class="mut">/${tw.length}</span>` : '-'}</td>
        <td class="l t1">${x.q || '<i>–</i>'}</td><td class="t2">${x.ship || '<i>–</i>'}</td><td class="t3">${x.mq || '<i>–</i>'}</td><td class="t4">${x.os || '<i>–</i>'}</td><td class="t5">${x.st || '<i>–</i>'}</td><td class="t6">${ln || '<i>–</i>'}</td></tr>`;
    }).join('');
    return `<div class="ddn-wrap"><table class="ddn-tb"><thead><tr><th rowspan="2">그룹 · 매니저</th><th colspan="3" class="gp">인원</th><th colspan="3" class="gp">실적 (${tMode() === 't' ? '팀' : '개인'} 목표 기준)</th><th colspan="6" class="gp">처리 수량 (대·건)</th></tr>
      <tr><th class="l">총원</th><th>근무</th><th>휴무</th><th class="l">평균 / 목표</th><th>달성률</th><th>목표 달성</th><th class="l t1">조립</th><th class="t2">출고</th><th class="t3">제조</th><th class="t4">OS</th><th class="t5">안정화</th><th class="t6">라인</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function drawDaily(r, lv) {
    S._ddRedraw = () => { if (document.body.contains($('#main')) && $('#main').querySelector('.pcb')) drawDaily(r, lv); };   // v34.90 : 20분마다 다시 그리기
    const staff = !!r.staff, D = ddModel(r, true), me = S.me, mine = r.myGroups || [];
    const prodOk = !!(r._prod && r._prod.status === '확정'), prodWait = r._prod && !prodOk && r._prod.qty > 0 ? r._prod : null;   // v33.70 : 라인생산 제조 수량은 [최종 확정] 뒤에만 합계에 넣음
    if (prodOk) { D.sumMQ += r._prod.qty; const line = D.G.find(x => x.g === '라인'); if (line) line.mq = (line.mq || 0) + r._prod.qty; }   // v29.35 : 라인 생산 수량 = 제조
    const canNote = p => !staff && !isRO() && (isAdm() || mine.includes(p.grp));
    const canLine = !staff && !isRO() && (isAdm() || mine.includes('라인'));
    const dl = r.date, isPrev = dl === r.prevWork;
    const head = ddHead(pageHead('일일 업무현황', dailyTabs('dash') + `<div class="ddnav">${staff ? '' : `<button id="ddp" title="전 날">◀</button>`}<b>${dl.slice(0, 4)}년 ${+dl.slice(5, 7)}월 ${+dl.slice(8)}일 (${C.WD[new Date(dl + 'T00:00:00').getDay()]})</b>
        ${staff ? '' : `<button id="ddn" title="다음 날" ${dl >= r.today ? 'disabled' : ''}>▶</button><input type="date" id="ddd" value="${dl}" max="${r.today}">`}
        ${isPrev ? '<span class="chip open">전 근무일</span>' : staff ? '' : '<button id="ddprev" class="sm">전 근무일로</button>'}${r.satDuty?.length ? '<span class="chip open">토요근무</span>' : r.workday ? '' : '<span class="chip closed">휴일</span>'}<span class="chip asmc hide" id="ddasmc"></span></div>`,
      ''));   // v35.02 : 버튼은 현황 브리핑 안으로 (업무배정 → 출근 카드 · 조립 야근 → 제목 줄 · 엑셀 숨김)
    const att = D.total - D.off.length;
    const kinds = ['연차', '병가', '경조', '출산', '대체', '육아', '훈련'];
    const tasks = r.tasks || [];
    const sh = s => s.replace(/\s*&\s*/g, '·').replace(/\s*\/\s*/g, '·');
    let h = '';
    if (staff) h += '<div class="ddinfo">' + esc(dLabel(r.date)) + ' 업무현황' + (r.date === r.prevWork ? ' · 전 근무일' : r.date === r.today ? ' · 오늘 입력된 현황' : '') + '</div>';
    const TI = !staff || !adjOn(D.GY) ? teamInfo(D) : null;   // v34.98 : 현황 브리핑 (팀 줄 → 제목 줄 + 카드)
    { const d0 = new Date(r.date + 'T00:00:00'), sat = Array.isArray(r.satDuty);
      const dot = c => `<i class="bfd" style="background:${c}"></i>`;
      const rows = (L, t) => `<div class="bfl">${t ? `<div class="bfl-t">${t}</div>` : ''}${L.map(([c, l, v, u, cls]) => `<div class="${cls || ''}"><span>${c ? dot(c) : ''}${l}</span><b${c && cls ? ` style="color:${cls.startsWith('qc-') ? c : ''}"` : ''}>${v}<small>${u || ''}</small></b></div>`).join('')}</div>`;
      const big = (t, v, u, cls) => `<div class="bfb"><div class="bft">${t}</div><div class="bfv${cls ? ' ' + cls : ''}">${v}<small>${u || ''}</small></div></div>`;
      h += `<div class="bfh${staff ? '' : ' bfh-m'}">${staff ? '' : `<button type="button" class="bf-nav" id="bf-prev" title="전 날">‹</button>`}<div class="bfh-t">${d0.getMonth() + 1}월 ${d0.getDate()}일 (${C.WD[d0.getDay()]}) 조립팀 현황</div>${staff ? (msCanSee() && !isRO() ? '<button type="button" class="bf-btn" id="bf-mstk" title="추천 · 웍스 제조수량 (재고조사)">📦<span class="bfmsl"> 제조수량</span></button>' : '') : (() => { const md = d => +d.slice(5, 7) + '/' + +d.slice(8), pw = r.prevWork, gs = Array.isArray(S.ddGroup) ? S.ddGroup : [];
        return `<button type="button" class="bf-nav" id="bf-next" title="다음 날" ${r.date >= r.today ? 'disabled' : ''}>›</button><span class="bf-seg">${pw && pw < r.today ? `<button type="button" data-bfgo="${pw}" class="${r.date === pw ? 'on' : ''}" title="${md(pw)}">전 근무일</button>` : ''}<button type="button" data-bfgo="${r.today}" class="${r.date === r.today ? 'on' : ''}" title="${md(r.today)}">오늘</button></span><label class="bf-btn bf-cal">📅 날짜<input type="date" id="bf-date" value="${r.date}" max="${r.today}"></label><select id="bf-grp" class="bf-btn" style="${gs.length === 1 ? `color:${gcol(gs[0])};border-color:${gcol(gs[0])}` : ''}"><option value="" style="color:var(--ink)">그룹: 전체</option>${C.GROUP_LIST.map(g => `<option value="${esc(g)}" style="color:${gcol(g)};font-weight:700" ${gs.length === 1 && gs[0] === g ? 'selected' : ''}>● ${esc(g)}</option>`).join('')}${gs.length > 1 ? `<option selected disabled>그룹 ${gs.length}개</option>` : ''}</select><i class="bfh-sep"></i><button type="button" class="bf-btn" id="bf-fold">${S.ddFold === false ? '접기 ▴' : '펼치기 ▾'}</button>${msCanSee() && !isRO() ? '<button type="button" class="bf-btn" id="bf-mstk" title="추천 · 웍스 제조수량 (재고조사)">📦<span class="bfmsl"> 제조수량</span></button>' : ''}`; })()}<span style="flex:1"></span>${TI && TI.pend ? `<button class="sm ddpend" id="ddpend" title="휴무 기록이 없는데 업무데이터가 없거나 실적 0인 사람 · 확인 전까지 팀 평균에서 뺌(실적 0은 0점으로 넣음)">확인 필요 <b>${TI.pend}</b></button>` : ''}${staff ? '' : `<div class="bfh-c">${TI ? `<span>인원</span><div class="seg ddtb">${TBASE.map(([k, t]) => `<button data-tb="${k}" class="${TI.b === k ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}</div>`}${TI ? TI.fc : ''}${staff ? '' : '<button type="button" class="bf-btn bf-alert" id="bf-alert" title="공통 알림으로 이동">🔔</button>'}${!staff && isAdm() && !isRO() ? '<button class="bf-btn" data-go="leave" data-tab="ot" title="공식 야근(조립 야근) 등록은 연차·토요 → 야근조사 화면으로 옮겼습니다">🌙 야근 ›</button>' : ''}${staff ? '' : '<button id="ddxl" hidden></button>'}</div>`;
      const offBy = {}; D.off.forEach(p => { const k = p.off || '휴무'; offBy[k] = (offBy[k] || 0) + 1; });
      const RD = '#c62828';
      const attRight = sat ? rows([['#1f5fbf', '토요근무', (() => { const Y = new Set((r.satPay || []).map(x => normName(x))); return new Set(r.satDuty.map(x => normName(x)).filter(n => !Y.has(n))).size; })(), '명'], ['#6d4fc4', '수당근무', (r.satPay || []).length, '명']])
        : `<div class="bfcol"><div class="bfl-h">${D.off.length ? `<button type="button" id="dd-off-toggle" class="bf-off" aria-expanded="false" aria-controls="dd-off-panel">휴무 ${D.off.length}명 ▾</button>` : '<span class="bf-off0">휴무 0명</span>'}</div>` + rows(Object.entries(offBy).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => [RD, k, n, '명'])) + '</div>';
      const L1 = [['#8daed5', '조립', D.sumQ, '대', 'c-asm']].concat(D.sumBan ? [['#94a3b8', '반조', D.sumBan, '대', 'c-ban']] : [], [['#d5ab8b', '출고', D.sumShip, '대', 'c-ship'], ['#b5a1e1', '제조', D.sumMQ, '대', 'c-mfg'], ['#56b4aa', 'OS 설치', D.sumOS || 0, '건', 'c-os'], ['#dfc562', '안정화', D.sumST || 0, '건', 'c-st']]);
      const QC = { C: '#4f46e5', D: '#a16207', D2: '#0891b2', E: '#db2777', E2: '#9333ea' };   // v35.02 : 마감예측 구분 색과 같게
      const L2 = D.sumBy.filter(([, n]) => n).map(([c, n]) => [QC[c] || '#64748b', C.QLAB[c], n, '대', 'qc-' + c]);
      const miss = D.tw.filter(p => pctR(p.v, p.target) < 100);
      const live = r.date === r.today;   // v35.16 : 팀 목표 · 개인 목표 두 줄 (같은 인원)
      const trow = (k, lab, o) => `<div class="bft2-r"><b class="bft2-l">${lab}${o.all.length !== TI.cnt ? `<small class="bft2-k" title="개인 목표가 있는 사람만 (매니저는 개인 목표 없음)">${o.all.length}명</small>` : ''}</b><span class="bft2-n">${o.tg ? f1d(o.tg) : '-'}</span><i>→</i><span class="bft2-n">${o.avg == null ? '-' : f1d(o.avg)}</span><i>=</i><span class="bft2-p${live ? ' bf-live' : ''}">${o.rt == null ? '-' : o.rt + '<small>%</small>'}</span>${o.all.length ? `<button type="button" class="bf-miss bft2-m${live ? ' live' : ''}" data-bfmiss="${k}" title="누르면 미달 명단">달성 <b>${o.all.length - o.miss.length}</b> · <b class="mi">${live ? '진행 중' : '미달'} ${o.miss.length}</b> ▸</button>` : '<span></span>'}</div>`;
      const teamCard = TI ? `<div class="bft2"><div class="bft2-r bft2-h"><span></span><span>목표</span><span></span><span>1인 평균</span><span></span><span>달성률</span><span class="bft2-c" title="인원 버튼 기준 · 두 줄 같은 인원">평가 ${TI.cnt}명</span></div>${trow('t', '팀 목표', TI.tm)}${trow('p', '개인 목표', TI.pm)}</div>`
        : `<div class="bf2">${big('평균 환산', D.work.length ? f1d(D.sumV / D.work.length) : '-', '', '')}<i class="bfsep"></i>${big('목표 달성', D.hit, '/' + D.tw.length + '명', '')}</div>`;
      h += `<div class="ddkpis ddkpis-v7 bfk">
      <div class="card ddk bfc bfc-att"><div class="bfb-w">${big('출근', att, '명', '')}${!staff && !isRO() ? '<button id="ddasg" class="bf-btn">🧩 업무배정·휴무</button>' : ''}</div><div class="bfr">${attRight}</div>
        ${D.off.length ? `<div class="dd-off-pop" id="dd-off-panel" hidden><div class="dd-off-pop-title"><b>휴무자 명단 (${D.off.length}명)</b><button type="button" id="dd-off-close" aria-label="휴무자 명단 닫기">✕</button></div><div class="dd-off-list">${D.off.map(p => `<div><span>${esc(p.disp || p.name)}</span><small>${esc(p.off || '휴무')}</small></div>`).join('')}</div></div>` : ''}</div>
      <div class="card ddk bfc bfc-asm">${big('조립 실적 (환산)', f1d(D.sumV), '', '')}<div class="bfr bfr2">${rows(L1, '처리 수량')}${L2.length ? rows(L2, '조립 구분') : ''}</div>${prodWait ? `<div class="bfwait">⏳ 라인생산 ${prodWait.status === '재확정 필요' ? '재확정 전' : '진행중'} <b>${prodWait.qty}대</b> · 확정 전 (합계 미포함)</div>` : ''}</div>
      <div class="card ddk bfc bfc-team">${teamCard}</div>
    </div>`;
      S._bfMiss = miss.map(p => [p.disp || p.name, p.grp, p.v, p.target]); }
    // V7: 상단 숫자 = 요약, 그룹별 상세 카드는 아래에서 계속 표시. 
    h += `<div class="ddrow2 ddsummary-v7">
      <div class="card ddquick-v7"><h3 class="ddh">업무 구성${D.cvt ? '<small>환산 기준</small>' : ''}${ddViewBtns('sum')}</h3>
        ${ddView('sum') === 'num' ? ddSumNum(D, prodWait) : (() => { const mx = Math.max(1, D.sumQ, D.sumBan, D.sumShip, D.sumMQ), T = D.cvt, f2 = n => (Math.round(n * 10) / 10).toFixed(1);
          const tot = T ? T.asm + T.ship + T.mfg + T.other + T.os + T.st + T.support + T.training : 0;
          const pc = n => tot > 0 ? Math.round(n / tot * 100) : 0;
          const segs = T && tot > 0 ? [['조립', T.asm, '#8daed5'], ['출고', T.ship, '#d5ab8b'], ['제조', T.mfg, '#b5a1e1'], ['OS 설치', T.os, '#56b4aa'], ['안정화', T.st, '#dfc562'], ['기타시간', T.other, ''], ['지원', T.support, '#eab1c8'], ['교육', T.training, '#a9cbc6']] : [];
          const top = segs.length ? `<div class="ddq100" role="img" aria-label="${esc(segs.map(g => g[0] + ' ' + f2(g[1]) + ' (' + pc(g[1]) + '%)').join(' · '))}">${segs.filter(g => g[1] > 0.0001).map(g => `<span style="flex:${g[1]};${g[2] ? 'background:' + g[2] : ''}" class="${g[2] ? '' : 'ddq100-ot'}" title="${esc(g[0] + ' 환산 ' + f2(g[1]) + ' · ' + pc(g[1]) + '%')}">${g[1] / tot >= 0.09 ? g[0] + ' ' + pc(g[1]) + '%' : g[1] / tot >= 0.04 ? pc(g[1]) + '%' : ''}</span>`).join('')}</div><div class="ddq100-lg">${segs.filter(g => g[1] > 0.0001).map(g => `<span><i style="${g[2] ? 'background:' + g[2] : ''}" class="${g[2] ? '' : 'ddq100-ot'}"></i>${g[0]} <b>${f2(g[1])}</b></span>`).join('')}<span class="ddq100-sum">합계 환산 <b>${f2(tot)}</b></span></div>${T.carved ? '' : '<div class="ddq100-note">일부 인원은 OS · 안정화 환산을 조립/출고에서 나눌 수 없어 아래 OS · 안정화 환산이 위 구성에 포함돼 있을 수 있습니다</div>'}` : '';
          const cvOf = k => T ? '<em>환산 ' + f2(T[k]) + '</em>' : '<em></em>';
          const rows = [['조립수량', D.sumQ, '#1f5fbf', 'asm'], ['반조', D.sumBan, '#64748b', null], ['제조사용(출고)', D.sumShip, '#b45309', 'ship'], ['제조수량(제조)', D.sumMQ, '#6d3fc9', 'mfg']];
          const mxe = Math.max(1, D.sumOS || 0, D.sumST || 0);
          const env = (label, n, col, raw) => `<div class="ddquick-bar"><span>${label}</span><div class="ddquick-track"><i style="width:${n / mxe * 100}%;background:${col}"></i></div><b>${n}건</b><em>${raw > 0 ? '환산 ' + f2(raw) : ''}</em></div>`;
          if (top) return top;   // v34.98 : 그래프형은 구성 막대만 (수량은 위 카드 · 숫자형에서 전체)
          return top + `<div class="ddquick-bars">${rows.map(([label, n, col, k]) => `<div class="ddquick-bar"><span>${label}</span><div class="ddquick-track"><i style="width:${n / mx * 100}%;background:${col}"></i></div><b>${n}대</b>${k ? cvOf(k) : '<em></em>'}</div>` + (k === 'mfg' && prodWait ? `<div class="ddquick-bar ddq-wait" title="라인생산 [최종 확정] 전 · 확정하면 제조수량에 더해집니다"><span>└ 라인 ${prodWait.status === '재확정 필요' ? '재확정 전' : '진행중'}</span><div class="ddquick-track"><i style="width:${prodWait.qty / mx * 100}%;background:repeating-linear-gradient(135deg,#a78bfa 0 4px,#ede9fe 4px 8px)"></i></div><b>${prodWait.qty}대</b><em>확정 전 · 합계 미포함</em></div>` : '')).join('')}</div>`   // v33.98 : 라인생산 미확정 = 제조수량 아래 진행중 줄
            + `<div class="ddq-sep" title="OS 설치 = O/S · D+M 체크 건수 · 안정화 = 안정화 · 안+삭제 · 안정화(특수) 체크 건수 (줄당 한 번)"></div><div class="ddquick-bars">${env('OS 설치', D.sumOS || 0, '#56b4aa', D.sumOSC)}${env('안정화', D.sumST || 0, '#dfc562', D.sumSTC)}</div>`;
        })()}</div>
      <div class="card dd-support-v7${D.sup.length ? '' : ' bf-empty'}"><div class="bfs-h"><b>업무지원</b><span>${D.sup.length}<small>명</small></span></div>
        <div class="ddasg dd-support-grid">${tasks.concat(Object.values(D.sup.reduce((a, p) => (tasks.includes(p.task) || (a[p.task] = p.task), a), {}))).map(t => {
          const L = D.sup.filter(p => p.task === t);
          return L.length ? `<div class="ddac bfs-r"><div class="t">${esc(t)}<span>${L.length}명</span></div><div class="dd-support-names">${L.map(p => `<span class="ddpn">${esc(p.disp)}</span>`).join('')}</div></div>` : '';
        }).join('') || '<div class="muted dd-support-empty">업무지원 배정 인원 없음</div>'}</div>
      </div>
    </div>`;
    if (r._prodError) h += '<div class="warn">라인생산 진행 현황을 불러오지 못했습니다. 현재 화면은 확정 실적 기준입니다. 새로고침 후 확인하세요.</div>';
    // V7: 체크사항(그룹별)과 평균환산은 카드 하나에서 같은 행으로 확인. 특이사항 열 없음.
    const groupRole = staff && adjOn(D.GY) ? 'all' : tBase();
    const groups = D.G.map(group => ddGroupForRole(group, groupRole));
    if (r._prod && r._prod.status === '확정' && groupRole !== 'all') { const line = groups.find(x => x.g === '라인'); if (line) line.mq += r._prod.qty; }   // v33.70 : 확정 전 제외
    const activeGroups = groups.filter(x => x.w || (x.g === '라인' && r._prod));
    const groupScale=Math.max(20,...activeGroups.map(x=>x.avg||0),...activeGroups.map(x=>x.tg||0));
    h += `<div class="card ddcombo-v7 ddcombo-v28"><h3 class="ddh ddcombo-title">그룹별 평균 환산 <small>검은 선 = 목표</small>
       <span class="ddsupport-toolbar" role="group" aria-label="지원업무 환산 보기 전환">
         <button type="button" data-ddsupport="include" aria-pressed="true">지원 포함</button>
         <button type="button" data-ddsupport="exclude" aria-pressed="false">지원업무 미포함</button>
       </span><span class="ddsupport-help" id="ddsupport-help">지원 미포함: 전담 인원·지원 환산 제외, 생산 수량 유지</span>${ddViewBtns('grp')}</h3>
      ${ddView('grp') === 'num' ? ddGroupNum(groups, D, r) : ''}<div class="ddcombo-list"${ddView('grp') === 'num' ? ' style="display:none"' : ''}>
        ${activeGroups.map(x => `<div class="ddcombo-row" data-ddcombo-group="${esc(x.g)}">
          <div class="ddcombo-name">${gdot(x.g)}${x.g === '라인' && r._prod ? `<span class="ddline-state">${esc(r._prod.status)}</span>` : ''}${(() => { const G0 = D.G.find(y => y.g === x.g), O = Array.isArray(r.satDuty) || !G0 ? [] : (G0.L || []).filter(p => p.off); return O.length ? `<small class="ddcombo-off" data-xh="${esc(x.g)} 휴무 ${O.length}명" data-xtip="${esc(O.map(p => (p.disp || p.name) + ' (' + (p.off || '휴무') + ')').join('\n'))}">휴무 <b>${O.length}</b>명</small>` : ''; })()}</div>
          ${ddGroupDisplay(x,groupScale)}
          ${x.g === '라인' && r._prod ? `<div class="ddline-integrated" title="임시저장 완료 기준 · 월 통계·엑셀은 확정 실적 기준"><span>생산 <b>${r._prod.qty}</b></span><span>기타 <b>${r._prod.H}분</b></span><span>총환산 <b>${f2(r._prod.T)}</b></span><span>참여 <b>${r._prod.n}명</b></span>${r._prod.incomplete ? '<span class="t-lo" title="환산 가능한 입력만 계산">미완성 항목 있음</span>' : ''}</div>` : ''}
          <div class="ddcombo-tail"><div class="ddcombo-checks" title="체크사항은 전 근무일 기준" data-ddgrp="${esc(x.g)}"><span class="muted">체크사항 확인 중…</span></div></div>
        </div>`).join('')}
      </div>
      ${(() => { const E = groups.filter(x => !x.w && !(x.g === '라인' && r._prod)); if (!E.length || !groups.length) return '';
        const nm = E.map(x => `<span>${gdot(x.g)}${x.sup ? `<em>지원 ${x.sup}</em>` : ''}</span>`).join('');
        return E.length === groups.length ? '<div class="ddnone all"><b>아직 조립 실적이 없습니다</b><span class="muted">입력이 들어오면 그룹별 막대가 생깁니다</span></div>'
          : `<div class="ddnone ddcombo-noresult"><b>실적 없음</b><div>${nm}</div></div>`; })()}
      <div id="ddchk" class="ddcombo-shared-v7">${staff ? '<span class="muted">그룹별 체크사항은 관리자·매니저에게 표시됩니다</span>' : '<span class="muted">공통 체크사항 확인 중…</span>'}</div>
    </div>`;
    const paceOk = !staff && canFc() && !S.ddPace.deny, pOn = paceOk && ddPaceOn(), pc = pOn ? S.ddPace.C[pKey(r.date)] : null, pGroups = pc && pc.groups || [];
    if (pOn && (!pc || (r.date === r.today && !pc.busy && Date.now() - pc.at > 120000))) ddPaceLoad(r, () => drawDaily(r, lv));
    h += `<div class="card ddleg"><b>그룹별 인원</b>${paceOk ? `<span class="ddview-tg ddpace-tg"><button type="button" data-ddpace="off" aria-pressed="${!pOn}">실적</button><button type="button" data-ddpace="on" aria-pressed="${pOn}">페이스 체크</button></span>` : ''}
      ${pOn ? `<span class="ddview-tg ddpace-tg"><button type="button" data-ddpbase="g" aria-pressed="${S.ddPace.base === 'g'}">목표 기준</button><button type="button" data-ddpbase="m" hidden aria-pressed="${S.ddPace.base === 'm'}">지난달 같은 요일</button><button type="button" data-ddpbase="w" hidden aria-pressed="${S.ddPace.base === 'w'}">지난주 같은 요일</button><button type="button" data-ddpbase="r" aria-pressed="${S.ddPace.base === 'r'}" title="최근 2주 평일 본인 평균 (예측 오차 가장 작음)">최근 2주 평소</button></span><span class="ddpace-note">${!pc || pc.busy ? '불러오는 중…' : (r.date === r.today ? `<b class="ddpace-at">${(() => { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); })()} 현재까지 누적 비교</b>` : '<b class="ddpace-at">하루 전체 비교</b>') + ' · 시범 운영 · 참고용 · 환산(입력 시작 시각 기준) · 기준 20분 단위 · ±10%·차이 1.0 이상만 빠름/느림' + (S.ddPace.base === 'g' ? ' · 목표 = ' + (tMode() === 't' ? '팀' : '개인') + ' 목표 × 지난달 같은 요일 시간대 흐름 (반차·기타시간 반영)' : ' · 기타시간 1시간 이상인 날은 기준 제외') + (r.date === r.today ? ' · 11시 전 집계 중' : '')}</span>` : ''}
      <span style="flex:1"></span>${staff?'':'<span class="muted" style="font-size:12px">이름 = 사람 카드 · [일일] = 그날 입력 화면</span>'}</div>`;
    h += '<div class="ddgroups">' + D.G.map(x => {
      // 평균/목표는 기존 일일모델의 값 재사용. 개인 목표 미설정 또는 근무 실적 없음이면 달성률을 임의로 0% 처리하지 않음.
      const groupRate = x.avg != null && x.tg > 0 ? pctR(x.avg, x.tg) : null;
      const gp = pOn && pc && pc.M && pGroups.includes(x.g), PS = gp ? x.L.filter(p => p.kind === 'work').map(p => ddPaceOf(r, p.name)).filter(v => v && v.st) : [];
      const psum = gp ? `<div class="ddpace-sum"><span class="up">빠름 <b>${PS.filter(v => v.st === 'up').length}</b></span><span class="eq">보통 <b>${PS.filter(v => v.st === 'eq').length}</b></span><span class="dn">느림 <b>${PS.filter(v => v.st === 'dn').length}</b></span></div>` : '';
      return `<div class="card ddgc ddgc-v5${gp ? ' ddgc-pace' : ''}" style="--gc:${gcol(x.g)}"><div class="ddgh"><div class="t">${staff ? gdot(x.g) : `<span class="glink" data-gm="${esc(x.g)}" title="${esc(x.g)} 월 업무현황">${gdot(x.g)} ›</span>`}<span>${esc(x.mg || '')}</span></div>
        <div class="ddsum"><span><small>출근</small><b>${x.att}/${x.n}</b></span><span><small>평균</small><b>${f1d(x.avg)}</b></span><span class="ddsum-goal"><small>${tMode() === 't' ? '팀 목표' : '목표 평균'}</small><b>${x.tg > 0 ? f1d(x.tg) : '-'}</b></span><span class="ddsum-hit"><small>목표 달성</small><b>${x.tn ? x.th + '/' + x.tn + '명' : '-'}</b></span><span class="ddsum-rate"><small>달성률</small><b class="${groupRate == null ? '' : rateCls(x.avg / x.tg, D.GY) + 't'}">${groupRate == null ? '-' : groupRate + '%'}</b></span></div>
        <div class="ddvol"><span class="ddvol-asm">조립 <b>${x.q}</b></span><span class="ddvol-ship">출고 <b>${x.ship || 0}</b></span><span class="ddvol-mfg${staff ? '' : ' glink'}" ${staff ? '' : `data-gmf="${esc(x.g)}" title="제조 내역"`}>제조 <b>${x.mq || 0}</b></span></div>
        ${x.os || x.st ? `<div class="ddvol2"><span>OS <b>${x.os || 0}</b></span><span>안정화 <b>${x.st || 0}</b></span></div>` : ''}
        ${x.sup || (x.g === '라인' && r.line) ? `<div class="ddextra">${x.sup ? '지원 ' + x.sup + '명' : ''}${x.sup && x.g === '라인' && r.line ? ' · ' : ''}${x.g === '라인' && r.line ? '총량 배분' : ''}</div>` : ''}${psum}</div>
      ${x.L.filter(p => p.kind !== 'off' && p.kind !== 'pay').map(p => {
        const nm = `<div class="n ${staff ? '' : 'click'}" data-nt="${esc(p.name)}">${canNote(p) ? (p.uid ? `<button class="d1" data-d1="${esc(p.name)}" title="${esc(p.disp)} ${esc(dLabel(r.date))} 입력 화면">일일</button>` : '<span class="d1 d0" title="아직 가입 안 함">일일</span>') : ''}${esc(p.disp)}${p.title === '파트장' ? '<i>장</i>' : ''}${p.half ? '<i class="hf">반차</i>' : ''}${canNote(p) && p.uid ? `<button class="oth1" data-oth="1" title="기타시간 · 주문 메모 보기 · 고치기">⏱</button>` : ''}</div>`;
        if (p.kind === 'sup' || (!p.off && (p.supportWithoutAverage || p.adj?.kind === 'support'))) {
          return `<div class="ddpr ddpr-v5 ddpr-status"><div class="ddrowhead">${nm}</div><span class="ddst up">지원</span></div>`;
        }
        if (p.kind === 'work' && gp) {
          const v = ddPaceOf(r, p.name) || {}, f = n => (Math.round(n * 10) / 10).toFixed(1);
          const dif = v.b1 != null && v.t1 != null ? v.t1 - v.b1 : null, lab = v.wait ? '집계 중' : dif == null ? (v.none || '-') : v.st === 'up' ? '▲ ' + f(dif) + ' 빠름' : v.st === 'dn' ? '▼ ' + f(-dif) + ' 느림' : '– ' + f(Math.abs(dif)) + ' 보통';   // v34.90
          const sc = v.goal && v.full > 0 ? v.full : Math.max(0.1, v.t1 || 0, v.b1 || 0) * 1.15, w = n => Math.min(100, Math.max(0, (n || 0) / sc * 100)).toFixed(1) + '%', done = v.goal && v.full > 0 && v.t1 >= v.full;
          const hm = v.qn != null ? paceHm(v.qn) : '';
          return `<div class="ddpr ddpr-v5 ddpr-work ddpr-pace"><div class="ddrowhead">${nm}${p.oth >= 2 ? `<span class="ddpace-oth" title="오늘 기타시간이 많아 주문 환산이 낮게 보일 수 있음">기타시간 ${f(p.oth)}</span>` : ''}</div>
            <div class="pcb">${v.t1 != null ? `<span class="pcb-t">${v.b1 != null ? `<i class="bs" style="width:${w(v.b1)}"></i>` : ''}<i class="cur ${v.st || ''}" style="width:${w(v.t1)}"></i>${v.b1 != null && v.t1 > v.b1 ? `<u style="left:${w(v.b1)}"></u>` : ''}</span>${done ? '<em class="pcb-ok">✓ 목표 달성</em>' : ''}
              <div class="pcb-n"><small>환산</small> 현재 <b>${f(v.t1)}</b>${v.b1 != null ? ` <s>/</s> ${hm === '하루' ? '' : hm + ' '}기준 <b>${f(v.b1)}</b>` : ''}${v.goal ? ` <s>/</s> 목표 ${f(v.full)}` : v.days ? ` <s>·</s> ${v.days}일 평균` : ''}</div>` : ''}</div>
            <div class="ddpace-st ${v.st || 'na'}" title="${v.goal ? '하루 목표 ' + f(v.T) + ' · ' + hm + '까지 해야 할 비율 ' + Math.round(v.sh * 100) + '%' : v.days ? '기준 ' + v.days + '일 평균' : ''}">${esc(lab)}</div></div>`;
        }
        if (p.kind === 'work') {
          const rate = p.target > 0 ? pctR(p.v, p.target) : null, pl = lvOf(p.v, p.target, D.GY), at = p.adj ? adjTag(p.adj) : '';
          const bar=ddConversionBar(p);
          return `<div class="ddpr ddpr-v5 ddpr-work"><div class="ddrowhead">${nm}${p.lineState ? `<span class="ddline-state">${esc(p.lineState)}</span>` : ''}<span class="ddtarget">${tMode() === 't' ? '팀 ' : ''}목표 <b>${p.target > 0 ? f1d(p.target) : '-'}</b></span>${at}<span class="ddrate ${pl ? LVC[pl] + 't' : ''}">${rate == null ? '-' : rate + '%'}</span><span class="ddachieved">환산 <b>${Number(p.v).toFixed(2)}</b></span></div>
            <div class="ddperf" title="환산 ${f1d(p.v)}${p.target ? (tMode() === 't' ? ' · 팀 목표 ' : ' · 개인 목표 ') + f1d(p.target) : ' · 목표 미설정'}${p.oth > 0.05 ? ' · 기타시간 환산 ' + f1d(p.oth) : ''}">${bar}</div>
            <div class="ddcounts" title="조립 ${p.q}대${p.ban ? ' · 반조 ' + p.ban : ''} · 출고 ${p.ship || 0}대 · 제조 ${p.mq || 0}대"><span class="ddqty-asm"><b>${p.q ?? 0}</b><small>조립</small></span><span class="s"><b>${p.ship || 0}</b><small>출고</small></span><span class="m"><b>${p.mq || 0}</b><small>제조</small></span>${p.uid ? `<span class="hm" data-hm="${esc(p.uid)}" data-hmc="1" title="이번 달 달성일 · 미달일"><b>-</b><small>달성·미달</small></span>` : ''}</div></div>`;
        }
        const [t, c] = p.kind === 'off' ? [p.off, DD_OFFCLS[p.off] || 'lv'] : p.kind === 'mgr' ? [p.title, 'ch'] : p.kind === 'zero' ? ['실적 없음', 'ch'] : ['미입력', 'no'];
        return `<div class="ddpr ddpr-v5 ddpr-status"><div class="ddrowhead">${nm}${hmSpan(p)}</div><span class="ddst ${c}">${esc(t)}</span></div>`;
      }).join('')}${(() => { const Y = x.L.filter(p => p.kind === 'pay'); return Y.length ? `<div class="ddpayline"><b>수당근무 ${Y.length}</b><small>(입력 없음)</small>${Y.map(p => `<span class="${staff ? '' : 'click'}" data-nt="${esc(p.name)}">${esc(p.disp)}</span>`).join('')}</div>` : ''; })()}${(() => { const O = Array.isArray(r.satDuty) ? [] : x.L.filter(p => p.kind === 'off'); /* v34.94 : 토요일 휴무 줄 숨김 */ return O.length ? `<div class="ddoffline"><b>휴무 ${O.length}</b>${O.map(p => `<span class="${staff ? '' : 'click'}" data-nt="${esc(p.name)}">${esc(p.disp)}<small>${esc(p.off || '휴무')}</small></span>`).join('')}</div>` : ''; })()}</div>`;   // v34.19 : 휴무자는 맨 아래 한 줄
    }).join('') + '</div>';
    if (!staff) h += ddFeedbackSection(r, D);
    $('#main').innerHTML = head + '<div class="pgb">' + h + '</div>';
    bindDailyTabs();
    $('#main').querySelectorAll('[data-ddpace]').forEach(b => b.onclick = () => { S.ddPace.on = b.dataset.ddpace === 'on'; drawDaily(r, lv); });
    $('#main').querySelectorAll('[data-ddpbase]').forEach(b => b.onclick = () => { S.ddPace.base = b.dataset.ddpbase; drawDaily(r, lv); });
    $('#main').querySelectorAll('[data-ddview]').forEach(b => b.onclick = () => { try { localStorage.setItem('ddView:' + b.dataset.ddvk, b.dataset.ddview); } catch (e) { } drawDaily(r, lv); });

    // Purely client-side display toggle; retain check badges, production summary and API cache.
    const updateSupportComparison = () => {
      const exclude = !staff && S.ddSupportView === 'exclude';
      const shown = exclude ? groups.map(ddGroupWithoutSupport) : groups;
      const scale = Math.max(20, ...shown.map(x => x.avg || 0), ...shown.map(x => x.tg || 0));
      $$('.ddcombo-row[data-ddcombo-group]', $('#main')).forEach(row => {
        const x = shown.find(g => g.g === row.dataset.ddcomboGroup);
        if (!x) return;
        const temp = document.createElement('div');
        temp.innerHTML = ddGroupDisplay(x, scale);
        for (const cls of ['.ddcombo-graph', '.ddcombo-value']) {
          const old = row.querySelector(cls), next = temp.querySelector(cls);
          if (old && next) old.replaceWith(next);
        }
      });
      $$('[data-ddsupport]', $('#main')).forEach(b => {
        b.setAttribute('aria-pressed', String((b.dataset.ddsupport === 'exclude') === exclude));
        if (staff && b.dataset.ddsupport === 'exclude') {
          b.disabled = true;
          b.title = '지원 확인 정보가 없는 사원 화면에서는 미포함 계산을 제공하지 않습니다';
        }
      });
      const help = $('#ddsupport-help');
      if (help) help.textContent = staff
        ? '지원 구분은 관리자·매니저 화면에서 확인할 수 있습니다'
        : exclude ? '전담 지원 인원·지원 환산 제외 · 생산 병행 인원과 실제 수량 유지'
        : '지원 포함: 기존 그룹 평균·목표·달성률 그대로 표시';
    };
    $$('[data-ddsupport]', $('#main')).forEach(b => (b.onclick = () => {
      if (staff && b.dataset.ddsupport === 'exclude') return;
      S.ddSupportView = b.dataset.ddsupport;
      updateSupportComparison();
    }));
    if (staff || S.ddSupportView === 'exclude') updateSupportComparison();
    // v4 compact common query controls — group filtering affects group cards only.
    if (window.CZFilterV4) {
      const hd = $('#main .ddnav'); if (hd) hd.style.display = 'none';
      const selected = Array.isArray(S.ddGroup) ? S.ddGroup : (S.ddGroup ? [S.ddGroup] : []);   // v28.47 : 여러 그룹
      const applyGroup = gs => { S.ddGroup = gs;
        $$('.ddgroups .ddgc').forEach((el, i) => (el.style.display = !gs.length || (D.G[i] && gs.includes(D.G[i].g)) ? '' : 'none'));
        const ch = $('#main .czf-v4'); if (ch) $$('[data-czf-group]', ch).forEach(b => { const on = b.dataset.czfGroup ? gs.includes(b.dataset.czfGroup) : !gs.length; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      };
      window.CZFilterV4.mount($('#main .pgb'), {
        id: 'dash', modes: ddCanRange() ? ['당일', '주간', '월간'] : [], mode: '당일', label: dl,
        canStep: !staff, groups: [{ value: '', label: '전체 그룹' }, ...D.G.map(x => ({ value: x.g, label: x.g }))], selected,
        todayLabel: '오늘', onToday: staff ? null : () => { S.ddDate = r.today; renderDash(); },
        range: staff ? null : { type: 'date', from: dl, to: dl, note: '기간 조회는 월 업무현황의 기간별 목록으로 이동합니다.' },
        onStep: step => { if (!staff) { S.ddDate = ddStep(dl, step); renderDash(); } },
        onMode: m => { if (!ddCanRange() || m === '당일') return;
          const t = r.today, dow = (new Date(t + 'T00:00:00').getDay() + 6) % 7;
          S.mMode = 'range'; S.mRange = m === '주간'
            ? { start: C.addDays(t, -dow), end: t, q: 'w' }
            : { start: t.slice(0, 7) + '-01', end: t, q: '' }; go('manage', {keepManageQuery:true}); },
        onRange: (from, to) => { if (!ddCanRange()) return; S.mMode = 'range'; S.mRange = { start: from, end: to, q: '' }; go('manage', {keepManageQuery:true}); },
        onGroup: g => applyGroup(window.CZFilterV4.toggle(S.ddGroup, g)), onSearch: () => applyGroup(Array.isArray(S.ddGroup) ? S.ddGroup : []),
        onReset: () => { S.ddGroup = []; applyGroup([]); if (!staff && dl !== r.today) { S.ddDate = r.today; renderDash(); } },
        onError: e => toast(e.message, true), extra: goalBar(D.GY).replace(/<div class="seg gmode"[\s\S]*?<\/div>/, '')   // v34.98 : 목표 기준은 현황 제목 줄로
      });
      ddQuickMount($('#main .czf-v4[data-view="dash"]'), r);
      bindGoalBar(() => drawDaily(r, lv));
      applyGroup(selected);
    }
    { const k = $('#main .bfk'), cb = $('#main .ddcombo-v28'), sm = $('#main .ddsummary-v7');   // v35.02 : 왼쪽(출근·조립 실적·팀 평균·업무지원) / 오른쪽(업무 구성·그룹별 평균 환산)
      if (k && cb && sm) { const g = document.createElement('div'); g.className = 'bfgrid'; const L = document.createElement('div'); L.className = 'bfL'; const R = document.createElement('div'); R.className = 'bfR';
        k.before(g); g.append(L, R); [...k.children].forEach(c => L.appendChild(c)); const sp = sm.querySelector('.dd-support-v7'), qk = sm.querySelector('.ddquick-v7');
        if (sp && !sp.classList.contains('bf-empty')) L.appendChild(sp); if (qk) R.appendChild(qk); R.appendChild(cb); k.remove(); sm.remove();
        const tl = $$('.ddcombo-noresult, #ddchk', cb); if (tl.length) { const t = document.createElement('div'); t.className = 'card bftail'; t.id = 'bf-tail'; tl.forEach(e => t.appendChild(e)); if (!L.querySelector('.dd-support-v7')) { t.classList.add('bftail-in'); L.appendChild(t); } else g.after(t); } } }   // v35.10 : 업무지원 없는 날은 왼쪽 빈 곳에 알림
    if (!staff) { $('#main').classList.toggle('ddfold', S.ddFold !== false); }
    $$('#main .ddcombo-v28 .ddconv').forEach(cv => { const gl = cv.querySelector('.ddconv-goal'); if (!gl) return; const gx = gl.getBoundingClientRect().left;   // v35.09 : 목표선과 겹치는 숫자는 비켜 표시
      cv.querySelectorAll('.ddconv-seg small').forEach(sm => { const b = sm.getBoundingClientRect(); if (!b.width) return; if (gx > b.left - 4 && gx < b.right + 4) { const right = (b.left + b.right) / 2 >= gx; sm.style.transform = `translateX(calc(-50% + ${right ? 1 : -1} * ${Math.round(b.width / 2 + 8)}px))`; } }); });
    // 휴무자 목록: 이 날짜의 D.off 값을 그대로 보여 주며, 데이터를 수정하지 않는다.
    const offToggle = $('#dd-off-toggle'), offPanel = $('#dd-off-panel');
    if (offToggle && offPanel) {
      const setOpen = open => { offPanel.hidden = !open; offToggle.setAttribute('aria-expanded', String(open)); };
      offToggle.onclick = e => { e.stopPropagation(); setOpen(offPanel.hidden); };
      const close = $('#dd-off-close'); if (close) close.onclick = () => setOpen(false);
    }
    $$('[data-tb]').forEach(b => (b.onclick = () => { S.tbase = b.dataset.tb; try { localStorage.setItem('tbase', S.tbase); } catch (e) { } drawDaily(r, lv); }));
    if ($('#ddpend')) $('#ddpend').onclick = () => confirmModal(S._teamRows || [], D.GY, () => renderDash());
    if (staff) $$('.bfh [data-tm]').forEach(b => (b.onclick = () => { setTMode(b.dataset.tm); S.pc = {}; drawDaily(r, lv); }));
    $$('.ddcombo-row .ddline-integrated').forEach(e => { const t = e.parentElement.querySelector('.ddsplit-lg') || e.parentElement.querySelector('.ddcombo-graph'); if (t) { t.appendChild(e); e.parentElement.closest('.ddcombo-row').classList.add('ddline-1'); } });   // v35.23 : 라인 요약을 지원 옆 한 줄로
    $$('[data-bfmiss]').forEach(bt => (bt.onclick = () => { const k = bt.dataset.bfmiss, M = TI && TI[k === 't' ? 'tm' : 'pm'] ? TI[k === 't' ? 'tm' : 'pm'].miss : []; S._bfMiss = M; modal(`<h3>목표 미달 ${M.length}명 <small class="muted">${esc(dLabel(r.date))} · ${k === 't' ? '팀' : '개인'} 목표 기준</small></h3><table class="bfmt"><thead><tr><th>이름</th><th>환산</th><th>목표</th><th>달성률</th></tr></thead><tbody>${(() => { const GO = C.GROUP_LIST || [], by = {}; S._bfMiss.forEach(x => { (by[x[1] || '기타'] = by[x[1] || '기타'] || []).push(x); });
      return Object.keys(by).sort((a, b) => (GO.indexOf(a) < 0 ? 99 : GO.indexOf(a)) - (GO.indexOf(b) < 0 ? 99 : GO.indexOf(b))).map(g => `<tr class="bfmt-g" style="--gc:${gcol(g)}"><td colspan="4"><i></i>${esc(g)} <small>${by[g].length}명</small></td></tr>` + by[g].sort((a, b) => a[2] / a[3] - b[2] / b[3]).map(([n, , v, t]) => `<tr><td>${esc(n)}</td><td>${f1d(v)}</td><td class="mu">${f1d(t)}</td><td class="${ddBand(pctR(v, t))}"><b>${pctR(v, t)}</b><small>%</small></td></tr>`).join('')).join(''); })()}</tbody></table><div class="acts"><button data-n>닫기</button></div>`, (bg, close) => { $('[data-n]', bg).onclick = close; }); }));
    if ($('#bf-mstk')) $('#bf-mstk').onclick = () => msOpen();   // v36.08 : 사원 화면에서도 눌리게 — return 앞으로
    if (staff) return;
    if (ddCanRange() || (S._mcache && S._mcache['M|' + D.GY])) fillHits(D.GY, $('#main'));
    else $$('[data-hm]', $('#main')).forEach(el => { el.hidden = true; });
    ddChecks(r, D, lv);
    void pollSupportReviews();
    const goDate = d => { if (!d) return; S.ddDate = d > r.today ? r.today : d; renderDash(); };
    $('#ddp').onclick = () => goDate(ddStep(dl, -1));
    $('#ddn').onclick = () => goDate(ddStep(dl, 1));
    $('#ddd').onchange = e => /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && goDate(e.target.value);
    if ($('#ddprev')) $('#ddprev').onclick = () => goDate(r.prevWork);
    // v35.04 : 제목 줄 날짜 이동 · 그룹 · 날짜 카드 접기
    if ($('#bf-prev')) $('#bf-prev').onclick = () => goDate(ddStep(dl, -1));
    if ($('#bf-next')) $('#bf-next').onclick = () => goDate(ddStep(dl, 1));
    $$('[data-bfgo]').forEach(b => (b.onclick = () => goDate(b.dataset.bfgo)));
    if ($('#bf-date')) $('#bf-date').onchange = e => /^\d{4}-\d{2}-\d{2}$/.test(e.target.value) && goDate(e.target.value);
    if ($('#bf-grp')) $('#bf-grp').onchange = e => { const v = e.target.value; e.target.style.color = v ? gcol(v) : ''; e.target.style.borderColor = v ? gcol(v) : ''; const chips = $$('.czf-v4[data-view="dash"] button, .czf-v4 .czf-grp'); const all = chips.find(c => c.textContent.trim() === '전체 그룹'); if (all) all.click(); if (v) setTimeout(() => { const c = $$('.czf-v4 .czf-grp').find(x => x.textContent.trim() === v); if (c) c.click(); }, 50); };
    if ($('#bf-mstk')) $('#bf-mstk').onclick = () => msOpen();   // v35.42
    if ($('#bf-fold')) $('#bf-fold').onclick = () => { S.ddFold = S.ddFold === false; try { localStorage.setItem('ddfold', S.ddFold ? '1' : '0'); } catch (e) { } $('#main').classList.toggle('ddfold', S.ddFold); $('#bf-fold').textContent = S.ddFold ? '펼치기 ▾' : '접기 ▴'; };
    if ($('#bf-alert')) $('#bf-alert').onclick = () => { const t = $('#bf-tail'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    // v28.21 : 업무배정 · 조립 야근 = 항상 오늘 날짜로 열림 (창 안에서 날짜 바꾸기)
    if ($('#ddasg')) $('#ddasg').onclick = () => { if (r.today && r.date !== r.today) { S.ddDate = r.today; S._openAfter = 'asg'; renderDash(); } else ddAsgModal(r, D); };
    $$('[data-gm]').forEach(b => (b.onclick = () => { S.manageGroup = b.dataset.gm; S.mView = 'list'; S.mMode = 'month'; go('manage'); }));      // v28.18 : 그룹 → 그 그룹 월 현황
    $$('[data-gmf]').forEach(b => (b.onclick = () => { S.mf = Object.assign(S.mf || {}, { from: r.date, to: r.date, who: '', data: null }); go('mfg'); }));
    const asmShow = m => { const lk = document.querySelector('.bfh [data-tab="ot"]'); if (lk) lk.textContent = m ? `🌙 야근 ${m}분 ›` : '🌙 야근 ›';   /* v35.37 : 공식 야근 표시 */ const c = $('#ddasmc'); if (!c || S.view !== 'dash') return; c.classList.toggle('hide', !m); c.textContent = m ? '🌙 조립 야근 ' + m + '분 (전체)' : ''; };
    api('asmOt', { date: r.date }).then(x => asmShow(x.min)).catch(() => { });
    if ($('#ddasm')) $('#ddasm').onclick = () => asmModal(r.today || r.date, m => asmShow(m), r.date);
    if (S._openAfter) { const k = S._openAfter; S._openAfter = null; if (k === 'asg' && !staff && !isRO()) setTimeout(() => ddAsgModal(r, D), 50); }
    $('#ddxl').onclick = () => ddExcel(r, ddModel(r));
    // v28.18 : 이름 = 사람 카드 (특이사항은 카드 안) · [일일] = 그날 입력 화면 바로
    $$('[data-nt]').forEach(x => (x.onclick = e => {
      const p = D.P.find(q => q.name === x.dataset.nt); if (!p) return;
      if (e.target.closest('[data-d1]')) { e.stopPropagation(); return openUser({ id: p.uid, name: p.name, group: p.grp, role: '일반' }, 'day', r.date); }
      if (e.target.closest('[data-oth]')) { e.stopPropagation(); return othRemote({ id: p.uid, name: p.name }, r.date, () => renderDash()); }
      personCard({ id: p.uid, name: p.name, group: p.grp, date: r.date, day: true });
    }));
  }
  // ---- 라인 총량
  function ddLineModal(r, D) {
    const l = r.line || {}, n = D.P.filter(p => p.grp === '라인' && !p.off && !p.task && !['매니저', '팀장'].includes(p.title)).length;
    const v = x => x == null ? '' : x;
    modal(`<h3>${gdot('라인')} 실적 총량 <span class="chip">${dLabel(r.date)}</span></h3>
      <div class="fld"><label>환산 수량 (총량)</label><input id="lc" inputmode="decimal" value="${v(l.conv)}"></div>
      <div class="row" style="gap:8px"><div class="fld" style="flex:1"><label>상단</label><input id="lt" inputmode="decimal" value="${v(l.top)}"></div><div class="fld" style="flex:1"><label>하단</label><input id="lb" inputmode="decimal" value="${v(l.bottom)}"></div><div class="fld" style="flex:1"><label>조립 수량</label><input id="lq" inputmode="decimal" value="${v(l.qty)}"></div></div>
      <div class="note" id="lnote"></div>
      <div class="acts">${r.line ? '<button class="danger" data-del style="margin-right:auto">지우기</button>' : ''}<button data-n>닫기</button><button class="primary" data-y>저장</button></div>`, (bg, close) => {
      const upd = () => { const c = +$('#lc', bg).value || 0, q = +$('#lq', bg).value || 0; $('#lnote', bg).innerHTML = `그날 출근한 라인 인원 <b>${n}명</b>에게 똑같이 나눔 → 1인 환산 <b>${n ? f1d(c / n) : '-'}</b> · 수량 <b>${n ? f1d(q / n) : '-'}</b><br>(휴무 · 업무지원 · 매니저 제외 · 대시보드 표시용 — 월 업무현황 · 월말데이터는 각자 입력한 자료)`; };
      ['#lc', '#lq'].forEach(s => ($(s, bg).oninput = upd)); upd();
      $('[data-n]', bg).onclick = close;
      const save = async o => { try { await api('ddLine', Object.assign({ date: r.date }, o)); close(); toast('라인 총량을 저장했습니다'); renderDash(); } catch (e) { toast(e.message, true); } };
      $('[data-y]', bg).onclick = () => save({ conv: $('#lc', bg).value, top: $('#lt', bg).value, bottom: $('#lb', bg).value, qty: $('#lq', bg).value });
      if ($('[data-del]', bg)) $('[data-del]', bg).onclick = () => save({ conv: '', top: '', bottom: '', qty: '' });
    }, 'md');
  }
  // v28.17 : 조립 야근 (관리자) — 날짜별로 정하면 휴무 빼고 전체에 자동 (이미 입력한 사람도 바로 바뀜)
  async function asmModal(date, after, shown) {
    let cur = null; try { cur = (await api('asmOt', { date })).min; } catch (e) { }
    const opts = [30, 60, 90, 120, 150, 180];
    // v36.95 : 버튼·직접 입력 = 실제 야근 시간. 60분 이상이면 식사 10분을 빼고 저장 (21:00까지 90분 → 80분). 저장값을 다시 열면 실제 시간으로 보여 줌
    const asmNet = m => m >= 60 ? m - 10 : m, asmGross = v => v == null ? null : v >= 50 ? v + 10 : v, curG = asmGross(cur), endT = m => { const t = 1170 + m; return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
    modal(`<h3>🌙 조립 야근 <input type="date" id="asmDt" class="dtchip" value="${date}" max="${S.today}" title="다른 날짜로 바꾸기"> <span class="chip ${date === S.today ? 'open' : 'closed'}">${date === S.today ? '오늘' : dLabel(date) + ' · 오늘 아님'}</span></h3>
      <div class="muted" style="margin:-4px 0 12px;line-height:1.6">조립팀 전체가 야근한 시간 · <b>휴무(하루 연차 · 병가 · 경조) 빼고 전체</b>에 들어갑니다 (반차 포함)<br>이미 입력한 사람도 바로 바뀌고, 사원은 이 칸을 고칠 수 없습니다 (매니저만 개별 수정)<br><b>60분 이상은 식사 10분을 빼고 저장</b>합니다 (예: 21:00까지 90분 → 80분)</div>
      <div class="asmo">${opts.map(m => `<button data-m="${m}" class="${curG === m ? 'on' : ''}">~${endT(m)}<small>${m}분 · 저장 ${asmNet(m)}분</small></button>`).join('')}</div>
      <div class="fld" style="margin-top:12px"><label>직접 입력 (실제 야근 분)</label><input id="asmIn" inputmode="numeric" value="${curG || ''}" placeholder="예) 45" style="width:120px"> <span id="asmNetT" class="muted" style="margin-left:8px"></span></div>
      <div class="acts">${cur ? '<button class="danger" data-off style="margin-right:auto">설정 풀기 (0분)</button>' : ''}<button data-c>취소</button><button class="primary" data-ok>저장</button></div>`, (bg, close) => {
      const inp = $('#asmIn', bg), netT = () => { const g = parseInt(String(inp.value).replace(/\D/g, ''), 10); $('#asmNetT', bg).textContent = g > 0 ? `→ 저장 ${asmNet(g)}분${g >= 60 ? ' (식사 10분 제외)' : ''}` : ''; };
      inp.oninput = () => { netT(); const g = parseInt(String(inp.value).replace(/\D/g, ''), 10); $$('[data-m]', bg).forEach(x => x.classList.toggle('on', +x.dataset.m === g)); }; netT();
      $$('[data-m]', bg).forEach(b => (b.onclick = () => { inp.value = b.dataset.m; netT(); $$('[data-m]', bg).forEach(x => x.classList.toggle('on', x === b)); }));
      $('[data-c]', bg).onclick = close;
      $('#asmDt', bg).onchange = e => { const v = e.target.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v === date) return; close(); asmModal(v > S.today ? S.today : v, after, shown); };   // v28.21
      const save = async (m, g) => {
        try { const x = await api('asmOt', { date, min: m }); close(); S.pc = {}; toast(m ? `조립 야근 ${g && g !== m ? g + '분 → 식사 10분 빼고 ' : ''}${m}분 저장 · 이미 입력한 ${x.changed}명 바로 반영` : `조립 야근 설정을 풀었습니다 (${x.changed}명 0분)`); after && (!shown || shown === date) && after(x.min); }
        catch (e) { toast(e.message, true); }
      };
      if ($('[data-off]', bg)) $('[data-off]', bg).onclick = async () => { if (await confirmBox(`${dLabel(date)} 조립 야근을 <b>0분</b>으로 되돌릴까요?<br>이미 입력한 사람도 모두 0분이 됩니다.`, '되돌리기')) save(0); };
      $('[data-ok]', bg).onclick = () => { const g = parseInt(String(inp.value).replace(/\D/g, ''), 10); if (!(g > 0) || g > 720) return toast('1 ~ 720분 사이로 넣으세요', true); save(asmNet(g), g); };
    });
  }
  // ---- 업무배정 · 휴무 입력
  function ddAsgModal(r, D) {
    const cur = {}; (r.asg || []).forEach(a => (cur[a.name] = a.task));
    const sel = new Set(); let q = '', dirty = false;
    const P = D.P.filter(p => p.grp !== '팀장'), tasks = (r.tasks || []).slice();
    const offs = (r.offsAll || []).filter(o => o.d2 >= r.date), FX = Object.assign({}, r.fixed || {});     // v28.18 : 고정 인원
    const pend = [];                                                       // v28.21 : 병가 · 경조도 [저장] 때 함께 저장
    modal(`<div class="dhd"><div><h3>업무배정 · 휴무 입력 <input type="date" id="adt" class="dtchip" value="${r.date}" max="${r.today || S.today}" title="다른 날짜로 바꾸기"> <span class="chip ${r.date === (r.today || S.today) ? 'open' : 'closed'}">${r.date === (r.today || S.today) ? '오늘' : dLabel(r.date) + ' · 오늘 아님'}</span></h3></div>
        ${isAdm() ? '<button id="atk" class="admbtn">⚙ 항목 편집</button>' : ''}<button id="aprev" ${r.prevAsg && r.prevAsg.length ? '' : 'disabled'} title="${r.prevAsgDate ? dLabel(r.prevAsgDate) + ' 배정' : ''}">전날 배정 불러오기${r.prevAsgDate ? ' (' + dLabel(r.prevAsgDate) + ')' : ''}</button><button data-n>닫기</button></div>
      <div class="asgb"><div class="asgpick"><input id="aq" placeholder="이름 검색 (예: 김동)" autocomplete="off">
          <div class="muted" style="font-size:12px;margin:6px 0 8px">① 이름 선택(여러 명 가능) → ② 업무 클릭 · 초록 = 배정 · 흐림 = 휴무</div><div id="apk"></div></div>
        <div class="asgr"><div class="asgsel" id="asel"></div>
          <div class="asgt">업무 배정</div><div class="asgtb">${tasks.map((t, i) => `<button data-tk="${i}">${esc(t)}</button>`).join('')}<button data-tk="-1" class="un">↩ 배정 빼기</button><button id="afx" class="fxb" title="고른 사람을 지금 업무로 매일 자동 배정 (다시 누르면 풀기)">📌 고정 배정</button></div>
          <div class="asgt">휴무 입력 <small>(연차 · 반차 · 대체는 연차 · 토요에서 자동 · 육아는 인원 관리 상태)</small></div>
          <div class="asgtb"><button data-off="병가" class="lvb">🩺 병가</button><button data-off="경조" class="ckb">🎗 경조</button></div>
          <div class="asgt">배정 현황</div><div id="acur"></div>
          <div class="asgt">휴무 <small>(연차 · 반차 · 대체휴무 = 연차 달력에서 자동)</small></div><div id="aoff"></div></div></div>
      <div class="acts"><span class="muted" style="margin-right:auto;font-size:12px">${r.asgAt ? '마지막 수정 ' + esc(r.asgAt) : '관리자 · 매니저 모두 입력'}</span><button data-n>취소</button><button class="primary" data-y>저장</button></div>`, (bg, close) => {
      const N = n => (P.find(p => p.name === n) || {});
      const draw = () => {
        const k = normName(q);
        $('#apk', bg).innerHTML = D.G.map(x => x.g).map(g => { const L = D.G.find(x => x.g === g).L.filter(p => !k || p.name.includes(k) || p.disp.includes(q.trim())); if (!L.length) return '';
          return `<div class="apg"><div class="h">${gdot(g)}</div>${L.map(p => `<span class="apb ${sel.has(p.name) ? 'sel' : p.off ? 'off k' + (DD_OFFCLS[p.off] || 'lv') : cur[p.name] ? 'has' : ''}" data-p="${esc(p.name)}" title="${p.off ? p.off + ' (연차 · 토요에서 자동)' : cur[p.name] || ''}${FX[p.name] ? ' · 📌 고정 ' + FX[p.name] : ''}">${FX[p.name] ? '📌' : ''}${esc(p.disp)}${p.off ? `<i>${esc(p.off)}</i>` : p.half ? '<i>반차</i>' : ''}</span>`).join('')}</div>`; }).join('') || '<div class="muted">없음</div>';
        $('#asel', bg).innerHTML = sel.size ? `선택 <b>${sel.size}명</b> : ${[...sel].map(n => esc(N(n).disp || n)).join(' · ')} <a href="#" id="aclr">선택 해제</a>` : '<span class="muted">왼쪽에서 이름을 고르세요</span>';
        const used = tasks.concat([...new Set(Object.values(cur))].filter(t => !tasks.includes(t)));
        $('#acur', bg).innerHTML = used.map(t => { const ns = Object.keys(cur).filter(n => cur[n] === t);
          return `<div class="act"><b>${esc(t)}</b> <span class="muted">${ns.length}명</span>${tasks.includes(t) ? '' : ' <span class="muted">(지금은 없는 항목)</span>'}<div>${ns.map(n => `<span class="ddpn">${gdot(N(n).grp || '').replace(/>[^<]*$/, '>')}${esc(N(n).disp || n)}<b class="x" data-rm="${esc(n)}">✕</b></span>`).join('') || '<span class="muted" style="font-size:12px">없음</span>'}</div></div>`; }).join('')
          + ['병가', '경조'].map(kd => { const L = offs.filter(o => o.kind === kd);
            return `<div class="act"><b>${kd}</b> <span class="muted">${L.length}명${L.some(o => o.pending) ? ' · <b style="color:#b45309">[저장]을 눌러야 반영</b>' : ''}</span><div>${L.map(o => `<span class="ddpn">${gdot(N(normName(o.name)).grp || '').replace(/>[^<]*$/, '>')}${esc(N(normName(o.name)).disp || o.name)} <small class="muted">${o.d1 === o.d2 ? dLabel(o.d1) : dLabel(o.d1) + '~' + dLabel(o.d2)}${o.pending ? ' · 저장 전' : ''}</small>${o.pending ? `<b class="x" data-rp="${pend.indexOf(o)}">✕</b>` : `<b class="x" data-ro="${o.id}">✕</b>`}</span>`).join('') || '<span class="muted" style="font-size:12px">없음</span>'}</div></div>`; }).join('');
        $$('[data-p]', bg).forEach(x => (x.onclick = () => { const n = x.dataset.p; sel.has(n) ? sel.delete(n) : sel.add(n); draw(); }));
        if ($('#aclr', bg)) $('#aclr', bg).onclick = e => { e.preventDefault(); sel.clear(); draw(); };
        $$('[data-rm]', bg).forEach(x => (x.onclick = () => { delete cur[x.dataset.rm]; dirty = true; draw(); }));
        $$('[data-rp]', bg).forEach(x => (x.onclick = () => { const o = pend[+x.dataset.rp]; if (!o) return; pend.splice(pend.indexOf(o), 1); offs.splice(offs.indexOf(o), 1); const p = N(o.name); if (p.off === o.kind && !offs.some(z => z !== o && normName(z.name) === p.name && z.d1 <= r.date && z.d2 >= r.date)) p.off = p._off0 || ''; dirty = pend.length > 0 || dirty; draw(); offDraw(); }));
        $$('[data-ro]', bg).forEach(x => (x.onclick = async () => {
          if (!(await confirmBox('이 ' + (offs.find(o => o.id === x.dataset.ro) || {}).kind + ' 기록을 지울까요?', '지우기'))) return;
          try { await api('ddOff', { op: 'del', id: x.dataset.ro }); const i = offs.findIndex(o => o.id === x.dataset.ro); if (i >= 0) offs.splice(i, 1); P.forEach(p => { if (!offs.some(o => normName(o.name) === p.name) && (p.off === '병가' || p.off === '경조') && p.status !== '병가') p.off = ''; }); draw(); toast('지웠습니다'); } catch (e) { toast(e.message, true); }
        }));
      };
      const offDraw = () => { const L = P.filter(p => p.off || p.half), by = {}; L.forEach(p => { const k = p.off || '반차'; (by[k] = by[k] || []).push(p); });
        $('#aoff', bg).innerHTML = Object.keys(by).map(k => `<div class="act"><b>${esc(k)}</b> <span class="muted">${by[k].length}명</span><div>${by[k].map(p => `<span class="ddpn">${gdot(p.grp).replace(/>[^<]*$/, '>')}${esc(p.disp)}</span>`).join('')}</div></div>`).join('') || '<div class="muted">없음</div>'; };
      offDraw();
      $('#afx', bg).onclick = async () => {
        if (!sel.size) return toast('먼저 이름을 고르세요 (업무를 정한 뒤 📌)', true);
        const names = [...sel], set = {}, none = names.filter(n => !cur[n] && !FX[n]);
        if (none.length) return toast('먼저 업무를 정한 뒤 고정하세요 : ' + none.map(n => N(n).disp || n).join(', '), true);
        names.forEach(n => (set[n] = FX[n] && FX[n] === cur[n] ? '' : (cur[n] || '')));
        try { const x = await api('asgFixed', { set }); Object.keys(FX).forEach(k => delete FX[k]); Object.assign(FX, x.fixed || {}); r.fixed = x.fixed; sel.clear(); draw();
          toast(names.map(n => (N(n).disp || n) + (set[n] ? ' 📌 ' + set[n] : ' 고정 풀림')).join(' · ')); } catch (e) { toast(e.message, true); }
      };
      $('#aq', bg).oninput = e => { if (e.isComposing) return; q = e.target.value; draw(); };
      $('#aq', bg).addEventListener('compositionend', e => { q = e.target.value; draw(); });
      $$('[data-tk]', bg).forEach(b => (b.onclick = () => {
        if (!sel.size) return toast('먼저 이름을 고르세요', true);
        const t = +b.dataset.tk; sel.forEach(n => { if (t < 0) delete cur[n]; else cur[n] = tasks[t]; });
        const offSel = [...sel].filter(n => N(n).off); if (t >= 0 && offSel.length) toast('휴무인 사람이 있습니다 : ' + offSel.map(n => N(n).disp).join(', '), true);
        sel.clear(); dirty = true; draw();
      }));
      $$('[data-off]', bg).forEach(b => (b.onclick = () => {
        if (!sel.size) return toast('먼저 이름을 고르세요', true);
        const kd = b.dataset.off, names = [...sel];
        modal(`<h3>${kd} 입력</h3><div class="muted" style="margin-bottom:8px">${names.map(n => esc(N(n).disp)).join(', ')}</div>
          <div class="row" style="gap:8px"><div class="fld" style="flex:1"><label>시작일</label><input type="date" id="o1" value="${r.date}"></div><div class="fld" style="flex:1"><label>종료일 (하루면 그대로)</label><input type="date" id="o2" value="${r.date}"></div></div>
          <div class="acts"><button data-c>취소</button><button class="primary" data-s>저장</button></div>`, (bg2, close2) => {
          $('[data-c]', bg2).onclick = close2;
          $('[data-s]', bg2).onclick = async () => {
            const d1 = $('#o1', bg2).value, d2 = $('#o2', bg2).value || d1, fails = [];
            if (!/^\d{4}-\d{2}-\d{2}$/.test(d1) || d2 < d1) return toast('날짜를 확인하세요', true);
            names.forEach(n => { const o = { id: '', name: n, kind: kd, d1, d2, pending: true }; pend.push(o); offs.push(o); const p = N(n); if (d1 <= r.date && d2 >= r.date) { if (p._off0 == null) p._off0 = p.off || ''; p.off = kd; } });
            close2(); sel.clear(); dirty = true; draw(); offDraw(); toast(kd + ' ' + names.length + '명 추가 — 아래 [저장]을 눌러야 저장됩니다');
          };
        }, 'md');
      }));
      $('#aprev', bg).onclick = async () => {
        if (Object.keys(cur).length && !(await confirmBox('지금 배정을 ' + dLabel(r.prevAsgDate) + ' 배정으로 바꿀까요?<br><span class="muted">휴무인 사람은 빼고 불러옵니다.</span>', '불러오기'))) return;
        Object.keys(cur).forEach(k => delete cur[k]); let skip = 0;
        (r.prevAsg || []).forEach(a => { if (N(a.name).off) skip++; else if (N(a.name).name) cur[a.name] = a.task; });
        dirty = true; draw(); toast('불러왔습니다' + (skip ? ' · 휴무 ' + skip + '명 제외' : '') + ' — [저장]을 눌러야 반영됩니다');
      };
      if ($('#atk', bg)) $('#atk', bg).onclick = () => ddTaskEdit(r, D, t => { tasks.length = 0; t.forEach(x => tasks.push(x)); close(); ddAsgModal(Object.assign(r, { tasks: t, asg: Object.keys(cur).map(n => ({ name: n, task: cur[n] })) }), D); });
      $('#adt', bg).onchange = async e => {                                // v28.21 : 다른 날짜 배정
        const v = e.target.value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v === r.date) return;
        if (!(await bg._guard())) { e.target.value = r.date; return; }
        close(); S.ddDate = v > (r.today || S.today) ? (r.today || S.today) : v; S._openAfter = 'asg'; renderDash();
      };
      bg._guard = () => dirty ? confirmBox('저장하지 않은 배정이 있습니다. 닫을까요?', '저장 안 하고 닫기', '계속 고치기') : Promise.resolve(true);
      $$('[data-n]', bg).forEach(b => (b.onclick = async () => { if (await bg._guard()) { close(); renderDash(); } }));
      $('[data-y]', bg).onclick = async () => {
        const btn = $('[data-y]', bg); if (btn.disabled) return; btn.disabled = true;
        const body = { date: r.date, asg: Object.keys(cur).map(n => ({ name: n, task: cur[n] })), base: r.asgVer || '' };
        if (pend.length) {                                                   // 병가 · 경조 먼저
          const fails = [];
          for (const o of pend.slice()) { try { await api('ddOff', { kind: o.kind, name: o.name, d1: o.d1, d2: o.d2 }); pend.splice(pend.indexOf(o), 1); o.pending = false; } catch (e) { fails.push((N(o.name).disp || o.name) + ' : ' + e.message); } }
          if (fails.length) { toast(fails.join(' / '), true); btn.disabled = false; draw(); return; }
        }
        try { const x = await api('ddAsgSave', body); close(); toast('업무배정 ' + x.count + '명 저장'); renderDash(); }
        catch (e) {
          if (/^\[충돌\]/.test(e.message) && await confirmBox('<b>' + esc(e.message.replace('[충돌] ', '')) + '</b><br>내가 고친 배정으로 덮어쓸까요?<br><span class="muted">[취소]하면 저장된 배정을 다시 불러옵니다.</span>', '내 배정으로 덮어쓰기')) {
            try { const x = await api('ddAsgSave', Object.assign(body, { force: true })); close(); toast('업무배정 ' + x.count + '명 저장'); renderDash(); return; } catch (e2) { toast(e2.message, true); }
          } else if (/^\[충돌\]/.test(e.message)) { close(); renderDash(); return; }
          else toast(e.message, true);
          btn.disabled = false;
        }
      };
      draw(); $('#aq', bg).focus();
    }, 'wide xw');
  }
  // ---- 업무배정 항목 편집 (관리자)
  function ddTaskEdit(r, D, done) {
    const T = (r.tasks || []).slice(), cnt = t => D.P.filter(p => p.task === t).length;
    modal(`<h3>⚙ 업무배정 항목 편집 <span class="chip" style="background:#fff7ed;color:#b45309">관리자만</span></h3><div id="tl"></div>
      <div class="row" style="gap:6px;margin-top:6px"><input id="tn" placeholder="새 항목 이름 (예: 수리 지원)" maxlength="40" style="flex:1"><button class="primary" id="ta">＋ 추가</button></div>
      <div class="note">▲▼ 순서 변경 · 이름을 바꿔도 지난 배정은 그대로 · 지운 항목은 오늘부터 못 고름</div>
      <div class="acts"><button data-c>취소</button><button class="primary" data-s>저장</button></div>`, (bg, close) => {
      const draw = () => {
        $('#tl', bg).innerHTML = T.map((t, i) => `<div class="tkr"><button class="sm" data-up="${i}" ${i ? '' : 'disabled'}>▲</button><button class="sm" data-dn="${i}" ${i < T.length - 1 ? '' : 'disabled'}>▼</button><input data-i="${i}" value="${esc(t)}" maxlength="40"><span class="muted">${cnt(t)}명</span><button class="sm" data-x="${i}">✕</button></div>`).join('');
        $$('[data-i]', bg).forEach(x => (x.oninput = () => (T[+x.dataset.i] = x.value)));
        $$('[data-up]', bg).forEach(x => (x.onclick = () => { const i = +x.dataset.up; [T[i - 1], T[i]] = [T[i], T[i - 1]]; draw(); }));
        $$('[data-dn]', bg).forEach(x => (x.onclick = () => { const i = +x.dataset.dn; [T[i + 1], T[i]] = [T[i], T[i + 1]]; draw(); }));
        $$('[data-x]', bg).forEach(x => (x.onclick = () => { T.splice(+x.dataset.x, 1); draw(); }));
      };
      $('#ta', bg).onclick = () => { const v = $('#tn', bg).value.trim(); if (!v) return; if (T.includes(v)) return toast('같은 이름이 있습니다', true); T.push(v); $('#tn', bg).value = ''; draw(); };
      $('[data-c]', bg).onclick = close;
      $('[data-s]', bg).onclick = async () => { try { const x = await api('ddTasks', { tasks: T.map(t => t.trim()) }); close(); toast('업무배정 항목을 저장했습니다'); done(x.tasks); } catch (e) { toast(e.message, true); } };
      draw();
    }, 'md');
  }
  // ---- 일일 업무데이터 엑셀 (웹 모양 · 이름 칸 메모 · 특이사항 시트)
  async function ddExcel(r, D) {
    const btn = $('#ddxl'); if (btn) btn.disabled = true;
    try {
      const EJ = await loadLib('ExcelJS', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
      const hx = c => c.replace('#', '').toUpperCase(), GC = g => hx(gcol(g));
      const tint = (hex, a) => { const n = parseInt(hex, 16), m = c => Math.round(c + (255 - c) * (1 - a)).toString(16).padStart(2, '0'); return (m(n >> 16) + m(n >> 8 & 255) + m(n & 255)).toUpperCase(); };
      const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c } }), F = '맑은 고딕', thin = { style: 'thin', color: { argb: 'FFE3E7EE' } };
      const wb = new EJ.Workbook(), ws = wb.addWorksheet('일일현황', { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .3, right: .3, top: .4, bottom: .4, header: .2, footer: .2 } } });
      const W = []; for (let k = 0; k < 4; k++) { W.push(9, 18, 7, 6); if (k < 3) W.push(2); } ws.columns = W.map(w => ({ width: w }));
      const cell = (y, x) => ws.getCell(y, x), mrg = (a, b, c, d) => ws.mergeCells(a, b, c, d);
      const put = (y, x, v, st = {}) => { const c = cell(y, x); c.value = v; c.font = { name: F, size: st.size || 10, bold: !!st.bold, color: { argb: 'FF' + (st.color || '1D2430') } }; if (st.fill) c.fill = fill(st.fill); c.alignment = { vertical: 'middle', horizontal: st.al || 'left', wrapText: !!st.wrap }; if (st.nf) c.numFmt = st.nf; return c; };
      const dd = r.date, wd = C.WD[new Date(dd + 'T00:00:00').getDay()];
      let y = 1;
      put(y, 1, `조립팀 일일 업무 현황   ·   ${dd.slice(0, 4)}년 ${+dd.slice(5, 7)}월 ${+dd.slice(8)}일 (${wd})`, { size: 16, bold: true }); mrg(y, 1, y, 19); ws.getRow(y).height = 30; y++;
      put(y, 1, '환산 = 하루 평가값 · 빨간 삼각형 = 특이사항 메모', { size: 9, color: '8A95A3' }); mrg(y, 1, y, 19); y += 2;
      const K = [['출근', `${D.total - D.off.length} / ${D.total}명`, `조립 ${D.work.length} · 지원 ${D.sup.length} · 휴무 ${D.off.length} · 미입력 ${D.none.length} · 입력 완료·실적 0 ${D.zero.length}명`],
        ['조립 실적', `${f1d(D.sumV)} 환산`, `조립 ${D.sumQ}대${D.sumBan ? ' · 반조 ' + D.sumBan : ''} · 출고 ${D.sumShip} · 제조 ${D.sumMQ}`], ['평균 환산', D.work.length ? f1d(D.sumV / D.work.length) : '-', D.tgAvg ? '평균 목표 ' + f1d(D.tgAvg) : ''],
        ['목표 달성', `${D.hit} / ${D.tw.length}명`, D.tw.length ? '달성률 ' + Math.round(D.hit / D.tw.length * 100) + '%' : ''], ['확인 필요', `${D.none.length + D.asgOff.length}건`, D.none.length ? '미입력 ' + D.none.map(p => p.disp).join(', ') : '미입력 없음']];
      [[1, 4], [5, 9], [10, 14], [15, 17], [18, 19]].forEach(([a, b], i) => { const [l, v, s] = K[i];
        put(y, a, l, { size: 9, bold: true, color: '5F6B7A', fill: 'F7F9FC' }); mrg(y, a, y, b);
        put(y + 1, a, v, { size: 18, bold: true, color: i === 4 && (D.none.length + D.asgOff.length) ? 'B45309' : '1D2430', fill: 'F7F9FC' }); mrg(y + 1, a, y + 1, b);
        put(y + 2, a, s, { size: 9, color: '5F6B7A', fill: 'F7F9FC', wrap: true }); mrg(y + 2, a, y + 2, b);
        for (let yy = y; yy <= y + 2; yy++) for (let x = a; x <= b; x++) cell(yy, x).border = { top: yy === y ? thin : undefined, bottom: yy === y + 2 ? thin : undefined, left: x === a ? thin : undefined, right: x === b ? thin : undefined }; });
      ws.getRow(y + 1).height = 28; ws.getRow(y + 2).height = 26; y += 4;
      const top = y;
      put(y, 1, '그룹별 평균 환산', { size: 12, bold: true }); mrg(y, 1, y, 9); y++;
      ['그룹', '평균 환산', '', '평균 목표', '수량', '인원', '지원'].forEach((t, i) => put(y, [1, 2, 3, 4, 6, 7, 8][i], t, { size: 9, bold: true, color: '5F6B7A', fill: 'EEF1F5', al: i ? 'center' : 'left' }));
      mrg(y, 2, y, 3); for (let x = 1; x <= 9; x++) if (!cell(y, x).fill) cell(y, x).fill = fill('EEF1F5'); y++;
      const g0 = y;
      D.G.forEach(x => { put(y, 1, '● ' + x.g, { bold: true, color: GC(x.g) }); put(y, 2, x.avg == null ? '-' : Math.round(x.avg * 10) / 10, { bold: true, al: 'right', nf: '0.0' }); mrg(y, 2, y, 3);
        put(y, 4, x.tg == null ? '-' : Math.round(x.tg * 10) / 10, { al: 'center', nf: '0.0', color: '5F6B7A' }); put(y, 6, x.q, { al: 'center' }); put(y, 7, x.w, { al: 'center' }); put(y, 8, x.sup || '', { al: 'center', color: '1E7A3C' });
        for (let c = 1; c <= 9; c++) cell(y, c).border = { bottom: thin }; y++; });
      if (y > g0) ws.addConditionalFormatting({ ref: `B${g0}:B${y - 1}`, rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 20 }], color: { argb: 'FF7FA6E0' }, gradient: false }] });
      let yy = top; put(yy, 11, '휴무 · 업무배정', { size: 12, bold: true }); mrg(yy, 11, yy, 19); yy++;
      const box = (label, names, bg, fg) => { put(yy, 11, label, { bold: true, color: fg, fill: bg }); mrg(yy, 11, yy, 13); put(yy, 14, names.length + '명', { bold: true, al: 'center', color: fg, fill: bg });
        put(yy, 15, names.join(', ') || '-', { size: 9.5, wrap: true }); mrg(yy, 15, yy, 19); ws.getRow(yy).height = Math.max(18, Math.ceil(names.join(', ').length / 34) * 15); for (let c = 11; c <= 19; c++) cell(yy, c).border = { bottom: thin }; yy++; };
      ['연차', '병가', '경조', '대체', '육아', '훈련', ...(Array.isArray(r.satDuty)?['토요 미배정']:[])].forEach(k => { const L = D.off.filter(p => p.off === k); if (L.length || k !== '훈련') box(k, L.map(p => p.disp), 'FDECEC', 'C62828'); });
      const tl = (r.tasks || []).concat([...new Set(D.sup.map(p => p.task))].filter(t => !(r.tasks || []).includes(t)));
      tl.forEach(t => { const L = D.sup.filter(p => p.task === t); if (L.length) box(t, L.map(p => p.disp), 'E6F4EA', '1E7A3C'); });
      y = Math.max(y, yy) + 1;
      put(y, 1, '그룹별 인원', { size: 12, bold: true }); put(y, 6, '막대 = 환산 (0~20) · 파랑 글자 = 목표 달성 · 주황 = 미달', { size: 9, color: '8A95A3' }); mrg(y, 6, y, 19); y += 2;
      const NT = {}; (r.notes || []).forEach(n => (NT[normName(n.name)] = n));
      for (let i = 0; i < D.G.length; i += 4) {
        let hmax = 0;
        D.G.slice(i, i + 4).forEach((x, k) => { const c0 = k * 5 + 1; let yy2 = y;
          put(yy2, c0, `${x.g}   ${x.mg || ''}`, { bold: true, size: 11, color: 'FFFFFF', fill: GC(x.g) }); mrg(yy2, c0, yy2, c0 + 3); yy2++;
          put(yy2, c0, `출근 ${x.att}/${x.n} · 평균 ${f1d(x.avg)} · 수량 ${x.q}`, { size: 9, color: '374151', fill: tint(GC(x.g), .12) }); mrg(yy2, c0, yy2, c0 + 3); yy2++;
          ['이름', '환산', '목표', '수량'].forEach((t, j) => put(yy2, c0 + j, t, { size: 8.5, bold: true, color: '8A95A3', al: j ? 'center' : 'left' })); yy2++;
          const y1 = yy2;
          x.L.forEach(p => {
            const nc = put(yy2, c0, p.disp + (p.title === '파트장' ? ' (장)' : '') + (p.half ? ' ½' : ''), { bold: true, size: 9.5 });
            const n = NT[p.name]; if (n) nc.note = { texts: [{ font: { bold: true, size: 9, name: F }, text: (n.reason || '') + '\n' }, { font: { size: 9, name: F }, text: (n.feedback || '') + (n.by ? '\n- ' + n.by : '') }] };
            if (p.kind === 'work') { put(yy2, c0 + 1, Math.round(p.v * 10) / 10, { bold: true, al: 'right', nf: '0.0', color: p.target && p.v < p.target ? 'B45309' : '1F5FBF' }); put(yy2, c0 + 2, p.target || '', { al: 'center', color: '8A95A3', size: 9 }); put(yy2, c0 + 3, p.q || '', { al: 'center', size: 9 }); }
            else { const [t, bg, fg] = p.kind === 'off' ? [p.off, p.off === '경조' ? 'F1E8FB' : ['육아', '대체', '훈련'].includes(p.off) ? 'ECEFF3' : 'FDECEC', p.off === '경조' ? '6D28D9' : ['육아', '대체', '훈련'].includes(p.off) ? '5F6B7A' : 'C62828']
                : p.kind === 'sup' ? [p.task, 'E6F4EA', '1E7A3C'] : p.kind === 'mgr' ? [p.title, 'ECEFF3', '5F6B7A'] : p.kind === 'zero' ? ['실적 없음', 'ECEFF3', '5F6B7A'] : ['미입력', 'FFF3A3', '6B5800'];
              put(yy2, c0 + 1, t, { size: 9, bold: true, color: fg, fill: bg, al: 'center' }); mrg(yy2, c0 + 1, yy2, c0 + 3); }
            for (let c = c0; c <= c0 + 3; c++) cell(yy2, c).border = { bottom: { style: 'hair', color: { argb: 'FFE3E7EE' } }, left: c === c0 ? { style: 'medium', color: { argb: 'FF' + GC(x.g) } } : undefined };
            yy2++; });
          if (yy2 > y1) ws.addConditionalFormatting({ ref: `${ws.getColumn(c0 + 1).letter}${y1}:${ws.getColumn(c0 + 1).letter}${yy2 - 1}`, rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 20 }], color: { argb: 'FF' + tint(GC(x.g), .45) }, gradient: false }] });
          hmax = Math.max(hmax, yy2 - y); });
        y += hmax + 1;
      }
      const ns = wb.addWorksheet('특이사항', { views: [{ showGridLines: false }] }); ns.columns = [{ width: 10 }, { width: 12 }, { width: 40 }, { width: 80 }, { width: 16 }];
      ['그룹', '이름', '사유', '피드백', '작성'].forEach((t, i) => { const c = ns.getCell(1, i + 1); c.value = t; c.font = { name: F, bold: true }; c.fill = fill('EEF1F5'); });
      (r.notes || []).forEach((n, i) => { const p = D.P.find(q => q.name === normName(n.name)) || {};
        [p.grp || '', p.disp || n.name, n.reason, n.feedback, (n.by || '') + ' ' + (n.at || '')].forEach((v, j) => { const c = ns.getCell(i + 2, j + 1); c.value = v; c.font = { name: F, size: 10, color: j === 0 ? { argb: 'FF' + GC(p.grp || '') } : undefined }; c.alignment = { wrapText: true, vertical: 'top' }; }); });
      const buf = await wb.xlsx.writeBuffer();
      saveBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `일일업무데이터_${dd}.xlsx`);
    } catch (e) { toast('엑셀 만들기 실패 : ' + e.message, true); }
    finally { if (btn) btn.disabled = false; }
  }

