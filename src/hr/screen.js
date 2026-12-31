/* 월말데이터 — 업무데이터 사이트 안의 메뉴 (관리자 · 담당 매니저) */
(function () {
  let A = null;
  const H = window.HRC, num = H.num;
  const $ = s => document.querySelector(s);
  const esc = v => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f1 = (v, d = 1) => { const n = num(v); return n === null ? '-' : (Math.round(n * 10 ** d) / 10 ** d).toString(); };
  const fixedAvg = v => { const n=num(v); return n===null?'-':n.toFixed(2); };
  const pct = v => { const n = num(v); return n === null ? '-' : (n * 100).toFixed(1) + '%'; };
  const rcl = v => { if (v === null || v === undefined || !isFinite(v)) return ''; const g = A.goalOf(ST.month), p = Math.round(v * 1000) / 10; return p >= g.ok ? 'hr-hi' : p >= g.warn ? 'hr-md' : 'hr-lo'; };   // v37.29 : 달성률 색 = 업무현황과 같은 달성 기준
  const dash = v => (v === null || v === undefined || v === '') ? '-' : esc(v);
  const ymLab = m => m ? m.slice(0, 4) + '년 ' + (+m.slice(5)) + '월' : '';
  const toast = (m, e) => A.toast(m, !!e);
  const ST = { tab: null, month: null, part: null, data: null, sel: null, dirty: false, timer: null, meta: null, synced: {} };
  let META = null, CFG = null;
  const hrMonths = () => [...new Set([...(META?.months || []), ...A.S.periods.map(p=>p.ym)])].sort().reverse();
  const hrDefaultMonth = () => A.curPeriod()?.ym || hrMonths()[0];
  const admin = () => !!(META && META.admin);
  const ro = () => !!(META && META.ro);                                 // v28 : 보기 전용 관리자 (팀장님)
  const slim = () => !!document.querySelector('.czn') && window.innerWidth > 700;   // v37.89 : PC 는 큰 제목을 빼고 한 줄로 (팀장 보기 · 휴대폰은 그대로)
  const superA = () => !!(META && META.superAdmin && !META.ro);

  function init(app) { A = app; window.addEventListener('beforeunload', e => { if (ST.dirty || ST.orderDirty) { e.preventDefault(); e.returnValue = ''; } }); }

  // 엑셀 라이브러리는 월말데이터에서 쓸 때만 불러옴
  const LIBS = { XLSX: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', ExcelJS: 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js' };
  function loadLib(k) {
    if (window[k]) return Promise.resolve();
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = LIBS[k]; s.onload = res; s.onerror = () => rej(new Error('엑셀 기능을 불러오지 못했습니다. 인터넷 연결 확인 후 다시 시도하세요')); document.head.appendChild(s); });
  }
  const libs = (...ks) => Promise.all(ks.map(loadLib));

  function busy(on, msg) {
    let b = $('#hrBusy');
    if (on) { if (!b) { b = document.createElement('div'); b.id = 'hrBusy'; b.className = 'hr-busy'; document.body.appendChild(b); } b.textContent = msg || '처리 중…'; }
    else if (b) b.remove();
  }
  function bigModal(html) {
    const o = document.createElement('div'); o.className = 'hr-ov hrw';
    const previousFocus=document.activeElement;
    o.innerHTML = `<div class="hr-modal" role="dialog" aria-modal="true" aria-label="월말데이터 미리보기" tabindex="-1"><button class="x no-print">닫기</button>${html}</div>`;
    const close=()=>{o.remove();if(previousFocus&&previousFocus.isConnected)previousFocus.focus();};
    o.addEventListener('mousedown', e => { if (e.target === o) close(); });
    o.querySelector('.x').onclick = close;
    o.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();return;}if(e.key!=='Tab')return;const nodes=[...o.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(n=>!n.hidden);const first=nodes[0],last=nodes[nodes.length-1];if(!first){e.preventDefault();return;}if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}});
    document.body.appendChild(o);
    o.querySelector('.x').focus();
    return o;
  }

  // ------------------------------------------------------------ 서버
  // 읽기 요청이 끝나기 전에 다른 탭을 누르면 옛 탭 화면이 새 탭을 덮지 않게 (응답을 버림)
  const READS = ['hrAtt', 'hrCfg', 'hrHistory', 'hrLog', 'hrMonth', 'hrRank', 'hrMyAtt', 'listUsers'], NEVER = () => new Promise(() => {});
  const api = (a, b) => {
    const p = A.api(a, b || {}); if (!READS.includes(a)) return p;
    const s = ST.tseq; return p.then(r => (s === ST.tseq ? r : NEVER()), e => (s === ST.tseq ? Promise.reject(e) : NEVER()));
  };
  async function getMonth(month, part, act) {
    const r = await api(act || 'hrMonth', { month, part: part || '' });
    const checks=new Map();
    if(act!=='hrRank' && month==='2026-10' && r.rawSrc && r.rawSrc.src==='web' && A.C){   // v33.42 : 순위표(매니저 포함)는 제조 환산 재확인이 필요 없음
      try{const live=await api('listUsers',{ym:month,hr:1});for(const u of live.users||[]){if(!(u.items||[]).some(it=>it.sum&&it.sum.mfgCalc===1&&it.sum.mf>0))continue;const m=A.C.calcMonth(u.items,u.target,A.minsYm(month));checks.set(String(u.name).replace(/\s/g,''),{average:m.f7,manufacturing:m.mq});}}catch(e){toast('제조 환산 재확인을 하지 못했습니다. SQL 적용 상태를 확인하세요.',1);}
    }
    const b = H.build(r);
    b.list.forEach(x=>{const z=checks.get(String(x.person.name).replace(/\s/g,''));if(z&&x.data.일평균!=null&&Math.abs(z.average-x.data.일평균)>0.0001)x.productionRecheck=z;});
    META = r.meta;
    return { month: r.month, part: r.part, locked: r.locked, items: b.items, list: b.list, order: H.orderRows(r.order, r.list.map(e => e.person)), rawSrc: r.rawSrc };
  }

  // 관리자 : 업무데이터(웹) → 그 달 원본으로 반영 (엑셀로 올린 달은 그대로 둠)
  async function syncWeb(month, force) {
    const p = (A.S.periods || []).find(x => x.ym === month);
    if (!p) return null;                                                // 매니저 : 서버가 담당 파트 인원만 바꿔 넣음
    const r = await api('listUsers', { ym: month, hr: 1 });          // v28.84 : 그 평가월 명단의 소속·담당 기준
    const C = A.C, rows = [], adj = A.adjOn && A.adjOn(month);
    if (adj) { A.S._mcache = A.S._mcache || {}; const k = 'M|' + month, had = k in A.S._mcache, old = A.S._mcache[k]; A.S._mcache[k] = r; try { await A.adjYm(month); } catch (e) { } if (had) A.S._mcache[k] = old; else delete A.S._mcache[k]; }   // v28.84 : 업무 화면 캐시는 원래대로   // v28.52 : 11월 귀속부터 지원 보정 (업무 화면과 같은 값)
    r.users.forEach(u0 => {
      const u = adj ? Object.assign({}, u0, { items: A.adjItems(u0.name, u0.items, p.start, p.end || A.S.today) }) : u0;
      if (!u.items.length) return;
      const m = C.calcMonth(u.items, u.target, A.minsYm(month));
      let qty = 0, conv = 0;
      u.items.forEach(it => { const s = it.sum || {}; qty += C.qtyParts(s).asm; /* v28.24 : 원본 조립수량 = 일반·특수·프리·추천·웍스 (출고·반조·제조 빼고, 업무통계 엑셀과 같게) */ conv += C.sumDay(s, A.minsOf(it.date)).e2; });
      rows.push(H.webRow(u, m, qty, conv, month));
    });
    if (!rows.length) return { count: 0 };
    const x = await api('hrUpload', { month, rows, src: 'web' });
    ST.synced[month] = Date.now(); if (x.meta) META = x.meta;
    return x;
  }
  async function autoSync(month) {
    if (ro() || (META.locks || {})[month]) return;
    if (ST.synced[month] && Date.now() - ST.synced[month] < 10 * 60000) return;
    try {
      const probe = await api('hrMonth', { month, part: admin() ? (META.parts[0] || {}).name || '' : (ST.part || META.myParts[0] || '') });
      const src = probe.rawSrc || {};
      if (src.n && src.src === 'upload') { ST.synced[month] = Date.now(); return; }
      await syncWeb(month);
    } catch (e) { /* 기간이 없거나 자료가 없으면 건너뜀 */ }
  }

  // ------------------------------------------------------------ 틀
  const TABS_ADMIN = [['overview', '현황'], ['eval', '인원별 데이터'], ['att', '근태'], ['activity', '업무·면담 종합'], ['cfg', '기준 · 명단'], ['close', '마감 · 다운로드'], ['log', '수정기록']];
  const TABS_MGR = [['eval', '인원별 데이터'], ['att', '근태'], ['activity', '업무·면담 종합']];   // v29.70 : 점수 · 총평 입력 없음 (보기 전용)
  async function render(main, tab, entering) {
    if (!(await guard())) return;                                   // 같은 메뉴를 다시 눌러도 저장 안 한 점수 확인
    main.innerHTML = '<div class="ph"><h1>데이터 마감</h1></div><div class="muted" style="padding:30px">불러오는 중…</div>';
    const seq = ST.rseq = (ST.rseq || 0) + 1, stale = () => seq !== ST.rseq || A.S.view !== 'hr' || !document.body.contains(main);   // 기다리는 동안 다른 화면으로 옮김
    try { META = await api('hrMeta'); } catch (e) { if (!stale()) main.innerHTML = '<div class="ph"><h1>데이터 마감</h1></div><div class="warn" style="margin:20px">' + esc(e.message) + '</div>'; return; }
    if (stale()) return;
    const month = hrDefaultMonth();
    if (!month) {
      main.innerHTML = '<div class="ph"><h1>데이터 마감</h1></div><div class="warn" style="margin:20px">조회할 귀속월이 없습니다.</div>';
      return;
    }
    if (entering || !hrMonths().includes(ST.month)) {
      ST.month = month;
      ST.sel = null;
    }
    if (!ST.part || !(admin() ? META.parts.some(p => p.name === ST.part) : META.myParts.includes(ST.part))) ST.part = admin() ? (META.parts[0] || {}).name : META.myParts[0];
    { const ld = main.querySelector('.muted'); if (ld) ld.textContent = '업무데이터 반영 중…'; if((tab||ST.tab)!=='activity')await autoSync(ST.month); }   // 탭을 누르기 전에 끝냄 (매니저는 담당 파트만)
    if (stale()) return;
    const tabs = admin() ? TABS_ADMIN.filter(t => !(ro() && ['data', 'cfg'].includes(t[0]))) : TABS_MGR;
    if (tab && tabs.some(t => t[0] === tab)) ST.tab = tab;
    if (!ST.tab || !tabs.some(t => t[0] === ST.tab)) ST.tab = tabs[0][0];
    main.innerHTML = `<div class="ph"><h1>데이터 마감</h1><select id="hrMonth" style="width:auto">${monthOpts()}</select><span class="hrlk"></span>
        <span style="flex:1"></span><span class="muted">${whoTxt()}</span></div>
      <nav class="hrt" id="hrTabs">${tabs.map(([k, t]) => `<button data-hrt="${k}" class="${k === ST.tab ? 'on' : ''}">${t}</button>`).join('')}</nav>
      <div id="hrFilterHost" class="czf-hr-host"></div><div id="hrb" class="pgb hrw"></div>`;
    { const cz = document.querySelector('.czn'), nv = $('#hrTabs'); if (cz && nv) { nv.classList.add('top'); cz.replaceChildren(nv); nv.querySelectorAll('button').forEach(x => { const t = x.firstChild; if (t && t.nodeType === 3) { const z = document.createElement('span'); z.className = 'nvt'; z.dataset.t = z.textContent = t.textContent.trim(); t.replaceWith(z); } }); } }   // v28.19 : 탭 = 위 막대 세부 메뉴
    $('#hrTabs').querySelectorAll('[data-hrt]').forEach(b => (b.onclick = () => go(b.dataset.hrt)));
    $('#hrMonth').onchange = async e => {
      const v = e.target.value; e.target.value = ST.month;
      if (!(await guard())) return;
      ST.month = v; e.target.value = v; ST.sel = null; lockChip();
      body().innerHTML = '<div class="muted" style="padding:20px">업무데이터 반영 중…</div>'; if(ST.tab!=='activity')await autoSync(v);
      go(ST.tab);
    };
    lockChip();
    go(ST.tab);
  }
  function monthOpts() { return hrMonths().map(m => `<option value="${m}" ${m === ST.month ? 'selected' : ''}>${ymLab(m)}${(META.locks || {})[m] ? ' 🔒' : ''}</option>`).join(''); }
  const whoTxt = () => admin() ? '관리자' : esc(META.myParts.join(', ')) + ' · ' + esc(A.S.me.name);
  function lockChip() { document.querySelectorAll('#main .hrlk').forEach(el => (el.innerHTML = (META.locks || {})[ST.month] ? '<span class="chip closed">🔒 마감</span>' : '<span class="chip open">진행중</span>')); }
  function refreshMonthSel() { const s = $('#hrMonth'); if (s) s.innerHTML = monthOpts(); lockChip(); }

  // 2026-10-21 v4: 월말데이터 조회 영역. 기간 조회는 평가자료를 읽기만 하고 입력/마감을 변경하지 않는다.
  const hrAddMonth = (month, step) => { const d = new Date(+month.slice(0,4),+month.slice(5,7)-1+step,1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
  // v28.84 F1: 조회 탭별 실제 그룹 선택값. 빈 값은 관리자 전체 그룹.
  const hrFilterPart = () => ST.tab === 'overview' ? (ST.overviewPart || '') : ST.tab === 'att' ? (ST.attPart !== undefined ? ST.attPart : (admin() ? '' : ST.part)) : (ST.part || '');
  const hrNameMatches = name => !ST.hrv4keyword || String(name || '').includes(ST.hrv4keyword);
  // v28.84 F2: 이름 검색 뒤 목록과 평가 대상을 함께 맞춘다.
  async function applyHrNameSearch(keyword) {
    const tab = ST.tab, month = ST.month, tseq = ST.tseq, wasDirty = ST.dirty;
    if (!(await guard())) return;
    if (ST.tab !== tab || ST.month !== month || ST.tseq !== tseq) return;
    ST.hrv4keyword = String(keyword || '').trim();
    if (ST.hrRange) return showHrRange();
    if (ST.tab !== 'eval' || !ST.data) return go(ST.tab);
    renderPList();
    const names = [...$('#plist').querySelectorAll('tbody tr[data-n]')].map(row => row.dataset.n);
    if (names.includes(ST.sel)) {
      if (wasDirty) return selectPerson(ST.sel, true);
      return;
    }
    if (names.length) return selectPerson(names[0], true);
    ST.sel = null;
    ST.dirty = false;
    clearTimeout(ST.timer);
    $('#editor').innerHTML = '<div class="card muted">검색 조건에 맞는 인원이 없습니다.</div>';
  }
  function attachHrFilter(){
    if (!window.CZFilterV4 || !META || !$('#hrFilterHost')) return;
    const hd = $('#hrMonth') && $('#hrMonth').closest('.ph'), bared = ['overview', 'eval', 'mypart', 'att'].includes(ST.tab);
    if (hd && slim()) hd.className = 'ph ' + (bared ? 'ph-0' : 'ph-s');
    if (!bared) {
      $('#hrFilterHost').innerHTML = '';
      const monthSelect = $('#hrMonth'); if (monthSelect) monthSelect.style.display = '';
      return;
    }
    const parts = admin() ? META.parts.map(p => p.name) : META.myParts;
    const allowAll = admin() && ['overview', 'att'].includes(ST.tab);
    const current=ST.hrv4mode||'귀속월';
    const bar=window.CZFilterV4.mount($('#hrFilterHost'),{
      id:'hr',one:slim(),extra:slim()?'<span class="hrlk"></span>'+(admin()?'':'<span class="muted">'+whoTxt()+'</span>'):'',modes:['귀속월','3개월','6개월','연간'],mode:current,
      label: ST.hrRange ? ST.hrRange.from+' ~ '+ST.hrRange.to : ST.month,
      todayLabel:'이번 달',onToday:async()=>{if(!(await guard()))return;const seq=ST.tseq;await A.refreshWorkPeriods();if(A.S.view!=='hr'||seq!==ST.tseq)return;const m=hrDefaultMonth();if(!m)return;ST.hrv4mode='귀속월';ST.hrRange=null;ST.month=m;ST.sel=null;refreshMonthSel();await autoSync(m);if(A.S.view==='hr'&&seq===ST.tseq)go(ST.tab);},
      groups: (allowAll ? [{label:'전체 그룹',value:'*'}] : []).concat(parts.map(g=>({label:g,value:g}))),selected:hrFilterPart()||(allowAll?'*':''),
      range:{type:'month',from:ST.hrRange?.from||hrAddMonth(ST.month,-2),to:ST.hrRange?.to||ST.month,note:'선택 기간의 월별 평가 데이터를 읽기 전용으로 비교합니다 (최대 12개월).'},
      onStep:async step=>{if(ST.hrRange){const a=hrAddMonth(ST.hrRange.from,step),b=hrAddMonth(ST.hrRange.to,step);if(!hrMonths().includes(b))return toast('해당 평가월은 등록되지 않았습니다',true);ST.hrRange={from:a,to:b};attachHrFilter();return showHrRange();}
        const next=hrAddMonth(ST.month,step);if(!hrMonths().includes(next))return toast('해당 평가월은 등록되지 않았습니다',true);
        const select=$('#hrMonth');if(select){select.value=next;select.dispatchEvent(new Event('change',{bubbles:true}));}},
      onMode:async mode=>{
        if(mode==='귀속월'){if(!(await guard()))return;ST.hrRange=null;ST.hrv4mode='귀속월';go(ST.tab);return;}
        if(!(await guard()))return;
        ST.hrv4mode=mode;const from=mode==='3개월'?hrAddMonth(ST.month,-2):mode==='6개월'?hrAddMonth(ST.month,-5):ST.month.slice(0,4)+'-01';
        ST.hrRange={from,to:ST.month};attachHrFilter();showHrRange();
      },
      onRange:async(from,to)=>{if(!(await guard()))return;ST.hrv4mode='기간 지정';ST.hrRange={from,to};attachHrFilter();showHrRange();},
      onGroup:async g=>{if(!(parts.includes(g)||(allowAll&&g==='*'))||!(await guard()))return;
        const part=g==='*'?'':g;
        if(ST.tab==='overview')ST.overviewPart=part;
        else if(ST.tab==='att')ST.attPart=part;
        else ST.part=part;
        ST.sel=null;if(ST.hrRange){attachHrFilter();showHrRange();}else go(ST.tab);},
      onSearch:()=>applyHrNameSearch($('#czfHrKeyword') ? $('#czfHrKeyword').value : ST.hrv4keyword),
      onReset:async()=>{if(!(await guard()))return;ST.hrRange=null;ST.hrv4mode='귀속월';ST.hrv4keyword='';ST.part=parts[0]||'';ST.overviewPart='';ST.attPart=admin()?'':ST.part;ST.month=hrDefaultMonth();ST.sel=null;refreshMonthSel();go(ST.tab);},
      onDetail:(on,box)=>{if(on){box.innerHTML='<label class="muted">이름 검색 <input id="czfHrKeyword" placeholder="이름" style="margin-left:8px;width:180px" value="'+esc(ST.hrv4keyword||'')+'"></label><button id="czfHrApply" class="sm primary" style="margin-left:6px">적용</button>';
        $('#czfHrApply').onclick=()=>applyHrNameSearch($('#czfHrKeyword').value);}},
      onError:e=>toast(e.message,true)
    });
    lockChip();
    if(ST.hrv4keyword){const b=bar.querySelector('[data-czf-detail]');if(b)b.click();}
    const old=$('#hrMonth');if(old)old.style.display='none';
  }
  async function showHrRange(){
    const range=ST.hrRange;if(!range||!$('#hrb'))return;
    const keys=[],existing=new Set(META.months||[]);let m=range.from;
    for(let i=0;i<13&&m<=range.to;i++,m=hrAddMonth(m,1))keys.push(m);
    if(keys.length>12||!keys.length||keys[keys.length-1]!==range.to)return toast('한 번에 최대 12개월까지 조회할 수 있습니다',true);
    const seq=ST.hrRangeSeq=(ST.hrRangeSeq||0)+1,tk=A.S.token,part=hrFilterPart();
    body().innerHTML='<div class="muted" style="padding:20px">선택 기간의 평가자료를 조회하는 중…</div>';
    try{
      const all=[];for(const key of keys){if(!existing.has(key))continue;const data=await api('hrMonth',{month:key,part:part||''});
        if(seq!==ST.hrRangeSeq||tk!==A.S.token||!ST.hrRange)return;
        const rows=H.build(data).list;all.push({key,rows});}
      const map=new Map();all.forEach(({key,rows})=>rows.forEach(x=>{const p=x.person||{},nm=p.name;if(!nm)return;
        if(!map.has(nm))map.set(nm,{name:nm,grade:p.grade||'',group:p.part||p.grp||part,values:{}});
        const v=num(x.data?.일평균);map.get(nm).values[key]=v; }));
      const filtered=[...map.values()].filter(x=>!ST.hrv4keyword||x.name.includes(ST.hrv4keyword)).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
      const fmt=x=>x===null||!isFinite(x)?'—':(Math.round(x*100)/100).toFixed(2);
      body().innerHTML='<div class="card" style="padding:12px"><div class="row" style="justify-content:space-between;margin-bottom:10px"><strong>기간별 월말데이터 · '+ymLab(range.from)+' ~ '+ymLab(range.to)+'</strong><button id="czfHrReturn" class="sm">월별 화면으로</button></div><div class="muted" style="font-size:11.5px;margin-bottom:10px">현재 조회 권한 내 대상 · 기록이 없는 월은 — 표기 · 평균은 수치가 있는 월만 산술평균</div><div style="overflow:auto;max-height:calc(100vh - 290px)"><table class="list" style="white-space:nowrap"><thead><tr><th>이름</th><th>레벨</th>'+keys.map(k=>'<th class="num">'+ymLab(k)+'</th>').join('')+'<th class="num">기간 평균</th></tr></thead><tbody>'+filtered.map(x=>{const vals=keys.map(k=>x.values[k]===undefined?null:x.values[k]);const present=vals.filter(v=>v!==null&&isFinite(v));const avg=present.length?present.reduce((a,b)=>a+b,0)/present.length:null;return '<tr><td><b>'+esc(x.name)+'</b></td><td>'+esc(x.grade)+'</td>'+vals.map(v=>'<td class="num">'+fmt(v)+'</td>').join('')+'<td class="num"><b>'+fmt(avg)+'</b></td></tr>';}).join('')+'</tbody></table></div></div>';
      const b=$('#czfHrReturn');if(b)b.onclick=()=>{ST.hrRange=null;ST.hrv4mode='귀속월';go(ST.tab);};
    }catch(e){if(seq===ST.hrRangeSeq&&ST.hrRange)body().innerHTML='<div class="warn">기간별 평가 조회 실패: '+esc(e.message)+'</div>';}
  }

  async function go(tab) {
    if (!(await guard())) return;
    ST.dirty = false; ST.tab = tab; ST.hrRange = null; ST.hrRangeSeq = (ST.hrRangeSeq || 0) + 1; ST.hrv4mode = '귀속월'; ST.tseq = (ST.tseq || 0) + 1;
    document.querySelectorAll('#hrTabs [data-hrt]').forEach(b => b.classList.toggle('on', b.dataset.hrt === tab));
    if (!admin() && !['eval', 'att', 'activity'].includes(tab)) tab = 'eval';
    ({ overview: viewOverview, eval: viewEval, att: viewAtt, activity:()=>A.monthlyActivityReport(body(),ST.month,admin()?META.parts.map(p=>p.name):META.myParts), cfg: viewCfg, close: viewClose, log: viewLog })[tab]();
    attachHrFilter();
  }
  const body = () => $('#hrb');

  // ---------- 이동 전 확인 (v29.70 : 점수 · 총평 입력이 없어져 보고 순서표만 확인)
  async function guard() {
    if (ST.orderDirty) { if (!(await A.confirmBox('보고 순서표에 저장하지 않은 변경이 있습니다. 버리고 이동할까요?', '이동'))) return false; ST.orderDirty=false; }
    ST.dirty = false; return true;
  }

  // ============================================================ 인원별 데이터 (v29.70 : 보기 전용)
  const getSortMode = () => { try { return localStorage.getItem('hrSort') || 'name'; } catch (e) { return 'name'; } };
  const setSortMode = m => { try { localStorage.setItem('hrSort', m); } catch (e) { } };
  function cmpPeople(a, b, mode) {
    const pa = a.person, pb = b.person;
    const la = pa.role === '파트장' ? 0 : 1, lb = pb.role === '파트장' ? 0 : 1;
    if (la !== lb) return la - lb;
    if ((mode || getSortMode()) === 'join') { const ja = pa.join || '9999', jb = pb.join || '9999'; if (ja !== jb) return ja < jb ? -1 : 1; }
    return pa.name.localeCompare(pb.name, 'ko');
  }

  async function viewEval(keepSel) {
    const parts = admin() ? META.parts.map(p => p.name) : META.myParts;
    const partSel = parts.length > 1 ? `<select id="partSel" style="width:auto">${parts.map(p => `<option ${p === ST.part ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : `<b>${esc(ST.part)}</b>`;
    body().innerHTML = `<div id="evalBanner"></div><div class="grid-eval"><section class="card plist" id="plist"><div class="muted">불러오는 중…</div></section>
      <div id="editor"><div class="card muted">왼쪽에서 인원을 선택하세요.</div></div></div>`;
    try { ST.data = await getMonth(ST.month, ST.part); } catch (e) { toast(e.message, 1); body().innerHTML = '<div class="warn">' + esc(e.message) + '</div>'; return; }
    const d = ST.data;
    $('#evalBanner').innerHTML = (d.locked ? `<div class="banner lock">🔒 ${ymLab(d.month)}은(는) 마감되었습니다.</div>` : '') +
      (!d.list.some(x => x.data.hasData) ? `<div class="banner warn">업무데이터가 아직 반영되지 않았습니다.</div>` : '');
    ST.partSelHtml = partSel;
    d.list.sort((a, b) => cmpPeople(a, b));
    renderPList();
    const visiblePeople=d.list.filter(x=>hrNameMatches(x.person.name));
    if (keepSel && ST.sel && visiblePeople.some(x => x.person.name === ST.sel)) selectPerson(ST.sel, true);
    else if (visiblePeople.length) selectPerson(visiblePeople[0].person.name, true);
  }

  function renderPList() {
    const d = ST.data;
    const EF = A.colFilter({ key: 'hrev', scope: '#plist', base: () => d.list, redraw: () => renderPList(), cols: [
      ['grade', '레벨', x => x.person.grade]] });
    const rows = EF.filter(d.list).filter(x => !ST.hrv4keyword || x.person.name.includes(ST.hrv4keyword)).map(x => {
      const dt = x.data;
      return `<tr class="${x.person.name === ST.sel ? 'on' : ''}" data-n="${esc(x.person.name)}">
        <td class="nm">${esc(x.person.name)}${x.person.role === '파트장' ? ' <span class="badge lead">파트장</span>' : ''}</td>
        <td class="c">${esc(x.person.grade || '-')}</td>
        <td class="c">${dt.일평균 === null ? '-' : fixedAvg(dt.일평균)}</td><td class="c ${rcl(dt.달성률)}">${dt.달성률 === null ? '-' : Math.round(dt.달성률 * 100) + '%'}</td></tr>`;
    }).join('');
    const av = d.list.map(x => x.data.일평균).filter(v => v !== null);
    const avg = a => a.length ? a.reduce((p, q) => p + q, 0) / a.length : null;
    const sm = getSortMode();
    $('#plist').innerHTML = `<div class="plh">${ST.partSelHtml}<span class="muted">${d.list.length}명</span><span style="flex:1"></span>
        <span class="sortsw"><button class="sm ${sm === 'name' ? 'on' : ''}" data-sort="name">가나다</button><button class="sm ${sm === 'join' ? 'on' : ''}" data-sort="join">입사순</button></span></div>
      ${EF.n() ? `<div class="pfrow">${EF.bar()}</div>` : ''}<table class="sum eval-person-table"><colgroup><col style="width:46%"><col style="width:14%"><col style="width:20%"><col style="width:20%"></colgroup><thead><tr><th>이름</th>${EF.th('grade')}<th>일평균</th><th>달성</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="4" class="muted">${EF.n() ? '고른 조건에 맞는 인원이 없습니다.' : '인원이 없습니다.'}</td></tr>`}</tbody>
      <tfoot><tr><td>파트 평균</td><td></td><td class="c">${av.length ? fixedAvg(avg(av)) : '-'}</td><td></td></tr></tfoot></table>`;
    EF.bind();
    $('#plist').querySelectorAll('tbody tr[data-n]').forEach(el => (el.onclick = () => selectPerson(el.dataset.n)));
    $('#plist').querySelectorAll('[data-sort]').forEach(b => (b.onclick = () => { setSortMode(b.dataset.sort); d.list.sort((p, q) => cmpPeople(p, q)); renderPList(); }));
    if ($('#partSel')) $('#partSel').onchange = async e => { const v = e.target.value; e.target.value = ST.part; if (!(await guard())) return; ST.part = v; ST.sel = null; viewEval(); attachHrFilter(); };
  }
  const curPerson = () => ST.data.list.find(x => x.person.name === ST.sel);

  // v29.70 : 보기 전용 — 점수 · 예상점수 · 총평 · 작성 완료 없음 (업무데이터만)
  async function selectPerson(name) {
    ST.sel = name;
    document.querySelectorAll('#plist tr[data-n]').forEach(el => el.classList.toggle('on', el.dataset.n === name));
    const x = curPerson(); if (!x) return;
    const p = x.person;
    $('#editor').innerHTML = `<section class="card ed">
      <div class="edh"><h2>${esc(p.name)}</h2><span class="chipg">${esc(p.part)}</span>${p.role === '파트장' ? '<span class="badge lead">파트장</span>' : ''}
        <span class="chipg">레벨 ${esc(p.grade || '없음')}</span>${p.memo ? `<span class="chipg">${esc(p.memo)}</span>` : ''}</div>
      <div id="side"></div>
      <div class="hr-readonly-note">🔒 <b>보기 전용</b> · 업무데이터만 확인하는 화면입니다.</div></section>`;
    renderSide(x);
    const activity=document.createElement('section');activity.id='hrPersonActivity';activity.className='card person-activity';$('#editor').appendChild(activity);
    void A.monthlyPersonReport(activity,ST.month,p,admin()?META.parts.map(g=>g.name):META.myParts);
  }

  function partPerformance(x) {
    const members=ST.data.list.filter(y=>y.person.part===x.person.part);
    const valid=members.filter(y=>y.data.hasData&&num(y.data.일평균)!==null&&num(y.data.개인목표)>0);
    const sum=k=>valid.reduce((v,y)=>v+Number(y.data[k]||0),0);
    const goal=sum('개인목표'), actual=sum('일평균');
    const accidents=valid.reduce((n,y)=>n+['품질지적','미오발송','오조립','파손'].reduce((v,k)=>v+Number(y.data[k]||0),0),0);
    return {count:members.length,valid:valid.length,goal:valid.length?goal:null,actual:valid.length?actual:null,ratio:goal>0?actual/goal:null,accidents:valid.length?accidents:null,perPerson:valid.length?accidents/valid.length:null};
  }
  function renderSide(x) {
    const d=x.data, a=d.근태기록||{}, pt=partPerformance(x);
    const teamTarget = A.goalOf(ST.data.month).team;
    const teamRate = d.일평균 !== null && teamTarget > 0 ? d.일평균 / teamTarget : null;
    const targetQty = v => v == null ? '-' : f1(v, 2) + '대';
    const cells=arr=>arr.map(([k,v,c])=>{const z=/^(-|0(\.0+)?)$/.test(String(v))?' hr-z':'';return `<span><small>${k}</small><b class="${(c||'')+z}">${v}</b></span>`;}).join('');   // v37.29 : 0건은 빨강으로 표시하지 않음
    const row=(kind,arr)=>`<div class="eval-fact-row eval-${kind==='실적'?'production':kind==='사고'?'accident':'attendance'}"><strong>${kind}</strong><div>${cells(arr)}</div></div>`;
    const val=v=>v==null?'-':fixedAvg(v);
    $('#side').innerHTML=`${d.hasData?'':'<div class="banner warn">업무데이터 없음 · 원본 이름과 실적 반영 상태를 확인하세요.</div>'}
      ${x.productionRecheck?`<div class="banner warn">제조 환산 수정 후 재반영이 필요합니다. 웹 계산 ${val(x.productionRecheck.average)} · 제조 ${x.productionRecheck.manufacturing}. 아래는 기존에 반영된 실적입니다.</div>`:''}
      <div class="eval-summary"><div class="eval-facts">
      ${row('실적',[['팀목표 수량',targetQty(teamTarget)],['팀 달성율',pct(teamRate)],['개인목표 수량',targetQty(d.개인목표)],['개인 달성율',pct(d.달성률),rcl(d.달성률)],['총수량',val(d.총수량)],['일평균',val(d.일평균)],['근무일',dash(d.근무일수)],['전월평균',val(d.전월평균)]])}
      ${row('사고',[['품질지적',dash(d.품질지적)],['미/오발송',dash(d.미오발송)],['오조립',dash(d.오조립)],['파손',dash(d.파손)],['지시불이행',dash(d.지시불이행)]])}
      ${row('근태',[['지각',dash(d.지각)],['조퇴',dash(d.조퇴)],['결근',dash(d.결근)],['당일연차',dash(d.당일연차)]])}<div class="eval-rank-note">총량 ${dash(d.총수량순위)}위 · 평균 ${dash(d.평균순위)}위 · 파트 ${d.파트순위?d.파트순위+'/'+d.파트인원:'-'} <span>｜</span> ${esc(Object.keys(a).map(k=>k+' '+a[k]).join(' · ')||'근태 기록 없음')} · <a href="#" id="attGo">근태 탭</a></div></div>
      <aside class="eval-part"><strong>파트 성과 · ${esc(x.person.part)}</strong><small>실적·목표 반영 ${pt.valid}/${pt.count}명</small><div>${cells([['목표',val(pt.goal)],['실적',val(pt.actual)],['달성률',pct(pt.ratio)],['사고 건수',pt.accidents==null?'-':pt.accidents,'hr-red'],['인당 사고',val(pt.perPerson),'hr-red']])}</div><div class="eval-part-progress" role="img" aria-label="달성률 ${pct(pt.ratio)}"><i style="width:${pt.ratio==null?0:Math.max(0,Math.min(100,pt.ratio*100))}%"></i></div><small>목표·실적은 반영 인원의 일평균 합계</small></aside></div>`;
    $('#attGo').onclick=e=>{e.preventDefault();go('att');};
  }

  // ============================================================ 관리자 — 현황 (v29.70 : 업무데이터 현황만 · 점수 · 작성 상태 없음)
  async function viewOverview() {
    body().innerHTML = '<div class="muted" style="padding:20px">불러오는 중…</div>';
    const seq=ST.filterReadSeq=(ST.filterReadSeq||0)+1, month=ST.month, part=ST.overviewPart||'';
    let d; try { d = await getMonth(month, part); } catch (e) { if(seq===ST.filterReadSeq)toast(e.message, 1); return; }
    if(seq!==ST.filterReadSeq||ST.tab!=='overview'||ST.month!==month)return;
    d.list=d.list.filter(x=>hrNameMatches(x.person.name));
    ST.data = d;
    const parts = META.parts.filter(p=>!part||p.name===part);
    const avgOf = a => { const v = a.filter(n => n !== null && n !== undefined && isFinite(n)); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; };
    const byPart = parts.map(p => { const l = d.list.filter(x => x.person.part === p.name), h = l.filter(x => x.data.hasData);
      return { p, n: l.length, has: h.length, avg: avgOf(h.map(x => x.data.일평균)), ach: avgOf(h.map(x => x.data.달성률)) }; });
    const pidx = p => { const i = parts.findIndex(q => q.name === p); return i < 0 ? 99 : i; };
    d.list.sort((a, b) => (pidx(a.person.part) - pidx(b.person.part)) || cmpPeople(a, b));
    const att = {}; d.list.forEach(x => Object.entries(x.data.근태기록 || {}).forEach(([k, v]) => (att[k] = (att[k] || 0) + v)));
    const attN = Object.values(att).reduce((a, b) => a + b, 0), noData = d.list.filter(x => !x.data.hasData).length;
    const src = d.rawSrc || {};
    body().innerHTML = `
      <div class="kpis">
        <div class="card kpi"><span>대상 인원</span><b>${d.list.length}<small> 명</small></b><em>${d.locked ? '🔒 마감된 달' : '진행중'}</em></div>
        <div class="card kpi"><span>업무데이터 반영</span><b>${d.list.length - noData}<small> 명</small></b><em>${noData ? '데이터 없음 ' + noData + '명' : '모두 반영'}</em></div>
        <div class="card kpi"><span>평균 일평균</span><b>${(() => { const v = avgOf(d.list.filter(x => x.data.hasData).map(x => x.data.일평균)); return v === null ? '-' : fixedAvg(v); })()}</b><em>반영 인원 기준</em></div>
        <div class="card kpi"><span>${ymLab(d.month)} 근태 기록</span><b>${attN}<small> 건</small></b><em>${H.ATT_KINDS.map(k => k + ' ' + (att[k] || 0)).join(' · ')}</em></div></div>
      <div class="banner ${src.n ? 'info' : 'warn'}" style="margin:12px 0">${src.n ? `이 달 전체 업무원본 ${src.n}명 · ${src.src === 'web' ? '업무데이터에서 자동 반영' : '업무통계 엑셀로 올림'} (${esc(src.at)})${noData ? ` · 업무데이터 없는 인원 ${noData}명` : ''}` : '이 달의 업무데이터가 아직 없습니다 (업무데이터 입력이 있으면 메뉴를 열 때 자동 반영)'}</div>
      <section class="card dsec" style="margin:4px 0 14px"><div class="dst" style="margin-bottom:6px"><b>파트별</b><span class="muted">누르면 그 파트 인원별 데이터로</span></div>
        <div class="prows">${byPart.map(b => `<div class="prow" data-pp="${esc(b.p.name)}" style="--gc:${A.gcol(b.p.name)}"><b><span class="gdot" style="background:${A.gcol(b.p.name)}"></span>${esc(b.p.name)}</b><span class="mg">${esc(b.p.manager || '')}</span>
          <div class="bar"><i style="width:${b.n ? b.has / b.n * 100 : 0}%"></i></div><span class="nm">반영 <b>${b.has}</b> / ${b.n} · 일평균 ${b.avg === null ? '-' : fixedAvg(b.avg)} · 달성 ${pct(b.ach)}</span></div>`).join('')}</div></section>
      <section class="card dsec"><div class="dst"><b>인원별</b><span id="ovBar" class="pfrow"></span><span style="flex:1"></span></div>
        <div class="scroll"><table class="tbl" id="ovTbl"></table></div></section>`;
    body().querySelectorAll('[data-pp]').forEach(c => (c.onclick = () => { ST.part = c.dataset.pp; ST.sel = null; ST.tab = 'eval'; go('eval'); }));
    const OF = A.colFilter({ key: 'hrov', scope: '#ovTbl', base: () => d.list, redraw: () => draw(), cols: [
      ['part', '파트', x => x.person.part, parts.map(p => p.name)], ['role', '직책', x => x.person.role], ['grade', '레벨', x => x.person.grade]] });
    const draw = () => {
      const rows = OF.filter(d.list);
      $('#ovBar').innerHTML = `<span class="muted">${rows.length}명</span>` + OF.bar();
      $('#ovTbl').innerHTML = `<thead><tr>${OF.th('part')}<th>이름</th>${OF.th('role')}${OF.th('grade', 'c')}<th class="r">총수량</th><th class="r">일평균</th><th class="r">달성률</th><th class="r">근무일</th><th></th></tr></thead><tbody>` +
        rows.map(x => `<tr class="gc" style="--gc:${A.gcol(x.person.part)}"><td>${A.gdot(x.person.part)}</td><td><b>${esc(x.person.name)}</b></td><td>${esc(x.person.role)}</td><td class="c">${esc(x.person.grade || '-')}</td>
          <td class="r">${x.data.총수량 === null || x.data.총수량 === undefined ? '-' : fixedAvg(x.data.총수량)}</td><td class="r">${x.data.일평균 === null ? '-' : fixedAvg(x.data.일평균)}</td><td class="r ${rcl(x.data.달성률)}">${pct(x.data.달성률)}</td><td class="r">${dash(x.data.근무일수)}</td>
          <td class="r"><button class="sm" data-open="${esc(x.person.name)}" data-part="${esc(x.person.part)}">열기</button></td></tr>`).join('') + '</tbody>';
      OF.bind();
      $('#ovTbl').querySelectorAll('[data-open]').forEach(b => (b.onclick = () => { ST.part = b.dataset.part; ST.sel = b.dataset.open; ST.tab = 'eval'; document.querySelectorAll('#hrTabs [data-hrt]').forEach(t => t.classList.toggle('on', t.dataset.hrt === 'eval')); viewEval(true); attachHrFilter(); }));
    };
    draw();
  }

  // ============================================================ 근태 (매니저 · 관리자)
  const AK = { 지각: 'l', 조퇴: 'e', 결근: 'x', 당일연차: 'd' };
  async function viewAtt() {
    const parts = admin() ? META.parts.map(p => p.name) : META.myParts;
    ST.attPart = ST.attPart !== undefined ? ST.attPart : (admin() ? '' : ST.part);
    body().innerHTML = '<div class="muted" style="padding:20px">불러오는 중…</div>';
    const seq=ST.filterReadSeq=(ST.filterReadSeq||0)+1, month=ST.month;
    let r; try { r = await api('hrAtt', { month, part: hrFilterPart() }); } catch (e) { if(seq===ST.filterReadSeq)toast(e.message, 1); return; }
    if(seq!==ST.filterReadSeq||ST.tab!=='att'||ST.month!==month)return;
    r={...r,list:r.list.filter(x=>hrNameMatches(x.name)),people:r.people.filter(x=>hrNameMatches(x.name))};
    const sum = {}; r.list.forEach(t => { const s = (sum[t.name] = sum[t.name] || { part: t.part }); s[t.kind] = (s[t.kind] || 0) + 1; });
    const me = A.S.me.name;
    body().innerHTML = `<div class="toolbar hrbar">${parts.length > 1 || admin() ? `<select id="atPart" style="width:auto">${admin() ? '<option value="">전체 파트</option>' : ''}${parts.map(p => `<option ${p === ST.attPart ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : `<b>${esc(ST.part)}</b>`}
        <span class="muted">${ymLab(r.month)} (${esc(r.range.start.slice(5))} ~ ${r.range.end >= A.S.today ? '진행 중' : esc(r.range.end.slice(5))}) · 기록 ${r.list.length}건 · 매니저·관리자만 열람</span>
        <span style="flex:1"></span>${ro() ? '' : r.locked && !admin() ? '<span class="chip closed">🔒 마감</span>' : '<button class="primary big" id="atAdd">+ 근태 입력</button>'}</div>
      <div class="dgrid atg"><section class="card dsec"><div class="dst"><b>기록</b><span class="muted">기록한 매니저·관리자만 수정 가능</span></div>
        <table class="tbl"><thead><tr><th>날짜</th><th>이름</th><th class="l">구분</th><th>내용 (본인에게 안 보임)</th><th>기록자</th><th></th></tr></thead><tbody>
        ${r.list.map(t => `<tr><td>${esc(A.dLabel ? A.dLabel(t.d) : t.d)}</td><td><b>${esc(t.name)}</b> <span class="muted">${esc(t.part)}</span></td><td><span class="akind ${AK[t.kind] || ''}">${esc(t.kind)}</span></td>
          <td>${esc(t.memo) || '<span class="muted">-</span>'}</td><td class="muted">${esc(t.by)}</td>
          <td class="r">${!ro() && (admin() || t.by === me) && !(r.locked && !admin()) ? `<button class="sm" data-ed="${t.id}">수정</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted" style="padding:16px">이 달 기록이 없습니다</td></tr>'}</tbody></table></section>
      <section class="card dsec"><div class="dst"><b>인원별 ${ymLab(r.month)} 합계</b><span class="muted">인원별 데이터 근태에 반영</span></div>
        <table class="tbl"><thead><tr><th>이름</th>${H.ATT_KINDS.map(k => `<th class="c">${k}</th>`).join('')}</tr></thead><tbody>
        ${Object.keys(sum).sort((a, b) => a.localeCompare(b, 'ko')).map(n => { const s = sum[n];
          return `<tr><td><b>${esc(n)}</b></td>${H.ATT_KINDS.map(k => `<td class="c">${s[k] || '-'}</td>`).join('')}</tr>`; }).join('') || '<tr><td colspan="5" class="muted" style="padding:16px">기록 없음</td></tr>'}
        </tbody></table><div class="muted" style="font-size:12px;margin-top:8px">기록 없는 인원 ${r.people.length - Object.keys(sum).length}명은 기록 없음</div></section></div>`;
    if ($('#atPart')) $('#atPart').onchange = e => { ST.attPart = e.target.value; viewAtt(); attachHrFilter(); };
    if ($('#atAdd')) $('#atAdd').onclick = () => attModal(r);
    body().querySelectorAll('[data-ed]').forEach(b => (b.onclick = () => attModal(r, r.list.find(t => t.id === b.dataset.ed))));
  }
  function attModal(r, ed, done) {
    done = done || viewAtt;
    let kind = ed ? ed.kind : '지각';
    const today = A.S.today;
    A.modal(`<h3>근태 ${ed ? '수정' : '입력'}</h3>
      <div class="fld"><label>이름</label><select id="atN">${r.people.map(p => `<option ${ed && ed.name === p.name ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>
      <div class="fld"><label>구분</label><div class="segk">${H.ATT_KINDS.map(k => `<button type="button" data-k="${k}" class="${k === kind ? 'on' : ''}">${k}</button>`).join('')}</div></div>
      <div class="fld"><label>날짜</label><input type="date" id="atD" value="${ed ? ed.d : today}" max="${today}"></div>
      <div class="fld"><label>내용 <span class="muted">(매니저·관리자만 봄)</span></label><input id="atM" maxlength="200" value="${esc(ed ? ed.memo : '')}" placeholder="예) 버스 지연 15분"></div>
      <div class="acts">${ed ? '<button class="danger" data-del style="margin-right:auto">지우기</button>' : ''}<button data-n>취소</button><button class="primary" data-y>저장</button></div>`, (bg, close) => {
      bg.querySelectorAll('[data-k]').forEach(b => (b.onclick = () => { kind = b.dataset.k; bg.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('on', x === b)); }));
      bg.querySelector('[data-n]').onclick = close;
      bg.querySelector('[data-y]').onclick = async () => {
        const btn = bg.querySelector('[data-y]'); if (btn.disabled) return;
        const nm = bg.querySelector('#atN').value, dd = bg.querySelector('#atD').value;
        const same = (r.list || []).filter(t => t.name === nm && t.d === dd && (!ed || t.id !== ed.id));
        if (same.length && !(await A.confirmBox(`<b>${esc(nm)}</b> ${esc(dd)} 에 이미 <b>${esc(same.map(t => t.kind).join(', '))}</b> 기록이 있습니다.<br>${same.some(t => t.kind === kind) ? '같은 기록을 또 넣으면 감점이 두 번 됩니다. ' : ''}그래도 저장할까요?`, '저장'))) return;
        btn.disabled = true;
        try { await api('hrAttSave', { id: ed ? ed.id : '', name: bg.querySelector('#atN').value, kind, d: bg.querySelector('#atD').value, memo: bg.querySelector('#atM').value.trim() }); close(); toast('저장했습니다'); done(); }
        catch (e) { toast(e.message, 1); btn.disabled = false; }
      };
      if (bg.querySelector('[data-del]')) bg.querySelector('[data-del]').onclick = async () => {
        if (!(await A.confirmBox('이 근태 기록을 지울까요?', '지우기'))) return;
        try { await api('hrAttDel', { id: ed.id }); close(); toast('지웠습니다'); done(); } catch (e) { toast(e.message, 1); }
      };
    }, 'md');
  }

  // ============================================================ 관리자 — 기준 · 명단 (편집 표)
  async function loadCfg() { CFG = await api('hrCfg', {month:ST.orderMonth||ST.month||hrDefaultMonth()}); CFG.headers = {}; ['설정', '파트', '명단', '등급목표', '보고순서'].forEach(t => (CFG.headers[t] = H.HEADERS[t])); return CFG; }
  const COL_OPTS = { '사용': ['Y', 'N'], '직책': ['사원', '파트장'], '등급': ['', 'A', 'B', 'C', 'D'] };
  function rowHtml(table, r, opts = {}) {
    const cols = opts.cols || CFG.headers[table];
    const cell = h => {
      let o = COL_OPTS[h + '@' + table] || COL_OPTS[h];
      if (h === '파트' && table === '명단') o = ['', ...CFG['파트'].map(p => p['파트'])];
      const v = r[h] === undefined ? '' : r[h], w = (opts.w && opts.w[h]) || 90;
      if (opts.readonly && opts.readonly.includes(h)) return `<td><input type="text" data-h="${h}" value="${esc(v)}" readonly style="background:#f4f6fa;width:${w}px"></td>`;
      if (o) return `<td><select data-h="${h}">${[...new Set([...o, v])].map(x => `<option ${String(x) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></td>`;
      return `<td><input type="text" data-h="${h}" value="${esc(v)}" style="width:${w}px"></td>`;
    };
    return `<tr>${cols.map(cell).join('')}${opts.fixed ? '' : `<td><button class="sm danger" data-del>삭제</button></td>`}</tr>`;
  }
  function editTable(table, rows, opts = {}) {
    const cols = opts.cols || CFG.headers[table];
    return `<div class="scroll"><table class="edit" id="ed_${table}"><tr>${cols.map(h => `<th>${esc((opts.label || {})[h] || h)}</th>`).join('')}${opts.fixed ? '' : '<th></th>'}</tr>
      ${rows.map(r => rowHtml(table, r, opts)).join('')}</table></div>${opts.fixed ? '' : `<button class="sm" data-add="${table}" style="margin-top:6px">+ 줄 추가</button>`}`;
  }
  function wireTable(table, opts = {}) {
    const t = $('#ed_' + table);
    const bindDel = root => root.querySelectorAll('[data-del]').forEach(b => (b.onclick = () => b.closest('tr').remove()));
    bindDel(t);
    const add = document.querySelector(`[data-add="${table}"]`);
    if (add) add.onclick = () => { const tb = t.tBodies[0] || t; tb.insertAdjacentHTML('beforeend', rowHtml(table, opts.blank || {}, opts)); bindDel(tb.lastElementChild); const f = tb.lastElementChild.querySelector('input'); if (f) f.focus(); };
  }
  function readTable(table, opts = {}) {
    const Hd = CFG.headers[table], orig = opts.keep ? CFG[table] : [];
    return [...$('#ed_' + table).querySelectorAll('tr')].slice(1).map((tr, i) => {
      const o = {}; Hd.forEach(h => (o[h] = (orig[i] && orig[i][h]) || ''));
      tr.querySelectorAll('[data-h]').forEach(el => (o[el.dataset.h] = el.value.trim()));
      return o;
    });
  }
  async function saveTable(table, rows) {
    try { const r = await api('hrSaveCfg', { table, rows }); META = r.meta; toast(table + ' 저장 완료'); await loadCfg();
      return true; }
    catch (e) { toast(e.message, 1); return false; }
  }
  // v29.70 : 기준 · 명단 = 명단 · 파트 / 보고 순서표
  const CFG_SUBS = [['roster', '명단 · 파트'], ['order', '보고 순서표']];
  async function viewCfg() {
    if (!CFG_SUBS.some(([k]) => k === ST.cfgSub)) ST.cfgSub = 'roster';
    body().innerHTML = `<div class="subt">${CFG_SUBS.map(([k, t]) => `<button data-cs="${k}" class="pill ${k === ST.cfgSub ? 'on' : ''}">${t}</button>`).join('')}</div><div id="cfgb"><div class="muted">불러오는 중…</div></div>`;
    body().querySelectorAll('[data-cs]').forEach(b => (b.onclick = async () => { if (!(await guard())) return; ST.cfgSub = b.dataset.cs; ST.tseq = (ST.tseq || 0) + 1; viewCfg(); }));
    try { await loadCfg(); } catch (e) { toast(e.message, 1); return; }
    ({ roster: cfgRoster, order: cfgOrder })[ST.cfgSub]();
  }
  const cfgb = () => $('#cfgb');
  function cfgRoster() {
    cfgb().innerHTML = `
      ${(() => { const po = (CFG['파트'] || []).map(x => x['파트']), ALL = CFG['명단'] || [], g = ST.cfgGrp || '';
        const PM = Object.fromEntries((CFG['파트'] || []).map(x => [x['파트'], x['담당매니저'] || '']));
        return `<div class="card cfgr"><h2>명단 (파트장 · 사원) <small class="muted">${ALL.filter(r => r['사용'] !== 'N').length}명 사용 · 보기 전용</small></h2>
        <div class="cfgr-g"><button data-cg="" class="${!g ? 'on' : ''}">전체 그룹<small>${ALL.length}명</small></button>${po.map(p => `<button data-cg="${esc(p)}" class="${g === p ? 'on' : ''}">${A.gdot(p)}<small>${ALL.filter(r => r['파트'] === p).length}명</small></button>`).join('')}</div>
        <div class="banner info">대상·레벨·원본이름·파트는 왼쪽 메뉴 <b>[인원 관리]</b>에서 사람별로 고칩니다. <button class="sm" id="hrGoPpl2" style="margin-left:8px">인원 관리로 가기</button></div>
        <div class="cfgr-w"><table class="list cfgr-t"><thead><tr><th class="l">이름</th><th>직책</th><th>레벨</th><th class="l">비고</th></tr></thead><tbody>${po.concat([...new Set(ALL.map(r => r['파트']).filter(x => !po.includes(x)))]).filter(p => !g || p === g).map(p => { const rs = ALL.filter(r => r['파트'] === p); if (!rs.length) return ''; const lv = {}; rs.forEach(r => { if (r['사용'] !== 'N' && r['등급']) lv[r['등급']] = (lv[r['등급']] || 0) + 1; });
          return `<tr class="cfgr-gh"><td colspan="4">${A.gdot(p)} <b>${rs.filter(r => r['사용'] !== 'N').length}명</b><span>담당 매니저 <b>${esc(PM[p] || '-')}</b> · 파트장 ${esc(rs.filter(r => r['직책'] === '파트장').map(r => r['이름']).join(', ') || '-')} · 레벨 ${Object.keys(lv).sort().map(k => k + ' ' + lv[k]).join(' · ') || '-'}${rs.some(r => r['사용'] === 'N') ? ` · 미사용 ${rs.filter(r => r['사용'] === 'N').length}명` : ''}</span></td></tr>` + rs.slice().sort((a, b) => (b['직책'] === '파트장') - (a['직책'] === '파트장')).map(r => `<tr class="${r['사용'] === 'N' ? 'cfgr-off' : ''}"><td class="l"><b>${esc(r['이름'])}</b>${r['원본이름'] ? ` <small class="muted">(원본 ${esc(r['원본이름'])})</small>` : ''}${r['사용'] === 'N' ? ' <small class="muted">미사용</small>' : ''}</td><td>${r['직책'] === '파트장' ? '<b>파트장</b>' : esc(r['직책'] || '')}</td><td>${r['등급'] ? `<span class="cfgr-lv">${esc(r['등급'])}</span>` : '<span class="muted">-</span>'}</td><td class="l">${esc(r['비고'] || '')}</td></tr>`).join(''); }).join('')}</tbody></table></div></div>`; })()}
      <div class="card hide"><h2>명단 (파트장 · 사원)</h2>
        <div class="banner info">대상·레벨·원본이름·파트는 왼쪽 메뉴 <b>[인원 관리]</b>에서 사람별로 고칩니다. 여기서는 보기만 합니다.
          <button class="sm" id="hrGoPpl" style="margin-left:8px">인원 관리로 가기</button></div>
        <div style="max-height:52vh;overflow:auto"><table class="tbl"><tr><th>이름</th><th>파트</th><th>직책</th><th>레벨</th><th>원본이름</th><th>사용</th><th>비고</th></tr>
        ${(() => { const po = (CFG['파트'] || []).map(x => x['파트']), ix = p => { const i = po.indexOf(p); return i < 0 ? 999 : i; };   // 파트 순서대로 (그룹을 옮긴 사람도 새 파트 자리에)
          return (CFG['명단'] || []).map((r, i) => [r, i]).sort((A, B) => (ix(A[0]['파트']) - ix(B[0]['파트'])) || (A[1] - B[1])).map(x => x[0]); })().map(r => `<tr class="gc" style="--gc:${A.gcol(r['파트'])}"><td>${esc(r['이름'])}</td><td>${A.gdot(r['파트'])}</td><td>${esc(r['직책'])}</td><td>${esc(r['등급'])}</td><td>${esc(r['원본이름'])}</td><td>${esc(r['사용'])}</td><td>${esc(r['비고'])}</td></tr>`).join('')}</table></div></div>
      <div class="card"><h2>파트 · 담당 매니저</h2>
        <div class="banner info">담당 매니저는 <b>업무데이터 로그인 이름과 똑같이</b> 적으세요. 그 매니저 화면에 [데이터 마감]이 생기고 이 파트 인원 데이터만 봅니다.</div>
        ${editTable('파트', CFG['파트'], { w: { 파트: 80, 담당매니저: 80, 순서: 40 } })}
        <div class="actions"><button class="primary" id="svPart">파트 저장</button></div></div>`;
    wireTable('파트');
    $('#hrGoPpl').onclick = () => A.go && A.go('people');
    $('#hrGoPpl2').onclick = () => A.go && A.go('people');
    cfgb().querySelectorAll('[data-cg]').forEach(b => (b.onclick = () => { ST.cfgGrp = b.dataset.cg; cfgRoster(); }));
    $('#svPart').onclick = () => saveTable('파트', readTable('파트'));
  }
  function orderAutoScroll(host, allowed){
    let active=false,frame=0,point=null,last=0;
    const stop=()=>{active=false;point=null;last=0;if(frame)cancelAnimationFrame(frame);frame=0;
      document.removeEventListener('dragover',move,true);document.removeEventListener('drop',stop,true);document.removeEventListener('dragend',stop,true);document.removeEventListener('keydown',escape,true);window.removeEventListener('blur',stop);};
    const escape=e=>{if(e.key==='Escape')stop();};
    const target=()=>{for(let e=host.parentElement;e&&e!==document.body;e=e.parentElement){if(/auto|scroll/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+1)return e;}return document.scrollingElement||document.documentElement;};
    const tick=time=>{frame=0;if(!active||!host.isConnected||!allowed())return stop();
      if(point){const sc=target(),page=sc===document.scrollingElement||sc===document.documentElement;
        const r=page?{top:0,bottom:window.innerHeight,left:0,right:window.innerWidth}:sc.getBoundingClientRect();
        const header=document.querySelector('#main>.ph'),hr=header&&header.getBoundingClientRect();
        const top=Math.max(r.top,hr&&hr.top<window.innerHeight&&hr.bottom>0?hr.bottom:72),bottom=Math.min(window.innerHeight,r.bottom),edge=Math.min(80,(bottom-top)/3);
        if(edge>0&&point.x>=r.left&&point.x<=r.right){let speed=0;
          if(point.y<top+edge)speed=-Math.min(1,Math.max(0,(top+edge-point.y)/edge));
          else if(point.y>bottom-edge)speed=Math.min(1,Math.max(0,(point.y-bottom+edge)/edge));
          const dt=last?Math.min(40,Math.max(0,time-last)):16;
          if(speed)sc.scrollTop=Math.max(0,Math.min(sc.scrollHeight-sc.clientHeight,sc.scrollTop+speed*900*dt/1000));
        }
      }last=time;frame=requestAnimationFrame(tick);
    };
    function move(e){if(!active)return;if(Number.isFinite(e.clientX)&&Number.isFinite(e.clientY))point={x:e.clientX,y:e.clientY};}
    return {start(e){stop();if(!allowed())return;active=true;move(e);document.addEventListener('dragover',move,true);document.addEventListener('drop',stop,true);document.addEventListener('dragend',stop,true);document.addEventListener('keydown',escape,true);window.addEventListener('blur',stop);frame=requestAnimationFrame(tick);},stop};
  }
  function cfgOrder() {
    const month=CFG._orderMonth||ST.orderMonth||ST.month||hrDefaultMonth();
    const roster=CFG._orderRoster||CFG['명단'];
    const rows=H.orderRows(CFG['보고순서'],roster);
    const blocks=[...new Set([...rows.map(r=>r['블록']).filter(Boolean),'퇴사인원'])];
    COL_OPTS['위치@보고순서']=['왼쪽','오른쪽'];COL_OPTS['직급@보고순서']=['팀장','매니저','사원','계약직',''];
    const supported=CFG._orderRevision===1,locked=!!CFG._orderLocked;
    cfgb().innerHTML=`<div class="card"><h2>보고 순서표</h2><div class="actions"><label>귀속월 <input type="month" id="orderMonth" value="${esc(month)}"></label><button id="orderLoad">불러오기</button><button class="primary" id="svOrder" ${!supported||locked?'disabled':''}>이 귀속월 저장 (자동 정렬)</button></div>
      <div class="banner info">선택 귀속월의 보고 배치입니다. 직원 행을 원하는 블록으로 끌어서 이동하고 [이 귀속월 저장]으로 확정하세요. 퇴사는 [퇴사인원] 블록으로 이동하며 이름·사번·계약월·평가기록을 유지합니다. 조직도·계정의 퇴사 처리와는 별개입니다. 엑셀은 [월말데이터]·[인사보고] 버튼을 이용하세요.</div>
      ${!supported?'<div class="banner warn">v29.14 SQL을 먼저 적용해야 귀속월별로 저장할 수 있습니다.</div>':''}${locked?'<div class="banner warn">월말데이터가 마감된 귀속월입니다. 미리보기만 가능합니다.</div>':''}
      <div class="order-board-actions"><button id="orderUndo" disabled>되돌리기</button><button id="orderSort">전체 입사순 정렬</button><span class="muted">행을 다른 블록에 놓으면 관리자 우선·사원 입사순으로 정렬됩니다. 왼쪽 그룹명은 고정 표시되며 직원 행을 끌어서 이동합니다.</span></div><div class="report-editor-layout order-board-layout"><div><div id="orderBoard" class="order-board"></div><details class="order-details"><summary>상세 편집 · 블록/좌우 위치/직급/사번/계약월</summary><div id="orderEditor">${editTable('보고순서',rows,{readonly:['순서'],w:{블록:110,위치:60,블록순서:50,순서:40,이름:80,사번:90,계약월:95,비고:120},blank:{위치:'왼쪽',직급:'사원'}})}</div></details></div><aside class="report-counts" id="orderCounts"></aside></div><p id="orderState" class="muted">저장된 기준</p></div><datalist id="blkList">${blocks.map(b=>`<option value="${esc(b)}">`).join('')}</datalist>`;
    let dirty=false;ST.orderDirty=false;
    const current=()=>readTable('보고순서');
    // The editable detail table remains the single source for the existing save/preview contract.
    const baseline=JSON.stringify(current()),undo=[];
    let lastSnapshot=current();
    let saving=false,dragged=null,revision=0;
    const boardHost=$('#orderBoard');
    const blockDefs=new Map();
    const canEdit=()=>supported&&!locked&&!saving;
    const dragScroll=orderAutoScroll(boardHost,()=>canEdit()&&!!dragged);
    const rememberBlocks=arr=>{for(const r of arr){const name=String(r['블록']||'').trim();if(name)blockDefs.set(name,{name,side:r['위치']==='왼쪽'?'왼쪽':'오른쪽',order:Number(r['블록순서'])||99});}
      if(!blockDefs.has('퇴사인원'))blockDefs.set('퇴사인원',{name:'퇴사인원',side:'오른쪽',order:999});};
    rememberBlocks(rows);
    const sortedOrder=arr=>H.orderRows(arr.map(r=>({...r})).sort((a,b)=>String(a['사번']||'').localeCompare(String(b['사번']||''),'ko',{numeric:true})||String(a['이름']||'').localeCompare(String(b['이름']||''),'ko')).map((r,i)=>({...r,'순서':String(i+1)})),roster);
    const checkpoint=arr=>{undo.push(arr.map(r=>({...r})));if(undo.length>30)undo.shift();};
    function replaceOrder(arr,remember=true){
      if(!canEdit())return;
      if(remember)checkpoint(current());
      $('#orderEditor').innerHTML=editTable('보고순서',remember?sortedOrder(arr):arr,{readonly:['순서'],w:{블록:110,위치:60,블록순서:50,순서:40,이름:80,사번:90,계약월:95,비고:120},blank:{위치:'왼쪽',직급:'사원'}});
      revision++;dragScroll.stop();dragged=null;wireEditor();dirty=JSON.stringify(current())!==baseline;update();
    }
    async function movePerson(index,target,version=revision){
      if(!canEdit()||version!==revision)return;
      const all=current(),row=all[index],dest=blockDefs.get(target);
      if(!row||!row['이름']||!dest||row['블록']===target)return;
      if(ReportCore.summary(all,roster).duplicates.length)return toast('중복 이름을 상세 편집에서 먼저 정리하세요',1);
      const name=row['이름'];
      if(target==='퇴사인원'&&!(await A.confirmBox(`<b>${esc(name)}</b> 사원을 ${esc(month)} 보고서의 퇴사인원 블록으로 이동합니다.<br>이름·사번·계약월·평가기록은 보존되며 저장 전에는 되돌릴 수 있습니다.`,'퇴사인원으로 이동'))){renderBoard();return;}
      if(!canEdit()||version!==revision)return;
      const changed=all.map((r,i)=>i===index?{...r,'블록':dest.name,'위치':dest.side,'블록순서':String(dest.order)}:r);
      replaceOrder(changed);toast(name+' → '+target+' · 입사순으로 정렬했습니다. 저장 후 적용됩니다');
    }
    function renderBoard(){
      dragScroll.stop();
      const all=current();rememberBlocks(all);
      const definitions=[...blockDefs.values()].sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name,'ko'));
      const block=b=>{
        const members=all.map((r,index)=>({r,index})).filter(x=>x.r['블록']===b.name&&x.r['이름']);
        const group=`<td class="order-group-cell" rowspan="${Math.max(1,members.length)}" draggable="false"><strong>${esc(b.name)}</strong><small>(${members.length}명)</small></td>`;
        return `<section class="order-block ${b.name==='퇴사인원'?'report-retired':''}" data-order-block="${esc(b.name)}" aria-label="${esc(b.name)} ${members.length}명"><table><thead><tr><th>그룹</th><th>직급</th><th>이름</th><th>사번</th><th>계약월</th></tr></thead><tbody>${members.map(({r,index},i)=>`<tr draggable="${canEdit()}" data-order-index="${index}" tabindex="0" aria-label="${esc(r['이름'])} · ${esc(b.name)}">${i===0?group:''}<td>${esc(r['직급'])}</td><td class="order-person-cell"><span class="order-grip" aria-hidden="true" title="행을 다른 그룹으로 끌어서 이동">⠿</span><b>${esc(r['이름'])}</b></td><td>${esc(r['사번'])}</td><td>${esc(r['계약월'])}</td></tr>`).join('')||`<tr>${group}<td colspan="4" class="order-empty">직원 행을 여기에 놓으세요</td></tr>`}</tbody></table></section>`;
      };
      $('#orderBoard').innerHTML=['왼쪽','오른쪽'].map(side=>`<div class="order-column"><div class="order-column-title">${side} 보고서</div>${definitions.filter(b=>b.side===side).map(block).join('')||'<p class="muted">상세 편집에서 블록을 추가할 수 있습니다.</p>'}</div>`).join('');
      $('#orderUndo').disabled=!canEdit()||!undo.length;
      $('#orderSort').disabled=!canEdit();
      $('#orderBoard').querySelectorAll('[data-order-index]').forEach(tr=>{
        tr.ondragstart=e=>{if(!canEdit()||e.target.closest('select,input,button,.order-group-cell')){e.preventDefault();return;}dragged={index:Number(tr.dataset.orderIndex),revision};if(e.dataTransfer){e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','보고 순서표 직원 이동');}tr.classList.add('order-dragging');dragScroll.start(e);};
        tr.ondragend=()=>{dragScroll.stop();dragged=null;tr.classList.remove('order-dragging');$('#orderBoard').querySelectorAll('.order-drop').forEach(x=>x.classList.remove('order-drop'));};
      });
      $('#orderBoard').querySelectorAll('[data-order-block]').forEach(el=>{
        el.ondragover=e=>{if(!canEdit()||!dragged)return;e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='move';el.classList.add('order-drop');};
        el.ondragleave=e=>{if(!el.contains(e.relatedTarget))el.classList.remove('order-drop');};
        el.ondrop=e=>{e.preventDefault();dragScroll.stop();el.classList.remove('order-drop');const d=dragged;dragged=null;if(d)return movePerson(d.index,el.dataset.orderBlock,d.revision);};
      });
    }
    $('#orderUndo').onclick=()=>{if(!canEdit()||!undo.length)return;replaceOrder(undo.pop(),false);toast('직전 보고 배치로 되돌렸습니다');};
    $('#orderSort').onclick=()=>{if(canEdit())replaceOrder(current());};

    const update=()=>{
      ST.orderDirty=dirty;
      const v=ReportCore.summary(current(),roster);
      const warnings=[v.duplicates.length?'중복: '+v.duplicates.join(', '):'',v.missing.length?'명단에는 있으나 순서표 누락: '+v.missing.join(', '):'',v.unknown.length?'귀속월 명단에 없음: '+v.unknown.join(', '):'',v.inactive.length?'명단 사용 N · 재직 블록에 남음: '+v.inactive.join(', '):''].filter(Boolean);
      $('#orderCounts').innerHTML=`<h3>${esc(month)} 인원 확인</h3><p>귀속월 소속 그룹 기준 · 이름별 중복 제외</p><table>${Object.entries(v.groups).sort((a,b)=>a[0].localeCompare(b[0],'ko')).map(([g,n])=>`<tr><td>${esc(g)}</td><td>${n}명</td></tr>`).join('')}<tr><td><b>재직 블록 인원</b></td><td>${v.active}명</td></tr><tr><td>해당 귀속월 퇴사인원</td><td>${v.retired}명</td></tr><tr><td><b>보고서 전체 인원</b></td><td>${v.total}명</td></tr><tr><td>입력 행 수</td><td>${v.rowCount}행</td></tr></table>${warnings.map(t=>`<p class="banner warn">${esc(t)}</p>`).join('')}`;
      $('#orderState').textContent=dirty?'변경 내용 저장 필요 · 위쪽 [이 귀속월 저장]으로 확정하세요':'저장된 기준';
      $('#svOrder').classList.toggle('report-save-pending',dirty);renderBoard();lastSnapshot=current();
    };
    const bind=()=>{
      $('#ed_보고순서').querySelectorAll('input[data-h="블록"]').forEach(i=>i.setAttribute('list','blkList'));
      $('#ed_보고순서').querySelectorAll('[data-del]').forEach(b=>{
        const tr=b.closest('tr'),n=tr.querySelector('[data-h="이름"]').value;
        const retired=tr.querySelector('[data-h="블록"]').value.trim()==='퇴사인원';
        tr.classList.toggle('report-retired',retired);
        b.textContent=n?(retired?'퇴사인원':'퇴사인원으로 이동'):'빈 줄 삭제';
        b.disabled=locked||!supported||!!(n&&retired);
        b.onclick=async()=>{
          const name=tr.querySelector('[data-h="이름"]').value.trim();
          if(!name){tr.remove();dirty=true;update();return;}
          if(!(await A.confirmBox(`<b>${esc(name)}</b> 사원을 ${esc(month)} 보고서의 퇴사인원 블록으로 이동합니다.<br>이름·사번·계약월과 평가기록은 보존됩니다. 저장 후 적용됩니다.`,'퇴사인원으로 이동')))return;
          const row={};tr.querySelectorAll('[data-h]').forEach(el=>row[el.dataset.h]=el.value);
          const moved=ReportCore.retire(row,current());
          const staged=current().map(r=>ReportCore.key(r['이름'])===ReportCore.key(name)?moved:r);
          replaceOrder(staged);
          const target=[...$('#ed_보고순서').querySelectorAll('tr')].find(r=>ReportCore.key(r.querySelector('[data-h="이름"]')?.value)===ReportCore.key(name));
          target?.scrollIntoView?.({block:'nearest'});
          toast(name+' · 퇴사인원 블록으로 이동했습니다. [이 귀속월 저장]을 눌러 확정하세요');
        };
      });
    };
    const wireEditor=()=>{
      wireTable('보고순서',{readonly:['순서'],blank:{위치:'왼쪽',직급:'사원'}});
      const add=document.querySelector('[data-add="보고순서"]'),oldAdd=add.onclick;
      add.onclick=()=>{if(!canEdit())return;checkpoint(current());oldAdd();revision++;dirty=true;bind();update();};bind();
    };
    wireEditor();
    $('#orderEditor').oninput=()=>{if(!canEdit())return;checkpoint(lastSnapshot);revision++;dragged=null;dirty=true;bind();update();};
    if(locked||!supported)$('#orderEditor').querySelectorAll('input,select,button').forEach(el=>el.disabled=true);
    $('#orderLoad').onclick=async()=>{
      const next=$('#orderMonth').value;if(!/^\d{4}-\d{2}$/.test(next))return toast('귀속월을 고르세요',1);
      if(dirty&&!(await A.confirmBox('저장하지 않은 변경을 버리고 다른 귀속월을 불러올까요?','불러오기')))return;
      ST.orderMonth=next;await loadCfg();cfgOrder();
    };
    $('#svOrder').onclick=async()=>{
      if(!canEdit())return;
      const order=H.orderRows(current(),roster),summary=ReportCore.summary(order,roster);
      if(summary.duplicates.length)return toast('중복 인원을 먼저 정리하세요: '+summary.duplicates.join(', '),1);
      saving=true;renderBoard();const button=$('#svOrder');button.disabled=true;
      const frozen=[...$('#orderEditor').querySelectorAll('input,select,button'),$('#orderLoad'),$('#orderMonth')].map(el=>({el,disabled:el.disabled}));frozen.forEach(x=>x.el.disabled=true);
      try{
        const r=await api('hrSaveCfg',{table:'보고순서',month,rows:order,base:CFG._orderVersion||''});META=r.meta;ST.data=null;await loadCfg();
        const saved=new Map((CFG['보고순서']||[]).filter(r=>r['이름']).map(r=>[ReportCore.key(r['이름']),r]));
        const people=order.filter(r=>r['이름']);
        if(CFG._orderMonth!==month||saved.size!==people.length||people.some(r=>{const v=saved.get(ReportCore.key(r['이름']));return !v||['블록','위치','사번','계약월'].some(k=>String(v[k]??'').trim()!==String(r[k]??'').trim());}))throw Error('저장 후 재조회 결과가 다릅니다. 변경 화면은 유지됩니다. 귀속월과 SQL 적용 상태를 확인하세요');
        cfgOrder();toast(month+' 보고 순서 저장·재조회 확인 완료');
      }catch(e){toast(e.message,1);saving=false;renderBoard();button.disabled=false;frozen.forEach(x=>{if(x.el.isConnected)x.el.disabled=x.disabled;});} 
    };
    bind();update();
  }
  // ============================================================ 관리자 — 마감 · 다운로드
  function viewClose() {
    const lk = META.locks || {};
    body().innerHTML = `<div class="dgrid" style="grid-template-columns:1fr 1.2fr">
      <section class="card dsec"><div class="dst"><b>월 마감</b><span class="muted">마감하면 매니저 수정 불가, 업무데이터도 고정됩니다</span></div>
        ${(() => { const ms = hrMonths(), top = ms.slice(0, 2), rest = ms.slice(2);      // v28.2 : 최근 2개월만, 나머지는 접기
          const tr = m => `<tr><td><b>${ymLab(m)}</b></td><td>${lk[m] ? '<span class="chip closed">🔒 마감</span>' : '<span class="chip open">열림</span>'}</td>
            <td class="r">${ro() ? '' : `<button class="sm ${lk[m] ? '' : 'primary'}" data-lock="${m}" data-v="${lk[m] ? 0 : 1}">${lk[m] ? '마감 해제' : '마감하기'}</button>`}</td></tr>`;
          const tb = L => `<table class="tbl"><thead><tr><th>귀속월</th><th>상태</th><th></th></tr></thead><tbody>${L.map(tr).join('')}</tbody></table>`;
          return tb(top) + (rest.length ? `<details class="hrold"><summary>이전 달 ${rest.length}개 보기 <span class="muted">(열림 ${rest.filter(m => !lk[m]).length})</span></summary>${tb(rest)}</details>` : ''); })()}</section>
      <section class="card dsec"><div class="dst"><b>보고 순서표 받기</b></div>
        <div class="banner info">그 달 보고 순서표(블록 · 직급 · 이름 · 사번 · 계약월)를 엑셀로 받습니다. 점수 · 평가 내용은 없습니다.</div>
        <div class="row"><select id="dlMonth" style="width:auto">${hrMonths().map(m => `<option value="${m}" ${m === ST.month ? 'selected' : ''}>${ymLab(m)}</option>`).join('')}</select>
          <button class="primary" id="dlOrder">⬇ 보고 순서표</button></div></section></div>`;
    body().querySelectorAll('[data-lock]').forEach(b => (b.onclick = async () => {
      const m = b.dataset.lock, v = b.dataset.v === '1';
      if (!(await A.confirmBox(`${ymLab(m)}을(를) ${v ? '마감' : '마감 해제'}할까요?${v ? '<br><span class="muted">마감 직전에 업무데이터를 한 번 더 반영합니다.</span>' : ''}`, v ? '마감' : '마감 해제'))) return;
      try {
        if (v) { const src = (await api('hrMonth', { month: m, part: (META.parts[0] || {}).name || '' })).rawSrc || {}; if (!(src.n && src.src === 'upload')) await syncWeb(m).catch(() => null); }
        META = (await api('hrLock', { month: m, locked: v })).meta; refreshMonthSel(); viewClose(); toast(v ? '마감했습니다' : '마감을 풀었습니다');
      } catch (e) { toast(e.message, 1); }
    }));
    $('#dlOrder').onclick = () => downloadOrder($('#dlMonth').value);
  }
  // v29.70 : 보고 순서표만 엑셀로
  async function downloadOrder(month) {
    try {
      busy(true, '엑셀 만드는 중…'); await libs('XLSX');
      const c = await api('hrCfg', { month });
      const roster = c['명단'] || [], rows = H.orderRows(c['보고순서'] || [], roster).filter(r => H.str(r['이름']));
      if (!rows.length) throw new Error(ymLab(month) + ' 보고 순서표가 없습니다');
      const cols = ['블록', '위치', '순서', '직급', '이름', '사번', '계약월', '비고'];
      const ws = XLSX.utils.json_to_sheet(rows.map(r => { const o = {}; cols.forEach(k => (o[k] = r[k] === undefined || r[k] === null ? '' : r[k])); return o; }), { header: cols });
      ws['!cols'] = [12, 8, 6, 10, 12, 12, 12, 20].map(w => ({ wch: w }));
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, '보고순서표');
      const [y, m] = month.split('-');
      XLSX.writeFile(wb, `${y}년 ${String(m).padStart(2, '0')}월 조립팀 보고순서표.xlsx`);
    } catch (e) { toast(e.message, 1); } finally { busy(false); }
  }
  // ============================================================ 관리자 — 수정기록
  function logValue(value,field) {
    const text=String(value??'');let obj;
    try{obj=JSON.parse(text);}catch(e){}
    if(obj&&typeof obj==='object'){
      const arr=Array.isArray(obj)?obj:null;
      if(arr&&field==='보고순서'&&arr.every(x=>x&&typeof x==='object'&&!Array.isArray(x))){
        const cols=['블록','직급','이름','사번','계약월','비고'];
        return `<details class="hrlog-detail"><summary>보고 순서 ${arr.filter(x=>x['이름']).length}명 · 상세 보기</summary><div class="hrlog-detail-body"><table class="hrlog-order"><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${arr.map(r=>`<tr>${cols.map(c=>`<td>${esc(r[c]??'')}</td>`).join('')}</tr>`).join('')}</tbody></table><details class="hrlog-original"><summary>원본 보기</summary><pre>${esc(text)}</pre></details></div></details>`;
      }
      return `<details class="hrlog-detail"><summary>${arr?'목록 '+arr.length+'건':'설정 내용'} · 상세 보기</summary><div class="hrlog-detail-body"><pre>${esc(JSON.stringify(obj,null,2))}</pre></div></details>`;
    }
    if(text.length>180)return `<details class="hrlog-detail"><summary>${esc(text.slice(0,100).replace(/\s+/g,' '))}… · 전체 보기</summary><div class="hrlog-detail-body hrlog-fulltext">${esc(text)}</div></details>`;
    return esc(text);
  }
  async function viewLog() {
    let l; try { l = (await api('hrLog', { month: ST.month })).list; } catch (e) { toast(e.message, 1); return; }
    body().innerHTML = `<section class="card dsec"><div class="dst"><b>수정기록 · ${ymLab(ST.month)}</b><span class="muted">최근 500건</span></div><div class="scroll hrlog-scroll" role="region" aria-label="월말데이터 수정기록" tabindex="0"><table class="tbl hrlog-table"><colgroup><col style="width:164px"><col style="width:88px"><col style="width:100px"><col style="width:128px"><col><col></colgroup>
      <thead><tr><th>시각</th><th>작성자</th><th>이름</th><th>변경 항목</th><th>이전값</th><th>새값</th></tr></thead><tbody>
      ${l.map(r => `<tr><td class="muted">${esc(r['시각'])}</td><td>${esc(r['작성자'])}</td><td>${esc(r['이름'])}</td><td>${esc(r['칸'])}</td><td class="hrlog-value">${logValue(r['이전값'],r['칸'])}</td><td class="hrlog-value">${logValue(r['새값'],r['칸'])}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">기록이 없습니다</td></tr>'}
      </tbody></table></div></section>`;
  }

  // 인원 월 통계 : 근태 횟수 한 줄
  async function myAttLine(ym) {
    try { const r = await api('hrMyAtt', { ym }); if (!r.inRoster) return ''; const c = r.counts || {};
      return `<div class="card attl"><b>이번 달 근태</b><div class="cnt3">${H.ATT_KINDS.map(k => `<span>${k}<b>${c[k] || 0}</b></span>`).join('')}</div><span class="muted">자세한 내용은 담당 매니저에게 문의하세요</span></div>`; }
    catch (e) { return ''; }
  }

  document.addEventListener('click', e => { const t = e.target; if (t && t.matches && t.matches('.hrw input[type=month]') && t.showPicker) { try { t.showPicker(); } catch (er) { } } });
  function reset() { clearTimeout(ST.timer); Object.assign(ST, { tab: null, month: null, part: null, data: null, sel: null, dirty: false, timer: null, meta: null, synced: {}, overviewPart: '', orderMonth: null, orderDirty: false, incMonth: null, attPart: undefined, filterReadSeq: (ST.filterReadSeq||0)+1, cfgSub: undefined, rseq: (ST.rseq || 0) + 1 }); META = null; CFG = null; }
  // 왼쪽 메뉴 [근태 입력] : 월말데이터 화면을 열지 않고 바로 입력 창
  async function quickAtt(nm) {       // v28.18 : 사람 카드에서 부르면 그 사람이 골라진 채로
    try {
      if (!META) META = await api('hrMeta');
      const r = await api('hrAtt', { month: hrDefaultMonth(), part: '' });
      if (!r.people.length) return toast('근태를 넣을 담당 파트 인원이 없습니다', 1);
      if (nm && !r.people.some(p => p.name === nm)) return toast(nm + ' 님은 근태를 넣을 수 있는 담당 인원이 아닙니다', 1);
      attModal(r, null, () => { if (A.S.view === 'hr' && ST.tab === 'att') viewAtt(); });
      if (nm) { const sel = document.getElementById('atN'); if (sel) sel.value = nm; }
    } catch (e) { toast(e.message, 1); }
  }

  // ---------- v29.41 : 통계 → [월말데이터 순위표] (엑셀 '통계' 시트와 같은 표 3개: 평균 · 점유율 · 실제평균)
  async function rankBoard(month0) {
    try { if (!META) { try { META = await api('hrMeta'); } catch (e0) { META = (await api('hrRank', {})).meta; } } } catch (e) { toast(e.message, 1); return; }   // v33.41 : 인사평가 권한이 없는 매니저도 순위는 볼 수 있게
    const months = hrMonths(); let month = month0 || hrDefaultMonth(), gsel = '';   // v33.64 : 그룹별 순위
    if (!month) return toast('마감 데이터 월이 없습니다', 1);
    const f2 = v => v === null || v === undefined || !isFinite(v) ? '-' : (Math.round(v * 100) / 100).toFixed(2);
    const f1 = v => v === null || v === undefined || !isFinite(v) ? '-' : String(Math.round(v * 10) / 10);
    const pc = v => v === null || v === undefined || !isFinite(v) ? '-' : (Math.round(v * 10000) / 100).toFixed(2) + '%';
    const o = bigModal('<div class="hrk-wait muted" style="padding:30px">불러오는 중…</div>');
    o.querySelector('.hr-modal').setAttribute('aria-label', '마감 데이터 순위');
    const body = () => o.querySelector('.hr-modal');
    async function draw() {
      let d;
      try { d = await getMonth(month, '', 'hrRank'); } catch (e) { body().innerHTML = '<button class="x no-print">닫기</button><div class="warn" style="margin:20px">' + esc(e.message) + '</div>'; body().querySelector('.x').onclick = () => o.remove(); return; }
      if (!d) { body().innerHTML = '<button class="x no-print">닫기</button><div class="warn" style="margin:20px">' + esc(ymLab(month)) + ' 기간 자료가 없습니다</div>'; body().querySelector('.x').onclick = () => o.remove(); return; }
      const base = (d.list || []).filter(x => /^\d그룹$/.test(String(x.person.part || '').trim()) && x.data.hasData && x.data.일평균 > 0 && (x.data.근무일수 || 0) > 0);
      const tot = base.reduce((a, x) => a + (x.data.총수량 || 0), 0);
      const row = x => ({ name: x.person.name, grp: String(x.person.part || '').trim(), avg: x.data.일평균, real: x.data.실제평균, qty: x.data.총수량, days: x.data.근무일수, ach: x.data.달성률, share: tot ? (x.data.총수량 || 0) / tot : null });
      const R0 = base.map(row), GR = [...new Set(R0.map(x => x.grp))].sort(); if (gsel && !GR.includes(gsel)) gsel = ''; const R = gsel ? R0.filter(x => x.grp === gsel) : R0;
      const rank = (arr, k) => arr.filter(x => x[k] !== null && x[k] !== undefined && isFinite(x[k])).sort((a, b) => b[k] - a[k]);
      const tbl = (title, cols, arr) => `<section class="hrk-t"><h3>${title}</h3><table><thead><tr><th>순위</th><th>이름</th><th>그룹</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${arr.map((x, i) => `<tr class="b${Math.floor(i / 10) % 6}${i % 10 === 9 ? ' e' : ''}"><td>${i + 1}</td><td><b>${esc(x.name)}</b></td><td class="g"><span class="hrk-gc" style="--c:${({ '1그룹': '#2563eb', '2그룹': '#e2701e', '3그룹': '#7c3aed', '4그룹': '#db2777' })[x.grp] || '#64748b'}">${esc(x.grp)}</span></td>${cols.map(c => `<td class="num">${c[1](x)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="10" class="muted">자료 없음</td></tr>'}</tbody></table></section>`;
      body().innerHTML = `<button class="x no-print">닫기</button>
        <div class="hrk-h"><h2>${esc(ymLab(month))} 마감 데이터 순위</h2>
          <button class="sm" id="hrkP" title="앞 달">◀</button><select id="hrkM">${months.map(m => `<option value="${m}" ${m === month ? 'selected' : ''}>${ymLab(m)}</option>`).join('')}</select><button class="sm" id="hrkN" title="다음 달">▶</button>
          <span class="muted">${gsel ? esc(gsel) : '조립 그룹(1~4그룹)'} · 업무데이터가 있는 ${R.length}명 · 10위마다 색이 바뀝니다${gsel ? ' · 점유율은 전체 대비' : ''}</span></div>
        <div class="hrk-gs no-print">${[''].concat(GR).map(g => `<button class="sm${g === gsel ? ' on' : ''}" data-hrkg="${esc(g)}">${g ? esc(g) : '전체'}</button>`).join('')}</div>
        <div class="hrk-g">
          ${tbl('평균 순위', [['평 균', x => f2(x.avg)], ['달성율', x => pc(x.ach)]], rank(R, 'avg'))}
          ${tbl('점유율 순위', [['점 유 율', x => pc(x.share)], ['총수량', x => f2(x.qty)], ['근무일', x => (x.days === null || x.days === undefined ? '-' : Math.round(x.days * 100) / 100) + '일']], rank(R, 'qty'))}
          ${tbl('실제평균 순위', [['평 균', x => f2(x.real)]], rank(R, 'real'))}
        </div>
        <p class="muted" style="margin-top:8px">업무데이터만 보여줍니다. 평균은 그 달 일평균 환산입니다. 이 표는 저장하거나 바꾸지 않습니다.</p>`;
      body().querySelector('.x').onclick = () => o.remove();
      body().querySelectorAll('[data-hrkg]').forEach(b => (b.onclick = () => { gsel = b.dataset.hrkg; draw(); }));
      body().querySelector('#hrkM').onchange = e => { month = e.target.value; body().innerHTML = '<div class="muted" style="padding:30px">불러오는 중…</div>'; draw(); };
      const step = n => { const i = months.indexOf(month) + n; if (i < 0 || i >= months.length) return; month = months[i]; body().innerHTML = '<div class="muted" style="padding:30px">불러오는 중…</div>'; draw(); };
      body().querySelector('#hrkP').onclick = () => step(1); body().querySelector('#hrkN').onclick = () => step(-1);   // 월 목록은 최신순
    }
    draw();
  }
  window.HR = { init, render, guard, reset, myAttLine, quickAtt, rankBoard, get dirty() { return ST.dirty||ST.orderDirty; } };
})();
