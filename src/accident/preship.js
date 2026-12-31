
/* v37.22 : 선출고 목록 (사고 메뉴와 같은 조회 줄 · 주문을 누르면 전체 사양) */
(function () {
  'use strict';
  let A = null;
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KC = { '추천': '#db2777', '웍스': '#9333ea', '일반': '#4f46e5', '특수': '#a16207' }, KINDS = Object.keys(KC);
  const HEAD = ['상황판 날짜', '선출고 주문번호', '조립 종류', '대수', '모델', 'CPU', '메인보드', '메모리', '그래픽카드', '저장장치', 'CPU쿨러', '케이스', '파워', '기타', '변경으로 빠진 부품', '비고'], PART = HEAD.slice(5, 14);
  const Z0 = () => ({ main: null, data: null, at: 0, seq: 0, mode: '일간', day: null, ym: null, year: null, range: null, fk: '', fc: '', fs: '', st: false, op: '', q: '', init: false });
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
  // 일간은 그 날이 든 귀속월을 한 번에 받아 두고 날짜로 거름 (하루씩 넘길 때 다시 받지 않게)
  const wd = d => '일월화수목금토'[new Date(d + 'T00:00:00Z').getUTCDay()], dayLab = d => (+d.slice(5, 7)) + '월 ' + (+d.slice(8, 10)) + '일 (' + wd(d) + ')';
  const curRange = () => Z.mode === '일간' ? span(ymOf(Z.day)) : Z.mode === '전체' ? ['2025-01-01', today()] : Z.mode === '기간 지정' && Z.range ? [span(Z.range.from)[0], span(Z.range.to)[1]] : Z.mode === '연간' ? [span(Z.year + '-01')[0], span(Z.year + '-12')[1]] : span(Z.ym);
  const title = () => Z.mode === '일간' ? Z.day.slice(0, 4) + '년 ' + dayLab(Z.day) : Z.mode === '전체' ? '전체 기간' : Z.mode === '기간 지정' && Z.range ? ymLab(Z.range.from) + ' ~ ' + ymLab(Z.range.to) : Z.mode === '연간' ? Z.year + '년' : ymLab(Z.ym);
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
  // 증상 : AS 화면의 증상 → 선출고 사유 (초기불량 · 불량처럼 증상이 아닌 말은 뺌)
  const EMPTY = /^[\s\-\/.,()]*((초기|제품)?\s*불량)?\s*(으로|로)?\s*(인한|발생)?\s*건?\s*(선출고|사고\s*처리)?\s*건?\s*(진행|요청)?\s*(합니다|함)?[\s\-\/.,()]*$/;
  const symOf = r => r.sym && !EMPTY.test(r.sym) ? r.sym : r.rsn && !EMPTY.test(r.rsn) ? r.rsn : '';
  const symNone = r => r.as ? '증상 미기재' : addDay(r.d, 14) >= today() ? '확인 중' : 'AS 접수 없음';
  const pill = c => c ? `<span class="pcl ${/^초기/.test(c) ? 'b' : /조립|오배송/.test(c) ? 'r' : /파손|분실|지연/.test(c) ? 'w' : /클레임/.test(c) ? 'p' : ''}">${esc(c)}</span>` : '';
  // so = 처음 나간 주문(원주문)에 안정화 작업을 입력한 날 : 안정화를 하고 나갔는데 불량이 난 것 · sn = 선출고 PC의 안정화
  const stx = r => r.so ? ' <span class="stx ic" title="처음 주문 ' + esc(r.org) + ' : ' + md(r.so) + ' 안정화 후 출고" aria-label="안정화 후 불량">안</span>' : '';
  // 불량 구분 묶음 (AS 구분 → 6가지)
  const CG = ['초기불량', 'A/S', '파손', '클레임', '조립 · 배송 실수', '기타'];
  const cgOf = r => { const c = r.cls || ''; return /^초기/.test(c) ? CG[0] : /^A\/?S/i.test(c) ? CG[1] : /파손/.test(c) ? CG[2] : /^클레임/.test(c) ? CG[3] : /^(조립불량|오배송|오조립)/.test(c) ? CG[4] : CG[5]; };
  const CGC = ['b', '', 'w', 'p', 'r', ''];
  // 증상 색 : 안 켜짐 = 빨강 · 쓰다가 이상 = 주황 · 인식과 설치 = 파랑 · 소음과 외관 = 보라 · 나머지 = 회색 (디자인 기준의 상태 색)
  const SYC = { '화면 안 나옴': 'r', '부팅 · 전원 안 됨': 'r', '재부팅 · 꺼짐': 'w', '블루스크린 · 오류': 'w', '멈춤 · 버벅임': 'w', '저장장치 인식': 'b', '그래픽카드 이상': 'b', '윈도우 설치 · 진입': 'b', '포트 · 인터넷': 'b', '파손 · 밀림 · 휨': 'p', '소음': 'p', '오조립 · 오배송': 'p' };
  const hay = r => [r.so ? '안정화' : '', r.ord, r.as, r.sym, r.cls, r.rsn, r.org, r.model, r.tag, r.chg, ...(r.spec || []).map(x => x[1])].join(' ').toLowerCase();

  async function render(main, opt) {
    Z.main = main;
    if (!Z.ym) { Z.ym = ymOf(today()); Z.year = Z.ym.slice(0, 4); }
    if (!Z.day) Z.day = today();
    const head = () => A.pageHead('선출고 현황', '<span class="muted" style="font-size:13px">조립팀에서 처리한 선출고 주문</span>');
    if (!Z.data) main.innerHTML = head() + '<div class="pgb"><div class="card muted" style="padding:30px">불러오는 중…</div></div>';
    try {
      if (!(await load(opt && opt.force))) return;
      if (!Z.init) {   // 처음 열 때 이번 달 자료가 아직 없으면 자료가 있는 마지막 달
        Z.init = true; const l = Z.data.last;
        if (Z.mode === '일간' && l && !Z.data.items.some(r => r.d === Z.day)) { Z.day = l; if (!(await load())) return; }   // 오후 3시 전에는 오늘 자료가 없으므로 자료가 있는 마지막 날
        else         if (!Z.data.items.length && l && ymOf(l) !== Z.ym) { Z.ym = ymOf(l); Z.year = Z.ym.slice(0, 4); if (!(await load())) return; }
      }
    } catch (e) { if (A.S.view === 'accpre') main.innerHTML = head() + `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
    if (A.S.view !== 'accpre') return;
    const D = Z.data, all0 = (D.items || []).filter(r => Z.mode !== '일간' || r.d === Z.day), stN = all0.filter(r => r.so).length, all = Z.st ? all0.filter(r => r.so) : all0, q = Z.q.trim().toLowerCase().split(/\s+/).filter(Boolean), c = {}; KINDS.forEach(k => (c[k] = all.filter(r => r.kind === k).length));
    const rows = all.filter(r => (!Z.fk || r.kind === Z.fk) && (!Z.fc || cgOf(r) === Z.fc) && (!Z.fs || symCat(r) === Z.fs) && (!q.length || (h => q.every(w => h.includes(w)))(hay(r)))), shown = rows.slice(0, 500);
    const n = all.length, mx = Math.max(0, ...KINDS.map(k => c[k])), days = new Set(all.map(r => r.d)).size, yr = !['일간', '월간'].includes(Z.mode);
    const per = (x, y) => y ? Math.round(x / y * 1000) / 10 + '%' : '', cgN = L => { const o = {}; L.forEach(r => { const g = cgOf(r); o[g] = (o[g] || 0) + 1; }); return o; }, kAll = all.filter(r => !Z.fk || r.kind === Z.fk), gAll = cgN(kAll), sIn = kAll.filter(r => !Z.fc || cgOf(r) === Z.fc), sAll = {};
    sIn.forEach(r => { const g = symCat(r); sAll[g] = (sAll[g] || 0) + 1; }); if (Z.fs && !sAll[Z.fs]) sAll[Z.fs] = 0;
    const sKeys = Object.keys(sAll).sort((x, y) => /^(기타|증상 미기재)$/.test(x) - /^(기타|증상 미기재)$/.test(y) || sAll[y] - sAll[x]);
    // 종류 칸 아래 : 그 종류 안에서의 불량 구분 건수 · % (누르면 종류와 구분을 함께 거름)
    const cgBox = k => { const o = cgN(all.filter(r => r.kind === k)); return `<div class="pcg">${CG.map((g, i) => `<button type="button" data-pg="${k}|${g}" class="${o[g] ? '' : 'z'}${Z.fk === k && Z.fc === g ? ' on' : ''}" ${o[g] ? '' : 'disabled'}><span class="pcl ${CGC[i]}">${g}</span><b>${o[g] || 0}<small>건</small></b><em>${o[g] ? per(o[g], c[k]) : '-'}</em></button>`).join('')}</div>`; };
    // v37.59 : 구분 · 증상도 종류별 구분처럼 건수 칸 아래에 이름 · 건수 · % 로 펼침 (양매니저님 12/31)
    const opBtn = (at, v, lab, cls, x, tot, on) => `<button type="button" ${at}="${esc(v)}" class="${x || on || !v ? '' : 'z'}${on ? ' on' : ''}" ${x || on || !v ? '' : 'disabled'}><span class="pcl ${cls}">${esc(lab)}</span><b>${x}<small>건</small></b><em>${x ? per(x, tot) : '-'}</em></button>`;
    const opBox = Z.op === 'c' ? `<div class="pcg pcx" role="group" aria-label="불량 구분">${opBtn('data-pf', '', '전체', '', kAll.length, kAll.length, !Z.fc)}${CG.map((g, i) => opBtn('data-pf', g, g, CGC[i], gAll[g] || 0, kAll.length, Z.fc === g)).join('')}</div>`
      : Z.op === 's' ? `<div class="pcg pcx" role="group" aria-label="증상">${opBtn('data-ps', '', '전체', '', sIn.length, sIn.length, !Z.fs)}${sKeys.map(g => opBtn('data-ps', g, g, SYC[g] || '', sAll[g], sIn.length, Z.fs === g)).join('')}</div>` : '';
    main.innerHTML = head() + `<div class="pgb acc preship">
      <div class="card acs"><button type="button" class="acs-tot" title="종류 · 구분 · 증상 선택 풀기"><span>${Z.st ? '안정화 후 불량' : Z.mode === '일간' ? dayLab(Z.day) + ' 선출고' : title() + ' 선출고'}</span><b>${n}<small>건</small></b><em>${n ? '하루 평균 ' + (Math.round(n / days * 10) / 10) + '건' : '자료 없음'}</em></button>
        <div class="acs-b"><div class="acs-r"><div class="acs-s">${KINDS.map(k => `<div class="pkc" style="--kc:${KC[k]}"><button type="button" style="--cc:${KC[k]}" class="acs-c${c[k] ? '' : ' z'}${c[k] && c[k] === mx ? ' top' : ''}${Z.fk === k ? ' on' : ''}" data-pk="${k}" title="${k}만 보기 · 다시 누르면 전체"><span class="nm"><i style="background:${KC[k]}"></i>${k}</span><span class="v"><b>${c[k]}</b><small>건</small>${c[k] ? `<em>${Math.round(c[k] / n * 1000) / 10}%</em>` : ''}</span></button>${Z.op === 'k' ? cgBox(k) : ''}</div>`).join('')}</div></div>${opBox}</div></div>
      <div class="card pcfs"><div class="pbar">
        <button type="button" data-op="k" class="${Z.op === 'k' ? 'open' : ''}" title="종류마다 구분별 건수와 비율">종류별 구분 <i>${Z.op === 'k' ? '▴' : '▾'}</i></button>
        <button type="button" data-op="c" class="${Z.op === 'c' ? 'open' : ''}${Z.fc ? ' sel' : ''}">구분 <span class="pcl ${Z.fc ? CGC[CG.indexOf(Z.fc)] : ''}">${Z.fc ? Z.fc + ' ' + (gAll[Z.fc] || 0) : '전체'}</span> <i>${Z.op === 'c' ? '▴' : '▾'}</i></button>
        <button type="button" data-op="s" class="${Z.op === 's' ? 'open' : ''}${Z.fs ? ' sel' : ''}">증상 <span class="pcl ${SYC[Z.fs] || ''}">${Z.fs ? esc(Z.fs) + ' ' + (sAll[Z.fs] || 0) : '전체'}</span> <i>${Z.op === 's' ? '▴' : '▾'}</i></button>
        ${stN || Z.st ? `<button type="button" data-st class="${Z.st ? 'sel' : ''}" aria-pressed="${!!Z.st}" title="처음 주문에 안정화 작업을 하고 나갔는데 불량이 난 선출고만 보기 · 다시 누르면 전체"><span class="stx ic">안</span>안정화 후 불량 <span class="pcl r">${stN}</span></button>` : ''}
        ${Z.fk || Z.fc || Z.fs || Z.st ? '<button type="button" data-clr>선택 풀기</button>' : ''}</div></div>
      <div class="card acc-table-wrap"><table class="list acctl prel"><colgroup><col style="width:${yr ? 100 : 80}px"><col style="width:110px"><col style="width:190px"><col style="width:120px"><col style="width:120px"><col></colgroup>
        <thead><tr><th>날짜</th><th>종류</th><th>주문번호</th><th>AS번호</th><th>구분</th><th>증상</th></tr></thead><tbody>
        ${shown.map((r, i) => `<tr class="click" data-pi="${i}"><td class="nw">${yr ? r.d.slice(2, 4) + '/' : ''}${md(r.d)}</td><td class="nw"><span class="pk"><i style="background:${KC[r.kind]}"></i>${esc(r.kind)}</span></td><td class="nw"><b class="on1">${esc(r.ord)}</b>${stx(r)}</td><td class="nw">${esc(r.as)}</td><td class="nw">${pill(r.cls)}</td><td class="sy" title="${esc(symOf(r))}">${symOf(r) ? `<span class="pcl sc ${SYC[symCat(r)] || ''}">${esc(symCat(r))}</span>${esc(symOf(r))}` : `<span class="muted">${symNone(r)}</span>`}</td></tr>`).join('') || `<tr><td colspan="6" class="muted" style="padding:28px">${all0.length ? '찾는 조건에 맞는 선출고가 없습니다' : Z.mode === '일간' && Z.day === today() ? '오늘 자료는 오후 3시와 저녁 6시에 들어옵니다' : Z.mode === '일간' ? dayLab(Z.day) + ' 선출고가 없습니다' : title() + ' 선출고 자료가 아직 없습니다'}</td></tr>`}
        ${rows.length > 500 ? '<tr><td colspan="6" class="muted" style="padding:10px">500건까지만 보입니다 · 달이나 종류를 골라 주세요</td></tr>' : ''}</tbody></table></div></div>`;
    $('.acs-tot', main).onclick = () => { Z.fk = Z.fc = Z.fs = ''; Z.st = false; render(main); };
    $$('[data-pf]', main).forEach(b => (b.onclick = () => { Z.fc = Z.fc === b.dataset.pf ? '' : b.dataset.pf; Z.op = ''; render(main); }));
    $$('[data-ps]', main).forEach(b => (b.onclick = () => { Z.fs = Z.fs === b.dataset.ps ? '' : b.dataset.ps; Z.op = ''; render(main); }));
    $$('[data-pg]', main).forEach(b => (b.onclick = () => { const [k, g] = b.dataset.pg.split('|'), same = Z.fk === k && Z.fc === g; Z.fk = same ? '' : k; Z.fc = same ? '' : g; Z.op = ''; render(main); }));
    if ($('[data-st]', main)) $('[data-st]', main).onclick = () => { Z.st = !Z.st; Z.op = ''; render(main); };
    $$('[data-op]', main).forEach(b => (b.onclick = () => { Z.op = Z.op === b.dataset.op ? '' : b.dataset.op; render(main); }));
    if ($('[data-clr]', main)) $('[data-clr]', main).onclick = () => { Z.fk = Z.fc = Z.fs = ''; Z.st = false; render(main); };
    $$('[data-pk]', main).forEach(b => (b.onclick = () => { Z.fk = Z.fk === b.dataset.pk ? '' : b.dataset.pk; render(main); }));
    $$('[data-pi]', main).forEach(tr => (tr.onclick = () => detail(shown[+tr.dataset.pi])));
    const go = () => render(main), L = lastYm(), btns = [];
    if (D.canEdit && !(A.S.me && A.S.me.ro)) btns.push({ label: '자료 올리기', click: upload });
    if (D.canRep && Z.mode !== '일간') btns.push({ label: '분석 리포트', click: () => report().catch(e => A.toast(e.message, true)) });
    btns.push({ label: '엑셀', click: () => excel(rows).catch(e => A.toast(e.message, true)) });
    const bar = window.CZFilterV4.mount($('.pgb', main), {
      id: 'acc', modes: ['일간', '월간', '연간', '전체'], mode: Z.mode, label: Z.mode === '일간' ? dayLab(Z.day) : Z.mode === '기간 지정' && Z.range ? Z.range.from + ' ~ ' + Z.range.to : Z.mode === '전체' ? '전체 기간' : Z.mode === '연간' ? Z.year + '년' : Z.ym, groups: [],
      todayLabel: Z.mode === '일간' ? '오늘' : '이번 달', onToday: () => { if (Z.mode === '일간') { Z.day = today(); return go(); } Z.ym = ymOf(today()); Z.year = Z.ym.slice(0, 4); Z.mode = '월간'; Z.range = null; go(); },
      range: { type: 'month', from: Z.range?.from || Z.year + '-01', to: Z.range?.to || L, note: '귀속월 기준 여러 달의 선출고를 함께 조회합니다. 연도 경계도 지원합니다.' },
      onStep: s => {
        if (Z.mode === '전체') return;
        if (Z.mode === '일간') return step(s);
        if (Z.mode === '연간') { const y = +Z.year + s; if (y < 2025 || y > +L.slice(0, 4)) return A.toast('조회 가능한 연도 범위를 벗어났습니다', true); Z.year = String(y); Z.ym = Z.year + '-01'; return go(); }
        if (Z.mode === '기간 지정' && Z.range) { const a = shift(Z.range.from, s), b = shift(Z.range.to, s); if (b > L) return A.toast('미래 월은 조회할 수 없습니다', true); Z.range = { from: a, to: b }; Z.year = b.slice(0, 4); return go(); }
        const y = shift(Z.ym, s); if (y > L) return A.toast('미래 월은 조회할 수 없습니다', true); Z.ym = y; Z.year = y.slice(0, 4); go();
      },
      onMode: m => { const was = Z.mode; if (m === was) return; Z.wasDay = false; Z.mode = m; Z.range = null; if (was === '일간') { Z.ym = ymOf(Z.day); Z.year = Z.ym.slice(0, 4); } if (m === '일간') { if (was === '월간' && Z.data && Z.data.items.length) Z.day = Z.data.items.map(r => r.d).sort().pop(); else Z.day = Z.data && Z.data.last || today(); return go(); } if (m === '월간' && (Z.ym || '').slice(0, 4) !== Z.year) Z.ym = ymOf(today()); go(); },
      onRange: (from, to) => { if (to > L) to = L; if (from > to) from = to; Z.mode = '기간 지정'; Z.range = { from, to }; Z.year = to.slice(0, 4); go(); },
      noSearch: !!document.querySelector('.czn'), onSearch: () => run(), onReset: () => { Z.mode = '일간'; Z.day = D.last || today(); Z.range = null; Z.ym = ymOf(today()); Z.year = Z.ym.slice(0, 4); Z.fk = Z.fc = Z.fs = ''; Z.st = false; Z.q = ''; go(); },
      actions: btns, onError: e => A.toast(e.message, true),
      extra: `<div class="acc-top-search" role="search" aria-label="선출고 검색"><label for="acc-quick-q">선출고 검색</label><input id="acc-quick-q" type="search" placeholder="주문번호 · AS번호 · 부품" value="${esc(Z.q)}" autocomplete="off"><button type="button" id="acc-quick-submit">검색</button><button type="button" id="acc-quick-clear">지우기</button><span class="acc-quick-status" role="status">조회 ${rows.length}건 / 전체 ${all0.length}건</span></div>`
    });
    $$('[data-czf-action]', main).forEach(b => { if (b.textContent.trim() === '분석 리포트') b.classList.add('prbtn'); });
    // 조회 줄 · 구분/증상 메뉴 · 종류별 건수를 한 상자로 모음
    const box = $('.pcfs', main), mid = document.createElement('div'), ex = $('.czf-extra', bar); mid.className = 'pmid';
    ex.before(mid); mid.append($('.pbar', box), ex); bar.append($('.acs', main)); box.remove(); bar.classList.add('prebar');
    const qi = $('#acc-quick-q', bar), run = () => { Z.q = qi.value; if (Z.mode === '일간' && Z.q.trim()) { Z.mode = '전체'; Z.wasDay = true; A.toast('전체 기간에서 찾습니다'); } else if (!Z.q.trim() && Z.wasDay && Z.mode === '전체') { Z.mode = '일간'; Z.wasDay = false; } go(); };
    $('#acc-quick-submit', bar).onclick = run; qi.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); run(); } };
    $('#acc-quick-clear', bar).onclick = () => { Z.q = ''; if (Z.wasDay && Z.mode === '전체') Z.mode = '일간'; Z.wasDay = false; render(main).then(() => $('#acc-quick-q', main)?.focus()); };
    const ds = $('.czf-date', bar);
    if (Z.mode === '일간' && ds) {   // 날짜를 누르면 달력
      const i = document.createElement('input'); i.type = 'date'; i.value = Z.day; i.max = today(); i.min = '2025-01-01'; i.setAttribute('aria-label', '날짜 고르기'); ds.classList.add('prday'); ds.title = '누르면 날짜를 고릅니다'; ds.append(i);
      i.onclick = () => { try { i.showPicker(); } catch (e) { } }; i.onchange = () => { if (i.value && i.value <= today()) { Z.day = i.value; go(); } };
    }
  }
  // 하루씩 넘기기 : 선출고가 없는 날(일요일 · 휴일)은 건너뜀 · 달이 바뀌면 옆 달을 받아서 이어감
  async function step(s) {
    const last = Z.data.last || today(), first = Z.data.first || last, from = Z.day, T = today();
    for (let k = 0; k < 14; k++) {
      const L = [...new Set((Z.data.items || []).map(r => r.d))].sort(), n = s < 0 ? L.filter(d => d < Z.day).pop() : L.find(d => d > Z.day);
      if (n) { Z.day = n; return render(Z.main); }
      const [a, b] = curRange(), x = s < 0 ? addDay(a, -1) : addDay(b, 1);
      if (s < 0 ? x < first : x > last || b > last) break;
      Z.day = x; if (!(await load())) return;
      if (Z.data.items.some(r => r.d === x)) return render(Z.main);
    }
    if (s > 0 && from < T) { Z.day = T; return render(Z.main); }
    Z.day = from; await load(); A.toast(s < 0 ? '이전 선출고 자료가 없습니다' : '오늘이 마지막입니다', true);
  }

  // 부품 칸 : "이름 x2 / 이름" → 한 줄씩 (수량 따로)
  const lines = s => String(s || '').split(' / ').filter(Boolean).map(x => { const m = x.match(/^(.*) x(\d+)$/); return m ? [m[1], +m[2]] : [x, 1]; });
  function detail(r) {
    const tr = (r.spec || []).flatMap(([k, v]) => lines(v).map(([nm, c], i) => `<tr><td>${i ? '' : esc(k)}</td><td>${esc(nm)}</td><td>${c}</td></tr>`)).join('');
    A.modal(`<div class="ph2"><h3>${esc(prod(r)) || '선출고 사양'}</h3><button type="button" class="sm" data-x>닫기</button></div>
      <div class="ps">${esc([md(r.d), r.tag || r.kind, '주문번호 ' + r.ord, r.qty + '대'].join(' · '))}</div>
      <div class="pas">${pill(r.cls)} <b class="t">${symOf(r) ? esc(symOf(r)) : `<span class="muted">${symNone(r)}</span>`}</b>${r.rsn && r.rsn !== symOf(r) ? `<p><span>선출고 사유</span>${esc(r.rsn)}</p>` : ''}${r.chk ? `<p><span>확인 결과</span>${esc(r.chk)}</p>` : ''}${r.as ? `<p><span>AS번호</span>${esc(r.as)}${r.ad ? ' · ' + md(r.ad) + ' 접수' : ''}${r.org ? ' · 원주문 ' + esc(r.org) : ''}</p>` : ''}${r.so || r.sn ? `<p><span>안정화</span>${r.so ? `<b class="stx">처음 주문 ${md(r.so)} 안정화 후 출고</b>` : '처음 주문 기록 없음'}${r.sn ? ' · 선출고 PC ' + md(r.sn) + ' 안정화' : ' · 선출고 PC 기록 없음'}</p>` : ''}</div>
      ${tr ? `<table><tbody>${tr}</tbody></table>` : '<div class="muted" style="padding:24px;text-align:center">사양을 아직 못 읽은 주문입니다</div>'}
      ${r.chg ? `<div class="ch"><b>변경으로 빠진 부품</b> · ${lines(r.chg).map(([a, c]) => esc(a) + (c > 1 ? ' x' + c : '')).join(' / ')}</div>` : ''}`, (bg, close) => { $('[data-x]', bg).onclick = close; }, 'prem');
  }

  // ───────── v37.28 : 분석 리포트 (관리자 · 매니저) — 숫자는 화면에서 자동 계산 · 결론과 의견은 귀속월마다 서버에 저장된 글
  const SY = [   // 증상 묶음 : 위에서부터 먼저 맞는 것 하나
    ['기타', /쿨러\s*(lcd|led)/i],
    ['저장장치 인식', /(ssd|저장장치|하드|스토리지)[^/]{0,12}(인식|불량)|디스크 검사/i],
    ['화면 안 나옴', /화면\s*(출력)?\s*불/],
    ['파손 · 밀림 · 휨', /파손|밀림|밀려|휨|휘어|찌그러|이격|유격|틀어|탈락|헐렁|헛돌|주저|손상 및 결로|미체결|선정리/],
    ['블루스크린 · 오류', /블루\s*스크린|blue|whea|커널\s*파워|에러\s*메|memtest|bad system|메모리\s*불량으로/i],
    ['재부팅 · 꺼짐', /재부팅|꺼짐|꺼지|꺼집|꺼진|커짐|강제\s*종료|다운|종료되|팅기|팅겨|팅김/],
    ['화면 안 나옴', /화면\s*(이|은)?\s*(안|이 안|나감|나가|꺼|검|까)|출력\s*(불|안)|신호\s*없음|노\s*시그널|블랙\s*(스크린|아웃)|화면이 나오지|화면도 출력|모니터 하단|노이즈|깜빡|화면깨짐|화면 끊김|파란색으로만/i],
    ['부팅 · 전원 안 됨', /부팅|전원|포스팅|포스트|작동\s*불량|안\s*켜|디버그|비프음|스파크/],
    ['그래픽카드 이상', /그래픽\s*카드?\s*(인식|불량|관련 오류|드라이버)|외장그래픽카드|gpu\s*충돌|듀얼모니터/i],
    ['소음', /굉음|고주파|시끄/],
    ['포트 · 인터넷', /인터넷|usb[^/]*끊|마우스 키보드[^/]*끊/i],
    ['멈춤 · 버벅임', /멈춤|멈추|멈춰|프리징|버벅|먹통|프레임|느림|느리|성능|끊김|끊겨|x4 유지/],
    ['소음', /소음|고주파|소리|떨림|굉음/],
    ['포트 · 인터넷', /인터넷|랜 |랜드|usb 포트|전면 usb|오디오/i],
    ['윈도우 설치 · 진입', /윈도우|윈11|os |운영체제|드라이버|doem|앱실행|복구솔루션/i],
    ['포트 · 인터넷', /usb|포트|hdmi|마우스|키보드|안테나|블루투스/i]
  ];
  const symCat = r => {
    const t = r.sym || r.rsn || '';
    if (/^오배송|^조립불량/.test(r.cls) || /오조립|다르게 (장착|조립)/.test(t)) return '오조립 · 오배송';
    if (/^택배|외부파손|내부파손/.test(r.cls) && !/블루|부팅|화면/.test(t)) return '파손 · 밀림 · 휨';
    const m = SY.find(x => x[1].test(t)); return m ? m[0] : symOf(r) ? '기타' : '증상 미기재';
  };
  // 같은 제품인데 색 · 포장 · 유통사만 다른 것은 하나로 셈
  const DIST = /\s*(대원씨티에스|제이씨현|피씨디렉트|인텍앤컴퍼니|코잇|파인인포|서린|에즈윈|디앤디컴|데이븐|아이보라|이엠텍)(?=\s|$)/g;
  const pnorm = (k, n) => {
    let s = n.replace(/▶.*?◀|★.*?★/g, ' ').replace(/[▶☆].*$/, ' ').replace(k === '메인보드' ? /\((AMD|인텔)[^)]*\)/g : /\([^)]*\)/g, ' ')
      .replace(/\[(정품[^\]]*|벌크[^\]]*|쿨러 ?(포함|미포함)[^\]]*|멀티팩|PC|블랙|화이트|실버|그레이|병행|새상품[^\]]*|CPU쿨러[^\]]*|(미들|미니|빅)타워)\]/g, ' ').replace(DIST, ' ')
      .replace(/\s(멀티팩|벌크|쿨러포함|쿨러미포함|정품벌크|정품박스|방열판|히트싱크|PC|블랙|화이트|230V EU|AMD|M\.2 NVMe 2280|80PLUS|ATX ?3\.1|강화유리)(?=\s|$)/g, ' ');
    if (k === '메모리') s = s.replace(/\[\d+GB ?\]/g, ' ');
    return s.replace(/\[([^\]]+)\]\s*(에센코어|삼성|팀그룹|지스킬|인텔|쿨러마스터|SK hynix)(?=\s)/i, '[$1]').replace(/\s+/g, ' ').trim();
  };
  const RK = ['메인보드', '메모리', '그래픽카드', 'CPU', '저장장치', 'CPU쿨러', '케이스', '파워'], RC = [['메인보드', '메모리'], ['메인보드', '그래픽카드'], ['메인보드', 'CPU'], ['그래픽카드', '파워']];
  const mdl = r => { const m = prod(r).match(/(조립PC[_ ]?\w+|아이웍스 ?[\w-]+)\s*(\([^)]*\))?/); return r.model && m ? m[1] + (m[2] ? ' ' + m[2] : '') : ''; };
  function repCalc(L) {
    const X = L.map(r => { const p = {}; RK.forEach(k => { p[k] = [...new Set(lines(part(r, k)).map(x => pnorm(k, x[0])).filter(Boolean))]; }); return { r, c: symCat(r), p, m: mdl(r) }; });
    const rank = f => { const o = new Map(); X.forEach(x => f(x).forEach(k => o.has(k) ? o.get(k).push(x) : o.set(k, [x]))); return [...o].map(([k, l]) => ({ k, l })).sort((a, b) => b.l.length - a.l.length || (a.k < b.k ? -1 : 1)); };
    const sy = rank(x => [x.c]), base = {}; sy.forEach(s => (base[s.k] = s.l.length / X.length));
    // 몰림 : 5건 이상 나온 제품에서 한 증상이 4건 이상 · 비율이 전체의 2배 이상 · 우연히 그럴 확률 1% 미만
    const luck = (m, k, q) => { let t = Math.pow(1 - q, m), a = 0; for (let i = 0; i <= m; i++) { if (i >= k) a += t; t *= (m - i) / (i + 1) * q / (1 - q); } return a; };
    const top = g => { const o = {}; g.l.forEach(x => (o[x.c] = (o[x.c] || 0) + 1)); const e = Object.entries(o).filter(x => !/^(기타|증상 미기재)$/.test(x[0])).map(([k, n]) => ({ k, n, w: g.l.length >= 5 && n >= 4 && n / g.l.length >= 2 * base[k] && luck(g.l.length, n, base[k]) < 0.01 })).sort((a, b) => b.w - a.w || b.n - a.n); return e[0] || null; };
    const seen = new Set(), ords = new Set(L.map(r => r.ord)), again = X.slice().sort((a, b) => a.r.d < b.r.d ? -1 : a.r.d > b.r.d ? 1 : a.r.ord < b.r.ord ? -1 : 1).filter(({ r }) => { if (!r.org) return false; const y = seen.has(r.org) || ords.has(r.org); seen.add(r.org); return y; });
    return { X, rank, sy, top, again, cls: rank(x => [cgOf(x.r)]) };
  }
  async function report() {
    const L = (Z.data.items || []).slice(), t = title(), one = Z.mode === '월간', [f, e] = curRange(), end = e > today() ? today() : e, ym = Z.ym;
    let N = null, err = ''; if (one) try { N = (await A.api('pre', { op: 'rep', ym })).note; } catch (x) { err = x.message; }
    const C = repCalc(L), SB = C.X.filter(x => x.r.so), n = L.length, V = { t: '완제품' }, pc = x => Math.round(x / n * 1000) / 10;
    const TAB = [['완제품', x => x.m ? [x.m] : []], ...RK.map(k => [k, x => x.p[k]]), ...RC.map(([a, b]) => [a.replace('메인보드', '보드').replace('그래픽카드', '그래픽') + ' + ' + b.replace('그래픽카드', '그래픽'), x => x.p[a].flatMap(i => x.p[b].map(j => i + '\n' + j))])];
    const num = v => esc(v).replace(/(\d+건(?:\(\d+%\))?)/g, '<b>$1</b>');   // 건수는 굵게
    const LC = { r: 'r', w: 'w', b: 'b' };
    A.modal('<div class="rb"></div>', (bg, close) => {
      const B = $('.rb', bg), M = $('.modal', bg);
      const top = () => { M.scrollTop = 0; };
      const list = (nm, l) => {
        const keep = M.scrollTop, R = l.map(x => x.r).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
        B.innerHTML = `<div class="ph2"><button type="button" class="sm" data-b>← 리포트</button><h3>${esc(nm)} <span class="rn">${R.length}<small>건</small></span></h3><button type="button" class="sm" data-x>닫기</button></div>
          <div class="bx"><table class="rl"><colgroup><col style="width:64px"><col style="width:150px"><col style="width:210px"><col></colgroup><thead><tr><th>날짜</th><th>주문번호</th><th>제품</th><th>증상</th></tr></thead><tbody>${R.map((r, i) => `<tr data-i="${i}"><td>${md(r.d)}</td><td><b>${esc(r.ord)}</b>${stx(r)}</td><td class="l" title="${esc(prod(r))}">${esc(mdl(r) || prod(r))}</td><td class="l" title="${esc(symOf(r))}">${symOf(r) ? esc(symOf(r)) : `<span class="muted">${symNone(r)}</span>`}</td></tr>`).join('')}</tbody></table></div>`;
        top(); $('[data-x]', B).onclick = close; $('[data-b]', B).onclick = () => { main(); M.scrollTop = keep; };
        $$('[data-i]', B).forEach(x => (x.onclick = () => detail(R[+x.dataset.i])));
      };
      const main = () => {
        const G = C.rank(TAB.find(x => x[0] === V.t)[1]).slice(0, 8), S = C.sy, D = N && Array.isArray(N.items) ? N.items : [];
        B.innerHTML = `<div class="ph2"><h3>${esc(t)} 선출고 분석 리포트 <span class="ps">${md(f)} ~ ${md(end)}</span></h3><button type="button" class="sm" data-x>닫기</button></div>
          ${!n ? '<div class="muted" style="padding:40px;text-align:center">선출고 자료가 아직 없습니다</div>' : `
          ${one ? `<div class="rc ${N ? (N.ok ? 'g' : 'w') : ''}">${N ? esc(N.line) : err ? esc(err) : '결론 작성 전 · 귀속월이 끝난 다음 날 작성합니다 (아래 숫자는 지금까지의 자동 집계)'}</div>` : ''}
          <div class="bx"><div class="rs"><div class="t"><span>전체</span><b>${n}<small>건</small></b></div>${KINDS.map(k => { const c = L.filter(r => r.kind === k).length; return `<div class="kc" style="--kc:${KC[k]}"><span class="pk"><i style="background:${KC[k]}"></i>${k}</span><b>${c}<small>건</small></b><em>${pc(c)}%</em></div>`; }).join('')}<button type="button" data-sb ${SB.length ? '' : 'disabled'} title="처음 주문에 안정화 작업을 하고 나갔는데 불량이 난 선출고"><span>안정화 후 불량</span><b>${SB.length}<small>건</small></b><em>${pc(SB.length)}%</em></button><button type="button" data-ag ${C.again.length ? '' : 'disabled'} title="같은 원주문에서 선출고가 두 번 이상 나간 주문"><span>두 번 이상 선출고</span><b>${C.again.length}<small>건</small></b><em>${pc(C.again.length)}%</em></button></div>
          <div class="rk">${C.cls.map((c, i) => `<button type="button" data-c="${i}" class="pcl ${CGC[CG.indexOf(cgOf(c.l[0].r))]}">${esc(c.k)} <b>${c.l.length}</b> <em>${pc(c.l.length)}%</em></button>`).join('')}</div></div>
          <div class="rg"><div class="bx"><h4>많이 나온 증상</h4><table><colgroup><col style="width:40px"><col><col style="width:54px"><col style="width:54px"><col style="width:62px"></colgroup><thead><tr><th>순위</th><th>증상</th><th>건수</th><th>비율</th><th>안정화 후</th></tr></thead><tbody>${S.map((s, i) => `<tr data-s="${i}"><td><span class="${i < 3 ? 'tp' : ''}">${i + 1}</span></td><td class="sx ${SYC[s.k] || ''}">${esc(s.k)}</td><td><b>${s.l.length}</b><small>건</small></td><td class="p">${pc(s.l.length)}%</td><td class="sbn">${(k => k ? `<b>${k}</b><small>건</small>` : '-')(s.l.filter(x => x.r.so).length)}</td></tr>`).join('')}</tbody></table></div>
          <div class="bx"><h4>자주 나온 제품</h4><div class="rt">${TAB.map(([k]) => `<button type="button" data-t="${esc(k)}" class="${k === V.t ? 'on' : ''}">${esc(k)}</button>`).join('')}</div>
            <table><colgroup><col style="width:44px"><col><col style="width:62px"><col style="width:170px"></colgroup><thead><tr><th>순위</th><th>제품</th><th>건수</th><th>가장 많은 증상</th></tr></thead><tbody>${G.map((g, i) => { const p = C.top(g); return `<tr data-g="${i}"><td><span class="${i < 3 ? 'tp' : ''}">${i + 1}</span></td><td class="l" title="${esc(g.k)}">${g.k.split('\n').map(x => `<div>${esc(x)}</div>`).join('')}</td><td><b>${g.l.length}</b><small>건</small></td><td>${p ? `<span class="${p.w ? 'pcl hot ' : 'sx '}${SYC[p.k] || ''}">${esc(p.k)} ${p.n}</span>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="4" class="muted" style="padding:20px">해당 자료가 없습니다</td></tr>'}</tbody></table>
            <div class="rh"><span class="pcl hot r">테두리 표시</span> 한 증상이 유난히 몰린 제품 · 많이 조립한 제품은 건수도 많습니다</div></div></div>
          ${one ? `<div class="bx"><h4>분석 의견</h4>${D.length ? D.map((d, i) => { const K = (d.links || []).filter(x => /^https:\/\//.test(x[1])); return `<div class="ro ${LC[d.lv] || 'b'}"><div class="h"><span class="pcl ${LC[d.lv] || ''}">분석 ${i + 1}</span><b>${esc(d.t)}</b>${(d.ords || []).length ? `<button type="button" class="sm" data-o="${i}">주문 ${d.ords.length}건</button>` : ''}</div><dl><dt>내용</dt><dd>${num(d.txt)}</dd>${d.why ? `<dt>근거</dt><dd>${num(d.why)}</dd>` : ''}${d.todo ? `<dt class="do">확인할 것</dt><dd class="do">${esc(d.todo)}</dd>` : ''}${K.length ? `<dt>자료</dt><dd>${K.map(x => `<a href="${esc(x[1])}" target="_blank" rel="noopener noreferrer">${esc(x[0])}</a>`).join('')}</dd>` : ''}</dl></div>`; }).join('') : `<div class="rn0 muted">${N ? '특별한 의견이 없습니다' : '작성 전'}</div>`}</div>` : ''}`}`;
        $('[data-x]', B).onclick = close; if (!n) return;
        const on = (q, fn) => $$(q, B).forEach(b => (b.onclick = () => fn(b)));
        on('[data-s]', b => list(S[+b.dataset.s].k, S[+b.dataset.s].l)); on('[data-g]', b => list(G[+b.dataset.g].k.replace('\n', ' + '), G[+b.dataset.g].l)); on('[data-c]', b => list(C.cls[+b.dataset.c].k, C.cls[+b.dataset.c].l));
        on('[data-sb]', () => list('안정화 후 불량', SB)); on('[data-ag]', () => list('두 번 이상 선출고', C.again)); on('[data-o]', b => { const d = D[+b.dataset.o], s = new Set(d.ords.map(String)); list(d.t, C.X.filter(x => s.has(x.r.ord))); });
        on('[data-t]', b => { const y = M.scrollTop; V.t = b.dataset.t; main(); M.scrollTop = y; });
      };
      main();
    }, 'prem prep');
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
        Z.ym = ymOf(ds[ds.length - 1]); Z.year = Z.ym.slice(0, 4); Z.mode = '월간'; Z.range = null; Z.fk = Z.fc = Z.fs = ''; Z.st = false; Z.q = ''; if (A.S.view === 'accpre') await render(Z.main, { force: true });
      } catch (e) { A.toast(e.message, true); }
    };
    f.click();
  }
  async function excel(rows) {
    if (!rows.length) throw new Error('내려받을 선출고가 없습니다');
    A.toast('엑셀 만드는 중…');
    const EJ = await A.loadLib('ExcelJS', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'), wb = new EJ.Workbook(), ws = wb.addWorksheet('선출고', { views: [{ state: 'frozen', ySplit: 1 }] });
    const H = ['날짜', '종류', '주문번호', '대수', '모델', ...PART, '변경으로 빠진 부품', 'AS번호', '구분', '증상', '선출고 사유', '확인 결과', '원주문번호', '처음 주문 안정화', '선출고 PC 안정화'];
    ws.addRow(H); rows.forEach(r => ws.addRow([r.d, r.kind, r.ord, r.qty, r.model, ...PART.map(k => part(r, k)), r.chg, r.as, r.cls, r.sym, r.rsn, r.chk, r.org, r.so || '', r.sn || '']));
    ws.columns.forEach((c, i) => { c.width = i < 4 ? 12 : 30; c.alignment = { horizontal: i < 4 ? 'center' : 'left', vertical: 'middle' }; });
    ws.getRow(1).font = { bold: true }; ws.getRow(1).alignment = { horizontal: 'center' }; ws.getRow(1).eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF3F9' } }; });
    ws.autoFilter = { from: 'A1', to: { row: 1, column: H.length } };
    A.saveBlob(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), title() + ' 선출고.xlsx');
  }
  let chg; const changed = () => { Z.at = 0; clearTimeout(chg); chg = setTimeout(() => { if (A.S.view === 'accpre' && Z.main && !document.querySelector('.modal-bg') && document.activeElement?.id !== 'acc-quick-q') render(Z.main, { force: true }); }, 800); };
  window.PRESHIP = { init: a => { A = a; }, render, changed, reset: () => { const s = Z.seq + 1; Z = Z0(); Z.seq = s; }, _t: { toRows, prod, repCalc, symCat, pnorm } };
})();
