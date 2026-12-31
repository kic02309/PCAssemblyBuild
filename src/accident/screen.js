/* ============================================================
 * 사고 (v28.42)
 *  - 관리자 · 사고 담당 : 한 건씩 등록 · 고치기 · 지우기 (제품 목록 붙여넣기 · 캡처 증빙 · 글자 읽기)
 *  - 매니저 : 담당 그룹 사고 보기 / 사원 : 내 사고 보기
 *  - 기존 양식 엑셀 · 분석용 엑셀 (Claude에 올려 분석)
 *  한 달은 엑셀(데이터 마감 [데이터]) 또는 웹 중 하나만 — 서버가 막음
 * ============================================================ */
(function () {
  'use strict';
  let A = null;
  const Z = { year: null, ym: null, mode: '월간', range: null, detail: false, data: null, q: '', nameQ: '', fk: '', fg: '', at: 0 };
  const KINDS = ['오조립', '파손', '오발송', '미발송', '품질지적', '지시불이행'];
  const KC = { 오조립: '#c83229', 파손: '#6b7280', 오발송: '#b0801f', 미발송: '#3f5a92', 품질지적: '#7d5cc7', 지시불이행: '#334155' };   // v34.80 : 그룹 색과 안 겹치게
  // 표시만 정리: 저장된 원문과 내보내기 자료는 보존
  function accProductName(value) {
    let name = String(value || '').replace(/^(?:(?:본|[gGvV])(?=\s|\[)|[ⓖⒼⓥⓋ])\s*/u, '').trim();
    const notice = /병행\s*수입\s*제품(?:은|의|\s)|(?:국내\s*)?정식\s*서비스\s*센터에서|[※＊*]\s*(?:비닐|사용|반품|교환)|[▶◀]\s*(?:\d[\d,]*\s*원\s*쿠폰|수정하기)|(?:A\s*\/\s*S|AS)\s*(?:기간|정책|안내|불가)|반품\s*(?:안내|불가|규정)|교환\s*(?:안내|불가|규정)/i;
    const at = name.search(notice);
    if (at >= 0) name = name.slice(0, at);
    return name.replace(/[\s·|,;:＊*※▶◀]+$/g, '').trim() || '제품명 없음';
  }
  function accProductType(value) {
    const name = accProductName(value);
    if (/코어\s*i[3579]|라이젠|\b(?:CPU|CORE\s*(?:ULTRA|I[3579])|XEON|RYZEN)\b/i.test(name)) return 'CPU';
    if (/메인보드|[MB]-?ATX|(?:PRO\s*)?[ABHZX]\d{3}[A-Z0-9-]*.*(?:DDR|D[345]|보드)/i.test(name)) return '메인보드';
    if (/SSD|NVMe|Optimus\s*5100/i.test(name)) return 'SSD';
    if (/메모리|\bDDR[345]\b/i.test(name)) return '메모리';
    if (/지포스|라데온|\b(?:RTX|GTX|RADEON)\s*\d|그래픽카드/i.test(name)) return '그래픽카드';
    if (/파워|80\s*PLUS|POWER\s*SUPPLY/i.test(name)) return '파워';
    if (/케이스|미들타워|빅타워|미니타워/i.test(name)) return '케이스';
    if (/쿨러|수냉|공랭/i.test(name)) return '쿨러';
    if (/\bHDD\b|하드디스크/i.test(name)) return 'HDD';
    if (/조립비/.test(name)) return '조립비';
    return '제품';
  }
  function accProductSummary(prods) {
    if (!prods || !prods.length) return '-';
    if (prods.length === 1) return accProductName(prods[0].name || prods[0].code);
    return accProductType(prods[0].name) + ' 외 ' + (prods.length - 1) + '종';
  }
  const MAXIMG = 3;
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const ymLab = ym => ym ? ym.slice(0, 4) + '년 ' + (+ym.slice(5, 7)) + '월' : '';
  const md = d => d ? (+d.slice(5, 7)) + '/' + (+d.slice(8, 10)) : '';
  const kTag = k => `<span class="acck soft" style="--k:${KC[k] || '#64748b'}">${esc(k)}</span>`;
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

  function init(app) { A = app; }
  const scope = () => (Z.data && Z.data.scope) || (A.S.me && A.S.me.acc && A.S.me.acc.scope) || 'self';
  const canEdit = () => !!(Z.data ? Z.data.canEdit : A.S.me && A.S.me.acc && A.S.me.acc.edit);

  // 귀속월 : 기간(시작 ~ 끝)에 들어가는 달 → 없으면 달력 달
  const ymOf = d => { const P = (Z.data && Z.data.periods) || ((A && A.S.periods) || []).map(p => [p.ym, p.start, p.end || '9999-12-31']); const p = P.find(x => x[1] && d >= x[1] && d <= x[2]); return p ? p[0] : d.slice(0, 7); };
  // v36.49 : 지금 귀속월 — 12월을 마감하면 12월 24일부터 다음 해 1월. 연도 · 월 이동 한도는 달력 달과 귀속월 중 늦은 쪽
  const lastYmOf = d => { const c = ymOf(d), t = d.slice(0, 7); return c > t ? c : t; };
  const monthInfo = ym => ((Z.data && Z.data.months) || []).find(x => x.ym === ym) || null;

  async function load(force) {
    const y = Z.year, todayYm = lastYmOf(A.S.today || new Date().toISOString().slice(0, 10));
    const from = Z.mode === '기간 지정' && Z.range ? Z.range.from : Z.mode === '전체' ? '2025-01' : y + '-01';
    const to = Z.mode === '기간 지정' && Z.range ? Z.range.to : Z.mode === '전체' ? todayYm : y + '-12';
    const key = from + '|' + to;
    if (!force && Z.data && Z.data._key === key && Date.now() - Z.at < 15000) return;
    const tk = A.S.token, seq = Z.seq = (Z.seq || 0) + 1;
    const r = await A.api('accList', { from, to });
    if (tk !== A.S.token || seq !== Z.seq) throw new Error('조회 조건이 바뀌었습니다');
    r._y = y; r._key = key; Z.data = r; Z.at = Date.now();
  }
  // 엑셀로 올린 사고(사람별 내역) + 웹 등록 → 한 줄 한 사고
  function rowsOf(D) {
    const out = (D.items || []).map(x => Object.assign({ src: 'web', det: 1 }, x));
    (D.xl || []).forEach(([ym, name, grp, row]) => {
      const det = Array.isArray(row && row.내역) ? row.내역 : [], used = {};
      det.forEach(x => { const k = KINDS.includes(x[2]) ? x[2] : null; if (!k) return; used[k] = (used[k] || 0) + 1;
        out.push({ src: 'xl', det: 1, ym, name, grp, kind: k, d: x[0] || '', ord: x[1] || '', txt: x[3] || '', act: x[4] || '', actD: x[5] || '', prods: [], nimg: 0 }); });
      KINDS.forEach(k => { for (let i = 0; i < Math.max(0, (+(row || {})[k] || 0) - (used[k] || 0)); i++) out.push({ src: 'xl', det: 0, ym, name, grp, kind: k, d: '', ord: '', txt: '', act: '', actD: '', prods: [], nimg: 0 }); });
    });
    return out.sort((a, b) => b.ym.localeCompare(a.ym) || ((b.src === 'web') - (a.src === 'web')) || (b.id || 0) - (a.id || 0) || (b.d || '').localeCompare(a.d || ''));   // v35.71 : 귀속월 → 웹 등록 최신순(등록 번호) · 엑셀 자료는 그 아래 출고일순
  }

  // ------------------------------------------------ 화면
  async function render(main, opt) {
    Z.main = main;
    const today = A.S.today || new Date().toISOString().slice(0, 10);
    if (!Z.year) Z.year = ymOf(today).slice(0, 4);
    const head = () => A.pageHead(scope() === 'self' ? '내 사고' : '사고 현황', `<span class="muted" style="font-size:13px">${scope() === 'self' ? '나에게 등록된 사고 내역 · 궁금한 점은 담당 매니저에게' : scope() === 'mg' ? '담당 그룹 (' + esc((A.S.me.mg || []).join(', ')) + ') 사고' : '전체 그룹 사고'}${canEdit() ? ' · 등록 · 고치기 가능' : ''}</span>`);
    if (!Z.data || !Z.data._key) main.innerHTML = head() + '<div class="pgb"><div class="card muted" style="padding:30px">불러오는 중…</div></div>';
    try { await load(opt && opt.force); } catch (e) { main.innerHTML = head() + `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
    if (A.S.view !== 'acc') return;
    const D = Z.data;
    if (Z.ym === null) { const cur = ymOf(today); Z.ym = cur.slice(0, 4) === Z.year ? cur : ''; if (scope() === 'self') { Z.ym = ''; Z.mode = '연간'; } }
    // v30.79 : 사고 그룹 = 현재 조직도 명단 기준 (명단에 없으면 등록 당시 그룹)
    const STF = new Map((D.staff || []).map(x => [String(x.name || '').replace(/\s/g, ''), x.grp])), GN = {};
    (D.staff || []).forEach(x => { if (x.grp) GN[x.grp] = (GN[x.grp] || 0) + 1; });
    const all = rowsOf(D).map(r => { const g = STF.get(String(r.name || '').replace(/\s/g, '')); return g && g !== r.grp ? Object.assign({}, r, { grp0: r.grp, grp: g }) : r; }), sel = all.filter(r => Z.mode === '기간 지정' && Z.range ? r.ym >= Z.range.from && r.ym <= Z.range.to : Z.mode === '월간' && Z.ym ? r.ym === Z.ym : true), q = Z.q.trim().toLowerCase(), nameQ = Z.nameQ.trim().toLowerCase();
    const summary = sel.filter(r => !Z.fg || Z.fg.split(',').includes(r.grp));
    const rows = summary.filter(r => (!Z.fk || r.kind === Z.fk) && (!nameQ || [r.name, r.ord].some(v => String(v || '').toLowerCase().includes(nameQ))) && (!q || [r.name, r.ord, r.txt, r.act, ...(r.prods || []).flatMap(p => [p.code, p.name])].some(v => String(v || '').toLowerCase().includes(q))));
    const yms = Array.from({ length: 12 }, (_, i) => Z.year + '-' + String(i + 1).padStart(2, '0'));
    const cnt = ym => all.filter(r => r.ym === ym).length;
    const groups = Array.from(new Set(sel.map(r => r.grp).filter(Boolean))).sort((a, b) => (A.C.GROUP_LIST.indexOf(a) + 1 || 99) - (A.C.GROUP_LIST.indexOf(b) + 1 || 99));
    const mi = Z.mode === '월간' && Z.ym ? monthInfo(Z.ym) : null, self = scope() === 'self';
    const kc = {}; summary.forEach(r => (kc[r.kind] = (kc[r.kind] || 0) + 1));
    const total = summary.length, ppl = new Set(summary.map(r => r.name)).size, nWeb = summary.filter(r => r.src === 'web').length;
    const highest = Math.max(0, ...KINDS.map(k => kc[k] || 0));
    const share = new Intl.NumberFormat('ko-KR', { style: 'percent', maximumFractionDigits: 2 });
    const shown = rows.slice(0,500), colCount = self ? 5 : Z.ym ? 9 : 10;
    const previewCell = (label, content) => '<td class="acc-text">' + (content
      ? '<button type="button" class="acc-preview-cell" data-acc-preview aria-expanded="false" aria-label="' + label + ' 전체 보기">' + content + '</button>'
      : '<span class="acc-preview-cell muted">—</span>') + '</td>';
    // 2025년부터 현재 연도까지 누락 없이 표시. 과거에 선택한 연도도 유지.
    const currentYear = +lastYmOf(today).slice(0, 4), selectedYear = +Z.year;
    const firstYear = Math.min(2025, currentYear, selectedYear), lastYear = Math.max(currentYear, selectedYear);
    const years = Array.from({length: lastYear - firstYear + 1}, (_, i) => String(lastYear - i));
    let monthNote = '';
    if (Z.mode === '월간' && Z.ym && !self) {
      if (mi && mi.lock) monthNote = `<div class="accnote lock">🔒 ${ymLab(Z.ym)} 월말데이터가 잠겨 있어 사고를 등록 · 고칠 수 없습니다</div>`;
      else if (Z.ym < (D.webFrom || '') && !(mi && mi.src === 'web')) monthNote = `<div class="accnote xl">📄 ${ymLab(Z.ym)}은 <b>엑셀로 관리하는 달</b>입니다 (웹 등록은 ${ymLab(D.webFrom)}부터)${canEdit() ? ' · 엑셀 업로드는 v29.72부터 막혀 있습니다' : ''}</div>`;
      else if (mi && mi.src === 'xl') monthNote = `<div class="accnote xl">📄 ${ymLab(Z.ym)}은 <b>엑셀로 올린 사고 자료</b>입니다${canEdit() ? ' · 이 달은 엑셀로 관리한 달이라 웹 등록은 안 됩니다' : ''}</div>`;
      else if (canEdit() && !self) monthNote = `<div class="accnote web">✎ ${ymLab(Z.ym)}은 웹에서 등록하는 달입니다 · 등록하면 사고 통계 · 월말데이터에 바로 반영됩니다</div>`;
    }
    main.innerHTML = head() + `<div class="pgb acc">
      <div class="card accbar">
        <div class="r"><select id="acy">${years.map(y => `<option value="${y}" ${y === Z.year ? 'selected' : ''}>${y}년</option>`).join('')}</select>
          <div class="accms"><button data-am="" class="${!Z.ym ? 'on' : ''}">전체<small>${all.length}</small></button>${yms.map(ym => { const n = cnt(ym), m = monthInfo(ym);
            return `<button data-am="${ym}" class="${Z.ym === ym ? 'on' : ''} ${n ? '' : 'z'}" title="${ymLab(ym)}${m ? (m.src === 'xl' ? ' · 엑셀' : ' · 웹') : ''}${m && m.lock ? ' · 잠김' : ''}">${+ym.slice(5)}월<small>${n || ''}</small></button>`; }).join('')}</div>
          <div class="grow"></div>
          ${canEdit() ? '<button class="primary" id="acadd">+ 사고 등록</button>' : ''}
          ${scope() === 'all' && (A.S.me.role === '관리자' || canEdit()) ? '<button id="acxl" title="사고현황 엑셀과 같은 양식 (달마다 시트)">기존 양식 엑셀</button><button id="acan" title="정리된 엑셀을 받아 Claude에 올리면 분석 보고서를 받을 수 있습니다">분석용 내보내기</button>' : ''}</div>
        <div class="r">${self ? '' : `<select id="acg"><option value="">전체 그룹</option>${groups.map(g => `<option ${g === Z.fg ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>`}
          <span class="seg sm2"><button data-ak="" class="${!Z.fk ? 'on' : ''}">전체 구분</button>${KINDS.map(k => `<button data-ak="${k}" class="${Z.fk === k ? 'on' : ''}">${k}${kc[k] ? ' ' + kc[k] : ''}</button>`).join('')}</span>
          <input id="acq" placeholder="${self ? '주문번호 · 내용' : '이름 · 주문번호 · 제품 · 내용'} 찾기" value="${esc(Z.q)}" autocomplete="off" style="width:230px"></div>
      </div>
      ${(() => {   // v34.71 : 사고 요약 = 카드 1장 (합계 · 구분 줄 · 그룹 줄 · 숫자만)
        const pct = v => (Math.round(v * 1000) / 10) + '%';
        const kRow = KINDS.map(k => { const n = kc[k] || 0;
          return `<button type="button" style="--cc:${KC[k]}" class="acs-c${!n ? ' z' : ''}${n && n === highest ? ' top' : ''}${Z.fk === k ? ' on' : ''}" data-acc-kind="${k}" title="${k} 사고만 보기 · 다시 누르면 전체"><span class="nm"><i style="background:${KC[k]}"></i>${k}</span><span class="v"><b>${n}</b><small>건</small>${n ? `<em>${pct(total ? n / total : 0)}</em>` : ''}</span></button>`; }).join('');
        let gRow = '';
        if (!self && (D.staff || []).length) {
          const GL = Array.from(new Set(Object.keys(GN).concat(sel.map(r => r.grp).filter(Boolean)))).filter(g => g !== '팀장' && (scope() !== 'mg' || (A.S.me.mg || []).includes(g))).sort((a, b) => (A.C.GROUP_LIST.indexOf(a) + 1 || 99) - (A.C.GROUP_LIST.indexOf(b) + 1 || 99)), FG = (Z.fg || '').split(',').filter(Boolean);
          const gc = {}; sel.forEach(r => { if (r.grp) gc[r.grp] = (gc[r.grp] || 0) + 1; });
          const tot = sel.length, mx = Math.max(0, ...GL.map(g => gc[g] || 0));
          gRow = `<div class="acs-r"><div class="acs-t">그룹</div><div class="acs-s">${GL.map(g => { const n = gc[g] || 0;
            return `<button type="button" style="--cc:${A.gcol ? A.gcol(g) : '#94a3b8'}" class="acs-c${!n ? ' z' : ''}${n && n === mx ? ' top' : ''}${FG.includes(g) ? ' on' : ''}" data-acc-grp="${esc(g)}" title="${esc(g)} 사고 보기 (여러 개 선택 가능)"><span class="nm">${A.gdot ? A.gdot(g) : esc(g)}</span><span class="v"><b>${n}</b><small>건</small>${n ? `<em>${pct(tot ? n / tot : 0)}</em>` : ''}</span><span class="pp">인당 ${GN[g] ? (n / GN[g]).toFixed(2) : '-'}</span></button>`; }).join('')}</div></div>`;
        }
        const staffN = Object.values(GN).reduce((a, n) => a + n, 0);
        return `<div class="card acs"><button type="button" class="acs-tot acc-total-reset" title="구분·그룹 선택 풀기"><span>${Z.mode === '기간 지정' && Z.range ? ymLab(Z.range.from) + ' ~ ' + ymLab(Z.range.to) : Z.mode === '전체' ? '전체 기간' : Z.mode === '월간' && Z.ym ? ymLab(Z.ym) : Z.year + '년'} 사고</span><b>${total}<small>건</small></b><em>${self ? (total ? '내용을 누르면 자세히' : '사고가 없습니다 👍') : `사고 난 인원 ${ppl}명${staffN ? ' · 인당 ' + (total / staffN).toFixed(2) : ''}`}</em></button>
          <div class="acs-b"><div class="acs-r"><div class="acs-t">구분</div><div class="acs-s">${kRow}</div></div>${gRow}</div></div>
          <div class="acs-h">${A.pageHead.slim() && scope() === 'mg' ? '담당 그룹 (' + esc((A.S.me.mg || []).join(', ')) + ') 사고 · ' : ''}칸을 누르면 아래 목록이 그 조건으로 바뀝니다 · 다시 누르면 해제 · 그룹은 여러 개 선택 가능</div>`;
      })()}
      <div class="card acc-table-wrap"><table class="list acctl ${self ? 'acc-self' : 'acc-team'}"><colgroup><col style="width:64px">${Z.ym || self ? '' : '<col style="width:64px">'}${self ? '' : '<col style="width:74px"><col style="width:76px">'}<col style="width:84px"><col style="width:104px">${self ? '' : '<col>'}<col><col>${self ? '' : '<col style="width:54px">'}</colgroup><thead><tr><th>출고일</th>${Z.ym || self ? '' : '<th>귀속월</th>'}${self ? '' : '<th>그룹</th><th>이름</th>'}<th>구분</th><th>주문번호</th>${self ? '' : '<th class="acc-text">제품</th>'}<th class="acc-text">증상 · 내용</th><th class="acc-text">처리</th>${self ? '' : '<th aria-label="첨부 및 출처"></th>'}</tr></thead><tbody>
        ${shown.map((r, i) => `<tr class="click" data-ai="${i}"><td class="nw">${r.d ? md(r.d) : '<span class="muted">-</span>'}</td>${Z.ym || self ? '' : `<td class="nw">${+r.ym.slice(5)}월</td>`}${self ? '' : `<td class="nw">${A.gdot(r.grp)}</td><td class="nw"><b>${esc(r.name)}</b></td>`}
          <td>${kTag(r.kind)}</td><td class="nw" title="${esc(r.ord)}">${esc(r.ord) || '<span class="muted">-</span>'}</td>
          ${self ? '' : previewCell('제품', r.prods?.length ? esc(accProductSummary(r.prods)) : '')}
          ${previewCell('증상 · 내용', r.det ? esc(r.txt) : '<span class="muted">내용 없음 (예전에 올린 파일)</span>')}${previewCell('처리', (r.src === 'web' && !r.actD ? '<span class="accpend">처리 전</span> ' : '') + esc(r.act))}
          ${self ? '' : `<td class="nw">${r.nimg ? `<span class="accim" title="캡처 ${r.nimg}장">📷${r.nimg > 1 ? r.nimg : ''}</span>` : ''}${r.src === 'xl' ? '<span class="accsrc">엑셀</span>' : ''}</td>`}</tr>`).join('') || `<tr><td colspan="${colCount}" class="muted" style="padding:28px;text-align:center">${total ? '찾는 조건에 맞는 사고가 없습니다' : (Z.ym ? ymLab(Z.ym) : Z.year + '년') + ' 사고가 없습니다'}</td></tr>`}
        ${rows.length > 500 ? `<tr><td colspan="${colCount}" class="muted" style="padding:10px">500건까지만 보입니다 · 달이나 구분을 골라 주세요</td></tr>` : ''}
      </tbody></table></div></div>`;
    $('#acy').onchange = e => { Z.year = e.target.value; Z.ym = ''; Z.mode = '연간'; Z.range = null; Z.fg = ''; render(main); };
    $$('[data-am]').forEach(b => (b.onclick = () => { Z.ym = b.dataset.am; Z.mode = Z.ym ? '월간' : '연간'; Z.range = null; render(main); }));
    $$('[data-ak]').forEach(b => (b.onclick = () => { Z.fk = b.dataset.ak; render(main); }));
    $$('[data-acc-kind]',main).forEach(b => (b.onclick = () => { Z.fk = Z.fk === b.dataset.accKind ? '' : b.dataset.accKind; render(main); }));
    $$('[data-acc-grp]',main).forEach(b => (b.onclick = () => { Z.fg = b.dataset.accGrp && window.CZFilterV4 ? window.CZFilterV4.toggle(Z.fg, b.dataset.accGrp).join(',') : ''; render(main); }));
    const totalReset = $('.acc-total-reset',main);
    if (totalReset) totalReset.onclick = () => { Z.fk = ''; Z.fg = ''; render(main); };
    if ($('#acg')) $('#acg').onchange = e => { Z.fg = e.target.value; render(main); };
    const qi = $('#acq'); let tq; qi.oninput = () => { clearTimeout(tq); tq = setTimeout(() => { Z.q = qi.value; const p = qi.selectionStart; render(main).then(() => { const n = $('#acq'); if (n) { n.focus(); n.setSelectionRange(p, p); } }); }, 250); };
    let selected = null, expanded = null;
    const closePreview = () => {
      if (!selected) return;
      selected.setAttribute('aria-expanded','false');
      selected.removeAttribute('aria-controls');
      selected.closest('tr').classList.remove('acc-selected');
      expanded.remove();
      selected = expanded = null;
    };
    $$('tr[data-ai]', main).forEach(tr => (tr.onclick = e => {
      const record = shown[+tr.dataset.ai], button = e.target.closest('[data-acc-preview]');
      if (!button) return detail(record);
      const wasSelected = selected === button;
      closePreview();
      if (wasSelected) return;
      selected = button;
      selected.setAttribute('aria-expanded','true');
      selected.setAttribute('aria-controls','acc-inline-panel');
      tr.classList.add('acc-selected');
      expanded = document.createElement('tr');
      expanded.className = 'acc-inline-detail';
      const cell = expanded.insertCell();
      cell.colSpan = colCount;
      const fields = [
        ...(!self ? [['제품', (record.prods || []).map(p=>p.name || p.code).filter(Boolean).join('\n')]] : []),
        ['증상 · 내용', record.det ? record.txt : '내용 없음 (예전에 올린 파일)'],
        ['처리', record.act || (record.src === 'web' && !record.actD ? '처리 전' : '')]
      ];
      cell.innerHTML = '<section class="acc-inline-panel" id="acc-inline-panel" aria-label="사고 상세"><header><b>사고 상세</b><span class="muted">' +
        esc([md(record.d), !self && record.name, record.kind, record.ord && '주문번호 ' + record.ord].filter(Boolean).join(' · ')) +
        '</span><button type="button" class="sm" data-acc-open>사고 내역 열기</button><button type="button" class="sm" data-acc-close>닫기</button></header><dl>' +
        fields.map(([label,value]) => '<div><dt>' + label + '</dt><dd>' + (esc(value) || '—') + '</dd></div>').join('') + '</dl></section>';
      tr.after(expanded);
      $('[data-acc-close]',expanded).onclick = () => { closePreview(); button.focus(); };
      $('[data-acc-open]',expanded).onclick = () => detail(record);
    }));
    if ($('#acadd')) $('#acadd').onclick = () => edit(null);
    if ($('#acxl')) $('#acxl').onclick = () => exportOld(all).catch(e => A.toast(e.message, true));
    if ($('#acan')) $('#acan').onclick = () => exportAna();
    if (window.CZFilterV4) {
      const shift = (ym,step) => { const d = new Date(+ym.slice(0,4), +ym.slice(5,7)-1+step, 1); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
      const label = Z.mode === '기간 지정' && Z.range ? Z.range.from + ' ~ ' + Z.range.to : Z.mode === '전체' ? '전체 기간' : Z.mode === '연간' ? Z.year+'년' : (Z.ym || Z.year+'년');
      const choices = scope() === 'self' ? [] : A.C.GROUP_LIST.filter(g => g !== '팀장' && (scope() === 'all' || ((D.people||[]).some(p => p[1]===g) && (A.S.me.mg||[]).includes(g))));
      const btns = [];
      if ($('#acadd')) btns.push({label:'+ 사고 등록',click:()=>$('#acadd')?.click()});
      if ($('#acxl')) btns.push({label:'엑셀',click:()=>$('#acxl')?.click()});
      if ($('#acan')) btns.push({label:'분석용',click:()=>$('#acan')?.click()});
      if ((D.staff || []).length) btns.push({label:Z.detail?'☷ 상세 ▴':'☷ 상세 ▾',click:()=>{Z.detail=!Z.detail;render(main);}});
      const bar = window.CZFilterV4.mount($('.pgb', main), {
        id:'acc',modes:['월간','연간','전체'],mode:Z.mode,label,
        groups: scope() === 'self' || (D.staff || []).length ? [] : [{label:'전체 그룹',value:''},...choices.map(g=>({label:g,value:g}))],selected:Z.fg||'',   // v30.79 : 그룹 선택 = 아래 그룹별 카드
        todayLabel:'이번 달',onToday:()=>{Z.ym=ymOf(today);Z.year=Z.ym.slice(0,4);Z.mode='월간';Z.range=null;render(main);},
        range:{type:'month',from:Z.range?.from||Z.year+'-01',to:Z.range?.to||lastYmOf(today),note:'귀속월 기준 여러 달의 사고를 함께 조회합니다. 연도 경계도 지원합니다.'},
        onStep:step=>{
          if(Z.mode==='전체')return;
          if(Z.mode==='연간'){const ny=String(+Z.year+step);if(+ny<2025||+ny>+lastYmOf(today).slice(0,4))return A.toast('조회 가능한 연도 범위를 벗어났습니다',true);Z.year=ny;Z.ym='';render(main);return;}
          if(Z.mode==='기간 지정'&&Z.range){const start=shift(Z.range.from,step),end=shift(Z.range.to,step);if(end>lastYmOf(today))return A.toast('미래 월은 조회할 수 없습니다',true);Z.range={from:start,to:end};Z.year=end.slice(0,4);render(main);return;}
          const next=shift(Z.ym||ymOf(today),step);if(next>lastYmOf(today))return A.toast('미래 월은 조회할 수 없습니다',true);
          Z.year=next.slice(0,4);Z.ym=next;render(main);
        },
        onMode:m=>{Z.mode=m;Z.range=null;if(m==='월간'){Z.ym=(Z.ym||ymOf(today));Z.year=Z.ym.slice(0,4);}else Z.ym='';render(main);},
        onRange:(from,to)=>{Z.mode='기간 지정';Z.range={from,to};Z.year=to.slice(0,4);Z.ym='';render(main);},
        onGroup:g=>{Z.fg=window.CZFilterV4.toggle(Z.fg,g).join(',');render(main);},
        noSearch:!self&&!!document.querySelector('.czn'),   // v37.91 : 오른쪽 사고 검색 칸의 [검색]과 겹침
        onSearch:()=>{const q=$('#acq');if(q)Z.q=q.value;render(main);},
        onReset:()=>{Z.mode='월간';Z.range=null;Z.ym=ymOf(today);Z.year=Z.ym.slice(0,4);Z.fg='';Z.fk='';Z.q='';Z.nameQ='';Z.detail=false;render(main);},
        onDetail:(D.staff || []).length ? null : (on=>{Z.detail=on;const orig=$('.accbar',main);if(orig)orig.classList.toggle('czf-expanded',on);}),
        actions:btns,
        extra: self ? '' : `<div class="acc-top-search" role="search" aria-label="사고 이름 또는 주문번호 검색"><label for="acc-quick-q">사고 검색</label><input id="acc-quick-q" type="search" placeholder="${document.querySelector('.czn') ? '이름·주문번호 (빈칸 = 내 사고)' : esc(A.S.me?.name || '직원 이름') + ' · [검색] 누르면 내 사고 (이름·주문번호)'}" value="${esc(Z.nameQ)}" autocomplete="off"><button type="button" id="acc-quick-submit">검색</button><button type="button" id="acc-quick-clear">지우기</button><span class="acc-quick-status" role="status">조회 ${rows.length}건 / 전체 ${total}건</span></div>`,
        onError:e=>A.toast(e.message,true)
      });
      if ($('#acadd')) bar.querySelector('[data-czf-action="0"]')?.classList.add('acc-add-emphasis');
      const quick = $('#acc-quick-q', bar);
      if (quick) {
        const runQuick = () => { Z.nameQ = quick.value.trim() || (A.S.me?.name || ''); render(main); };   // v34.72 : 비워 두고 검색 = 내 이름
        $('#acc-quick-submit',bar).onclick = runQuick;
        quick.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); runQuick(); } };
        $('#acc-quick-clear',bar).onclick = () => { Z.nameQ = ''; render(main).then(() => $('#acc-quick-q',main)?.focus()); };
      }
      if(Z.detail){const b=bar.querySelector('[data-czf-detail]');if(b)b.click();}
      if(Z.detail&&(D.staff||[]).length){const orig=$('.accbar',main);if(orig)orig.classList.add('czf-expanded');}
    }
  }
  const reload = async () => { Z.at = 0; if (A.S.view === 'acc') await render(Z.main, { force: true }); };

  // ------------------------------------------------ 자세히
  async function detail(r) {
    let imgs = [], log = [], it = r;
    const close0 = A.modal(`<h3>사고 내역</h3><div class="muted" style="padding:20px">불러오는 중…</div>`, null, 'wide accd');
    if (r.src === 'web') {
      try { const x = await A.api('accItem', { id: r.id }); it = Object.assign({ src: 'web', det: 1 }, x.item); imgs = x.imgs || []; log = x.log || []; }
      catch (e) { close0(); return A.toast(e.message, true); }
    }
    close0();
    const mi = monthInfo(it.ym), lock = mi && mi.lock, self = scope() === 'self';
    const F = (l, v) => `<div><span>${l}</span><b>${v || '<i class="muted">-</i>'}</b></div>`;
    const diff = l => { if (!l.old || !l.new) return ''; const N = { d: '출고일', ym: '귀속월', ord: '주문번호', name: '이름', kind: '구분', txt: '내용', act: '처리', actD: '처리일', nimg: '캡처' };
      const ch = Object.keys(N).filter(k => JSON.stringify(l.old[k]) !== JSON.stringify(l.new[k])).map(k => `${N[k]} <s>${esc(String(l.old[k] || '-').slice(0, 30))}</s> → ${esc(String(l.new[k] || '-').slice(0, 30))}`);
      if (JSON.stringify(l.old.prods) !== JSON.stringify(l.new.prods)) ch.push('제품 목록'); return ch.join(' · '); };
    A.modal(`<h3>사고 내역 ${kTag(it.kind)} ${it.src === 'xl' && !self ? '<span class="accsrc">엑셀로 올린 자료</span>' : ''}</h3>
      <div class="accdf">${F('출고일', esc(it.d))}${F('귀속월', ymLab(it.ym))}${self ? '' : F('이름', esc(it.name) + ' <span class="muted">' + esc(it.grp) + '</span>')}${F('주문번호', esc(it.ord))}
        ${F('처리일자', it.actD ? esc(it.actD) : it.src === 'web' ? '<span class="accpend">처리 전</span>' : '')}</div>
      <div class="accdt"><span>내용 (증상)</span><p>${it.det ? esc(it.txt) || '<i class="muted">-</i>' : '<i class="muted">내용 없음 (예전에 올린 파일 · 건수만 있음)</i>'}</p></div>
      <div class="accdt"><span>처리 내용</span><p>${esc(it.act) || '<i class="muted">아직 없음</i>'}</p></div>
      ${(it.prods || []).length ? `<div class="sub" style="margin-top:12px">제품 ${it.prods.length}개</div><table class="list accpt"><thead><tr><th>제품코드</th><th>제품명</th><th class="num">수량</th></tr></thead><tbody>${it.prods.map(p => `<tr><td class="nw">${esc(p.code)}</td><td><span class="acc-product-name" title="${esc(accProductName(p.name))}">${esc(accProductName(p.name))}</span></td><td class="num">${esc(p.qty)}</td></tr>`).join('')}</tbody></table>` : ''}
      ${imgs.length ? `<div class="sub" style="margin-top:12px">캡처 ${imgs.length}장 <small class="muted">누르면 크게</small></div><div class="accth">${imgs.map((m, i) => `<img src="${m.data}" data-big="${i}" alt="캡처 ${i + 1}">`).join('')}</div>` : ''}
      ${it.src === 'web' && !self ? `<div class="muted" style="font-size:12px;margin-top:12px">등록 ${esc(it.by)} ${esc((it.at || '').slice(5, 16))}${it.upAt && it.upAt !== it.at ? ' · 마지막 수정 ' + esc(it.upBy) + ' ' + esc(it.upAt.slice(5, 16)) : ''}</div>` : ''}
      ${log.length > 1 ? `<details class="acclog"><summary>고친 기록 ${log.length}건</summary>${log.map(l => `<div><b>${esc(l.act)}</b> <span class="muted">${esc(l.by)} · ${esc(l.at.slice(5, 16))}</span> ${diff(l)}</div>`).join('')}</details>` : ''}
      <div class="acts">${it.src === 'web' && canEdit() && !lock ? '<button class="danger" data-del style="margin-right:auto">지우기</button><button data-ed>고치기</button>' : ''}${it.src === 'web' && canEdit() && lock ? '<span class="muted" style="margin-right:auto">🔒 월말데이터가 잠긴 달이라 고칠 수 없습니다</span>' : ''}<button class="primary" data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $$('[data-big]', bg).forEach(im => (im.onclick = () => A.modal(`<img src="${imgs[+im.dataset.big].data}" style="max-width:100%;max-height:80vh;display:block;margin:auto"><div class="acts"><button class="primary" data-c>닫기</button></div>`, (b2, c2) => ($('[data-c]', b2).onclick = c2), 'wide')));
      if ($('[data-ed]', bg)) $('[data-ed]', bg).onclick = () => { close(); edit(it, imgs); };
      if ($('[data-del]', bg)) $('[data-del]', bg).onclick = async () => {
        if (!(await A.confirmBox(`<b>${esc(it.name)}</b> ${esc(it.d)} ${esc(it.kind)} 사고를 지울까요?<br><span class="muted">사고 통계 · 월말데이터에서도 빠집니다. 지운 기록은 남습니다.</span>`, '지우기'))) return;
        try { await A.api('accDel', { id: it.id }); close(); A.toast('지웠습니다'); await reload(); if (A.updateAccBadge) A.updateAccBadge(); } catch (e) { A.toast(e.message, true); }
      };
    }, 'wide accd');
  }

  // ------------------------------------------------ 등록 · 고치기
  function edit(it, imgs0) {
    const D = Z.data, today = A.S.today;
    const P = (D.people || []).filter(p => p[2] !== '퇴사' || (it && it.name === p[0]));
    const f = it ? JSON.parse(JSON.stringify(it)) : { d: today, ym: ymOf(today), ord: '', name: '', kind: '', sym: '', part: '', txt: '', act: '', actD: '', prods: [] };
    const imgs = (imgs0 || []).map(m => ({ id: m.id, data: m.data })); const imgDel = [];
    const recv = it ? String(it.at || today).slice(0, 10) : today;   // v36.49 : 귀속월 = 접수(등록)한 날 기준 (출고일을 바꿔도 그대로)
    let ymSet = !!(it && it.ym && it.ym !== ymOf(recv)), dirty = false, busy = false;
    const html = `<h3>${it ? '사고 고치기' : '사고 등록'}</h3>
      <div class="accf">
        <div class="g4">
          <div class="fld"><label>출고일 *</label><input type="date" id="fd" value="${esc(f.d)}"></div>
          <div class="fld"><label>주문번호</label><input id="fo" value="${esc(f.ord)}" autocomplete="off" maxlength="60"></div>
          <div class="fld"><label>발생 인원 *</label><input id="fn" list="accppl" value="${esc(f.name)}" autocomplete="off" placeholder="이름"><datalist id="accppl">${P.map(p => `<option value="${esc(p[0])}">${esc(p[1])}</option>`).join('')}</datalist><small class="muted" id="fng"></small></div>
          <div class="fld"><label>귀속월 <small class="muted">접수일로 자동</small></label><select id="fym"></select></div>
        </div>
        <div class="fld"><label>구분 *</label><div class="acckind">${KINDS.map(k => `<button type="button" data-k="${k}" class="${f.kind === k ? 'on' : ''}" style="--kc:${KC[k]}">${k}</button>`).join('')}</div></div>
        <div class="fld"><label>내용 (증상 자세히)</label><textarea id="ft" rows="3" maxlength="2000" placeholder="예) 출고 후 부팅 안 됨 · 메모리 2번 슬롯 덜 꽂힘">${esc(f.txt)}</textarea></div>
        <div class="g31">
          <div class="fld"><label>처리 내용 <small class="muted">나중에 [고치기]로 넣어도 됨</small></label><textarea id="fa" rows="2" maxlength="500" placeholder="예) 회수 후 재조립 · 고객 안내">${esc(f.act)}</textarea></div>
          <div class="fld"><label>처리일자 <small class="muted">처리 끝난 날</small></label><input type="date" id="fad" value="${esc(f.actD)}"></div>
        </div>
        <div class="accps">
          <div class="h"><b>제품 목록</b><small class="muted">관리툴 주문 화면에서 제품 줄을 드래그해 복사(Ctrl+C) → 아래 칸을 누르고 붙여넣기(Ctrl+V) · 캡처 이미지도 붙여넣기 됩니다</small></div>
          <div class="accpz" id="pz" tabindex="0" contenteditable="true" spellcheck="false" data-ph="여기를 누르고 Ctrl+V"></div>
          <div id="pmap"></div>
          <table class="list accpt"><thead><tr><th style="width:150px">제품코드</th><th>제품명</th><th style="width:70px">수량</th><th style="width:36px"></th></tr></thead><tbody id="pt"></tbody></table>
          <button type="button" class="sm" id="padd">+ 줄 추가</button>
        </div>
        <div class="accps">
          <div class="h"><b>캡처 (증빙)</b><small class="muted">${MAXIMG}장까지 · 고객 정보가 없게 제품 목록 부분만 · [글자 읽기]를 누르면 캡처에서 제품을 읽어 위 목록에 넣습니다 (확인 필요)</small></div>
          <div class="accth ed" id="th"></div>
          <label class="btn-file sm"><input type="file" id="fimg" accept="image/*" multiple hidden><span>파일에서 고르기…</span></label> <span class="muted" id="ocrst" style="font-size:12.5px"></span>
        </div>
        <div class="accnote" id="fwarn" style="display:none"></div>
      </div>
      <div class="acts">${it ? '' : '<label class="accmore"><input type="checkbox" id="fmore"> 저장 후 이어서 등록</label>'}<button data-c>취소</button><button class="primary" data-s>${it ? '고친 내용 저장' : '저장'}</button></div>`;
    A.modal(html, (bg, close) => {
      const mark = () => (dirty = true);
      bg._guard = async () => !dirty || await A.confirmBox('저장하지 않은 내용이 있습니다. 닫을까요?', '닫기');
      const fill = () => {
        const auto = ymOf(recv), sel = ymSet ? f.ym : auto;
        const opts = Array.from(new Set([auto, sel, prevYm(auto), nextYm(auto)])).sort();
        $('#fym', bg).innerHTML = opts.map(y => `<option value="${y}" ${y === sel ? 'selected' : ''}>${ymLab(y)}${y === auto ? ' (자동)' : ''}</option>`).join('');
        const mi = monthInfo(sel), w = $('#fwarn', bg);
        const octoberTest = sel === '2026-10' && canEdit() && A.S.me && ['관리자', '매니저'].includes(A.S.me.role);
        const early = sel < (D.webFrom || '') && !(it && it.ym === sel) && !octoberTest;
        const msg = mi && mi.lock ? `🔒 ${ymLab(sel)} 월말데이터가 잠겨 있어 저장할 수 없습니다` : early ? `📄 웹 등록은 ${ymLab(D.webFrom)}부터입니다 · ${ymLab(sel)}은 엑셀로 관리한 달입니다` : mi && mi.src === 'xl' ? `📄 ${ymLab(sel)}은 엑셀로 올린 사고 자료가 있어 웹에서 저장할 수 없습니다 (엑셀로 관리한 달)` : '';
        w.style.display = msg ? '' : 'none'; w.className = 'accnote ' + (mi && mi.lock ? 'lock' : 'xl'); w.innerHTML = msg;
        const sb = $('[data-s]', bg); if (sb) sb.disabled = !!msg;
      };
      const ng = () => { const p = (D.people || []).find(x => x[0] === A.normName($('#fn', bg).value)); $('#fng', bg).textContent = p ? p[1] + (p[2] === '퇴사' ? ' · 퇴사' : '') : $('#fn', bg).value.trim() ? '명단에 없는 이름' : ''; };
      $('#fd', bg).onchange = () => { mark(); fill(); };
      $('#fym', bg).onchange = e => { f.ym = e.target.value; ymSet = f.ym !== ymOf(recv); mark(); fill(); };
      $('#fn', bg).oninput = () => { mark(); ng(); };
      ['#fo', '#fa', '#fad', '#ft'].forEach(s => ($(s, bg).oninput = mark));
      $$('[data-k]', bg).forEach(b => (b.onclick = () => { f.kind = b.dataset.k; $$('[data-k]', bg).forEach(x => x.classList.toggle('on', x === b)); mark(); }));
      fill(); ng();
      // 제품 표
      const prods = (f.prods || []).map(p => ({ code: p.code || '', name: p.name || '', qty: p.qty || '' }));
      const drawP = () => {
        $('#pt', bg).innerHTML = prods.map((p, i) => `<tr data-i="${i}"><td><input data-f="code" value="${esc(p.code)}" maxlength="40"></td><td><input data-f="name" value="${esc(p.name)}" maxlength="200"></td><td><input data-f="qty" value="${esc(p.qty)}" maxlength="10" style="text-align:right"></td><td><button type="button" class="sm" data-pd="${i}" title="빼기">✕</button></td></tr>`).join('')
          || '<tr><td colspan="4" class="muted" style="padding:12px;text-align:center">제품 없음 · 위 칸에 붙여넣거나 [+ 줄 추가]</td></tr>';
        $$('#pt input', bg).forEach(inp => (inp.oninput = () => { prods[+inp.closest('tr').dataset.i][inp.dataset.f] = inp.value; mark(); }));
        $$('[data-pd]', bg).forEach(b => (b.onclick = () => { prods.splice(+b.dataset.pd, 1); mark(); drawP(); }));
      };
      drawP();
      $('#padd', bg).onclick = () => { prods.push({ code: '', name: '', qty: '' }); drawP(); const L = $$('#pt input[data-f=code]', bg); if (L.length) L[L.length - 1].focus(); };
      const tidyAccProds = L => L.map(p => Object.assign({}, p, {
        name: String(p.name || '').replace(/^(?:(?:본|[gGvV])(?=\s|\[)|[ⓖⒼⓥⓋ])\s*/u, '').trim()
      })).filter(p => !/^(?:운송료|조립\s*본체\s*운송료|택배무료)(?:$|[\s\[（(])/u.test(p.name));
      const addProds = (L, how) => { L = tidyAccProds(L); const before = prods.length; L.forEach(p => { if (!prods.some(q => q.code && q.code === p.code && q.name === p.name)) prods.push(p); }); mark(); drawP(); A.toast(`제품 ${prods.length - before}개 넣음${how ? ' (' + how + ')' : ''} · 맞는지 확인하세요`); };
      // 붙여넣기 칸
      const pz = $('#pz', bg);
      pz.addEventListener('paste', async e => {
        e.preventDefault(); const cd = e.clipboardData; if (!cd) return;
        const files = Array.from(cd.items || []).filter(x => x.kind === 'file' && /^image\//.test(x.type)).map(x => x.getAsFile()).filter(Boolean);
        if (files.length) { await addImgs(files); return; }
        const html = cd.getData('text/html'), txt = cd.getData('text/plain');
        const grid = html ? gridFromHtml(html) : null;
        handleGrid(grid && grid.length ? grid : gridFromText(txt));
      });
      pz.addEventListener('input', () => { pz.textContent = ''; });
      pz.addEventListener('drop', async e => { e.preventDefault(); const fs = Array.from(e.dataTransfer.files || []).filter(x => /^image\//.test(x.type)); if (fs.length) await addImgs(fs); });
      const handleGrid = (G) => {
        G = (G || []).map(r => r.map(c => String(c || '').replace(/\s+/g, ' ').trim())).filter(r => r.some(Boolean));
        if (!G.length) return A.toast('붙여넣은 글자가 없습니다', true);
        const m = guessMap(G);
        if (m.auto) { addProds(applyMap(G, m), m.how); return; }
        showMap(G, m);
      };
      const showMap = (G, m) => {
        const nc = Math.max(...G.map(r => r.length)), body = G.slice(m.head ? 1 : 0);
        const OPT = [['', '쓰지 않음'], ['code', '제품코드'], ['name', '제품명'], ['qty', '수량']];
        $('#pmap', bg).innerHTML = `<div class="accmap"><div class="h"><b>어느 칸이 무엇인지 골라 주세요</b> <small class="muted">${body.length}줄 · 한 번 고르면 다음부터 자동</small></div>
          <div style="overflow:auto"><table class="list"><thead><tr>${Array.from({ length: nc }, (_, c) => `<th><select data-mc="${c}">${OPT.map(([v, t]) => `<option value="${v}" ${m.cols[c] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></th>`).join('')}</tr></thead>
          <tbody>${body.slice(0, 4).map(r => `<tr>${Array.from({ length: nc }, (_, c) => `<td>${esc((r[c] || '').slice(0, 40))}</td>`).join('')}</tr>`).join('')}${body.length > 4 ? `<tr><td colspan="${nc}" class="muted">… ${body.length - 4}줄 더</td></tr>` : ''}</tbody></table></div>
          <div class="row" style="margin-top:8px;gap:8px"><button type="button" class="primary sm" id="mok">이대로 넣기</button><button type="button" class="sm" id="mline" title="칸 구분 없이 한 줄을 제품 하나로 (숫자 5~8자리는 제품코드로)">한 줄 = 제품 하나</button><button type="button" class="sm" id="mno">취소</button></div></div>`;
        $('#mok', bg).onclick = () => { const cols = $$('[data-mc]', bg).map(s => s.value); if (!cols.includes('code') && !cols.includes('name')) return A.toast('제품코드나 제품명 칸을 하나 이상 고르세요', true);
          store.set('accMap', { nc, cols, sig: m.sig }); addProds(applyMap(G, { cols, head: m.head })); $('#pmap', bg).innerHTML = ''; };
        $('#mline', bg).onclick = () => { addProds(lineProds(G.map(r => r.join(' '))), '한 줄씩'); $('#pmap', bg).innerHTML = ''; };
        $('#mno', bg).onclick = () => ($('#pmap', bg).innerHTML = '');
      };
      // 캡처
      const drawI = () => {
        $('#th', bg).innerHTML = imgs.map((m, i) => `<div class="ti"><img src="${m.data}" alt="캡처 ${i + 1}"><button type="button" class="sm" data-ocr="${i}">글자 읽기</button><button type="button" class="sm x" data-id="${i}" title="빼기">✕</button></div>`).join('') || '<span class="muted" style="font-size:12.5px">캡처 없음</span>';
        $$('[data-id]', bg).forEach(b => (b.onclick = () => { const m = imgs.splice(+b.dataset.id, 1)[0]; if (m.id) imgDel.push(m.id); mark(); drawI(); }));
        $$('[data-ocr]', bg).forEach(b => (b.onclick = () => ocr(imgs[+b.dataset.ocr].data)));
      };
      const addImgs = async files => {
        for (const fl of files) {
          if (imgs.length >= MAXIMG) { A.toast(`캡처는 ${MAXIMG}장까지입니다`, true); break; }
          try { imgs.push({ data: await shrink(fl), add: 1 }); mark(); } catch (e) { A.toast('이미지를 읽지 못했습니다 : ' + e.message, true); }
        }
        drawI(); if (files.length) A.toast('캡처를 넣었습니다 · 제품을 읽으려면 [글자 읽기]');
      };
      $('#fimg', bg).onchange = async e => { const fs = Array.from(e.target.files || []); e.target.value = ''; await addImgs(fs); };
      const ocr = async data => {
        const st = $('#ocrst', bg);
        try {
          st.textContent = '글자 읽기 준비 중… (처음 한 번은 10~20초)';
          const T = await A.loadLib('Tesseract', 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
          const w = await T.createWorker(['kor', 'eng'], 1, { logger: m => { if (m.status === 'recognizing text') st.textContent = '읽는 중… ' + Math.round((m.progress || 0) * 100) + '%'; } });
          const r = await w.recognize(await ocrPrep(data)); await w.terminate();
          const L = lineProds(String(r.data.text || '').split(/\r?\n/));
          st.textContent = L.length ? `읽은 줄 ${L.length}개 · 틀린 글자가 있을 수 있으니 꼭 확인하세요` : '읽은 제품이 없습니다 · 직접 입력하거나 글자를 복사해 붙여넣어 주세요';
          if (L.length) addProds(L, '캡처에서 읽음');
        } catch (e) { st.textContent = '글자 읽기를 못 했습니다 (인터넷 연결 · 회사 보안 확인) · 직접 입력하거나 글자를 복사해 붙여넣어 주세요'; console.warn(e); }
      };
      drawI();
      $('[data-c]', bg).onclick = async () => { if (await bg._guard()) close(); };
      $('[data-s]', bg).onclick = async () => {
        if (busy) return;
        const item = { id: it ? it.id : '', d: $('#fd', bg).value, ym: $('#fym', bg).value, ord: $('#fo', bg).value.trim(), name: A.normName($('#fn', bg).value), kind: f.kind,
          sym: f.sym || '', part: f.part || '', txt: $('#ft', bg).value.trim(), act: $('#fa', bg).value.trim(), actD: $('#fad', bg).value, prods: prods.filter(p => (p.code || '').trim() || (p.name || '').trim()) };
        if (!item.d) return A.toast('출고일을 넣으세요', true);
        if (!item.name) return A.toast('발생 인원을 넣으세요', true);
        if (!(D.people || []).some(p => p[0] === item.name)) return A.toast('명단에 없는 이름입니다 : ' + item.name, true);
        if (!item.kind) return A.toast('구분을 고르세요', true);
        busy = true; $('[data-s]', bg).disabled = true;
        const send = force => A.api('accSave', { item, force, imgAdd: imgs.filter(m => m.add).map(m => m.data), imgDel });
        try {
          let r = await send(false);
          if (r.dup) {
            const ok = await A.confirmBox(`같은 주문번호 <b>${esc(item.ord)}</b> 사고가 이미 있습니다.<div class="accdup">${r.dup.map(x => `<div>${esc(x.d || ymLab(x.ym))} · ${esc(x.name)} · ${esc(x.kind)} <span class="muted">${x.src === 'xl' ? '엑셀' : '웹'}</span></div>`).join('')}</div>그래도 저장할까요? <span class="muted">(한 주문에 사고가 여러 건이면 저장)</span>`, '그래도 저장');
            if (!ok) { busy = false; $('[data-s]', bg).disabled = false; return; }
            r = await send(true);
          }
          dirty = false; A.toast(it ? '고쳤습니다' : '저장했습니다 · ' + ymLab(r.item.ym) + ' ' + r.item.name);
          const more = !it && $('#fmore', bg) && $('#fmore', bg).checked; close();
          await reload(); if (A.updateAccBadge) A.updateAccBadge(); if (more) edit(null);
        } catch (e) { A.toast(e.message, true); busy = false; $('[data-s]', bg).disabled = false; }
      };
      setTimeout(() => { if (!it) $('#fo', bg).focus(); }, 50);
    }, 'wide accfm');
  }
  const prevYm = ym => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 2, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const nextYm = ym => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };

  // ------------------------------------------------ 붙여넣기 해석 (관리툴 표 → 제품코드 · 제품명 · 수량)
  function gridFromHtml(h) {
    try {
      const doc = new DOMParser().parseFromString(h, 'text/html'), trs = Array.from(doc.querySelectorAll('tr'));
      if (!trs.length) return null;
      return trs.map(tr => Array.from(tr.querySelectorAll('th,td')).map(c => c.textContent));
    } catch (e) { return null; }
  }
  function gridFromText(t) {
    const L = String(t || '').split(/\r?\n/).filter(x => x.trim());
    if (L.some(x => x.includes('\t'))) return L.map(x => x.split('\t'));
    if (L.some(x => / {2,}/.test(x.trim()))) return L.map(x => x.trim().split(/ {2,}/));
    return L.map(x => [x]);
  }
  const HEADS = { code: /^(상품|제품|품목)?\s*코드$|^code$/i, name: /^(상품|제품|품)\s*명$|^상품$|^제품$|^품목$|상품명|제품명/, qty: /^수량$|^qty$|^개수$/i };
  const isCode = v => /^\d{5,9}$/.test(String(v || '').replace(/[\s-]/g, ''));
  const isQty = v => /^\d{1,3}(개|ea)?$/i.test(String(v || '').trim());
  function guessMap(G) {
    const nc = Math.max(...G.map(r => r.length)), cols = Array(nc).fill('');
    // 1) 제목 줄
    const h = G[0].map(c => { for (const k of Object.keys(HEADS)) if (HEADS[k].test(String(c).replace(/\s+/g, ''))) return k; return ''; });
    if (h.filter(Boolean).length >= 1 && (h.includes('code') || h.includes('name'))) return { cols: h.concat(Array(nc - h.length).fill('')), head: true, auto: true, how: '제목 줄로 맞춤' };
    if (nc === 1) return { cols: ['name'], head: false, auto: true, line: true, how: '한 줄씩' };
    // 2) 지난번에 고른 칸
    const sig = nc + ':' + G[0].map(c => isCode(c) ? 'c' : isQty(c) ? 'q' : 't').join('');
    const sv = store.get('accMap');
    if (sv && sv.nc === nc && sv.sig === sig) return { cols: sv.cols, head: false, auto: true, how: '지난번에 고른 칸', sig };
    // 3) 짐작 : 숫자 5~9자리 = 제품코드 · 작은 숫자 = 수량 · 가장 긴 글 = 제품명
    const sc = c => { const v = G.map(r => r[c] || '').filter(Boolean); return { code: v.filter(isCode).length / Math.max(1, v.length), qty: v.filter(isQty).length / Math.max(1, v.length), len: v.reduce((a, x) => a + x.length, 0) / Math.max(1, v.length) }; };
    const S2 = Array.from({ length: nc }, (_, c) => sc(c));
    const ci = S2.findIndex(s => s.code >= 0.6); if (ci >= 0) cols[ci] = 'code';
    let ni = -1, best = 0; S2.forEach((s, c) => { if (cols[c] || s.code > 0.3) return; if (s.len > best) { best = s.len; ni = c; } }); if (ni >= 0 && best >= 4) cols[ni] = 'name';
    const qi = S2.findIndex((s, c) => !cols[c] && s.qty >= 0.6); if (qi >= 0) cols[qi] = 'qty';
    return { cols, head: false, auto: false, sig };
  }
  function applyMap(G, m) {
    if (m.line) return lineProds(G.map(r => r.join(' ')));
    return G.slice(m.head ? 1 : 0).map(r => { const o = { code: '', name: '', qty: '' }; m.cols.forEach((k, c) => { if (k && r[c]) o[k] = (o[k] ? o[k] + ' ' : '') + r[c]; }); o.code = o.code.replace(/\s+/g, ''); o.qty = o.qty.replace(/[^\d]/g, ''); return o; })
      .filter(o => o.code || o.name);
  }
  // 한 줄 = 제품 하나 : 숫자 5~9자리 → 제품코드, 끝 쪽 작은 숫자(개) → 수량, 나머지 → 제품명
  function lineProds(lines) {
    return lines.map(l => String(l || '').replace(/\s+/g, ' ').trim()).filter(l => l.length >= 2).map(l => {
      const cm = l.match(/(?:^|\s|\[|\()(\d{5,9})(?=$|\s|\]|\))/), code = cm ? cm[1] : '';
      let rest = code ? l.replace(cm[0], ' ') : l;
      const qm = rest.match(/(?:^|\s)(\d{1,3})\s*(?:개|ea|EA)?\s*$/), qty = qm ? qm[1] : '';
      if (qm) rest = rest.slice(0, qm.index);
      const name = rest.replace(/[\[\]()|]/g, ' ').replace(/\s+/g, ' ').trim();
      return { code, name, qty };
    }).filter(o => o.code || o.name.length >= 3);
  }

  // 글자 읽기 전 : 작은 글자는 2배로 키우고 흑백 · 대비 올리기 (한글 인식률 올라감)
  function ocrPrep(data) {
    return new Promise(ok => { const im = new Image(); im.onload = () => { try {
      const k = Math.max(1, Math.min(3, 2400 / im.width)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height), x = d.data;
      for (let i = 0; i < x.length; i += 4) { const v = 0.299 * x[i] + 0.587 * x[i + 1] + 0.114 * x[i + 2], y = Math.max(0, Math.min(255, (v - 128) * 1.4 + 128)); x[i] = x[i + 1] = x[i + 2] = y; }
      g.putImageData(d, 0, 0); ok(c);
    } catch (e) { ok(data); } }; im.onerror = () => ok(data); im.src = data; });
  }
  // 캡처 줄이기 : 긴 쪽 1600px · JPEG (보통 150~400KB)
  function shrink(file) {
    return new Promise((ok, no) => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        try {
          const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          let q = 0.85, d = c.toDataURL('image/jpeg', q); while (d.length > 1400000 && q > 0.4) { q -= 0.15; d = c.toDataURL('image/jpeg', q); }
          URL.revokeObjectURL(u); ok(d);
        } catch (e) { no(e); }
      };
      im.onerror = () => { URL.revokeObjectURL(u); no(new Error('이미지 파일이 아닙니다')); };
      im.src = u;
    });
  }

  // ------------------------------------------------ 엑셀 : 기존 양식 (달마다 시트 · 사고현황 파일과 같은 칸)
  const dot = d => d ? d.replace(/-/g, '.') : '';
  async function exportOld(all) {
    const yms = Z.ym ? [Z.ym] : Array.from(new Set(all.map(r => r.ym))).sort();
    if (!yms.length) throw new Error('내보낼 사고가 없습니다');
    A.toast('엑셀 만드는 중…');
    const [EJ, info] = await Promise.all([A.loadLib('ExcelJS', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'), A.api('accXlInfo', {})]);
    const wb = new EJ.Workbook(); await wb.xlsx.load(Uint8Array.from(atob(ACC_TPL_B64), c => c.charCodeAt(0)).buffer);
    const t = wb.getWorksheet('사고'), P = (Z.data && Z.data.periods) || [];
    const parts = (info.parts || []).map(x => x.part).filter(Boolean).slice(0, 12);
    const mem = (info.members || []).filter(x => x[1]).sort((a, b) => (parts.indexOf(a[0]) + 1 || 99) - (parts.indexOf(b[0]) + 1 || 99) || String(a[1]).localeCompare(String(b[1]), 'ko')).slice(0, 116);
    let over = 0;
    for (const ym of yms) {
      const ws = wb.addWorksheet((+ym.slice(5) < 10 ? '0' : '') + (+ym.slice(5)) + '월' + (yms.some(y => y !== ym && y.slice(5) === ym.slice(5)) ? ' ' + ym.slice(2, 4) : ''));
      ws.model = Object.assign({}, t.model, { id: ws.id, name: ws.name }); (t.model.merges || []).forEach(m => { try { ws.mergeCells(m); } catch (e) { } });
      const p = P.find(x => x[0] === ym), yy = ym.slice(2, 4), mm = ym.slice(5);
      ws.getCell('B1').value = (p ? `${p[1].slice(2, 4)}년 ${p[1].slice(5, 7)}월 ${p[1].slice(8, 10)}일 ~ ` : '') + `${yy}년 ${mm}월 사고리스트`;
      const L = all.filter(r => r.ym === ym).sort((a, b) => (b.d || '').localeCompare(a.d || ''));
      if (L.length > 99) over = Math.max(over, L.length);
      L.forEach((r, i) => { const n = 4 + i; [['C', r.name], ['D', r.ord], ['E', r.kind], ['F', dot(r.d)], ['G', dot(r.actD)], ['H', r.det ? r.txt : '(내용 없음)'], ['I', r.act]].forEach(([c, v]) => (ws.getCell(c + n).value = v || null)); if (i >= 99) ws.getCell('B' + n).value = i + 1; });
      parts.forEach((x, i) => (ws.getCell('K' + (4 + i)).value = x));
      mem.forEach((x, i) => { ws.getCell('W' + (4 + i)).value = x[0]; ws.getCell('X' + (4 + i)).value = x[1]; });
    }
    wb.removeWorksheet(t.id); wb.calcProperties.fullCalcOnLoad = true;
    const buf = await wb.xlsx.writeBuffer();
    A.saveBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), Z.ym ? `${Z.ym.slice(2, 4)}년 ${+Z.ym.slice(5)}월 사고현황.xlsx` : `${Z.year.slice(2)}년 사고현황.xlsx`);
    A.toast('엑셀을 내려받았습니다' + (over ? ` · 한 달 ${over}건은 양식 합계 칸(99건) 밖까지 적혔습니다` : ''));
  }

  // ------------------------------------------------ 분석용 내보내기 (정리된 엑셀 → Claude에 올려 분석)
  function exportAna() {
    const today = A.S.today, cur = ymOf(today);
    const R = [['sel', Z.ym ? ymLab(Z.ym) + ' (지금 고른 달)' : Z.year + '년 (지금 고른 해)', Z.ym || Z.year + '-01', Z.ym || Z.year + '-12'], ['m1', '지난달 ' + ymLab(prevYm(cur)), prevYm(cur), prevYm(cur)],
      ['m3', '최근 3개월 (' + ymLab(prevYm(prevYm(cur))) + ' ~ ' + ymLab(cur) + ')', prevYm(prevYm(cur)), cur], ['y', today.slice(0, 4) + '년 전체', today.slice(0, 4) + '-01', today.slice(0, 4) + '-12'], ['all', '모든 자료', '2000-01', '9999-12']];
    A.modal(`<h3>분석용 내보내기</h3>
      <div class="note" style="margin-top:0">정리된 엑셀(캡처 제외)을 받습니다. 이 파일을 Claude에 올리고 <b>"사고 분석해줘"</b>라고 하면 분석 보고서를 받을 수 있습니다.</div>
      <div class="accrg">${R.map(([k, t], i) => `<label><input type="radio" name="arg" value="${k}" ${i === 0 ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</div>
      <div class="acts"><button data-c>취소</button><button class="primary" data-s>내려받기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $('[data-s]', bg).onclick = async () => {
        const k = ($('input[name=arg]:checked', bg) || {}).value, r = R.find(x => x[0] === k); if (!r) return;
        $('[data-s]', bg).disabled = true;
        try { const D = await A.api('accList', { from: r[2], to: r[3] }); await anaXlsx(rowsOf(D), r[1], D); close(); }
        catch (e) { A.toast(e.message, true); $('[data-s]', bg).disabled = false; }
      };
    }, 'md');
  }
  async function anaXlsx(L, label, D) {
    if (!L.length) throw new Error('이 기간에 사고가 없습니다');
    const EJ = await A.loadLib('ExcelJS', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
    const wb = new EJ.Workbook(); const font = { name: '맑은 고딕', size: 10 }, bold = { name: '맑은 고딕', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    L = L.slice().sort((a, b) => (a.ym + (a.d || '')).localeCompare(b.ym + (b.d || '')));
    const head = (ws, cols) => { ws.columns = cols.map(([h, w]) => ({ header: h, width: w })); const r = ws.getRow(1); r.font = bold; r.alignment = { vertical: 'middle' }; r.height = 20;
      r.eachCell(c => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F5FBF' } })); ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.autoFilter = { from: 'A1', to: { row: 1, column: cols.length } }; };
    const g = wb.addWorksheet('안내');
    g.columns = [{ width: 18 }, { width: 90 }];
    [['파일', '조립팀 사고 분석용 자료 (업무데이터 웹에서 내보냄)'], ['기간', label], ['만든 날', A.S.today + ' · ' + A.S.me.name], ['사고 건수', L.length + '건 (웹 등록 ' + L.filter(r => r.src === 'web').length + ' · 엑셀로 올린 자료 ' + L.filter(r => r.src === 'xl').length + ')'], [],
     ['시트', '사고목록 : 한 줄 = 사고 한 건'], ['', '제품목록 : 한 줄 = 사고에 들어간 제품 하나 (사고번호로 연결)'], ['', '월별 : 달 · 구분별 건수'], [],
     ['칸 설명', '출처 = 웹(사고 메뉴에서 등록) / 엑셀(월말데이터에 올린 사고 파일 · 제품 목록 없음)'], ['', '귀속월 = 접수(등록)한 날이 들어가는 업무데이터 달 (2026-12-24부터 · 그 전 등록분은 출고일 기준)'], ['', '구분 = 오조립 · 파손 · 오발송 · 미발송 · 품질지적 · 지시불이행'],
     ['', '내용 = 증상 자세히 (분석할 때 이 글로 증상을 묶음) · 처리일 빈칸 = 처리 전'], ['', '이름 · 주문번호는 조립팀 내부 자료입니다. 밖으로 보낼 땐 지우고 보내세요'], [],
     ['분석 요청 예시', '이 파일로 사고 분석 보고서를 만들어줘. 구분별 · 증상(내용)별 경향, 같은 제품코드 반복, 그룹 · 사람별 반복, 지난달 대비 변화, 바로 할 수 있는 개선점을 정리해줘']]
      .forEach(r => { const x = g.addRow(r); x.font = font; x.getCell(1).font = { name: '맑은 고딕', size: 10, bold: true }; x.getCell(2).alignment = { wrapText: true, vertical: 'top' }; });
    const s = wb.addWorksheet('사고목록');
    head(s, [['사고번호', 9], ['출처', 7], ['귀속월', 9], ['출고일', 11], ['주문번호', 16], ['이름', 9], ['그룹', 8], ['구분', 10], ['내용', 50], ['처리', 24], ['처리일', 11], ['제품 수', 8], ['제품코드', 28], ['제품명', 60], ['캡처', 6], ['등록', 16]]);
    L.forEach((r, i) => { r._n = i + 1; const x = s.addRow([r._n, r.src === 'web' ? '웹' : '엑셀', r.ym, r.d || '', r.ord, r.name, r.grp, r.kind, r.det ? r.txt : '(내용 없음)', r.act, r.actD || '', (r.prods || []).length,
      (r.prods || []).map(p => p.code).filter(Boolean).join(', '), (r.prods || []).map(p => p.name).filter(Boolean).join(' / '), r.nimg || 0, r.src === 'web' ? (r.by || '') + ' ' + String(r.at || '').slice(0, 10) : '']); x.font = font; x.alignment = { vertical: 'top', wrapText: false }; });
    const p = wb.addWorksheet('제품목록');
    head(p, [['사고번호', 9], ['귀속월', 9], ['출고일', 11], ['주문번호', 16], ['이름', 9], ['그룹', 8], ['구분', 10], ['제품코드', 12], ['제품명', 70], ['수량', 7]]);
    L.forEach(r => (r.prods || []).forEach(q => { const x = p.addRow([r._n, r.ym, r.d || '', r.ord, r.name, r.grp, r.kind, q.code, q.name, q.qty === '' ? '' : +q.qty || q.qty]); x.font = font; }));
    const m = wb.addWorksheet('월별');
    const yms = Array.from(new Set(L.map(r => r.ym))).sort();
    head(m, [['귀속월', 10]].concat(KINDS.map(k => [k, 10])).concat([['합계', 9], ['사고 난 인원', 12]]));
    yms.forEach(ym => { const X = L.filter(r => r.ym === ym), x = m.addRow([ym].concat(KINDS.map(k => X.filter(r => r.kind === k).length)).concat([X.length, new Set(X.map(r => r.name)).size])); x.font = font; });
    const buf = await wb.xlsx.writeBuffer();
    A.saveBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `사고 분석용 (${label.replace(/[\\/:*?"<>|()]/g, '').replace(/\s+/g, ' ').trim()}).xlsx`);
    A.toast('분석용 엑셀을 내려받았습니다 · Claude에 올려 "사고 분석해줘"');
  }

  // ------------------------------------------------ 관리자 설정 : 사고 담당 카드
  async function adminCard(el) {
    if (!el) return;
    let wf = '';
    const draw = (L, from) => {
      if (from) wf = from;
      const today = A.S.today || '', ys = [-2, -1, 0, 1, 2, 3].map(k => { const d = new Date(+today.slice(0, 4), +today.slice(5, 7) - 1 + k, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); });
      if (wf && !ys.includes(wf)) ys.unshift(wf);
      const fc = el.closest('details') && el.closest('details').querySelector('[data-cnt]'); if (fc) fc.textContent = L.length + '명';   // v37.65 : 접힌 줄에 인원 표시
      el.innerHTML = `<div class="muted">사고를 등록 · 고칠 수 있는 사람 (관리자는 기본) · 전체 그룹 사고를 봄</div>
        <div class="row" style="gap:8px;margin:6px 0 10px;font-size:13px"><b>웹 등록 시작 달</b><select id="adwf" ${A.S.me.ro ? 'disabled' : ''}>${ys.map(y => `<option value="${y}" ${y === wf ? 'selected' : ''}>${ymLab(y)}</option>`).join('')}</select><span class="muted">이 달부터 [사고] 메뉴에서 등록 · 그 전 달은 엑셀로 관리한 자료 (엑셀 업로드는 v29.72부터 막힘)</span></div>
        <table class="list"><thead><tr><th>이름</th><th>그룹</th><th>계정</th><th></th></tr></thead><tbody>
        ${L.map(v => `<tr><td><b>${esc(v.name)}</b></td><td>${esc(v.grp || '-')}</td><td>${v.reg ? '<span class="lst ok">등록됨</span>' : '<span class="muted">[처음 등록] 전</span>'}</td><td>${A.S.me.ro ? '' : `<button class="danger sm" data-ad="${esc(v.name)}">빼기</button>`}</td></tr>`).join('') || '<tr><td colspan="4" class="muted" style="padding:12px">없음 · 관리자만 등록할 수 있습니다</td></tr>'}</tbody></table>
        ${A.S.me.ro ? '' : `<div class="row" style="gap:8px;margin-top:10px"><input id="adn" list="adppl" placeholder="인원 명단의 이름" autocomplete="off" style="max-width:200px"><datalist id="adppl"></datalist><button class="primary" id="adadd">+ 사고 담당 추가</button></div>`}`;
      $$('[data-ad]', el).forEach(b => (b.onclick = async () => { if (!(await A.confirmBox(`<b>${esc(b.dataset.ad)}</b> 님을 사고 담당에서 뺄까요?`, '빼기'))) return; try { cur = (await A.api('accAdmins', { mode: 'del', name: b.dataset.ad })).admins; draw(cur); A.toast('뺐습니다'); } catch (e) { A.toast(e.message, true); } }));
      if ($('#adwf', el)) $('#adwf', el).onchange = async e => { try { const r = await A.api('accAdmins', { mode: 'from', ym: e.target.value }); draw(r.admins, r.webFrom); Z.data = null; A.toast('웹 등록 시작 달 : ' + ymLab(r.webFrom)); } catch (er) { A.toast(er.message, true); draw(cur); } };
      const dl = $('#adppl', el); if (dl && A.peopleNames) dl.innerHTML = A.peopleNames().map(n => `<option value="${esc(n)}">`).join('');
      if ($('#adadd', el)) $('#adadd', el).onclick = async () => { const n = A.normName($('#adn', el).value); if (!n) return A.toast('이름을 넣으세요', true); try { cur = (await A.api('accAdmins', { mode: 'add', name: n })).admins; draw(cur); A.toast(n + ' 사고 담당 추가 · 다시 로그인하면 [사고] 메뉴에서 등록할 수 있습니다'); } catch (e) { A.toast(e.message, true); } };
    };
    let cur = [];
    try { const r = await A.api('accAdmins', {}); cur = r.admins || []; draw(cur, r.webFrom); } catch (e) { el.innerHTML = `<span class="muted">사고 담당을 불러오지 못했습니다 : ${esc(e.message)}</span>`; }
  }

  window.ACC = { init, render, adminCard, reset: () => { Z.data = null; Z.year = null; Z.ym = null; Z.mode = '월간'; Z.range = null; Z.detail = false; Z.seq = (Z.seq || 0) + 1; Z.q = ''; Z.nameQ = ''; Z.fk = ''; Z.fg = ''; }, _t: { gridFromText, gridFromHtml, guessMap, applyMap, lineProds, rowsOf } };
})();
