  // ================================================================ v29.37 : 프리미엄 사전안내 (상황판 붙여넣기 · 주문별 안내 · 기타시간 반영)
  // v29.38: pin the premium dashboard below the app navigation, measuring wrapped heights.
  let paStickyCleanup=null;
  // v29.47: (1) 넓은 화면(>1100px)이고 높이가 충분하면 화면 한 장에 맞춤 — 페이지 스크롤 없음, 주문 목록·오른쪽 패널만 안에서 스크롤.
  //         (2) 그 밖(작은 화면)에서는 기존 고정 막대 유지, 고정 위치 = 메뉴 높이 + 처음 간격 (스크롤해도 막대가 위로 올라가지 않음).
  function paStickyMount(root){
    if(paStickyCleanup)paStickyCleanup();
    const head=root&&root.querySelector('.pa-hd');if(!head)return;
    const nav=document.querySelector('.czt')||document.querySelector('header');
    let observer=null,busy=false;
    const onResize=()=>measure();
    const cleanup=()=>{if(observer)observer.disconnect();window.removeEventListener('resize',onResize);if(paStickyCleanup===cleanup)paStickyCleanup=null;};
    const measure=()=>{
      if(!root.isConnected){cleanup();return;}
      if(busy)return;busy=true;
      try{
        const position=nav&&getComputedStyle(nav).position;
        const navHeight=nav&&['sticky','fixed'].includes(position)?nav.getBoundingClientRect().height:0;
        const docTop=root.getBoundingClientRect().top+window.scrollY;                  // 스크롤과 무관한 원래 위치
        const mt=parseFloat(getComputedStyle(head).marginTop)||0;
        const gap=Math.max(0,docTop+(parseFloat(getComputedStyle(root).paddingTop)||0)+mt-navHeight);
        root.style.setProperty('--pa-nav-top',Math.max(0,Math.ceil(navHeight+gap))+'px');
        root.style.setProperty('--pa-dashboard-height',Math.max(0,Math.ceil(head.getBoundingClientRect().height))+'px');
        let avail=Math.floor(window.innerHeight-docTop);
        const fit=window.innerWidth>1100&&avail>=600;
        root.classList.toggle('pa-fit',fit);
        if(fit){
          root.style.setProperty('--pa-avail',avail+'px');
          for(let k=0;k<3;k++){                                                          // 아래 여백 때문에 넘치면 그만큼 줄임
            const over=document.documentElement.scrollHeight-window.innerHeight;
            if(over<=0)break;avail-=over;root.style.setProperty('--pa-avail',avail+'px');
          }
          if(window.scrollY)window.scrollTo(0,0);
        }else root.style.removeProperty('--pa-avail');
      }finally{busy=false;}
    };
    paStickyCleanup=cleanup;measure();
    window.addEventListener('resize',onResize);
    if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(()=>measure());observer.observe(head);if(nav)observer.observe(nav);}
  }
  // v29.93: remove the introductory badge from the established premium menu.
  const canPa = () => !!(S.me && S.pa && S.pa.who && (!S.pv || S.pv.mode==='lead') && !S.mpv);
  const paNew = () => false;
  async function paLoad() { try { const r = await api('pa', { op: 'can' }); S.pa = { who: S.pv?.mode==='lead' && r.who ? 'view' : r.who || '', canConfig: !S.pv && r.canConfig === true }; } catch (e) { S.pa = { who: '', err: e.message }; } }
  const PA_CAP = { '안정화': '당일 테스트', '미처리': '전날 안내', '7시': '전날 미처리' };
  const PA_STL = { none: '안내 전', prog: '진행', call: '이관', done: '완료', recall: '재안내', bundle: '묶음' };
  const paDoem = o => /(^|\/)\s*DO\s*($|\/)/.test(o.tags || '');
  const paTags = o => String(o.tags || '').split('/').map(x => x.trim()).filter(x => x && x !== 'DO').join('/');
  const paNum = v => { const n = Math.round((+v || 0) * 100) / 100; return String(n); };
  function paInfo(o, ds, cfg) {                                            // 한 주문의 그날 상태
    const H = (o.hist || []).slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    const today = H.find(h => h.d === ds) || null, prev = H.filter(h => h.d < ds), last = prev[prev.length - 1];
    const carry = !o.done && !!(last && last.call) && !today;                // 어제 통화불 → 오늘 다시 연락
    const ck = (cfg.checks || []), nck = ck.filter(c => (o.checks || {})[c.id]).length;
    const st = o.bundle ? 'bundle' : o.done ? (o.recall === 'O' && !o.recallDone ? 'recall' : 'done') : today && today.call ? 'call' : (today || nck) ? 'prog' : 'none';
    return { H, today, prev, carry, prevOk: prev.length > 0, calls: H.filter(h => h.call).length, nck, tck: ck.length, st, onBoard: o.seen === ds };
  }
  function paView() {                                                      // 목록 · 상황판 숫자
    const P = S.pav, D = P.D, ds = D.date, cfg = D.cfg || {};
    const all = D.orders.map(o => Object.assign({}, o, { _: paInfo(o, ds, cfg) }));
    const main = all.filter(o => !o.bundle), bundles = all.filter(o => o.bundle);
    const G = []; main.filter(o => o._.onBoard).forEach(o => { let g = G.find(x => x.name === o.grp); if (!g) G.push(g = { name: o.grp || '기타', gord: o.gord, list: [], qty: 0 }); g.list.push(o); g.qty += +o.qty || 0; });
    G.sort((a, b) => a.gord - b.gord);
    const carryOff = main.filter(o => !o._.onBoard && o._.carry), other = main.filter(o => !o._.onBoard && !o._.carry);
    const shipL=main.filter(o=>o.shipChange);
    const callL = main.filter(o => o._.carry || o._.st === 'call'), recallL = main.filter(o => o.recall === 'O' && !o.recallDone);
    const done = main.filter(o => o.done).length, todayN = main.filter(o => o._.today).length;
    if (P.f.startsWith('g:') && !G.some(g => 'g:' + g.name === P.f)) P.f = 'all';
    let list, sections;
    if(P.f==='shipChange')list=shipL;
    else if (P.f === 'call') list = callL;
    else if (P.f === 'recall') list = recallL;
    else if (P.f.startsWith('g:')) list = (G.find(g => 'g:' + g.name === P.f) || { list: [] }).list;
    else list = null;
    if (list) sections = [{ name: '', list }];
    else sections = (carryOff.length ? [{ name: '다음날 이관 (이전)', list: carryOff, cls: 'call' }] : []).concat(G.map(g => ({ name: g.name, list: g.list, qty: g.qty }))).concat(other.length ? [{ name: '오늘 상황판에 없는 기록', list: other, cls: 'old' }] : []);
    return { all, main, bundles, G, callL, recallL, shipL, done, todayN, sections, flat: sections.flatMap(s => s.list) };
  }
  const paEditable = () => { const D = S.pav.D; return !S.pv && !S.mpv && !isRO() && D.who !== 'view' && D.date <= D.today && !(D.period.status === '마감' && D.who !== 'admin'); };
  async function renderPa(opt) {
    const main = $('#main'); if (!S.pa) await paLoad();
    S.pav = S.pav || { date: S.today, f: 'all', sel: '', D: null, dirty: false };
    if (opt && opt.date) S.pav.date = opt.date;
    if (!S.pav.D) main.innerHTML = pageHead('프리미엄 사전안내') + '<div class="pgb"><div class="muted" style="padding:20px">불러오는 중…</div></div>';
    await paFetch();
  }
  async function paFetch(keepSel) {
    const P = S.pav, seq = P.seq = (P.seq || 0) + 1; let D;
    try { D = await api('pa', { op: 'get', date: P.date }); }
    catch (e) { if (seq === P.seq && S.view === 'pa') $('#main').innerHTML = pageHead('프리미엄 사전안내') + '<div class="pgb"><div class="warn">' + esc(e.message) + '</div></div>'; return; }
    if (seq !== P.seq || S.view !== 'pa') return;
    if(S.pv?.mode==='lead') D={...D,who:'view',canConfig:false};
    P.D = D; P.dirty = false; if (!keepSel) P.form = null;
    paDraw();
  }
  const paCalls = cfg => { const L = ((cfg || {}).calls || []).filter(x => x && x.t); return L.length ? L : [{ id: 'k0', t: (cfg || {}).callT || '다음날 이관' }]; };   // v33.64 : 이관 항목 (설정에서 추가)
  const paCallSel = (F, cfg) => { const L = paCalls(cfg).map(x => x.t); if (!F.call) return []; const a = String(F.callT || '').split(' · ').filter(x => L.includes(x)); return a.length ? a : [L[0]]; };
  function paForm(o, ds) {
    const t = (o.hist || []).find(h => h.d === ds);
    return { gpu: o.gpu || '', split: o.split || '', recall: o.recall || '', recallDone: !!o.recallDone, extra: o.extra || '', checks: Object.assign({}, o.checks || {}), text: t ? t.t || '' : '', call: !!(t && t.call), callReason:t?.callReason||'', ex: t ? (+t.ex || 0) : 0, callT: t && t.call ? (t.callT || '') : '',shipChange:!!o.shipChange,shipChangeNote:o.shipChangeNote||'', done: !!o.done };
  }
  function paDraw() {
    const P = S.pav, D = P.D, main = $('#main'), cfg = D.cfg || {}, V = paView(), ed = paEditable(), ds = D.date;
    const listEl = $('#pa-list'), keepTop = listEl ? listEl.scrollTop : 0, winY = window.scrollY;
    if (!V.flat.some(o => o.no === P.sel)) { P.sel = (V.flat.find(o => !o.done) || V.flat[0] || {}).no || ''; P.form = null; P.dirty = false; }
    const cur = V.all.find(o => o.no === P.sel) || null;
    if (cur && !P.form) { P.form = paForm(cur, ds); P.base = JSON.stringify(P.form); }
    const tile = (f, label, cap, val, unit, extra, cls, tip) => `<button class="pa-t${P.f === f ? ' on' : ''}${cls ? ' ' + cls : ''}" data-paf="${esc(f)}" title="${esc(tip || label)}"><span class="l">${esc(label)}${cap ? `<i>${esc(cap)}</i>` : ''}</span><span class="v">${val}<small>${unit}</small>${extra || ''}</span></button>`;
    const pct = V.main.length ? Math.round(V.done / V.main.length * 100) : 0;
    const day = D.day || {}, team = D.team || [];
    const canPaste = ed && (ds === D.today || D.who === 'admin');
    const head = `<section class="pa-hd">
      <div class="pa-ttl"><div class="e">PREMIUM PC</div><h2>프리미엄 사전안내</h2>
        <div class="pa-dn"><button data-pad="-1" aria-label="이전 날">◀</button><b>${esc(dLabel(ds))}</b><button data-pad="1" aria-label="다음 날" ${ds >= D.today ? 'disabled' : ''}>▶</button>${ds !== D.today ? '<button data-pad="0" class="td">오늘</button>' : ''}</div>
        <div class="pa-who">담당 ${team.length > 1 && ed && !day.done ? `<select id="pa-uid" aria-label="오늘 담당">${team.map(([id, n]) => `<option value="${esc(id)}" ${id === day.uid ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : `<b>${esc(day.uname || '미지정')}</b>`}${D.lastPaste ? ` · ${esc(D.lastPaste.slice(11, 16))} 붙여넣음` : ''}</div></div>
      <div class="pa-tiles"><button class="pa-t pa-all${P.f === 'all' ? ' on' : ''}" data-paf="all"><span class="l">전체 · 안내 완료</span><span class="v">${V.done}<small> / ${V.main.length}건</small></span><span class="bar"><i style="width:${pct}%"></i></span></button>
      ${tile('shipChange','운송방법 변경','변경 요청',V.shipL.length,'건','','ship')}
      ${V.G.map(g => tile('g:' + g.name, g.name, PA_CAP[g.name], g.list.length, '건', `<em>PC ${g.qty}대</em>`, g.name === '미처리' ? 'red' : '', `${g.name} : 주문 ${g.list.length}건 · PC ${g.qty}대 (여러 대 주문은 대수로 셈)`)).join('')}
      ${tile('call', '다음날 이관', '', V.callL.length, '건', '', 'yel')}
      ${tile('recall', '재안내 대기', '', V.recallL.length, '건', '', 'pur')}</div>
      <div class="pa-act">${canPaste ? '<button class="pa-paste" id="pa-paste"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/></svg>상황판 붙여넣기</button>' : ''}
        <div class="pa-act2"><button id="pa-xl">엑셀</button>${(D.canConfig === true || (D.canConfig == null && D.who === 'admin')) ? '<button id="pa-cfg">⚙ 설정</button>' : ''}</div></div>
    </section>`;
    const row = o => { const I = o._; return `<button class="pa-r${o.no === P.sel ? ' on' : ''}${I.prevOk ? ' prev' : ''}${I.st === 'done' ? ' done' : ''}" data-pano="${esc(o.no)}">
        <span class="c1"><b>${esc(o.no)}</b>${P.f !== 'all' || !I.onBoard ? `<i class="g g-${esc(o.grp)}">${esc(o.grp)}</i>` : ''}${I.prevOk ? '<i class="g pv">전날 안내됨</i>' : ''}${paDoem(o) ? '<i class="g doem">DOEM</i>' : ''}${o.shipChange?'<i class="g pa-shiptag">운송변경</i>':''}${I.calls ? `<i class="g cl">이관 ${I.calls}회</i>` : ''}
          <small>${esc([o.ship, paTags(o), paNum(o.conv) + '대', (+o.qty > 1 ? o.qty + '대 주문' : '')].filter(Boolean).join(' · '))}</small></span>
        <span class="c2"><b>${esc(o.asm || '-')}</b><small>${esc(o.st || '')}</small></span>
        <span class="c3">${I.nck}/${I.tck}<span class="bar"><i style="width:${I.tck ? Math.round(I.nck / I.tck * 100) : 0}%" class="${I.nck && I.nck === I.tck ? 'ok' : ''}"></i></span></span>
        <span class="c4"><i class="st st-${I.st}">${PA_STL[I.st]}</i></span></button>`; };
    const listHtml = V.flat.length ? V.sections.map(s => (s.name ? `<div class="pa-sec${s.cls ? ' ' + s.cls : ''}"><b>${esc(s.name)}</b><span>${s.list.length}건${s.qty != null ? ' · ' + s.qty + '대' : ''}</span></div>` : '') + s.list.map(row).join('')).join('')
      : `<div class="pa-empty">${V.main.length ? '이 조건에 맞는 주문이 없습니다' : canPaste ? '오른쪽 위 <b>[상황판 붙여넣기]</b>로 오늘 주문을 불러오세요' : '이날 기록이 없습니다'}</div>`;
    const bund = V.bundles.length ? `<div class="pa-bun"><div class="h"><i class="g bun">묶음 0대</i><b>묶음 주문서일 가능성이 높은 주문</b><span>원주문 확인 후 삭제하세요 · 안내 건수에 넣지 않음</span></div>
      ${V.bundles.map(o => `<div class="r"><b>${esc(o.no)}</b><span>${esc([o.grp, o.ship, paTags(o), o.asm, o.st].filter(Boolean).join(' · '))}</span>${o.done ? '<i class="st st-done">확인 완료</i>' : ''}
        ${ed ? `${o.done ? '' : `<button data-paok="${esc(o.no)}">확인 완료</button>`}<button class="del" data-padel="${esc(o.no)}">삭제</button>` : ''}</div>`).join('')}</div>` : '';
    main.innerHTML = '<div class="pgb pa">' + head + `<div class="pa-body">
      <div class="pa-left"><div class="pa-q"><input id="pa-q" type="search" inputmode="numeric" autocomplete="off" placeholder="주문번호 검색 (일부만 입력해도 됨 · Enter = 열기)" value="${esc(P.q || '')}"><span id="pa-qn"></span></div><div class="pa-lh"><span>주문번호</span><span>조립</span><span>체크</span><span>안내</span></div><div class="pa-list" id="pa-list">${listHtml}</div>${bund}</div>
      <div class="pa-right" id="pa-panel">${cur ? paPanel(cur, ed) : '<div class="pa-empty">왼쪽에서 주문을 고르세요</div>'}</div>
    </div>${paFoot(V, ed)}</div>`;
    $('#pa-list').scrollTop = keepTop; try { window.scrollTo(0, winY); } catch (e) { }
    paBind(V, ed);
    paSearchBind(V);
    paStickyMount(main.querySelector('.pa'));
  }
  function paPanel(o, ed) {
    const P = S.pav, D = P.D, cfg = D.cfg || {}, F = P.form, I = o._, dis = ed ? '' : 'disabled';
    const seg = (k, opts) => `<div class="pa-seg" data-paseg="${k}">${opts.map(([v, l, c]) => `<button data-v="${esc(v)}" class="${F[k] === v ? 'on' + (c ? ' ' + c : '') : ''}" ${dis}>${esc(l)}</button>`).join('')}</div>`;
    const gp = (cfg.gpus || []).slice(); if (F.gpu && !gp.includes(F.gpu)) gp.push(F.gpu);
    const hist = I.H.filter(h => h.d !== D.date);
    return `<div class="pa-ph"><b class="no">${esc(o.no)}</b><i class="g g-${esc(o.grp)}">${esc(o.grp === '안정화' ? '안정화 테스트' : o.grp === '미처리' ? '미처리 · 전날 안내된 안정화' : o.grp === '7시' ? '7시 · 전날 미처리' : (o.grp || ''))}</i>${I.prevOk ? `<i class="g pv">전날 안내됨 ${esc(I.prev[I.prev.length - 1].d.slice(5).replace('-', '/'))}</i>` : ''}${paDoem(o) ? '<i class="g doem">DOEM · 윈도우 설치</i>' : ''}${I.carry?`<i class="g cl">이전 이관 → 오늘 확인</i>${I.prev.at(-1)?.callReason?`<span class="pa-carry-reason">이관 사유: ${esc(I.prev.at(-1).callReason)}</span>`:''}`:''}${o.shipChange?`<span class="pa-carry-reason">운송방법 변경: ${esc(o.shipChangeNote||'')}</span>`:''}
        <span class="sp"></span><span class="sv" id="pa-sv">${P.dirty ? '저장 안 됨' : ''}</span></div>
      <div class="pa-sel">
        <div><label>그래픽카드 종류</label>${seg('gpu', gp.map(g => [g, g]))}</div>
        <div><label>그래픽카드 별도 발송여부</label>${seg('split', [['O', 'O'], ['X', 'X']])}</div>
        <div><label>출고전 고객안내 요청</label>${seg('recall', [['O', 'O'], ['X', 'X']])}</div>
      </div>
      <div class="pa-compose-grid">
        <section class="pa-compose-field"><div class="pa-fl">고객 안내 내용 ${ed?'<button type="button" class="sm" data-pa-macro="text">매크로 선택</button>':''}</div>
          <textarea id="pa-text" class="pa-text" maxlength="2000" placeholder="오늘 고객에게 안내한 내용을 적으세요" ${ed?'':'readonly'}>${esc(F.text)}</textarea></section>
        <section class="pa-compose-field"><div class="pa-fl">출고전 추가 안내 내용 ${ed?'<button type="button" class="sm" data-pa-macro="extra">매크로 선택</button>':''}</div>
          <textarea id="pa-extra" class="pa-extra" maxlength="500" placeholder="출고 전에 추가로 안내할 내용을 적으세요" ${ed?'':'readonly'}>${esc(F.extra)}</textarea></section>
      </div>
      <div class="pa-two">
        <div class="pa-ck"><div class="pa-fl">안내 체크리스트 <small>${I.nck}/${I.tck}</small></div>
          ${(cfg.checks || []).map(c => `<label class="ck"><input type="checkbox" data-pack="${esc(c.id)}" ${F.checks[c.id] ? 'checked' : ''} ${dis}><span>${esc(c.t)}</span></label>`).join('')}
          ${(sel => paCalls(cfg).map(x => `<label class="ck call"><input type="checkbox" data-pacall="${esc(x.t)}" ${sel.includes(x.t) ? 'checked' : ''} ${dis}><span>${esc(x.t)}</span></label>`).join(''))(paCallSel(F, cfg))}
          <div id="pa-call-reasonbox" class="pa-request-fields"${F.call?'':' hidden'}><label for="pa-call-reason">이관 사유 (필수)</label><textarea id="pa-call-reason" maxlength="500" rows="2" placeholder="다음날로 이관하는 사유를 입력하세요" ${dis}>${esc(F.callReason)}</textarea></div>
          <label class="ck pa-shipcheck"><input type="checkbox" id="pa-ship-change" ${F.shipChange?'checked':''} ${dis}><span>운송방법 변경요청</span></label>
          <div id="pa-ship-notebox" class="pa-request-fields"${F.shipChange?'':' hidden'}><label for="pa-ship-note">변경할 운송방법 (필수)</label><textarea id="pa-ship-note" maxlength="500" rows="2" placeholder="예: 택배 → 방문수령 / 변경 요청 내용을 입력하세요" ${dis}>${esc(F.shipChangeNote)}</textarea></div>
          ${F.recall === 'O' ? `<label class="ck rec"><input type="checkbox" id="pa-recd" ${F.recallDone ? 'checked' : ''} ${dis}><span>출고 전 재안내 완료</span></label>` : ''}
        </div>
        <div class="pa-ex">
          <div class="pa-fl" style="margin-top:12px">안내 이력</div>
          <div class="pa-hist">${hist.length ? hist.map(h => `<div class="${h.call ? 'cl' : ''}"><span class="d">${esc(h.d.slice(5).replace('-', '/'))}</span><span class="t">${h.call?`<b>다음날 이관</b> ${esc(h.callReason||'과거 기록 · 사유 미입력')}<br>`:''}${h.shipChange?`<b>운송방법 변경</b> ${esc(h.shipChangeNote||'')}<br>`:''}${esc(h.t||'')}</span><span class="b">${esc(h.by || '')}</span></div>`).join('') : '<div class="muted">지난 기록이 없습니다</div>'}</div>
        </div>
      </div>
      ${ed ? `<div class="pa-pb"><span class="muted">${o.by ? '마지막 저장 ' + esc(o.by) + ' ' + esc((o.at || '').slice(5, 16)) : ''}</span><span class="sp"></span>
        <label class="pa-oex">추가시간 <input id="pa-oex" inputmode="numeric" value="${F.ex || ''}" placeholder="0" aria-label="이 주문 추가시간 분"> 분</label>
        <button id="pa-save" class="${P.dirty ? 'primary' : ''}">저장</button>
        <button id="pa-done" class="${F.done ? '' : 'ok'}">${F.done ? '안내 완료 취소' : '이 주문 안내 완료'}</button></div>` : ''}`;
  }
  function paFootSum(V) {   // v33.64 : 하루 합계 = Σ(주문건별 기준분 + 주문건별 추가시간)
    const P = S.pav, D = P.D, base = +(D.cfg || {}).min || 0; let ex = 0;
    V.main.forEach(o => { if (!o._.today) return; ex += o.no === P.sel && P.form ? (+P.form.ex || 0) : (+o._.today.ex || 0); });
    return { n: V.todayN, base, ex, tot: V.todayN * base + ex };
  }
  function paFoot(V, ed) {
    const D = S.pav.D, day = D.day || {}, f = paFootSum(V), base = f.base, n = f.n, ex = f.ex, tot = f.tot;
    const changed = day.done && (day.cnt !== n || day.extra !== ex);
    return `<div class="pa-ft"><span class="l">${esc(dLabel(D.date))} 소요시간</span>
      <span class="calc"><b>${n}</b><small>건</small> × <b>${base}</b><small>분 (기준)</small> + <b id="pa-exs">${ex}</b><small>분 (주문건별 추가시간 합)</small> = <b class="tot" id="pa-tot">${tot}</b><small>분</small></span>
      <span class="note">${day.done ? `<b class="okb">✓ 반영됨</b> ${esc(day.uname)} 기타시간 "프리미엄 사전안내 · ${day.cnt}건 ${day.mins}분"${changed ? ' · <b class="chg">바뀐 내용 있음 → 다시 반영</b>' : ''}` : `완료하면 <b>${esc(day.uname || '담당자')}</b> 님 업무데이터 기타시간에 들어갑니다 · 묶음 0대 제외`}</span>
      ${ed ? `${day.done ? '<button id="pa-undo">완료 취소</button>' : ''}<button class="primary" id="pa-fin">${day.done ? '다시 반영' : '오늘 사전안내 완료'}</button>` : ''}</div>`;
  }
  function paMark() { const P = S.pav; P.dirty = JSON.stringify(P.form) !== P.base; const sv = $('#pa-sv'); if (sv) sv.textContent = P.dirty ? '저장 안 됨' : ''; const b = $('#pa-save'); if (b) b.classList.toggle('primary', P.dirty); }
  // v29.48 : 주문번호 검색 (목록 안에서 바로 걸러 보기, Enter = 첫 결과 열기, 다른 칸 필터에 있으면 전체로 바꿔서 열기)
  function paSearchBind(V) {
    const P = S.pav, q = $('#pa-q'); if (!q) return;
    const apply = () => {
      const k = String(q.value || '').replace(/\s+/g, ''); P.q = q.value;
      const list = $('#pa-list'); if (!list) return; let n = 0, first = null;
      $$('#pa-list .pa-r').forEach(r => { const hit = !k || String(r.dataset.pano || '').includes(k); r.hidden = !hit; if (hit) { n++; if (!first) first = r; } });
      $$('#pa-list .pa-sec').forEach(sec => { let el = sec.nextElementSibling, any = false; while (el && !el.classList.contains('pa-sec')) { if (el.classList.contains('pa-r') && !el.hidden) any = true; el = el.nextElementSibling; } sec.hidden = !!k && !any; });
      const qn = $('#pa-qn'); if (qn) qn.textContent = k ? (n ? n + '건' : (V.all.some(o => String(o.no).includes(k)) ? 'Enter = 전체에서 찾기' : '없음')) : '';
      return first;
    };
    q.oninput = apply;
    q.onkeydown = async e => {
      if (e.key === 'Escape') { q.value = ''; apply(); return; }
      if (e.key !== 'Enter') return; e.preventDefault();
      const k = String(q.value || '').replace(/\s+/g, ''); if (!k) return;
      const first = apply();
      if (first) { first.click(); first.scrollIntoView({ block: 'nearest' }); return; }
      const o = V.all.find(x => String(x.no).includes(k)); if (!o) return toast('그 주문번호가 없습니다', true);
      if (!(await paGuard())) return; P.f = 'all'; P.sel = o.no; P.form = null; paDraw();
      const r = $(`#pa-list .pa-r[data-pano="${CSS.escape(o.no)}"]`); if (r) r.scrollIntoView({ block: 'nearest' });
    };
    if (P.q) apply();
  }
  function paBind(V, ed) {
    const P = S.pav, D = P.D;
    $$('[data-paf]').forEach(b => (b.onclick = async () => { if (!(await paGuard())) return; P.f = b.dataset.paf; P.form = null; paDraw(); }));
    $$('[data-pad]').forEach(b => (b.onclick = async () => { if (!(await paGuard())) return; const k = +b.dataset.pad; P.date = k ? C.addDays(D.date, k) : D.today; if (P.date > D.today) P.date = D.today; P.sel = ''; P.form = null; P.ex = P.rs = null; paFetch(); }));
    $$('[data-pano]').forEach(b => (b.onclick = async () => { if (b.dataset.pano === P.sel) return; if (!(await paGuard())) return; P.sel = b.dataset.pano; P.form = null; paDraw(); }));
    if ($('#pa-paste')) $('#pa-paste').onclick = async () => { if (await paGuard()) paPaste(); };
    $('#pa-xl').onclick = () => paXlsx(V).catch(e => toast('엑셀 오류: ' + e.message, true));
    if ($('#pa-cfg')) $('#pa-cfg').onclick = async () => { if (await paGuard()) paCfg(); };
    if ($('#pa-uid')) $('#pa-uid').onchange = async e => { try { await api('pa', { op: 'day', date: D.date, uid: e.target.value }); toast('담당을 바꿨습니다'); } catch (x) { toast(x.message, true); } paFetch(true); };
    $$('[data-paok]').forEach(b => (b.onclick = async () => { const o = D.orders.find(x => x.no === b.dataset.paok); if (!o) return; try { const F = paForm(o, D.date); F.done = true; const r = await api('pa', Object.assign({ op: 'save', date: D.date, no: o.no }, F)); paPut(r.order); toast('확인 완료'); paDraw(); } catch (e) { toast(e.message, true); } }));
    $$('[data-padel]').forEach(b => (b.onclick = async () => { const no = b.dataset.padel; if (!(await confirmBox(`<b>${esc(no)}</b> 묶음 주문서를 지웁니다.<br>휴지통에 보관되고, 다시 붙여넣어도 나오지 않습니다.`, '삭제'))) return; try { await api('pa', { op: 'del', date: D.date, no }); D.orders = D.orders.filter(x => x.no !== no); toast('삭제했습니다'); paDraw(); } catch (e) { toast(e.message, true); } }));
    const ex = $('#pa-ex'), rs = $('#pa-rs'), base = +(D.cfg || {}).min || 0;
    if (ex) ex.oninput = () => { ex.value = ex.value.replace(/\D/g, '').slice(0, 3); P.ex = +ex.value || 0; $('#pa-tot').textContent = V.todayN * base + P.ex; };
    if (rs) rs.oninput = () => { P.rs = rs.value; };
    if ($('#pa-fin')) $('#pa-fin').onclick = () => paFinish(false);
    if ($('#pa-undo')) $('#pa-undo').onclick = () => paFinish(true);
    paBindPanel(V, ed);
  }
  // v29.50 : 안내 칸 번호 자동 붙이기 (Enter 칠 때만). 번호 줄 → 다음 번호, 첫 줄 → "1." 붙이고 "2." 시작,
  //          번호만 있는 빈 줄 → 번호 끝내기, Shift+Enter = 번호 없이 줄바꿈. 길어서 저절로 넘어간 줄에는 번호 없음.
  function paAutoNum(ta, e) {
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.keyCode === 229 || ta.readOnly) return;
    const v = ta.value, s = ta.selectionStart, en = ta.selectionEnd;
    const ls = v.lastIndexOf('\n', s - 1) + 1, line = v.slice(ls, s), m = /^(\d+)\.\s?/.exec(line);
    const done = () => ta.dispatchEvent(new Event('input', { bubbles: true }));
    if (m && line.trim() === m[0].trim()) { e.preventDefault(); ta.setRangeText('', ls, s, 'end'); done(); return; }
    let n = null;
    if (m) n = +m[1] + 1;
    else {
      const last = v.slice(0, ls).split('\n').filter(x => x !== '').reverse().find(x => /^\d+\.\s/.test(x));
      if (last) n = +(/^(\d+)/.exec(last)[1]) + 1;
      else if (ls === 0 && line.trim() && !v.slice(en).trim()) { e.preventDefault(); ta.setRangeText('1. ' + line + '\n2. ', ls, en, 'end'); done(); return; }
    }
    if (n === null) return;
    e.preventDefault(); ta.setRangeText('\n' + n + '. ', s, en, 'end'); done();
  }
  function paBindPanel(V, ed) {
    const P = S.pav, F = P.form;
    $$('[data-paseg]').forEach(g => $$('button', g).forEach(b => (b.onclick = () => { const k = g.dataset.paseg; F[k] = F[k] === b.dataset.v ? '' : b.dataset.v; if (k === 'recall' && F.recall !== 'O') F.recallDone = false; paMark(); $('#pa-panel').innerHTML = paPanel(V.all.find(o => o.no === P.sel), ed); paBindPanel(V, ed); })));
    const tx = $('#pa-text'), xt = $('#pa-extra');
    if (!tx) return;
    tx.oninput = () => { F.text = tx.value; paMark(); };
    xt.oninput = () => { F.extra = xt.value; paMark(); };
    if (ed) [tx, xt].forEach(t => t.addEventListener('keydown', e => paAutoNum(t, e)));
    $$('[data-pa-macro]').forEach(b=>b.onclick=()=>paMacroDialog(b.dataset.paMacro));
    $$('[data-pack]').forEach(c => (c.onchange = () => { if (c.checked) F.checks[c.dataset.pack] = true; else delete F.checks[c.dataset.pack]; paMark(); }));
    $$('[data-pacall]').forEach(cb => (cb.onchange = () => { const a = $$('[data-pacall]').filter(x => x.checked).map(x => x.dataset.pacall); F.call = a.length > 0; F.callT = a.join(' · '); $('#pa-call-reasonbox').hidden = !F.call; paMark(); }));
    const cr=$('#pa-call-reason');if(cr)cr.oninput=()=>{F.callReason=cr.value;paMark();};
    const oex = $('#pa-oex'); if (oex) oex.oninput = () => { oex.value = oex.value.replace(/\D/g, '').slice(0, 3); F.ex = +oex.value || 0; paMark(); const t = $('#pa-tot'); if (t) { const f = paFootSum(paView()); t.textContent = f.tot; const e2 = $('#pa-exs'); if (e2) e2.textContent = f.ex; } };   // v33.64 : 주문건별 추가시간
    const sc=$('#pa-ship-change');if(sc)sc.onchange=()=>{F.shipChange=sc.checked;$('#pa-ship-notebox').hidden=!F.shipChange;paMark();};
    const sn=$('#pa-ship-note');if(sn)sn.oninput=()=>{F.shipChangeNote=sn.value;paMark();};
    const rd = $('#pa-recd'); if (rd) rd.onchange = () => { F.recallDone = rd.checked; paMark(); };
    if ($('#pa-save')) $('#pa-save').onclick = () => paSaveCur(true);
    if ($('#pa-done')) $('#pa-done').onclick = async () => { F.done = !F.done; if (await paSaveCur(true, F.done ? '안내 완료로 저장했습니다' : '안내 완료를 취소했습니다')) { paDraw();   /* v33.64 : 완료해도 이 주문 화면에 그대로 (다음 건은 목록에서 고름) */ } else F.done = !F.done; };
    const panel = $('#pa-panel');
    panel.onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); paSaveCur(true); } };
  }
  function paPut(o) { const D = S.pav.D, i = D.orders.findIndex(x => x.no === o.no); if (i >= 0) D.orders[i] = o; else D.orders.push(o); }
  async function paSaveCur(redraw, msg) {
    const P = S.pav; if (!P || !P.D || !P.sel || !P.form) return true;
    if(P.form.call&&String(P.form.callReason||'').trim().length<2){toast('다음날 이관 사유를 2자 이상 작성하세요',true);return false;}
    if(P.form.shipChange&&String(P.form.shipChangeNote||'').trim().length<2){toast('변경할 운송방법을 2자 이상 작성하세요',true);return false;}
    if (P.busy) return false; P.busy = true;
    try {
      const F = P.form, r = await api('pa', Object.assign({ op: 'save', date: P.D.date, no: P.sel }, F, { text: F.text }));
      paPut(r.order); P.form = paForm(r.order, P.D.date); P.base = JSON.stringify(P.form); P.dirty = false;
      if (redraw) { toast(msg || '저장했습니다'); if (!msg) paDraw(); }
      return true;
    } catch (e) { toast(e.message, true); return false; }
    finally { P.busy = false; }
  }
  async function paGuard() {                                                // 저장 안 한 주문 → 먼저 저장
    const P = S.pav; if (!P || !P.dirty) return true;
    if (await paSaveCur(false)) { toast(P.sel + ' 저장했습니다'); return true; }
    return confirmBox('저장하지 못한 내용이 있습니다. 버리고 넘어갈까요?', '버리고 이동');
  }
  window.addEventListener('beforeunload', e => { if (S.view === 'pa' && S.pav && S.pav.dirty) { e.preventDefault(); e.returnValue = ''; } });
  // 기타시간 한 줄 (업무데이터 그날 기록) — 다른 기타시간 줄은 그대로 · 같은 날 다시 반영하면 바꿔 넣음
  async function paApplyOther(uid, date, cnt, ex, mins) {
    const r = await api('getDay', { userId: uid, date }), mr = 'pa:' + date;
    if (!r.doc && !mins) return;
    const doc = r.doc ? JSON.parse(JSON.stringify(r.doc)) : C.emptyDay(date);
    const lines = othLines(doc).filter(x => x.mr !== mr);
    if (mins > 0) lines.push({ k: 'U7', r: ('프리미엄 사전안내 · ' + cnt + '건' + (ex ? ' · 추가 ' + ex + '분' : '')).slice(0, 60), m: mins, mr });
    doc.otherR = lines; doc.other = {}; lines.forEach(x => (doc.other[x.k] = (doc.other[x.k] || 0) + x.m));
    if (!lines.length) delete doc.otherR;
    const q = { userId: uid, date, doc, sum: C.daySummary(doc, minsOf(date), date) }; if (r.ver != null) q.base = r.ver;
    await api('saveDay', q);
    try { dropPc(uid); } catch (e) { } S._mcache = {}; S._adj = {}; S._gm = {}; S.stCache = {}; if (S.stv) { S.stv.key = ''; S.stv.data = null; }
  }
  async function paFinish(undo) {
    const P = S.pav, D = P.D; if (P.busy) return;
    if (!(await paGuard())) return;
    const ex = 0, rs = '';   // v33.64 : 추가시간은 주문건별 — 서버가 합계를 냄 (perOrder)
    let pv;
    try {
      if (undo) {
        if (!(await confirmBox(`${esc(dLabel(D.date))} 사전안내 완료를 취소합니다.<br><b>${esc(D.day.uname)}</b> 님 업무데이터 기타시간에서 "프리미엄 사전안내" 줄을 뺍니다.`, '완료 취소'))) return;
        P.busy = true; await paApplyOther(D.day.uid, D.date, 0, 0, 0); await api('pa', { op: 'done', date: D.date, undo: true }); toast('완료를 취소했습니다');
      } else {
        P.busy = true; pv = await api('pa', { op: 'done', date: D.date, extra: ex, reason: rs, perOrder: true, preview: true }); P.busy = false;
        if (!(await confirmBox(`<b>${esc(pv.uname)}</b> 님 ${esc(dLabel(D.date))} 업무데이터 <b>기타시간</b>에 넣습니다.<br><br>프리미엄 사전안내 · ${pv.cnt}건 × ${pv.base}분${pv.extra ? ' + 추가 ' + pv.extra + '분 (' + esc(pv.reason) + ')' : ''} = <b>${pv.mins}분</b>`, '반영하기'))) return;
        P.busy = true;
        try { await paApplyOther(pv.uid, D.date, pv.cnt, pv.extra, pv.mins); }
        catch (e) { throw new Error('기타시간 반영 실패 — ' + e.message + (/권한/.test(e.message) ? ' (담당자 본인 또는 담당 매니저가 완료하세요)' : '')); }
        await api('pa', { op: 'done', date: D.date, extra: ex, reason: rs, perOrder: true });
        toast('기타시간에 ' + pv.mins + '분 반영했습니다');
      }
      P.ex = P.rs = null;
    } catch (e) { toast(e.message, true); }
    finally { P.busy = false; }
    paFetch(true);
  }
  // ---- 상황판 붙여넣기 : 그룹 머리글 '이름 / ( 숫자 ) / 이동' + 카드 5줄 (시간 - 번호 / 운송 / 환산대 / 프리 / 제조 / DO / 주문번호 / 수량대 / 조립 / 상태)
  function paParse(text) {
    const L = String(text || '').replace(/ /g, ' ').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const reSlot = /^(\d{1,2})\s*:\s*(\d{2})\s*-\s*(\d+)$/, reCnt = /^\(\s*(\d+)\s*\)$/, reNo = /^(\d{6,12})\s*\/\s*(\d+)\s*대$/, reShip = /^(.+?)\s*\/\s*(\d+(?:\.\d+)?)\s*대$/;
    const groups = [], cards = [], warn = [], seen = new Set(); let g = null, skip = 0;
    const isHead = i => i + 1 < L.length && reCnt.test(L[i + 1]) && !reSlot.test(L[i]);
    for (let i = 0; i < L.length;) {
      const s = L[i];
      if (isHead(i)) { let name = s.replace(/\s+/g, ''); if (name === '화' || name === '정화' || name === '안정') name = '안정화'; g = { name, sum: +L[i + 1].match(reCnt)[1], qty: 0, n: 0, ord: groups.length }; groups.push(g); i += 2; continue; }
      if (/^(이동|메세지전송|메시지전송)$/.test(s)) { i++; continue; }
      const m = s.match(reSlot);
      if (!m) { skip++; i++; continue; }
      const c = { grp: g ? g.name : '', gord: g ? g.ord : 0, pos: g ? g.n : 0, slot: m[1].padStart(2, '0') + ':' + m[2] + '-' + m[3], ship: '', conv: 0, tags: '', no: '', qty: 0, asm: '', st: '' };
      let j = i + 1;
      for (; j < L.length && j <= i + 6 && !reSlot.test(L[j]) && !isHead(j); j++) {
        const t = L[j]; let x;
        if (!c.no && (x = t.match(reNo))) { c.no = x[1]; c.qty = +x[2]; }
        else if (!c.no && !c.ship && (x = t.match(reShip))) { c.ship = x[1].trim(); c.conv = +x[2]; }
        else if (!c.no && !c.tags) c.tags = t.split('/').map(y => y.trim()).filter(Boolean).join('/');
        else if (c.no && !c.asm) { const k = t.indexOf('/'); if (k >= 0) { c.asm = t.slice(0, k).trim(); c.st = t.slice(k + 1).trim(); } else c.asm = t; }
        else if (!/^(이동|메세지전송|메시지전송)$/.test(t)) skip++;
      }
      i = j;
      if (!c.no) { warn.push(c.slot + ' 카드에서 주문번호를 못 읽었습니다'); continue; }
      if (seen.has(c.no)) { warn.push(c.no + ' 가 두 번 있어 첫 카드만 씁니다'); continue; }
      seen.add(c.no); cards.push(c); if (g) { g.qty += c.qty; g.n++; }
    }
    groups.forEach(x => { x.ok = x.qty === x.sum; if (!x.ok) warn.push(`${x.name} 머리글 (${x.sum}) 과 카드 수량 합계 (${x.qty}대) 가 다릅니다 — 덜 복사됐는지 확인하세요`); });
    return { groups, cards, warn, skip, bundles: cards.filter(c => !c.qty).length };
  }
  function paPaste() {
    const D = S.pav.D;
    modal(`<h3>상황판 붙여넣기</h3><div class="muted" style="margin:-4px 0 10px">상황판을 드래그해 복사(Ctrl+C)한 뒤 아래 칸을 누르고 <b>Ctrl+V</b> · 몇 번을 붙여넣어도 같은 주문은 한 번만 (상태 · 시간대만 새로)</div>
      <div class="pa-pm"><textarea id="pa-raw" placeholder="여기를 누르고 Ctrl+V"></textarea><div id="pa-pv" class="pa-pv"><div class="muted">붙여넣으면 바로 읽어 보여 줍니다</div></div></div>
      <div class="acts"><button data-c>취소</button><button class="primary" data-y disabled>등록</button></div>`, (bg, close) => {
      const raw = $('#pa-raw', bg), pvEl = $('#pa-pv', bg), yes = $('[data-y]', bg); let R = null, seq = 0, tm = null;
      $('[data-c]', bg).onclick = close; setTimeout(() => raw.focus(), 30);
      const show = async () => {
        R = paParse(raw.value); const my = ++seq; yes.disabled = !R.cards.length;
        if (!raw.value.trim()) { pvEl.innerHTML = '<div class="muted">붙여넣으면 바로 읽어 보여 줍니다</div>'; return; }
        const gr = R.groups.map(x => `<span class="${x.ok ? 'ok' : 'bad'}">${esc(x.name)} ${x.qty}/${x.sum}대 ${x.ok ? '✓' : '✕'}</span>`).join('');
        pvEl.innerHTML = `<div class="pa-pvs"><div><small>읽은 주문</small><b>${R.cards.length}</b>건 · ${R.cards.reduce((a, c) => a + c.qty, 0)}대</div><div class="b"><small>묶음 0대</small><b>${R.bundles}</b>건</div><div id="pa-pvn"><small>새 주문 · 갱신</small><b>…</b></div></div>
          <div class="pa-pvg"><small>그룹 머리글 숫자 = 카드 수량 합계</small>${gr || '<span class="bad">그룹 머리글을 못 찾았습니다</span>'}</div>
          ${R.warn.length ? `<div class="pa-pvw">${R.warn.slice(0, 8).map(esc).join('<br>')}${R.warn.length > 8 ? '<br>… 외 ' + (R.warn.length - 8) + '건' : ''}</div>` : ''}
          <div class="pa-pvl">${R.cards.slice(0, 80).map(c => `<div><b>${esc(c.no)}</b><span>${esc(c.grp)}</span><span>${esc(c.ship)} · ${esc(c.tags)}</span><span>${paNum(c.conv)}대 · ${c.qty}대</span><span>${esc(c.asm)} · ${esc(c.st)}</span></div>`).join('')}${R.cards.length > 80 ? '<div class="muted">…</div>' : ''}</div>`;
        if (!R.cards.length) return;
        try { const x = await api('pa', { op: 'paste', date: D.date, cards: R.cards, preview: true }); if (my !== seq) return; const el = $('#pa-pvn', bg); if (el) el.innerHTML = `<small>새 주문 · 갱신 · 그대로</small><b>${x.new}</b> · ${x.upd} · ${x.same}${x.skipDel ? ` <em>(삭제한 묶음 ${x.skipDel}건 무시)</em>` : ''}`; }
        catch (e) { if (my === seq) { const el = $('#pa-pvn', bg); if (el) el.innerHTML = '<small>확인 오류</small><b class="bad">' + esc(e.message) + '</b>'; yes.disabled = true; } }
      };
      raw.oninput = () => { clearTimeout(tm); tm = setTimeout(show, 200); };
      yes.onclick = async () => {
        if (!R || !R.cards.length) return;
        if (R.groups.some(x => !x.ok) && !(await confirmBox('그룹 숫자가 맞지 않는 곳이 있습니다 (덜 복사됐을 수 있음).<br>읽은 주문만 등록할까요?', '그래도 등록'))) return;
        yes.disabled = true;
        try { const x = await api('pa', { op: 'paste', date: D.date, cards: R.cards }); close(); toast(`등록 : 새 주문 ${x.new} · 갱신 ${x.upd} · 그대로 ${x.same}`); S.pav.f = 'all'; paFetch(true); }
        catch (e) { yes.disabled = false; toast(e.message, true); }
      };
    }, 'wide pa-pmm');
  }
  // v29.39: shared macro selection and editing; applying a macro only changes the local order draft.
  function paApplyMacro(target,body){
    const P=S.pav,field=target==='text'?$('#pa-text'):$('#pa-extra'),limit=target==='text'?2000:500;
    if(!paEditable()||!P.form||!field)return false;
    const current=field.value||'',next=current+(current&&!current.endsWith('\n')?'\n':'')+body;
    if(next.length>limit){toast('기존 내용과 합쳐 '+limit+'자를 넘습니다. 내용을 정리한 뒤 넣어 주세요',true);return false;}
    field.value=next;P.form[target]=next;paMark();toast('문구를 넣었습니다. 주문 저장 시 반영됩니다');return true;
  }
  async function paMacroDialog(target){
    if(!['text','extra'].includes(target))return;
    let response;try{response=await api('pa',{op:'macroGet'});}catch(e){toast('매크로를 불러오지 못했습니다. v29.39 SQL 적용을 확인하세요 · '+e.message,true);return;}
    if(!response||!response.macros)return toast('v29.39 SQL을 먼저 적용하세요',true);
    let data=JSON.parse(JSON.stringify(response.macros)),rev=response.rev,selected=(data[target][0]||{}).id||'',dirty=false,editing=false,busy=false;
    const canEdit=response.canEdit===true;
    modal(`<h3>${target==='text'?'고객 안내내용':'출고 전 추가안내'} · 매크로 선택</h3><p class="muted">왼쪽에서 제목을 고르고 내용을 확인한 뒤 넣으세요. 편집한 매크로는 담당자들이 함께 사용합니다.</p><div class="pa-macro-layout"><div class="pa-macro-list" id="pm-list"></div><div class="pa-macro-detail" id="pm-detail"></div></div><div class="acts"><span id="pm-status" class="muted"></span><button data-pm-close>닫기</button>${canEdit?'<button data-pm-new>새 매크로</button><button data-pm-save>매크로 변경 저장</button>':''}<button class="primary" data-pm-apply>내용 넣기</button></div>`,(bg,close)=>{
      const chosen=()=>data[target].find(m=>m.id===selected);
      const status=()=>{
        $('#pm-status',bg).textContent=dirty?'매크로 변경사항 저장 전':'';
        $('[data-pm-apply]',bg).disabled=busy||dirty||!chosen()||!paEditable();
        if(canEdit){$('[data-pm-save]',bg).disabled=busy||!dirty;$('[data-pm-new]',bg).disabled=busy||data[target].length>=40;}
      };
      bg._guard=async()=>!busy&&(!dirty||await confirmBox('매크로 변경사항을 저장하지 않고 닫을까요?','닫기'));
      const list=()=>{
        $('#pm-list',bg).innerHTML=data[target].map(m=>`<button type="button" data-pm-id="${esc(m.id)}" class="${m.id===selected?'on':''}">${esc(m.title||'새 매크로')}</button>`).join('')||'<div class="muted">등록된 매크로가 없습니다.</div>';
        $$('[data-pm-id]',bg).forEach(b=>b.onclick=()=>{if(busy)return;selected=b.dataset.pmId;editing=false;draw();});
      };
      const draw=()=>{
        const m=chosen();list();
        $('#pm-detail',bg).innerHTML=m?`<div class="pa-macro-heading"><b>${esc(m.title||'새 매크로')}</b>${canEdit?'<button data-pm-edit>편집</button><button data-pm-del>삭제</button>':''}</div>${editing?`<label>제목<input id="pm-title" maxlength="60" value="${esc(m.title)}"></label><label>매크로 내용<textarea id="pm-body" maxlength="${target==='text'?2000:500}">${esc(m.body)}</textarea></label>`:`<div class="pa-macro-preview">${esc(m.body)}</div>`}`:'<div class="muted">왼쪽에서 매크로를 선택하세요.</div>';
        if(m&&canEdit){
          $('[data-pm-edit]',bg).onclick=()=>{if(busy)return;editing=!editing;draw();};
          $('[data-pm-del]',bg).onclick=async()=>{if(busy||!(await confirmBox('선택한 공용 매크로를 삭제 목록에 넣을까요? 변경 저장 시 반영됩니다.','삭제')))return;data[target]=data[target].filter(x=>x.id!==selected);selected=(data[target][0]||{}).id||'';dirty=true;editing=false;draw();};
          const title=$('#pm-title',bg),body=$('#pm-body',bg);
          if(title){title.oninput=()=>{m.title=title.value;dirty=true;status();};body.oninput=()=>{m.body=body.value;dirty=true;status();};}
        }
        status();
      };
      $('[data-pm-close]',bg).onclick=async()=>{if(await bg._guard())close();};
      if(canEdit){
        $('[data-pm-new]',bg).onclick=()=>{if(busy||data[target].length>=40)return;let id;do{id='m'+Math.random().toString(36).slice(2,12);}while(data[target].some(m=>m.id===id));data[target].push({id,title:'',body:''});selected=id;dirty=true;editing=true;draw();};
        $('[data-pm-save]',bg).onclick=async()=>{
          if(busy||!dirty)return;
          if(data[target].some(m=>!m.title.trim()||!m.body.trim()))return toast('매크로 제목과 내용을 입력하세요',true);
          busy=true;bg._lock=true;$$('#pm-detail input,#pm-detail textarea',bg).forEach(e=>e.disabled=true);status();
          try{const r=await api('pa',{op:'macroSave',base:rev,macros:data});data=JSON.parse(JSON.stringify(r.macros));rev=r.rev;dirty=false;editing=false;toast('공용 매크로를 저장했습니다');}
          catch(e){toast(e.message,true);}finally{busy=false;bg._lock=false;draw();}
        };
      }
      $('[data-pm-apply]',bg).onclick=()=>{if(busy||dirty||!chosen())return;if(paApplyMacro(target,chosen().body))close();};
      draw();
    },'wide pa-macro-modal');
  }

  // ---- 설정 (관리자) : 담당자 · 건당 기준분 · 그래픽카드 · 안내 문구 · 체크리스트 · 출고전 안내 문구
  function paCfg() {
    const D = S.pav.D;
    if (!(D.canConfig === true || (D.canConfig == null && D.who === 'admin'))) return toast('설정 변경 권한이 없습니다', true);
    const c0 = D.cfg || {}, users = D.users || [];
    const st = { base: c0.base || '', hand: (c0.hand || []).slice(), min: +c0.min || 0, gpus: (c0.gpus || []).slice(), phrases: (c0.phrases || []).slice(), pre: (c0.pre || []).slice(), checks: (c0.checks || []).map(x => ({ id: x.id, t: x.t })), calls: paCalls(c0).map(x => ({ id: /^k[0-9a-z]{1,12}$/.test(x.id) ? x.id : 'k' + Math.random().toString(36).slice(2, 8), t: x.t })) };
    const uName = id => (users.find(u => u[0] === id) || [id, id])[1];
    const opts = sel => users.map(([id, n, g]) => `<option value="${esc(id)}" ${id === sel ? 'selected' : ''}>${esc(n)} · ${esc(g)}</option>`).join('');
    const listEd = (k, lab, ph, obj) => `<div class="pa-ce"><div class="h"><b>${lab}</b><button data-add="${k}" class="sm">+ 추가</button></div><div class="L">${st[k].map((x, i) => `<div class="it"><input data-k="${k}" data-i="${i}" value="${esc(obj ? x.t : x)}" maxlength="${k === 'gpus' ? 20 : k === 'checks' || k === 'calls' ? 40 : 60}" placeholder="${ph}"><button data-up="${k}" data-i="${i}" title="위로" ${i ? '' : 'disabled'}>↑</button><button data-rm="${k}" data-i="${i}" title="빼기">✕</button></div>`).join('') || '<div class="muted">항목이 없습니다</div>'}</div></div>`;
    modal(`<h3>⚙ 프리미엄 사전안내 설정</h3><div class="pa-cfg" id="pa-cfgb"></div><div class="acts"><button data-c>취소</button><button class="primary" data-y>저장</button></div>`, (bg, close) => {
      const draw = () => {
        $('#pa-cfgb', bg).innerHTML = `<div class="pa-cg">
          <div class="pa-ce"><div class="h"><b>담당자</b></div>
            <label>기본 담당자</label><select id="pc-base"><option value="">(없음)</option>${opts(st.base)}</select>
            <label style="margin-top:10px">인계 담당자 <small class="muted">날짜별로 바꿔 쓸 수 있는 사람</small></label>
            <div class="pa-hand">${st.hand.map((id, i) => `<span>${esc(uName(id))}<button data-hrm="${i}" aria-label="빼기">✕</button></span>`).join('') || '<span class="muted">없음</span>'}</div>
            <select id="pc-hand"><option value="">+ 인계 담당자 추가</option>${opts('')}</select>
            <label style="margin-top:12px">건당 기준 시간</label><div class="row"><input id="pc-min" inputmode="numeric" value="${st.min}" style="width:80px"> <span class="muted">분 × 그날 안내한 주문 수 + 추가시간 = 기타시간</span></div></div>
          ${listEd('gpus', '그래픽카드 종류', '예: 5080')}
        </div><div class="pa-cg">
          ${listEd('checks', '안내 체크리스트', '예: 운송방법 안내', true)}
          ${listEd('calls', '다음날 이관 항목', '예: 다음날 이관', true)}<div class="muted" style="font-size:12px;margin:-4px 0 0 2px">주문 화면에 체크 항목으로 나옵니다 · 하나라도 체크하면 다음날 이관 목록에 올라가고 사유는 필수입니다</div>
        </div>`;
        $$('[data-k]', bg).forEach(el => (el.oninput = () => { const k = el.dataset.k, i = +el.dataset.i; if (k === 'checks' || k === 'calls') st[k][i].t = el.value; else st[k][i] = el.value; }));
        $$('[data-add]', bg).forEach(b => (b.onclick = () => { const k = b.dataset.add; if (k === 'checks' || k === 'calls') { const pf = k === 'checks' ? 'c' : 'k'; let id; do { id = pf + Math.random().toString(36).slice(2, 8); } while (st[k].some(x => x.id === id)); st[k].push({ id, t: '' }); } else st[k].push(''); draw(); const L = $$(`[data-k="${k}"]`, bg); if (L.length) L[L.length - 1].focus(); }));
        $$('[data-rm]', bg).forEach(b => (b.onclick = () => { st[b.dataset.rm].splice(+b.dataset.i, 1); draw(); }));
        $$('[data-up]', bg).forEach(b => (b.onclick = () => { const a = st[b.dataset.up], i = +b.dataset.i; [a[i - 1], a[i]] = [a[i], a[i - 1]]; draw(); }));
        $$('[data-hrm]', bg).forEach(b => (b.onclick = () => { st.hand.splice(+b.dataset.hrm, 1); draw(); }));
        $('#pc-base', bg).onchange = e => { st.base = e.target.value; st.hand = st.hand.filter(x => x !== st.base); draw(); };
        $('#pc-hand', bg).onchange = e => { const v = e.target.value; if (v && v !== st.base && !st.hand.includes(v)) st.hand.push(v); draw(); };
        $('#pc-min', bg).oninput = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 2); st.min = +e.target.value || 0; };
      };
      draw();
      $('[data-c]', bg).onclick = close;
      $('[data-y]', bg).onclick = async () => {
        const clean = a => a.map(x => String(x).trim()).filter(Boolean);
        const cfg = { base: st.base, hand: st.hand, min: st.min, gpus: clean(st.gpus), phrases: clean(st.phrases), pre: clean(st.pre), checks: st.checks.map(x => ({ id: x.id, t: String(x.t).trim() })).filter(x => x.t), calls: st.calls.map(x => ({ id: x.id, t: String(x.t).trim() })).filter(x => x.t) }; if (!cfg.calls.length) cfg.calls = [{ id: 'k' + Math.random().toString(36).slice(2, 8), t: '다음날 이관' }]; cfg.callT = cfg.calls[0].t;
        try { const r = await api('pa', { op: 'cfg', cfg }); D.cfg = r.cfg; close(); toast('설정을 저장했습니다'); paFetch(true); } catch (e) { toast(e.message, true); }
      };
    }, 'wide pa-cfgm');
  }
  // ---- 엑셀 (보이는 날짜 · 묶음 포함)
  async function paXlsx(V) {
    const D = S.pav.D, cfg = D.cfg || {}, ds = D.date;
    const EJ = await loadLib('ExcelJS', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
    const wb = new EJ.Workbook(), ws = wb.addWorksheet('사전안내', { views: [{ state: 'frozen', ySplit: 3 }] });
    const H = ['시간대', '주문번호', '운송', '구분', '환산', '수량', '조립', '상태', '그래픽카드', '분리배송', '안정화', '출고전 재안내', '고객 안내내용', '출고전 추가안내', '체크리스트', '다음날 이관', '안내', '안내 이력','이관 사유','운송방법 변경요청','변경 요청 내용'];
    ws.columns = [10, 12, 11, 14, 7, 6, 9, 9, 11, 8, 8, 10, 60, 30, 10, 8, 8, 50,30,12,35].map(w => ({ width: w }));
    ws.mergeCells(1, 1, 1, H.length); const t = ws.getCell(1, 1); t.value = ds + ' 프리미엄 사전안내 · 담당 ' + ((D.day || {}).uname || ''); t.font = { bold: true, size: 14 }; ws.getRow(1).height = 26;
    const hr = ws.getRow(3); H.forEach((h, i) => { const c = hr.getCell(i + 1); c.value = h; c.font = { bold: true }; c.alignment = { horizontal: 'center', vertical: 'middle' }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE9F1FF' } }; });
    let r = 4;
    V.main.concat(V.bundles).forEach(o => {
      const I = o._, today = I.today, ck = (cfg.checks || []).map(c => (o.checks || {})[c.id] ? '■' : '□').join('');
      const vals = [o.grp, o.no, o.ship, o.tags, +o.conv || 0, +o.qty || 0, o.asm, o.st, o.gpu, o.split, o.grp === '안정화' || o.grp === '미처리' ? 'O' : '', o.recall + (o.recall === 'O' ? (o.recallDone ? ' (완료)' : ' (대기)') : ''),
        today ? today.t : '', o.extra, ck + ' ' + I.nck + '/' + I.tck, today && today.call ? 'O' : '', PA_STL[I.st], I.H.filter(h => h.d !== ds).map(h => h.d.slice(5) + (h.call ? ' 이관: '+(h.callReason||'') : '')+(h.shipChange?' 운송변경: '+(h.shipChangeNote||''):'') + ' ' + (h.t || '')).join('\n'),today?.callReason||'',o.shipChange?'O':'',o.shipChangeNote||''];
      const row = ws.getRow(r++); vals.forEach((v, i) => { const c = row.getCell(i + 1); c.value = v; c.alignment = { vertical: 'top', wrapText: true, horizontal: [12, 13, 17].includes(i) ? 'left' : 'center' }; });
    });
    saveBlob(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), ds + '_프리미엄_사전안내.xlsx');
    toast('엑셀을 내려받았습니다');
  }
