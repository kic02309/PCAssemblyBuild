  // ------------------------------------------------ 월 통계
  function periodOptions(sel) {
    return S.periods.slice().reverse().map(p => `<option value="${p.ym}" ${p.ym === sel ? 'selected' : ''}>${ymLabel(p.ym)} (${p.start.slice(5)} ~ ${p.end ? p.end.slice(5) : '진행중'})</option>`).join('');
  }
  // 인원별 월별 · 월범위 · 연간: 기존 getMonth 권한/귀속월 범위를 그대로 사용
  function personMonthSelection(state, periods) {
    const list = periods.slice().sort((a, b) => a.ym.localeCompare(b.ym));
    if (state.mode === 'month') return list.filter(p => p.ym === state.ym);
    if (state.mode === 'year') return list.filter(p => p.ym.slice(0, 4) === state.year);
    return list.filter(p => p.ym >= state.from && p.ym <= state.to);
  }
  const realTip = m => m && m.rn ? `토요 가산을 뺀 실적 ${f2(m.rq)} ÷ 실제 일한 ${wdN(m.rd)}일 (실제 야근 · 수당근무 시간 포함)` : '';   // v36.90
  function combinePersonMonths(results) {
    const parts = results.map(r => C.calcMonth(r._items || r.days.map(d => ({ date: d.date, sum: C.daySummary(d.doc, minsYm(r.period.ym), d.date) })), r.target, minsYm(r.period.ym)));
    const m = { daily: [], r10: {}, ta: {}, osum: {} }, seen = new Set();
    const totals = ['days', 'c4', 'd4', 'z', 'ev', 'ot', 'otMin', 'hw', 'otherTotal', 'sumH_AT', 'f6', 'i6', 'g2', 'e4', 'f4', 'mf', 'mq'];
    totals.forEach(k => m[k] = 0);
    let weekend = 0;
    parts.forEach(p => {
      totals.forEach(k => m[k] += p[k]);
      ['r10', 'ta', 'osum'].forEach(k => Object.keys(p[k]).forEach(c => m[k][c] = (m[k][c] || 0) + p[k][c]));
      p.daily.forEach(d => {
        if (seen.has(d.date)) throw new Error('귀속월 기간이 겹칩니다. 관리자 기간 설정을 확인하세요.');
        seen.add(d.date); m.daily.push(d); weekend += d.aw;
      });
    });
    m.daily.sort((a, b) => a.date.localeCompare(b.date));
    m.g4 = m.ev ? weekend / m.ev : 0;
    m.w7 = m.ev ? m.otherTotal / 30 / m.ev : 0;
    m.f7 = (m.f6 ? m.sumH_AT / m.f6 : 0) + m.g4 + m.w7;
    { const w = p => p.rn && p.rd || p.i6, t = parts.reduce((a, p) => a + w(p), 0); m.rn = parts.some(p => p.rn); m.rq = m.rn ? parts.reduce((a, p) => a + p.i7 * w(p), 0) : 0; m.rd = t; m.i7 = !m.rn ? (m.i6 ? m.sumH_AT / m.i6 : 0) + m.g4 + m.w7 : t ? m.rq / t : 0; }   // v36.90 : 12월 귀속부터 새 실제평균 (달마다 일한 날로 가중)
    m.e2 = (m.ev ? m.sumH_AT / m.ev : 0) + m.g4;
    m.c8 = null;
    return m;
  }
  async function downloadPersonRange(results, m, label) {
    const X = await loadXLSX(), book = X.utils.book_new();
    const rows = [['귀속월', '시작일', '마감일', '상태', '월 목표']].concat(results.map(r => [r.period.ym, r.period.start, r.period.end || '진행 중 (기존 조회 규칙)', r.period.status, r.target || '']));
    X.utils.book_append_sheet(book, X.utils.aoa_to_sheet(rows), '조회 귀속월');
    const owner = new Map(results.flatMap(r => r.days.map(d => [d.date, r.period.ym])));
    X.utils.book_append_sheet(book, X.utils.aoa_to_sheet([['귀속월', '날짜', '구분', '주문', '제조 대수', '기본환산', '평가평균', '실제야근(분)', '조립야근(분)', '토요가산']].concat(m.daily.map(d => [owner.get(d.date), d.date, d.kind || '', d.n - d.mf, d.mq, d.e2, d.f7, d.e4, d.h7, d.aw]))), '일별 내역');
    X.utils.book_append_sheet(book, X.utils.aoa_to_sheet([['이름', results[0].user.name], ['조회', label], ['평가 평균', m.f7], ['실제 평균', m.i7], ['기본 평균', m.e2], ['근무일', Math.round(wdTot(m) * 100) / 100], ['평일', m.c4], ['토요', m.d4], ['공식야근(일)', Math.round((m.ot || 0) * 100) / 100], ['조립수량', C.qtyParts(m).asm], ['기타시간(분)', m.otherTotal], ['실제야근(분)', m.e4]]), '기간 요약');
    saveBlob(new Blob([X.write(book, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), results[0].user.name + '_' + label.replace(/[^0-9가-힣~-]/g, '') + '.xlsx');
  }
  async function renderMonth(ym, reuse) {   // v28.83 : reuse = 목표 기준(개인/팀) 전환처럼 표시만 바뀔 때 방금 받은 월 자료를 다시 씀 (저장 · 월 변경 · 새 조회는 항상 새로 받음)
    const main = $('#main');
    if (!S.periods.length) { main.innerHTML = '<div class="warn">월 기간이 없습니다. 관리자가 열면 쓸 수 있습니다.</div>'; return; }
    ym = ym || S.monthYm || (periodOf(S.date || S.today) || curPeriod()).ym;
    S.monthYm = ym;
    const uid = who().id;
    if (!S.personMonth || S.personMonth.uid !== uid || arguments[0]) S.personMonth = { uid, mode: 'month', ym, from: ym, to: ym, year: ym.slice(0, 4) };
    const state = S.personMonth, multi = state.mode !== 'month';
    const selected = personMonthSelection(state, S.periods);
    const label = state.mode === 'year' ? state.year + '년 연간' : state.from + ' ~ ' + state.to;
    main.innerHTML = '<div class="muted" style="padding:30px">불러오는 중…</div>';
    let r, results;
    const u0 = who(), seq = S.monthSeq = (S.monthSeq || 0) + 1;
    const stale = () => seq !== S.monthSeq || S.view !== 'month' || !S.me || who().id !== u0.id;
    try {
      if (!selected.length) throw new Error('해당 기간에 설정된 귀속월이 없습니다.');
      const rkey = selected.map(p => p.ym).join(',');
      results = reuse && S._pmRes && S._pmRes.uid === u0.id && S._pmRes.key === rkey && S._pmRes.tk === S.token ? S._pmRes.results : await Promise.all(selected.map(p => api('getMonth', { userId: u0.id, ym: p.ym })));
      S._pmRes = { uid: u0.id, key: rkey, tk: S.token, results };
      r = multi ? Object.assign({}, results[0], { days: results.flatMap(x => x.days), target: 0, canSetTarget: false }) : results[0];
    } catch (e) { if (!stale()) main.innerHTML = '<div class="warn">' + esc(e.message) + '</div>'; return; }
    if (stale()) return;                                                 // 기다리는 동안 다른 사람·화면으로 옮김   // 매니저가 고친 내용·목표까지 항상 최신으로
    const MY = minsYm(ym); let items = r.days.map(d => ({ date: d.date, sum: C.daySummary(d.doc, MY, d.date) }));
    { const parts = multi ? results : [r];                                // v28.52 : 11월 귀속부터 지원 보정 (개인 화면도 같은 계산)
      for (const x of parts) { const xy = x.period && x.period.ym; if (!adjOn(xy)) continue;
        try { const a = await adjPerson(u0, xy, x.days.map(d => ({ date: d.date, sum: C.daySummary(d.doc, minsYm(xy), d.date) }))); if (a) x._items = a.items; } catch (e) { } }
      if (stale()) return; if (!multi && r._items) items = r._items; }
    let m;
    const TG = multi ? 0 : effT(r.target, ym);   // v28.54 : 목표 기준 (개인 / 팀)
    try { m = multi ? combinePersonMonths(results) : C.calcMonth(items, TG, MY); }
    catch (e) { main.innerHTML = '<div class="warn">' + esc(e.message) + '</div>'; return; }
    const years = [...new Set(S.periods.map(p => p.ym.slice(0, 4)))].sort().reverse();
    const monthOpts = value => S.periods.slice().reverse().map(p => '<option value="' + p.ym + '" ' + (p.ym === value ? 'selected' : '') + '>' + ymLabel(p.ym) + '</option>').join('');
    const expected = state.mode === 'year' ? Array.from({ length: 12 }, (_, i) => state.year + '-' + String(i + 1).padStart(2, '0')) : [];
    if (state.mode === 'range') { for (let y = state.from; y <= state.to;) { expected.push(y); const d = new Date(+y.slice(0, 4), +y.slice(5, 7), 1); y = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); } }
    const missing = expected.filter(y => !selected.some(p => p.ym === y));
    const over = r.days.length > C.MAX_DAYS;
    const RAW = {}; r.days.forEach(d => (RAW[d.date] = C.daySummary(d.doc, MY, d.date)));   // v28.54 : 표 칸용 원래 분·수량 (보정 전)
    const ADJ = {}; items.forEach(it => { if (it._adj) ADJ[it.date] = it._adj; });
    main.innerHTML = `<div class="pgb pmon">
    <div class="toolbar">
      <b style="font-size:14px">${esc(r.user.name)}</b><span class="muted">${esc(r.user.group)}</span>
      <div class="seg">
        ${[['month', '월별'], ['range', '월범위'], ['year', '연간']].map(([k, t]) => '<button data-pmode="' + k + '" class="' + (state.mode === k ? 'on' : '') + '">' + t + '</button>').join('')}
      </div>
      ${!multi ? '<button id="personPrev" title="이전달">‹</button><select id="ym">' + periodOptions(ym) + '</select><button id="personNext" title="다음달">›</button>' + periodChip(r.period)
        : state.mode === 'range' ? '<select id="personFrom" aria-label="시작월">' + monthOpts(state.from) + '</select> ~ <select id="personTo" aria-label="종료월">' + monthOpts(state.to) + '</select><button id="personQuery" class="primary">조회</button>'
        : '<select id="personYear" aria-label="연도">' + years.map(y => '<option ' + (y === state.year ? 'selected' : '') + '>' + y + '</option>').join('') + '</select><button id="personQuery" class="primary">조회</button>'}
      <span class="fld" style="flex-direction:row;align-items:center;gap:6px;margin-left:10px"><label style="font-size:12px">월 목표</label>
        <select id="tg" ${r.canSetTarget ? '' : 'disabled'}><option value="">선택</option>${targetChoices(r.target).map(t => `<option ${t === +r.target ? 'selected' : ''}>${t}</option>`).join('')}</select></span>
      <span style="flex:1"></span>
      <button class="primary" id="xl">⬇ 엑셀 다운로드 (.xlsx)</button>${multi ? '' : '<button id="xlo" title="예전 개인 엑셀 원본 양식 (지원 보정 전 계산)">원본 양식</button>'}
    </div>
    ${multi ? '' : '<div class="pgoal">' + goalBar(ym) + '</div>'}
    ${over && !multi ? '<div class="warn">입력된 날짜가 ' + r.days.length + '일입니다. 화면에는 전체 날짜를 집계합니다. 기존 엑셀 양식은 30일까지 지원하므로 이 달의 다운로드는 중단합니다.</div>' : ''}
    ${multi ? '<div class="muted" style="margin-bottom:10px">' + esc(label) + ' · ' + selected.length + '개 귀속월 · 월별 항목별 분을 적용해 합산 · 목표 수정 및 달성률은 월별에서 확인' + (missing.length ? '<br>귀속월 미설정으로 제외: ' + esc(missing.join(', ')) : '') + '</div>' : ''}
    ${!multi && !TG ? '<div class="warn">' + (tMode() === 't' ? '팀 목표가 아직 정해지지 않았습니다. ' : '') + '월 목표가 없어 달성률이 안 나옵니다. ' + (r.canSetTarget ? '위에서 월 목표를 선택하세요.' : '담당 매니저에게 목표를 요청하세요.') + '</div>' : ''}
    <div class="stats s6">
      <div class="stat"><div class="k">평가 평균</div><div class="v">${f2(m.f7)}</div></div>
      <div class="stat"><div class="k">달성률</div><div class="v ${m.c8 != null && TG ? { 'r-hi': 'r-hit', 'r-mid': 'r-midt', 'r-lo': 'r-lot' }[rateCls(m.c8, r.period && r.period.ym)] || '' : ''}">${TG ? pct(m.c8) : '-'}</div></div>
      <div class="stat"><div class="k">실제 평균</div><div class="v" title="${realTip(m)}">${f2(m.i7)}</div>${m.rn && m.rd ? `<div class="wdsub">실제 일한 날 ${wdN(m.rd)}일</div>` : ''}</div>
      <div class="stat"><div class="k">기본 평균</div><div class="v">${f2(m.e2)}</div></div>
      <div class="stat"><div class="k">근무일</div><div class="v" title="${wdTip(m)}">${wdN(wdTot(m))}</div><div class="wdsub">평일 ${wdN(m.c4)} · 토요 ${wdN(m.d4)}${m.ot > 0 ? ` · 야근 ${wdN(m.ot)}` : ''}</div></div>
      ${(() => { const P = C.qtyParts(m); return `<div class="stat qstat"><div class="k">조립수량</div><div class="v">${P.asm}</div><div class="qchips">${qtyChips(P, !(m.ta.D2 || m.ta.E2))}</div><div class="qsub">${P.ban ? `반조 ${P.ban} · ` : ''}<span class="shipv">출고 ${P.ship}</span>${P.mfg ? ` · <span class="mfgv">제조 ${P.mfg}</span>` : ''}</div></div>`; })()}
    </div>
    <div id="attl"></div>
    ${multi ? '' : personStrip(r, m, RAW, ADJ, ym, TG)}
    ${multi ? '<div style="overflow-x:auto">' + monthChart(m.daily, 0).replace('class="mchb"', 'class="mchb" style="min-width:' + Math.max(600, m.daily.length * 42) + 'px"').replace('월 목표를 정하면 목표선이 표시됩니다', '월별 목표는 월별 화면에서 확인하세요') + '</div>' : monthChart(m.daily, TG)}
    <div class="row muted" style="margin-bottom:8px">토요 가산 ${f2(m.g4)} · 기타시간 환산 ${f2(m.w7)} (기타시간 합계 ${Math.round(m.otherTotal)}분) · 실제야근 합계 ${m.e4}분 (${m.f4}회)</div>
    ${personDayTable(m, RAW, ADJ, TG, multi ? null : ym)}
    </div>`;
    $$('[data-pmode]').forEach(b => b.onclick = () => { state.mode = b.dataset.pmode; renderMonth(); });
    if ($('#ym')) $('#ym').onchange = e => renderMonth(e.target.value);
    if ($('#personPrev')) {
      const move = step => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + step, 1), next = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); if (!S.periods.some(p => p.ym === next)) return toast('해당 귀속월 기간이 없습니다', true); renderMonth(next); };
      $('#personPrev').onclick = () => move(-1); $('#personNext').onclick = () => move(1);
    }
    if ($('#personQuery')) $('#personQuery').onclick = () => {
      if (state.mode === 'range') { const from = $('#personFrom').value, to = $('#personTo').value; if (from > to) return toast('종료월은 시작월 이후로 선택하세요', true); state.from = from; state.to = to; }
      else state.year = $('#personYear').value;
      renderMonth();
    };
    if (!multi) personMarks(r, ym);   // v28.66 : 공휴일 · 연휴 · 연차 · 대체 · 휴무 표시 (팀 현황판과 같은 자료)
    if (!multi && window.HR && r.user.id === S.me.id) window.HR.myAttLine(ym).then(h => { const el = $('#attl'); if (el && S.monthYm === ym) el.outerHTML = h || ''; });   // 본인 근태 횟수
    $('#tg').onchange = async e => {
      const v = +e.target.value || 0;
      try { await api('setTarget', { userId: who().id, ym, target: v }); dropPc(who().id); toast(v ? '목표를 저장했습니다' : '목표를 지웠습니다'); renderMonth(ym); }
      catch (err) { toast(err.message, true); }
    };
    $$('tr[data-d]').forEach(tr => (tr.onclick = () => go('input', { date: tr.dataset.d })));
    $$('.pstrip td[data-sd]').forEach(td => (td.onclick = () => go('input', { date: td.dataset.sd })));
    bindGoalBar(() => renderMonth(undefined, true)); { const ps = $('.pstrip'); if (ps) ps.scrollLeft = ps.scrollWidth; }   // v28.54 : 목표 기준 · 현황판 최근 날짜 보이게
    $('#xl').onclick = async () => {
      const b = $('#xl'); b.disabled = true; b.textContent = '만드는 중…';
      try { if (multi) await downloadPersonRange(results, m, label); else { if (!r.days.length && !(r._items && r._items.length)) throw new Error('입력된 날짜가 없습니다'); saveBlob(await simpleXlsxBlob(r.user, ym, r.target, r.days), sxName(r.user.name, ym)); toast('엑셀을 내려받았습니다'); } } catch (e) { toast('엑셀 생성 실패: ' + e.message, true); }
      b.disabled = false; b.textContent = '⬇ 엑셀 다운로드 (.xlsx)';
    };
    if ($('#xlo')) $('#xlo').onclick = async () => { try { await downloadXlsx(r.user, ym, r.target, r.days); } catch (e) { toast('엑셀 생성 실패: ' + e.message, true); } };   // v28.52 : 원본 양식
  }
  // 날짜별 평가평균 막대 (점선 = 월 목표, 진한 막대 = 목표의 90% 이상)
  function monthChart(daily, target) {
    if (!daily.length) return '';
    const mx = Math.max(target ? target * 1.15 : 0, ...daily.map(d => d.f7 || 0), 1), H = 150;
    const y = v => Math.round(v / mx * H);
    return `<div class="card mchart"><div class="mct"><b>날짜별 평가평균</b><span class="muted">${target ? '점선 = 월 목표 ' + target + ' · 진한 막대 = 목표의 ' + goalOf(S._gym || (curPeriod() || {}).ym).ok + '% 이상' : '월 목표를 정하면 목표선이 표시됩니다'}</span></div>
      <div class="mchb" style="height:${H + 22}px">${target ? `<div class="mtl" style="bottom:${y(target) + 18}px"><span>목표 ${target}</span></div>` : ''}
      ${daily.map(d => `<div class="mbar" title="${dLabel(d.date)} · 평가평균 ${f2(d.f7)}${target ? ' (' + pct(d.f7 / target) + ')' : ''}"><em>${(Math.round((d.f7 || 0) * 10) / 10).toFixed(1)}</em><i class="${target && lvOf(d.f7, target, (periodOf(d.date) || {}).ym) === 'ok' ? 'hi' : ''}" style="height:${Math.max(2, y(d.f7 || 0))}px"></i><small>${+d.date.slice(5, 7)}/${+d.date.slice(8)}</small></div>`).join('')}</div></div>`;
  }
  async function makeXlsxBlob(user, ym, target, days) {
    const att = adjOn(ym) ? await attOf(ym) : null;
    const half = att?.half?.[nmKey(user.name)] || {};
    days = days.map(d => half[d.date] ? { ...d, doc: { ...d.doc, days: 0.5 } } : d);
    const z = await C.buildXlsx(JSZip, TEMPLATE_B64, { name: user.name, ym, target, days, payh: att && att.pay ? att.pay[nmKey(user.name)] : null, mins: minsYm(ym), tips: (rateSet(ym) || {}).tips, names: (rateSet(ym) || {}).names });
    return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // ---- v28.52 : 심플 엑셀 (수식 없음 · 웹과 같은 값 · 지원 보정 포함) — 원본 양식은 '원본 양식' 버튼으로 따로
  async function simpleXlsxBlob(user, ym, target, days, share) {
    const EJ = await loadLib('ExcelJS', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
    const MY = minsYm(ym), raw = days.map(d => ({ date: d.date, sum: C.daySummary(d.doc, MY, d.date), doc: d.doc }));
    let items = raw.map(x => ({ date: x.date, sum: x.sum }));
    if (adjOn(ym)) { try { const a = await adjPerson(user, ym, items); if (a) items = a.items; } catch (e) { } }
    const m = C.calcMonth(items, target, MY), hits = dayHits(m.daily, target, ym), g = goalOf(ym), docOf = {}; raw.forEach(x => (docOf[x.date] = x.doc));
    let qa = 0, qm = 0, qs = 0, qb = 0, adjN = 0, sup = 0; items.forEach(it => { const P = C.qtyParts(it.sum || {}); qa += P.asm; qm += P.mfg; qs += P.ship; qb += P.ban; if (it._adj && it._adj.kind) { adjN++; sup += it._adj.support; } });
    const wb = new EJ.Workbook(), r2 = v => v == null || !isFinite(v) ? null : Math.round(v * 100) / 100;
    const sheet = (name, rows, widths) => { const ws = wb.addWorksheet(name); rows.forEach(r => ws.addRow(r)); ws.getRow(1).font = { bold: true }; ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF1F5' } };
      ws.columns.forEach((c, i) => (c.width = (widths && widths[i]) || 12)); ws.views = [{ state: 'frozen', ySplit: 1 }]; return ws; };
    const lvT = (v, t) => { const l = lvOf(v, t, ym); return l === 'ok' ? '달성' : l === 'warn' ? '주의' : l === 'bad' ? '노력' : ''; };
    sheet('월 요약', [['항목', '값'], ['이름', user.name], ['귀속월', ymLabel(ym)], ['근무일', Math.round(wdTot(m) * 100) / 100], ['평일', m.c4], ['토요', m.d4], ['공식야근(일)', Math.round((m.ot || 0) * 100) / 100], ['평가에 들어간 날', m.ev], ['평가평균', r2(m.f7)], ['실제평균', r2(m.i7)],
      ['개인 목표', target || null], ['달성률', target ? Math.round(m.f7 / target * 1000) / 10 + '%' : '-'], ['달성일', target ? hits.ok : null], ['미달일', target ? hits.miss : null],
      ['달성 기준', '달성 ' + g.ok + '% 이상 · 주의 ' + g.warn + '% 이상 · 노력 ' + g.warn + '% 미만'], ['팀 목표', g.team || null],
      ['조립수량 (일반·특수·프리·추천·웍스)', qa], ['제조수량', qm], ['출고', qs], ['반조', qb],
      ['조립 점유율', share && share.totA ? Math.round(qa / share.totA * 1000) / 10 + '% (' + share.scope + ' ' + share.totA + '대 중)' : '-'],
      ['제조 점유율', share && share.totM ? Math.round(qm / share.totM * 1000) / 10 + '% (' + share.scope + ' ' + share.totM + '대 중)' : '-'],
      ['지원 보정 일수 (11월 귀속부터)', adjN], ['지원 점수 합', r2(sup)], ['만든 시각', new Date().toLocaleString('ko-KR')]], [34, 46]);
    sheet('날짜별', [['날짜', '요일', '근무 구분', '근무일 값', '조립수량', '제조수량', '출고', '반조', '실제 업무 점수', '기타시간(분)', '지원 점수', '그날 환산', '그날 평가평균', '보정', '기준 평균', '목표', '달성 여부', '조립 야근(분)', '실제 야근(분)']].concat(
      items.map(it => { const s = it.sum || {}, P = C.qtyParts(s), v = C.sumDay(s, MY), a = it._adj, dc = docOf[it.date] || {}, om = docOf[it.date] ? C.otherMinOf({ o: dc.other || {} }) : 0;   // v28.53 : 실제 입력 시간만 (가상 지원일 = 0)
        return [it.date, C.WD[new Date(it.date + 'T00:00:00').getDay()], dc.kind || (a && a.virtual ? '확인 근무' : ''), C.num(s.d), P.asm, P.mfg, P.ship, P.ban,
          r2(a ? (a.virtual ? 0 : a.actual) : v.e2 - om / 30), om, r2(a && a.kind ? a.support : om / 30), r2(v.e2), r2(v.f7), a ? a.reason : '', a && a.base != null ? r2(a.base) : null,
          target || null, target && Math.abs(v.e2) > 1e-9 ? lvT(v.f7, target) : '', C.num(dc.asmOt), C.num(dc.ot)]; })), [11, 5, 9, 8, 8, 8, 6, 6, 11, 10, 9, 9, 11, 22, 9, 6, 8, 10, 10]);
    const det = [['날짜', '주문번호', '구분', '수량'].concat(C.COLS.map(x => x.c + ' ' + String(x.label || '').replace(/\n/g, ' ')), ['메모'])];
    raw.forEach(x => (x.doc.rows || []).forEach(r => { if (!r || (r.k !== '제조' && !String(r.o || '').trim())) return; det.push([x.date, r.o, r.k || '', r.q === '' ? null : C.num(r.q)].concat(C.COLS.map(c => (r.m || {})[c.c] ? (C.num(r.m[c.c]) || 1) : null), [r.memo || ''])); }));
    sheet('업무 입력 상세', det);
    const oth = [['날짜', '항목', '사유', '분']], OL = Object.fromEntries(C.OTHER);
    raw.forEach(x => { const L = Array.isArray(x.doc.otherR) ? x.doc.otherR : []; if (L.length) L.forEach(o => oth.push([x.date, OL[o.k] || o.k, o.r || '', C.num(o.m)])); else C.OTHER.forEach(([k, t]) => { if (C.num((x.doc.other || {})[k])) oth.push([x.date, t, '', C.num(x.doc.other[k])]); }); });
    sheet('기타시간', oth, [11, 12, 30, 8]);
    sheet('계산 안내', [['안내'], ['수식 없이 웹 화면과 같은 값으로 만든 파일입니다. 원본 양식이 필요하면 [원본 양식] 버튼을 쓰세요.'], ['2026년 11월 귀속부터 : 기타시간 6항목 합계 240분 이상이면 기타시간 점수 = 시간 × (전날까지 본인 평균 ÷ 8.5).'],
      ['지원 확인일은 실제 실적이 있어도 평가를 같은 귀속월의 실제 실적 평균으로 대체합니다. 업무지원 배정도 업무명에 관계없이 같은 기준을 적용하며, 별도 출근 확인이 있으면 그 확인을 우선합니다. 교육은 전날까지 평균을 사용합니다.'], ['전날까지 평균 = 그 귀속월 첫날 ~ 전날 (보정된 날 포함) · 없으면 직전 귀속월 평균 · 둘 다 없으면 기존 계산.']], [110]);
    return new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const sxName = (n, ym) => n + '_' + ym + '_업무데이터.xlsx';
  // 점유율 분모 : 지금 월 업무현황에 보이는 인원(고른 그룹 · 권한 범위) 합계
  const shareTot = () => { const L = S._mlist || [], gs = S.manageGroup ? S.manageGroup.split(',') : [];
    return { totA: L.reduce((a, u) => a + (u.qty || 0), 0), totM: L.reduce((a, u) => a + (u.mq || 0), 0), scope: gs.length ? gs.join('·') + ' 합계' : isAdm() || can('stats') ? '팀 전체' : '담당 그룹 합계' }; };
  function saveBlob(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  async function downloadXlsx(user, ym, target, days) {
    if (!days.length) throw new Error('입력된 날짜가 없습니다');
    saveBlob(await makeXlsxBlob(user, ym, target, days), C.fileName(user.name, ym));
    toast('엑셀을 내려받았습니다');
  }

