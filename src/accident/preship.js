
/* v37.22 : 선출고 목록 (사고 메뉴와 같은 조회 줄 · 주문을 누르면 전체 사양) */
(function () {
  'use strict';
  let A = null;
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KC = { '추천': '#16a34a', '웍스': '#d97706', '일반': '#3b82f6', '특수': '#e11d48' }, KINDS = Object.keys(KC);
  const HEAD = ['상황판 날짜', '선출고 주문번호', '조립 종류', '대수', '모델', 'CPU', '메인보드', '메모리', '그래픽카드', '저장장치', 'CPU쿨러', '케이스', '파워', '기타', '변경으로 빠진 부품', '비고'], PART = HEAD.slice(5, 14);
  const Z0 = () => ({ main: null, data: null, at: 0, seq: 0, mode: '월간', ym: null, year: null, range: null, fk: '', q: '', init: false });
  let Z = Z0();
  const today = () => A.S.today || new Date().toISOString().slice(0, 10);
  const P = () => (A.S.periods || []).filter(p => p.ym && p.start);
  const ymOf = d => { const p = P().find(x => d >= x.start && d <= (x.end || '9999-12-31')); return p ? p.ym : d.slice(0, 7); };
  const lastYm = () => { const t = today(), c = ymOf(t); return c > t.slice(0, 7) ? c : t.slice(0, 7); };
  const shift = (ym, n) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const ymLab = ym => ym.slice(0, 4) + '년 ' + (+ym.slice(5, 7)) + '월', md = d => (+d.slice(5, 7)) + '/' + (+d.slice(8, 10));
  const addDay = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  // 귀속월의 시작 · 끝 (업무월이 없으면 앞뒤 업무월에 맞추고, 그것도 없으면 달력 달)
  function span(ym) {
    const p = P().find(x => x.ym === ym), a = P().find(x => x.ym === shift(ym, -1)), b = P().find(x => x.ym === shift(ym, 1));
    const from = p ? p.start : a && a.end ? addDay(a.end, 1) : ym + '-01', to = p && p.end ? p.end : b ? addDay(b.start, -1) : p ? '2999-12-31' : addDay(shift(ym, 1) + '-01', -1);
    return [from, to];
  }
  const curRange = () => Z.mode === '전체' ? ['2025-01-01', today()] : Z.mode === '기간 지정' && Z.range ? [span(Z.range.from)[0], span(Z.range.to)[1]] : Z.mode === '연간' ? [span(Z.year + '-01')[0], span(Z.year + '-12')[1]] : span(Z.ym);
  const title = () => Z.mode === '전체' ? '전체 기간' : Z.mode === '기간 지정' && Z.range ? ymLab(Z.range.from) + ' ~ ' + ymLab(Z.range.to) : Z.mode === '연간' ? Z.year + '년' : ymLab(Z.ym);
  async function load(force) {
    const [from, to] = curRange(), key = from + '|' + to;
    if (!force && Z.data && Z.data._key === key && Date.now() - Z.at < 60000) return true;
    const tk = A.S.token, seq = ++Z.seq, z = Z, r = await A.api('pre', { op: 'get', from, to });
    if (z !== Z || tk !== A.S.token || seq !== Z.seq) return false;
    r._key = key; Z.data = r; Z.at = Date.now(); return true;
  }
  const part = (r, k) => ((r.spec || []).find(x => x[0] === k) || [])[1] || '';
  const cpuS = s => { const m = s.match(/Ultra ?(\d) ?(\d{3}\w*)/i) || s.match(/울트라 ?(\d) ?(\d{3}\w*)/); if (m) return 'Ultra' + m[1] + ' ' + m[2]; const n = s.match(/\bi[3579]-?\d{4,5}\w*/i) || s.match(/\b\d{4,5}[A-Z0-9]{0,4}\b/); return n ? n[0] : s.slice(0, 22); };
  const gpuS = s => { const m = s.match(/\b(RTX|GTX|RX|ARC)\s?([A-Z]?\d{3,4})(\s?(Ti SUPER|Ti|SUPER|XTX|XT|GRE))?/i); return m ? m[1].toUpperCase() + ' ' + m[2] + (m[4] ? ' ' + m[4] : '') : s.slice(0, 22); };
  const prod = r => { const m = r.model.replace(/^\s*(\[[^\]]*\]\s*)+/, '').trim(); if (m) return m; return [part(r, 'CPU') && cpuS(part(r, 'CPU')), part(r, '그래픽카드') && gpuS(part(r, '그래픽카드'))].filter(Boolean).join(' · '); };
  const hay = r => [r.ord, r.as, r.sym, r.model, r.tag, r.chg, ...(r.spec || []).map(x => x[1])].join(' ').toLowerCase();

  async function render(main, opt) {
    Z.main = main;
    if (!Z.ym) { Z.ym = ymOf(today()); Z.year = Z.ym.slice(0, 4); }
    const head = () => A.pageHead('선출고', '<span class="muted" style="font-size:13px">조립팀에서 처리한 선출고 주문</span>');
    if (!Z.data) main.innerHTML = head() + '<div class="pgb"><div class="card muted" style="padding:30px">불러오는 중…</div></div>';
    try {
      if (!(await load(opt && opt.force))) return;
      if (!Z.init) {   // 처음 열 때 이번 달 자료가 아직 없으면 자료가 있는 마지막 달
        Z.init = true; const l = Z.data.last;
        if (!Z.data.items.length && l && ymOf(l) !== Z.ym) { Z.ym = ymOf(l); Z.year = Z.ym.slice(0, 4); if (!(await load())) return; }
      }
    } catch (e) { if (A.S.view === 'accpre') main.innerHTML = head() + `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
    if (A.S.view !== 'accpre') return;
    const D = Z.data, all = D.items || [], q = Z.q.trim().toLowerCase().split(/\s+/).filter(Boolean), c = {}; KINDS.forEach(k => (c[k] = all.filter(r => r.kind === k).length));
    const rows = all.filter(r => (!Z.fk || r.kind === Z.fk) && (!q.length || (h => q.every(w => h.includes(w)))(hay(r)))), shown = rows.slice(0, 500);
    const n = all.length, mx = Math.max(0, ...KINDS.map(k => c[k])), days = new Set(all.map(r => r.d)).size, yr = Z.mode !== '월간';
    main.innerHTML = head() + `<div class="pgb acc preship">
      <div class="card acs"><button type="button" class="acs-tot" title="종류 선택 풀기"><span>${title()} 선출고</span><b>${n}<small>건</small></b><em>${n ? '하루 평균 ' + (Math.round(n / days * 10) / 10) + '건' : '자료 없음'}</em></button>
        <div class="acs-b"><div class="acs-r"><div class="acs-s">${KINDS.map(k => `<button type="button" style="--cc:${KC[k]}" class="acs-c${c[k] ? '' : ' z'}${c[k] && c[k] === mx ? ' top' : ''}${Z.fk === k ? ' on' : ''}" data-pk="${k}" title="${k}만 보기 · 다시 누르면 전체"><span class="nm"><i style="background:${KC[k]}"></i>${k}</span><span class="v"><b>${c[k]}</b><small>건</small>${c[k] ? `<em>${Math.round(c[k] / n * 1000) / 10}%</em>` : ''}</span></button>`).join('')}</div></div></div></div>
      <div class="acs-h">칸을 누르면 그 종류만 보입니다 · 주문을 누르면 전체 사양</div>
      <div class="card acc-table-wrap"><table class="list acctl prel"><colgroup><col style="width:${yr ? 100 : 80}px"><col style="width:110px"><col style="width:150px"><col style="width:100px"><col style="width:170px"><col></colgroup>
        <thead><tr><th>날짜</th><th>종류</th><th>주문번호</th><th>사양</th><th>AS번호</th><th>증상</th></tr></thead><tbody>
        ${shown.map((r, i) => `<tr class="click" data-pi="${i}"><td class="nw">${yr ? r.d.slice(2, 4) + '/' : ''}${md(r.d)}</td><td class="nw"><span class="pk"><i style="background:${KC[r.kind]}"></i>${esc(r.kind)}</span></td><td class="nw"><b>${esc(r.ord)}</b></td><td><button type="button" class="sm">보기</button></td><td class="nw">${esc(r.as)}</td><td>${esc(r.sym)}</td></tr>`).join('') || `<tr><td colspan="6" class="muted" style="padding:28px">${n ? '찾는 조건에 맞는 선출고가 없습니다' : title() + ' 선출고 자료가 아직 없습니다'}</td></tr>`}
        ${rows.length > 500 ? '<tr><td colspan="6" class="muted" style="padding:10px">500건까지만 보입니다 · 달이나 종류를 골라 주세요</td></tr>' : ''}</tbody></table></div></div>`;
    $('.acs-tot', main).onclick = () => { Z.fk = ''; render(main); };
    $$('[data-pk]', main).forEach(b => (b.onclick = () => { Z.fk = Z.fk === b.dataset.pk ? '' : b.dataset.pk; render(main); }));
    $$('[data-pi]', main).forEach(tr => (tr.onclick = () => detail(shown[+tr.dataset.pi])));
    const go = () => render(main), L = lastYm(), btns = [];
    if (D.canEdit) btns.push({ label: '자료 올리기', click: upload });
    btns.push({ label: '엑셀', click: () => excel(rows).catch(e => A.toast(e.message, true)) });
    const bar = window.CZFilterV4.mount($('.pgb', main), {
      id: 'acc', modes: ['월간', '연간', '전체'], mode: Z.mode, label: Z.mode === '기간 지정' && Z.range ? Z.range.from + ' ~ ' + Z.range.to : Z.mode === '전체' ? '전체 기간' : Z.mode === '연간' ? Z.year + '년' : Z.ym, groups: [],
      todayLabel: '이번 달', onToday: () => { Z.ym = ymOf(today()); Z.year = Z.ym.slice(0, 4); Z.mode = '월간'; Z.range = null; go(); },
      range: { type: 'month', from: Z.range?.from || Z.year + '-01', to: Z.range?.to || L, note: '귀속월 기준 여러 달의 선출고를 함께 조회합니다. 연도 경계도 지원합니다.' },
      onStep: s => {
        if (Z.mode === '전체') return;
        if (Z.mode === '연간') { const y = +Z.year + s; if (y < 2025 || y > +L.slice(0, 4)) return A.toast('조회 가능한 연도 범위를 벗어났습니다', true); Z.year = String(y); Z.ym = Z.year + '-01'; return go(); }
        if (Z.mode === '기간 지정' && Z.range) { const a = shift(Z.range.from, s), b = shift(Z.range.to, s); if (b > L) return A.toast('미래 월은 조회할 수 없습니다', true); Z.range = { from: a, to: b }; Z.year = b.slice(0, 4); return go(); }
        const y = shift(Z.ym, s); if (y > L) return A.toast('미래 월은 조회할 수 없습니다', true); Z.ym = y; Z.year = y.slice(0, 4); go();
      },
      onMode: m => { Z.mode = m; Z.range = null; if (m === '월간' && (Z.ym || '').slice(0, 4) !== Z.year) Z.ym = ymOf(today()); go(); },
      onRange: (from, to) => { if (to > L) to = L; if (from > to) from = to; Z.mode = '기간 지정'; Z.range = { from, to }; Z.year = to.slice(0, 4); go(); },
      onSearch: () => run(), onReset: () => { Z.mode = '월간'; Z.range = null; Z.ym = ymOf(today()); Z.year = Z.ym.slice(0, 4); Z.fk = ''; Z.q = ''; go(); },
      actions: btns, onError: e => A.toast(e.message, true),
      extra: `<div class="acc-top-search" role="search" aria-label="선출고 검색"><label for="acc-quick-q">선출고 검색</label><input id="acc-quick-q" type="search" placeholder="주문번호 · AS번호 · 부품" value="${esc(Z.q)}" autocomplete="off"><button type="button" id="acc-quick-submit">검색</button><button type="button" id="acc-quick-clear">지우기</button><span class="acc-quick-status" role="status">조회 ${rows.length}건 / 전체 ${n}건</span></div>`
    });
    const qi = $('#acc-quick-q', bar), run = () => { Z.q = qi.value; go(); };
    $('#acc-quick-submit', bar).onclick = run; qi.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); run(); } };
    $('#acc-quick-clear', bar).onclick = () => { Z.q = ''; render(main).then(() => $('#acc-quick-q', main)?.focus()); };
  }

  // 부품 칸 : "이름 x2 / 이름" → 한 줄씩 (수량 따로)
  const lines = s => String(s || '').split(' / ').filter(Boolean).map(x => { const m = x.match(/^(.*) x(\d+)$/); return m ? [m[1], +m[2]] : [x, 1]; });
  function detail(r) {
    const tr = (r.spec || []).flatMap(([k, v]) => lines(v).map(([nm, c], i) => `<tr><td>${i ? '' : esc(k)}</td><td>${esc(nm)}</td><td>${c}</td></tr>`)).join('');
    A.modal(`<div class="ph2"><h3>${esc(prod(r)) || '선출고 사양'}</h3><button type="button" class="sm" data-x>닫기</button></div>
      <div class="ps">${esc([md(r.d), r.tag || r.kind, '주문번호 ' + r.ord, r.qty + '대'].join(' · '))}</div>
      ${tr ? `<table><tbody>${tr}</tbody></table>` : '<div class="muted" style="padding:24px;text-align:center">사양을 아직 못 읽은 주문입니다</div>'}
      ${r.chg ? `<div class="ch"><b>변경으로 빠진 부품</b> · ${lines(r.chg).map(([a, c]) => esc(a) + (c > 1 ? ' x' + c : '')).join(' / ')}</div>` : ''}`, (bg, close) => { $('[data-x]', bg).onclick = close; }, 'prem');
  }

  // 도우미의 [엑셀로 받기] 파일(CSV) → 서버. 같은 주문번호는 새 내용으로 바뀜 (AS번호 · 증상은 그대로)
  function parse(t) {
    const R = []; let r = [], v = '', q = false; t = t.replace(/^\ufeff/, '');
    for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; } else if (c === '"') q = true; else if (c === ',') { r.push(v); v = ''; } else if (c === '\n') { r.push(v.replace(/\r$/, '')); R.push(r); r = []; v = ''; } else v += c; }
    if (v || r.length) { r.push(v.replace(/\r$/, '')); R.push(r); }
    return R.filter(x => x.some(y => y !== ''));
  }
  function toRows(t) {
    const R = parse(t), H = (R[0] || []).map(s => s.trim()), ix = h => H.indexOf(h);
    if (['상황판 날짜', '선출고 주문번호', '조립 종류', 'CPU'].some(h => ix(h) < 0)) throw new Error('도우미의 [엑셀로 받기] 파일이 아닙니다');
    return R.slice(1).map((r, i) => {
      const g = h => String(r[ix(h)] ?? '').trim().replace(/^'(?=[=+@-])/, ''), m = g('상황판 날짜').match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/), ord = g('선출고 주문번호');
      if (!m || !/^\d{6,12}$/.test(ord)) throw new Error((i + 2) + '번째 줄의 날짜나 주문번호가 이상합니다');
      return { d: m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0'), ord, tag: g('조립 종류'), qty: g('대수') || '1', model: g('모델'), spec: PART.map(k => [k, g(k)]).filter(x => x[1]), chg: g('변경으로 빠진 부품') };
    });
  }
  function upload() {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.csv';
    f.onchange = async () => {
      const file = f.files[0]; if (!file) return;
      try {
        const b = await file.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('euc-kr').decode(b); }
        const L = toRows(t); if (!L.length) throw new Error('올릴 주문이 없습니다');
        const ds = L.map(r => r.d).sort(), miss = L.filter(r => !r.spec.length).length;
        if (!(await A.confirmBox(`<b>선출고 자료 올리기</b><br>${md(ds[0])} ~ ${md(ds[ds.length - 1])} · ${L.length}건을 올립니다${miss ? ' (사양 못 읽음 ' + miss + '건)' : ''}. 이미 있는 주문번호는 새 내용으로 바뀝니다.`, '올리기'))) return;
        let a = 0, u = 0; for (let i = 0; i < L.length; i += 100) { const r = await A.api('pre', { op: 'put', rows: L.slice(i, i + 100) }); a += r.added; u += r.updated; }
        A.toast(`새로 ${a}건 · 바뀜 ${u}건 올렸습니다`);
        Z.ym = ymOf(ds[ds.length - 1]); Z.year = Z.ym.slice(0, 4); Z.mode = '월간'; Z.range = null; Z.fk = ''; Z.q = ''; if (A.S.view === 'accpre') await render(Z.main, { force: true });
      } catch (e) { A.toast(e.message, true); }
    };
    f.click();
  }
  async function excel(rows) {
    if (!rows.length) throw new Error('내려받을 선출고가 없습니다');
    A.toast('엑셀 만드는 중…');
    const EJ = await A.loadLib('ExcelJS', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'), wb = new EJ.Workbook(), ws = wb.addWorksheet('선출고', { views: [{ state: 'frozen', ySplit: 1 }] });
    const H = ['날짜', '종류', '주문번호', '대수', '모델', ...PART, '변경으로 빠진 부품', 'AS번호', '증상'];
    ws.addRow(H); rows.forEach(r => ws.addRow([r.d, r.kind, r.ord, r.qty, r.model, ...PART.map(k => part(r, k)), r.chg, r.as, r.sym]));
    ws.columns.forEach((c, i) => { c.width = i < 4 ? 12 : 30; c.alignment = { horizontal: i < 4 ? 'center' : 'left', vertical: 'middle' }; });
    ws.getRow(1).font = { bold: true }; ws.getRow(1).alignment = { horizontal: 'center' }; ws.getRow(1).eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF3F9' } }; });
    ws.autoFilter = { from: 'A1', to: { row: 1, column: H.length } };
    A.saveBlob(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), title() + ' 선출고.xlsx');
  }
  let chg; const changed = () => { Z.at = 0; clearTimeout(chg); chg = setTimeout(() => { if (A.S.view === 'accpre' && Z.main && !document.querySelector('.modal-bg') && document.activeElement?.id !== 'acc-quick-q') render(Z.main, { force: true }); }, 800); };
  window.PRESHIP = { init: a => { A = a; }, render, changed, reset: () => { const s = Z.seq + 1; Z = Z0(); Z.seq = s; }, _t: { toRows, prod } };
})();
