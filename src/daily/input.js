  // ------------------------------------------------ 일일 입력
  // 한 달치를 한 번 받아 두고(S.pc) 날짜 이동은 화면에서 바로
  const PC_TTL = 60000;
  const pcKey = (uid, ym) => uid + '|' + ym;
  function dropPc(uid) { Object.keys(S.pc || {}).forEach(k => { if (!uid || k.indexOf(uid + '|') === 0) delete S.pc[k]; }); }
  async function loadDay(date) {
    const main = $('#main'), u = who(), seq = S.loadSeq = (S.loadSeq || 0) + 1;
    const stale = () => seq !== S.loadSeq || S.view !== 'input' || !S.me || who().id !== u.id;
    S.pc = S.pc || {};
    let p = periodOf(date), pc = p ? S.pc[pcKey(u.id, p.ym)] : null;
    try {
      if (!pc || Date.now() - pc.t > PC_TTL) {
        if (!$('#grid')) main.innerHTML = '<div class="muted" style="padding:30px">불러오는 중…</div>';
        else {
          const ss = $('#ss'); if (ss) { ss.className = 'save-state ing'; ss.textContent = '불러오는 중…'; }
          if (document.activeElement && main.contains(document.activeElement)) document.activeElement.blur();
          main.classList.add('loading');                                   // 불러오는 동안 옛 화면에 입력하지 않게
        }
        const r = await api('getPeriodDays', { userId: u.id, date });
        if (stale()) return;                                               // 그 사이 다른 날짜·사람·화면으로 옮김
        if (r.periods) S.periods = r.periods;
        if (r.rates) S.rates = r.rates;
        if (r.period) {
          pc = { t: Date.now(), period: r.period, target: r.target, canEdit: r.canEdit, canSetTarget: r.canSetTarget, days: r.days || {}, asm: r.asm || {}, otc: r.otc || {} };
          S.pc[pcKey(u.id, r.period.ym)] = pc;
        } else pc = null;
      }
      const att = pc && adjOn(pc.period.ym) ? await attOf(pc.period.ym) : null;
      if (stale()) return;
      S.date = date;
      const d = pc && pc.days[date];
      const doc = d && d.doc ? JSON.parse(JSON.stringify(d.doc)) : C.emptyDay(date);
      doc.rows = (doc.rows || []).map(x => Object.assign({ o: x.o || '', q: x.q == null ? '' : x.q, m: x.m || {}, memo: x.memo || '' }, x.k ? { k: x.k, sn: x.sn || [], sh: x.sh || [] } : {}));
      doc.other = doc.other || {};
      const asm = pc && pc.asm ? pc.asm[date] : null; let asmFix = false;     // v28.17 : 관리자가 정한 조립 야근 (사원 = 고정 · 매니저 = 비어 있을 때만 채움)
      if (asm != null && C.num(doc.asmOt) !== asm && (!isManager() || !C.num(doc.asmOt))) { doc.asmOt = asm; asmFix = !!d; }
      { const oc = pc && pc.otc ? pc.otc[date] : null;
        if (oc != null && !isManager()) { const ml = oc >= 60 ? 'O' : '-'; if (C.num(doc.ot) !== oc || (doc.meal || '-') !== ml) { doc.ot = oc; doc.meal = ml; asmFix = asmFix || !!d; } }   // v37.25 : 사원 = 확정된 야근조사 그대로 (직접 입력 없음)
        else if (oc > 0 && !C.num(doc.ot)) { doc.ot = oc; asmFix = asmFix || !!d; } if (isManager() && oc >= 60 && !['O', 'X'].includes(doc.meal)) { doc.meal = 'O'; asmFix = asmFix || !!d; } }   // v35.35 : 간식 대상(20:30~) = 식대 O (비어 있을 때만)   // v35.32 : 확정된 야근조사 → 개인 야근 칸이 비어 있을 때만 채움
      S.day = pc ? { doc, exists: !!d, period: pc.period, canEdit: pc.canEdit && (isManager() || date === S.today) && !(isPhone() && !isManager()), past: !isManager() && date !== S.today, canSetTarget: pc.canSetTarget, target: pc.target, savedAt: d ? d.at : '', savedBy: d ? d.by : '', ver: d ? (d.ver == null ? null : d.ver) : '', pc }
        : { doc, exists: false, period: null, canEdit: false, canSetTarget: false, target: 0, savedAt: '', savedBy: '' };
      S.day.attendance = att;
      S.day.half = !!att?.half?.[nmKey(u.name)]?.[date];
      S.day.asmBase = C.num(d && d.doc && d.doc.asmOt);
      S.dirty = false;
      renderDay();
      if (asmFix && S.day.canEdit) changed();
      try {
        const pend = draftMap()[draftId(u.id, date)];
        if (pend && pend.owner === S.me.id && pend.uid === u.id && pend.date === date && S.day.canEdit) {
          S.day.doc = pend.doc; if ('base' in pend) S.day.ver = pend.base; if ('asmBase' in pend) S.day.asmBase = pend.asmBase; renderDay(); changed();
          toast('저장 못 한 내용을 복구했습니다 (곧 자동 저장)');
        }
      } catch (e) { }
    } catch (e) { if (!stale()) main.innerHTML = '<div class="warn">' + esc(e.message) + '</div>'; }
    finally { if (seq === S.loadSeq) main.classList.remove('loading'); }
  }

  function periodChip(p) {
    if (!p) return '<span class="chip none">기간 없음</span>';
    return '<span class="chip ' + (p.status === '마감' ? 'closed' : 'open') + '">' + ymLabel(p.ym) + ' · ' + (p.status === '마감' ? '마감' : '진행중') + '</span>';
  }

  function renderDay() {
    const D = S.day, doc = D.doc, ro = !D.canEdit || !!S.pv;
    const nRows = Math.min(C.MAX_ROWS, Math.max(C.BASE_ROWS, Math.ceil((lastFilled(doc) + 1) / 5) * 5));
    while (doc.rows.length < nRows) doc.rows.push({ o: '', q: '', m: {}, memo: '' });
    const lockMsg = S.pv ? '미리보기 화면입니다 — 입력 칸 모양만 보이고 저장되지 않습니다.' : !D.period ? '기간이 열리지 않은 날짜입니다. 관리자에게 문의하세요.'
      : D.past && D.period.status !== '마감' ? (S.date < S.today ? '지난 날짜는 볼 수만 있습니다. 고칠 내용이 있으면 담당 매니저에게 요청하세요. <button class="sm primary" id="ereq">✉ 수정 요청</button> <span id="ereqst" class="muted"></span>' : '사원은 오늘 날짜만 입력할 수 있습니다.')
      : ro ? (D.period.status === '마감' ? '마감된 달입니다. 수정은 담당 매니저에게 요청하세요.' : '보기 전용입니다.')
      : D.period.status === '마감' ? '⚠ 마감된 달 수정 중 (관리자·담당 매니저만). 저장하면 마감 자료가 바뀝니다.'
      : S.date > S.today ? '⚠ 오늘 이후 날짜입니다. 날짜를 확인하세요.' : '';
    const main = $('#main');
    main.innerHTML = `
    <div class="toolbar">
      <button id="prev" title="이전 날">◀</button>
      <input type="date" id="dt" class="date" value="${S.date}" min="2020-01-01" max="2099-12-31">
      <button id="next" title="다음 날">▶</button>
      <button id="today">오늘</button>
      <b style="font-size:15px;margin:0 4px">${dLabel(S.date)}</b>
      ${periodChip(D.period)}
      <span class="save-state" id="ss"></span>
      <span style="flex:1"></span>
      ${isManager() ? '<button id="imp" title="기존 개인 엑셀(.xlsm/.xlsx) 날짜 시트를 가져옵니다">📥 엑셀 가져오기</button>' : ''}
      ${ro ? '' : '<button class="primary" id="save">저장</button><button class="danger" id="del">이 날짜 삭제</button>'}
      <button id="inputFocus" type="button" aria-pressed="${document.body.classList.contains('input-focus')}" title="상단·왼쪽 메뉴를 숨기고 입력 영역 확장">${document.body.classList.contains('input-focus') ? '⤢ 전체화면 해제' : '⛶ 전체화면'}</button>
    </div>
    ${lockMsg ? '<div class="' + (D.period && ro ? 'lock' : 'warn') + '">' + lockMsg + '</div>' : ''}
    <div class="erow"><div class="energy" id="energy">
      <div class="el"><b>개인목표 달성</b><span>월 목표</span>
        ${D.canSetTarget ? `<select id="etg" ${D.period ? '' : 'disabled'}><option value="">선택</option>${targetChoices(D.target).map(t => `<option ${t === +D.target ? 'selected' : ''}>${t}</option>`).join('')}</select>`
          : `<b class="tgv">${D.target || '미설정'}</b>`}</div>
      <div class="ebw"><div class="eb"><b id="ebase"></b><i id="efill"></i><em class="m90"></em><em class="m50"></em><u id="eline"></u></div><div class="einfo"><span id="etxt"></span><span id="epace"></span></div></div>
      <div class="ep" id="epct"></div>
    </div>
    <div class="stats" id="stats"></div></div>
    <div class="card inputs" id="tops"></div>
    ${ro ? '' : `<div class="mfgbar"><label class="mfgbox" title="이미 누가 넣은 라벨은 막힘"><b>제조 라벨</b><input id="mfg" placeholder="QR 찍기 · 키보드 = 제조번호" autocomplete="off"><button type="button" class="mfx" title="키보드 입력 끝내기 (Esc)">✕</button></label>
      <span class="mfgh">QR을 찍으면 아래 표에 <b>[제조]</b> 줄로 1대씩 들어갑니다 · 키보드는 제조번호 → S/N 순서</span><span class="mfgn" id="mfgn"></span></div>`}
    <div class="gridwrap"><table class="grid ${ro ? 'ro' : ''}" id="grid"></table></div>
    <div class="below">${ro ? '' : '<button id="more">+ 5줄 추가</button>'}<span class="muted" id="rowinfo"></span>
      <span class="muted" style="margin-left:auto">칸 클릭 = V · 주문번호에서 Enter = 다음 줄 · 주황 번호 = 특이사항 있음 (마우스를 올리면 보임)</span></div>`;
    $('#inputFocus').onclick = () => setInputFocus(!document.body.classList.contains('input-focus'));
    if ($('#imp')) $('#imp').onclick = importXlsx;
    if ($('#ereq')) editReqBind();
    $('#dt').onchange = e => { const v = e.target.value; if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= '2020-01-01' && v <= '2099-12-31') switchDay(v); };   // 연도를 치는 중(0002…·20260…)이면 기다림
    $('#prev').onclick = () => switchDay(C.addDays(S.date, -1));
    $('#next').onclick = () => switchDay(C.addDays(S.date, 1));
    $('#today').onclick = () => switchDay(S.today);
    if ($('#mfg')) {                                                        // v28.15 : 바코드(빠르게 들어옴) / 키보드(손입력) 구분
      const mi = $('#mfg'); let t0 = 0, t1 = 0, pasted = false; MFG.no = '';
      const go1 = () => { const v = mi.value.trim(), n = v.length, fast = !pasted && n >= 8 && t1 > t0 && (t1 - t0) / (n - 1) < 50; mi.value = ''; t0 = t1 = 0; pasted = false; if (v) mfgKey(v, fast ? 'scan' : 'hand'); };
      mi.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); go1(); return; }
        if (e.key === 'Escape') { e.stopPropagation(); mi.value = ''; mfgPend(''); return; }
        if (e.key.length === 1) { const now = performance.now(); if (!mi.value) t0 = now; t1 = now; }
      });
      mi.addEventListener('paste', () => (pasted = true));
      mi.addEventListener('change', go1);
      $('.mfgbox .mfx').onclick = e => { e.preventDefault(); mfgPend(''); mi.focus(); };
    }
    if (!ro) {
      $('#save').onclick = () => saveNow(true);
      $('#del').onclick = delDay;
      $('#more').onclick = () => {
        if (doc.rows.length >= C.MAX_ROWS) return toast('하루 최대 ' + C.MAX_ROWS + '줄까지 가능합니다', true);
        for (let i = 0; i < 5; i++) doc.rows.push({ o: '', q: '', m: {}, memo: '' });
        buildGrid(); refreshCalc();
        $('.gridwrap').scrollTop = 1e6;
      };
    }
    if ($('#etg')) $('#etg').onchange = async e => {
      const v = +e.target.value || 0; if (!D.period) return;
      try { await api('setTarget', { userId: who().id, ym: D.period.ym, target: v }); D.target = v; if (D.pc) D.pc.target = v; refreshCalc(); toast(ymLabel(D.period.ym) + (v ? ' 목표를 ' + v + '(으)로 저장했습니다' : ' 목표를 지웠습니다')); }
      catch (err) { toast(err.message, true); e.target.value = D.target || ''; }
    };
    buildTops(); buildGrid(); refreshCalc(); showSaveState(); fitSoon();
  }
  function lastFilled(doc) { let k = -1; doc.rows.forEach((r, i) => { if (r && (String(r.o || '').trim() || r.memo)) k = i; }); return k; }

  async function switchDay(date) {
    if (!(await saveFirst())) return;
    loadDay(date);
  }

  function buildTops() {
    const D = S.day, doc = D.doc, ro = !D.canEdit, dis = ro ? 'disabled' : '';
    const sel = (id, list, v, fmt, locked = false) => `<select id="${id}" ${locked ? 'disabled title="확정 반차 · 0.5일"' : dis}>${list.map(x => `<option value="${x}" ${String(x) === String(v) ? 'selected' : ''}>${fmt ? fmt(x) : x}</option>`).join('')}</select>`;
    $('#tops').innerHTML = `
      <div class="fld"><label>근무 구분</label>${sel('kind', ['평일', '휴일'], doc.kind)}</div>
      <div class="fld"><label>일수</label>${sel('days', [1, 0.5], D.half ? 0.5 : doc.days, x => x + '일', D.half)}</div>
      <div class="sep"></div>
      ${isManager() ? `<div class="fld"><label>야근</label>${sel('ot', C.OT_LIST, doc.ot, x => x + '분')}</div>
      <div class="fld"><label>식사</label>${sel('meal', ['-', 'O', 'X'], doc.meal)}</div>` : (() => { const oc = D.pc && D.pc.otc ? D.pc.otc[S.date] : null, tip = (oc != null ? '야근조사대로 자동 입력' : '야근조사가 확정되면 자동 입력') + ' · 시간이 다르면 담당 매니저에게 문의';   // v37.25 : 사원은 직접 입력 안 함
        return `<div class="fld otauto" title="${tip}"><label>야근 <em>🔒 ${oc != null ? '야근조사' : '확정 전'}</em></label><div class="ro">${C.num(doc.ot)}분</div></div><div class="fld otauto" title="${tip}"><label>식사 <em>🔒 자동</em></label><div class="ro">${esc(doc.meal || '-')}</div></div>`; })()}
      <div class="fld"><label>실제야근</label><div class="ro" id="e4"></div></div>
      ${(() => { const am = D.pc && D.pc.asm ? D.pc.asm[S.date] : null, lock = am != null && !isManager();
        return `<div class="fld${am != null ? ' asmset' : ''}" ${am != null ? `title="관리자가 정한 조립팀 전체 야근 ${am}분${lock ? '' : ' · 매니저는 개별 수정 가능'}"` : ''}><label>조립 야근시간(분)${am != null ? ` <em>${lock ? '🔒 ' : ''}전체 ${am}</em>` : ''}</label><input id="asmOt" class="min" inputmode="numeric" value="${esc(doc.asmOt || '')}" ${dis || (lock ? 'disabled' : '')}></div>`; })()}
      <div class="sep"></div>
      ${C.OTHER.map(([k, l]) => { const n = othLines(doc).filter(x => x.k === k), miss = n.some(x => !x.r);
        return `<div class="fld"><label>${l}(분)${n.length ? ` <em class="othn${miss ? ' miss' : ''}">${miss ? '사유 없음' : n.length + '건'}</em>` : ''}</label><input class="min oth" data-k="${k}" readonly placeholder="＋ 입력" value="${esc(doc.other[k] || '')}" title="${n.length ? esc(n.map(x => (x.r || '(사유 없음)') + ' ' + x.m + '분').join('\n')) : '누르면 [사유 + 분] 입력'}"></div>`; }).join('')}
      <div class="fld"><label>기타시간 환산</label><div class="ro" id="w7"></div></div>`;
    $$('#tops input.min').forEach(i => { i.placeholder = i.classList.contains('oth') ? '＋ 입력' : '0'; const f = () => i.classList.toggle('has', !!+i.value); f(); i.addEventListener('input', f); });   // v28.17 : 넣은 칸만 노랗게
    $$('.oth').forEach(i => (i.onclick = () => othEditor(doc, i.dataset.k, { ro, title: dLabel(S.date) + ' 기타시간', onSave: () => { buildTops(); refreshCalc(); changed(); } })));
    $$('#tops .otauto').forEach(x => (x.onclick = () => toast(x.title)));   // 눌러도 같은 안내
    if (ro) return;
    const bind = (id, fn) => ($('#' + id).onchange = e => { fn(e.target.value); changed(); });
    bind('kind', v => (doc.kind = v));
    bind('days', v => (doc.days = +v));
    if ($('#ot')) { bind('ot', v => (doc.ot = +v)); bind('meal', v => (doc.meal = v)); }
    $('#asmOt').oninput = e => { doc.asmOt = clampIn(e.target, 720); changed(); };
    // v28.18 : 기타시간은 [사유 + 분] 창으로만 (칸 값 = 합계)
  }

  function gridSticky(g) {   // v34.91 : 머리 줄마다 실제 높이를 재서 sticky top 지정
    try { let y = 0; $$('thead > tr', g).forEach(tr => { tr.querySelectorAll('th,td').forEach(c => { c.style.top = y + 'px'; }); y += tr.getBoundingClientRect().height; }); } catch (e) { }
  }
  if (!window._gsRz) { window._gsRz = 1; window.addEventListener('resize', () => { const g = document.getElementById('grid'); g && gridSticky(g); }); }
  function buildGrid() {
    const D = S.day, doc = D.doc, ro = !D.canEdit, cols = gridCols(doc, S.date);
    const MN = C.minsMap(minsOf(S.date)), TP = tipsYm(ymOfDate(S.date));
    const wide = !!$('.czn') && window.innerWidth > 700, hl = t => !wide ? t : t.replace(/^([가-힣]{3})([(+])/, '$1\n$2').replace(/^(검수) ?([A-Z].*)$/, (m, a, b) => a + '\n' + b.replace(/, /g, ','));   // v37.93 : 좁은 칸 머리글을 낱말 단위로 두 줄
    const gStart = {}, gOf = {}; cols.forEach((x, i) => { gOf[x.c] = x.gi; if (!i || cols[i - 1].gi !== x.gi) gStart[x.c] = 1; });   // v28.49
    let h1 = '<tr><th class="stk c0" rowspan="3"></th><th class="stk c1" rowspan="3" style="font-size:11px">순번</th><th class="stk c2" rowspan="3">주문번호</th><th class="stk c3" rowspan="3">수량</th>';
    C.GROUPS.forEach(([n], gi) => {
      const span = cols.filter(x => x.gi === gi).length;
      if (span) h1 += `<th colspan="${span}" class="gs gc g${gi}">${n}</th>`;
    });
    h1 += '<th rowspan="3" class="gs memo-h">특이사항</th></tr>';
    let h2 = '<tr>', h3 = '<tr>';
    cols.forEach(x => {
      const g = (gStart[x.c] ? ' gs' : '') + ' gc g' + gOf[x.c];
      const grpName = (C.GROUPS[gOf[x.c]] || [''])[0];
      const tip = '<b>' + esc(grpName) + ' · ' + esc(x.label.replace('\n', '')) + '</b>' + (x.kind === 'type' || (x.kind === 'ship' && !MN[x.c]) ? '' : ' <span class="tm">' + (MN[x.c] > 0 ? '+' : '') + MN[x.c] + '분' + (x.kind === 'num' ? ' × 개수' : x.kind === 'chk' || x.kind === 'case' || x.kind === 'cool' ? ' × 수량' : '') + '</span>') + (TP[x.c] ? '<div>' + esc(TP[x.c]) + '</div>' : '');
      h2 += `<th class="${g}${TP[x.c] ? ' hastip' : ''}" data-tip="${esc(tip)}">${esc(hl(x.label))}</th>`;
      h3 += `<th class="${g}">${x.kind === 'type' || (x.kind === 'ship' && !MN[x.c]) ? '' : (MN[x.c] > 0 ? '+' : '') + MN[x.c] + '분'}</th>`;
    });
    h2 += '</tr>'; h3 += '</tr>';
    let body = '';
    doc.rows.forEach((r, i) => {
      body += `<tr data-i="${i}" class="${(i + 1) % 5 === 0 ? 'b5' : ''}">
        <td class="stk c0 x">${ro ? '' : '<button title="이 줄 비우기" data-clr>✕</button>'}</td>
        <td class="stk c1${r.memo ? ' hasmemo' : ''}"${r.memo ? ` data-mtip="${esc(r.memo)}"` : ''}>${i + 1}</td>
        <td class="stk c2 o${r.k === '제조' ? ' mfg' : ''}${(r.sn || []).length ? ' snl1' : ''}"><input data-f="o" value="${esc(r.o)}" title="${r.k === '제조' ? esc('제조 · ' + (C.snRange(r.sn) || 'S/N 없이 입력 (예전 방식)') + ((r.sn || []).length ? ' · 클릭 = S/N 목록' : '')) : ''}" ${ro ? 'disabled' : ''} ${(r.sn || []).length ? 'readonly' : ''} autocomplete="off"></td>
        <td class="stk c3${(r.sn || []).length ? ' snl1' : ''}"><input data-f="q" inputmode="numeric" value="${esc(r.q)}" ${ro ? 'disabled' : ''} ${(r.sn || []).length ? 'readonly title="제조 대수 = S/N 개수 (클릭 = 목록)"' : ''}></td>`;
      cols.forEach(x => {
        const g = (gStart[x.c] ? ' gs' : '') + ' gc g' + gOf[x.c], v = r.m[x.c];
        if (x.kind === 'num') body += `<td class="n${g}${v ? ' on' : ''}"><input data-n="${x.c}" inputmode="numeric" value="${v ? esc(v) : ''}" ${ro ? 'disabled' : ''}></td>`;
        else body += `<td class="mk${g}${v ? ' on' : ''}" data-c="${x.c}">${v ? 'V' : ''}</td>`;
      });
      body += `<td class="memo-c gs"><button type="button" class="mbtn${r.memo ? ' on' : ''}" data-memo ${ro && !r.memo ? 'disabled' : ''}>${r.memo ? '✎ 메모' : '+ 메모'}</button></td></tr>`;
    });
    let f1 = '<tr class="sum1"><td class="stk c0"></td><td class="stk c1"></td><td class="stk c2">수량 합계</td><td class="stk c3" id="fq"></td>';
    let f2r = '<tr class="sum2"><td class="stk c0"></td><td class="stk c1"></td><td class="stk c2">환산</td><td class="stk c3"></td>';
    cols.forEach(x => { const g = gStart[x.c] ? ' gs' : ''; f1 += `<td class="${g}" id="f10_${x.c}"></td>`; f2r += `<td class="${g}" id="f9_${x.c}"></td>`; });
    f1 += '<td class="gs"></td></tr>'; f2r += '<td class="gs"></td></tr>';
    const g = $('#grid');
    g.classList.toggle('pad', !ro);
    g.innerHTML = '<thead>' + h1 + h2 + h3 + f1 + f2r + '</thead><tbody>' + body + '</tbody>';
    gridSticky(g); requestAnimationFrame(() => gridSticky(g));   // v34.91 : 머리 줄 높이 실측 → 고정 위치 맞춤 (드래그 때 움찔 방지)
    // v36.37 : 2차 검수 색 표시 뺌     // v28.18 : 합계 · 환산 줄을 위로 (스크롤해도 보임)
    $$('td.mk[data-c]', g).forEach(td => syncSpecialCell(td, td.dataset.c, doc.rows[+td.closest('tr').dataset.i].m[td.dataset.c]));
    $('#rowinfo').textContent = doc.rows.length + ' / ' + C.MAX_ROWS + '줄';
    { const n = $('#mfgn'), mf = doc.rows.filter(r => r.k === '제조' && r.q !== '' && r.q != null); if (n) n.innerHTML = mf.length ? `오늘 제조 <b>${mf.length}</b>건 · <b>${mf.reduce((a, r) => a + C.num(r.q), 0)}</b>대` : ''; }
    if (ro) { g.onclick = e => { const sl = e.target.closest('td.snl1'); if (sl) mfgList(+sl.closest('tr').dataset.i); }; return; }
    g.onclick = e => {
      const td = e.target.closest('td.mk'); if (td) return toggle(td);
      const sl = e.target.closest('td.snl1'); if (sl) return mfgList(+sl.closest('tr').dataset.i);
      const b = e.target.closest('[data-clr]'); if (b) return clearRow(+b.closest('tr').dataset.i);
    };
    if (g._bound) return;                                                   // [+5줄 추가] 때 같은 처리가 겹겹이 붙지 않게
    g._bound = true;
    g.addEventListener('input', onGridInput);
    g.addEventListener('focusin', e => { const t = e.target; if (t.readOnly) return; if (t.dataset.n || t.dataset.f === 'q') { showPad(t); setTimeout(() => { try { if (document.activeElement === t) t.select(); } catch (er) { } }, 0); } });
    g.addEventListener('mouseup', e => { const t = e.target; if ((t.dataset.n || t.dataset.f === 'q') && t.selectionStart === t.selectionEnd && t.value && t._sel !== 1) { t._sel = 1; t.select(); e.preventDefault(); } });
    g.addEventListener('focusout', e => { if (e.target) e.target._sel = 0; });
    g.addEventListener('focusout', () => setTimeout(() => {                 // 다른 수량·숫자 칸으로 옮겨 간 경우엔 방금 연 숫자판을 닫지 않음
      const a = document.activeElement;
      if (!padHold && !(a && g.contains(a) && (a.dataset.n || a.dataset.f === 'q'))) hidePad();
    }, 120));
    g.addEventListener('change', onGridChange);
    g.addEventListener('click', e => { const b = e.target.closest('[data-memo]'); if (b && !b.disabled) memoOpen(b); });     // v28.7 : [메모] 버튼 → 넓은 입력 상자
    g.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.dataset.f === 'o') {
        e.preventDefault(); onGridChange(e);
        const i = +e.target.closest('tr').dataset.i;
        if (i + 1 >= doc.rows.length && doc.rows.length < C.MAX_ROWS) { $('#more').click(); }
        const nx = $(`#grid tr[data-i="${i + 1}"] input[data-f="o"]`); nx && nx.focus();
      }
    });
  }



  // v28.15 : 제조 라벨 — 기본은 QR · 키보드는 제조번호 → S/N 두 번 · 누가 언제 넣었든 같은 S/N은 막음 · S/N 1개 = 1대
  const MFG = { no: '', q: Promise.resolve() };
  function mfgPend(no) {
    MFG.no = no || ''; const box = $('.mfgbox'), mi = $('#mfg'); if (!box) return;
    box.classList.toggle('pend', !!MFG.no);
    box.querySelector('b').innerHTML = MFG.no ? `제조 <u>${esc(MFG.no)}</u> ▸ S/N` : '제조 라벨';
    mi.placeholder = MFG.no ? 'S/N 전체 또는 _ 뒤 숫자 (Esc 끝)' : 'QR 찍기 · 키보드 = 제조번호';
  }
  function mfgKey(v, how) {
    const x = C.parseMfg(v);
    if (x) { if (MFG.no) mfgPend(''); return mfgQueue(x.no, x.sn, how); }
    if (MFG.no) {
      if (/^\S+_\d{4,}$/.test(v) || /^\d{4,}$/.test(v)) return mfgQueue(MFG.no, v, 'hand');
      return toast('S/N 형식이 아닙니다 (예: 51726_26102065 또는 _ 뒤 숫자 26102065)', true);
    }
    if (/^\d{5,}$/.test(v)) { mfgPend(v); return toast('제조번호 ' + v + ' — 이제 라벨의 S/N을 입력하세요 (여러 대면 계속 입력)'); }
    if (/^\S+_\d{4,}$/.test(v)) return toast('제조번호부터 입력하세요 (또는 QR을 찍으세요)', true);
    toast('제조 라벨이 아닙니다 (QR을 찍거나 제조번호를 입력하세요)', true);
  }
  const mfgQueue = (no, sn, how, at) => (MFG.q = MFG.q.then(() => mfgAdd(no, sn, how, at)).catch(e => toast(e.message, true)));
  function mfgBad(msg) { toast(msg, true); const b = $('.mfgbox'); if (b) { b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad'); } }
  async function mfgAdd(no, sn, how, at) {
    const D = S.day; if (!D || !D.doc) return; const doc = D.doc, date = S.date, uid = who().id;
    if (/^\d+$/.test(sn)) {                                                  // _ 뒤 숫자만 → 같은 제조번호의 모델 앞자리 붙임
      const r0 = doc.rows.find(r => r.k === '제조' && String(r.o) === no && (r.sn || []).length);
      let pre = r0 ? r0.sn[0].replace(/_[^_]*$/, '') : '';
      if (!pre) { try { pre = (await api('mfgCheck', { userId: uid, date, no })).pre || ''; } catch (e) { } }
      if (!pre) return mfgBad('처음 넣는 제조번호입니다 — 라벨의 S/N 전체를 입력하세요 (예: 51726_' + sn + ')');
      sn = pre + '_' + sn;
    }
    if (doc.rows.some(r => (r.sn || []).includes(sn))) return mfgBad('이미 찍은 라벨입니다 (이 화면) : ' + sn);
    let chk = null;
    try { chk = await api('mfgCheck', { userId: uid, date, sn }); } catch (e) { toast('중복 확인을 못 했습니다 (인터넷) — 일단 넣었습니다', true); }
    if (S.day !== D || S.date !== date) return;                               // 확인하는 사이 날짜를 바꾼 경우
    if (chk && chk.hit) return mfgBad('이미 입력된 라벨입니다 · ' + chk.hit.name + '님 ' + chk.hit.date.slice(5).replace('-', '/') + ' 입력 (' + sn + ')');
    if (doc.rows.some(r => (r.sn || []).includes(sn))) return mfgBad('이미 찍은 라벨입니다 (이 화면) : ' + sn);
    let i = doc.rows.findIndex(r => r.k === '제조' && String(r.o) === no && (r.sn || []).length);
    if (i >= 0) { const r = doc.rows[i]; r.sn.push(sn); r.q = r.sn.length; }
    else {
      if (doc.rows.some(r => r.k !== '제조' && String(r.o).trim() === no)) toast('같은 번호가 주문으로도 있습니다 — 확인하세요', true);
      i = at != null && doc.rows[at] && !String(doc.rows[at].o).trim() ? at : doc.rows.findIndex(r => !String(r.o).trim() && !r.memo && !Object.keys(r.m).length);
      if (i < 0) { if (doc.rows.length >= C.MAX_ROWS) return mfgBad('하루 최대 ' + C.MAX_ROWS + '줄까지 가능합니다'); for (let k = 0; k < 5; k++) doc.rows.push({ o: '', q: '', m: {}, memo: '' }); i = doc.rows.findIndex(r => !String(r.o).trim() && !r.memo); }
      doc.rows[i] = Object.assign(doc.rows[i], { o: no, q: 1, k: '제조', sn: [sn], sh: [] });
    }
    const r = doc.rows[i]; r.sh = (r.sh || []).filter(x => r.sn.includes(x)); if (how === 'hand') r.sh.push(sn);
    buildGrid(); refreshCalc(); changed();
    const tr = $(`#grid tr[data-i="${i}"]`); if (tr) { tr.classList.add('flash'); tr.scrollIntoView({ block: 'nearest' }); setTimeout(() => tr.classList.remove('flash'), 900); }
    toast('제조 ' + no + ' · ' + r.q + '대 (' + sn + (how === 'hand' ? ' · 손입력' : '') + ')');
    const mi = $('#mfg'); if (mi && at == null) mi.focus();
  }
  // 제조 줄의 S/N 목록 (지우기 = 잘못 찍은 라벨 하나만 빼기)
  function mfgList(i) {
    const r = S.day.doc.rows[i], ro = !!$('#grid.ro'), sh = new Set(r.sh || []);
    modal(`<h3>제조 ${esc(r.o)} · ${r.sn.length}대</h3><div class="muted" style="margin:-4px 0 8px">S/N 1개 = 1대 · 수량은 S/N 개수로만 바뀝니다${ro ? '' : ' · 잘못 찍은 라벨만 ✕'}</div>
      <div class="snl">${r.sn.map((x, k) => `<div><span>${k + 1}</span><b>${esc(x)}</b><em class="${sh.has(x) ? 'h' : ''}">${sh.has(x) ? '손입력' : '스캔'}</em>${ro ? '' : `<button data-k="${k}" title="이 라벨 빼기">✕</button>`}</div>`).join('')}</div>
      <div class="acts"><button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $$('[data-k]', bg).forEach(b => (b.onclick = async () => {
        const x = r.sn[+b.dataset.k]; if (!(await confirmBox(`<b>${esc(x)}</b> 라벨을 이 줄에서 뺄까요?`, '빼기'))) return;
        r.sn = r.sn.filter(y => y !== x); r.sh = (r.sh || []).filter(y => y !== x); close();
        if (!r.sn.length) { S.day.doc.rows[i] = { o: '', q: '', m: {}, memo: r.memo || '' }; } else r.q = r.sn.length;
        buildGrid(); refreshCalc(); changed(); toast(x + ' 를 뺐습니다');
        if (r.sn.length) mfgList(i);
      }));
    });
  }

  // v28.7 : 특이사항 — [메모] 버튼을 누르면 넓은 상자가 열림 · Enter = 저장하고 닫기 · Esc = 취소
  function memoOpen(btn) {
    document.querySelectorAll('.memopop').forEach(x => x._close && x._close(true));
    const tr = btn.closest('tr'), i = +tr.dataset.i, r = S.day.doc.rows[i], ro = !!$('#grid.ro');
    const box = document.createElement('div'); box.className = 'memopop';
    box.innerHTML = `<div class="mh"><b>${i + 1}번 줄 특이사항</b>${r.o ? `<span>${esc((r.k === '제조' ? '제조 ' : '') + r.o)}</span>` : ''}<em>${ro ? '보기만 가능' : 'Enter = 저장 · Esc = 취소'}</em></div>
      <textarea ${ro ? 'readonly' : ''} placeholder="특이사항을 적으세요">${esc(r.memo || '')}</textarea>`;
    document.body.appendChild(box);
    const ta = box.querySelector('textarea'), w = Math.min(560, innerWidth - 16);
    const place = () => { const q = btn.getBoundingClientRect(); Object.assign(box.style, { width: w + 'px', left: Math.max(8, Math.min(q.right - w, innerWidth - w - 8)) + 'px', top: Math.min(q.bottom + 4, innerHeight - box.offsetHeight - 8) + 'px' }); };
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(ta.scrollHeight + 2, 64), 240) + 'px'; place(); };
    const sc = $('.gridwrap') || window; let done = false;
    const close = cancel => {
      if (done) return; done = true; box.remove(); sc.removeEventListener('scroll', place); window.removeEventListener('resize', place); document.removeEventListener('mousedown', outside, true);
      if (ro || cancel === true) return;
      const v = ta.value.replace(/\s*\n+\s*/g, ' ').trim(); if (v === (r.memo || '')) return;
      r.memo = v; const c1 = tr.querySelector('td.c1');
      c1.classList.toggle('hasmemo', !!v); if (v) c1.dataset.mtip = v; else delete c1.dataset.mtip;
      btn.classList.toggle('on', !!v); btn.textContent = v ? '✎ 메모' : '+ 메모';
      changed(); toast(v ? (i + 1) + '번 줄 특이사항을 저장했습니다' : (i + 1) + '번 줄 특이사항을 지웠습니다');
    };
    const outside = e => { if (!box.contains(e.target) && e.target !== btn) close(); };
    box._close = close;
    ta.oninput = fit;
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); close(); } else if (e.key === 'Escape') { e.preventDefault(); close(true); } };
    sc.addEventListener('scroll', place, { passive: true }); window.addEventListener('resize', place);
    setTimeout(() => document.addEventListener('mousedown', outside, true), 0);
    fit(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }

  // v28.63 : 엑셀 ↔ 웹 비교 — 이미 웹에 있는 날도 내용이 같은지 다른지 보여 줌 (다르면 골라서 덮어쓰기)
  const docSig = doc => JSON.stringify({ r: (doc.rows || []).filter(r => String(r.o || '').trim() || Object.keys(r.m || {}).length).map(r => [String(r.o || '').trim(), +r.q || 0, Object.keys(r.m || {}).sort().map(k => k + ':' + r.m[k])]),
    o: Object.keys(doc.other || {}).sort().map(k => k + ':' + doc.other[k]), d: +doc.days || 0, ot: +doc.ot || 0 });
  const docInfo = (doc, date) => { const c = C.calcDay(doc, 0, minsOf(date)); return { f7: c.f7, n: (doc.rows || []).filter(r => String(r.o || '').trim()).length, q: (doc.rows || []).reduce((a, r) => a + (String(r.o || '').trim() ? (+r.q || 0) : 0), 0), sig: docSig(doc) }; };
  async function webDocs(uid, dates) {
    const M = {}, yms = [...new Set(dates.map(d => (periodOf(d) || {}).ym).filter(Boolean))];
    for (const ym of yms) { try { const g = await api('getMonth', { userId: uid, ym }); (g.days || []).forEach(d => { M[d.date] = docInfo(d.doc || {}, d.date); }); } catch (e) { } }
    return M;
  }
  const cmpWeb = (x, existing) => { const w = existing.web && existing.web[x.date]; if (!w) return null; const f = docInfo(x.doc, x.date); return { same: w.sig === f.sig && Math.abs(w.f7 - f.f7) < 0.005, w, f }; };
  const cmpTxt = c => `웹 ${f2(c.w.f7)} · ${c.w.n}건 ${c.w.q}대 → 파일 ${f2(c.f.f7)} · ${c.f.n}건 ${c.f.q}대`;
  // ---- 여러 명 엑셀 한꺼번에 가져오기 (관리 화면) ----
  function impStatus(x, all, existing) {
    if (!x.date) return { k: 'bad', t: '날짜 확인 필요', dis: true };
    if (!periodOf(x.date)) return { k: 'bad', t: '월 기간 없음', dis: true };
    if (all.filter(y => y.date === x.date).length > 1) return { k: 'warn', t: '날짜 중복', dis: false, off: true };
    if (x.date > S.today) return { k: 'warn', t: '미래 날짜 — 시트 이름 확인', dis: false, off: true };
    if (existing.has(x.date)) { const c = cmpWeb(x, existing); return c ? (c.same ? { k: 'ok', t: '웹과 같음', dis: false, off: true, exist: true, same: true } : { k: 'bad', t: '웹과 다름 · ' + cmpTxt(c), dis: false, off: true, exist: true, diff: true }) : { k: 'warn', t: '이미 웹에 있음', dis: false, off: true, exist: true }; }
    return { k: 'ok', t: '새로 넣음', dis: false };
  }
  function matchUser(fname, users) {
    const base = fname.replace(/\.[^.]+$/, '').replace(/\s+/g, '');
    let best = [], len = 0;
    users.forEach(u => { const n = u.name.replace(/\s+/g, ''); if (n && base.indexOf(n) >= 0) { if (n.length > len) { best = [u]; len = n.length; } else if (n.length === len) best.push(u); } });
    return best.length === 1 ? best[0] : null;
  }
  async function existingFor(uid, items) {
    const ds = items.map(x => x.date).filter(Boolean).sort();
    if (!ds.length || !uid) return new Set();
    const en = ds[ds.length - 1], st = ds[0] < C.addDays(en, -85) ? C.addDays(en, -85) : ds[0];
    const s = new Set((await api('listDates', { userId: uid, start: st, end: en })).dates); s.web = s.size ? await webDocs(uid, [...s]) : {}; return s;
  }
  function bulkImport() {
    const fi = document.createElement('input'); fi.type = 'file'; fi.multiple = true; fi.accept = '.xlsm,.xlsx';
    fi.onchange = async () => {
      const files = Array.from(fi.files || []); if (!files.length) return;
      const users = (S._musers || []).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
      const close = modal('<h3>📥 여러 명 엑셀 가져오기</h3><div id="banal" class="muted">파일 분석 중… 0/' + files.length + '</div>', null, 'wide');
      const list = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i], el = $('#banal'); if (el) el.textContent = '파일 분석 중… ' + (i + 1) + '/' + files.length + ' ' + f.name;
        const it = { file: f.name, user: matchUser(f.name, users), items: [], existing: new Set(), err: '' };
        try { it.items = (await C.parseWorkbook(JSZip, await f.arrayBuffer(), S.today)).sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1); if (!it.items.length) it.err = '날짜 시트 없음'; }
        catch (e) { it.err = '파일을 읽지 못함'; }
        if (it.user && !it.err) { try { it.existing = await existingFor(it.user.id, it.items); } catch (e) { it.err = e.message; } }
        list.push(it);
      }
      close(); showBulk(list, users);
    };
    fi.click();
  }
  function showBulk(list, users) {
    let overwrite = false;
    const recalc = it => { it.items.forEach(x => { const s = impStatus(x, it.items, it.existing); x.on = !s.dis && (!s.off || (overwrite && s.exist)); }); };
    list.forEach(it => { recalc(it); it.on = !!it.user && !it.err && it.items.some(x => x.on); });
    const counts = it => { const c = { ok: 0, ex: 0, chk: 0, sel: 0, df: 0 }; it.items.forEach(x => { const s = impStatus(x, it.items, it.existing); if (s.diff) c.df++; if (s.exist) c.ex++; else if (s.k === 'ok') c.ok++; else c.chk++; if (x.on) c.sel++; }); return c; };
    const uopts = sel => '<option value="">— 인원 선택 —</option>' + users.map(u => `<option value="${u.id}" ${sel && sel.id === u.id ? 'selected' : ''}>${esc(u.name)} (${esc(u.group)})</option>`).join('');
    const rowHtml = (it, i) => {
      const c = counts(it);
      return `<tr data-f="${i}" class="bf"><td><input type="checkbox" class="bon" ${it.on ? 'checked' : ''} ${!it.user || it.err ? 'disabled' : ''}></td>
        <td class="bfn" title="${esc(it.file)}">${esc(it.file)}</td>
        <td><select class="bus ${it.user ? '' : 'miss'}">${uopts(it.user)}</select>${it.user ? '' : '<div class="muted" style="font-size:11.5px">같은 이름 계정 없음 ([처음 등록] 먼저)</div>'}</td>
        <td class="num">${it.items.length}</td><td class="num ist ok">${c.ok}</td><td class="num ist warn">${c.ex}${c.df ? `<div class="ist bad" style="font-size:11px">다름 ${c.df}</div>` : ''}</td><td class="num ist ${c.chk ? 'bad' : ''}">${c.chk}</td>
        <td class="num"><b>${c.sel}</b>일</td>
        <td>${it.err ? `<span class="ist bad">${esc(it.err)}</span>` : `<button class="bdt">상세 ▾</button>`}</td></tr>
        <tr class="bdet hide" data-d="${i}"><td colspan="9"></td></tr>`;
    };
    const detHtml = (it) => '<table class="list imp"><thead><tr><th></th><th>시트</th><th>날짜</th><th class="l">구분</th><th class="num">주문</th><th class="num">평가평균</th><th>상태</th></tr></thead><tbody>' +
      it.items.map((x, j) => { const s = impStatus(x, it.items, it.existing), c = C.calcDay(x.doc, 0, minsOf(x.date));
        return `<tr data-j="${j}"><td><input type="checkbox" class="don" ${x.on ? 'checked' : ''} ${s.dis ? 'disabled' : ''}></td><td>${esc(x.sheet)}</td><td><input type="date" class="ddt" value="${x.date}" style="width:150px"></td><td>${esc(x.doc.kind)}</td><td class="num">${c.orders}</td><td class="num">${f2(c.f7)}</td><td class="ist ${s.k}">${s.t}</td></tr>`; }).join('') + '</tbody></table>';
    modal(`<h3>📥 여러 명 엑셀 가져오기 — 파일 ${list.length}개</h3>
      <div class="muted" style="margin-bottom:6px">빨간 칸은 인원을 직접 고르세요. 웹에 이미 있는 날짜는 건너뜁니다.</div>
      <div class="row" style="gap:10px;margin-bottom:6px"><button class="primary sm" id="bdf">웹과 다른 날만 모두 선택 (<b id="bdfn">0</b>일)</button><label style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="bow"> 웹에 있는 날짜 모두 엑셀로 덮어쓰기</label></div>
      <div style="max-height:56vh;overflow:auto;border:1px solid var(--line);border-radius:8px">
      <table class="list bimp"><thead><tr><th><input type="checkbox" id="ball"></th><th>파일</th><th>인원</th><th class="num">날짜</th><th class="num">새로</th><th class="num">이미 있음</th><th class="num">확인 필요</th><th class="num">넣을 날짜</th><th></th></tr></thead>
      <tbody id="bbody"></tbody></table></div>
      <div class="row" style="margin-top:10px"><span class="muted" id="bcnt"></span><span style="flex:1"></span><span class="progress hide" id="bpg"><i></i></span><span class="muted" id="bpt"></span></div>
      <div class="acts"><button data-c>닫기</button><button class="primary" data-s>가져오기</button></div>`, (bg, close) => {
      const body = $('#bbody', bg);
      const total = () => ($('#bcnt', bg).textContent = '선택 ' + list.filter(it => it.on).length + '명 · ' + list.filter(it => it.on).reduce((s, it) => s + it.items.filter(x => x.on).length, 0) + '일');
      const draw = () => { body.innerHTML = list.map(rowHtml).join(''); bind(); total(); };
      const bindDet = (it, i, td) => {
        td.innerHTML = detHtml(it);
        $$('tr[data-j]', td).forEach(tr => {
          const x = it.items[+tr.dataset.j];
          $('.don', tr).onchange = e => { x.on = e.target.checked; redrawRow(i, true); };
          $('.ddt', tr).onchange = async e => {
            x.date = e.target.value;
            if (x.date && it.user && !it.existing.has(x.date)) { try { if ((await api('listDates', { userId: it.user.id, start: x.date, end: x.date })).dates.length) it.existing.add(x.date); } catch (er) { } }
            const s = impStatus(x, it.items, it.existing); x.on = !s.dis && (!s.off || (overwrite && s.exist)); redrawRow(i, true);
          };
        });
      };
      const redrawRow = (i, keepOpen) => {
        const it = list[i], tr = $(`tr.bf[data-f="${i}"]`, bg), det = $(`tr.bdet[data-d="${i}"]`, bg), open = !det.classList.contains('hide');
        const tmp = document.createElement('tbody'); tmp.innerHTML = rowHtml(it, i);
        tr.replaceWith(tmp.children[0]); det.replaceWith(tmp.children[0]);
        bindRow(i); if (keepOpen && open) { const d = $(`tr.bdet[data-d="${i}"]`, bg); d.classList.remove('hide'); bindDet(it, i, $('td', d)); }
        total();
      };
      const bindRow = i => {
        const it = list[i], tr = $(`tr.bf[data-f="${i}"]`, bg);
        $('.bon', tr).onchange = e => { it.on = e.target.checked; total(); };
        $('.bus', tr).onchange = async e => {
          it.user = users.find(u => u.id === e.target.value) || null; it.existing = new Set();
          if (it.user && !it.err) { try { it.existing = await existingFor(it.user.id, it.items); } catch (er) { toast(er.message, true); } }
          recalc(it); it.on = !!it.user && it.items.some(x => x.on); redrawRow(i, true);
        };
        const bt = $('.bdt', tr); if (bt) bt.onclick = () => { const d = $(`tr.bdet[data-d="${i}"]`, bg); d.classList.toggle('hide'); if (!d.classList.contains('hide')) bindDet(it, i, $('td', d)); };
      };
      const bind = () => list.forEach((it, i) => bindRow(i));
      draw();
      $('#bow', bg).onchange = e => { overwrite = e.target.checked; list.forEach(recalc); draw(); };
      const dfAll = () => list.reduce((a, it) => a + (it.user && !it.err ? it.items.filter(x => impStatus(x, it.items, it.existing).diff).length : 0), 0);
      $('#bdfn', bg).textContent = dfAll();
      $('#bdf', bg).onclick = () => { list.forEach(it => { if (!it.user || it.err) return; let any = false; it.items.forEach(x => { if (impStatus(x, it.items, it.existing).diff) { x.on = true; any = true; } }); if (any) it.on = true; }); draw(); toast('웹과 다른 날 ' + dfAll() + '일을 골랐습니다 · [가져오기]를 누르면 엑셀 내용으로 바뀝니다'); };
      $('#ball', bg).onchange = e => { list.forEach(it => { if (it.user && !it.err) it.on = e.target.checked; }); draw(); };
      $('[data-c]', bg).onclick = () => { close(); renderManage(); };
      $('[data-s]', bg).onclick = async () => {
        const jobs = []; const who2 = {};
        list.filter(it => it.on && it.user).forEach(it => it.items.filter(x => x.on && x.date).forEach(x => jobs.push({ it, x })));
        list.filter(it => it.on && it.user).forEach(it => { who2[it.user.id] = (who2[it.user.id] || 0) + 1; });
        if (Object.values(who2).some(n => n > 1)) return toast('한 인원에 파일이 2개 이상입니다. 인원을 확인하세요', true);
        if (!jobs.length) return toast('넣을 날짜가 없습니다', true);
        const inClosed = jobs.filter(j => (periodOf(j.x.date) || {}).status === '마감');
        if (!(await confirmBox(Object.keys(who2).length + '명 · ' + jobs.length + '일을 가져옵니다.' + (inClosed.length ? `<br><b style="color:var(--red)">⚠ 그중 ${inClosed.length}일은 마감된 달(${[...new Set(inClosed.map(j => ymLabel(periodOf(j.x.date).ym)))].join(', ')})입니다.</b> 백업해 둔 달이면 다시 받으세요.` : ''), '가져오기'))) return;
        const btn = $('[data-s]', bg); btn.disabled = true; $('#bpg', bg).classList.remove('hide');
        let ok = 0; const fails = [];
        for (let k = 0; k < jobs.length; k++) {
          const { it, x } = jobs[k]; $('#bpt', bg).textContent = (k + 1) + '/' + jobs.length + ' ' + it.user.name + ' ' + dLabel(x.date);
          try { await api('saveDay', { userId: it.user.id, date: x.date, doc: x.doc, sum: C.daySummary(x.doc, minsOf(x.date), x.date) }); ok++; it.existing.add(x.date); it.existing.web = it.existing.web || {}; it.existing.web[x.date] = docInfo(x.doc, x.date); x.on = false; }
          catch (e) { fails.push(it.user.name + ' ' + dLabel(x.date) + ': ' + e.message); }
          $('#bpg i', bg).style.width = ((k + 1) / jobs.length * 100) + '%';
        }
        list.forEach(it => { if (it.user) dropPc(it.user.id); it.on = false; });
        draw(); btn.disabled = false;
        $('#bpt', bg).textContent = '완료 ' + ok + '일' + (fails.length ? ' · 실패 ' + fails.length + '일' : '');
        if (fails.length) modal('<h3>일부 실패</h3><div style="max-height:40vh;overflow:auto;line-height:1.7">' + fails.map(esc).join('<br>') + '</div><div class="acts"><button data-c>닫기</button></div>', (b2, c2) => ($('[data-c]', b2).onclick = c2));
        else toast(ok + '일을 가져왔습니다');
      };
    }, 'wide');
  }

  // ---- 기존 엑셀 가져오기 (매니저·관리자) ----
  function importXlsx() {
    const fi = document.createElement('input'); fi.type = 'file'; fi.accept = '.xlsm,.xlsx';
    fi.onchange = async () => {
      const f = fi.files[0]; if (!f) return;
      if (S.dirty) await saveNow();
      let items;
      try { items = await C.parseWorkbook(JSZip, await f.arrayBuffer(), S.today); }
      catch (e) { return toast('파일을 읽지 못했습니다: ' + e.message, true); }
      if (!items.length) return toast('날짜 시트(예: 9월22일)를 찾지 못했습니다', true);
      items.sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1);
      const u = who(), valid = items.map(x => x.date).filter(Boolean).sort();
      let existing = new Set();
      if (valid.length) {
        try {
          const st = valid[0] < C.addDays(valid[valid.length - 1], -85) ? C.addDays(valid[valid.length - 1], -85) : valid[0];
          existing = new Set((await api('listDates', { userId: u.id, start: st, end: valid[valid.length - 1] })).dates); existing.web = existing.size ? await webDocs(u.id, [...existing]) : {};
        } catch (e) { toast(e.message, true); }
      }
      showImport(f.name, u, items, existing);
    };
    fi.click();
  }
  function showImport(fname, u, items, existing) {
    const st = (x, all) => {
      if (!x.date) return { k: 'bad', t: '날짜 확인 필요', dis: true };
      if (!periodOf(x.date)) return { k: 'bad', t: '월 기간 없음 (기간 설정 필요)', dis: true };
      if (all.filter(y => y.date === x.date).length > 1) return { k: 'warn', t: '날짜 중복 — 하나만 선택', dis: false, off: true };
      if (x.date > S.today) return { k: 'warn', t: '미래 날짜 — 시트 이름 확인', dis: false, off: true };
      if (existing.has(x.date)) { const c = cmpWeb(x, existing); return c ? (c.same ? { k: 'ok', t: '웹과 같음', dis: false, off: true } : { k: 'bad', t: '웹과 다름 — 체크하면 엑셀로 바꿈 · ' + cmpTxt(c), dis: false, off: true, diff: true }) : { k: 'warn', t: '이미 웹에 있음 — 체크하면 덮어씀', dis: false, off: true }; }
      return { k: 'ok', t: '새로 넣음', dis: false };
    };
    items.forEach(x => { const s = st(x, items); x.on = !s.dis && !s.off; });
    const rowsHtml = () => items.map((x, i) => {
      const s = st(x, items), c = C.calcDay(x.doc, 0, minsOf(x.date));
      if (s.dis) x.on = false;
      return `<tr data-i="${i}"><td><input type="checkbox" ${x.on ? 'checked' : ''} ${s.dis ? 'disabled' : ''}></td><td>${esc(x.sheet)}</td>
        <td><input type="date" value="${x.date}" class="idt"></td><td>${esc(x.doc.kind)}</td><td class="num">${c.orders}</td><td class="num">${f2(c.f7)}</td>
        <td class="ist ${s.k}">${s.t}</td></tr>`;
    }).join('');
    modal(`<h3>📥 엑셀 가져오기 — ${esc(u.name)} (${esc(u.group)})</h3>
      <div class="row" style="margin-bottom:8px;gap:10px"><span class="muted">${esc(fname)} · 날짜 시트 ${items.length}개 · 체크한 날짜만 저장</span><span style="flex:1"></span>${items.some(x => st(x, items).diff) ? `<button class="primary sm" id="idf">웹과 다른 날만 선택 (${items.filter(x => st(x, items).diff).length}일)</button>` : ''}</div>
      <div style="max-height:52vh;overflow:auto;border:1px solid var(--line);border-radius:8px">
      <table class="list imp"><thead><tr><th><input type="checkbox" id="iall"></th><th>시트</th><th>날짜</th><th class="l">구분</th><th class="num">주문</th><th class="num">평가평균</th><th>상태</th></tr></thead><tbody id="ibody">${rowsHtml()}</tbody></table></div>
      <div class="row" style="margin-top:10px"><span class="muted" id="icnt"></span><span style="flex:1"></span><span class="progress hide" id="ipg"><i></i></span><span class="muted" id="ipt"></span></div>
      <div class="acts"><button data-c>닫기</button><button class="primary" data-s>가져오기</button></div>`, (bg, close) => {
      const cnt = () => ($('#icnt', bg).textContent = '선택 ' + items.filter(x => x.on).length + '일');
      const bind = () => {
        $$('#ibody tr', bg).forEach(tr => {
          const x = items[+tr.dataset.i];
          $('input[type=checkbox]', tr).onchange = e => { x.on = e.target.checked; cnt(); };
          $('.idt', tr).onchange = async e => {
            x.date = e.target.value;
            if (x.date && !existing.has(x.date)) {
              try { if ((await api('listDates', { userId: u.id, start: x.date, end: x.date })).dates.length) existing.add(x.date); } catch (er) { }
            }
            const s = st(x, items); x.on = !s.dis && !s.off;
            $('#ibody', bg).innerHTML = rowsHtml(); bind(); cnt();
          };
        });
      };
      bind(); cnt();
      if ($('#idf', bg)) $('#idf', bg).onclick = () => { items.forEach(x => { x.on = !!st(x, items).diff; }); $('#ibody', bg).innerHTML = rowsHtml(); bind(); cnt(); };
      $('#iall', bg).onchange = e => { items.forEach(x => { if (!st(x, items).dis) x.on = e.target.checked; }); $('#ibody', bg).innerHTML = rowsHtml(); bind(); cnt(); };
      $('[data-c]', bg).onclick = () => { close(); loadDay(S.date); };
      $('[data-s]', bg).onclick = async () => {
        const sel = items.filter(x => x.on && x.date);
        if (!sel.length) return toast('선택된 날짜가 없습니다', true);
        const dup = sel.map(x => x.date).filter((d, i, a) => a.indexOf(d) !== i);
        if (dup.length) return toast('같은 날짜가 두 번 선택되었습니다: ' + dup.join(', '), true);
        const btn = $('[data-s]', bg); btn.disabled = true; $('#ipg', bg).classList.remove('hide');
        let ok = 0; const fails = [];
        for (let i = 0; i < sel.length; i++) {
          const x = sel[i]; $('#ipt', bg).textContent = (i + 1) + '/' + sel.length + ' ' + dLabel(x.date);
          try { await api('saveDay', { userId: u.id, date: x.date, doc: x.doc, sum: C.daySummary(x.doc, minsOf(x.date), x.date) }); ok++; existing.add(x.date); existing.web = existing.web || {}; existing.web[x.date] = docInfo(x.doc, x.date); x.on = false; }
          catch (e) { fails.push(dLabel(x.date) + ': ' + e.message); }
          $('#ipg i', bg).style.width = ((i + 1) / sel.length * 100) + '%';
        }
        dropPc(u.id);
        $('#ipt', bg).textContent = '완료 ' + ok + '일' + (fails.length ? ' · 실패 ' + fails.length + '일' : '');
        $('#ibody', bg).innerHTML = rowsHtml(); bind(); cnt(); btn.disabled = false;
        if (fails.length) toast('일부 실패: ' + fails[0], true); else toast(ok + '일을 가져왔습니다');
      };
    }, 'wide');
  }

  // ---- 숫자 선택판 (클릭으로 숫자 고르기, 직접 입력도 가능) ----
  let padFor = null, padHold = false, padBig = false;
  function showPad(inp) {
    const np = $('#np'); padFor = inp;
    const isQ = inp.dataset.f === 'q';
    const label = isQ ? '수량' : (C.COL[inp.dataset.n].label.replace('\n', '') + ' 개수');
    const max = padBig ? 50 : 20, cur = String(inp.value);
    let h = '<div class="t"><b>' + esc(label) + '</b><span>클릭 또는 숫자 입력</span></div><div class="gp">';
    for (let k = 1; k <= max; k++) h += '<button data-v="' + k + '" class="' + (String(k) === cur ? 'cur' : '') + '">' + k + '</button>';
    h += '<button class="clr" data-v="">지우기</button><button class="more" data-more>' + (padBig ? '1~20만 보기' : '21~50 더보기') + '</button></div>';
    np.innerHTML = h;
    const r = inp.getBoundingClientRect();
    np.classList.add('show');
    const ph = np.offsetHeight, pw = np.offsetWidth;
    let top = r.bottom + 2; if (top + ph > window.innerHeight - 6) top = r.top - ph - 2;
    let left = r.left; if (left + pw > window.innerWidth - 6) left = window.innerWidth - pw - 6;
    np.style.top = top + 'px'; np.style.left = left + 'px';
  }
  function hidePad() { $('#np').classList.remove('show'); padFor = null; }
  (function initPad() {
    const np = $('#np');
    np.addEventListener('mousedown', e => { padHold = true; e.preventDefault(); });
    np.addEventListener('mouseup', () => setTimeout(() => (padHold = false), 0));
    np.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !padFor) return;
      if (b.hasAttribute('data-more')) { padBig = !padBig; return showPad(padFor); }
      const inp = padFor;
      inp.value = b.dataset.v;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      hidePad(); inp.blur();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') hidePad(); });
    document.addEventListener('scroll', () => padFor && document.activeElement === padFor && showPad(padFor), true);
  })();

  // ---- 제목 칸 설명 말풍선 ----
  (function initTip() {
    document.addEventListener('mouseover', e => {
      const th = e.target.closest && e.target.closest('th[data-tip],td[data-mtip],[data-xtip],[data-xhtml]'), tp = $('#tip');
      if (!th) { tp.classList.remove('show'); return; }
      tp.innerHTML = th.dataset.xhtml != null ? (th.dataset.xh ? '<b>' + esc(th.dataset.xh) + '</b>' : '') + th.dataset.xhtml : th.dataset.xtip != null ? (th.dataset.xh ? '<b>' + esc(th.dataset.xh) + '</b><br>' : '') + esc(th.dataset.xtip)     // v28.8 : 글자 그대로 보여 주는 말풍선
        : th.dataset.mtip != null ? '<b>특이사항</b><br>' + esc(th.dataset.mtip) : th.dataset.tip; tp.style.whiteSpace = th.dataset.xtip != null && th.dataset.xtip.includes('\n') ? 'pre-line' : ''; tp.classList.add('show');
      const r = th.getBoundingClientRect(), w = tp.offsetWidth;
      let left = r.left + r.width / 2 - w / 2; left = Math.max(6, Math.min(left, window.innerWidth - w - 6));
      tp.style.left = left + 'px'; tp.style.top = (r.bottom + 6) + 'px';
    });
  })();
  function colIdx(c) { let n = 0; for (const ch of c) n = n * 26 + ch.charCodeAt(0) - 64; return n; }

  // 숫자만 · 상한을 넘으면 상한으로 (오타 하나로 평가가 크게 바뀌지 않게)
  function clampIn(t, max) {
    let v = String(t.value || '').replace(/[^0-9]/g, '');
    if (v !== t.value) t.value = v;
    let n = v === '' ? 0 : parseInt(v, 10);
    if (n > max) { n = max; t.value = String(max); toast('최대 ' + max + '까지 입력할 수 있습니다', true); }
    return n;
  }
  function onGridInput(e) {
    const t = e.target, tr = t.closest('tr'); if (!tr) return;
    const r = S.day.doc.rows[+tr.dataset.i];
    if (t.dataset.f === 'q') { const n = clampIn(t, 999); r.q = t.value === '' ? '' : n; }
    else if (t.dataset.f === 'memo') { r.memo = t.value; }
    else if (t.dataset.f === 'o') { r.o = t.value; }
    else if (t.dataset.n) {
      if (r.k !== '제조' && !String(r.o).trim() && t.value) { toast('주문번호부터 입력하세요', true); t.value = ''; return; }
      const v = clampIn(t, 999); if (v) r.m[t.dataset.n] = v; else delete r.m[t.dataset.n];
      t.parentNode.classList.toggle('on', !!v);
    }
    changed();
  }
  // v36.87 : 주문번호 확인 팝업 — ① 자릿수 (인터넷 8자리 2·3으로 시작 · 매장 9자리 15로 시작 · 숫자만 있는 번호만) ② 같은 주문 + 같은 구분 중복 (같은 날 + 이번 귀속월 다른 날 · 본인 기록 · 제조 라벨 줄 제외)
  const OQ = new WeakMap();   // 줄마다 방금 물어본 값 (Enter + change 두 번 뜨지 않게 · 저장 안 됨)
  const ordFmtBad = o => /^\d+$/.test(o) && !/^[23]\d{7}$|^15\d{7}$/.test(o);
  const ordFmtWhy = o => o.length + '자리 · ' + o[0] + '로 시작';
  const rowType = m => C.EXCLUSIVE.type.find(k => (m || {})[k]);
  const rowDesc = m => { m = m || {}; const f = ks => ks.find(k => m[k]); const t = f(C.EXCLUSIVE.type), cs = f(C.EXCLUSIVE.case), cl = f(C.EXCLUSIVE.cool);
    return [t ? C.COL[t].label : '', cs ? '케이스 ' + C.COL[cs].label : '', cl ? '쿨러 ' + C.COL[cl].label : '', (m.AG || m.N3 || m.N4) ? '검수' : ''].filter(Boolean).join(' · '); };
  function ordAsk(o) {                     // 결과: true = 그대로 둠(예 · 맞음), false = 고침(지우기 · 다시 입력)
    return new Promise(res => {
      const html = `<div class="oask-h ${o.tone || ''}">${esc(o.title)}</div><div class="oask-no">${esc(o.order)}</div>${o.sub ? `<div class="oask-sub">${esc(o.sub)}</div>` : ''}${o.info || ''}${o.q ? `<div class="oask-q">${esc(o.q)}</div>` : ''}<div class="oask-b"><button type="button" data-y>${esc(o.yes)}</button><button type="button" class="primary" data-n>${esc(o.no)}</button></div>${o.note ? `<div class="oask-nt">${esc(o.note)}</div>` : ''}`;
      modal(html, (bg, close) => {
        bg._lock = true;                                           // 바깥 눌러도 안 닫힘
        const key = e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } };   // 스캐너 Enter로 답이 눌리지 않게
        document.addEventListener('keydown', key, true);
        const prev = document.activeElement;
        const done = v => { document.removeEventListener('keydown', key, true); close(); try { if (prev && document.contains(prev)) setTimeout(() => prev.focus(), 0); } catch (e) { } res(v); };
        $('[data-y]', bg).onclick = () => done(true); $('[data-n]', bg).onclick = () => done(false);
        try { document.activeElement && document.activeElement.blur(); } catch (e) { }
      }, 'oask');
    });
  }
  async function ordFmtCheck(i) {
    const r = S.day.doc.rows[i]; if (!r || r.k === '제조' || !S.day.canEdit) return true;
    const o = String(r.o || '').trim(); if (!o || !ordFmtBad(o) || r.noOk === o) return true;
    if (OQ.get(r) === 'f' + o) return true; OQ.set(r, 'f' + o);
    const keep = await ordAsk({ tone: 'w', title: '주문번호를 확인하세요', order: o, sub: ordFmtWhy(o),
      info: '<div class="oask-g"><div><small>인터넷 주문</small><b>8자리</b></div><div><small>매장 주문</small><b>15 + 7자리</b></div></div>',
      yes: '이 번호가 맞음', no: '다시 입력', note: '맞음을 누르면 확인 표시가 남습니다' });
    if (S.day.doc.rows[i] !== r) return false;
    if (keep) { r.noOk = o; changed(); return true; }
    OQ.delete(r); r.o = ''; const inp = $(`#grid tr[data-i="${i}"] input[data-f="o"]`); if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 0); } changed(); return false;
  }
  async function ordDupCheck(i) {
    const r = S.day.doc.rows[i]; if (!r || r.k === '제조' || !S.day.canEdit) return;
    const o = String(r.o || '').trim(), ty = rowType(r.m); if (!o || !ty) return;
    const k = o + '|' + ty; if (r.dupOk === k || OQ.get(r) === 'd' + k) return;
    const rows = S.day.doc.rows; let hit = null;
    for (let j = 0; j < rows.length; j++) { const x = rows[j]; if (j !== i && x && x.k !== '제조' && String(x.o || '').trim() === o && rowType(x.m) === ty) { hit = { d: S.date, line: j + 1, m: x.m }; break; } }
    if (!hit) {
      try {
        const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 4000);
        const rs = await fetch(SB_URL + '/rest/v1/rpc/my_order_dup', { method: 'POST', headers: API_HEADERS(), signal: ac.signal, body: JSON.stringify({ req: { token: S.token, userId: who().id, date: S.date, order: o } }) });
        clearTimeout(tm); const j = rs.ok ? await rs.json() : null;
        if (j && j.ok) hit = (j.hits || []).find(x => rowType(x.m) === ty) || null;
      } catch (e) { }                                              // 인터넷이 끊기면 다른 날 검사만 건너뜀
      const now = S.day.doc.rows[i]; if (now !== r || String(r.o || '').trim() !== o || rowType(r.m) !== ty) return;
    }
    if (!hit) return;
    OQ.set(r, 'd' + k);
    const same = hit.d === S.date, dl = same ? '오늘' : (+hit.d.slice(5, 7)) + '/' + (+hit.d.slice(8));
    const keep = await ordAsk({ tone: 'w', title: same ? '이미 입력한 주문입니다' : '다른 날 이미 입력한 주문입니다', order: o,
      info: `<div class="oask-i${same ? '' : ' w'}"><span>${esc(dl)} · ${hit.line}번째 줄</span>${esc(rowDesc(hit.m))}</div>`,
      q: '이 주문, 2대 이상인가요?', yes: '예 · 여러 대', no: '아니요 · 이 줄 지우기',
      note: same ? '조립 · 검수처럼 구분이 다르면 이 창은 뜨지 않습니다' : '이번 귀속월 본인 기록에서 찾았습니다' });
    if (S.day.doc.rows[i] !== r) return;
    if (keep) { r.dupOk = k; changed(); } else { OQ.delete(r); clearRow(i, true); }
  }
  function onGridChange(e) {
    const t = e.target; if (t.dataset.f !== 'o') return;
    const tr = t.closest('tr'), r = S.day.doc.rows[+tr.dataset.i];
    if (t.readOnly) return;
    { const x = C.parseMfg(t.value); if (x) { t.value = ''; r.o = ''; mfgQueue(x.no, x.sn, 'scan', +tr.dataset.i); return; } }     // 제조 라벨을 주문번호 칸에 찍은 경우
    const v = C.normOrder(t.value); t.value = v; r.o = v;
    const q = tr.querySelector('input[data-f="q"]');
    if (v && (r.q === '' || r.q == null)) { r.q = 1; q.value = 1; }
    if (!v) { if (r.q !== '' || Object.keys(r.m).length) clearRow(+tr.dataset.i, true); }
    changed();
    if (v) { const ii = +tr.dataset.i; ordFmtCheck(ii).then(ok => { if (ok) ordDupCheck(ii); }); }   // v36.87
  }
  function toggle(td) {
    const tr = td.closest('tr'), i = +tr.dataset.i, r = S.day.doc.rows[i], c = td.dataset.c, x = C.COL[c];
    if (specialRestricted(c, S.date) && !r.m[c]) return;
    if (!String(r.o).trim()) return toast('주문번호부터 입력하세요', true);
    if (r.q === '' || r.q == null) return toast('수량을 먼저 입력하세요', true);
    if (x.kind !== 'type' && !C.EXCLUSIVE.type.some(k => r.m[k]) && !r.m[c]) return toast('조립구분(일반~반조)을 먼저 선택하세요', true);
    if (r.m[c]) { delete r.m[c]; if (x.kind === 'type' && !C.EXCLUSIVE.type.some(k => r.m[k])) { /* 조립구분 해제 */ } }
    else {
      const ex = C.EXCLUSIVE[x.kind];
      if (ex) ex.forEach(k => { if (r.m[k]) { delete r.m[k]; const o = tr.querySelector(`td.mk[data-c="${k}"]`); o && (o.classList.remove('on'), (o.textContent = '')); } });
      r.m[c] = 1;
    }
    td.classList.toggle('on', !!r.m[c]); td.textContent = r.m[c] ? 'V' : '';
    syncSpecialCell(td, c, r.m[c]);
    changed();
    if (x.kind === 'type' && r.m[c]) ordDupCheck(i);   // v36.87 : 같은 주문 + 같은 구분
  }
  async function clearRow(i, silent) {
    const r = S.day.doc.rows[i];
    if (!silent && (String(r.o).trim() || Object.keys(r.m).length) && !(await confirmBox((i + 1) + '번 줄의 데이터를 지울까요?', '지우기'))) return;
    S.day.doc.rows[i] = { o: '', q: '', m: {}, memo: '' };
    const tr = $(`#grid tr[data-i="${i}"]`);
    $$('input', tr).forEach(x => (x.value = ''));
    $$('td.mk,td.n', tr).forEach(x => { x.classList.remove('on'); if (x.classList.contains('mk')) { x.textContent = ''; syncSpecialCell(x, x.dataset.c, 0); } });
    tr.querySelector('td.o').classList.remove('mfg'); tr.querySelector('input[data-f="o"]').title = '';
    const c1 = tr.querySelector('td.c1'); c1.classList.remove('hasmemo'); delete c1.dataset.mtip;
    const mb = tr.querySelector('[data-memo]'); if (mb) { mb.classList.remove('on'); mb.textContent = '+ 메모'; }
    changed();
  }

  // v28.52 : 입력 화면도 지원 보정 (그 귀속월 이미 저장된 날 + 지금 입력 중인 날로 계산)
  function inputAdj(c) {
    const D = S.day, ym = D && D.period && D.period.ym; if (!adjOn(ym)) return null;
    const u = who(), k = u.id + '|' + ym; S._inAdj = S._inAdj || {};
    const ctx = S._inAdj[k];
    if (!ctx) { S._inAdj[k] = 'wait'; (async () => { let prev = null; const pv = prevYmP(ym);
        try { if (pv) { const g = await gmOf(u.id, pv), it = g.days.map(d => ({ date: d.date, sum: C.daySummary(d.doc, minsYm(pv), d.date) }));
          if (adjOn(pv)) { const x = await adjPerson(u, pv, it); prev = x ? x.avg : null; } else if (it.length) { const m = C.calcMonth(it, 0, minsYm(pv)); prev = m.ev > 0 ? m.f7 : null; } } } catch (e) { }
        S._inAdj[k] = { prev }; if (S.view === 'input' && S.day === D) refreshCalc(); })(); return null; }
    if (ctx === 'wait') return null;
    const pc = S.pc[pcKey(u.id, ym)] || {}, MY = minsYm(ym), items = [];
    Object.keys(pc.days || {}).forEach(d => { if (d !== S.date && pc.days[d] && pc.days[d].doc) items.push({ date: d, sum: C.daySummary(pc.days[d].doc, MY, d) }); });
    items.push({ date: S.date, sum: C.daySummary(D.half ? { ...D.doc, days: 0.5 } : D.doc, MY, S.date) });
    const a = adjOne(u.name, ym, items, ctx.prev, D.attendance, u.group || u.grp), y = a.items.find(z => z.date === S.date);
    if (!y || !y._adj || !y._adj.kind) return y && y._adj ? { meta: y._adj } : null;
    c.e2 = y._adj.e2; c.f7 = y._adj.f7; c.c8 = D.target ? c.f7 / D.target : null; c.w7 = y._adj.support; return { meta: y._adj };
  }
  // ---- v34.90 : 업무데이터 입력 '내 페이스' — 연회색 = 지금 시각(20분 단위)까지 해야 할 양 · 색 막대 = 내 평가평균
  function myPaceDraw(D, c) {
    const eb = $('#ebase'), ln = $('#eline'), ep = $('#epace'), tx = $('#etxt'); if (!eb || !ep) return;
    const today = S.date === S.today, P = S.myPace, f1 = n => (Math.round(n * 10) / 10).toFixed(1);
    eb.style.width = '0'; ln.style.display = 'none'; ep.innerHTML = ''; ep.className = '';
    if (!today || !D.target || !(D.target > 0)) return;
    if (!P || P.d !== S.date || (Date.now() - P.at > 600000 && !P.busy)) { if (!P || !P.busy) myPaceLoad(); if (!P || P.d !== S.date) return; }
    if (!P.flow) return;
    const now = new Date(), nm = now.getHours() * 60 + now.getMinutes();
    if (nm < 660) { ep.innerHTML = '<span class="ep-w">내 페이스는 11시부터 표시</span>'; return; }
    const qn = paceQ(nm); let a = 0, z = 0; P.flow.forEach(ev => { a += paceCum(ev, qn)[0]; z += paceCum(ev, 99999)[0]; });
    if (!(z > 0)) return;
    const sh = Math.min(1, a / z), full = Math.max(0, D.target * (P.me && P.me.dd || 1) - (P.me && P.me.om || 0) / 30), b1 = full * sh, t1 = c.f7 || 0, [, st] = paceSt(t1, b1), dif = t1 - b1;
    eb.style.width = Math.min(100, b1 / D.target * 100) + '%';
    const fl = $('#efill'); if (fl) fl.className = 'pc-' + st;   // 막대 색 = 페이스 (파랑 빠름 · 회청 보통 · 주황 느림)
    if (t1 > b1) { ln.style.display = ''; ln.style.left = Math.min(100, b1 / D.target * 100) + '%'; }
    tx.innerHTML = `<i class="dt cur"></i>현재 <b>${f1(t1)}</b><i class="dt bs"></i>${paceHm(qn)} 기준 <b>${f1(b1)}</b><s>·</s>목표 ${f1(D.target)}`;
    ep.className = 'ep-' + st; ep.textContent = st === 'up' ? '▲ ' + f1(dif) + ' 빠름' : st === 'dn' ? '▼ ' + f1(-dif) + ' 느림' : '– ' + f1(Math.abs(dif)) + ' 보통';
    S._myPaceQ = qn;
  }
  function myPaceLoad() {
    const d = S.date; S.myPace = { d, busy: true, at: Date.now(), flow: S.myPace && S.myPace.d === d ? S.myPace.flow : null, me: S.myPace && S.myPace.me };
    api('myPace', { d, ym: ymOfDate(d) }).then(x => {
      S.myPace = { d, at: Date.now(), me: x.me || {}, flow: (x.flow || []).map(([dd, ev]) => paceEv(ev, ymOfDate(dd))) };
      if (S.view === 'input' && S.day && S.date === d) refreshCalc();
    }).catch(() => { S.myPace = { d, at: Date.now(), flow: null }; });
  }
  if (!window._paceTick) window._paceTick = setInterval(() => {   // v34.90 : 켜 둔 화면 — 20분 경계마다 다시 그리기 (서버 요청 없음)
    const n = new Date(), q = paceQ(n.getHours() * 60 + n.getMinutes());
    if (q === window._paceQ0) return; window._paceQ0 = q;
    try { if (S.view === 'input' && S.day && !document.querySelector('.modal-bg')) refreshCalc(); } catch (e) { }
    try { if (S._ddRedraw && !document.querySelector('.modal-bg')) S._ddRedraw(); } catch (e) { }
  }, 30000);
  function refreshCalc() {
    const D = S.day, MN = C.minsMap(minsOf(S.date)), c = C.calcDay(D.half ? { ...D.doc, days: 0.5 } : D.doc, D.target, MN), aj = inputAdj(c);
    const rate = c.c8 == null ? 0 : Math.max(0, c.c8), w = Math.min(100, rate * 100);
    const fill = $('#efill'), cls = c.c8 == null ? 'none' : rateCls(rate, (periodOf(S.date) || {}).ym).slice(2);   // v28.51 : 달성 기준
    fill.style.width = w + '%'; fill.className = cls;
    $('#etxt').textContent = D.target ? '평가평균 ' + f2(c.f7) + '  /  목표 ' + D.target : (D.canSetTarget ? '월 목표를 선택하면 달성률이 표시됩니다' : '월 목표 없음 — 담당 매니저에게 문의하세요');
    $('#epct').textContent = D.target ? pct(c.c8) : '-';
    myPaceDraw(D, c);   // v34.90 : 내 페이스 (기준 20분 단위)
    $('#epct').className = 'ep ' + cls;
    $('#stats').innerHTML = `
      ${(() => { const i6 = c.f6 - C.num(D.doc.asmOt) / 60 / 8.5 + c.e4 / 60 / 8.5, i7 = i6 ? (aj?.meta.kind === 'support' ? aj.meta.actual : c.e2) / i6 : 0;      // v28.17 : 실제 = 조립 야근 대신 내 실제 야근으로
        return `<div class="stat"><div class="k">평가 · <span class="real">실제</span> 평균</div><div class="v">${f2(c.f7)}<small class="real"> · ${f2(i7)}</small></div></div>`; })()}
      <div class="stat${aj && aj.meta.kind ? ' adjs' : ''}" ${aj ? `title="${esc(aj.meta.reason + (aj.meta.base != null ? ' · 기준 평균 ' + f2(aj.meta.base) + ' (' + aj.meta.source + ')' : ''))}"` : ''}><div class="k">기본 환산${aj ? ' ' + adjTag(aj.meta) : ''}</div><div class="v">${f2(c.e2)}</div>${aj && aj.meta.kind ? `<div class="adjl">실제 ${f2(aj.meta.actual)} ${aj.meta.kind === 'support' ? '· 지원 평가' : '+ 지원'} ${f2(aj.meta.support)}</div>` : ''}</div>
      ${D.doc.prod ? `<div class="stat prs" title="생산업무 확정 배분 · ${esc(D.doc.prod.by || '')} ${esc((D.doc.prod.at || '').slice(5, 16))} · 담당자가 재확정하면 이 값만 바뀝니다"><div class="k">생산업무 배분</div><div class="v">${f2(D.doc.prod.v)}</div><div class="adjl">라인 ${f2(D.doc.prod.T)} 중 ${D.doc.prod.m}분</div></div>` : ''}
      ${(() => { const mq = D.doc.rows.filter(r => r.k === '제조' && r.q !== '' && r.q != null).reduce((a, r) => a + C.num(r.q), 0), P = C.qtyParts({ ta: C.typeCounts(D.doc, S.date), mq });      // v28.24 : 조립 / 반조 / 출고 / 제조 나눠서
        return `<div class="stat sq"><div class="k">조립수량</div><div class="v">${P.asm}</div><div class="qchips">${qtyChips(P, !lay2(D.doc))}</div></div>${P.ban ? `<div class="stat"><div class="k">반조</div><div class="v">${P.ban}</div></div>` : ''}<div class="stat"><div class="k">제조사용(출고)</div><div class="v shipv">${P.ship}</div></div>${P.mfg ? `<div class="stat"><div class="k">제조수량</div><div class="v mfgv">${P.mfg}</div></div>` : ''}`; })()}
      <div class="stat"><div class="k">평가 · <span class="real">실제</span> 일수</div><div class="v">${f2(c.f6)}<small class="real"> · ${f2(c.f6 - C.num(D.doc.asmOt) / 60 / 8.5 + c.e4 / 60 / 8.5)}</small></div></div>
      ${(() => { const R = D.doc.rows.filter(r => String(r.o).trim()), mf = R.filter(r => r.k === '제조'), mq = mf.reduce((a, r) => a + C.num(r.q), 0);
        return `<div class="stat"><div class="k">${mf.length ? '주문 · <span class="mfgv">제조</span>' : '입력 주문'}</div><div class="v">${R.length - mf.length}<small>건</small>${mf.length ? `<span class="mfgv"> · ${mf.length}<small>건</small> ${mq}<small>대</small></span>` : ''}</div></div>`; })()}`;
    $('#e4').textContent = c.e4 + '분';
    $('#w7').textContent = c.w7 ? f2(c.w7) : '-';
    const cols = gridCols(D.doc, S.date);
    let tq = 0; D.doc.rows.forEach(r => { if (String(r.o).trim()) tq += C.num(r.q); });
    const fq = $('#fq'); if (fq) fq.textContent = tq || '';
    cols.forEach(x => {
      const a = $('#f10_' + x.c), b = $('#f9_' + x.c);
      if (a) a.textContent = c.r10[x.c] ? +c.r10[x.c].toFixed(2) : '';
      if (b) {
        const v = x.kind === 'type' ? c.r9[x.c] : c.r10[x.c] * MN[x.c] / 30;
        b.textContent = v ? f2(v) : '';
      }
    });
  }

  // 저장
  const DRAFT_KEY = 'dayDrafts.v1', DRAFT_TTL = 14 * 60 * 60 * 1000;
  function draftMap() {
    try { const m = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}');
      for (const k of Object.keys(m)) if (!m[k] || Date.now() - m[k].at > DRAFT_TTL) delete m[k];
      return m;
    } catch (e) { return {}; }
  }
  function draftId(uid, date) { return S.me.id + '|' + uid + '|' + date; }
  function keepDraft() {
    if (!S.me || !S.day || !S.day.canEdit || !S.dirty) return;
    try { const m = draftMap(), uid = who().id; m[draftId(uid, S.date)] = { owner: S.me.id, uid, date: S.date, doc: S.day.doc, base: S.day.ver, asmBase: S.day.asmBase, at: Date.now() };
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(m));
    } catch (e) { /* 저장 공간 부족 시 미저장 표시는 유지한다. */ }
  }
  function dropDraft(uid, date) {
    if (!S.me) return;
    try { const m = draftMap(); delete m[draftId(uid, date)]; sessionStorage.setItem(DRAFT_KEY, JSON.stringify(m)); } catch (e) { }
  }
  function changed() {
    S.dirty = true; keepDraft(); refreshCalc(); showSaveState();
    clearTimeout(S.timer); S.timer = setTimeout(() => saveNow(), 2500);
  }
  function showSaveState(err) {
    const el = $('#ss'); if (!el) return;
    if (err) { el.className = 'save-state err'; el.textContent = '⚠ 저장 실패 — ' + err; return; }
    if (S.saving) { el.className = 'save-state ing'; el.textContent = '저장 중…'; return; }
    if (S.day?.conflict) { el.className = 'save-state err'; el.textContent = '⚠ 저장 충돌 · [저장]을 눌러 다시 확인'; return; }
    if (S.dirty) { el.className = 'save-state ing'; el.textContent = '수정됨 (곧 자동 저장)'; return; }
    el.className = 'save-state';
    el.textContent = S.day && S.day.savedAt ? '✓ 저장됨 ' + S.day.savedAt.slice(5, 16) + (S.day.savedBy && S.day.savedBy !== who().name ? ' (' + S.day.savedBy + ')' : '') : '아직 저장 안 됨';
  }
  async function saveNow(manual, force) {
    clearTimeout(S.timer);
    if (!S.day || !S.day.canEdit) return true;
    if (S.day.conflict && !force) return manual ? saveConflict(S.day, S.date, S.day.conflict) : false;
    if (!S.dirty && !manual) return true;
    if (S.saving) { await new Promise(r => setTimeout(r, 300)); return saveNow(manual, force); }
    keepDraft(); S.saving = true; showSaveState();
    const day = S.day, date = S.date, uid = who().id, doc = day.doc;
    const clean = Object.assign({}, doc, { rows: doc.rows.filter(r => String(r.o).trim() || r.memo || (r.k === '제조' && r.q !== '' && r.q != null)).map(r => ({ o: r.o, q: r.q, m: r.m, memo: r.memo || undefined, k: r.k || undefined, sn: r.k && r.sn && r.sn.length ? r.sn : undefined, sh: r.k && r.sh && r.sh.length ? r.sh : undefined })) });
    const snapshotDirty = JSON.stringify(doc);
    try {
      const q = { userId: uid, date, asmBase: day.asmBase, doc: clean, sum: C.daySummary(clean, minsOf(date), date) };
      if (day.ver != null) q.base = day.ver;                                // 불러온 뒤 다른 곳에서 먼저 저장했으면 서버가 알려 줌
      if (force) q.force = true;
      const r = await api('saveDay', q);
      day.savedAt = r.savedAt; day.savedBy = r.savedBy; day.exists = true; day.ver = r.ver; day.asmBase = r.asmOt; day.conflict = false;
      if (day.pc) day.pc.days[date] = { doc: JSON.parse(JSON.stringify(clean)), at: r.savedAt, by: r.savedBy, ver: r.ver };
      if (S.day === day && JSON.stringify(doc) === snapshotDirty) { S.dirty = false; dropDraft(uid, date); }
      else if (S.day === day) keepDraft();
      S.saving = false; if (S.day === day) showSaveState();
      S._adj = {}; S._gm = {}; S.stCache = {}; if (S.stv) { S.stv.key = ''; S.stv.data = null; }   // v28.53 : 저장 후 보정 · 통계 다시 계산
      if (manual) toast('저장했습니다');
      if(uid===S.me?.id&&date===S.today)setTimeout(()=>void srPollNotices(),250);
      return true;
    } catch (e) {
      if (/^\[충돌\]/.test(e.message)) { S.saving = false; return saveConflict(day, date, e.message.replace('[충돌] ', '')); }
      S.saving = false; if (S.day === day) showSaveState(e.message); toast('저장 실패: ' + e.message, true);
      if (S.day === day && S.dirty && S.token && !e.message.includes('라인 작업에 배정된 시리얼')) { clearTimeout(S.timer); S.timer = setTimeout(() => saveNow(), 15000); }   // 잠시 뒤 다시 시도
      return false;
    }
  }
  // 다른 곳(본인 다른 창 · 매니저 대신 입력)에서 먼저 저장했을 때 : 덮어쓸지 / 그쪽 내용을 불러올지
  async function saveConflict(day, date, msg) {
    if (S.day !== day || day.conflictOpen) return false;
    day.conflict = msg || '다른 곳에서 먼저 저장했습니다.'; clearTimeout(S.timer); showSaveState();
    day.conflictOpen = true;
    const choice = await new Promise(resolve => {
      modal(`<h3>저장 충돌</h3><p><b>${esc(day.conflict)}</b></p><p>내 수정은 아직 저장되지 않았습니다. [계속 편집]으로 돌아가면 작성 내용이 유지됩니다.</p><div class="acts"><button type="button" data-c>계속 편집</button><button type="button" data-load>그쪽 내용 불러오기</button><button type="button" class="primary" data-over>내 내용으로 덮어쓰기</button></div>`, (bg, close) => {
        const finish = value => { close(); resolve(value); };
        const edit = $('[data-c]', bg);
        edit.onclick = () => finish('edit');
        $('[data-load]', bg).onclick = () => finish('load');
        $('[data-over]', bg).onclick = () => finish('overwrite');
        bg._guard = () => { finish('edit'); return false; };
        edit.focus();
      });
    });
    day.conflictOpen = false;
    if (S.day !== day) return false;
    if (choice === 'overwrite') return saveNow(true, true);
    if (choice === 'load') { day.conflict = false; dropDraft(who().id, date); S.dirty = false; S.pc = {}; loadDay(date); }
    return false;
  }
  async function delDay() {
    if (!(await confirmBox(dLabel(S.date) + ' 데이터를 통째로 삭제할까요?<br><span class="muted">엑셀에서도 이 날짜 시트가 빠집니다.</span>', '삭제'))) return;
    clearTimeout(S.timer);
    while (S.saving) await new Promise(r => setTimeout(r, 150));          // 보내는 중인 저장이 끝난 뒤 지움
    clearTimeout(S.timer); keepDraft(); const wasDirty = S.dirty; S.dirty = false;
    const day = S.day, date = S.date;
    try { await api('deleteDay', { userId: who().id, date }); dropDraft(who().id, date); if (day.pc) delete day.pc.days[date]; toast('삭제했습니다'); if (S.day === day) loadDay(date); }
    catch (e) { if (S.day === day) { S.dirty = wasDirty; showSaveState(e.message); } toast(e.message, true); }
  }
  // 창을 닫을 때 저장 안 된 내용이 있으면 마지막으로 한 번 더 보냄 (keepalive)
  function flushOnClose() {
    if (!S.dirty || !S.day || !S.day.canEdit || !S.token) return;
    keepDraft();
    if (S.day.conflict || S.saving) return;
    const doc = S.day.doc;
    const clean = Object.assign({}, doc, { rows: doc.rows.filter(r => String(r.o).trim() || r.memo || (r.k === '제조' && r.q !== '' && r.q != null)).map(r => ({ o: r.o, q: r.q, m: r.m, memo: r.memo || undefined, k: r.k || undefined, sn: r.k && r.sn && r.sn.length ? r.sn : undefined, sh: r.k && r.sh && r.sh.length ? r.sh : undefined })) });
    try { fetch(SB_URL + '/rest/v1/rpc/beacon?apikey=' + encodeURIComponent(SB_KEY), { method: 'POST', keepalive: true, body: JSON.stringify(Object.assign({ action: 'saveDay', token: S.token, userId: who().id, date: S.date, asmBase: S.day.asmBase, doc: clean, sum: C.daySummary(clean, minsOf(S.date), S.date) }, S.day.ver != null ? { base: S.day.ver } : {})) }).catch(() => { /* 초안과 미저장 상태를 유지한다. */ }); } catch (e) { }
  }
  window.addEventListener('pagehide', flushOnClose);
  window.addEventListener('beforeunload', e => { if (S.dirty) { flushOnClose(); } });

