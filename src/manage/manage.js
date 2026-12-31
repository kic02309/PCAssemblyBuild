  // ------------------------------------------------ 관리
  function setManageMonth(ym) {
    const p = S.periods.find(p => p.ym === ym);
    if (!p) { toast('해당 귀속월 기간이 없습니다', true); return; }
    S.mMode = 'range';
    S.mRange = { start: p.start, end: p.end || S.today, q: 'm', ym: p.ym };
    renderManage();
  }
  let manageReads = new WeakMap();
  async function renderManage(force = false) {
    const main = $('#main');
    if (!S.periods.length && !S.me.period) { main.innerHTML = '<div class="warn">아직 월 기간이 없습니다.</div>'; return; }
    S.mMode = S.mMode || 'month'; S.mView = S.mView || 'list'; S.mSort = S.mSort || { k: 'group', d: 1 };
    const monthRange = S.mMode === 'range' && S.mRange && S.mRange.q === 'm';
    const ym = monthRange ? S.mRange.ym : S.manageYm || (curPeriod() || {}).ym;
    if (!S.mRange) S.mRange = { start: C.addDays(S.today, -6), end: S.today };
    if (!(ym || S.mMode === 'range')) return drawManage(null, ym, false);
    // 직전에 본 목록을 먼저 보여주고, 뒤에서 새로 받아 바뀐 게 있으면 다시 그림
    const key = S.mMode === 'range' && !monthRange ? 'R|' + S.mRange.start + '|' + S.mRange.end : 'M|' + ym;
    S._mcache = S._mcache || {}; S._mkey = key; S._mym = ym;
    const cached = S._mcache[key], reads = manageReads, preview = !!(S.pv || S.mpv);
    const recent = cached && reads.get(cached);
    if (!force && !preview && recent?.token === S.token && recent.key === key && Date.now() - recent.at < 30000) {
      return drawManage(cached, ym, false);
    }
    if (cached) drawManage(cached, ym, true); else main.innerHTML = '<div class="muted" style="padding:30px">불러오는 중…</div>';
    let r; const tk = S.token;
    try {
      r = S.mMode === 'range' && !monthRange ? await api('listUsers', { start: S.mRange.start, end: S.mRange.end }) : await api('listUsers', { ym });
    } catch (e) {
      if (cached && S._mkey === key) { const refresh = $('#mrefresh'); if (refresh) refresh.disabled = false; const st = $('#mstale'); if (st) st.textContent = '갱신 실패 — 이전 목록'; toast(e.message, true); return; }
      main.innerHTML = '<div class="warn">' + esc(e.message) + '</div><button id="mback">돌아가기</button>';
      $('#mback').onclick = () => { S.mMode = 'month'; renderManage(); }; return;
    }
    if (tk !== S.token) return;
    const same = cached && JSON.stringify(cached) === JSON.stringify(r);
    S._mcache[key] = same ? cached : r;
    if (!preview) reads.set(S._mcache[key], { token: tk, key, at: Date.now() });
    if (S.view !== 'manage' || S._mkey !== key) return;
    { const rg = r.range || (r.period ? { start: r.period.start, end: r.period.end || S.today } : null);          // v28.52 : 11월 귀속부터 지원 보정 준비
      if (rg && ymsIn(rg.start, rg.end).some(adjOn)) { await adjPrep(rg.start, rg.end); if (S.view !== 'manage' || S._mkey !== key) return; return drawManage(S._mcache[key], ym, false); } }
    if (same) { const refresh = $('#mrefresh'); if (refresh) refresh.disabled = false; const st = $('#mstale'); if (st) st.remove(); return; }
    drawManage(r, ym, false);
  }
  function drawManage(r, ym, stale) {
    if (r && S.mMode === 'range' && S.mRange.q === 'm') {
      S.mRange.start = r.range.start; S.mRange.end = r.range.end;
    }
    const main = $('#main');
    let html = '';
    if (r) {
      const xym = r.period ? r.period.ym : null; S._gym = xym;
      const all = r.users.concat((r.pending || []).map(p => ({ id: 'pend:' + p.name, name: p.name, group: p.group, role: '일반', pend: true, items: [], last: '', target: 0, title: p.title || '', empno: p.empno || '', seq: p.seq, mg: [] })));   // v28.23 : 가입 안 한 명단도
      const list = all.filter(u => (!S.manageGroup || S.manageGroup.split(',').includes(u.group)) && (!S.manageQuery || [u.name, u.group, u.title, u.empno].some(v => String(v || '').toLowerCase().includes(S.manageQuery.toLowerCase())))).map(u => {
        const rg = r.range || (r.period ? { start: r.period.start, end: r.period.end || S.today } : {}), its = adjItems(u.name, u.items, rg.start, rg.end);   // v28.52 : 지원 보정
        const tg = effT(u.target, xym), m = C.calcMonth(its, tg, minsYm(xym)), hits = dayHits(m.daily, tg, xym);   // v28.51 : 목표 기준 · 달성일 · 미달일
        let qty = 0, conv = 0, ship = 0;
        let adjN = 0, sup = 0, act = 0;
        its.forEach(it => { const s = it.sum || {}, P = C.qtyParts(s); qty += P.asm; ship += P.ship; const e = C.sumDay(s, minsOf(it.date)).e2; conv += e; if (it._adj && it._adj.kind) { adjN++; sup += it._adj.support; act += it._adj.actual; } });   // v28.24 : 조립수량 (출고 · 반조 · 제조 따로)
        return Object.assign({ m, qty, ship, conv, mq: m.mq, days: wdTot(m), tg, hit: hits.ok, miss: hits.miss, adjN, adjSup: sup }, u, { items: its, rawItems: u.items });
      });
      // 그룹 순서 → 매니저 · 파트장 · 사원 → 사번(입사 순) → 이름
      const grpKey = u => userKey(u, r.groups);
      const SK = {
        name: u => u.name, group: u => grpKey(u), days: u => u.days, last: u => u.last || '', target: u => u.target,
        qty: u => u.qty, conv: u => u.conv, f7: u => u.items.length ? u.m.f7 : -1, i7: u => u.items.length ? u.m.i7 : -1, share: u => u.qty || 0, c8: u => u.tg && u.items.length ? u.m.c8 : -1, hit: u => u.tg && u.items.length ? u.hit : -1, miss: u => u.tg && u.items.length ? u.miss : -1,
      };
      const sk = SK[S.mSort.k] || SK.group;
      list.sort((a, b) => { const x = sk(a), y = sk(b); return (typeof x === 'string' ? x.localeCompare(y, 'ko') : x - y) * S.mSort.d; });
      S._mlist = list;
      const act = list.filter(u => u.items.length);
      const withT = act.filter(u => u.tg);
      const hi = withT.filter(u => rateCls(u.m.c8, xym) === 'r-hi').length, lo = withT.filter(u => rateCls(u.m.c8, xym) === 'r-lo').length;
      html += pageHead($('.czn') ? '월 업무현황' : '일일 업무현황', dailyTabs('manage')) + `<div class="pgb">
      <div class="toolbar manage-toolbar">
        <div class="seg rq"><button data-mm="month" class="${S.mMode === 'month' ? 'on' : ''}">귀속월</button>${[['d', '당일'], ['w', '주'], ['m', '월'], ['q', '분기']].concat(can('stats') ? [['y', '연 (통계)']] : []).map(([k, t]) => `<button data-rq="${k}" class="${S.mMode === 'range' && S.mRange.q === k ? 'on' : ''}">${t}</button>`).join('')}<button data-mm="range" class="${S.mMode === 'range' && !S.mRange.q ? 'on' : ''}" title="날짜를 직접 고르기">직접</button></div>
        ${S.mMode === 'month' ? `<select id="mym">${periodOptions(ym)}</select>${periodChip(r.period)}`
          : S.mRange.q === 'm' ? `<div class="manage-monthbar">
               <div class="manage-monthnav"><button id="monthPrev" title="이전달" aria-label="이전달">‹</button>
                 <strong>${S.mRange.ym.slice(0, 4)}년 ${+S.mRange.ym.slice(5, 7)}월</strong>
                 <button id="monthNext" title="다음달" aria-label="다음달">›</button></div>
               <div class="manage-monthdates"><input type="date" id="rs" value="${S.mRange.start}" aria-label="조회 시작일"><span>~</span><input type="date" id="re" value="${S.mRange.end}" aria-label="조회 종료일"></div>
               <span class="muted manage-monthref">${xym ? '목표는 ' + ymLabel(xym) + ' 기준' : '해당 기간의 귀속월 없음'}</span></div>`
          : `<input type="date" id="rs" value="${S.mRange.start}"> ~ <input type="date" id="re" value="${S.mRange.end}"><button class="primary" id="rgo">조회</button>
             <span class="muted">${xym ? '목표는 ' + ymLabel(xym) + ' 기준' : '해당 기간의 귀속월 없음'}</span>`}
        <button type="button" id="mrefresh" ${stale ? 'disabled' : ''}>새로고침</button>
        ${stale ? '<span class="chip" id="mstale">갱신 중…</span>' : ''}
        <span style="flex:1"></span>
        <div class="seg"><button data-mv="list" class="${S.mView === 'list' ? 'on' : ''}">인원별 목록</button><button data-mv="board" class="${S.mView === 'board' ? 'on' : ''}">일자별 현황판</button></div>
        <span class="progress hide" id="pg"><i></i></span><span class="muted" id="pgt"></span>

        ${canMonthlyExport() ? `<span class="monthly-download"><small>관리자 다운로드</small><button id="zip" ${xym ? '' : 'disabled'}>⬇ 엑셀 전체 (zip)</button><button id="zipo" class="sm" ${xym ? '' : 'disabled'} title="원본 양식으로 전체 (지원 보정 전)">원본 양식 zip</button></span>` : ''}
      </div>
      ${(() => { const on = S.manageGroup ? S.manageGroup.split(',') : [], has = new Set(r.users.map(u => u.group)), ch = mgChips(r.groups).filter(([, gs]) => gs.some(g => has.has(g)));
        return `<div class="gchips"><span class="muted">그룹</span><button data-gg="" class="${on.length ? '' : 'on'}">전체</button>${ch.map(([t, gs]) => `<button data-gg="${esc(gs.join(','))}" class="${gs.every(g => on.includes(g)) ? 'on' : ''}">${gdot(gs[0]).replace(/>[^<]*$/, '>')}${esc(t)}</button>`).join('')}</div>`; })()}
      ${S.gtOpen && S.mView === 'list' && S.mMode === 'month' && xym && !isRO() ? `<div class="gtbar"><b>그룹 목표 한꺼번에</b>
        <select id="gtg">${r.groups.filter(g => g !== '팀장').map(g => `<option ${g === (S.manageGroup || '').split(',')[0] ? 'selected' : ''}>${g}</option>`).join('')}</select> 일반 인원 전체를
        <select id="gtv"><option value="">목표 선택</option>${C.TARGETS.map(t => `<option>${t}</option>`).join('')}</select>(으)로 <button id="gtgo">적용</button>
        <span class="muted">${ymLabel(xym)} 목표 · 적용 후 사람별로 수정 가능</span><span style="flex:1"></span><button class="sm" id="gtx">닫기</button></div>` : ''}
      <div id="mbody"></div></div>`;
    }
    if (!r) html = `<div class="ph"><h1>월 업무현황</h1></div><div class="card" style="padding:28px;line-height:1.9;max-width:720px"><b style="font-size:16px">열린 귀속월이 없습니다</b><br>
      <span class="muted">데이터 초기화로 귀속월 기간도 함께 지워졌습니다. 귀속월을 열면 인원 목록이 다시 나옵니다.</span>
      <div class="row" style="gap:8px;margin-top:12px">${canSetPage() && !isRO() ? '<button class="primary" id="mgoset">운영 설정 › 월 기간 · 마감에서 귀속월 열기</button>' : ''}<button id="mrange">날짜로 직접 보기</button></div></div>`;   // v28.28 : 귀속월 없을 때 빈 화면 대신 안내
    main.innerHTML = html; bindDailyTabs();
    if (r && window.CZFilterV4) {
      const groupChoices = mgChips(r.groups).map(([label, gs]) => ({ label, value: gs.join(',') }));
      const mn = S.mMode === 'month' ? '귀속월' : S.mRange.q === 'm' ? '월간' : S.mRange.q === 'd' ? '당일' : S.mRange.q === 'w' ? '주간' : S.mRange.q === 'q' ? '분기' : '기간 지정';
      const current = (S.mMode === 'month' || S.mRange.q === 'm') ? ym : (S.mRange.start === S.mRange.end ? S.mRange.start : S.mRange.start + ' ~ ' + S.mRange.end);
      const moveMonth = step => {
        const base = (S.mMode === 'month' ? ym : S.mRange.ym) || ym;
        const dt = new Date(+base.slice(0, 4), +base.slice(5, 7) - 1 + step, 1);
        const next = dt.getFullYear() + '-' + C.pad(dt.getMonth() + 1);
        if (!S.periods.some(p => p.ym === next)) return toast('해당 귀속월 기간이 없습니다', true);
        if (S.mMode === 'month') { S.manageYm = next; renderManage(); }
        else setManageMonth(next);
      };
      const bar = window.CZFilterV4.mount($('.pgb', main), {
        id: 'manage', modes: ['귀속월', '당일', '주간', '월간', '분기', '연간'], mode: mn,
        label: current, groups: [{ label: '전체 그룹', value: '' }, ...groupChoices], selected: S.manageGroup || '',
        todayLabel: '이번 달', onToday: async () => { await refreshWorkPeriods(); if (!bar.isConnected || S.view !== 'manage') return; S.mMode = 'month'; S.manageYm = null; renderManage(); },
        range: { type: 'date', from: S.mRange.start, to: S.mRange.end, note: '기간 직접 조회는 실제 날짜 기준이며, 귀속월 선택은 기존 마감 기간을 따릅니다.' },
        onStep: step => { if (S.mMode === 'month' || S.mRange.q === 'm') return moveMonth(step);
          const days = Math.max(1, Math.round((new Date(S.mRange.end) - new Date(S.mRange.start)) / 86400000) + 1);
          S.mRange = Object.assign({}, S.mRange, { start: C.addDays(S.mRange.start, step * days), end: C.addDays(S.mRange.end, step * days) }); renderManage(); },
        onMode: mode => {
          if (mode === '연간') { const V = stState(); V.unit = 'year'; V.anchor = null; V.custom = null; go('stats'); return; }
          if (mode === '귀속월') { S.mMode = 'month'; S.manageYm = S.manageYm || (curPeriod() || {}).ym; return renderManage(); }
          if (mode === '월간') return setManageMonth((periodOf(S.today) || curPeriod() || {}).ym);
          const t = S.today, y = +t.slice(0, 4), mo = +t.slice(5, 7), pad = C.pad;
          const start = mode === '당일' ? t : mode === '주간' ? C.addDays(t, -((new Date(t + 'T00:00:00').getDay() + 6) % 7)) : y + '-' + pad(Math.floor((mo - 1) / 3) * 3 + 1) + '-01';
          S.mMode = 'range'; S.mRange = { start, end: t, q: mode === '당일' ? 'd' : mode === '주간' ? 'w' : 'q' }; renderManage();
        },
        onRange: (from, to) => { S.mMode = 'range'; S.mRange = { start: from, end: to, q: '' }; renderManage(); },
        onGroup: key => { S.manageGroup = window.CZFilterV4.toggle(S.manageGroup, key).join(','); const c0 = S._mcache && S._mcache[S._mkey]; if (c0 && S.view === 'manage') drawManage(c0, S._mym, false); else renderManage(); },   // v28.83 : 그룹 바꿀 때 이미 받은 목록을 다시 그림 (서버 재조회 없음)
        onSearch: () => { const k = $('#czfMKeyword'); if (k) S.manageQuery = k.value.trim(); renderManage(); },
        onReset: () => { S.manageGroup = ''; S.manageQuery = ''; S.mMode = 'month'; S.manageYm = null; renderManage(); },
        onDetail: (open, detail) => { if (open) detail.innerHTML = '<label class="muted">이름·사번 검색 <input id="czfMKeyword" placeholder="이름 / 사번" style="margin-left:8px;width:170px" value="' + esc(S.manageQuery || '') + '"></label><button id="czfMApply" class="sm primary" style="margin-left:7px">적용</button>'; if (open) { const b = $('#czfMApply'); b.onclick = () => { S.manageQuery = $('#czfMKeyword').value.trim(); renderManage(); }; } },
        onError: e => toast(e.message, true), extra: goalBar(r.period ? r.period.ym : null)
      });
      bindGoalBar(() => drawManage(r, ym, false));
      if (MBV()) slimBar(bar, r, stale, mn); else if (S.manageQuery) { const b = bar.querySelector('[data-czf-detail]'); if (b) b.click(); }
    }
    if (!r) { if ($('#mgoset')) $('#mgoset').onclick = () => go('setperiod'); $('#mrange').onclick = () => { S.mMode = 'range'; renderManage(); }; }
    if (r) {
      const xym = r.period ? r.period.ym : null;
      if (S.mView === 'board') renderBoard(r); else renderMList(r);
      const refresh = $('#mrefresh');
      if (refresh) refresh.onclick = () => renderManage(true);
      $$('[data-mm]').forEach(b => (b.onclick = () => { S.mMode = b.dataset.mm; if (S.mMode === 'range') S.mRange = Object.assign({}, S.mRange, { q: '' }); renderManage(); }));
      $$('[data-mv]').forEach(b => (b.onclick = () => { S.mView = b.dataset.mv; renderManage(); }));
      if ($('#mym')) $('#mym').onchange = e => { S.manageYm = e.target.value; renderManage(); };
      if ($('#rgo')) $('#rgo').onclick = () => { S.mRange = { start: $('#rs').value, end: $('#re').value, q: '' }; renderManage(); };
      // '월' 조회: 귀속월로 이동하고 서버의 기존 귀속월 범위 규칙을 재사용
      const moveManageMonth = step => {
        const d = new Date(+S.mRange.ym.slice(0, 4), +S.mRange.ym.slice(5, 7) - 1 + step, 1);
        const m = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        setManageMonth(m);
      };
      if ($('#monthPrev')) $('#monthPrev').onclick = () => moveManageMonth(-1);
      if ($('#monthNext')) $('#monthNext').onclick = () => moveManageMonth(1);
      // 날짜 달력에서 직접 범위를 바꾸면 별도 '조회' 클릭 없이 즉시 반영하고 직접 모드로 표시
      if ($('#monthPrev')) ['rs', 're'].forEach(id => {
        $('#' + id).onchange = () => {
          const start = $('#rs').value, end = $('#re').value;
          if (!start || !end || start > end) return toast('조회 시작일과 종료일을 확인하세요', true);
          S.mRange = { start, end, q: '' };
          renderManage();
        };
      });
      // 주(월~일) · 분기 · 연은 기존 범위, 월은 관리자 귀속월 설정 사용
      $$('[data-rq]').forEach(b => (b.onclick = () => {
        const t = S.today, y = +t.slice(0, 4), mo = +t.slice(5, 7), pd = n => String(n).padStart(2, '0'), k = b.dataset.rq;
        if (k === 'y') { const V = stState(); V.unit = 'year'; V.anchor = null; V.custom = null; return go('stats'); }     // 1년은 사람별 목록이 너무 커서 통계(연간)로
        if (k === 'm') return setManageMonth((periodOf(t) || curPeriod() || {}).ym);
        const st = k === 'd' ? t : k === 'w' ? C.addDays(t, -((new Date(t + 'T00:00:00').getDay() + 6) % 7)) : k === 'm' ? t.slice(0, 8) + '01' : k === 'q' ? y + '-' + pd(Math.floor((mo - 1) / 3) * 3 + 1) + '-01' : y + '-01-01';
        S.mMode = 'range'; S.mRange = { start: st, end: t, q: k }; renderManage();
      }));
      $$('[data-gg]').forEach(b => (b.onclick = () => {                    // v28.21 : 그룹 여러 개 고르기 (누를 때마다 켜고 끄기)
        const gs = b.dataset.gg ? b.dataset.gg.split(',') : []; let on = S.manageGroup ? S.manageGroup.split(',') : [];
        on = !gs.length ? [] : gs.every(g => on.includes(g)) ? on.filter(x => !gs.includes(x)) : on.concat(gs.filter(g => !on.includes(g)));
        S.manageGroup = on.join(','); renderManage();
      }));
      if ($('#zip')) $('#zip').onclick = () => { if (xym) void zipAll(xym); };
      if ($('#zipo')) $('#zipo').onclick = () => { if (xym) void zipAll(xym, true); };
      S._musers = r.users;
      if ($('#bimp')) $('#bimp').onclick = bulkImport;
      if ($('#gtx')) $('#gtx').onclick = () => { S.gtOpen = false; renderManage(); };
      if ($('#gtgo')) $('#gtgo').onclick = async () => {
        const g = $('#gtg').value, v = $('#gtv').value;
        if (!v) return toast('목표를 선택하세요', true);
        const n = r.users.filter(u => u.group === g && u.role === '일반').length;
        if (!n) return toast(g + '에 일반 인원이 없습니다', true);
        if (!(await confirmBox('<b>' + esc(g) + '</b> 일반 인원 <b>' + n + '명</b>의 ' + ymLabel(xym) + ' 목표를 <b>' + v + '</b>(으)로 정합니다.<br><span class="muted">이미 정해 둔 사람의 목표도 바뀝니다.</span>', '적용'))) return;
        try { const x = await api('setTargetGroup', { group: g, ym: xym, target: v }); toast(g + ' ' + x.count + '명 목표 ' + v); S._mcache = {}; S.pc = {}; renderManage(); } catch (e) { toast(e.message, true); }
      };
    }
  }
  // 미리보기 (배포 전) : 월 업무현황 위쪽 줄이기 — 공통 막대는 그대로 두고 이 화면에서만 자리를 옮김
  const MBV = () => { try { return localStorage.getItem('mbv') || ''; } catch (e) { return ''; } };
  function slimBar(bar, r, stale, mn) {
    const V = MBV(), q = s => bar.querySelector(s), el = (c, h) => { const d = document.createElement('div'); d.className = c; d.innerHTML = h || ''; return d; };
    const tb = $('.manage-toolbar'), xym = r.period ? r.period.ym : null, cur = (curPeriod() || {}).ym, away = S.mMode !== 'month' || (S.manageYm && S.manageYm !== cur);
    const modes = q('.czf-modes'), step = q('.czf-step'), groups = q('.czf-groups'), gm = q('.gmode'), gc = q('#gcrit'), dates = q('.czf-popdates'), note = q('.czf-pop .czf-note'), ap = q('[data-czf-apply]'), today = q('[data-czf-today]'), reset = q('[data-czf-reset]');
    const view = tb.querySelector('[data-mv]').parentElement, dl = tb.querySelector('.monthly-download'), rf = $('#mrefresh');
    if (step && r.period && S.mMode === 'month') q('.czf-date').insertAdjacentHTML('beforeend', `<em class="mb-st${r.period.status === '마감' ? ' end' : ''}">${stale ? '갱신 중' : r.period.status === '마감' ? '마감' : '진행중'}</em>`);
    const find = el('mb-find', `<input id="czfMKeyword" placeholder="이름 · 사번 찾기" value="${esc(S.manageQuery || '')}">${S.manageQuery ? '<button data-fx title="찾기 지우기">✕</button>' : ''}`);
    const goFind = v => { S.manageQuery = v.trim(); renderManage(); };
    find.querySelector('input').onkeydown = e => { if (e.key === 'Enter') goFind(e.target.value); }; if (S.manageQuery) find.querySelector('[data-fx]').onclick = () => goFind('');
    const tm = tMode() === 't', more = el('mb-more', `<button type="button" class="mb-mb">더보기 ▾</button><div class="mb-pop" hidden></div>`), pop = more.querySelector('.mb-pop');
    const sec = (t, ...n) => { const s = el('mb-sec', `<b>${t}</b>`), b = el('mb-sb'); n.filter(Boolean).forEach(x => b.appendChild(x)); s.appendChild(b); pop.appendChild(s); return s; };
    const rg = el('mb-dates'); rg.append(dates, ap); ap.textContent = '적용'; sec('기간 직접 지정', rg);
    if (V === 'B') { const t = el('mb-tb'); t.id = 'mbtb'; sec('팀 효율 계산', t); }
    { const lb = gm.querySelector('.muted'); if (lb) lb.remove(); } sec('목표 기준', gm, gc);
    if (dl) { const s = dl.querySelector('small'); if (s) s.remove(); sec('엑셀 받기 (관리자)', dl); }
    today.textContent = '이번 달로'; rf.textContent = '새로고침'; reset.textContent = '↻ 조건 모두 지우기'; const foot = el('mb-foot'); foot.append(rf, reset); pop.appendChild(foot);
    more.querySelector('.mb-mb').onclick = e => { pop.hidden = !pop.hidden; e.stopPropagation(); };
    const cond = [tm ? '팀 목표 기준' : '', mn === '기간 지정' ? '기간 직접 지정' : ''].filter(Boolean).map(t => `<span class="mb-c">${t}</span>`).join('');
    const L = el('mb-l');
    if (V === 'A') {
      L.append(modes, step); if (away) L.append(today); L.append(groups, el('mb-sp'), view, el('mb-cs', cond), more);
      bar.className = 'czf-v4 mbz mbA'; bar.replaceChildren(L); $('#mbody').insertAdjacentHTML('beforebegin', '<div id="mbrow" class="mb-r"></div>'); $('#mbrow').appendChild(find);
    } else {
      const ms = el('mb-ms', `<select aria-label="조회 단위">${[...modes.querySelectorAll('button')].map(b => `<option ${b.classList.contains('on') ? 'selected' : ''}>${b.textContent}</option>`).join('')}${mn === '기간 지정' ? '<option selected>기간 지정</option>' : ''}</select>`);
      ms.querySelector('select').onchange = e => { const b = [...modes.querySelectorAll('button')].find(x => x.textContent === e.target.value); if (b) b.click(); }; modes.hidden = true; ms.appendChild(modes);
      const on = [...groups.querySelectorAll('.on')].map(b => b.textContent), gd = el('mb-gd', `<button type="button" class="mb-mb">${on.join(' · ')} ▾</button><div class="mb-pop l" hidden></div>`); gd.querySelector('.mb-pop').appendChild(groups);
      gd.querySelector('.mb-mb').onclick = e => { const p = gd.querySelector('.mb-pop'); p.hidden = !p.hidden; e.stopPropagation(); };
      L.append(el('mb-h', $('#main .ph h1').textContent), ms, step); if (away) L.append(today); L.append(gd, find, el('mb-sp'), (() => { const t = el('mb-row'); t.id = 'mbrow'; return t; })(), view, el('mb-cs', cond), more);
      bar.className = 'czf-v4 mbz mbB'; bar.replaceChildren(L); const ph = $('#main .ph'); ph.style.display = 'none';
    }
    tb.style.display = 'none';
  }
  function openUser(u, what, date, xym) {
    const tgt = { id: u.id, name: u.name, group: u.group, role: u.role };
    S.target = tgt; S.day = null;
    if (what === 'day') go('input', { date: date || u.last || S.today });
    else { S.monthYm = xym; go('month', { ym: xym }); }
  }
  // ---- v28.18 : 기타시간 [사유 + 분] — 줄마다 사유 필수 · 칸 값 = 합계 (doc.otherR = [{k, r, m}])
  const OTH_L = Object.fromEntries(C.OTHER);
  function othLines(doc) {
    const L = (Array.isArray(doc.otherR) ? doc.otherR : []).map(x => ({ k: x.k, r: x.r || '', m: +x.m || 0, ...(x.mr ? { mr: x.mr } : {}) })).filter(x => OTH_L[x.k] && x.m > 0);
    C.OTHER.forEach(([k]) => { const sum = L.filter(x => x.k === k).reduce((a, x) => a + x.m, 0), cur = C.num((doc.other || {})[k]); if (cur > sum) L.push({ k, r: '', m: cur - sum }); });   // 예전 입력 (사유 없이 들어간 분)
    return L;
  }
  function othEditor(doc, k0, opt) {
    let L = othLines(doc).map(x => Object.assign({}, x)); const ro = !!opt.ro;
    if (!ro && (k0 ? !L.some(x => x.k === k0) : !L.length)) L.push({ k: k0 || 'U7', r: '', m: 0 });
    modal(`<h3>⏱ ${esc(opt.title || '기타시간')}</h3><div class="muted" style="margin:-4px 0 10px">${ro ? '보기만 가능' : '한 줄 = 한 건 · <b>사유를 꼭 적어야 저장됩니다</b> · 시간을 더할 때마다 새 줄로'}</div>
      <div class="otl" id="otl"></div>${ro ? '' : '<button id="otadd" class="sm" style="margin-top:8px">+ 한 줄 더</button>'}
      <div class="ots" id="ots"></div>
      <div class="acts"><button data-c>${ro ? '닫기' : '취소'}</button>${ro ? '' : '<button class="primary" data-y>저장</button>'}</div>`, (bg, close) => {
      const draw = () => {
        $('#otl', bg).innerHTML = L.map((x, i) => `<div class="otr" data-i="${i}">
          <select data-f="k" ${ro ? 'disabled' : ''}>${C.OTHER.map(([k, l]) => `<option value="${k}" ${k === x.k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <input data-f="r" value="${esc(x.r)}" placeholder="사유 (예: 3번 라인 포장 지원)" maxlength="60" ${ro ? 'readonly' : ''} class="${!x.r && x.m ? 'bad' : ''}">
          <input data-f="m" value="${x.m || ''}" inputmode="numeric" placeholder="분" style="width:70px;text-align:right" ${ro ? 'readonly' : ''}><span class="muted">분</span>
          ${ro ? '' : '<button data-x title="이 줄 빼기">✕</button>'}</div>`).join('') || '<div class="muted" style="padding:10px">기타시간이 없습니다</div>';
        const by = {}; L.forEach(x => (by[x.k] = (by[x.k] || 0) + (+x.m || 0)));
        $('#ots', bg).innerHTML = Object.keys(by).filter(k => by[k]).map(k => `${OTH_L[k]} <b>${by[k]}분</b>`).join(' · ') || '';
        $$('.otr', bg).forEach(row => { const i = +row.dataset.i;
          $$('[data-f]', row).forEach(el => (el.oninput = el.onchange = () => { const f = el.dataset.f; L[i][f] = f === 'm' ? Math.min(720, parseInt(el.value.replace(/\D/g, ''), 10) || 0) : el.value; if (f === 'm') { el.value = L[i].m || ''; const by2 = {}; L.forEach(x => (by2[x.k] = (by2[x.k] || 0) + (+x.m || 0))); $('#ots', bg).innerHTML = Object.keys(by2).filter(k => by2[k]).map(k => `${OTH_L[k]} <b>${by2[k]}분</b>`).join(' · '); } if (f === 'k') draw(); }));
          const xb = $('[data-x]', row); if (xb) xb.onclick = () => { L.splice(i, 1); draw(); };
        });
      };
      draw();
      $('[data-c]', bg).onclick = close;
      if (ro) return;
      $('#otadd', bg).onclick = () => { L.push({ k: k0 || 'U7', r: '', m: 0 }); draw(); const ins = $$('.otr input[data-f="r"]', bg); ins[ins.length - 1].focus(); };
      $('[data-y]', bg).onclick = () => {
        const keep = L.filter(x => x.m > 0);
        const bad = keep.filter(x => String(x.r).trim().length < 2);
        if (bad.length) { draw(); return toast('사유를 적어야 저장됩니다 (' + bad.map(x => OTH_L[x.k]).join(', ') + ')', true); }
        doc.otherR = keep.map(x => ({ k: x.k, r: String(x.r).trim(), m: x.m, ...(x.mr ? { mr: x.mr } : {}) }));
        doc.other = {}; doc.otherR.forEach(x => (doc.other[x.k] = (doc.other[x.k] || 0) + x.m));
        if (!doc.otherR.length) delete doc.otherR;
        close(); opt.onSave && opt.onSave(doc);
      };
    }, 'otm');
  }
  // v28.87: 주문 메모 → 기존 기타시간 한 줄. SQL/계산식은 변경하지 않는다.
  function othMemoItems(doc) {
    const seen = {};
    return (doc.rows || []).flatMap((row, i) => {
      const memo = String(row.memo || '').trim(); if (!memo) return [];
      const order = String(row.o || '').trim(), stem = JSON.stringify([order, row.k || '', memo]);
      const occurrence = seen[stem] || 0; seen[stem] = occurrence + 1;
      return [{ ref: JSON.stringify([order, row.k || '', memo, occurrence]), order, memo, row: i + 1 }];
    });
  }
  function othMemoApply(doc, item, category, minutes) {
    if (!Object.prototype.hasOwnProperty.call(OTH_L, category) || !Number.isInteger(minutes) || minutes < 1 || minutes > 720) throw new Error('항목과 시간(1~720분)을 확인하세요');
    if (!othMemoItems(doc).some(x => x.ref === item.ref)) throw new Error('주문 메모가 변경됐습니다. 다시 불러오세요');
    const next = JSON.parse(JSON.stringify(doc)), lines = othLines(next);
    const matches = lines.map((x, i) => x.mr === item.ref ? i : -1).filter(i => i >= 0);
    if (matches.length > 1) throw new Error('이 메모의 반영 내역이 여러 건입니다. 왼쪽 내역을 확인하세요');
    const entry = { k: category, r: ('[주문 ' + (item.order || '없음 · ' + item.row + '번 줄') + '] ' + item.memo).slice(0, 60), m: minutes, mr: item.ref };
    if (matches.length) lines[matches[0]] = entry; else lines.push(entry);
    next.otherR = lines; next.other = {};
    lines.forEach(x => { next.other[x.k] = (next.other[x.k] || 0) + x.m; });
    return next;
  }
  // 다른 사람의 기록은 서버 canEdit와 실제 직급을 함께 확인한다. 사원/보기전용/직급 미리보기는 저장 불가.
  async function othRemote(u, date, after) {
    let r; try { r = await api('getDay', { userId: u.id, date }); } catch (e) { return toast(e.message, true); }
    if (!r.doc) return toast(dLabel(date) + ' 입력이 없습니다', true);
    const token = S.token, clone = x => JSON.parse(JSON.stringify(x));
    const editable = !!(r.canEdit && S.me && ['관리자', '매니저'].includes(S.me.role) && !isRO() && !S.pv);
    let doc = clone(r.doc), draft = othLines(doc), baseline = JSON.stringify(draft), busy = false, changed = false;
    const dirty = () => JSON.stringify(draft) !== baseline;
    modal(`<h3>⏱ ${esc(u.name)} ${esc(dLabel(date))} 기타시간</h3>
      <div class="muted omhint">${editable ? '오른쪽 메모는 필요한 건만 항목·시간을 입력하고 개별 저장하세요.' : '보기만 가능'}</div>
      <div class="omlayout"><section class="omleft"><h4>기타시간 내역</h4><div id="omlines" class="otl"></div>
      ${editable ? '<button id="omadd" class="sm">+ 한 줄 더</button>' : ''}<div id="omtotal" class="ots"></div>
      ${editable ? '<div class="acts"><button id="omleftsave" class="primary">기타시간 저장</button></div>' : ''}</section>
      <section class="omright"><h4>주문별 특이사항 메모</h4><div id="ommemos"></div></section></div>
      <div class="acts"><button id="omreload" hidden>다시 불러오기</button><button data-c>닫기</button></div>`, (bg, close) => {
      const sameAccount = () => token === S.token && !!S.me;
      const exit = async () => {
        if (busy) return;
        if (dirty() && !(await confirmBox('왼쪽 기타시간에 저장하지 않은 변경이 있습니다. 닫을까요?', '변경 버리고 닫기'))) return;
        close(); if (changed && sameAccount()) after && after();
      };
      bg._guard = async () => { if (busy) return false; await exit(); return false; };
      $('[data-c]', bg).onclick = exit;
      $('#omreload', bg).onclick = async () => { if (busy) return; if (dirty() && !(await confirmBox('저장하지 않은 변경을 버리고 다시 불러올까요?', '다시 불러오기'))) return; close(); if (sameAccount()) othRemote(u, date, after); };
      const lock = on => { busy = on; bg._lock = on; $$('input, select, button', bg).forEach(e => { e.disabled = on || !editable && !e.matches('[data-c],#omreload'); }); };
      const totals = () => {
        const by = {}; draft.forEach(x => { by[x.k] = (by[x.k] || 0) + x.m; });
        $('#omtotal', bg).innerHTML = Object.keys(by).filter(k => by[k]).map(k => `${OTH_L[k]} <b>${by[k]}분</b>`).join(' · ');
      };
      const persist = async next => {
        if (busy || !editable || !sameAccount()) return false;
        if (r.ver == null) { toast('저장 버전이 없습니다. 다시 불러오세요', true); return false; }
        lock(true);
        try {
          const saved = await api('saveDay', { userId: u.id, date, doc: next, sum: C.daySummary(next, minsOf(date), date), base: r.ver });
          if (!sameAccount()) return false;
          r.ver = saved.ver; doc = clone(next); draft = othLines(doc); baseline = JSON.stringify(draft); changed = true;
          dropPc(u.id); S._mcache = {}; S._adj = {}; S._gm = {}; S.stCache = {};
          if (S.stv) { S.stv.key = ''; S.stv.data = null; }
          toast('기타시간을 저장했습니다'); return true;
        } catch (e) {
          if (sameAccount()) { toast(e.message, true); $('#omreload', bg).hidden = false; }
          return false;
        } finally { lock(false); }
      };
      const drawLeft = () => {
        $('#omlines', bg).innerHTML = draft.map((x, i) => `<div class="otr" data-omi="${i}">
          <select data-f="k" ${editable ? '' : 'disabled'}>${C.OTHER.map(([k,l]) => `<option value="${k}" ${x.k === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <input data-f="r" value="${esc(x.r)}" maxlength="60" placeholder="사유" title="${esc(x.r)}" ${editable ? '' : 'readonly'}>
          <input data-f="m" value="${x.m}" inputmode="numeric" aria-label="기타시간 분" ${editable ? '' : 'readonly'}><span class="muted">분</span>
          ${editable ? '<button data-remove title="이 줄 빼기">✕</button>' : ''}</div>`).join('') || '<div class="muted">기타시간이 없습니다</div>';
        $$('[data-omi]', bg).forEach(row => {
          const i = +row.dataset.omi;
          $$('[data-f]', row).forEach(el => { el.oninput = el.onchange = () => { if (!editable || busy) return; const f = el.dataset.f; draft[i][f] = f === 'm' ? Math.min(720, parseInt(el.value.replace(/\D/g, ''), 10) || 0) : el.value; if (f === 'm') el.value = draft[i].m || ''; totals(); }; });
          const remove = $('[data-remove]', row); if (remove) remove.onclick = () => { if (busy) return; draft.splice(i,1); drawLeft(); };
        }); totals();
      };
      const drawMemos = () => {
        const items = othMemoItems(doc);
        $('#ommemos', bg).innerHTML = items.map((x, i) => {
          const found = othLines(doc).find(y => y.mr === x.ref);
          return `<div class="omitem" data-om="${i}"><div class="omrow"><b>${esc(x.order || x.row + '번 줄')}</b>
            ${editable ? `<select data-cat aria-label="${esc(x.order || x.row)} 항목">${C.OTHER.map(([k,l]) => `<option value="${k}" ${(found ? found.k : 'U7') === k ? 'selected' : ''}>${l}</option>`).join('')}</select><input data-min type="number" min="1" max="720" step="1" value="${found ? found.m : ''}" placeholder="분" aria-label="${esc(x.order || x.row)} 시간"><span class="muted">분</span><button data-save class="primary sm">저장</button>` : ''}</div>
            <div class="omtext">${esc(x.memo)}</div><div class="omstate muted" aria-live="polite">${found ? esc(OTH_L[found.k]) + ' ' + found.m + '분 저장됨' : ''}</div></div>`;
        }).join('') || '<div class="muted">이날 작성한 주문 메모가 없습니다.</div>';
        if (!editable) return;
        $$('[data-om]', bg).forEach(row => {
          const item = items[+row.dataset.om], button = $('[data-save]', row), sel = $('[data-cat]', row), min = $('[data-min]', row);
          const sync = () => { const old = othLines(doc).find(y => y.mr === item.ref); button.disabled = busy || !!(old && old.k === sel.value && old.m === +min.value); };
          sel.onchange = min.oninput = sync; sync();
          button.onclick = async () => {
            if (busy) return;
            if (dirty()) return toast('왼쪽 기타시간 변경을 먼저 저장하세요. 메모 시간은 개별로 저장됩니다', true);
            try {
              const next = othMemoApply(doc, item, sel.value, Number(min.value));
              if (await persist(next)) { drawLeft(); drawMemos(); }
            } catch (e) { toast(e.message, true); }
          };
        });
      };
      drawLeft(); drawMemos();
      if (editable) {
        $('#omadd', bg).onclick = () => { if (busy) return; draft.push({ k:'U7', r:'', m:0 }); drawLeft(); };
        $('#omleftsave', bg).onclick = async () => {
          if (busy) return;
          const keep = draft.filter(x => x.m > 0);
          if (keep.some(x => !OTH_L[x.k] || !Number.isInteger(x.m) || x.m > 720 || String(x.r).trim().length < 2)) return toast('항목·시간(1~720분)·사유(2자 이상)를 확인하세요', true);
          const next = clone(doc); next.otherR = keep.map(x => Object.assign({}, x, { r:String(x.r).trim() })); next.other = {};
          next.otherR.forEach(x => { next.other[x.k] = (next.other[x.k] || 0) + x.m; });
          if (await persist(next)) { drawLeft(); drawMemos(); }
        };
      }
    }, 'otm omremote');
  }
  // ---- v28.18 : 지난 날짜 수정 요청 — 매니저 목록 (열기 = 그날 입력 화면 · 처리 완료)
  function editReqModal(L) {
    modal(`<h3>지난 날짜 수정 요청 <span class="chip">${L.length}건</span></h3><div class="muted" style="margin:-4px 0 10px">[열기]로 그날 입력 화면에서 고친 뒤 [처리 완료]를 누르세요</div>
      <div class="erl">${L.map(q => `<div data-q="${q.id}"><div><b>${esc(q.name)}</b> <span class="muted">${esc(q.group)}</span> · <b>${dLabel(q.date)}</b><div class="m">${esc(q.msg)}</div><span class="muted" style="font-size:12px">요청 ${esc(q.at.slice(5, 16))}</span></div>
        <div class="b"><button data-o="${q.id}">열기</button><button class="primary" data-k="${q.id}">처리 완료</button></div></div>`).join('')}</div>
      <div class="acts"><button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $$('[data-o]', bg).forEach(b => (b.onclick = () => { const q = L.find(x => x.id === b.dataset.o); close(); openUser({ id: q.uid, name: q.name, group: q.group, role: '일반' }, 'day', q.date); }));
      $$('[data-k]', bg).forEach(b => (b.onclick = async () => { b.disabled = true; try { await api('editReq', { op: 'done', id: b.dataset.k }); b.closest('[data-q]').remove(); toast('처리 완료'); if (!$('[data-q]', bg)) { close(); if (S.view === 'dash') renderDash(); } } catch (e) { toast(e.message, true); b.disabled = false; } }));
    }, 'wide');
  }
  // 사원 : 지난 날짜 화면의 [수정 요청]
  async function editReqBind() {
    const b = $('#ereq'), st = $('#ereqst'); if (!b) return; const date = S.date;
    try { const x = await api('editReq', {}); const q = (x.list || []).find(z => z.date === date); if (q && S.date === date) { b.hidden = !q.done ? true : false; st.textContent = q.done ? '✓ ' + (q.by || '매니저') + ' 처리 완료' : '요청함 · 매니저 확인 대기 (' + q.msg + ')'; } } catch (e) { }
    b.onclick = () => modal(`<h3>✉ ${dLabel(date)} 수정 요청</h3><div class="muted" style="margin:-4px 0 10px">담당 매니저 체크사항에 올라갑니다</div>
      <div class="fld"><label>무엇을 고쳐야 하나요?</label><textarea id="erm" maxlength="200" placeholder="예) 주문 28866260 수량 1 → 2 · 케이스 B 빠짐" style="width:100%;height:80px"></textarea></div>
      <div class="acts"><button data-c>취소</button><button class="primary" data-y>요청 보내기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close; $('#erm', bg).focus();
      $('[data-y]', bg).onclick = async () => { try { await api('editReq', { op: 'add', date, msg: $('#erm', bg).value }); close(); toast('수정 요청을 보냈습니다'); editReqBind(); } catch (e) { toast(e.message, true); } };
    });
  }
  // ---- v28.18 : 사람 카드 — 어디서든 이름을 누르면 같은 카드 (그날 입력 · 월 통계 · 일자별 · 연차 · 근태 · 특이사항)
  async function findUser(name) {
    if (S.me && name === S.me.name) return { id: S.me.id, name: S.me.name, group: S.me.group, role: S.me.role };
    const hit = (S._mlist || []).find(x => x.name === name && !x.pend); if (hit) return hit;
    if (!isManager()) return null;
    if (!S._ulist) { try { S._ulist = (await api('listUsers', ulistReq())).users || []; } catch (e) { S._ulist = []; } }
    const u = S._ulist.find(x => x.name === name); return u ? { id: u.id, name: u.name, group: u.group, role: u.role, mg: u.mg } : null;
  }
  async function personCard(q) {
    const u = q.id ? { id: q.id, name: q.name, group: q.group || '', role: q.role || '일반' } : await findUser(q.name);
    if (!u) {                                                              // v28.19 : 가입 안 한 사람도 같은 카드 (간단히)
      if (!isManager()) return;
      return modal(`<div class="pcard"><div class="pch"><span class="av">${esc(q.name.slice(0, 1))}</span><div><h3>${esc(q.name)}</h3><span class="muted">${esc(q.group || '')} · 아직 가입 안 함</span></div><button class="pcx" data-c title="닫기">✕</button></div>
        <div class="pcn" style="background:#f4f6f9;color:#4b5563">아직 업무데이터 사이트에 가입하지 않아 입력 기록이 없습니다. [처음 등록]으로 가입하면 이 카드에 월 통계가 나옵니다.</div>
        <div class="pca"><button data-pa="leave">🌴 연차 · 토요</button>${q.note ? '<button data-pa="note">💬 특이사항</button>' : ''}</div></div>`, (bg, close) => {
        $('[data-c]', bg).onclick = close;
        $$('[data-pa]', bg).forEach(b => (b.onclick = () => { close(); if (b.dataset.pa === 'note') q.note(); else { S.target = null; go('leave', { tab: 'cal' }); } }));
      }, 'pcm');
    }
    if (!q.edit && isAdm() && !isRO() && u.id !== S.me.id) q.edit = async () => {         // v28.19 : 어디서 열어도 [인원 편집]
      let f = (S._mlist || []).find(x => x.id === u.id);
      if (!f) { try { S._ulist = (await api('listUsers', ulistReq())).users || []; } catch (e) { return toast(e.message, true); } f = S._ulist.find(x => x.id === u.id); }
      if (f) editUser(f); else toast('인원 정보를 찾지 못했습니다', true);
    };
    const self = u.id === S.me.id; if (!self && !isManager()) return;
    const date = q.date || S.today, ro = isRO();
    let st = null, recent = [], target = 0, ym = '', oth = [];
    const body = () => `<div class="pch"><span class="av">${esc(u.name.slice(0, 1))}</span><div><h3>${esc(u.name)}</h3><span class="muted">${esc(u.group || '')}${u.role && u.role !== '일반' ? ' · ' + esc(u.role) : ''}${target ? ' · 목표 ' + target : ''}</span></div><button class="pcx" data-c title="닫기">✕</button></div>
      <div class="pcs">${st ? `<div title="${esc(ymLabel(ym))}"><span>평가평균 ${ym ? `<i class="pcym">${esc(+ym.slice(5) + '월')}</i>` : ''}</span><b>${f2(st.f7)}</b></div><div><span>달성률</span><b class="${st.c8 == null ? '' : rateCls(st.c8) + 't'}">${st.c8 == null ? '-' : pct(st.c8)}</b></div><div title="${realTip(st.m)}"><span>실제평균</span><b>${f2(st.i7)}</b></div><div title="${st.m ? wdTip(st.m) : ''}"><span>근무일</span><b>${wdN(st.days)}</b></div>` : '<div class="muted" style="grid-column:1/-1">불러오는 중…</div>'}</div>
      ${recent.length ? `<div class="pcr"><span class="muted">최근 입력</span>${recent.map(x => `<button data-day="${x.date}" title="${dLabel(x.date)} 입력 화면">${x.date.slice(5).replace('-', '/')}<b>${f1d(x.f7)}</b></button>`).join('')}</div>` : ''}
      ${q.noteText ? `<div class="pcn">💬 ${q.day ? esc(dLabel(date)) + ' · ' : ''}${esc(q.noteText)}</div>` : ''}
      ${oth.length ? `<div class="pco"><div class="muted">${q.day ? dLabel(date) : '이번 달'} 기타시간 ${oth.length}건 · 합계 ${oth.reduce((a, x) => a + x.m, 0)}분${isManager() && !ro ? ' · 누르면 바로 고치기' : ''}</div>${oth.slice(-6).reverse().map(x => `<button data-od="${x.date}" class="${x.r ? '' : 'miss'}"><span>${x.date.slice(5).replace('-', '/')}</span><span>${esc(OTH_L[x.k])}</span><span class="r">${esc(x.r || '사유 없음')}</span><b>${x.m}분</b></button>`).join('')}</div>` : ''}
      <div class="pca">
        <button data-pa="day">📝 ${date === S.today ? '오늘' : dLabel(date)} 입력${ro ? ' 보기' : ''}</button>
        ${canMgr() && !self ? '<button data-pa="rec">🗒 업무 기록 (면담)</button>' : ''}
        <button data-pa="month">📊 월 통계</button>
        <button data-pa="leave">🌴 연차 · 토요</button>
        ${S.me.hr && !ro && !self ? '<button data-pa="att">⏰ 근태 입력</button>' : ''}
        ${q.note ? '<button data-pa="note">💬 특이사항</button>' : ''}
        ${q.stat ? '<button data-pa="stat">📈 통계 상세</button>' : ''}
        ${isAdm() && !ro && !self && q.edit ? '<button data-pa="edit">✎ 인원 편집</button>' : ''}
      </div>`;
    modal('<div class="pcard" id="pcard"></div>', (bg, close) => {
      const draw = () => {
        $('#pcard', bg).innerHTML = body();
        $('[data-c]', bg).onclick = close;
        $$('[data-day]', bg).forEach(b => (b.onclick = () => { close(); go2('day', b.dataset.day); }));
        $$('[data-od]', bg).forEach(b => (b.onclick = () => { if (self && !isManager()) { close(); return go2('day', b.dataset.od); } othRemote(u, b.dataset.od, () => { close(); personCard(q); }); }));
        $$('[data-pa]', bg).forEach(b => (b.onclick = () => {
          const a = b.dataset.pa; close();
          if (a === 'day') go2('day', date); else if (a === 'month') go2('month');
          else if (a === 'rec') { (async () => { await mgLoad(); const M = await mgMembers([u.group].filter(Boolean), (mgFbPeriod(date) || {}).ym); mgFbOpen(u.id, date, M); })(); }   // v35.79 : 업무 기록 (특이사항·피드백·면담·건강) 바로 열기
          else if (a === 'leave') { S.target = null; go('leave', { tab: self && !isManager() ? 'mine' : 'cal' }); }
          else if (a === 'att') { if (window.HR && window.HR.quickAtt) window.HR.quickAtt(u.name); }
          else if (a === 'note') q.note(); else if (a === 'stat') q.stat(); else if (a === 'edit') q.edit();
        }));
      };
      const go2 = (what, d) => { if (self) { S.target = null; S.day = null; if (what === 'day') go('input', { date: d }); else go('month'); } else openUser(u, what, d, ym); };
      draw();
      api('getPeriodDays', { userId: u.id, date }).then(async r => {
        if (!r.period) { st = { f7: 0, i7: 0, c8: null, days: 0 }; draw(); return; }
        ym = r.period.ym; target = r.target || 0;
        const items = Object.keys(r.days || {}).sort().map(d => ({ date: d, sum: C.daySummary(r.days[d].doc, minsOf(d), d) }));
        await payHours(u.name, ym, items);
        const m = C.calcMonth(items, target, minsYm(ym));
        st = { m, f7: m.f7, i7: m.i7, c8: m.c8, days: wdTot(m) }; recent = m.daily.slice(-6).reverse();
        oth = []; Object.keys(r.days || {}).sort().filter(d => !q.day || d === date).forEach(d => othLines(r.days[d].doc || {}).forEach(x => oth.push(Object.assign({ date: d }, x))));   // v28.21 : 일일 현황에서 열면 그날만
        draw();
      }).catch(e => { st = { f7: 0, i7: 0, c8: null, days: 0 }; draw(); toast(e.message, true); });
    }, 'pcm');
  }
  // 이름 칸 공통 : data-pc="이름" (+ data-uid) 를 누르면 사람 카드
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('[data-pc]'); if (!el || !S.me) return;
    e.preventDefault(); e.stopPropagation();
    personCard({ name: el.dataset.pc, id: el.dataset.uid || '', group: el.dataset.g || '', date: el.dataset.date || '' });
  }, true);

  // v28.8 : 줄 끝 [⋯] 메뉴 — 줄 안의 숨은 버튼을 화면 맨 위 상자에 그대로 보여 줌 (표 스크롤 · 애니메이션에 안 잘리게)
  function rowMenu(btn) {
    const pop = $('#rmpop'), was = btn && btn.closest('td').classList.contains('mopen');
    $$('td.mopen').forEach(t => t.classList.remove('mopen')); if (pop) pop.remove();
    if (!btn || was) return;
    const td = btn.closest('td'), r = btn.getBoundingClientRect(), m = document.createElement('div');
    td.classList.add('mopen'); m.id = 'rmpop'; m.className = 'rmpop';
    $$('.rmenu button', td).forEach(o => { const c = document.createElement('button'); c.innerHTML = o.innerHTML; c.disabled = o.disabled; if (o.title) c.title = o.title; c.onclick = () => { rowMenu(null); o.click(); }; m.appendChild(c); });
    document.body.appendChild(m);
    const h = m.offsetHeight, w = m.offsetWidth;
    m.style.left = Math.max(6, r.right - w) + 'px';
    m.style.top = (r.bottom + 4 + h > window.innerHeight - 6 ? r.top - h - 4 : r.bottom + 4) + 'px';
  }
  document.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('#rmpop,[data-more]'))) rowMenu(null); });
  document.addEventListener('scroll', e => { if ($('#rmpop')) rowMenu(null); }, true);
  function rateCls(v, ym) { if (v == null) return ''; const g = goalOf(ym || S._gym), p = Math.round(v * 1000) / 10; return p >= g.ok ? 'r-hi' : p >= g.warn ? 'r-mid' : 'r-lo'; }   // v28.51 : 달성 기준 따라감
  function renderMList(r) {
    const xym = r.period ? r.period.ym : null, today = S.today;
    let prevWork = C.addDays(today, -1); while ([0, 6].includes(new Date(prevWork + 'T00:00:00').getDay())) prevWork = C.addDays(prevWork, -1);   // 월요일엔 금요일
    prevWork = C.addDays(prevWork, -1); while ([0, 6].includes(new Date(prevWork + 'T00:00:00').getDay())) prevWork = C.addDays(prevWork, -1);   // v28.19 : 빨강 = 2근무일 이상 비었을 때만
    const MF = colFilter({ key: 'mlist', scope: '.mlist', base: () => S._mlist, redraw: () => renderMList(r), cols: [
      ['group', '그룹', u => u.group, r.groups], ['role', '권한', u => u.role, ['일반', '매니저', '관리자']], ['target', tMode() === 't' ? '팀 목표' : '개인 목표', u => u.tg || '', tMode() === 't' ? Array.from(new Set(S._mlist.map(u => u.tg).filter(Boolean))).map(String) : C.TARGETS.map(String)],
      ['last', '마지막 입력', u => u.pend ? '가입 안 함' : !u.last ? '입력 없음' : u.last < prevWork ? '밀림 (2근무일 이상)' : '최근 입력', ['최근 입력', '밀림 (2근무일 이상)', '입력 없음', '가입 안 함']],
      ['c8', '달성률', u => !(u.tg && u.items.length) ? '' : ({ 'r-hi': '달성', 'r-mid': '주의', 'r-lo': '노력' })[rateCls(u.m.c8, xym)], ['달성', '주의', '노력']]] });
    const list = MF.filter(S._mlist), SH = shareTot();   // v28.52 : 점유율 분모
    const th = (k, t, num) => `<th class="sort ${num ? 'num' : ''} ${S.mSort.k === k ? 'on' : ''}" data-k="${k}">${t}${S.mSort.k === k ? (S.mSort.d > 0 ? ' ▲' : ' ▼') : ''}${['group', 'target', 'last', 'c8'].includes(k) ? ' ' + MF.ico(k) : k === 'name' ? ' ' + MF.ico('role') : ''}</th>`;
    const TR = (() => { const rg = r.range || (r.period ? { start: r.period.start, end: r.period.end || S.today } : null); let L = [];   // v28.52 : 팀 효율 (출근 인원·일)
      if (rg) ymsIn(rg.start, rg.end).filter(adjOn).forEach(y => { const t = teamDays(y, rg.start, rg.end); if (t) L = L.concat(t); }); return L; })();
    const tcard = TR.length ? (() => { const gs = S.manageGroup ? S.manageGroup.split(',') : [], b = tBase(), s = teamSum(TR, b, gs), g = goalOf(xym), rt = s.avg != null && g.team ? pctR(s.avg, g.team) : null;
      return `<div class="card ddteam mteam"><b class="ddteam-t" title="휴무를 뺀 출근 인원·일로 나눈 1인 1일 평균 (11월 귀속부터 · 지원 보정 포함)">팀 효율</b><div class="seg ddtb">${TBASE.map(([k, t]) => `<button data-tb2="${k}" class="${b === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        <div class="ddteam-k"><small>1인 1일 평균</small><b>${f2(s.avg)}</b></div><div class="ddteam-k"><small>출근 인원·일 (${s.people}명)</small><b>${s.n}</b></div>
        <div class="ddteam-k"><small>팀 목표 ${g.team ? f1d(g.team) : '-'}</small><b class="${rt == null ? '' : LVC[lvOf(s.avg, g.team, xym)] + 't'}">${rt == null ? '-' : rt + '%'}</b></div>
        <span class="muted" style="font-size:12px">${gs.length ? '고른 그룹' : '전체 그룹'} · 환산 합 ${f1d(s.sum)}</span>${s.pend && !isRO() ? `<button class="sm ddpend" id="mpend">확인 필요 <b>${s.pend}</b></button>` : s.pend ? `<span class="ddpend">확인 필요 ${s.pend}</span>` : ''}</div>`; })() : '';
    $('#mbody').innerHTML = tcard + `<div class="pfrow"><span class="muted">${list.length}명</span>${MF.bar()}${S.mSort.k !== 'group' || S.mSort.d !== 1 ? '<button class="sm" id="mgrouporder">그룹순으로 보기</button>' : ''}<span style="flex:1"></span>${S.mMode === 'month' && xym && !isRO() ? (() => { const nt = r.users.filter(u => u.role === '일반' && !u.target).length; return `<button id="gtopen" class="sm ${S.gtOpen ? 'on' : ''}" title="개인 목표 화면 (그룹별 표 · 한꺼번에 채우기)">🎯 개인 목표 설정${nt ? ` <span class="gtn">미지정 ${nt}</span>` : ''}</button>`; })() : ''}</div>
      <div class="card" style="padding:0;overflow:auto;max-height:calc(100vh - ${S.mMode === 'month' && S.gtOpen ? 266 : 220}px)">
      <table class="list mlist" style="min-width:1080px"><thead><tr>${th('name', '이름')}${th('days', '근무일', 1)}${th('last', '마지막 입력')}${th('target', tMode() === 't' ? '팀 목표' : '개인 목표', 1)}<th class="num mhm" title="목표를 달성한 날 / 못 한 날 · 글씨를 누르면 그 순서로 정렬">${[['hit', '달성'], ['miss', '미달']].map(([k, t]) => `<span class="sort ${S.mSort.k === k ? 'on' : ''}" data-k="${k}">${t}일${S.mSort.k === k ? (S.mSort.d > 0 ? ' ▲' : ' ▼') : ''}</span>`).join('<i>/</i>')}</th>${th('qty', '업무 수량', 1).replace('</th>', '<span class="monthly-qty-grid"><small>조립</small><small>제조</small><small>출고</small></span></th>')}${(() => { const T = shareTot(); return `<th class="sort num ${S.mSort.k === 'share' ? 'on' : ''}" data-k="share" title="분모 : ${esc(T.scope)} · 조립 ${T.totA}대 · 제조 ${T.totM}대 (고른 그룹 기준 · 표 필터와 무관)">점유율${S.mSort.k === 'share' ? (S.mSort.d > 0 ? ' ▲' : ' ▼') : ''}<span class="monthly-qty-grid g2"><small>조립</small><small>제조</small></span></th>`; })()}${th('conv', '환산 합계', 1)}${th('f7', '평가평균', 1)}${th('i7', '실제평균', 1)}${th('c8', '달성률 (주문 + 기타시간)')}</tr></thead><tbody>
      ${list.map((u, i) => {
        const stale = u.last && u.last < prevWork, has = u.items.length, c8 = u.tg && has ? u.m.c8 : null;
        let hd = '';
        if (S.mSort.k === 'group' && (i === 0 || list[i - 1].group !== u.group)) {        // 그룹 제목 줄
          const gl = list.filter(x => x.group === u.group), gr = gl.filter(x => x.tg && x.items.length), ga = gr.length ? gr.reduce((a, x) => a + x.m.c8, 0) / gr.length : null, gh = gr.reduce((a, x) => a + x.hit, 0), gm = gr.reduce((a, x) => a + x.miss, 0);
          hd = `<tr class="ghd" style="--gc:${gcol(u.group)}"><td colspan="11"><b>${gdot(u.group)}</b><span>${gl.length}명</span><span>입력 ${gl.filter(x => x.items.length).length}명</span>${(() => { const q = gl.reduce((a, x) => a + (x.mq || 0), 0); return q ? `<span class="mfgv">제조 ${q}대</span>` : ''; })()}${ga == null ? '' : `<span>평균 달성률 <b class="${rateCls(ga, xym)}t">${pct(ga)}</b></span><span>달성일 <b class="t-hi">${gh}</b> · 미달일 <b class="t-lo">${gm}</b></span>`}</td></tr>`;
        }
        return hd + `<tr data-u="${u.id}" class="gc${u.pend ? ' pend' : ''}" style="--gc:${gcol(u.group)}"><td><b>${esc(u.name)}</b>${wtOnU(u, xym) ? ' <span class="rtag wtt" title="월간 업무표 사용 (수량 · 목표 · 팀 효율 제외)">업무표</span>' : ''}${u.pend ? ' <span class="rtag pendt" title="아직 업무데이터 사이트에 가입하지 않음">미가입</span>' : ''}${u.role !== '일반' ? ` <span class="rtag">${esc(u.role)}</span>` : ''}${u.nopin ? ' <span class="rtag" style="background:#fff2ed;color:#c83229" title="로그인 불가 — [편집]에서 임시 비밀번호를 주세요">비밀번호 없음</span>' : ''}${u.la && u.role !== '관리자' ? ' <span class="rtag">연차입력</span>' : ''}${S.mSort.k !== 'group' ? `<small class="monthly-person-group">${esc(u.group)}</small>` : ''}</td>
        <td class="num" title="${has && u.m ? wdTip(u.m) : ''}">${has ? wdN(u.days) : '-'}</td><td class="${!u.last ? 'muted' : stale ? 'sun' : ''}">${u.last ? dLabel(u.last) : u.pend ? '가입 안 함' : '입력 없음'}</td>
        <td class="num">${tMode() === 't' ? (u.tg ? f1d(u.tg) : '<span class="muted" title="관리자 설정 → 목표에서 팀 목표를 정하세요">-</span>') : u.pend ? '<span class="muted">-</span>' : xym && !isRO() ? `<select class="mtg" title="${ymLabel(xym)} 월 목표"><option value="">-</option>${targetChoices(u.target).map(t => `<option ${t === +u.target ? 'selected' : ''}>${t}</option>`).join('')}</select>` : (u.target || '<span class="muted">-</span>')}</td><td class="num mhm">${has && u.tg ? `<b class="t-hi">${u.hit}</b><i>/</i><b class="${u.miss ? 't-lo' : 'z'}">${u.miss}</b>` : '<span class="muted">-</span>'}</td><td class="num monthly-qty"><div class="monthly-qty-grid">${[['조립', u.qty], ['제조', u.mq], ['출고', u.ship]].map(([label, value]) => `<span title="${label}"><b class="${has && value ? '' : 'z'}">${has ? (value || 0) : '-'}</b></span>`).join('')}</div></td><td class="num shr"><div class="monthly-qty-grid g2"><span>${has && SH.totA ? `<b class="${u.qty ? '' : 'z'}" title="${esc(u.name)} 조립 ${u.qty}대 / ${esc(SH.scope)} ${SH.totA}대">${(Math.round(u.qty / SH.totA * 1000) / 10).toFixed(1)}%</b>` : '<b class="z">-</b>'}</span><span>${u.mq && SH.totM ? `<b class="mf" title="제조 ${u.mq}대 / ${esc(SH.scope)} ${SH.totM}대">${(Math.round(u.mq / SH.totM * 1000) / 10).toFixed(1)}%</b>` : '<b class="z">-</b>'}</span></div></td><td class="num">${has ? f2(u.conv) : '-'}</td>
        <td class="num"><b>${has ? f2(u.m.f7) : '-'}</b>${u.adjN ? `<small class="adjn" title="11월 귀속부터 지원 보정 · 보정된 날 ${u.adjN}일 · 지원 점수 합 ${f2(u.adjSup)}">보정 ${u.adjN}일</small>` : ''}</td><td class="num" title="${has ? realTip(u.m) : ''}">${has ? f2(u.m.i7) : '-'}</td>
        <td class="mrate" title="막대 = 평가평균 (연한 부분 = 기타시간 환산) · 검은 선 = 목표">${c8 == null ? '<span class="muted">-</span>' : `<div class="mrbar">${ddBar(u.m.f7, u.tg, u.m.w7 || 0)}</div><b class="${rateCls(c8, xym)}t">${pct(c8)}</b>`}</td>
</tr>`;
      }).join('') || '<tr><td colspan="11" class="muted" style="padding:24px">표시할 인원이 없습니다</td></tr>'}
      </tbody></table></div>`;
    MF.bind();
    if (MBV() && $('#mbrow')) {                                          // 미리보기 : 팀 효율 · 인원수 · 개인 목표를 한 줄로
      const R = $('#mbrow'), c = $('#mbody .mteam'), p = $('#mbody .pfrow'), A = MBV() === 'A'; [...R.querySelectorAll('.mb-x')].forEach(x => x.remove());
      const wrap = (cls, n) => { const d = document.createElement('div'); d.className = 'mb-x ' + cls; n.forEach(x => x && d.appendChild(x)); return d; };
      if (c) { const k = [...c.querySelectorAll('.ddteam-k')], sg = c.querySelector('.ddtb'), pn = c.querySelector('.ddpend');
        if (A) R.prepend(wrap('mb-t', [c.querySelector('.ddteam-t'), ...k, sg, c.querySelector(':scope>span.muted'), pn]));
        else { const t = wrap('mb-t', [c.querySelector('.ddteam-t'), k[0], k[2], pn]); t.title = k[1].textContent + ' · ' + c.querySelector(':scope>span.muted').textContent; R.prepend(t); $('#mbtb').replaceChildren(sg); } c.remove(); }
      const s = document.createElement('div'); s.className = 'mb-x mb-sp'; if (A) R.insertBefore(s, R.querySelector('.mb-find'));
      const e = wrap('mb-e', [...p.children].filter(x => !x.getAttribute('style'))); if (A) R.insertBefore(e, R.querySelector('.mb-find')); else R.append(e);
      const gt = e.querySelector('#gtopen'); if (gt) R.append((gt.classList.add('mb-x'), gt)); p.remove();
      { const g = goalOf(xym), h = $('.mlist th[data-k=c8]'); if (h) h.insertAdjacentHTML('beforeend', `<span class="mb-lg" title="달성 ${g.ok}% 이상 · 주의 ${g.warn}% 이상 · 노력 ${g.warn}% 미만"><i class="r-hi"></i>${g.ok}%↑<i class="r-mid"></i>${g.warn}%↑<i class="r-lo"></i>${g.warn}%↓</span>`); }
    }
    if ($('#mgrouporder')) $('#mgrouporder').onclick = () => { S.mSort = { k: 'group', d: 1 }; drawManage(r, S.manageYm || (r.period || {}).ym, false); };
    $$('[data-tb2]').forEach(b => (b.onclick = () => { S.tbase = b.dataset.tb2; try { localStorage.setItem('tbase', S.tbase); } catch (e) { } renderMList(r); }));
    if ($('#mpend')) $('#mpend').onclick = () => confirmModal(TR, xym, () => renderManage());
    if ($('#gtopen')) $('#gtopen').onclick = () => go('ptarget');   // v28.51 : 개인 목표 화면으로
    $$('.mlist thead .sort').forEach(h => (h.onclick = () => { const k = h.dataset.k; S.mSort = { k, d: S.mSort.k === k ? -S.mSort.d : (['name', 'group', 'last'].includes(k) ? 1 : -1) }; drawManage(r, S.manageYm || (r.period || {}).ym, false); }));
    $$('.mlist select.mtg').forEach(sel => (sel.onchange = async () => {
      const u = S._mlist.find(x => x.id === sel.closest('tr').dataset.u), v = +sel.value || 0;   // '-' = 목표 지우기
      sel.disabled = true;
      try {
        await api('setTarget', { userId: u.id, ym: xym, target: v });
        u.target = v; u.tg = effT(v, xym); u.m = C.calcMonth(u.items, u.tg, minsYm(xym)); { const h = dayHits(u.m.daily, u.tg, xym); u.hit = h.ok; u.miss = h.miss; } dropPc(u.id);
        const o = r.users.find(x => x.id === u.id); if (o) o.target = v;
        toast(u.name + ' ' + ymLabel(xym) + (v ? ' 목표 ' + v : ' 목표 지움')); renderMList(r);
      } catch (e) { toast(e.message, true); sel.value = u.target || ''; sel.disabled = false; }
    }));
    // v28.18 : 이름 · 달성률 칸을 누르면 사람 카드 (예전 [월 통계] · ⋯ 메뉴 대신)
    $$('.mlist tr[data-u] td:first-child b, .mlist tr[data-u] td.mrate').forEach(el => { el.classList.add('pclk'); el.onclick = () => {
      const u = S._mlist.find(x => x.id === el.closest('tr').dataset.u); if (!u) return;
      if (u.pend) return personCard({ name: u.name, group: u.group, note: null });
      personCard({ id: u.id, name: u.name, group: u.group, role: u.role, date: u.last || S.today, edit: isAdm() && !isRO() ? () => editUser(u) : null });
    }; });
  }
  // 기간관리 권한자 : 항목별 분(점수)·설명 설정 (귀속월부터 적용) · v37.69 : 창 대신 메뉴 화면에 바로 (bg = 넣을 자리)
  function editRates(bg) {
    const yms = Array.from(new Set(S.periods.map(p => p.ym).concat((S.rates || []).map(r => r.ym)))).sort();
    const last = yms[yms.length - 1] || S.today.slice(0, 7); yms.push(nextYmOf(last));
    const opts = Array.from(new Set(yms)).sort().reverse();
    const def = opts.includes(S._rym) ? S._rym : (curPeriod() || {}).ym || last; S._rym = null;   // 저장한 뒤에는 고치던 달 그대로
    const grpOf = c => (C.GROUPS.find(g => colPos(c) >= colPos(g[1]) && colPos(c) <= colPos(g[2])) || [''])[0];
    const SPARE = ['X', 'AP'].concat(C.COLS.filter(x => x.ext).map(x => x.c));   // v28.48 : 추가 항목 10칸                                              // v28.24 : 원본 엑셀의 빈 칸 2개 = 새 항목으로 쓸 수 있음
    const cols = C.COLS.filter(x => x.kind !== 'type' && (x.label !== '-' || SPARE.includes(x.c)));
    bg.innerHTML = `<div class="rt-h"><b>적용 귀속월</b><select id="rym">${opts.map(y => `<option value="${y}" ${y === def ? 'selected' : ''}>${ymLabel(y)}부터</option>`).join('')}</select><span class="muted" id="rbase"></span><span style="flex:1"></span><span class="pl-c tmp" id="rchg" hidden>저장 전 변경 있음</span><button class="danger" id="rdel">이 달 설정 삭제</button><button class="primary" data-y>저장</button></div>
      <div class="rt-b"><table class="list rt"><thead><tr><th class="l">구분</th><th>항목</th><th class="num">기본</th><th>분</th><th>설명 (말풍선)</th><th title="입력표에서 숨김 (지난 기록 · 엑셀은 그대로)">숨김</th></tr></thead><tbody id="rbody"></tbody></table></div>
      <div class="pl-fs"><details class="pl-f"><summary>쓰는 법 <span>고른 달부터 적용 · 이전 달은 그대로</span></summary><div class="pl-fb"><div class="muted">· 고른 달부터 적용, 이전 달 기록·평가는 그대로입니다.<br>· 빈칸은 기본값(원본 엑셀)으로 계산합니다.<br>· <b>빈 칸(케이스 쿨러 · 난이도 추가)</b>에 이름을 넣으면 입력표에 새 항목으로 생기고, 엑셀에도 그 이름으로 적힙니다.<br>· <b>추가 항목 (N1~N10)</b> : 이름 · 분 · 구분을 넣으면 입력표의 그 구분 묶음 끝에 생깁니다 (N1~N5 체크형 · N6~N10 개수형). 통계 · 환산에는 들어가고, <b>업무 엑셀 양식에는 칸이 없어 안 들어갑니다</b>.<br>· <b>숨김</b> = 고른 달부터 입력표에서 칸을 숨깁니다 (지난 기록 · 엑셀은 그대로, 값이 있는 날은 보임).<br>· 다른 사람 화면은 다시 로그인하면 반영됩니다.</div></div></details><span class="muted rt-m">${(S.rates || []).length ? '설정된 달 : ' + S.rates.map(r => ymLabel(r.ym)).join(', ') : '지금은 기본값(원본 엑셀)으로 계산 중'}</span></div>`;
    {
      const chg = on => { $('#rchg', bg).hidden = !on; }; $('#rbody', bg).addEventListener('input', () => chg(true));
      const draw = () => {
        chg(false);
        const ym = $('#rym', bg).value, set = rateSet(ym), M = C.minsMap(set && set.mins), TP = tipsYm(ym), own = set && set.ym === ym, NM = (set && set.names) || {}, HD = (set && set.hide) || [], CT = (set && set.cats) || {};
        $('#rbase', bg).textContent = own ? '이 달 설정 (' + set.by + ' · ' + set.at + ')' : set ? ymLabel(set.ym) + ' 설정을 이어받는 중' : '기본값 사용 중';
        $('#rdel', bg).disabled = !own;
        $('#rbody', bg).innerHTML = cols.map((x, i) => `<tr data-c="${x.c}" class="${SPARE.includes(x.c) ? 'spare' : ''}${!x.ext && i && grpOf(x.c) === grpOf(cols[i - 1].c) ? ' same' : ''}"><td class="muted">${x.ext ? `<select class="rct" title="입력표에서 이 묶음 끝에 붙음">${EXT_CATS[x.kind].map(g => `<option ${(CT[x.c] || '추가 항목') === g ? 'selected' : ''}>${g}</option>`).join('')}</select><div style="font-size:11px">${x.kind === 'chk' ? '체크형 (V × 수량)' : '개수형 (숫자 × 분)'}</div>` : esc(grpOf(x.c))}</td><td>${SPARE.includes(x.c) ? `<input class="rnm" maxlength="10" value="${esc(NM[x.c] || '')}" placeholder="빈 칸 — 이름 넣으면 생김" style="width:150px">` : `<b>${esc(x.label.replace('\n', ''))}</b>`} <span class="muted">${x.c}</span></td><td class="num muted">${x.min}</td>
          <td><input class="rm${M[x.c] !== x.min ? ' chg' : ''}" inputmode="decimal" value="${M[x.c]}"></td><td><input class="rtp${(TP[x.c] || '') !== (C.TIPS[x.c] || '') ? ' chg' : ''}" value="${esc(TP[x.c] || '')}" maxlength="300"></td><td style="text-align:center"><input type="checkbox" class="rhd" ${HD.includes(x.c) ? 'checked' : ''} aria-label="숨김"></td></tr>`).join('');
        $$('#rbody input.rm', bg).forEach(i => (i.oninput = () => { const x = C.COL[i.closest('tr').dataset.c]; i.classList.toggle('chg', i.value.trim() !== '' && +i.value !== x.min); }));
      };
      draw(); $('#rym', bg).onchange = draw;
      const done = (r, msg) => { S.rates = r.rates; S.pc = {}; S._mcache = {}; toast(msg); if (S.view !== 'setrates') return; S._rym = $('#rym', bg).value; rerender(); };
      $('[data-y]', bg).onclick = async () => {
        const ym = $('#rym', bg).value, mins = {}, tips = {}, names = {}, hide = [], cats = {}; let bad = '';
        $$('#rbody tr', bg).forEach(tr => {
          const c = tr.dataset.c, x = C.COL[c], v = $('.rm', tr).value.trim(), t = $('.rtp', tr).value.trim();
          if (v !== '') { if (!isFinite(+v)) bad = x.label.replace('\n', ''); else if (+v !== x.min) mins[c] = +v; }
          if (t !== (C.TIPS[c] || '')) tips[c] = t;
          const nm = $('.rnm', tr); if (nm && nm.value.trim()) names[c] = nm.value.trim();
          if ($('.rhd', tr).checked) hide.push(c);
          const ct = $('.rct', tr); if (ct && ct.value !== '추가 항목') cats[c] = ct.value;
        });
        if (bad) return toast(bad + ' : 숫자를 입력하세요', true);
        const n = Object.keys(mins).length;
        if (!(await confirmBox('<b>' + ymLabel(ym) + '부터</b> 적용합니다.<br>기본값과 다른 항목 <b>' + n + '개</b>' + (Object.keys(tips).length ? ', 설명 변경 ' + Object.keys(tips).length + '개' : '') + (Object.keys(names).length ? '<br>새 항목 : <b>' + Object.values(names).map(esc).join(', ') + '</b>' : '') + (hide.length ? '<br>숨김 : <b>' + hide.map(c => esc(C.COL[c].label.replace('\n', ''))).join(', ') + '</b>' : '') + '<br><span class="muted">' + ymLabel(ym) + ' 이전 달의 평가는 바뀌지 않습니다.</span>', '저장'))) return;
        try { done(await api('setRates', { ym, mins, tips, names, hide, cats }), ymLabel(ym) + '부터 항목 설정을 적용했습니다'); } catch (e) { toast(e.message, true); }
      };
      $('#rdel', bg).onclick = async () => {
        const ym = $('#rym', bg).value;
        if (!(await confirmBox(ymLabel(ym) + ' 설정을 삭제합니다.<br><span class="muted">이 달부터 이전 설정(없으면 기본값)으로 계산됩니다.</span>', '삭제'))) return;
        try { done(await api('deleteRates', { ym }), ymLabel(ym) + ' 설정을 삭제했습니다'); } catch (e) { toast(e.message, true); }
      };
    }
  }
  // 관리자 : 인원 편집 (이름·그룹·권한·담당 그룹, 비밀번호 초기화, 계정 삭제)
  function editUser(u) {
    const GL = C.GROUP_LIST.concat(['팀장']), self = u.id === S.me.id, mg0 = u.mg || [];
    const opt = (list, v) => list.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
    modal(`<div class="dhd"><div><h3>${esc(u.name)}</h3><span class="muted">${esc(u.group)} · ${esc(u.role)}${u.last ? ' · 마지막 입력 ' + dLabel(u.last) : ''}</span></div><button data-n>닫기</button></div>
      <div class="fld"><label>이름</label><input id="eu_n" value="${esc(u.name)}" autocomplete="off"></div>
      <div class="fld"><label>소속 그룹</label><select id="eu_g">${opt(GL, u.group)}</select></div>
      <div class="fld"><label>권한${self ? ' (본인 권한은 바꿀 수 없음)' : ''}</label><select id="eu_r" ${self ? 'disabled' : ''}>${opt(['일반', '매니저', '관리자'], u.role)}</select></div>
      <div class="fld" id="eu_mgw"><label>담당 그룹 (보고 · 연차 1차 확인)</label>
        <div class="chks">${C.GROUP_LIST.map(g => `<label><input type="checkbox" value="${g}" ${mg0.includes(g) ? 'checked' : ''}>${g}</label>`).join('')}</div></div>
      <label class="dck"><input type="checkbox" id="eu_la" ${u.la || u.role === '관리자' ? 'checked' : ''} ${u.role === '관리자' ? 'disabled' : ''}><span><b>연차·토요근무 확정 권한</b><small>연차 확정 · 토요 배정 · 마감 가능 (관리자는 항상)</small></span></label>
      <div class="dnote">그룹을 바꾸면 지난 기록은 새 그룹 매니저만 봅니다. 데이터는 남습니다.</div>
      <div style="display:flex;gap:8px">${u.role !== '관리자' ? '<button data-pin>' + (u.nopin ? '임시 비밀번호 정하기' : '비밀번호 초기화 (임시 번호)') + '</button>' : ''}${u.role === '일반' ? '<button class="danger" data-del>계정 삭제</button>' : ''}</div>
      <div class="grow"></div>
      <div class="acts"><button data-n>취소</button><button class="primary" data-y>저장</button></div>`, (bg, close) => {
      const role = $('#eu_r', bg), mgw = $('#eu_mgw', bg);
      const la = $('#eu_la', bg);
      const sync = () => { mgw.classList.toggle('hide', role.value !== '매니저'); la.disabled = role.value === '관리자'; if (la.disabled) la.checked = true; }; sync(); role.onchange = sync;
      const done = msg => { close(); toast(msg); S._mcache = {}; S.pc = {}; rerender(); };
      $$('[data-n]', bg).forEach(x => (x.onclick = close));
      $('[data-y]', bg).onclick = async () => {
        const mg = $$('#eu_mgw .chks input:checked', bg).map(x => x.value);
        try {
          const x = await api('updateUser', { userId: u.id, name: $('#eu_n', bg).value, group: $('#eu_g', bg).value, role: role.value, mg, leaveAdmin: role.value === '관리자' ? !!u.la : la.checked });
          if (self) { S.me.name = x.user.name; S.me.group = x.user.group; shell(S.layout); setNav(); }
          done(x.user.name + ' 저장 (' + x.user.group + ' · ' + x.user.role + (x.user.mg.length ? ' · 담당 ' + x.user.mg.join(',') : '') + ')');
        } catch (e) { toast(e.message, true); }
      };
      if ($('[data-pin]', bg)) $('[data-pin]', bg).onclick = () => modal(`<h3>${esc(u.name)} 임시 비밀번호</h3>
        <div class="fld"><label>임시 비밀번호 (숫자 4자리)</label><input id="tp" inputmode="numeric" maxlength="4" autocomplete="off"></div>
        <div class="note">본인에게 알려 주세요. 로그인 후 새 번호로 바꿉니다.</div>
        <div class="acts"><button data-c>취소</button><button class="primary" data-s>정하기</button></div>`, (bg2, close2) => {
        $('[data-c]', bg2).onclick = close2; $('#tp', bg2).focus();
        $('[data-s]', bg2).onclick = async () => {
          const v = $('#tp', bg2).value.trim(); if (!/^\d{4}$/.test(v)) return toast('숫자 4자리를 넣으세요', true); if (window.weakPin(v)) return toast(WEAK_PIN_MSG, true);
          try { await api('resetPin', { userId: u.id, pin: v }); close2(); done(u.name + ' 임시 비밀번호를 정했습니다'); } catch (e) { toast(e.message, true); }
        };
      });
      if ($('[data-del]', bg)) $('[data-del]', bg).onclick = async () => {
        const n = (u.items || []).length;
        if (!(await confirmBox('<b>' + esc(u.name) + '</b> (' + esc(u.group) + ') 계정을 삭제할까요?<br><span class="muted">입력한 모든 달의 데이터·목표도 지워지며 되돌릴 수 없습니다.</span>' + (n ? '<br><b style="color:var(--red)">이번 기간에 입력한 데이터 ' + n + '일이 있습니다.</b>' : ''), '삭제'))) return;
        try { const x = await api('deleteUser', { userId: u.id }); done(u.name + ' 삭제 (데이터 ' + x.rows + '일)'); } catch (e) { toast(e.message, true); }
      };
    }, 'drawer');
  }
