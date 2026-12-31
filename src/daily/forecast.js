  const TBF = { all: () => true, nm: r => r.title !== '매니저', nmp: r => r.title !== '매니저' && r.title !== '파트장' };
  const teamSum = (rows, b, groups) => { const L = (rows || []).filter(r => (!groups || !groups.length || groups.includes(r.grp)) && TBF[b](r)), inc = L.filter(r => r.inc), sum = inc.reduce((a, r) => a + r.score, 0);
    return { n: inc.length, sum, avg: inc.length ? sum / inc.length : null, pend: L.filter(r => r.pend).length, people: new Set(inc.map(r => r.name)).size }; };
  // 확인 필요 목록 → 담당 매니저 확인 창 (출근 / 지원 / 교육 / 휴무)
  const CK = [['present', '출근'], ['support', '지원'], ['training', '교육'], ['leave', '휴무']];
  function confirmModal(rows, ym, after, reminder = false) {
    const mine = r => isAdm() || (S.me.mg || []).includes(r.grp);
    let L=[],includeHistory=false;
    const draw = (bg) => {
      const accessible=rows.filter(r=>mine(r)), pending=accessible.filter(r=>r.pend&&!r.conf), history=accessible.filter(r=>r.conf);
      L=accessible.filter(r=>(r.pend&&!r.conf)||(includeHistory&&r.conf)).sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,'ko'));
      const toggle=$('[data-ck-history]',bg);toggle.textContent=(includeHistory?'확인 이력 숨기기':'확인 이력 보기')+' ('+history.length+'건)';toggle.setAttribute('aria-pressed',String(includeHistory));
      $('[data-ck-count]',bg).textContent='미확인 '+pending.length+'건';toggle.onclick=()=>{includeHistory=!includeHistory;draw(bg);};
      if (reminder) $('[data-n]',bg).textContent=pending.length?'나중에':'닫기';
      $('.ckl', bg).innerHTML = L.length ? `<table class="list"><thead><tr><th>날짜</th><th>이름</th><th>그룹</th><th>상태</th><th>확인</th></tr></thead><tbody>${L.map((r, i) => `<tr><td>${dLabel(r.date)}</td><td><b>${esc(r.name)}</b>${r.title ? ' <span class="rtag">' + esc(r.title) + '</span>' : ''}</td><td>${gdot(r.grp)}</td><td>${esc(r.st)}${r.by ? `<br><small class="muted">${esc(r.by)}</small>` : ''}</td>
        <td class="ckb">${CK.filter(([k]) => !(r.zero && k === 'leave')).map(([k, t]) => [k, r.zero && k === 'present' ? '0점 맞음' : t]).map(([k, t]) => `<button class="sm ${r.conf === k ? 'primary' : ''}" data-ck="${i}|${k}" ${isRO() ? 'disabled' : ''}>${t}</button>`).join('')}${r.conf && !isRO() ? `<button class="sm" data-ck="${i}|" title="확인 지우기">✕</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="muted" style="padding:16px">확인할 사람이 없습니다</div>';
      $$('[data-ck]', bg).forEach(b => (b.onclick = async () => { const [i, k] = b.dataset.ck.split('|'), r = L[+i]; b.disabled = true;
        try { await api('attConfirm', { name: r.name, date: r.date, kind: k }); r.conf = k; r.pend = !k; r.st = k ? CK.find(x => x[0] === k)[1] + ' 확인' : r.zero ? '실적 0' : '미입력 · 확인 필요';
          if (k === 'leave') toast(r.name + ' ' + dLabel(r.date) + ' : 휴무로 표시 · 연차·휴무 등록은 따로 해 주세요'); else toast(r.name + ' ' + dLabel(r.date) + (k ? ' : ' + CK.find(x => x[0] === k)[1] + ' 확인' : ' : 확인 지움'));
          S._dirtyAtt = true; draw(bg); } catch (e) { toast(e.message, true); b.disabled = false; } })); };
    modal(`<h3>출근 확인 <small class="muted">${ymLabel(ym)} · 담당 그룹</small></h3>
      ${reminder?'<p class="note">담당 그룹에 미확인 건이 있습니다. 지원 근무한 날은 [지원]을 눌러 확인해 주세요.</p>':''}
      <div class="muted" style="font-size:12px;line-height:1.6;margin-bottom:8px">휴무 기록이 없는데 업무데이터가 없거나 실적이 0인 날입니다. <b>지원</b>은 해당 날짜의 실적 유무와 관계없이 귀속월 실제 실적 평균, <b>교육</b>은 전날까지 평균으로 채우고, <b>출근</b>은 0점으로 팀 효율에 넣습니다. <b>휴무</b>는 팀 효율에서 빼며 연차 등록은 따로 해야 합니다. 매니저의 휴무·지원 근거가 없는 평일 0점은 자동 출근으로 처리합니다.</div>
      <div class="row" style="justify-content:space-between;margin-bottom:8px"><b data-ck-count></b><button class="sm" data-ck-history aria-pressed="false">확인 이력 보기</button></div><div class="ckl" style="max-height:60vh;overflow:auto"></div><div class="acts"><button data-n>닫기</button></div>`, (bg, close) => {
      draw(bg);
      const dismiss = $('[data-n]', bg);
      dismiss.onclick = () => { close(); if (S._dirtyAtt) { S._dirtyAtt = false; attReset(); after && after(); } };
      if (reminder) {
        bg._lock = true;
        bg.onkeydown = e => { if (e.key === 'Escape') dismiss.click(); };
        dismiss.focus();
      }
    }, 'wide');
  }
  const adjTag = a => a ? `<span class="adjt ${a.kind || 'none'}" title="${esc(a.reason + (a.base != null ? ' · 기준 평균 ' + f2(a.base) + ' (' + a.source + ')' : '') + ' · 실제 ' + f2(a.actual) + (a.kind === 'support' ? ' · 지원 평가 ' : ' + 지원 ') + f2(a.support))}">${esc(a.kind === 'training' ? '교육' : a.kind === 'support' ? '지원' : a.kind === 'adjusted' ? '보정' : '!')}</span>` : '';
  const hmSpan = p => p.uid ? `<span class="ddhm" data-hm="${esc(p.uid)}"></span>` : '';            // 이번 달 달성일 · 미달일 (뒤에서 채움)
  const TBASE = [['all', '모든 인원'], ['nm', '매니저 제외'], ['nmp', '매니저·파트장 제외']];
  const tBase = () => { if (!S.tbase) { try { S.tbase = localStorage.getItem('tbase') || 'nm'; } catch (e) { S.tbase = 'nm'; } } return TBASE.some(x => x[0] === S.tbase) ? S.tbase : 'nm'; };
  // ── v33.67 : 마감 예측 (일일 업무현황 오늘 · 매니저 이상) — 관리툴 "조립처리 상황" 붙여넣기 → 종료 예상 · 마감 시 남는 물량
  const FC_DEF = { start: '10:00', lunch: ['13:00', '14:00'], close: '19:30', wipP: 50, stbP: 90, open: '14:00' };   // open : 이 시각부터 마감 예측 사용 (v33.82)
  const fcNowM = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); }, fcLocked = () => false;   // v34.26 : 14시 잠금 해제 — 언제든 분석 (14시 전 예상 시각은 '참고' 표시)
  const canFc = () => !!(S.me && (S.me.role === '매니저' || S.me.role === '관리자') && !(S.fc && !S.fc.loading && !S.fc.canRep));   // v34.10 : 조직도 매니저 8명만 (서버 확인 후 숨김)
  const fcHm = s => { const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : null; };
  const fcFmt = m => { if (m == null || !isFinite(m)) return '-'; m = Math.round(m); const d = Math.floor(m / 1440); m -= d * 1440; return (d ? '다음날 ' : '') + String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const fcF1 = v => v == null || !isFinite(v) ? '-' : (Math.round(v * 10) / 10).toLocaleString();
  const fcCfg = () => Object.assign({}, FC_DEF, (S.fc && S.fc.cfg) || {});
  const fcOff = (t, C) => { const tm = ((t % 1440) + 1440) % 1440, a = fcHm(C.lunch[0]), b = fcHm(C.lunch[1]); return tm < fcHm(C.start) || (a != null && b != null && tm >= a && tm < b); };
  const fcWork = (a, b, C) => { let w = 0; for (let t = a; t < b; t++) if (!fcOff(t, C)) w++; return w; };   // 분 (출근 전 · 점심 제외)
  const fcAdd = (a, need, C) => { let t = a, w = 0; while (w < need && t < a + 2880) { if (!fcOff(t, C)) w += (t % 1440) >= 900 ? 0.8 : 1; t++; } return t; };   // v34.48 : 15시 이후 속도 0.8배 (지난 기록 기준 · 요약과 같게)
  // v34.85 검증 : 상황판 붙여넣기 6구간(11/30·12/1·12/7)으로 맞춰 보니 0.75~0.8이 가장 잘 맞음(평균 오차 7~10%) · 1.0(감속 없음)은 +28% 과대 → 0.8 유지
  function fcParse(raw) {
    const L = String(raw || '').replace(/\r/g, '').split('\n'), num = s => { const v = parseFloat(String(s || '').replace(/,/g, '')); return isFinite(v) ? v : 0; };
    const R = { out: [], outTot: null, proc: [], procTot: null, cards: [], people: [], miss: [] };
    let i = L.findIndex(l => /^출력현황/.test(l.trim()));
    if (i >= 0) for (let j = i + 1; j < L.length; j++) { const c = L[j].split('\t').map(x => x.trim()); if (/^처리현황/.test(c[0])) break; const m = (c[1] || '').match(/^(\d+)\s*\/\s*(\d+)/); if (!m) continue; const o = { k: c[0], units: +m[1], orders: +m[2], conv: num(c[2]) }; if (c[0] === '합계') R.outTot = o; else R.out.push(o); }
    i = L.findIndex(l => /^처리현황/.test(l.trim()));
    if (i >= 0) for (let j = i + 1; j < L.length; j++) { const c = L[j].split('\t').map(x => x.trim()); if (c.length < 4 || c[0] === '분류') continue; const o = { k: c[0], wait: num(c[1]), wip: num(c[2]), done: num(c[3]) }; if (c[0] === '합계') { R.procTot = o; break; } R.proc.push(o); }
    let sec = '';
    for (let j = 0; j < L.length; j++) {
      const t = L[j].trim(); if (/^\(\s*\d+\s*\)$/.test(t) && j > 0) { sec = L[j - 1].trim(); continue; }
      const m = t.match(/^(\d{1,2})\s*:\s*(\d{2})\s*-\s*(\d+)$/); if (!m) continue;
      const a = (L[j + 1] || '').trim().match(/^(.*?)\s*\/\s*([\d.]+)\s*대$/), on = (L[j + 3] || '').trim().match(/^(\d+)\s*\/\s*(\d+)\s*대$/), ws = (L[j + 4] || '').trim().match(/^(.+?)\s*\/\s*(준비중|조립중|조립완료|안정화중|반조중|반조완료)$/);
      if (!a || !on || !ws) continue;
      R.cards.push({ sec, t: m[1].padStart(2, '0') + ':' + m[2], ship: a[1], conv: num(a[2]), type: (L[j + 2] || '').trim().split('/')[0].trim(), no: on[1], units: +on[2], who: ws[1], st: ws[2] }); j += 4;
    }
    i = L.findIndex(l => /^이름\t조립중\t조립완료\t환산/.test(l));
    if (i >= 0) { const hd = L[i].split('\t').map(x => x.trim()), W = hd.length; let g = ''; for (let j = i + 1; j < L.length; j++) { let c = L[j].split('\t').map(x => x.trim()); if (c.length < 4) continue; if (c.length > W) { g = c[0]; c = c.slice(1); } let nm = c[0], off = false; if (/^\(연차\)/.test(nm)) { off = true; nm = nm.replace(/^\(연차\)\s*/, ''); } const ty = {}; let os = 0; for (let k = 4; k < W; k++) { const v = num(c[k]); if (v > 0) { const t = hd[k].replace(/OS$/, ''); ty[t] = (ty[t] || 0) + v; if (/OS$/.test(hd[k])) os += v; } } R.people.push({ grp: g, name: nm, off, wip: num(c[1]), done: num(c[2]), ty, os }); } }   // ○○OS = OS 설치까지 한 조립 (대수에 포함, os = 그중 OS 건수)
    { const bm = String(raw || '').match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*조립처리\s*상황/); if (bm) R.bd = String(bm[1]).padStart(2, '0') + '-' + String(bm[2]).padStart(2, '0'); }
    if (!R.outTot) R.miss.push('출력현황'); if (!R.procTot) R.miss.push('처리현황'); if (!R.people.length) R.miss.push('인원표'); if (!R.cards.length) R.miss.push('주문 카드');
    return R;
  }
  function fcHtmlText(html) {   // v36.56 : 관리툴 화면(HTML) → 복사·붙여넣기와 같은 글 (화면을 띄우지 않고 글자만)
    const D = new DOMParser().parseFromString(String(html || ''), 'text/html'), out = [], BL = /^(DIV|P|LI|UL|OL|DL|DT|DD|TABLE|TBODY|THEAD|FORM|H[1-6]|SECTION|CENTER)$/, one = e => e.textContent.replace(/\s+/g, ' ').trim();
    let cur = ''; const nl = () => { const t = cur.replace(/[ \n\r\u00a0]+/g, ' ').trim(); if (t) out.push(t); cur = ''; };
    const walk = n => { for (const c of n.childNodes) {
      if (c.nodeType === 3) { cur += c.nodeValue.replace(/\s+/g, ' '); continue; } if (c.nodeType !== 1 || /^(SCRIPT|STYLE|SELECT|OPTION|NOSCRIPT|TEXTAREA|HEAD)$/.test(c.tagName)) continue;
      if (c.tagName === 'BR') { nl(); continue; }
      if (c.tagName === 'TR') { nl(); if (c.querySelector('table,.aseem_inner_box,div')) { for (const d of c.children) { walk(d); nl(); } } else { const L = [...c.children].map(one); if (L[0] === '') L.shift(); if (L.length) out.push(L.join('\t')); } continue; }
      if (BL.test(c.tagName)) { nl(); walk(c); nl(); } else walk(c); } };
    walk(D.body); nl(); return out.join('\n');
  }
  // v36.56 : 상황판 자동 읽기 (사양검토 도우미가 조립 출력 직후마다 화면을 건네줌, 시각은 FC_AT) — 붙여넣기와 같은 계산·같은 저장
  document.documentElement.dataset.fcx = '1'; document.documentElement.dataset.prex = '2';
  function fcTake(r) { if (S._fcOt) S._fcOt.at = 0; const F = S.fc = S.fc || { cfg: null, snaps: [] }; F.canRep = !!r.canRep; F.early = +r.early || 0; F.cfg = r.cfg || F.cfg || {}; F.snaps = r.snaps || []; F.last = r.last || null; ['base', 'prt', 'roster', 'pace', 'tgt', 'team', 'carry', 'pcarry', 'skill'].forEach(k => { F[k] = r[k] || F[k] || null; }); F.prt = F.prt || []; F.roster = F.roster || []; F.pace = F.pace || []; F.tgt = F.tgt || []; F.pace2 = F.pace2 || []; F.prev = r.prev || null; F.pcd = r.pcd || null; F.loading = false; F.slot = fcSlot(); }
  // v36.84 : 읽는 시각 = 조립 출력(매시 07·27·47분, 토요일 05분) 직후 · 야근하는 날은 20:50까지 (도우미 bg.js 와 같은 표)
  const FC_AT = d => { const T = []; for (let h = 10; h <= 20; h++) (d === 6 && h < 19 ? [10, 40] : h === 17 ? [15, 45] : [10, 30, 50]).forEach(m => { T.push(h * 60 + m); }); return T; };
  const fcSlot = () => { const m = fcNowM() - 2; return FC_AT(new Date().getDay()).filter(t => t <= m).length; };
  const fcChipRe = () => { const el = $('#fcchip'); if (el && canFc()) el.outerHTML = fcChipHtml(); };
  function fcRedraw() { const el = $('#fcchip'); if (el) el.outerHTML = fcChipHtml(); const fo = $('#fcout'); if (fo && S.fcK && !fo.querySelector('#fhout')) { fo.innerHTML = fcView(S.fcK); const h = $('#fcat'); if (h) h.innerHTML = fcHead(); } }
  function fcFromLast() {   // 마지막 분석(다른 매니저·자동)으로 화면 만들기
    const L = S.fc && S.fc.last; if (!L || !L.r || !L.r.cards) return;
    try { const now = fcHm(L.t) || 0, K = fcBuild(L.r, now, fcCfg(), L.extra == null || L.extra === '' ? null : +L.extra || 0, +L.carry || 0, (S.fc.snaps || []).filter(x => x.s && x.s.t !== L.t)); if (K) { S.fcK = K; S.fcKDay = S.today; S.fcAt = L.t + (L.r.auto ? ' 기준 · 자동 갱신' : ' 붙여넣기 기준' + (L.by ? ' · ' + L.by : '')); } } catch (e) { }
  }
  async function fcAuto(html) {
    if (!S.me || !S.token) throw Error('웹업무데이터에 로그인해 주세요'); if (!canFc() || isRO()) throw Error('마감 예측을 볼 수 있는 매니저 계정으로 로그인해 주세요');
    const R = fcParse(fcHtmlText(html)), day = app_today(), now = fcNowM();
    if (!R.bd || R.miss.length) throw Error('상황판을 읽지 못했습니다' + (R.miss.length ? ' (' + R.miss.join(' · ') + ')' : '')); if (R.bd !== day.slice(5)) throw Error('오늘 상황판이 아닙니다 (' + R.bd + ')');
    if (R.procTot.done > 0 && !R.cards.some(c => c.st === '조립완료')) throw Error('완료 주문이 빠진 상황판입니다');
    if (S.today !== day) { S.today = day; S.fc = null; S.fcK = null; }   // 밤새 켜 둔 화면
    fcTake(await api('fc', { op: 'get' }));
    { const t = new Date(day + 'T00:00:00'); t.setDate(t.getDate() - (t.getDay() === 1 ? 2 : 1)); const y = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');   // 전 근무일 이월 자동 기록 (붙여넣기와 같음)
      if (t.getDay() !== 0 && S.fc.pcd !== y) { const cy = fcCarry(R, now); cy.auto = 1; cy.t = fcFmt(now) + ' 오늘 상황판 자동'; try { const x = await api('fc', { op: 'carryAuto', d: y, c: cy }); if (x && !x.skip) { S.fc.pcd = y; S.fc.pcarry = cy; } } catch (e) { } } }
    if (now >= 1027 && now < 1190 && fcDow(day) >= 1 && fcDow(day) <= 5 && !(S.fc.prt || []).some(x => x.d === day)) { const o = fcBoardLst(R), rows = Object.keys(o).sort().map(t => ({ t, ord: o[t], buy: 0 })); if (rows.length >= 15) try { await api('fc', { op: 'prSave', d: day, rows }); S.fc.prt.push({ d: day, r: rows.map(x => [x.t, x.ord, 0, 0, 0, 0]) }); } catch (e) { } }   // v37.16 : 오늘 출력 흐름을 상황판에서 자동 저장 (직접 올린 기록이 있으면 그대로)
    const L = S.fc.last, C = fcCfg(), extra = !L || L.extra == null || L.extra === '' ? null : +L.extra || 0, carry = L ? +L.carry || 0 : 0;   // 직접 넣은 추가 출력·이월 값은 이어 씀
    const rs = { outTot: R.outTot, procTot: R.procTot, out: R.out, proc: R.proc, cards: R.cards, people: R.people, miss: [], auto: 1 }, K = fcBuild(R, now, C, extra, carry, S.fc.snaps), t = fcFmt(now); if (K) K.prev = S.fc.prev;
    if (!K) { await api('fc', { op: 'save', early: true, s: { t, early: true, auto: 1, cards: R.cards.length }, r: rs }); S.fc.early++; S.fc.prev = fcPrevOf(R.cards, t); fcRedraw(); return { t, msg: '기록만 저장 (아직 속도 계산 전)' }; }
    const sm = Object.assign(fcSum(K.X, extra, carry), { extra, extraA: K.extra, eqU: Math.round(K.U.eq * 10) / 10, finU: K.U.mid, hiA: K.A.hi, hiU: K.U.hi, auto: 1, v: typeof APP_VER === 'undefined' ? '' : APP_VER, du: fcDu(R), pl: fcPlSm(K) });
    if (now >= fcHm(C.close) && !S.fc.snaps.some(x => x.s && fcHm(x.s.t) >= fcHm(C.close))) await api('fc', { op: 'repSave', rep: { t, r: rs, extra, carry, cfg: C, base: S.fc.base || null, pace: S.fc.pace, roster: S.fc.roster, tgt: S.fc.tgt, team: S.fc.team || null } });
    await api('fc', { op: 'save', s: sm, r: rs });
    S.fc.prev = fcPrevOf(R.cards, t); S.fcK = K; S.fcKDay = day; S.fcAt = t + ' 기준 · 자동 갱신'; S.fc.snaps.push({ at: '', by: S.me.name, s: sm }); S.fc.last = { d: day, t, by: S.me.name, r: rs, extra, carry }; fcRedraw();
    return { t, msg: '완료 예상 ' + fcPlTx(sm.pl) };
  }
  let fcBusy = null;
  window.addEventListener('message', async e => {
    if (e.source !== window || e.origin !== location.origin || !e.data) return; const m = e.data;
    if (m.__sr === 'boardNowDone') { toast(m.ok ? '지금 상황판으로 갱신했습니다' : m.msg || '갱신하지 못했습니다', !m.ok); const b = $('#fcnow'); if (b) b.disabled = false; return; }
    if (m.__sr === 'ot') { let ok = false, v = '웹업무데이터에 로그인해 주세요'; if (S.me && S.token) try { v = String(+(await api('asmOt', { date: app_today() })).min || 0); ok = true; } catch (err) { v = String(err.message || err); } return window.postMessage({ __sr: 'done', id: m.id, ok, msg: v }, location.origin); }   // v36.84 : 도우미가 오늘 공식 야근(분)을 물음
    if (m.__sr === 'pre') {   // v37.23 : 도우미가 읽은 선출고 → 목록에 바로 등록
      let ok = false, v = '웹업무데이터에 로그인해 주세요';
      if (S.me && S.token && !S.pv && !S.mpv) try { const dt = m.data || {}, x = await api('pre', dt.as ? { op: 'as', rows: dt.as } : { op: 'put', rows: dt.rows || [] }); v = String((x.added || 0) + (x.updated || 0)); ok = true; if (window.PRESHIP) window.PRESHIP.changed(); } catch (err) { v = String(err.message || err); }
      return window.postMessage({ __sr: 'done', id: m.id, ok, msg: v }, location.origin);
    }
    if (m.__sr !== 'board') return; const back = (ok, msg) => window.postMessage({ __sr: 'done', id: m.id, ok, msg: msg || '' }, location.origin);
    if (fcBusy) return back(false, '이미 갱신 중입니다'); fcBusy = 1; try { back(true, (await fcAuto(m.data && m.data.html)).msg); } catch (err) { back(false, String(err.message || err)); } finally { fcBusy = null; }
  });
  setInterval(async () => {   // 다른 매니저 화면도 읽은 직후마다 새 결과 받기 (일일 업무현황을 보고 있을 때만)
    const F = S.fc; if (!F || F.loading || F.syncing || document.hidden || !$('#fcchip') || !canFc()) return; if (F.slot == null) { F.slot = fcSlot(); return; } if (F.slot === fcSlot()) return;
    F.syncing = 1; try { const old = F.last && F.last.t; fcTake(await api('fc', { op: 'get' })); if (S.fc.last && S.fc.last.t !== old) fcFromLast(); fcRedraw(); } catch (e) { F.slot = fcSlot(); } finally { F.syncing = 0; }
  }, 60000);
  function fcCalc(R, now, C, extra, carry, snaps) {
    const P = R.procTot, wipC = R.cards.filter(c => c.st === '조립중').reduce((a, c) => a + c.conv, 0), stbC = R.cards.filter(c => c.st === '안정화중').reduce((a, c) => a + c.conv, 0);
    const prog = wipC + stbC ? (wipC * C.wipP + stbC * C.stbP) / 100 / (wipC + stbC) : C.wipP / 100;   // 조립중 50% · 안정화중 90% (카드 환산 비율로 섞음)
    const eq = P.done + P.wip * prog, hours = fcWork(fcHm(C.start), now, C) / 60, dayRate = hours > 0.2 ? eq / hours : 0;
    let recent = null;   // 오늘 앞선 분석(30분 이상 전)과 비교한 최근 속도 — 실제 흐름에 더 가까움
    const prev = (snaps || []).map(x => x.s).filter(s => s && s.t && s.eq != null && fcWork(fcHm(s.t), now, C) >= 60).pop();
    if (prev) { const h = fcWork(fcHm(prev.t), now, C) / 60, d = eq - prev.eq; if (h > 0 && d > 0) recent = { rate: dayRate > 0 ? Math.max(dayRate * 0.75, Math.min(dayRate * 1.25, d / h)) : d / h, raw: d / h, from: prev.t }; }
    const dayH = fcWork(fcHm(C.start), fcHm(C.close), C) / 60, pph = ((S.fc && S.fc.base && S.fc.base.ep > 0) ? +S.fc.base.ep : 15.7) / (dayH || 8.5);   // v33.70 : 지난달 1인 하루 평균 환산 (오늘 중간 평균 X)   // 기준 속도 = 근무 인원 × (팀 평균 일 환산 ÷ 하루 근무시간)
    const actN = R.people.filter(p => !p.off && (p.wip > 0 || p.done > 0)).length, std = actN * pph;
    const wD = Math.min(0.5, 0.5 * hours / 2), rate = recent ? recent.rate * 0.4 + dayRate * 0.6 : dayRate > 0 ? (std > 0 ? dayRate * wD + std * (1 - wD) : dayRate) : std;   // v33.81 · 출근 전·직후는 평소 속도만 : 출근 2시간 전에는 오늘 속도 비중을 줄임(아침 수치가 튀는 것 방지)   // 첫 분석 = 오늘 실제 속도 50% + 평소 기준 속도 50%
    const per = R.outTot && R.outTot.units ? R.outTot.conv / R.outTot.units : 0.9, close = fcHm(C.close);
    const sc = n => { const left = Math.max(0, P.wait + P.wip * (1 - prog) + n * per - (carry || 0)), fin = rate > 0 ? fcAdd(now, left / rate * 60, C) : null, atClose = left - rate * fcWork(now, close, C) / 60; return { n, left, fin, over: Math.max(0, atClose) }; };
    const act = R.people.filter(p => !p.off && (p.wip > 0 || p.done > 0)).map(p => Object.assign({}, p, { sp: hours > 0.2 ? (p.done + p.wip * prog) / hours : 0 }));
    const G = {}; act.forEach(p => { const g = G[p.grp] = G[p.grp] || { grp: p.grp, n: 0, wip: 0, done: 0 }; g.n++; g.wip += p.wip; g.done += p.done; });
    const late = R.cards.filter(c => c.st === '준비중' && /^1[7-9]시$|^2\d시$/.test(c.sec)).reduce((a, c) => a + c.conv, 0);
    return { P, prog, eq, hours, dayRate, recent, std, pph, rate, wD, per, now, base: sc(extra || 0), scen: [...new Set([0, 100, 200, 250, extra || 0])].sort((a, b) => a - b).map(sc), act, groups: Object.values(G), off: R.people.filter(p => p.off).length, stbN: R.cards.filter(c => c.st === '안정화중').length, late };
  }
  function fcSum(X, extra, carry) { return { t: fcFmt(X.now), eq: Math.round(X.eq * 10) / 10, done: X.P.done, wip: X.P.wip, wait: X.P.wait, rate: Math.round(X.rate * 10) / 10, fin: X.base.fin, over: Math.round(X.base.over * 10) / 10, per: X.per, extra: extra || 0, carry: carry || 0, act: X.act.length }; }
  function fcChipHtml() { fcLoad(); return fcChipHtml0(); }
  function fcLoad() {   // v33.92 : 마감 예측 자료 불러오기 (칩·리포트 버튼 공용)
    if (!S.fc) { S.fc = { cfg: null, snaps: [], loading: true }; api('fc', { op: 'get' }).then(r => { S.fc.canRep = !!r.canRep; S.fc.early = +r.early || 0; S.fc.cfg = r.cfg || {}; S.fc.snaps = r.snaps || []; S.fc.base = r.base || null; S.fc.last = r.last || null; S.fc.prt = r.prt || []; S.fc.roster = r.roster || []; S.fc.pace = r.pace || []; S.fc.carry = r.carry || null; S.fc.tgt = r.tgt || []; S.fc.team = r.team || null; S.fc.pcarry = r.pcarry || null; S.fc.prev = r.prev || null; S.fc.skill = r.skill || (S.fc && S.fc.skill) || null; S.fc.pace2 = S.fc.pace2 || []; S.fc.pcd = r.pcd || null; S.fc.loading = false; fcPaceLoad(); const fo = $('#fcout'); if (fo && S.fcK && !fo.querySelector('#fhout')) fo.innerHTML = fcView(S.fcK); const el = $('#fcchip'); if (el && !canFc()) { el.remove(); document.querySelectorAll('#fcrepw,#fcrep').forEach(x => x.remove()); } else if (el) el.outerHTML = fcChipHtml(); if (canFc()) document.querySelectorAll('#fcrepw').forEach(w => { w.outerHTML = fcRepBtn(w.dataset.d, w.dataset.p === '1'); }); }).catch(e => { S.fc.loading = false; if (!/매니저만/.test(String(e && (e.message || e)))) return; S.fc.canRep = false; document.querySelectorAll('#fcchip,#fcrepw,#fcrep').forEach(x => x.remove()); }); }
  }
  const fcCanRep = () => !!(S.fc && S.fc.canRep);   // v33.92 : 마감 리포트 = 매니저(조직도 직책)만
  function fcRepBtn(d, prev) {
    if (!S.fc || S.fc.loading) { fcLoad(); return `<span id="fcrepw" data-d="${esc(d)}" data-p="${prev ? 1 : 0}"></span>`; }
    if (!fcCanRep()) return '';
    return prev ? `<button id="fcrep" class="fcchip fcprev" type="button" data-d="${esc(d)}" title="${esc(d)} 마감 리포트"><b>📋 전날 리포트</b></button>` : `<button id="fcrep" class="fcchip" type="button" data-d="${esc(d)}"><b>📋 마감 리포트</b><span class="muted">그날 19:30 분석 기준</span></button>`;
  }
  const fcTm = v => v == null ? '-' : v >= 1380 ? '23시 이후' : fcFmt(v), fcPlTx = p => p.f != null ? fcTm(p.f) + (p.lf ? ' · 마감 시 ' + p.lf + '대 미완료' : ' · 정시 마감 가능') : fcTm(p.fu);
  // 첫 화면 띠 : 21:00에 남을 대수 — 자세히 창의 '21:00 미완료'와 같은 계산 (야근조사 참여 인원 · 없으면 전원 연장)
  function fc21(s) {
    if (!s || !s.pl) return null; try { if ((!S.fcK || S.fcKDay !== S.today) && S.fc.last && S.fc.last.t === s.t) fcFromLast(); const K = S.fcK; if (!K || S.fcKDay !== S.today || fcFmt(K.now) !== s.t || K.repDate && K.repDate !== S.today) return null;
      const Q = fcPlan(K, fcVol(K)), t = Q.close + 90, OC = fcOtCrew(K, Q), v = OC ? OC.at(t, 0) : Q.at(t, 0, Q.ot); return v == null ? null : { v: Math.round(v), fin: OC ? OC.fin : Q.fin, t, by: OC ? OC.tx + ' 기준' + (OC.missTx ? ' · ' + OC.missTx + ' 미입력은 전원 가정' : '') : fcAllTx(Q.asm) + ' 연장 기준 (야근조사 입력 전)' }; } catch (e) { return null; } }
  function fcChipHtml0() {
    const L = S.fc.snaps && S.fc.snaps[S.fc.snaps.length - 1], s = L && L.s, close = fcHm(fcCfg().close);
    if (fcLocked()) return `<button id="fcchip" class="fcchip lock" type="button" title="10시부터 상황판 붙여넣기 = 기록만 저장 · 예측은 ${esc(fcCfg().open)}부터"><b>⏱ 상황판 기록</b><span class="muted">${(() => { const n = (S.fc && S.fc.early) || 0; return n ? n + '회 저장 · ' : ''; })()}예측 ${esc(fcCfg().open)}부터</span></button>`;   // v33.99
    if (!s) return `<button id="fcchip" class="fcchip" type="button"><b>⏱ 마감 예측</b><span class="muted">관리툴 화면 붙여넣기</span></button>`;
    const stop = s.auto && fcNowM() - fcHm(s.t) > 45 && fcHm(s.t) < close, old = stop || !s.auto && (fcHm(fcFmt(new Date().getHours() * 60 + new Date().getMinutes())) - fcHm(s.t)) > 120, fins = (s.finU != null ? [s.finU] : [s.fin]).filter(v => v != null), bad = s.over > 0 || fins.some(v => v > close);
    if (s.pl && s.pl.f != null) { const p = s.pl, z = p.lf ? fc21(s) : null;   // v37.11 : 한 줄에 21:00 예상 잔여와 기준 시각만 (양매니저님 12/29) · 나머지는 마우스를 올리면
      const tt = [p.c != null ? `시간당 ${p.c}대${p.nd != null ? ` / 필요 ${p.nd}대` : ''}` : '', p.lf ? `${fcCfg().close} 잔여 ${p.lf}대 (예상 범위 ${p.l1}~${p.l2}대)` : '정시 마감 가능', z ? '21:00 = ' + z.by : '', s.auto ? '자동 갱신' : '붙여넣기 ' + (L.by || '')].filter(Boolean).join('\n');
      return `<button id="fcchip" class="fcchip ${!p.lf ? 'ok' : p.l1 > 0 ? 'bad' : 'wn'}${old ? ' old' : ''}" type="button" title="${esc(tt)}">${z && z.v ? `<span>${fcFmt(z.t)} 예상 잔여 <em>${z.v}대</em></span>` : p.lf && !z ? `<span>${fcCfg().close} 예상 잔여 <em>${p.lf}대</em></span>` : `<span>완료 예상 <em>${fcTm(z ? z.fin : p.f)}</em></span>`}<small>${esc(s.t)} 기준${stop ? ' · 갱신 멈춤' : old ? ' · 다시 붙여넣기' : ''}</small></button>`; }
    return `<button id="fcchip" class="fcchip ${bad ? 'bad' : 'ok'}${old ? ' old' : ''}" type="button" title="${esc(L.by || '')} · ${esc(L.at || '')}"><b>⏱ 마감 예측</b><span>종료 예상 <em>${fins.length > 1 && Math.abs(fins[1] - fins[0]) >= 5 ? fcFmt(fins[0]) + ' ~ ' + fcFmt(fins[1]) : fcFmt(fins[0])}</em></span><span class="${bad ? 'r' : ''}">${s.over > 0 ? '환산 ' + fcF1(s.over) + ' 이월 필요' : '마감 남는 물량 0'}</span><small>${esc(s.t)} 기준${s.extra ? ' · 추가 ' + s.extra + '대' : ''}${s.auto ? (stop ? ' · 자동 갱신 멈춤' : ' · 자동') : old ? ' · 다시 붙여넣기' : ''}</small></button>`;
  }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#fcchip')) fcOpen(); });
  if (/[?&]qtest=1/.test(location.search)) window.__fct = { bkRemind, msPaste, msParse, fcAuto, fcHtmlText, fcChipHtml, fcS: () => S, fcOpen, fcCarry, fcCarryHtml, fcRepHtml, fcPrPaste, fcPrNote, fcParse, fcCalc, fcView, fcCfg, fcFmt, fcBuild, fcTabHtml: (t, K) => fcTabHtml(t, K), fcPrParse, fcPrProf, fcSetS: o => Object.assign(S, o) };   // 시험용
  // v33.70 : 마감 예측 v2 — 한 화면 요약(환산·대수 · 오차 범위) + 세부 탭
  const FC_ST = [['조립완료', '#8daed5'], ['안정화중', '#dfc562'], ['조립중', '#d5ab8b'], ['준비중', '#cbd5e1']];
  const FC_TC = { 일반: '#4f46e5', 웍스: '#9333ea', 추천: '#db2777', 특수: '#a16207', 프리: '#0891b2', DIY: '#1e3a8a', 서버: '#475569', 특가: '#ea580c', 업글: '#9f1239' }, FC_TX = ['#7c3aed', '#be123c', '#0369a1', '#1e3a8a', '#b45309'];
  const fcTc = k => FC_TC[k] || FC_TX[[...String(k)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % FC_TX.length];
  const fcAge = (t, now) => { const m = fcHm(t); if (m == null) return 0; const d = now - m; return d < 0 ? d + 1440 : d; };   // 출력 시각이 지금보다 늦으면 전날 출력
  const fcAgeTx = a => a >= 1200 ? '전날' : Math.floor(a / 60) + '시간 ' + (a % 60) + '분';
  function fcCalcU(R, now, C, X, extra, snaps) {   // 대수 기준 (주문 카드의 대수 · 지난달 1인 하루 평균 대수)
    const B = (S.fc && S.fc.base) || {}, P = { 조립완료: 1, 안정화중: C.stbP / 100, 조립중: C.wipP / 100, 준비중: 0 };
    const by = {}; FC_ST.forEach(([k]) => { by[k] = 0; }); R.cards.forEach(c => { by[c.st] = (by[c.st] || 0) + c.units; });
    const tot = R.cards.reduce((a, c) => a + c.units, 0) + (extra || 0), eq = R.cards.reduce((a, c) => a + c.units * (P[c.st] || 0), 0);
    const dayRate = X.hours > 0.2 ? eq / X.hours : 0, dayH = fcWork(fcHm(C.start), fcHm(C.close), C) / 60 || 8.5, std = X.act.length * (B.np > 0 ? +B.np : 11.7) / dayH;
    let recent = null; const prev = (snaps || []).map(x => x.s).filter(s => s && s.t && s.eqU != null && fcWork(fcHm(s.t), now, C) >= 60).pop();
    if (prev) { const h = fcWork(fcHm(prev.t), now, C) / 60, d = eq - prev.eqU, dr = X.hours > 0.2 ? eq / X.hours : 0; if (h > 0 && d > 0) recent = { rate: dr > 0 ? Math.max(dr * 0.75, Math.min(dr * 1.25, d / h)) : d / h, raw: d / h, from: prev.t }; }   // v34.46 : 60분 이상 · 오늘 평균 ±25%
    const wD = Math.min(0.5, 0.5 * X.hours / 2), rate = recent ? recent.rate * 0.4 + dayRate * 0.6 : dayRate > 0 ? dayRate * wD + std * (1 - wD) : std;
    const err = B.np > 0 && B.np_sd > 0 ? Math.min(0.3, Math.max(0.06, B.np_sd / B.np)) : 0.1;
    return fcBand({ tot, eq, by, left: Math.max(0, tot - eq), rate, dayRate, std, recent, err, ext: extra || 0 }, now, C);
  }
  function fcBand(Y, now, C) {   // 시간당 처리 ±오차 → 종료 시각 범위 · 마감까지 처리 가능량
    const close = fcHm(C.close), h = Y.rate > 0 ? Y.left / Y.rate : null;
    Y.mid = h == null ? null : fcAdd(now, h * 60, C); Y.lo = h == null ? null : fcAdd(now, h / (1 + Y.err) * 60, C); Y.hi = h == null ? null : fcAdd(now, h / Math.max(0.5, 1 - Y.err) * 60, C);
    Y.cap = Y.rate * (fcWork(now, close, C) - fcWork(Math.max(now, 900), close, C) * 0.2) / 60; Y.marg = Y.cap - Y.left; Y.close = close; return Y;
  }
  function fcCalcA(R, now, C, X, extra, carry) {   // 환산 기준 (기존 계산 · 막대는 주문 카드 환산)
    const B = (S.fc && S.fc.base) || {}, by = {}; FC_ST.forEach(([k]) => { by[k] = 0; }); R.cards.forEach(c => { by[c.st] = (by[c.st] || 0) + c.conv; });
    const err = B.ep > 0 && B.ep_sd > 0 ? Math.min(0.3, Math.max(0.06, B.ep_sd / B.ep)) : 0.1, left = X.base.left;
    return fcBand({ tot: X.P.wait + X.P.wip + X.P.done + (extra || 0) * X.per, eq: X.eq, by, left, rate: X.rate, dayRate: X.dayRate, std: X.std, recent: X.recent, err, ext: (extra || 0) * X.per, car: carry || 0 }, now, C);
  }
  // v37.39 : 주문 카드 환산을 조립자가 누르는 웹 기준으로 — 관리툴 환산은 조립 전에는 검수 · 안정화 몫이 빠져 있음(안정화중 +0.17, 완료 +0.3) → 종류별 1대당 평균 차이를 더함
  //   12/14~30 주문 2,666건 · 하루 합계 평균 오차 1.5% (DIY · 서버 · 그 외는 자료가 적어 어림값) · 상황판 그대로 표와 대수 예측은 건드리지 않음
  const FC_WC = { 일반: 0.39, 추천: 0.42, 웍스: 0.5, 특수: 0.65, 프리: 0.74, DIY: 0.54, 서버: 1 };
  const fcWc = c => { const v = isFinite(+c.units) ? +c.units : 1, k = Object.keys(FC_WC).find(x => String(c.type || '').includes(x)); return (+c.conv || 0) + v * ((k ? FC_WC[k] : 0.44) - (c.st === '조립완료' ? 0.3 : c.st === '안정화중' ? 0.17 : 0)); };
  function fcTypes(R, X, now, C) {   // 분류별 : 대수 처리율 · 종료 예상(환산 속도를 처리 비율로 나눔)
    const P = { 조립완료: 1, 안정화중: C.stbP / 100, 조립중: C.wipP / 100, 준비중: 0 }, M = {};
    R.cards.forEach(c => { const k = c.type || '기타', m = M[k] = M[k] || { k, n: 0, u: 0, ue: 0, a: 0, ae: 0, by: {}, byA: {} }; m.n++; m.u += c.units; m.ue += c.units * (P[c.st] || 0); const w = fcWc(c); m.a += w; m.ae += w * (P[c.st] || 0); m.by[c.st] = (m.by[c.st] || 0) + c.units; m.byA[c.st] = (m.byA[c.st] || 0) + w; });
    const eqT = R.cards.reduce((a, c) => a + (+c.conv || 0) * (P[c.st] || 0), 0) || 1;   // X.rate 가 관리툴 환산 속도라 같은 비율로 웹 환산 속도로 바꿈
    return Object.values(M).filter(m => m.u > 0).map(m => { const r = X.rate * m.ae / eqT, left = m.a - m.ae; m.rate = r; m.leftA = left; m.leftU = m.u - m.ue; m.fin = m.a <= 0 ? null : left <= 0.05 ? now : r > 0 ? fcAdd(now, left / r * 60, C) : null; m.late = m.a > 0 && (m.fin == null || m.fin > fcHm(C.close)); return m; }).sort((a, b) => b.u - a.u);
  }
  function fcSecs(R, now) {
    const P = {}; R.cards.forEach(c => { const k = c.sec || '기타', m = P[k] = P[k] || { k, n: 0, u: 0, a: 0, by: {}, byA: {}, wN: 0, wU: 0, wA: 0, old: null, oldAge: -1 }; const w = fcWc(c); m.n++; m.u += c.units; m.a += w; m.by[c.st] = (m.by[c.st] || 0) + c.units; m.byA[c.st] = (m.byA[c.st] || 0) + w;
      if (c.st === '준비중') { m.wN++; m.wU += c.units; m.wA += w; const ag = fcAge(c.t, now); if (ag > m.oldAge) { m.oldAge = ag; m.old = c.t; } } });
    const hr = k => { const m = String(k).match(/^0?(\d{1,2})시$/); return m ? +m[1] : null; };
    return Object.values(P).sort((a, b) => { const x = hr(a.k), y = hr(b.k); if (x == null && y == null) return 0; if (x == null) return -1; if (y == null) return 1; return x - y; });
  }
  const fcStk = (by, tot, lab) => `<div class="fc2sb">${FC_ST.map(([k, c]) => by[k] > 0 ? `<i style="width:${(100 * by[k] / (tot || 1)).toFixed(2)}%;background:${c}" title="${k} ${fcF1(by[k])}">${lab && by[k] / (tot || 1) > 0.06 ? `<b>${Math.round(by[k])}</b>` : ''}</i>` : '').join('')}</div>`;
  const fcLg = () => `<div class="fc2lg">${FC_ST.map(([k, c]) => `<span style="--c:${c}">${k}${k === '준비중' ? ' (대기)' : ''}</span>`).join('')}</div>`;
  function fcCard(t, Y, u, sub, C, Z) {
    const warn = Y.hi == null || Y.hi > Y.close, mOk = Y.marg >= 0, tot = FC_ST.reduce((a, [k]) => a + (Y.by[k] || 0), 0), f = v => u ? Math.round(v).toLocaleString() : fcF1(v);
    const pc = k => tot ? Math.round(100 * (Y.by[k] || 0) / tot) : 0, wP = Z.wipP, sP = Z.stbP;
    const box = (k, lab, extra) => `<div class="fc2st" style="--c:${FC_ST.find(x => x[0] === k)[1]}"><small>${lab}</small><b>${f(Y.by[k] || 0)}${u}</b><em>${pc(k)}%${extra ? ' · ' + extra : ''}</em></div>`;
    const leftTx = `준비중 ${f(Y.by['준비중'] || 0)} + 조립중 ${f(Y.by['조립중'] || 0)}×${100 - wP}% + 안정화중 ${f(Y.by['안정화중'] || 0)}×${100 - sP}%${Y.ext ? ' + 추가 출력 ' + f(Y.ext) : ''}${Y.car ? ' − 넘길 ' + f(Y.car) : ''}`;
    return `<div class="fc2c ${warn ? 'fc2w' : ''}"><div class="fc2h">${t}<small>${esc(sub)}</small></div>
      <div class="fc2big">${fcFmt(Y.mid)}<span>예상 ${fcFmt(Y.lo)} ~ ${fcFmt(Y.hi)}</span></div>
      <div class="fc2sts">${box('준비중', '준비중')}${box('조립중', '조립중')}${box('안정화중', '안정화중')}${box('조립완료', '조립완료')}</div><div class="fc2sb">${['준비중', '조립중', '안정화중', '조립완료'].map(k => (Y.by[k] || 0) > 0 ? `<i style="width:${(100 * Y.by[k] / (tot || 1)).toFixed(2)}%;background:${FC_ST.find(x => x[0] === k)[1]}"></i>` : '').join('')}</div>
      <div class="fc2kv"><div><small>남은 물량</small><b>${Math.round(Y.left).toLocaleString()}${u}</b></div><div><small>시간당 처리</small><b>${Math.round(Y.rate)}${u}</b></div><div><small>${esc(C.close)}까지 가능</small><b>${Math.round(Y.cap).toLocaleString()}${u}</b></div><div><small>${mOk ? '여유' : '부족'}</small><b class="${mOk ? 'g' : 'r'}">${mOk ? '+' : '−'}${Math.round(Math.abs(Y.marg))}${u}</b><em>±${Math.round(Y.cap * Y.err)}</em></div></div>
      <p class="fc2left">남은 물량 = ${leftTx} = <b>${Math.round(Y.left).toLocaleString()}${u}</b></p></div>`;
  }
  const fcBm = B => !B ? '지난달' : B.kind ? `${+String(B.to || B.month).slice(5, 7)}월 ${B.kind}` : +B.month.slice(5) + '월';   // v33.80 : 최근 4주 같은 요일 종류
  // v33.84 : 사람별 평소 속도 (업무데이터 입력 시각 · 최근 4주 평일 · 몰아 입력한 날 제외) — 참고용, 예측 계산에는 아직 안 씀
  function fcPace(nm) {
    const P = (S.fc && S.fc.pace) || []; if (S._fcPaK !== P) { const ex = {}, lo = {}; P.forEach(v => { ex[v[0]] = v; const b = String(v[0]).replace(/\d+$/, ''); (lo[b] = lo[b] || []).push(v); }); S._fcPa = { ex, lo }; S._fcPaK = P; }
    const { ex, lo } = S._fcPa, v = ex[nm] || (lo[nm] && lo[nm].length === 1 ? lo[nm][0] : null); return v ? { days: v[1], am: +v[2] || 0, pm: +v[3] || 0, ev: +v[4] || 0, bad: v[5] || 0 } : null;
  }
  const fcPer = t => t < 12 * 60 ? 'am' : t < 17 * 60 ? 'pm' : 'ev', FC_PER = { am: '오전', pm: '오후', ev: '17시 이후' };
  function fcPaceSim(K) {   // 오늘 조립 인원의 평소 속도로 남은 대수를 처리하면 언제 끝나는지
    const P = (S.fc && S.fc.pace) || []; if (!P.length) return null;
    const ppl = K.X.act.map(p => { const v = fcPace(p.name); return v && v.days >= 5 ? v : null; }), known = ppl.filter(Boolean), avg = k => known.length ? known.reduce((a, v) => a + v[k], 0) / known.length : 0;
    if (known.length < 3) return null;
    const rate = k => ppl.reduce((a, v) => a + (v ? v[k] : avg(k)), 0), C = K.C, close = fcHm(C.close);
    let left = K.U.left, t = K.now, cap = 0; while (left > 0 && t < K.now + 2880) { if (!fcOff(t, C)) { const r = rate(fcPer(t % 1440)) / 60; left -= r; if (t < close) cap += r; } t++; }
    return { fin: left <= 0 ? t : null, n: known.length, all: ppl.length, pm: rate('pm'), ev: rate('ev'), cap, marg: cap - K.U.left };
  }
  function fcSumHtml(K) {
    const { R, X, A, U, C, T, now } = K, B = (S.fc && S.fc.base) || null, close = fcHm(C.close);
    const urg = R.cards.filter(c => c.st === '준비중' && /퀵|방문|당일|새벽/.test(c.ship)), oldW = R.cards.filter(c => c.st === '준비중' && /^\d{1,2}시$/.test(c.sec) && fcAge(c.t, now) >= 300 && fcAge(c.t, now) < 1200);   // 시간 묶음 · 오늘 출력분만
    const oldS = [...new Set(oldW.map(c => c.sec))].slice(0, 3).join('·'), big = R.cards.filter(c => c.units >= 5 && c.st === '준비중'), late = T.filter(m => m.late);
    const Q = {}; R.cards.filter(c => c.st === '준비중').forEach(c => { const q = Q[c.who] = Q[c.who] || { n: 0, a: 0 }; q.n++; q.a += fcWc(c); }); const q0 = Object.entries(Q).sort((a, b) => b[1].a - a[1].a)[0];
    const al = [urg.length ? `<div class="fc2al fc2r" data-fctab="ord"><b>${urg.length}건</b><span>급한 배송(퀵·방문·당일·새벽)인데 아직 준비중</span><em>주문건 ›</em></div>` : '',
      oldW.length ? `<div class="fc2al fc2r" data-fctab="sec"><b>${oldW.length}건</b><span>${esc(oldS)} 출력분 준비중 — 5시간 넘게 대기</span><em>출력 묶음 ›</em></div>` : '',
      big.length ? `<div class="fc2al fc2o" data-fctab="ord"><b>${big.length}건</b><span>대량(5대 이상) 아직 준비중 · ${big.reduce((a, c) => a + c.units, 0)}대</span><em>주문건 ›</em></div>` : '',
      late.length ? `<div class="fc2al fc2r" data-fctab="type"><b>${esc(late.map(m => m.k).slice(0, 2).join('·'))}</b><span>이 속도면 ${esc(C.close)} 넘김 — 인원 보강 검토</span><em>분류별 ›</em></div>` : '',
      q0 ? `<div class="fc2al" data-fctab="ord"><b>${q0[1].n}건</b><span>${esc(q0[0])} 묶음 미배정 물량 최다 (환산 ${fcF1(q0[1].a)})</span><em>주문건 ›</em></div>` : ''].join('') || '<p class="muted">지금 눈에 띄는 지연 없음</p>';
    const ty = T.map(m => `<div class="fc2ty ${m.late ? 'late' : ''}"><span class="k"><i style="background:${fcTc(m.k)}"></i>${esc(m.k)}</span><div class="fc2mb" style="background:${fcTc(m.k)}22"><i style="width:${(100 * m.ue / m.u).toFixed(1)}%;background:${fcTc(m.k)}"></i><s>${Math.round(100 * m.ue / m.u)}%</s></div><span class="n">${Math.round(m.ue)}/${m.u}대</span><span class="f">${m.late ? '⚠ ' : ''}${fcFmt(m.fin)}</span></div>`).join('');
    const today = R.outTot ? R.outTot.units : U.tot, pct = B && B.team > 0 ? Math.round(100 * (today / B.team - 1)) : null;
    const bm = fcBm(B);
    return `<div class="fc2warn">⚠ 예상값입니다. ${B ? `${bm} 실적의 하루 편차(1인당 하루 ${fcF1(B.np)}대 ±${fcF1(B.np_sd)}대, 약 ±${Math.round(100 * U.err)}%)를 넣어` : '하루 편차(약 ±10%)를 넣어'} <b>시각은 범위로</b> 보여줍니다. 추가 출력·인원 이동이 생기면 달라집니다.</div>
      <div class="fc2two">${fcCard('환산 기준', A, '', `오늘 속도 + ${bm} 평균 (1인당 하루 ${B ? fcF1(B.ep) : '15.7'}환산)`, C, C)}${fcCard('대수 기준', U, '대', `오늘 속도 + ${bm} 평균 (1인당 하루 ${B ? fcF1(B.np) : '11.7'}대)`, C, C)}</div>
      <div class="fc2box fc2tyw"><h4>분류별 진행 · 종료 예상 <small>막대 = 분류별 대수 처리율 · ⚠ = ${esc(C.close)} 넘김</small></h4><div class="fc2tycols">${ty}</div></div>
      ${fcJudge(K)}`;
  }
  function fcJudge(K) {   // v33.85 : 판단 요약 — 쉬운 말로 몇 줄 · 자세한 숫자는 [계산식]
    const { X, A, U, C, now } = K, f = K.pf, q = fcPaceSim(K), close = esc(C.close), uOver = -U.marg, aOver = -A.marg;
    const ext = r => r > 0 ? (uOver / r) : 0, hNeed = ext(U.rate), hTx = h => h <= 0 ? '' : h < 1 ? `약 ${Math.max(10, Math.round(h * 60 / 10) * 10)}분` : `약 ${fcF1(h)}시간`;
    const line = (ic, cls, main, sub, tab) => `<div class="fc2j ${cls}" ${tab ? `data-fctab="${tab}"` : ''}><span class="ic">${ic}</span><div><b>${main}</b>${sub ? `<small>${sub}</small>` : ''}</div>${tab ? '<em>자세히 ›</em>' : ''}</div>`;
    const L = [];
    const after = now >= fcHm(C.close);   // 마감 뒤에는 예측 대신 남은 물량만
    if (after) L.push(line(U.left >= 1 ? '⚠' : '✓', U.left >= 1 ? 'bad' : 'ok', U.left >= 1 ? `마감(${close}) 뒤 오늘 상황판에 남은 물량 ${Math.round(U.left)}대` : `오늘 상황판에 남은 물량 없음`, '다음 날 상황판으로 옮겨진 주문은 위 📦 이월에 따로 표시 · 자세한 숫자는 [📋 마감 리포트]', 'rep'));
    else if (uOver > 0) L.push(line('⚠', 'bad', `지금 속도면 ${close} 마감에 약 ${Math.round(uOver)}대가 남습니다`, `대수 기준 · 시간당 약 ${Math.round(U.rate)}대 처리 중 · 다 끝내려면 ${hTx(hNeed)} 연장 필요 (끝나는 예상 ${fcFmt(U.mid)}) · 환산 기준으로는 ${aOver > 0.5 ? '약 ' + Math.round(aOver) + ' 남음' : '마감 안에 끝남'}`, 'calc'));
    else L.push(line('✓', 'ok', `지금 속도면 ${close} 전에 끝납니다 (예상 ${fcFmt(U.mid)})`, `마감까지 약 ${Math.round(U.marg)}대 여유 · 시간당 약 ${Math.round(U.rate)}대 처리 중`, 'calc'));
    if (after) { } else if (f) L.push(line('📄', '', f.after >= 1 ? `앞으로 출력이 약 ${Math.round(f.after)}건(≈${Math.round(f.after * K.upo)}대) 더 나올 예정${K.auto ? ' — 위 계산에 포함' : ' — 직접 입력값을 쓰는 중이라 위 계산에는 빠짐'}` : '오늘 출력은 거의 끝났습니다 (남은 출력 예상 0건)', `최근 ${esc(f.kind)} ${f.n}일 출력 기록 평균${f.todayN != null ? ` · 오늘은 ${fcFmt(f.todayAt)}까지 평소보다 ${Math.round(100 * (f.todayN / (f.byAt || 1) - 1))}%` : ''}`, 'calc'));
    else if (!after) L.push(line('📄', 'mute', '출력 기록이 없어 앞으로 나올 출력은 계산에 안 들어갔습니다', '[출력 기록 올리기]로 하루치 "전표 출력 현황"을 올리면 자동으로 들어감', ''));
    if (q && !after) { const d = q.marg - U.marg; L.push(line('👥', 'mute', `참고: 오늘 인원의 평소 속도로 보면 ${q.marg < 0 ? `약 ${Math.round(-q.marg)}대 남음` : `약 ${Math.round(q.marg)}대 여유`} (${fcFmt(q.fin)} 종료)`, `저녁엔 평소 시간당 ${Math.round(q.ev)}대로 느려지는 걸 반영한 값 · 위 예측보다 ${Math.abs(Math.round(d))}대 ${d < 0 ? '더 남음' : '덜 남음'} · 예측 계산에는 아직 안 씀`, 'calc')); }
    const cy = S.fc && S.fc.carry, pc = S.fc && S.fc.pcarry;   // v33.90 : 다음 날로 넘긴 이월 · 전 근무일 이월
    if (cy && cy.act) L.unshift(line('📦', 'bad', `다음 날(${esc(cy.bd || '')})로 넘긴 실제 이월 ${cy.act.n}건 · ${cy.act.u}대`, `${esc(cy.t || '')} 다음 날 상황판 기준 · 대량·계획 이월(17시 이후 출력)·익일 운송 제외 · 오늘 상황판에서 이미 빠진 주문은 위 계산의 남은 물량에 안 들어감`, 'rep'));
    if (pc && pc.act && pc.d) { const dd = new Date(pc.d + 'T00:00:00'); L.push(line('↩', 'mute', `전 근무일(${dd.getMonth() + 1}/${dd.getDate()} ${'일월화수목금토'[dd.getDay()]})에서 넘어온 실제 이월 ${pc.act.n}건 · ${pc.act.u}대`, '그날 마감 때 저장한 다음 날 상황판 기준 · 오늘 물량에 포함되어 있음', '')); }
    return `<div class="fc2judge"><h4>지금 판단 <small>${fcFmt(now)} 기준 · 예상값 · 줄을 누르면 [계산식]에서 자세히</small></h4>${L.join('')}</div>`;
  }
  function fcWebG(nm) {   // 업무데이터 웹 그룹 (이름 매칭 · 뒤 숫자 무시)
    const RO = (S.fc && S.fc.roster) || []; if (S._fcRoK !== RO) { const ex = {}, lo = {}; RO.forEach(([n, g]) => { ex[n] = g; const b = String(n).replace(/\d+$/, ''); (lo[b] = lo[b] || []).push(g); }); S._fcRo = { ex, lo }; S._fcRoK = RO; }
    const { ex, lo } = S._fcRo; return ex[nm] || (lo[nm] && new Set(lo[nm]).size === 1 ? lo[nm][0] : '');
  }
  const fcTyC = k => `<span class="fc2tyc" style="--tc:${fcTc(k)}"><i></i>${esc(k)}</span>`;
  const fcWho = nm => { const g = fcWebG(nm); return `<span class="fc2who" style="--gc:${g ? gcol(g) : '#cbd5e1'}" title="${esc(g || '웹 명단 없음')}"><i></i>${esc(nm)}</span>`; };
  function fcTabHtml(tab, K) {
    const { R, X, C, T, now } = K, uM = S.fcU !== 'a', u = uM ? '대' : '', V = m => uM ? m.u : m.a, BY = m => uM ? m.by : m.byA, f = v => uM ? Math.round(v) : fcF1(v);
    if (tab === 'type') return `${fcLg()}<table class="fct fc2t"><tr><th>분류</th><th>주문</th><th>출력</th><th>처리 상태</th><th>완료율</th><th>남은</th><th>시간당(환산)</th><th>종료 예상</th></tr>${T.map(m => `<tr><td><i class="fc2dot" style="background:${fcTc(m.k)}"></i><b>${esc(m.k)}</b></td><td>${m.n}건</td><td>${f(V(m))}${u}</td><td class="bc">${fcStk(BY(m), V(m))}</td><td>${Math.round(100 * (m.by['조립완료'] || 0) / m.u)}%</td><td>${f(uM ? m.leftU : m.leftA)}${u}</td><td>${fcF1(m.rate)}</td><td class="${m.late ? 'r' : 'g'}">${m.late ? '⚠ ' : ''}${fcFmt(m.fin)}</td></tr>`).join('')}</table><p class="fcnote">분류 시간당 = 전체 시간당 × 이 분류가 지금까지 차지한 처리 비율 · 종료 예상이 ${esc(C.close)} 넘는 분류 = 빨강 (사람을 옮기면 당겨짐) · 예상값 (±약 10%)</p>`;
    if (tab === 'sec') return `${fcLg()}<table class="fct fc2t"><tr><th>출력 묶음</th><th>주문</th><th>처리 상태</th><th>준비중</th><th>가장 오래 기다린 준비중</th></tr>${fcSecs(R, now).map(m => `<tr><td><b>${esc(m.k)}</b></td><td>${m.n}건 · ${f(V(m))}${u}</td><td class="bc">${fcStk(BY(m), V(m))}</td><td>${m.wN}건 · ${f(uM ? m.wU : m.wA)}${u}</td><td class="${m.oldAge >= 300 ? 'r' : m.oldAge >= 180 ? 'o' : ''}">${m.old ? esc(m.old) + ' (' + fcAgeTx(m.oldAge) + ')' : '-'}</td></tr>`).join('')}</table><p class="fcnote">관리툴 화면의 묶음 그대로 · 대기 3시간 이상 = 주황 · 5시간 이상 = 빨강 · 지금보다 늦은 출력 시각 = 전날 출력분</p>`;
    if (tab === 'ord') {
      const urg = R.cards.filter(c => c.st === '준비중' && /퀵|방문|당일|새벽/.test(c.ship)).sort((a, b) => fcAge(b.t, now) - fcAge(a.t, now)), big = R.cards.filter(c => c.units >= 5).sort((a, b) => b.units - a.units);
      const Q = {}; R.cards.filter(c => c.st === '준비중').forEach(c => { const q = Q[c.who] = Q[c.who] || { n: 0, u: 0, a: 0, old: c.t, age: -1 }; q.n++; q.u += c.units; q.a += fcWc(c); const ag = fcAge(c.t, now); if (ag > q.age) { q.age = ag; q.old = c.t; } });
      return `<div class="fc2three"><div><h4>급한 배송인데 아직 준비중 <small>퀵·방문·당일·새벽 · ${urg.length}건</small></h4><div class="fc2scr"><table class="fct"><tr><th>출력</th><th>배송</th><th>종류</th><th>주문번호</th><th>대수</th><th>대기</th></tr>${urg.map(c => { const ag = fcAge(c.t, now); return `<tr><td>${esc(c.t)}</td><td>${esc(c.ship)}</td><td>${fcTyC(c.type)}</td><td>${esc(c.no)}</td><td>${c.units}</td><td class="${ag >= 240 ? 'r' : ag >= 120 ? 'o' : ''}">${fcAgeTx(ag)}</td></tr>`; }).join('') || '<tr><td colspan="6">없음</td></tr>'}</table></div></div>
        <div><h4>대량건 (5대 이상) <small>${big.length}건</small></h4><div class="fc2scr"><table class="fct"><tr><th>주문번호</th><th>종류</th><th>대수</th><th>상태</th><th>담당</th></tr>${big.map(c => `<tr><td>${esc(c.no)}</td><td>${fcTyC(c.type)}</td><td>${c.units}대</td><td class="${c.st === '준비중' ? 'o' : ''}">${esc(c.st)}</td><td>${fcWho(c.who)}</td></tr>`).join('') || '<tr><td colspan="5">없음</td></tr>'}</table></div></div>
        <div><h4>준비중 묶음 (대기 담당별) <small>아직 조립자 안 정해진 물량</small></h4><div class="fc2scr"><table class="fct"><tr><th>묶음</th><th>건수</th><th>대수</th><th>환산</th><th>가장 오래</th></tr>${Object.entries(Q).sort((a, b) => b[1].a - a[1].a).map(([k, q]) => `<tr><td>${fcWho(k)}</td><td>${q.n}건</td><td>${q.u}</td><td>${fcF1(q.a)}</td><td>${esc(q.old)}</td></tr>`).join('') || '<tr><td colspan="5">없음</td></tr>'}</table></div></div></div>`;
    }
    if (tab === 'rep') return !fcCanRep() ? '<p class="muted">마감 리포트는 매니저만 볼 수 있습니다</p>' : K.now >= fcHm(C.close) ? fcRepHtml(K) : '<p class="muted">마감(' + esc(C.close) + ') 이후 상황판을 분석하면 리포트가 나옵니다</p>';
    if (tab === 'calc') {
      const { A, U } = K, B = (S.fc && S.fc.base) || null, bm = fcBm(B), P = X.P, n = X.act.length;
      const dayH = fcWork(fcHm(C.start), fcHm(C.close), C) / 60, leftH = fcWork(now, fcHm(C.close), C) / 60, w = C.wipP / 100, b = C.stbP / 100;
      const ep = B && B.ep > 0 ? +B.ep : 15.7, np = B && B.np > 0 ? +B.np : 11.7, ex = K.extra || 0, ca = K.carry || 0;
      const row = (k, f, a, u) => `<tr><td><b>${k}</b></td><td class="fc2f">${f}</td><td>${a}</td><td>${u}</td></tr>`;
      const rt = Y => Y.recent ? `최근 ${fcF1(Y.recent.rate)}${Y.recent.raw && Math.abs(Y.recent.raw - Y.recent.rate) > 0.05 ? '(실제 ' + fcF1(Y.recent.raw) + '에서 자름)' : ''} × 40% + 오늘 ${fcF1(Y.dayRate)} × 60%` : `오늘 ${fcF1(Y.dayRate)} × ${Math.round(X.wD * 100)}% + 평소 ${fcF1(Y.std)} × ${100 - Math.round(X.wD * 100)}%`;
      return `<div class="fc2warn">계산식과 지금 값입니다 (${fcFmt(now)} 기준). 모든 시간은 <b>출근 ${esc(C.start)} 전 · 점심 ${esc(C.lunch[0])}~${esc(C.lunch[1])}</b>을 빼고 셉니다. 결과는 판단용 예상값입니다.</div>
      <table class="fct fc2calc"><tr><th>항목</th><th>계산식</th><th>환산 기준 <small>(참고)</small></th><th>대수 기준 <small>(요약·칩에 쓰는 값)</small></th></tr>
      ${row('① 처리한 양', `조립완료 + 조립중 × ${C.wipP}% + 안정화중 × ${C.stbP}%<small>조립중·안정화중은 아직 덜 끝났으므로 일부만 처리된 것으로 봄</small>`, `${fcF1(P.done)} + 진행중 ${fcF1(P.wip)} × ${Math.round(X.prog * 100)}%<small>(조립중·안정화중 환산 비율로 섞은 진행률)</small> = <b>${fcF1(A.eq)}</b>`, `${Math.round(U.by['조립완료'])} + ${Math.round(U.by['조립중'])} × ${C.wipP}% + ${Math.round(U.by['안정화중'])} × ${C.stbP}% = <b>${fcF1(U.eq)}대</b>`)}
      ${row('② 일한 시간', `${esc(C.start)} ~ 지금, 점심 제외`, `<b>${fcF1(X.hours)}시간</b>`, `<b>${fcF1(X.hours)}시간</b>`)}
      ${row('③ 오늘 속도', '① ÷ ②', `${fcF1(A.eq)} ÷ ${fcF1(X.hours)} = <b>${fcF1(A.dayRate)}</b>/시간`, `${fcF1(U.eq)} ÷ ${fcF1(X.hours)} = <b>${fcF1(U.dayRate)}대</b>/시간`)}
      ${row('④ 평소 속도', `조립 인원 × ${bm} 1인 하루 평균 ÷ 하루 근무시간(${fcF1(dayH)}시간)<small>조립 인원 = 연차 아님 + 오늘 조립중·완료 값 있는 사람 (${n}명 · 관리툴 인원표)</small>`, `${n} × ${fcF1(ep)} ÷ ${fcF1(dayH)} = <b>${fcF1(A.std)}</b>/시간`, `${n} × ${fcF1(np)}대 ÷ ${fcF1(dayH)} = <b>${fcF1(U.std)}대</b>/시간`)}
      ${row('⑤ 시간당 처리', A.recent ? '최근 속도 40% + 오늘 평균 60%<small>60분 이상 전에 붙여넣은 값과 비교한 최근 속도 · 오늘 평균의 ±25% 안으로 자름</small>' : `③ 오늘 속도 ${Math.round(X.wD * 100)}% + ④ 평소 속도 ${100 - Math.round(X.wD * 100)}%<small>일한 시간 2시간이 될 때까지 오늘 속도 비중을 0→50%로 늘림 (아침 값이 튀는 것 방지) · 30분 뒤 다시 붙여넣으면 최근 속도 60% + 오늘 40%로 바뀜</small>`, `${rt(A)} = <b>${fcF1(A.rate)}</b>`, `${rt(U)} = <b>${fcF1(U.rate)}대</b>`)}
      ${row('⑥ 남은 물량', `준비중 + 조립중 × ${100 - C.wipP}% + 안정화중 × ${100 - C.stbP}%${ex ? ' + 추가 출력' : ''}${ca ? ' − 내일로 넘길 양' : ''}`, `${fcF1(P.wait)} + 진행중 ${fcF1(P.wip)} × ${100 - Math.round(X.prog * 100)}%${ex ? ` + ${ex}대 × ${fcF1(X.per)}` : ''}${ca ? ` − ${fcF1(ca)}` : ''} = <b>${fcF1(A.left)}</b>`, `${Math.round(U.by['준비중'])} + ${Math.round(U.by['조립중'])} × ${100 - C.wipP}% + ${Math.round(U.by['안정화중'])} × ${100 - C.stbP}%${ex ? ` + ${ex}` : ''} = <b>${fcF1(U.left)}대</b>`)}
      ${row('⑦ 종료 예상', '지금 + ⑥ ÷ ⑤ (점심 시간은 건너뜀)', `${fcFmt(now)} + ${fcF1(A.left / A.rate)}시간 = <b>${fcFmt(A.mid)}</b>`, `${fcFmt(now)} + ${fcF1(U.left / U.rate)}시간 = <b>${fcFmt(U.mid)}</b>`)}
      ${row('⑧ 속도 흔들림 (참고)', `요약 화면의 범위는 앞으로 나올 출력이 적은 날~많은 날 기준 · 이 줄은 ⑤ 시간당을 ±${bm} 하루 편차 비율만큼 바꿔서 다시 계산<small>${B ? `편차 비율 = 1인 하루 표준편차 ÷ 평균 (${bm} ${B.days}일 · 최소 6%)` : '지난달 자료가 없으면 ±10%'}</small>`, `±${Math.round(A.err * 100)}% → <b>${fcFmt(A.lo)} ~ ${fcFmt(A.hi)}</b>`, `±${Math.round(U.err * 100)}% → <b>${fcFmt(U.lo)} ~ ${fcFmt(U.hi)}</b>`)}
      ${row('⑨ 마감까지 가능', `⑤ × 남은 근무시간 (지금 ~ ${esc(C.close)}, 점심 제외 ${fcF1(leftH)}시간)`, `${fcF1(A.rate)} × ${fcF1(leftH)} = <b>${fcF1(A.cap)}</b>`, `${fcF1(U.rate)} × ${fcF1(leftH)} = <b>${fcF1(U.cap)}대</b>`)}
      ${row('⑩ 여유 / 부족', '⑨ − ⑥ (± ⑨ × 편차 비율)', `${fcF1(A.cap)} − ${fcF1(A.left)} = <b class="${A.marg >= 0 ? 'g' : 'r'}">${A.marg >= 0 ? '+' : ''}${fcF1(A.marg)}</b> ±${Math.round(A.cap * A.err)}`, `${fcF1(U.cap)} − ${fcF1(U.left)} = <b class="${U.marg >= 0 ? 'g' : 'r'}">${U.marg >= 0 ? '+' : ''}${fcF1(U.marg)}대</b> ±${Math.round(U.cap * U.err)}`)}
      ${row('⑪ 추가 출력', K.pf ? `${esc(K.pf.kind)} 최근 ${K.pf.n}일 출력 기록에서 "지금(${fcFmt(now)}) 이후에 나온 출력 건수" 평균 × 오늘 1건당 대수(${fcF1(K.upo)})${K.auto && K.auto.ex ? `<br><b>평일 계산</b> : 조립 전표(최근 ${K.auto.ex.n}일 같은 시간대 × 오늘 비율 ${K.auto.ex.ratio.toFixed(2)}) ${Math.round(K.auto.ex.lst)} + 배송 묶음 ${Math.round(K.auto.ex.dlv)}대` : ''}<small>출력 기록 : 서버가 일부 빠진 날은 제외 · ⑥ 남은 물량에 더함 (직접 입력하면 그 값 사용)</small>` : '직접 입력한 대수 (출력 기록이 없을 때)', K.pf ? `${Math.round(K.pf.after)}건${K.pf.adj !== 1 ? ` <small>(오늘 출력 ${K.pf.adj > 1 ? '많음' : '적음'} ×${fcF1(K.pf.adj)} 반영)</small>` : ''} × ${fcF1(K.upo)} × 환산 ${fcF1(X.per)} = <b>${fcF1(K.extra * X.per)}</b>${K.auto ? '' : ' <small>(지금은 직접 입력값 ' + K.extra + '대 사용)</small>'}` : `${K.extra}대 × ${fcF1(X.per)} = <b>${fcF1(K.extra * X.per)}</b>`, K.pf ? `${Math.round(K.pf.after)}건 × ${fcF1(K.upo)} = <b>${K.extra}대</b>` : `<b>${K.extra}대</b>`)}
      ${row('⑫ 연장하면', '⑩이 부족일 때 : 부족한 양 ÷ ⑤ 시간당 = 더 일해야 하는 시간', A.marg < 0 ? `${fcF1(-A.marg)} ÷ ${fcF1(A.rate)} = <b>${fcF1(-A.marg / A.rate)}시간</b>` : '부족 없음', U.marg < 0 ? `${fcF1(-U.marg)}대 ÷ ${fcF1(U.rate)} = <b>${fcF1(-U.marg / U.rate)}시간</b>` : '부족 없음')}
      ${(() => { const q = fcPaceSim(K); if (!q) return row('⑬ 참고 · 사람별 평소 속도', '업무데이터 입력 기록이 없거나 3명 미만이라 계산 안 함', '-', '-'); return row('⑬ 참고 · 사람별 평소 속도', `오늘 조립 인원 한 명 한 명의 11월 평소 시간당 대수를 더해, 지금부터 1분씩 남은 대수를 줄여 감 (12시 전 = 오전 속도 · 17시 전 = 오후 속도 · 그 뒤 = 17시 이후 속도 · 점심 제외)<small>평소 속도 = 업무데이터 조립 입력 시각으로 구함 · 최근 4주 평일 · 5분 안에 5건 넘게 몰아 입력한 날 · 입력 4건 미만 날 제외 · 기록 5일 미만인 사람은 평균 · 예측 계산에는 아직 안 씀</small>`, '-', `기록 있는 ${q.n}명 / ${q.all}명 · 오후 시간당 ${fcF1(q.pm)}대 · 17시 이후 ${fcF1(q.ev)}대 → ${esc(C.close)}까지 ${fcF1(q.cap)}대 처리 · ${q.marg >= 0 ? '여유' : '부족'} <b>${fcF1(Math.abs(q.marg))}대</b> · 종료 <b>${fcFmt(q.fin)}</b>`); })()}
      ${K.pf ? row('⑭ 출력 기록', `최근 같은 요일 종류(${esc(K.pf.kind)}) ${K.pf.n}일의 전표 출력 현황 (일부 빠진 날 제외)<small>하루 평균 · 지금 시각까지 보통 몇 건 · 지금 이후 몇 건 더 나왔는지 평균 → ⑪ 추가 출력</small>`, `하루 ${Math.round(K.pf.tot)}건 (±${Math.round(K.pf.totSd)}) · ${fcFmt(now)}까지 보통 ${Math.round(K.pf.by)}건 · 이후 ${fcF1(K.pf.after)}건 (±${fcF1(K.pf.afterSd)})`, K.pf.todayN != null ? `오늘 ${fcFmt(K.pf.todayAt)}까지 ${K.pf.todayN}건 (같은 시각 보통 ${Math.round(K.pf.byAt)}건)` : '오늘 출력 기록 없음') : ''}
      </table>
      <div class="fc2calcx"><div><h4>분류별 종료 예상</h4><p>분류 시간당 = ⑤ 환산 시간당 × (이 분류가 처리한 환산 ÷ 전체 처리한 환산)<br>분류 종료 = 지금 + 분류 남은 환산 ÷ 분류 시간당<br><span class="muted">지금까지 그 분류에 들어간 비율대로 계속 처리한다고 가정 → 사람을 옮기면 당겨짐</span></p></div>
        <div><h4>${bm} 기준값</h4><p>${B ? `${B.kind ? `최근 4주 ${esc(B.kind)} ${B.days}일 (${+String(B.from).slice(5,7)}/${+String(B.from).slice(8,10)}~${+String(B.to).slice(5,7)}/${+String(B.to).slice(8,10)})` : `평일 ${B.days}일`} · 조립 입력자 ${B.kind === '토요일' ? 5 : 20}명 넘은 날만<br>1인 하루 ${fcF1(B.np)}대 (±${fcF1(B.np_sd)}) · 환산 ${fcF1(B.ep)} (±${fcF1(B.ep_sd)})<br>팀 하루 ${B.team}대 (±${B.team_sd})` : '불러오지 못함 → 기본값 1인 11.7대 · 환산 15.7 사용'}<br><span class="muted">업무데이터 웹에 저장된 실적으로 서버가 자동 계산 · 오늘과 같은 요일 종류(월요일 / 화~금 / 토요일)의 최근 4주 · 자료가 2일 미만이면 지난달 평일</span></p></div>
        <div><h4>대기 · 지연 표시</h4><p>대기 시간 = 지금 − 출력 시각 (지금보다 늦은 출력 시각은 전날 출력분)<br>5시간 넘게 대기 = 07시~13시 같은 시간 묶음의 오늘 출력분만<br>급한 배송 = 퀵 · 방문 · 당일 · 새벽<br>대량 = 한 주문 5대 이상</p></div></div>
      <p class="fcnote">조립중 ${C.wipP}% · 안정화중 ${C.stbP}% · 출근·점심 시각은 [근무시간 설정]에서 바꿀 수 있음</p>`;
    }
    if (tab === 'ppl') {   // v33.90 : 업무데이터 웹 그룹 · 개인목표 대비(주) · 팀목표 대비(보조) · 대량 인원 따로
      const E = fcEff(K), gSel = E.gOrd.includes(S.fcG) ? S.fcG : '', tyTot = ty => Object.values(ty || {}).reduce((a, v) => a + v, 0);
      const tyPct = ty => { const t = tyTot(ty); if (!t) return '<span class="muted">-</span>'; const e = Object.entries(ty).sort((a, b) => b[1] - a[1]), top = e.slice(0, 3), rest = e.slice(3).reduce((a, [, v]) => a + v, 0);
        return `<span class="fc2pct" title="${esc(e.map(([k, v]) => k + ' ' + v + '대').join(' · '))}">${top.map(([k, v]) => `<span><i style="background:${fcTc(k)}"></i>${esc(k)} <b>${Math.round(100 * v / t)}%</b></span>`).join('')}${rest ? `<span class="muted">외 ${Math.round(100 * rest / t)}%</span>` : ''}<em>${t}대</em></span>`; };
      const gc = g => gcol(g === '2그룹(대량)' ? '2그룹' : g), gl = E.gOrd.filter(g => !gSel || g === gSel), ppl = gl.flatMap(g => E.G[g].ps);
      const eff = (pe, te, bulk, u) => bulk ? `<td colspan="2" class="muted">${Math.round(u)}대 · 효율 계산 제외</td>` : `<td class="fce ${fcEc(pe ?? te)}">${pe != null ? fcPctTx(pe) : fcPctTx(te) + ' <small class="muted">팀 기준</small>'}</td><td class="fct2">${pe != null ? fcPctTx(te) : '개인목표 없음'}</td>`;
      return `<div class="fc2gsel"><span class="muted">그룹 (업무데이터 웹)</span><button type="button" data-fcg="" class="${!gSel ? 'on' : ''}">전체 ${E.ppl.length}</button>${E.gOrd.map(g => `<button type="button" data-fcg="${esc(g)}" style="--gc:${gc(g)}" class="${gSel === g ? 'on' : ''}${['2그룹(대량)', '지원', '기타'].includes(g) ? ' sub' : ''}"><i></i>${esc(g)} ${E.G[g].n}</button>`).join('')}</div>
        <div class="fcrow fc2ppl"><div class="fc2pan"><h4>그룹별</h4><table class="fct"><tr><th>그룹</th><th>인원</th><th>완료</th><th>개인목표 대비</th><th>팀 대비</th><th>처리 종류</th></tr>${gl.map(g => { const x = E.G[g], ty = {}; x.ps.forEach(p => Object.entries(p.ty || {}).forEach(([k, v]) => { ty[k] = (ty[k] || 0) + v; })); return `<tr style="--gc:${gc(g)}"><td class="fc2gc"><span class="fc2gp">${esc(g)}</span></td><td>${x.n}</td><td>${fcF1(x.done)}</td>${eff(x.pe, x.te, x.bulk, x.u)}<td>${tyPct(ty)}</td></tr>`; }).join('')}</table></div>
        <div class="fc2pan"><h4>인원별 <small class="muted">그룹 안은 개인목표 대비 높은 순 · 100% 이상 녹색 · 80~99% 주황 · 80% 미만 빨강</small></h4><div class="fcppl"><table class="fct"><tr><th>이름</th><th>완료</th><th>조립중</th><th>개인목표 대비</th><th>팀 대비</th><th>처리 종류</th></tr>${ppl.map((p, i) => `${!i || ppl[i - 1].g !== p.g ? `<tr class="fc2gh" style="--gc:${gc(p.g)}"><td colspan="6"><span class="fc2gp">${esc(p.g)}</span> ${E.G[p.g].n}명 · ${E.G[p.g].bulk ? '완료 환산 ' + fcF1(E.G[p.g].done) + ' · ' + Math.round(E.G[p.g].u) + '대 (효율 계산 제외)' : '개인 ' + fcPctTx(E.G[p.g].pe) + ' · 팀 ' + fcPctTx(E.G[p.g].te)}</td></tr>` : ''}<tr style="--gc:${gc(p.g)}"><td class="fc2gc">${esc(p.name)}${p.g === '기타' ? ` <small class="muted">${esc(p.raw)}</small>` : ''}${p.tgt ? ` <small class="muted">목표 ${fcF1(p.tgt)}</small>` : ''}</td><td>${fcF1(p.done)}</td><td class="${p.wip >= 4.5 ? 'o' : ''}">${fcF1(p.wip)}</td>${eff(p.pe, p.te, p.bulk, p.u)}<td>${tyPct(p.ty)}</td></tr>`).join('')}</table></div></div></div>
        <p class="fcnote">목표 대비 = 오늘 완료 환산 ÷ (목표 × 일한 시간 ${fcF1(E.H)}시간 ÷ 8) · 개인목표 = 웹 월별 개인 목표 · 팀목표 = ${E.team} · 대량 인원(${esc([...fcBulk()].join('·'))})은 효율 계산·그룹 평균에서 제외 ([근무시간 설정]에서 변경) · 완료·조립중 = 환산 (관리툴 인원표)</p>`;
    }
    return fcSumHtml(K);
  }
  // v34.02 : 상황판 그대로 수량 + 직전 붙여넣기 대비 변화 (이동·빠짐은 처리량 아님)
  const fcPrevOf = (cards, t) => ({ t, c: (cards || []).map(c => [c.no, c.st, c.sec, isFinite(+c.units) ? +c.units : 1]) });
  function fcSrcHtml(cards, R) {   // v34.28 : 상황판 출력현황·처리현황 표를 상황판 그대로 (대수/건 · 환산)
    const pT = R && R.procTot, oT = R && R.outTot; if (!pT || !oT) return '';
    const f2 = v => String(Math.round((+v || 0) * 100) / 100), pS = pT.wait + pT.wip + pT.done, bp = v => pS ? Math.round(v / pS * 100) : 0;
    const oR = (R.out || []).concat([Object.assign({}, oT, { k: '합계' })]), pR = (R.proc || []).concat([Object.assign({}, pT, { k: '합계' })]);
    return `<div class="fcb-2c fcb-as"><div><span class="fcb-tag">상황판 그대로</span><b class="fcb-tt">출력현황</b><table class="fcb-tb"><colgroup><col style="width:34%"><col style="width:36%"><col style="width:30%"></colgroup><tr><th>분류</th><th>기본 (대수 / 건)</th><th>환산</th></tr>${oR.map(o => `<tr class="${o.k === '합계' ? 'tot' : ''}"><td>${esc(o.k)}</td><td>${o.units} / ${o.orders}</td><td>${f2(o.conv)}</td></tr>`).join('')}</table></div>
      <div><span class="fcb-tag">상황판 그대로</span><b class="fcb-tt">처리현황 <small>환산 · 안정화중은 조립중에 포함</small></b><table class="fcb-tb"><colgroup><col style="width:25%"><col style="width:25%"><col style="width:25%"><col style="width:25%"></colgroup><tr><th>분류</th><th class="c0">준비중 (${bp(pT.wait)}%)</th><th class="c1">조립중 (${bp(pT.wip)}%)</th><th class="c3">조립완료 (${bp(pT.done)}%)</th></tr>${pR.map(o => `<tr class="${o.k === '합계' ? 'tot' : ''}"><td>${esc(o.k)}</td><td>${f2(o.wait)}</td><td>${f2(o.wip)}</td><td>${f2(o.done)}</td></tr>`).join('')}</table></div></div>`;
  }
  function fcBoardHtml(cards, prev, now, R) {   // v34.08 : 상황판 수량 — 출력시간 구역별 · 조립 완료율 · 지연 구역
    const ST = ['준비중', '조립중', '안정화중', '조립완료'], u = c => isFinite(+c.units) ? +c.units : 1, M = {};   // v34.26 : 0대 주문은 0으로 (예전엔 1대로 세어 합계가 늘었음)
    (cards || []).forEach(c => { const k = c.sec || '기타'; M[k] = M[k] || { 준비중: 0, 조립중: 0, 안정화중: 0, 조립완료: 0 }; if (M[k][c.st] != null) M[k][c.st] += u(c); });
    const carry = ['미처리', '7시', '17시', '16시', '호환불가'].filter(k => M[k]), hr = Object.keys(M).filter(k => /^\d{1,2}시$/.test(k) && carry.indexOf(k) < 0).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)),
      etc = ['기타', '안정화'].filter(k => M[k]).concat(Object.keys(M).filter(k => carry.indexOf(k) < 0 && hr.indexOf(k) < 0 && ['기타', '안정화', '대량'].indexOf(k) < 0)), bulk = M['대량'];
    const nm = { '7시': '7시', '미처리': '미처리', '17시': '17시', '16시': '16시' }, ds = { '7시': '당일 미출고', '미처리': '전날 안정화', '17시': '서울', '16시': '지방', '합계': '대량 포함' }, T = { 준비중: 0, 조립중: 0, 안정화중: 0, 조립완료: 0 };
    carry.concat(hr, etc, bulk ? ['대량'] : []).forEach(k => ST.forEach(s => T[s] += M[k][s]));   // v34.26 : 대량도 합계에 포함 (상황판 출력 합계와 같게)
    const tot = o => ST.reduce((a, s) => a + o[s], 0), done = o => o['안정화중'] + o['조립완료'], rt = o => tot(o) ? Math.round(done(o) / tot(o) * 100) : 0, n = v => v ? v : '<i>–</i>';
    const nowM = now == null ? (() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); })() : now;
    const late = k => { const h = /^(\d{1,2})시$/.exec(k); return h && hr.indexOf(k) >= 0 && nowM - (+h[1] < 7 ? +h[1] + 12 : +h[1]) * 60 >= 300 && rt(M[k]) < 50; };
    const lates = hr.filter(late);
    const pill = o => { const r = rt(o); return `<span class="fcb-pc ${r >= 80 ? 'hi' : r >= 40 ? 'md' : 'lo'}">${r}%</span>`; };
    const row = (k, o, cl) => `<tr class="${cl || ''}${late(k) ? ' late' : ''}"><td class="fcb-n">${esc(nm[k] || k)}${ds[k] ? `<small>${ds[k]}</small>` : ''}${late(k) ? '<em class="fcb-lt">지연</em>' : ''}</td><td class="c0">${n(o['준비중'])}</td><td class="c1">${n(o['조립중'])}</td><td class="c2 sep">${n(o['안정화중'])}</td><td class="c3">${n(o['조립완료'])}</td><td class="fcb-t">${tot(o)}</td><td class="fcb-p">${pill(o)}</td></tr>`;
    const grp = (lab, ks) => ks.length ? `<tr class="fcb-g"><td colspan="7">${lab}</td></tr>` + ks.map(k => row(k, M[k])).join('') : '';
    const t = tot(T), left = T['준비중'] + T['조립중'];
    let h = `<div class="fcbd fcb"><div class="fcb-h"><b>상황판 현재 수량</b><small>출력시간 구역별 대수 · 상황판 숫자 그대로</small></div>
      <div class="fcb-2c"><div class="fcb-L"><table class="fcb-tb"><colgroup><col style="width:19%"><col style="width:12%"><col style="width:12%"><col style="width:12%"><col style="width:12%"><col style="width:12%"><col style="width:21%"></colgroup><thead><tr class="fcb-hh"><th></th><th colspan="2">남은 일</th><th colspan="2" class="sep">끝난 일</th><th></th><th></th></tr><tr><th>출력시간 구역</th><th class="c0">준비중</th><th class="c1">조립중</th><th class="c2 sep">안정화중</th><th class="c3">조립완료</th><th>합계</th><th>끝난 비율</th></tr></thead><tbody>
      ${row('합계', T, 'tot')}${grp('전날 이월', carry)}${grp('오늘 출력', hr)}${grp('그 외', etc)}${bulk ? grp('대량 (5대 이상)', ['대량']) : ''}</tbody></table></div><div class="fcb-R">`;
    if (prev && prev.c && prev.c.length) {
      const P = {}; prev.c.forEach(x => { P[x[0]] = x; }); const D = { nw: 0, st: 0, dn: 0, sb: 0, mv: 0, gone: 0, nwN: 0, goneN: 0 };
      (cards || []).forEach(c => { const x = P[c.no], q = u(c); if (!x) { D.nw += q; D.nwN++; return; } delete P[c.no];
        if (x[2] !== c.sec) D.mv += q;
        if (x[1] !== '조립완료' && c.st === '조립완료') D.dn += q; else if (x[1] === '준비중' && c.st === '조립중') D.st += q; else if (x[1] === '조립중' && c.st === '안정화중') D.sb += q; });
      Object.keys(P).forEach(k => { const x = P[k]; if (x[1] !== '조립완료') { D.gone += x[3]; D.goneN++; } });
      const ch = (l, v, c, sub) => `<div class="${c}"><small>${l}</small><b>${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
      h += `<div class="fcb-h fcb-h2"><b>직전 붙여넣기 대비</b><small>${esc(prev.t || '')} → 지금</small></div><div class="fcb-dl">${ch('새로 들어옴', '+' + D.nw, '', D.nwN + '건')}${ch('조립 시작', D.st, 'c1', '준비→조립')}${ch('조립 끝남', D.dn + D.sb, 'c3', '안정화 ' + D.sb + ' 포함')}${ch('구역 이동', D.mv, '', '처리 아님')}${ch('상황판에서 빠짐', D.gone, D.gone ? 'warn' : '', D.goneN + '건 · 확인 안 됨')}</div>`;
    } else h += `<div class="fcb-note">직전 붙여넣기가 있으면 새로 들어온 건·끝난 건·이동한 건이 같이 나옵니다.</div>`;
    return h + '</div></div></div>';
  }
  // v34.03 : 평소 실력 기준 예측 (최근 60일 개인 평균 환산 · 1~4그룹 조립 인원만)
  function fcSkillHtml(K) {
    const { R, X, C, now } = K, SK = (S.fc && S.fc.skill) || {}, wip = (C.wipP == null ? 50 : +C.wipP) / 100;
    const ppl = (X.act || []).filter(p => /^[1-4]그룹$/.test(fcWebG(p.name) || '')), other = (X.act || []).length - ppl.length;
    if (!ppl.length) return '';
    const known = ppl.map(p => SK[p.name]).filter(v => v && v[1] >= 5), avgK = known.length ? known.reduce((a, v) => a + +v[0], 0) / known.length : 14.5;
    const sk = ppl.reduce((a, p) => { const v = SK[p.name]; return a + (v && v[1] >= 5 ? +v[0] : avgK); }, 0);
    let left = 0; R.cards.forEach(c => { if (c.sec === '대량') return; if (c.st === '준비중') left += fcWc(c); else if (c.st === '조립중') left += fcWc(c) * (1 - wip); });
    const wq = R.cards.filter(c => c.st === '준비중' && c.sec !== '대량'), wu = wq.reduce((a, c) => a + (+c.units || 0), 0), ext = (K.extra || 0) * (wu ? wq.reduce((a, c) => a + fcWc(c), 0) / wu : 1.2); left += ext;
    const close = fcHm(C.close), dayM = fcWork(fcHm(C.start), close, C) || 510, remM = fcWork(now, close, C);
    const fin = rate => { const need = left / (rate / dayM); let m = 0, t = now; while (m < need && t < now + 24 * 60) { if (!fcOff(t, C) || t >= close) m++; t++; } return { t, over: Math.max(0, Math.round(need - remM)) }; };
    const cv = known.length ? Math.min(0.15, known.reduce((x, v) => x + (+v[2] || 0) / (+v[0] || 1), 0) / known.length / Math.sqrt(2)) : 0.06, aL = fin(sk * (1 + cv)), aH = fin(sk * (1 - cv));
    const a = fin(sk), b = fin(ppl.length * 16), short = left - sk * remM / dayM, addP = short > 0 && remM > 0 ? Math.ceil(short / (avgK * remM / dayM)) : 0;
    const kk = (l, v, c, sub) => `<div class="fcbd-k"><small>${l}</small><b class="${c}">${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
    return `<div class="fcbd"><b class="fcbd-t">평소 실력 기준 예측 <small>최근 60일 개인 평균 환산 · 대량 제외 · 조립중은 ${Math.round(wip * 100)}% 진행으로 봄</small></b><div class="fcbd-ks">
      ${kk('남은 물량', Math.round(left) + ' 웹 환산', '', `준비중+조립중${ext ? ' + 추가출력 ' + Math.round(ext) : ''}`)}
      ${kk('조립 인원', ppl.length + '명', '', `평소 합계 ${Math.round(sk)} 환산/일${other ? ' · 그 외 ' + other + '명 제외' : ''}`)}
      ${kk('평소 실력이면', fcFmt(a.t) + ' 종료', a.over ? 'r' : 'g', fcFmt(aL.t) + ' ~ ' + fcFmt(aH.t) + (a.over ? ' · 마감 +' + a.over + '분' : ''))}
      ${kk('전원 16이면', fcFmt(b.t) + ' 종료', b.over ? 'o' : 'g', b.over ? '+' + b.over + '분' : '마감 안에 끝')}
      ${kk(C.close + ' 마감하려면', addP ? '+' + addP + '명' : '현 인원 OK', addP ? 'r' : 'g', addP ? '또는 야근 약 ' + a.over + '분' : '')}</div>
      ${(() => { const n = fcPaceRows().filter(r => /^[1-4]그룹$/.test(r.grp) && r.st === '느림').length; return n ? `<button type="button" class="sm" data-fctab="pace" style="margin:4px 0">페이스 체크 · 느림 ${n}명 →</button><br>` : ''; })()}<small class="muted">평소 기록 5일 미만인 사람은 조립 인원 평균(${avgK.toFixed(1)})으로 계산 · 반차는 아직 반영 안 됨</small></div>`;
  }
  // v34.24 : 마감예측 페이스 체크 = 일일현황 페이스 체크와 같은 계산 (환산 · 지난달/지난주 같은 요일 · ±5% · 매니저는 본인 파트만)
  const fcPaceR = () => ({ date: S.today || app_today(), today: S.today || app_today() });
  function app_today() { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); }
  function fcPaceLoad(force) {
    const r = fcPaceR(), k = pKey(r.date), c = S.ddPace.C[k]; if (force && c && !c.busy) delete S.ddPace.C[k];
    else if (c && (c.busy || Date.now() - c.at < 120000)) return;   // 2분 안 = 다시 안 부름 (다시 그리기 반복 방지)
    ddPaceLoad(r, () => { const fo = $('#fcout'); if (fo && S.fcK && (S.fcTab || 'sum') !== 'rep') fo.innerHTML = fcView(S.fcK); });
  }
  function fcPaceRows() {
    const r = fcPaceR(), c = S.ddPace.C[pKey(r.date)]; if (!c || !c.M) return [];
    const L = { up: '빠름', dn: '느림', eq: '보통' };
    return Object.keys(c.M).map(name => { const v = ddPaceOf(r, name) || {}; return { name, grp: c.M[name].g || '-', st: v.wait ? '집계 중' : v.st ? L[v.st] : (v.none || '기준 없음'), v }; });
  }
  function fcPaceHtml() {
    fcPaceLoad();
    const r = fcPaceR(), c = S.ddPace.C[pKey(r.date)];
    const now = new Date(), tt = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const head = `<b class="fcbd-t">페이스 체크 <small><b class="ddpace-at">${tt} 현재까지 누적 비교</b> · 시범 운영 · 참고용 · 환산(입력 시작 시각 기준) · ±10%·차이 1.0 이상만 빠름/느림 · 일일 업무현황 페이스 체크와 같은 기준</small></b>
      <div style="margin:6px 0"><span class="ddview-tg"><button type="button" data-fcpbase="g" aria-pressed="${S.ddPace.base === 'g'}">목표 기준</button><button type="button" data-fcpbase="m" aria-pressed="${S.ddPace.base === 'm'}">지난달 같은 요일</button><button type="button" data-fcpbase="w" aria-pressed="${S.ddPace.base === 'w'}">지난주 같은 요일</button><button type="button" data-fcpbase="r" aria-pressed="${S.ddPace.base === 'r'}" title="최근 2주 평일 본인 평균 (예측 오차 가장 작음)">최근 2주 평소</button></span></div>`;
    if (!c || c.busy) return `<div class="fcbd">${head}<p class="muted">불러오는 중…</p></div>`;
    const R = fcPaceRows(); if (!R.length) return `<div class="fcbd">${head}<p class="muted">페이스 기록이 아직 없습니다.</p></div>`;
    const mine = ((S.fc.roster || []).find(x => x[0] === S.me.name) || [])[1], G = C.GROUP_LIST.filter(g => R.some(x => x.grp === g)).sort((a, b) => (b === mine) - (a === mine));
    const cl = { '빠름': 'up', '느림': 'dn', '보통': 'eq' }, ord = { '느림': 0, '빠름': 1, '보통': 2 }, f = n => n == null ? '-' : (Math.round(n * 10) / 10).toFixed(1);
    return `<div class="fcbd">${head}${G.map(g => { const L = R.filter(x => x.grp === g).sort((a, b) => (ord[a.st] ?? 9) - (ord[b.st] ?? 9) || a.name.localeCompare(b.name, 'ko')), n = s => L.filter(x => x.st === s).length;
      return `<details class="fcpc" ${g === mine || !mine || !/그룹/.test(mine) ? 'open' : ''}><summary><b>${g}</b> · <span class="ddpace-sum" style="display:inline-flex;margin:0"><span class="up">빠름 <b>${n('빠름')}</b></span><span class="eq">보통 <b>${n('보통')}</b></span><span class="dn">느림 <b>${n('느림')}</b></span></span></summary><table><tr><th>이름</th><th>상태</th><th>오늘</th><th>${S.ddPace.base === 'g' ? '지금 목표' : '기준'}</th><th>차이</th></tr>${L.map(x => `<tr><td>${esc(x.name)}</td><td><span class="ddpace-st ${cl[x.st] || 'na'}" style="display:inline-flex;padding:1px 8px;font-size:12px">${esc(x.st)}</span></td><td>${f(x.v.t1)} <small class="muted">(${x.v.tq ?? 0}대)</small></td><td>${f(x.v.b1)} <small class="muted">${x.v.goal ? '(하루 ' + f(x.v.full) + ')' : '(' + f(x.v.bq) + '대' + (x.v.days ? ' · ' + x.v.days + '일' : '') + ')'}</small></td><td>${x.v.df == null ? '-' : (x.v.df > 0 ? '+' : '') + Math.round(x.v.df) + '%'}</td></tr>`).join('')}</table></details>`; }).join('')}</div>`;
  }

  // v34.31 : 한눈에 보기 — 상단 합계 카드 + 분류별 남은 물량 · 지금까지 해야 할 양 · 차이 (안정화 포함 / 이월)
  const FC_CAT = ['일반', '특수', '프리', '추천', '웍스', '나머지'];
  const fcCat = t => { t = String(t || ''); return /일반/.test(t) ? '일반' : /특수/.test(t) ? '특수' : /프리/.test(t) ? '프리' : /추천/.test(t) ? '추천' : /웍스/.test(t) ? '웍스' : '나머지'; };
  // v34.40 : 팀 인원 흐름 — 팀 총원 → 출근 / 휴무 → 상황판(조립·지원) · 그 외 (일일 현황과 같은 숫자)
  // v34.47 : 안정화 주문 (상황판 검색 결과 붙여넣기) — 오늘 주문번호 기억 · 이월 가능 물량
  function fcStbSet(tm) { try { const o = JSON.parse(localStorage.getItem('fcStb') || '{}'); return new Set(o.d === S.today ? (tm ? o.t : o.n) || [] : []); } catch (e) { return new Set(); } }
  function fcStbAdd(text) {   // v34.51 : 제목 날짜로 오늘/내일 나눠 기억 (이어서 붙여넣은 여러 화면도 나눔)
    const td = String(S.today).slice(5), A = fcStbSet(), B = fcStbSet(1), n0 = A.size + B.size;
    String(text || '').split(/(?=(?<!\d)\d{1,2}월\s*\d{1,2}일\s*조립처리)/).forEach(part => { const m = part.match(/(?<!\d)(\d{1,2})월\s*(\d{1,2})일\s*조립처리/), bd = m ? String(m[1]).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0') : td, st = bd === td ? A : B; const L = part.split(/\r?\n/).map(x => x.trim()); let sec = '';   /* v35.90 : '미처리' 묶음은 안정화 준비중에서 뺌 */ L.forEach((x, i) => { if (/^\(\s*\d+\s*\)$/.test(L[i + 1] || '')) sec = x; if (/^직접방문/.test(x)) sec = ''; if (sec === '미처리') return; (x.match(/\b\d{8,9}\b/g) || []).forEach(y => st.add(y)); }); });
    try { localStorage.setItem('fcStb', JSON.stringify({ d: S.today, n: [...A], t: [...B] })); } catch (e) { } return A.size + B.size - n0; }
  function fcTmrSave(R, t) { let o; try { o = JSON.parse(localStorage.getItem('fcTmr') || '{}'); } catch (e) { o = {}; } if (o.d !== S.today) o = { d: S.today, h: [] };
    o.cards = R.cards.map(c => [c.no, +c.units || 0, c.sec, c.type, c.st]); o.t = t; o.bd = R.bd; o.h = (o.h || []).filter(x => x[0] !== t).concat([[t, Math.round(R.cards.filter(c => c.sec === '미처리').reduce((a, c) => a + (+c.units || 0), 0))]]).slice(-12);
    try { localStorage.setItem('fcTmr', JSON.stringify(o)); } catch (e) { } }
  function fcTmrHtml() { let o; try { o = JSON.parse(localStorage.getItem('fcTmr') || '{}'); } catch (e) { return ''; } if (o.d !== S.today || !o.cards) return '<span class="fcc-tmr muted inl">② 내일 상황판을 넣으면 이미 내일로 넘긴 물량이 여기에 나옵니다</span>';   // v36.93 : 안내만 있을 때는 아래 설명 줄 앞에 한 줄로
    const SB = fcStbSet(1), CO = o.cards.filter(c => c[2] === '미처리'), ET = o.cards.filter(c => c[2] !== '미처리'), sum = L => L.reduce((a, c) => a + c[1], 0), u = sum(CO), K = {}, G = {}; let sb = 0;   // v34.54 : 이월 = '미처리' 묶음만 · 대량·내일 출력분은 따로
    CO.forEach(([no, v, sec, ty]) => { const k = fcCat(ty); K[k] = (K[k] || 0) + v; if (SB.has(String(no))) sb += v; });
    ET.forEach(([, v, sec]) => { G[sec || '그 외'] = (G[sec || '그 외'] || 0) + v; });
    const kk = FC_CAT.filter(k => K[k]).map(k => `${k} <b>${K[k]}</b>`).join(' · '), g = Object.entries(G).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} <b>${v}</b>`).join(' · ');
    return `<div class="fcc-tmr"><div><small>오늘 → 내일 이월 <span>(${esc(o.t)} 기준 · ${esc(o.bd || '')} 상황판 미처리)</span></small><b>${u}대</b>${SB.size ? `<em>그중 안정화 <b>${sb}</b>대</em>` : '<em class="muted">안정화 수 = 내일 날짜 안정화 검색을 넣으면 표시</em>'}</div><div><small>이월 분류</small><p>${kk || '-'}</p>${g ? `<small>내일 상황판 그 외 (이월 아님 · 대량·내일 출력분) ${sum(ET)}대</small><p>${g}</p>` : ''}</div>${o.h && o.h.length > 1 ? `<div><small>이월 흐름</small><p>${o.h.map(x => `${esc(x[0])} <b>${x[1]}</b>`).join(' → ')}</p></div>` : ''}</div>`; }

  function fcAttTxt(onB, asm) {
    const A = S._fcAtt && S._fcAtt.d === S.today ? S._fcAtt : null;
    if (!A) { if (!S._fcAttL) { S._fcAttL = 1; api('daily', { date: S.today }).then(r => { const D = ddModel(r); S._fcAtt = { d: S.today, total: D.total, off: D.off.length }; document.querySelectorAll('[data-fcatt]').forEach(el => (el.innerHTML = fcAttTxt(+el.dataset.onb || onB, +el.dataset.asm || asm))); }).catch(() => { }).finally(() => { S._fcAttL = 0; }); }
      return `<small>오늘 상황판 ${onB}명 · 팀 인원 불러오는 중…</small>`; }
    const att = A.total - A.off, etc = Math.max(0, att - onB);
    return `<small>팀 <b>${A.total}</b> = 출근 <b>${att}</b> + 휴무 <b>${A.off}</b></small><small>출근 ${att} = 상황판 <b>${onB}</b> (조립 ${asm} · 지원 ${onB - asm}) + 그 외 업무 <b>${etc}</b></small>`;
  }
  // v35.31 : 마감예측 인원 = 웹 출근 기준 (그룹 출근 − 매니저 − 업무배정 지원) · 상황판은 확인용
  function fcWeb() {
    const W = S._fcWeb && S._fcWeb.d === S.today ? S._fcWeb : null;
    if (!W && !S._fcWebL) { S._fcWebL = 1; api('daily', { date: S.today }).then(r => { const D = ddModel(r), M = ['매니저', '팀장'], o = { d: S.today, total: D.total, off: D.off.length, asm: [], line: 0, mfg: 0, stb: 0, sup: 0, mgr: 0, etc: 0, ms: [] };
      (D.G || []).forEach(g => (g.L || []).forEach(p => { if (p.off || p.kind === 'off') return; if (M.includes(p.title)) { o.mgr++; return; } if (p.task) { o.sup++; return; }
        if (/^[1-4]그룹$/.test(g.g)) o.asm.push(p.name); else if (g.g === '라인') o.line++; else if (g.g === '제조') { o.mfg++; o.ms.push(p.name); } else if (g.g === '안정화') { o.stb++; o.ms.push(p.name); } else o.etc++; }));
      S._fcWeb = o; fcChipRe(); { const h = $('#fcat'); if (h && S.fcK) h.innerHTML = fcHead(); } const fo = $('#fcout'); if (fo && S.fcK && (S.fcTab || 'sum') !== 'rep') fo.innerHTML = fcView(S.fcK); }).catch(() => { }).finally(() => { S._fcWebL = 0; }); }
    return W;
  }
  function fcAsmN(K) { const W = fcWeb(); return W ? W.asm.length : K.X.act.length; }   // v35.89 : 제목줄 조립 인원 = 웹 조립자 출근 기준
  // v36.63 : 실제 완료 대수 기준 — 관리툴 조립내역(완료 시각) 평일 8일(12/14~18·21~23)의 시간대별 완료 대수. 지난 날로 맞춰 본 오차 6~8%(18시 이후 11%)
  const FCP_H = { 8: 2, 9: 17, 10: 33, 11: 57, 12: 48, 13: 48, 14: 91, 15: 95, 16: 101, 17: 110, 18: 106, 19: 122 }, FCP_OT = 82, FCP_N = 57;   // 19시는 19:00~19:30을 1시간으로 환산 · 19:30 뒤 전원 연장 = 시간당 82대(12/14·21·23·28 평균, 날마다 56~119대)
  const FCP_ASM = 47.75;   // 위 8일의 하루 평균 조립 인원(1~4그룹, 업무데이터) → 야근 없이 1인 하루 = 769 ÷ 47.75 = 16.1대 (12/28 실적도 19:30까지 805대 ÷ 50명 = 16.1대)
  const fcpSum = (a, b) => { let w = 0; for (let t = a; t < b; t++) w += (t < 1170 ? FCP_H[Math.floor(t / 60)] || 0 : FCP_OT) / 60; return w; };
  // v37.57 : 야근 처리량 = 사람마다 (최근 60일 평일 1일 평균 웹 환산 ÷ 510분) × 본인 야근 시간의 합 × FC_OTK (양매니저님 12/31 : 어림잡지 말고 개인별 속도로)
  //   FC_OTK = 실제 완료 대수 ÷ 개인 속도 합. 12/28 1.25 · 12/29 1.22 · 12/30 1.17, 합쳐서 1.216 (그날을 빼고 맞힌 오차 평균 5대, 고정 82대일 때 약 47대)
  //   조립 1~4그룹 + 제조 · 안정화 (야근 때 조립을 도움 · 라인은 완료 기록이 없어 뺌). 기록 5일 미만 = 조립은 조립 평균, 제조 · 안정화는 0
  const FC_OTK = 1.216;
  function fcOtV(W) {   // 이름 → 분당 대수 (기록을 아직 못 받았으면 null → 전처럼 고정 속도)
    const SK = S.fc && S.fc.skill; if (!SK || !W || !W.asm.length) return null; const M = {}; Object.keys(SK).forEach(k => { const v = SK[k]; if (v && +v[1] >= 5 && +v[0] > 0) M[normName(k)] = +v[0]; });
    const kn = W.asm.map(n => M[normName(n)]).filter(v => v > 0); if (kn.length < W.asm.length / 2) return null; const av = kn.reduce((a, b) => a + b, 0) / kn.length;
    return (n, ms) => (M[normName(n)] || (ms ? 0 : av)) / 510 * FC_OTK;
  }
  const fcOtAll = W => { const v = fcOtV(W); return v ? 60 * (W.asm.reduce((a, n) => a + v(n), 0) + (W.ms || []).reduce((a, n) => a + v(n, 1), 0)) : null; };   // 전원 연장일 때 시간당 대수
  // v37.16 : 17시 이후 출력분은 웍스 = 오늘 출고, 추천 = 다음 날 이월 (양매니저님 12/29 · 지난 상황판 7일과 일치)
  const fcpStb = (c, SB, now) => c.st === '준비중' && (c.sec === '안정화' || SB.has(String(c.no)) || now >= 1020 && /추천/.test(c.type || '') && fcHm(c.t) >= 1020 && fcHm(c.t) <= now);   // 안정화 준비중 = 오후에 다음 날로 이월 (상황판 왼쪽 묶음 '안정화')
  function fcVol(K, inc) { const SB = !K.repDate || K.repDate === S.today ? fcStbSet() : new Set(), o = { D: 0, done: 0, sw: 0, ext: Math.max(0, Math.round(K.extra || 0)) }; K.R.cards.forEach(c => { const v = isFinite(+c.units) ? +c.units : 1; if (fcpStb(c, SB, K.now)) { o.sw += v; if (!inc) return; } o.D += v; if (c.st === '조립완료') o.done += v; }); o.all = o.D + o.ext; o.rem = o.all - o.done; return o; }
  const fcDu = R => R.cards.reduce((a, c) => a + (c.st === '조립완료' ? (isFinite(+c.units) ? +c.units : 1) : 0), 0);
  function fcPlan(K, V) {
    const C = K.C, now = K.now, close = fcHm(C.close), n = (K.X.act || []).length, W = !K.repDate || K.repDate === S.today ? fcWeb() : null, asm = W ? W.asm.length : n, k = n >= 45 ? 1 : n / FCP_N, H = Math.max(0, close - now) / 60, du = fcDu(K.R), otI = fcOtAll(W), otR = otI || FCP_OT * k;
    const pv = K.prev || (S.fc && S.fc.prev), L = (K.snaps || []).map(x => x.s).filter(x => x && x.t && x.du != null).map(x => ({ t: fcHm(x.t), du: x.du })); if ((!K.repDate || K.repDate === S.today) && pv && pv.c && pv.t) L.push({ t: fcHm(pv.t), du: pv.c.reduce((a, c) => a + (c[1] === '조립완료' ? +c[3] || 0 : 0), 0) });
    const near = (g, lo, hi) => L.filter(x => now - x.t >= lo && now - x.t <= hi && du >= x.du).sort((a, b) => Math.abs(now - a.t - g) - Math.abs(now - b.t - g))[0], c1 = near(60, 25, 130), c2 = near(110, 55, 160);
    const cur = c1 ? (du - c1.du) / ((now - c1.t) / 60) : null, same = c1 ? fcpSum(c1.t, now) * k / ((now - c1.t) / 60) : null, us2 = c2 ? fcpSum(c2.t, now) * k : 0, r = us2 > 20 ? Math.max(0.5, Math.min(1.5, (du - c2.du) / us2)) : 1, f = k * (1 + 0.25 * (r - 1));   // 최근 속도는 25%만 반영 (그대로 이으면 오차 11~17%)
    const cap = m => fcpSum(m, close) * f, U = now < close ? cap(now) : 0, er = now >= 1080 ? 0.11 : now >= 840 ? 0.07 : 0.1, dv = Math.max(5, Math.hypot(U * er, (V.ext || 0) * 0.25)), left = Math.max(0, V.rem - U), lo = Math.max(0, V.rem - U - dv), hi = Math.max(0, V.rem - U + dv);
    const fin = (g, ot = otR) => { if (V.rem < 0.5) return now; const u = U + g; if (now < close && u >= V.rem) { const z = f * (U > 0 ? u / U : 1); let w = 0; for (let t = now; t < close; t++) { w += fcpSum(t, t + 1) * z; if (w >= V.rem) return t + 1; } return close; } return Math.max(now, close) + Math.ceil((V.rem - (now < close ? u : 0)) / ot * 60); };
    return { n, asm, H, U, cur, same, from: c1 ? c1.t : null, need: H > 0 ? V.rem / H : null, left, lo, hi, close, now, ot: otR, otI: !!otI, fin: fin(0), fLo: fin(dv), fHi: fin(-dv), fHalf: fin(0, otR / 2), add: m => { const h = cap(m); return m < close - 14 && h > 0 && n > 0 && left >= 0.5 ? Math.ceil(left / (h / n)) : null; }, at: (t, q, o) => t < Math.max(now, close) ? null : Math.max(0, left + q - o * (t - Math.max(now, close)) / 60) };
  }
  const fcPlSm = K => { const P = fcPlan(K, fcVol(K)), r = v => v == null ? null : Math.round(v); let O = null; try { O = fcOtCrew(K, P); } catch (e) { } return { z: r(O ? O.at(P.close + 90, 0) : P.at(P.close + 90, 0, P.ot)), zn: O ? O.n : null,   /* v37.17 : 21:00 예상 잔여 · 야근 조립 인원 — 서버 fc_acc에 계속 쌓아 실제와 비교 */ c: r(P.cur), nd: r(P.need), f: P.fin, fl: P.fLo, fh: P.fHi, lf: r(P.left), l1: r(P.lo), l2: r(P.hi) }; };   // 버튼·기록용 요약 (나중에 실제 결과와 비교)
  function fcLates(K) { const M = {}; K.R.cards.forEach(c => { const k = c.sec || '기타', m = M[k] = M[k] || { t: 0, d: 0 }, u = isFinite(+c.units) ? +c.units : 1; m.t += u; if (c.st === '안정화중' || c.st === '조립완료') m.d += u; }); return Object.keys(M).filter(k => { const h = /^(\d{1,2})시$/.exec(k); if (!h || ['7시', '16시', '17시'].indexOf(k) >= 0) return false; const hh = +h[1] < 7 ? +h[1] + 12 : +h[1]; return K.now - hh * 60 >= 300 && Math.round(M[k].d / (M[k].t || 1) * 100) < 50; }); }
  function fcHead() {   // 제목줄 : 업데이트 시각 한 줄
    const K = S.fcK; if (!K) return ''; const auto = /자동/.test(S.fcAt || ''), nx = FC_AT(new Date(S.today + 'T00:00:00').getDay()).find(t => t > K.now) || 9999, L = fcLates(K);
    return `<b class="fch-t">${fcFmt(K.now)} 업데이트<small>${auto ? '자동' + (nx <= fcHm(K.C.close) ? ' · 다음 ' + fcFmt(nx) : '') : '붙여넣기'} · 조립 ${fcAsmN(K)}명</small></b>${L.length ? `<span class="fch-w">⚠ ${esc(L.join('·'))} 출력분 처리 지연</span>` : ''}`;
  }
  // v36.86 : 관리툴 출력현황은 서버를 일반조립·특수조립 안에 넣어 셈 — 특수조립의 남는 대수·환산과 맞는 서버 주문을 특수로, 나머지는 일반으로
  function fcSrv(R) {
    const L = R.cards.filter(c => /서버/.test(c.type || '')), o = (R.out || []).find(x => /특수/.test(x.k)), T = R.cards.filter(c => fcCat(c.type) === '특수'), u = c => isFinite(+c.units) ? +c.units : 1, M = new Map(); L.forEach(c => M.set(c, '일반')); if (!o || !L.length || L.length > 12) return M;
    const q = o.units - T.reduce((a, c) => a + u(c), 0), v = o.conv - T.reduce((a, c) => a + (+c.conv || 0), 0); if (q <= 0) return M; let best = null;
    for (let b = 1; b < 1 << L.length; b++) { let n = 0, w = 0; L.forEach((c, i) => { if (b >> i & 1) { n += u(c); w += +c.conv || 0; } }); if (n === q && (!best || Math.abs(w - v) < best[1])) best = [b, Math.abs(w - v)]; }
    if (best) L.forEach((c, i) => { if (best[0] >> i & 1) M.set(c, '특수'); }); return M;
  }
  // v36.94 : 야근조사(otPlan) 오늘 명단 — 조립 인원 중 야근 시간을 넣은 사람으로 연장 근무 이월 계산 · 21:00 잔여
  function fcOt(K) {
    if (K && K.repDate && K.repDate !== S.today) return null;
    const O = S._fcOt && S._fcOt.d === S.today ? S._fcOt : null;
    if ((!O || Date.now() - O.at > 6e5) && !S._fcOtL) { S._fcOtL = 1;   // 새 상황판 · 창 열기 · 야근조사 저장 뒤(at = 0)와 10분마다 다시 읽음 (그동안은 전 값)
      api('otPlan', { op: 'get', d: S.today }).then(r => { S._fcOt = { d: S.today, plan: (r && r.plan) || {}, g: Object.fromEntries(((r && r.staff) || []).map(x => [normName(x[0]), x[1]])), at: Date.now() }; fcChipRe(); const fo = $('#fcout'); if (fo && S.fcK && (S.fcTab || 'sum') !== 'rep') fo.innerHTML = fcView(S.fcK); }).catch(() => { S._fcOt = { d: S.today, plan: (O && O.plan) || {}, g: (O && O.g) || {}, at: Date.now() }; }).finally(() => { S._fcOtL = 0; }); }
    return O;
  }
  const fcAllTx = asm => { const W = fcWeb(); return W ? `근무 인원 ${W.total - W.off}명 (조립 ${asm}명)` : `조립 ${asm}명`; };   // 근무 인원 = 팀 전체 출근 · 처리량은 조립 인원으로만 계산
  function fcOtCrew(K, Q) {   // { n, part, mins[], perP, at(t,q), fin } — 야근조사가 없으면 null
    const O = fcOt(K), W = fcWeb(); if (!O || !W || !W.asm.length || !Q.asm) return null;
    const P = {}; Object.keys(O.plan).forEach(k => (P[normName(k)] = O.plan[k]));
    // v37.08 : 아무도 입력하지 않은 조립 그룹은 전원 90분으로 가정 (0분을 넣으면 안 하는 것) · miss = 미입력 그룹, all = 팀 전체 참여, real = 입력된 조립 참여
    const has = k => P[k] && P[k][0] !== '' && P[k][0] != null, G = O.g || {}, ent = W.asm.filter(n => has(normName(n))).length; if (!ent) return null;
    const inG = new Set(Object.keys(P).filter(has).map(k => G[k])), gap = n => { const g = G[normName(n)]; return !!g && !inG.has(g); }, miss = [...new Set(W.asm.filter(gap).map(n => G[normName(n)]))].sort();
    const mOf = n => { if (gap(n)) return 90; const m = has(normName(n)) ? +P[normName(n)][0] : NaN; return isFinite(m) && m > 0 ? Math.min(m, 180) : 0; }, mins = W.asm.map(mOf);
    const real = W.asm.filter(n => !gap(n) && +(P[normName(n)] || [])[0] > 0).length, all = Object.keys(P).filter(k => +P[k][0] > 0).length, missTx = miss.length ? miss.map(g => g.replace('그룹', '')).join('·') + '그룹' : '';
    const perP = Q.ot / Q.asm, n = mins.filter(m => m > 0).length, full = mins.filter(m => m >= 90).length;
    const V = fcOtV(W), PP = V ? W.asm.map((n, i) => [mins[i], V(n)]).concat((W.ms || []).map(n => [mOf(n), V(n, 1)])) : mins.map(m => [m, perP / 60]);   // [야근 분, 분당 대수]
    const done = x => PP.reduce((a, [m, v]) => a + v * Math.min(m, Math.max(0, x)), 0);
    const at = (t, q) => t < Math.max(Q.now, Q.close) ? null : Math.max(0, Q.left + q - done(t - Math.max(Q.now, Q.close)));
    let fin = null; if (Q.left < 0.5) fin = Q.now; else for (let x = 1; x <= 180; x++) if (done(x) >= Q.left) { fin = Math.max(Q.now, Q.close) + x; break; }
    return { n, full, part: n - full, perP, at, fin, real, all, missTx, tx: `야근 인원 ${all}명 (조립 ${real}명)`, outTx: (() => { const M = {}; mins.forEach(m => { if (m > 0) M[m] = (M[m] || 0) + 1; }); const k = Object.keys(M).map(Number).sort((a, b) => a - b); return k.length > 1 ? '조립 ' + k.map(m => `${fcFmt(Q.close + m)}까지 ${M[m]}명`).join(' · ') : ''; })() };   // outTx : 퇴근 시각별 조립 인원 (모두 같으면 비움)
  }
  function fcCatHtml(K) {
    const { R, C, now, X } = K, inc = S.fcStb === 'inc', u = c => isFinite(+c.units) ? +c.units : 1, SB = !K.repDate || K.repDate === S.today ? fcStbSet() : new Set();
    const M = {}; FC_CAT.concat('합계').forEach(k => (M[k] = { D: 0, w: 0, wc: 0, a: 0, ac: 0, s: 0, sc: 0, d: 0, dc: 0, sw: 0, sa: 0, bo: 0, bw: 0, ba: 0, boc: 0, bwc: 0, bac: 0, bdc: 0, P: new Set() })); const SV = fcSrv(R);   // bo·bw·ba = 관리툴 상황판과 같은 출력·준비중·조립중(안정화중 포함)
    R.cards.forEach(c => { const v = u(c), cv = fcWc(c), sb = fcpStb(c, SB, K.now); [M[SV.get(c) || fcCat(c.type)], M['합계']].forEach(m => { m.bo += v; m.boc += cv; if (c.st === '준비중') { m.bw += v; m.bwc += cv; } else if (c.st === '조립중' || c.st === '안정화중') { m.ba += v; m.bac += cv; } else if (c.st === '조립완료') m.bdc += cv; if (sb) { m.sw += v; if (!inc) return; } else if (c.st === '조립중' && (c.sec === '안정화' || SB.has(String(c.no)))) m.sa += v; m.D += v; if ((c.st === '조립중' || c.st === '조립완료') && c.who) m.P.add(c.who); if (c.st === '준비중') { m.w += v; m.wc += cv; } else if (c.st === '조립중') { m.a += v; m.ac += cv; } else if (c.st === '안정화중') { m.s += v; m.sc += cv; } else if (c.st === '조립완료') { m.d += v; m.dc += cv; } }); });
    const n0 = v => Math.round(v).toLocaleString(), f1 = v => (Math.round(v * 10) / 10).toFixed(1), hm = fcTm, T = M['합계'], VL = fcVol(K, inc), Q = fcPlan(K, VL), close = Q.close, ext = VL.ext, all = VL.all;
    const pf = K.auto && K.pf, upo = K.upo || 1, ex = pf && K.auto.ex, exLo = ex ? Math.round(ext * 0.8) : pf ? Math.round(pf.afMin * upo) : ext, exHi = ex ? Math.round(ext * 1.2) : pf ? Math.round(pf.afMax * upo) : ext, lateU = K.pf && K.pf.late >= 1 && now < 17 * 60 + 25 ? Math.round(K.pf.late * upo) : 0, early = now < (fcHm(C.open) ?? 840);
    const wc = (v, x) => v ? ` <span class="fcc-c">(${n0(x)})</span>` : '';   // 대수 옆 웹 환산
    const frac = all > 0 ? Math.max(0, Math.min(1, (all - Q.U) / all)) : 1;   // 마감까지 완료할 양을 빼면 지금까지 완료되어 있어야 할 비율
    const row = (k, m) => { const left = m.w + m.a + m.s, lc = m.wc + m.ac + m.sc, nd = (m.D + (T.D > 0 ? ext * m.D / T.D : 0)) * frac, df = Math.round(m.d) - Math.round(nd);
      return `<tr class="${k === '합계' ? 'tot' : 'fcc-' + k}"><td>${k === '합계' ? '합계' : `<i></i><b>${k}</b>`}</td><td>${(() => { const W = fcWeb(), A = W ? new Set(W.asm.map(normName)) : null, P2 = k === '특수' && M['프리'] ? new Set([...m.P, ...M['프리'].P]) : m.P, n = k === '합계' && W ? W.asm.length : [...P2].filter(x => !A || A.has(normName(x))).length; if (k === '프리') return '<small class="muted">특수에 포함</small>'; return n ? n + '<small>명</small>' : '-'; })()}</td><td class="fcc-sp"><b>${n0(m.bo)}</b>${wc(m.bo, m.boc)}</td><td><b>${n0(m.bw)}</b>${wc(m.bw, m.bwc)}</td><td class="a"><b>${n0(m.ba)}</b>${wc(m.ba, m.bac)}</td><td class="fcp-g"><b>${n0(m.d)}</b>${wc(m.d, m.bdc)}</td><td class="fcc-sp fcp-c">${m.sw ? n0(m.sw) : '-'}</td><td class="s">${n0(m.s)}</td><td class="a">${m.sa ? n0(m.sa) : '-'}</td><td class="fcc-sp"><b class="fcc-n">${n0(left)}대</b> <span class="fcc-c">(${n0(lc)})</span></td><td>${n0(nd)}대</td><td><b class="${df >= 0 ? 'fcc-p' : 'fcc-m'}">${df > 0 ? '+' : df < 0 ? '−' : ''}${Math.abs(df)}</b></td></tr>`; };
    const cell = (o, t) => { const v = Q.at(t, 0, o), w = lateU ? Q.at(t, lateU, o) : null; return v == null ? '<td class="muted">-</td>' : `<td><b class="${Math.round(v) ? '' : 'fcp-g'}">${n0(v)}</b>${w != null ? `<small>(${n0(w)})</small>` : ''}</td>`; }, OT = [0, 30, 60, 90].map(x => close + x), half = Math.ceil(Q.asm / 2), OC = fcOtCrew(K, Q), t21 = close + 90, r21 = OC ? OC.at(t21, 0) : Q.at(t21, 0, Q.ot), allTx = fcAllTx(Q.asm), ocTx = OC ? OC.tx : allTx, ocMs = OC ? (OC.missTx ? ` · ${OC.missTx} 미입력은 전원 가정` : '') : ' · 야근조사 입력 전', ocFin = OC ? OC.fin : Q.fin;   // v36.94
    const lv = Math.round(Q.left), act = X.act || [], WB = !K.repDate || K.repDate === S.today ? fcWeb() : null, asmB = act.filter(p => /^[1-4]그룹$/.test(fcWebG(p.name) || '')).length;
    return `<div class="fcp-a">
        <div><small>오늘 남은 물량</small><b class="n">${n0(T.w + T.a + T.s)}대 <em title="조립자가 누르는 웹 환산 기준 · 조립 전 주문은 부품으로 예상한 값">웹 환산 ${n0(T.wc + T.ac + T.sc)}</em></b><small>준비중 <b>${n0(T.bw)}</b> + 조립중·안정화중 <b>${n0(T.ba)}</b>${T.sw && !inc ? ` − 익일 이월 <b class="fcp-c">${n0(T.sw)}</b>` : ''}</small></div>
        <div><div class="fcc-st"><div class="s4"><small>전체</small><b>${n0(T.bo)}</b><small>환산 ${n0(T.boc)}</small></div><div class="s0"><small>준비중</small><b>${n0(T.bw)}</b><small>환산 ${n0(T.bwc)}</small>${T.sw ? `<small>익일 이월 ${n0(T.sw)}</small>` : ''}</div><div class="sx" title="관리툴 상황판의 조립중 = 조립중 + 안정화중"><p class="s1"><small>조립중</small><b>${n0(T.a)}<i>대${T.a ? ` (${n0(T.ac)})` : ''}</i></b></p><p class="s2"><small>안정화중</small><b>${n0(T.s)}<i>대${T.s ? ` (${n0(T.sc)})` : ''}</i></b></p><small class="sm">관리툴 조립중 ${n0(T.ba)}</small></div><div class="s5"><small>조립완료</small><b>${n0(T.d)}</b><small>환산 ${n0(T.bdc)}</small></div></div><div class="fcp-sw"><button type="button" data-fcstb="carry" class="${inc ? '' : 'on'}" title="상황판 '안정화' 묶음의 준비중과 17시 이후 출력된 추천의 준비중은 다음 날로 넘어가므로 오늘 물량에서 뺌">안정화·17시 뒤 추천 이월</button><button type="button" data-fcstb="inc" class="${inc ? 'on' : ''}">오늘 물량에 포함</button></div></div>
        <div><small>추가 출력 예상</small><b class="n">+${n0(ext)}대</b><small>금일 총 물량 ${n0(all)}대${T.sw && !inc ? '(이월 제외)' : ''}${pf && exHi > exLo ? ` · 범위 +${n0(exLo)}~${n0(exHi)}` : ''}${ex && ext ? `<br>조립 전표 ${n0(ex.lst)} + 배송 묶음 ${n0(ex.dlv)}` : ''}${lateU ? `<br>17:30 묶음 약 ${n0(lateU)}대 별도` : ''}${K.pf ? '' : '<br>출력 기록 없음'}${K.auto || !K.pf ? '' : '<br>직접 입력값 사용'}</small></div></div>
      <div class="fcp-b"><div class="k"><small>현재 시간당 완료</small><b class="n">${Q.cur == null ? '집계 전' : n0(Q.cur) + '대'}</b><small>${Q.cur == null ? '다음 갱신부터 표시' : fcFmt(Q.from) + '~' + fcFmt(now) + ' 실적 · 같은 시간 평소 ' + n0(Q.same) + '대'}</small></div>
        <div><small>마감까지 완료 예상</small><b class="n">${n0(Q.U)}대</b><small>${Q.H > 0 ? `시간당 ${n0(Q.U / Q.H)}대 · 12월 평일 8일 실적 기준` : '마감 시각 지남'}</small></div>
        <div><small>정시 마감에 필요한 양</small><b class="n">${Q.need == null ? '-' : '시간당 ' + n0(Q.need) + '대'}</b><small>${Q.H > 0 ? '남은 ' + n0(VL.rem) + '대' + (ext ? ' (추가 출력 포함)' : '') + ' ÷ ' + f1(Q.H) + '시간' : '남은 ' + n0(VL.rem) + '대'}</small></div>
        <div class="fcp-rs"><table>${lv ? `<tr><td>${esc(C.close)} 미완료</td><td><b class="fcp-r">${n0(lv)}대</b></td><td><small>예상 범위 ${n0(Q.lo)}~${n0(Q.hi)}대</small></td></tr>${r21 == null ? '' : Math.round(r21) ? `<tr><td>${fcFmt(t21)} 미완료</td><td><b class="fcp-r">${n0(r21)}대</b></td><td><small>${ocTx}${OC && OC.missTx ? `<br>${OC.missTx} 미입력은 전원 가정` : ' 연장 기준' + ocMs}</small></td></tr>` : `<tr><td>완료 예상</td><td><b class="fcp-u">${hm(ocFin)}</b></td><td><small>${ocTx}${OC && OC.missTx ? `<br>${OC.missTx} 미입력은 전원 가정` : ' 연장 기준'}</small></td></tr>`}` : `<tr><td>완료 예상</td><td><b class="fcp-g">${hm(Q.fin)}</b></td><td><small>정시 마감 가능</small></td></tr><tr><td>${esc(C.close)} 미완료</td><td><b class="fcp-g">0대</b></td><td><small>예상 범위 ${n0(Q.lo)}~${n0(Q.hi)}대</small></td></tr>`}</table>${early ? '<small>14시 이전 예측은 참고용</small>' : ''}</div></div>
      <div class="fcp-m">${WB ? `조립 <b>${WB.asm.length}</b> · 라인 <b>${WB.line}</b> · 제조 <b>${WB.mfg}</b> · 안정화 <b>${WB.stb}</b> · 지원 <b>${WB.sup}</b><span>팀 <b>${WB.total}</b> = 출근 <b>${WB.total - WB.off}</b> + 휴무 <b>${WB.off}</b> · 매니저 ${WB.mgr}${WB.etc ? ' · 그 외 ' + WB.etc : ''}</span>` : `조립 <b>${asmB}</b> · 지원 <b>${act.length - asmB}</b><span data-fcatt>${fcAttTxt(act.length, asmB)}</span>`}</div>
      <div class="fcp-o"><div><b class="q">대응 방안</b><table><tr><th>구분</th><th>결과</th><th>비고</th></tr>
          <tr><td>정시 마감</td><td><b class="${lv ? 'fcp-r' : 'fcp-g'}">${lv ? n0(lv) + '대 이월' : '이월 없음'}</b></td><td><small>${T.sw && !inc ? '안정화 준비중 ' + n0(T.sw) + '대 별도 이월' : lv ? '' : '정시 마감 가능'}</small></td></tr>
          ${(() => { const wd = new Date((K.repDate || S.today) + 'T00:00:00').getDay(); if (!wd || wd === 6 || !Q.asm) return ''; const per = fcpSum(0, close) / FCP_ASM, nd = Math.ceil(all / per), ad = nd - Q.asm;   // v37.12 : 지금 급히 넣을 인원이 아니라, 오늘 총 물량을 야근 없이 하려면 처음부터 몇 명이 있어야 하는지 (양매니저님 12/29)
            return `<tr><td>적정 조립 인원</td><td><b class="fcp-u">${nd}명</b> <b class="${ad > 0 ? 'fcp-r' : 'fcp-g'}">${ad > 0 ? `(+${ad}명)` : '(충분)'}</b></td><td><small>야근 없이 총 ${n0(all)}대 ÷ 1인 하루 ${f1(per)}대 · 현재 ${Q.asm}명은 ${n0(Q.asm * per)}대까지</small></td></tr>`; })()}
          <tr><td>연장 근무</td><td><b class="fcp-u">${!lv ? '불필요' : r21 != null && Math.round(r21) ? `${fcFmt(t21)}까지 ${n0(r21)}대 이월` : `${hm(ocFin)} 완료`}</b></td><td><small>${!lv ? '' : ocTx + ' 기준' + ocMs + (now < 1020 ? ' · 17:00 업데이트 후 확정' : '')}</small></td></tr></table></div>
        <div><b class="q">연장 근무 시 이월 예상 <small>${lateU ? '( ) 안은 17:30 출력분 포함 · ' : ''}단위: 대</small></b><table><tr><th>구분</th>${OT.map(t => `<th>${fcFmt(t)}</th>`).join('')}</tr>${OC ? `<tr class="fcp-oc"><td><b>${OC.tx}</b>${OC.missTx ? `<small>${OC.missTx} 미입력은 전원 가정</small>` : ''}${OC.outTx ? `<small>${OC.outTx}</small>` : ''}</td>${OT.map(t => { const v = OC.at(t, 0), w = lateU ? OC.at(t, lateU) : null; return v == null ? '<td class="muted">-</td>' : `<td><b class="${Math.round(v) ? '' : 'fcp-g'}">${n0(v)}</b>${w != null ? ` <small>(${n0(w)})</small>` : ''}</td>`; }).join('')}</tr>` : ''}<tr><td>${allTx}</td>${OT.map(t => cell(Q.ot, t)).join('')}</tr>${OC ? '' : `<tr><td>조립 절반 ${half}명</td>${OT.map(t => cell(Q.ot / 2, t)).join('')}</tr>`}</table>${OC ? '' : '<small class="muted">야근조사 입력 전 · 입력되면 참여 인원으로 계산</small>'}</div></div>
      <table class="fcc-tb"><colgroup>${[8, 7, 11, 9, 9, 10, 8, 7, 7, 11, 7, 6].map(w => `<col style="width:${w}%">`).join('')}</colgroup><tr class="fcc-g"><th colspan="2"></th><th colspan="4" class="g1">상황판 대수 <small>(웹 환산)</small></th><th colspan="3" class="g2">그중 안정화 · 이월</th><th colspan="3" class="g3">마감 예측</th></tr><tr><th>분류</th><th>조립자</th><th class="fcc-sp">전체</th><th>준비중</th><th>조립중</th><th>조립완료</th><th class="fcc-sp">준비중 <small>(익일 이월)</small></th><th>안정화중</th><th>조립중</th><th class="fcc-sp">남은 대수 <small>(웹 환산)</small></th><th>완료 기준 <small>(${fcFmt(now)})</small></th><th>차이</th></tr>${FC_CAT.concat('합계').map(k => row(k, M[k])).join('')}</table>
      ${(h => /\binl\b/.test(h) ? '' : h)(fcTmrHtml())}
      <div class="fcc-nt">${(h => /\binl\b/.test(h) ? h + ' ' : '')(fcTmrHtml())}마감까지 완료 예상 = 12월 평일 8일의 같은 시간대 완료 대수(최근 속도 25% 반영) · 완료 기준 = ${esc(C.close)}에 마감하려면 지금까지 완료되어 있어야 할 대수 · 연장 근무 = ${Q.otI ? '개인별 속도 × 본인 야근 시간' : `조립 전원 시간당 ${FCP_OT}대`}</div>`;
  }
  function fcGlanceHtml(K) {   // v34.26 : 한눈에 보기 — 숫자만 (완료·안정화·조립중·준비중 · 인원 · 진행률 · 지금쯤 필요 · 차이 · 예상 완료)
    const { R, C, now, U } = K, u = c => isFinite(+c.units) ? +c.units : 1, by = { 조립완료: 0, 안정화중: 0, 조립중: 0, 준비중: 0 }, nk = { 조립완료: 0, 안정화중: 0, 조립중: 0, 준비중: 0 }, M = {};
    R.cards.forEach(c => { if (by[c.st] != null) { by[c.st] += u(c); nk[c.st]++; } const k = c.sec || '기타', m = M[k] = M[k] || { t: 0, d: 0 }; m.t += u(c); if (c.st === '안정화중' || c.st === '조립완료') m.d += u(c); });
    const left = by['준비중'] + by['조립중'], D = U.tot, eq = U.eq, pct = D > 0 ? eq / D * 100 : 0;
    const dayM = fcWork(fcHm(C.start), fcHm(C.close), C) || 510, elM = fcWork(fcHm(C.start), now, C), req = Math.max(0, Math.min(100, elM / dayM * 100)), need = D * req / 100, df = eq - need, rel = need > 0 ? df / need : 0;
    const st = need < 1 ? null : Math.abs(rel) < 0.05 ? 'eq' : df > 0 ? 'up' : 'dn', stTx = { eq: '비슷', up: '앞섬', dn: '뒤처짐' };
    const open = fcHm(C.open) ?? 840, early = now < open, ago = Math.max(0, fcNowM() - now);
    const lates = Object.keys(M).filter(k => { const h = /^(\d{1,2})시$/.exec(k); if (!h || ['7시', '16시', '17시'].indexOf(k) >= 0) return false; const hh = +h[1] < 7 ? +h[1] + 12 : +h[1]; return now - hh * 60 >= 300 && Math.round(M[k].d / (M[k].t || 1) * 100) < 50; });
    const over = U.hi == null || U.hi > U.close, t = (l, v, c, sub) => `<div class="fcg-t ${c || ''}"><small>${l}</small><b>${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`, n0 = v => Math.round(v).toLocaleString();
    return `<div class="fcbd fcb fcg">${K.repDate ? `<div class="fcb-h"><b>${esc(K.repDate.slice(5).replace('-', '/'))} ${fcFmt(now)} 상황판</b><small>${lates.length ? '⚠ ' + lates.join('·') + ' 출력분 처리 지연' : ''}</small></div>` : ''}
      ${fcCatHtml(K)}</div>`;
  }
  // v36.93 : 마감 예측 팝업 한 화면에 맞추기 — 내용이 칸보다 조금 크면(85% 이상) 살짝 줄이고, 작으면 글씨는 그대로 두고 표 줄 간격만 넓힘. 많이 넘치면(분류별·인원별 등 긴 탭) 그대로 두고 스크롤
  function fcFit() {
    const o = document.querySelector('.modal.fcm #fcout'); if (!o) return;
    if (!o._fit) { o._fit = 1; o.addEventListener('toggle', () => setTimeout(fcFit, 0), true); }
    if (!window._fcFitR) { window._fcFitR = 1; let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fcFit, 150); }); }
    const ks = [...o.children]; o.style.removeProperty('--fcrp'); ks.forEach(k => (k.style.zoom = '')); const av = o.clientHeight; if (!av || !ks.length) return;
    const need = () => { const t0 = o.getBoundingClientRect().top - o.scrollTop; return Math.max(0, ...ks.map(k => k.getBoundingClientRect().bottom)) - t0 + 12; };
    let z = av / need(); if (z < 0.85) return; z = Math.min(1, z);
    if (z >= 1) { const tr = o.querySelectorAll('.fcc-tb tbody tr, .fcc-tb tr').length; if (tr) { let p = Math.max(0, Math.min(7, Math.floor((av - need()) / tr / 2))); o.style.setProperty('--fcrp', 3 + p + 'px'); while (p > 0 && need() > av) o.style.setProperty('--fcrp', 3 + --p + 'px'); } return; }   // v37.09 : 글씨는 키우지 않고 남는 높이는 표 줄 간격으로
    if (z > 0.99) return;
    ks.forEach(k => (k.style.zoom = z));
    for (let i = 0; i < 15 && need() > av && z > 0.85; i++) { z -= 0.01; ks.forEach(k => (k.style.zoom = z)); }
    for (let i = 0; i < 15 && z < 0.99; i++) { ks.forEach(k => (k.style.zoom = z + 0.01)); if (need() > av) { ks.forEach(k => (k.style.zoom = z)); break; } z += 0.01; }   // 줄이면서 줄바꿈이 풀려 자리가 남으면 다시 키움
  }
  function fcView(K) {
    setTimeout(fcFit, 30);   // v36.93 : 한 화면에 맞추기
    const tab = S.fcTab || 'sum', tb = [['sum', '요약'], ['pace', '페이스 체크'], ['type', '분류별'], ['sec', '출력 묶음별'], ['ppl', '인원별'], ['calc', '계산식']].concat(K.now >= fcHm(K.C.close) && fcCanRep() ? [['rep', '📋 마감 리포트']] : []);
    const nw = K.now, bd = { type: K.T.filter(m => m.late).length, sec: K.R.cards.filter(c => c.st === '준비중' && /^\d{1,2}시$/.test(c.sec) && fcAge(c.t, nw) >= 300 && fcAge(c.t, nw) < 1200).length, ord: K.R.cards.filter(c => c.st === '준비중' && /퀵|방문|당일|새벽/.test(c.ship)).length };
    const bt = { type: '마감 넘길 분류', sec: '5시간 넘게 대기한 준비중', ord: '급한 배송(퀵·방문·당일·새벽) 준비중' };
    const bdh = (S.fcTab || 'sum') === 'sum' ? fcGlanceHtml(K) + `<details class="fcg-dt"><summary>세부 보기 <small>출력시간 구역별 표 · 직전 붙여넣기 대비 · 평소 실력 기준 예측</small></summary>` + fcBoardHtml(K.R.cards, K.prev, K.now, K.R) + fcSkillHtml(K) + `</details>` : '';
    return bdh + `<div class="fc2tabs">${tb.map(([k, l]) => `<button type="button" data-fctab="${k}" class="${tab === k ? 'on' : ''}" ${bd[k] ? `title="${bt[k]} ${bd[k]}"` : ''}>${l}${bd[k] ? `<span class="fc2bd">${bd[k]}</span>` : ''}</button>`).join('')}${tab !== 'sum' && tab !== 'ppl' && tab !== 'calc' && tab !== 'rep' ? `<button type="button" class="sw" data-fcsw>${S.fcU === 'a' ? '환산 기준 ⇄ 대수' : '대수 기준 ⇄ 환산'}</button>` : ''}</div><div class="fc2body">${tab === 'sum' ? '' : tab === 'pace' ? fcPaceHtml() : fcTabHtml(tab, K)}</div>`;
  }
  // v33.73 : 전표 출력 현황(하루치 엑셀) 기록 → 같은 요일 출력 흐름 · 추가 출력 자동 예상
  function fcPrParse(text, name) {
    const dm = String(name || '').match(/(20\d{2}-\d{2}-\d{2})\)?\s*(?:\(\d+\))?\.xls/i); if (!dm || /~/.test(name)) return { err: '날짜가 있는 하루치 파일이 아님' };
    const L = String(text || '').replace(/\r/g, '').split('\n').map(l => l.split('\t').map(x => x.trim())), H = L[0] || [];
    if (H[1] !== '시간' || H.indexOf('합계') < 0) return { err: '전표 출력 현황 형식이 아님' };
    const ix = k => H.indexOf(k), sums = H.map((h, i) => h === '합계' ? i : -1).filter(i => i >= 0), n = (c, i) => { const v = parseInt(c[i], 10); return i >= 0 && isFinite(v) ? v : 0; };
    const rows = L.slice(1).filter(c => /^\d+$/.test(c[0] || '') && /^\d{1,2}:\d{2}$/.test(c[1] || '')).map(c => ({ t: c[1].padStart(5, '0'), no: n(c, ix('번호')), ord: n(c, sums[0]), net: n(c, ix('인터넷')), shop: n(c, ix('매장')), mall: n(c, ix('입점몰')), quick: n(c, ix('퀵서비스')), visit: n(c, ix('직접방문')), same: n(c, ix('당일택배')), buy: n(c, sums[sums.length - 1]), who: c[ix('생성자')] || '' }));
    return rows.length ? { d: dm[1], rows } : { err: '출력 줄이 없음' };
  }
  const fcDow = d => new Date(d + 'T00:00:00').getDay();
  const fcKind = d => { const w = fcDow(d); return w === 1 ? '월요일' : w === 6 ? '토요일' : w === 0 ? '일요일' : '화~금'; };
  function fcPrOk(x) {   // 서버에서 일부가 빠진 날(주문 0인데 매입 있음 · 0건 3회 연속 · 마지막 출력 없음)은 기준에서 뺌
    const r = x.r || []; if (!r.length) return false; if (r.some(v => !v[1] && v[5] > 0)) return false;
    let run = 0; for (const v of r) { run = v[1] ? 0 : run + 1; if (run >= 3) return false; }
    return (fcHm(r[r.length - 1][0]) || 0) >= (fcDow(x.d) === 6 ? 16 * 60 : 17 * 60 + 25);
  }
  function fcPrProf(today, now) {
    const P = (S.fc && S.fc.prt) || [], DW = ['일', '월', '화', '수', '목', '금', '토'], wd = fcDow(today), FROM = '2026-11-30', same = d => d >= FROM && fcDow(d) === wd, k = DW[wd] + '요일', mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1), sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) * (v - m)))); };
    /* v35.88 : 같은 요일끼리 (바빠진 11/30부터) · 2일 안 되면 예전 묶음 */ let ds = P.filter(x => x.d < today && same(x.d) && fcPrOk(x)).slice(-8), kk = k; if (ds.length < 2) { kk = fcKind(today); ds = P.filter(x => x.d < today && fcKind(x.d) === kk && fcPrOk(x)).slice(-8); } if (ds.length < 2) return null;
    // v34.84 : 11/2~12/8 출력 분석 반영 — 최근 날 가중(성수기 증가) · 17:30 묶음(17:25 이후)은 오늘 처리에서 빼고 '내일 이월 예상'으로 따로
    const LT = 17 * 60 + 25, W = ds.map((x, i) => i + 1), wm = a => a.reduce((s, v, i) => s + v * W[i], 0) / W.reduce((s, v) => s + v, 0);
    const sum = (x, f) => x.r.reduce((s, v) => s + (f(v) ? v[1] : 0), 0), tot = ds.map(x => sum(x, () => true)), by = ds.map(x => sum(x, v => fcHm(v[0]) <= now)), af = ds.map(x => sum(x, v => fcHm(v[0]) > now && (fcHm(v[0]) < LT || now >= LT))), lt = ds.map(x => now >= LT ? 0 : sum(x, v => fcHm(v[0]) >= LT));
    const td = P.find(x => x.d === today), tAt = td ? Math.min(now, fcHm(td.r[td.r.length - 1][0]) || now) : null;   // 오늘 기록이 지금보다 앞에서 끝났으면 그 시각끼리 비교
    // v34.85 : 화~금은 오늘 지금까지 출력이 평소보다 많으면 남은 출력도 많음(18일 상관 0.65) → 차이의 45%만 반영 · 0.8~1.3배 · 14시 전까지만(검증: 13시 기준 오차 6.1→5.2건, 15시 기준은 효과 없음) · 오늘 출력 기록을 올린 날만 · 월요일은 관계 없어 안 씀
    const tN = td ? sum(td, v => fcHm(v[0]) <= tAt) : null, bA = td ? wm(ds.map(x => sum(x, v => fcHm(v[0]) <= tAt))) : null, adj = wd >= 2 && wd <= 5 && tN != null && bA > 20 && tAt >= 600 && tAt < 840 ? Math.max(0.8, Math.min(1.3, 1 + 0.45 * (tN / bA - 1))) : 1;
    if (adj !== 1) { for (let i = 0; i < af.length; i++) af[i] *= adj; }
    return { adj, kind: kk, n: ds.length, from: ds[0].d, to: ds[ds.length - 1].d, tot: wm(tot), totSd: sd(tot), by: wm(by), after: wm(af), late: wm(lt), afterSd: sd(af), afMin: Math.min(...af), afMax: Math.max(...af), afMaxD: ds[af.indexOf(Math.max(...af))].d, skip: P.filter(x => x.d < today && (kk === k ? same(x.d) : fcKind(x.d) === kk) && !fcPrOk(x)).slice(-8).length, todayN: td ? sum(td, v => fcHm(v[0]) <= tAt) : null, todayAt: tAt, byAt: td ? mean(ds.map(x => sum(x, v => fcHm(v[0]) <= tAt))) : null };
  }
  function fcPrPaste(text) {   // cozmanager 화면 복사(Ctrl+A → Ctrl+C) : 제목 줄의 날짜 + 열 순서(화면 기준)로 읽음
    const t = String(text || '').replace(/\r/g, ''), dm = t.match(/(20\d{2}-\d{2}-\d{2})\s*전표\s*출력\s*현황/); if (!dm) return { err: '제목 줄(<날짜 전표 출력 현황>)이 없음 · 화면 전체(Ctrl+A)를 복사하세요' };
    const n = v => { const x = parseInt(String(v || '').replace(/,/g, ''), 10); return isFinite(x) ? x : 0; };
    const rows = t.split('\n').map(l => l.split('\t').map(x => x.trim())).filter(c => /^\d+$/.test(c[0] || '') && /^\d{1,2}:\d{2}$/.test(c[1] || '') && c.length >= 21)
      .map(c => ({ t: c[1].padStart(5, '0'), no: n(c[2]), ord: n(c[6]), net: n(c[3]), shop: n(c[4]), mall: n(c[5]), same: n(c[10]), visit: n(c[12]), quick: n(c[13]), buy: n(c[20]), who: c[22] || '' }));
    return rows.length ? { d: dm[1], rows } : { err: '출력 줄을 찾지 못함' };
  }
  function fcPrNote(p) { const x = { d: p.d, r: p.rows.map(r => [r.t, r.ord, r.quick, r.visit, r.same, r.buy]) }; return fcPrOk(x) ? '' : (p.d === S.today && !p.rows.some(r => fcHm(r.t) >= 17 * 60 + 25) ? ' · 아직 마감 전(17:30 출력 없음) → 마감 후 다시 올리면 기준에 들어감' : ' · 출력 기록 일부 빠짐 → 기준에서 제외'); }
  function fcPrOpen() {
    modal(`<h3>출력 기록 올리기</h3><p class="muted">cozmanager → 운송장 출력 → 출력현황리스트 · 하루 출력이 끝난 뒤(17:30 출력 후) 올리세요. 같은 날짜는 새 것으로 바뀝니다. 기록이 일부 빠진 날은 저장은 되지만 예측 기준에서는 자동 제외됩니다.</p>
      <div class="fcprbox"><div><b>① 엑셀 파일</b><p class="muted">날짜별 [엑셀출력] 파일 "전표 출력 현황(날짜).xls" · 여러 개 한 번에</p><button class="primary" id="fcprf">파일 선택</button></div>
        <div><b>② 화면 복사 · 붙여넣기</b><p class="muted">날짜 조회 → 화면에서 Ctrl+A → Ctrl+C → 아래에 Ctrl+V</p><textarea id="fcprt" placeholder="<2026-11-30 전표 출력 현황> 화면 전체 붙여넣기"></textarea><button class="primary" id="fcprp">붙여넣기 저장</button></div></div>
      <div class="acts"><button data-n>닫기</button></div>`, (bg, close) => {
      $('[data-n]', bg).onclick = close;
      $('#fcprf', bg).onclick = () => { const e = document.createElement('input'); e.type = 'file'; e.multiple = true; e.accept = '.xls,.txt,.tsv'; e.onchange = () => { if (e.files && e.files.length) { close(); fcPrUpload([...e.files]); } }; e.click(); };
      $('#fcprp', bg).onclick = () => { const v = $('#fcprt', bg).value; if (!v.trim()) return toast('화면 내용을 붙여 넣으세요', true); close(); fcPrUpload([{ paste: v }]); };
    }, 'fcpr');
  }
  async function fcPrUpload(files, done) {
    const ok = [], bad = [];
    for (const f of files) {
      const nm = f.paste ? '붙여넣기' : f.name;
      try { const p = f.paste ? fcPrPaste(f.paste) : fcPrParse(new TextDecoder('euc-kr').decode(await f.arrayBuffer()), f.name); if (p.err) { bad.push(nm + ' : ' + p.err); continue; }
        await api('fc', { op: 'prSave', d: p.d, rows: p.rows }); ok.push(p.d.slice(5) + ' ' + p.rows.reduce((s, r) => s + r.ord, 0) + '건' + fcPrNote(p)); }
      catch (e) { bad.push(nm + ' : ' + e.message); }
    }
    try { const r = await api('fc', { op: 'get' }); S.fc.prt = r.prt || []; } catch (e) { }
    modal(`<h3>출력 기록 올리기</h3><p>${ok.length}일 저장</p>${ok.length ? `<div class="fcprlist">${ok.sort().map(x => `<div class="${/제외|마감 전/.test(x) ? 'o' : ''}">${esc(x)}</div>`).join('')}</div>` : ''}${bad.length ? `<div class="fcwarn">못 올린 파일 ${bad.length}개<br>${bad.map(esc).join('<br>')}</div>` : ''}<p class="muted">같은 날짜를 다시 올리면 새 파일로 바뀝니다. 하루치 "전표 출력 현황(날짜).xls" 파일만 됩니다.</p><div class="acts"><button class="primary" data-n>확인</button></div>`, (bg, close) => { $('[data-n]', bg).onclick = () => { close(); if (done) done(); }; });
  }
  // v33.86 : 마감 리포트 — 19:30(마감) 이후 분석하면 생성 · 날짜별 서버 보관 · 업무량·효율 숫자만
  // v33.87 : 다음 날 상황판 = 오늘 이월 내역 (묶음 대응 : 미처리 = 오늘 안정화 · 17시 = 서울 · 16시 = 지방 · 기타 = 17시 이후 출력 · 7시 = 익일 운송·처리 대기 · 대량 = 별도)
  const FC_CMAP = { '미처리': ['must', '내일 필수 (오늘 안정화)', 1], '17시': ['seoul', '서울지역', 1], '16시': ['local', '지방', 1], '호환불가': ['incomp', '호환불가', 1], '기타': ['plan', '계획 이월 (17시 이후 출력)', 0], '7시': ['next', '당일 출고 미출고', 1], '대량': ['bulk', '대량 (대량 파트 별도)', 0] };
  function fcCarry(R, now) {
    const G = {}; R.cards.forEach(c => { const m = FC_CMAP[c.sec] || [c.sec || '기타묶음', c.sec || '그 외', 1], g = G[m[0]] = G[m[0]] || { k: m[0], lab: m[1], act: m[2], n: 0, u: 0, a: 0, st: {}, same: 0, qv: 0 }; g.n++; g.u += c.units; g.a += c.conv; g.st[c.st] = (g.st[c.st] || 0) + 1; if (/당일/.test(c.ship)) g.same++; if (/퀵|방문/.test(c.ship)) g.qv++; });
    const ord = ['must', 'seoul', 'local', 'incomp'], rows = Object.values(G).sort((a, b) => (b.act - a.act) || ((ord.indexOf(a.k) + 1 || 9) - (ord.indexOf(b.k) + 1 || 9)));
    const A = rows.filter(r => r.act), sum = k => A.reduce((s, r) => s + r[k], 0);
    const cards = R.cards.filter(c => (FC_CMAP[c.sec] || [0, 0, 1])[2]).map(c => [c.no, c.units, Math.round(c.conv * 100) / 100, c.type, c.st]);   // v33.90 · v33.91 종류·상태 : 실제 이월 주문번호 (오늘 상황판과 겹침 확인용)
    return { bd: R.bd, t: fcFmt(now), rows, cards, act: { n: sum('n'), u: Math.round(sum('u')), a: Math.round(sum('a') * 10) / 10 } };
  }
  function fcCarryAdd(K, cy) {   // 오늘 상황판에 이미 없는(다음 날로 옮겨진) 실제 이월만 물량에 더함
    if (!cy || !K) return { n: 0, u: 0, a: 0, ty: {} };
    if (cy.cards && cy.cards.length) { const on = new Set(K.R.cards.map(c => String(c.no))), x = cy.cards.filter(c => !on.has(String(c[0]))), ty = {}; const W = { '조립완료': 1, '안정화중': (fcCfg().stbP || 90) / 100, '조립중': (fcCfg().wipP || 50) / 100 }, st = {}; let eq = 0; x.forEach(c => { const k = c[3] || '기타', t = ty[k] = ty[k] || { u: 0, a: 0 }; t.u += c[1]; t.a += c[2]; const sk = c[4] || '준비중'; st[sk] = (st[sk] || 0) + c[2]; eq += c[2] * (W[sk] || 0); }); return { n: x.length, u: x.reduce((s, c) => s + c[1], 0), a: x.reduce((s, c) => s + c[2], 0), ty, st, eq }; }   // v33.93 : 이월도 상태별 처리 반영
    const left = K.R.cards.filter(c => c.st !== '조립완료' && c.sec !== '대량').length;
    return left < cy.act.n / 2 ? { n: cy.act.n, u: cy.act.u, a: cy.act.a, ty: {} } : { n: 0, u: 0, a: 0, ty: {} };
  }
  const FC_STC = { '준비중': '#6b7280', '조립중': '#b07a4f', '안정화중': '#8a6d12', '조립완료': '#4f7fb8' };
  const fcStChips = st => ['준비중', '조립중', '안정화중', '조립완료'].filter(k => st[k]).map(k => `<span class="stc" style="--c:${FC_STC[k]}">${k} <b>${st[k]}</b></span>`).join('');
  function fcCarryHtml(cy, K, open) {
    if (!cy) return `<details class="rdt"${open ? ' open' : ''}><summary>다음 날 이월 내역 <small>아직 없음</small></summary><p class="muted" style="margin:6px 0 0">마감 때 ② 다음 날 상황판을 붙여넣으면 여기에 이월 내역이 나옵니다.</p></details>`;
    const base = K ? K.R.cards.filter(c => c.sec !== '대량').length + fcCarryAdd(K, cy).n : 0, rate = base ? cy.act.n / base : null;
    return `<details class="rdt"${open ? ' open' : ''}><summary>다음 날 이월 내역 <small>${esc(cy.bd || '')} 상황판 ${esc(cy.t || '')} · 실제 이월 ${cy.act.n}건 · 환산 ${fcF1(cy.act.a)} · ${cy.act.u}대${rate != null ? ' · 이월률 ' + Math.round(rate * 100) + '%' : ''}</small></summary>
      <table class="fct crt"><tr><th>묶음</th><th>건수</th><th>환산</th><th>대수</th><th>상태</th><th>당일배송</th><th>퀵·방문</th></tr>${cy.rows.map(r => `<tr class="${r.act ? '' : 'exc'}"><td><b>${esc(r.lab)}</b>${r.act ? '' : ' <small>(이월 제외)</small>'}</td><td>${r.n}</td><td>${fcF1(r.a)}</td><td>${Math.round(r.u)}</td><td>${fcStChips(r.st)}</td><td>${r.same || '-'}</td><td>${r.qv || '-'}</td></tr>`).join('')}</table>
      <p class="mut" style="margin:6px 0 0">실제 이월 = 내일 필수(오늘 안정화) + 서울지역 + 지방 + 호환불가 · 제외 = 계획 이월(17시 이후 출력) · 익일 운송·처리 대기 · 대량${rate != null ? ` · 이월률 = 실제 이월 ÷ 오늘 물량 ${base}건 (대량 제외)` : ''}</p></details>`;
  }
  // v33.90 : 인원별 효율 = 개인목표 대비(주) · 팀목표 대비(보조) · 대량 인원은 따로(완료 대수만)
  const FC_BULK = '민경훈,임재우,정만준', FC_EXG = '제조';
  const fcExG = () => new Set(String(fcCfg().exg != null ? fcCfg().exg : FC_EXG).split(/[,\s·]+/).map(x => x.trim()).filter(Boolean));
  const fcBulk = () => new Set(String(fcCfg().bulk != null ? fcCfg().bulk : FC_BULK).split(/[,\s·]+/).map(x => x.trim()).filter(Boolean));
  function fcTgt(nm) {
    const T = (S.fc && S.fc.tgt) || []; if (S._fcTgK !== T) { const ex = {}, lo = {}; T.forEach(([n, v]) => { ex[n] = +v; const b = String(n).replace(/\d+$/, ''); (lo[b] = lo[b] || []).push(+v); }); S._fcTg = { ex, lo }; S._fcTgK = T; }
    const { ex, lo } = S._fcTg; return ex[nm] || (lo[nm] && lo[nm].length === 1 ? lo[nm][0] : null);
  }
  const fcEc = v => v == null ? '' : v >= 1 ? 'eg' : v >= 0.8 ? 'eo' : 'er';
  function fcEff(K) {
    const X = K.X, C = K.C, H = Math.min(X.hours || 0, 8), hf = H / 8, team = (S.fc && +S.fc.team > 0) ? +S.fc.team : 16, BK = fcBulk(), EXG = fcExG();
    const MAIN = ['1그룹', '2그룹', '3그룹', '4그룹', '제조', '안정화'];
    const ppl = X.act.map(p => { const wg = fcWebG(p.name), bulk = BK.has(p.name) || BK.has(String(p.name).replace(/\d+$/, '')), g = bulk ? '2그룹(대량)' : MAIN.includes(wg) ? wg : wg === '지원' ? '지원' : '기타', t = fcTgt(p.name), u = Object.values(p.ty || {}).reduce((a, v) => a + v, 0);
      const ex = bulk || EXG.has(g);   // v33.91 : 효율 제외 그룹 (기본 제조)
      return { name: p.name, g, raw: wg || '미등록', bulk: ex, done: p.done, wip: p.wip, u, ty: p.ty, os: p.os, tgt: t, pe: !ex && t && hf > 0 ? p.done / (t * hf) : null, te: !ex && hf > 0 ? p.done / (team * hf) : null }; });
    const gOrd = MAIN.concat(['2그룹(대량)', '지원', '기타']).filter(g => ppl.some(p => p.g === g)), G = {};
    gOrd.forEach(g => { const ps = ppl.filter(p => p.g === g), ef = ps.filter(p => !p.bulk), wt = ef.filter(p => p.tgt); G[g] = { g, n: ps.length, done: ps.reduce((a, p) => a + p.done, 0), u: ps.reduce((a, p) => a + p.u, 0), bulk: ps.every(p => p.bulk), pe: wt.length && hf > 0 ? wt.reduce((a, p) => a + p.done, 0) / wt.reduce((a, p) => a + p.tgt * hf, 0) : null, te: ef.length && hf > 0 ? ef.reduce((a, p) => a + p.done, 0) / (ef.length * team * hf) : null, ps: ps.sort((a, b) => (b.pe ?? b.te ?? -1) - (a.pe ?? a.te ?? -1)) }; });
    const ef = ppl.filter(p => !p.bulk), wt = ef.filter(p => p.tgt);
    return { H, hf, team, ppl, gOrd, G, pe: wt.length && hf > 0 ? wt.reduce((a, p) => a + p.done, 0) / wt.reduce((a, p) => a + p.tgt * hf, 0) : null, te: ef.length && hf > 0 ? ef.reduce((a, p) => a + p.done, 0) / (ef.length * team * hf) : null, nT: wt.length, nE: ef.length };
  }
  const fcPctTx = v => v == null ? '-' : Math.round(v * 100) + '%';
  function fcRepHtml(K) {
    const { R, X, U, A, C, T, now } = K, B = (S.fc && S.fc.base) || {}, n = X.act.length, ep = B.ep > 0 ? +B.ep : 15.7, ppl0 = B.ppl > 0 ? +B.ppl : null;
    const cy = K.cyB !== undefined ? K.cyB : (S.fc && S.fc.carry) || null, add = fcCarryAdd(K, cy);
    const f0 = v => fcF1(v), vol = A.tot + add.a, volU = U.tot + add.u, cap0 = n * ep, wl = cap0 ? vol / cap0 : 0, eqT = A.eq + (add.eq || 0), pr = vol ? eqT / vol : 0, E = fcEff(K), cst = add.st || {};   // v33.91 : 환산 기준
    const done = (A.by['조립완료'] || 0) + (cst['조립완료'] || 0), mid = (A.by['조립중'] || 0) + (A.by['안정화중'] || 0) + (cst['조립중'] || 0) + (cst['안정화중'] || 0), wait = (A.by['준비중'] || 0) + (add.st ? cst['준비중'] || 0 : add.a);
    const pct = v => Math.round(v * 100), kb = (lab, v, sub, cls) => `<div class="k ${cls || ''}"><small>${lab}</small><div class="v">${v}</div><div class="s">${sub}</div></div>`;
    const gRow = E.gOrd.map(g => { const x = E.G[g]; return `<div class="rgb2"><span class="gn"><i style="background:${gcol(g === '2그룹(대량)' ? '2그룹' : g)}"></i>${esc(g)}</span><em>${x.n}명</em>${x.bulk ? `<span class="bk">오늘 완료 환산 <b>${f0(x.done)}</b> · ${Math.round(x.u)}대 · 효율 계산 제외</span>` : `<div class="t"><i class="${fcEc(x.pe ?? x.te)}" style="width:${Math.min(100, (x.pe ?? x.te ?? 0) * 66.7).toFixed(1)}%"></i><s></s></div><b class="${fcEc(x.pe ?? x.te)}">${x.pe != null ? '개인 ' + fcPctTx(x.pe) : '팀 ' + fcPctTx(x.te)}</b><small>${x.pe != null ? '팀 ' + fcPctTx(x.te) : '개인목표 없음'}</small>`}</div>`; }).join('');
    const gCol = E.gOrd.map(g => { const x = E.G[g]; return `<div class="rgc" style="--gc:${gcol(g === '2그룹(대량)' ? '2그룹' : g)}"><div class="gh"><span>${esc(g)}</span><small>${x.n}명 · ${x.bulk ? '완료 환산 ' + f0(x.done) + ' · 효율 제외' : '개인 ' + fcPctTx(x.pe) + ' · 팀 ' + fcPctTx(x.te)}</small></div>${x.ps.map(p => `<div class="pc"><em>${esc(p.name)}${g === '기타' ? ` <small>${esc(p.raw)}</small>` : ''}</em>${p.bulk ? `<b>${f0(p.done)}</b><small>${Math.round(p.u)}대</small>` : `<b class="${fcEc(p.pe ?? p.te)}">${fcPctTx(p.pe ?? p.te)}</b><small>${p.pe != null ? '팀 ' + fcPctTx(p.te) : '팀 기준'}</small>`}</div>`).join('')}</div>`; }).join('');
    const d = K.repDate || S.today, wd = '일월화수목금토'[new Date(d + 'T00:00:00').getDay()];
    return `<div class="frep"><div class="top"><h2>조립 마감 리포트 · ${esc(d)} (${wd})</h2><span>${fcFmt(now)} 상황판 기준 · 조립 ${n}명 · 평소 = ${esc(fcBm(B.kind ? B : null))}</span></div>
      <div class="kp kp5">${kb('업무량', pct(wl) + '%', `물량 환산 ${f0(vol)} / 평소 처리량 ${f0(cap0)}<br>(조립 ${n}명 × 1인 ${f0(ep)})`)}
        ${kb('투입 인원', ppl0 ? pct(n / ppl0) + '%' : n + '명', ppl0 ? `조립 ${n}명 / 평소 ${fcF1(ppl0)}명` : '조립 ' + n + '명')}
        ${kb('목표 대비', fcPctTx(E.pe ?? E.te), `개인목표 대비 · 팀목표(${E.team}) 대비 ${fcPctTx(E.te)}<br>대량 인원 제외 ${E.nE}명`, fcEc(E.pe ?? E.te))}
        ${kb('처리율', pct(pr) + '%', `처리 환산 ${f0(eqT)} / 물량 ${f0(vol)}`)}
        ${kb('다음 날 이월', cy ? cy.act.n + '건' : '-', cy ? `환산 ${f0(cy.act.a)} · ${cy.act.u}대<br>대량·계획분 제외` : '② 다음 날 상황판 붙여넣으면 표시', cy ? 'er0' : '')}</div>
      <div class="box" style="margin-top:12px"><h3>그룹별 목표 대비<small>개인목표 대비(큰 글씨) · 팀목표 대비(작은 글씨) · 100% 이상 녹색 · 80~99% 주황 · 80% 미만 빨강</small></h3>${gRow}</div>
      <details class="rdt"><summary>물량 · 처리 현황 <small>물량 환산 ${f0(vol)} · 처리 ${pct(pr)}% · 이월 포함</small></summary>
        <div class="flow"><div class="fl"><small>물량 (환산)</small><b>${f0(vol)}</b><em>${add.a ? `오늘 상황판 ${f0(A.tot)} + 옮겨진 이월 ${f0(add.a)}` : '오늘 상황판'} · ${Math.round(volU)}대</em></div><div class="fl"><small>조립완료</small><b>${f0(done)}</b></div><div class="fl"><small>안정화 · 조립중</small><b>${f0(mid)}</b></div><div class="fl"><small>준비중 (미처리)</small><b>${f0(wait)}</b></div></div>
        <div class="st">${[['조립완료', '#8daed5', done], ['안정화·조립중', '#dfc562', mid], ['준비중', '#cbd5e1', wait]].map(([k, c, v]) => v > 0 ? `<i style="width:${(100 * v / (done + mid + wait || 1)).toFixed(1)}%;background:${c};${k === '준비중' ? 'color:#334155' : ''}">${100 * v / (done + mid + wait || 1) > 8 ? k + ' ' + Math.round(100 * v / (done + mid + wait || 1)) + '%' : ''}</i>` : '').join('')}</div>
        </details>
      <details class="rdt"><summary>인원별 목표 대비 <small>그룹 안은 개인목표 대비 높은 순 · 대량 인원은 완료 대수만</small></summary><div class="rgcs">${gCol}</div></details>
      ${fcCarryHtml(cy, K, false)}
      <p class="mut">목표 대비 = 오늘 완료 환산 ÷ (목표 × 일한 시간 ${fcF1(E.H)}시간 ÷ 8) · 개인목표 = 웹 월별 개인 목표 · 팀목표 = ${E.team} · 대량 인원(${esc([...fcBulk()].join('·'))})은 효율 계산 제외 · 모든 물량·처리 = 환산 · 물량 = 오늘 상황판${add.a ? ' + 다음 날로 옮겨진 실제 이월' : ''} · 평소 처리량 = 조립 인원 × 같은 요일 1인 평균 환산 · 효율 제외 그룹(${esc([...fcExG()].join('·'))})·대량 인원은 완료 환산만</p></div>`;
  }
  // v33.90 : 날짜별 다시 보기 — 분석할 때 저장한 상황판 자료로 그 시각 화면 재현
  async function fcHistOpen() {
    const day = S.today; let KH = null;
    modal(`<div class="fcm-h"><h3>🗂 마감 예측 기록</h3><input type="date" id="fhd" value="${esc(day)}" max="${esc(S.today)}"><span class="muted" id="fhm">시각을 고르면 그때 화면이 다시 나옵니다 (분석할 때 저장한 상황판 기준 · 최근 3개월)</span><button data-n>닫기 ✕</button></div><div class="fhl" id="fhl"></div><div id="fhout"></div>`, (bg, close) => {
      $('[data-n]', bg).onclick = close;
      const load = async d => { $('#fhl', bg).innerHTML = '<span class="muted">불러오는 중…</span>'; $('#fhout', bg).innerHTML = ''; try { const r = await api('fc', { op: 'hist', d }), L = r.list || [];
        $('#fhl', bg).innerHTML = L.length ? L.map(x => `<button type="button" class="fhb ${x.kind === 'carry' ? 'cy' : ''}" data-id="${x.id}" ${x.has ? '' : 'disabled title="상황판 자료 없음 (요약 숫자만 저장된 기록)"'}>${esc(x.t || x.at.slice(11, 16))}${x.kind === 'carry' ? ' 이월' : ''}<small>${esc(x.by || '')}</small></button>`).join('') : '<span class="muted">이 날짜 기록이 없습니다</span>'; } catch (e) { $('#fhl', bg).innerHTML = esc(e.message); } };
      $('#fhd', bg).onchange = e => load(e.target.value);
      $('#fhl', bg).onclick = async e => { const b = e.target.closest('.fhb'); if (!b || b.disabled) return; $$('.fhb', bg).forEach(x => x.classList.toggle('on', x === b));
        try { const r = await api('fc', { op: 'histGet', id: b.dataset.id }); if (!r || !r.r) return toast('상황판 자료가 없는 기록입니다', true);
          if (r.kind === 'carry') { KH = null; $('#fhout', bg).innerHTML = `<div class="frep">${fcCarryHtml(fcCarry(r.r, fcHm(r.s && r.s.t) || 0), null, true)}</div>`; return; }
          const s0 = r.s || {}, now = fcHm(s0.t) || 0; KH = fcBuild(r.r, now, fcCfg(), s0.extra == null ? null : +s0.extra || 0, +s0.carry || 0, String(r.d).slice(0, 10) === S.today ? (S.fc.snaps || []).filter(x => x.s && fcHm(x.s.t) < now) : []);
          if (!KH) return toast('화면을 만들 수 없습니다', true); KH.repDate = String(r.d).slice(0, 10); KH.cyB = null; S.fcTab = 'sum'; $('#fhout', bg).innerHTML = fcView(KH);
        } catch (er) { toast(er.message, true); } };
      $('#fhout', bg).onclick = e => { const sb = e.target.closest('[data-fcstb]'); if (sb && KH) { S.fcStb = sb.dataset.fcstb; $('#fhout', bg).innerHTML = fcView(KH); return; } const t = e.target.closest('[data-fctab]'); if (t && KH) { S.fcTab = t.dataset.fctab; $('#fhout', bg).innerHTML = fcView(KH); return; } const g = e.target.closest('[data-fcg]'); if (g && KH) { S.fcG = g.dataset.fcg; $('#fhout', bg).innerHTML = fcView(KH); } };
      load(day);
    }, 'wide fcm');
  }
  async function fcRepOpen(d) {
    try { const r = await api('fc', { op: 'rep', d }); const v = r.rep; if (!v || !v.r || !v.r.cards) return toast(d + ' 마감 리포트가 없습니다 (그날 19:30 이후 분석한 기록 없음)', true);
      const keep = S.fc; S.fc = Object.assign({}, keep || {}, { base: v.base || null, pace: v.pace || [], roster: v.roster || [], prt: [] }, v.tgt ? { tgt: v.tgt, team: v.team } : {});
      let html = ''; try { const C = Object.assign(fcCfg(), v.cfg || {}), K = fcBuild(v.r, fcHm(v.t) || 1170, C, v.extra == null ? 0 : +v.extra || 0, +v.carry || 0, []); if (K) { K.repDate = d; K.cyB = r.carry || null; html = fcRepHtml(K); } } finally { S.fc = keep; }
      if (!html) return toast('리포트를 만들 수 없습니다', true);
      modal(`<div class="fcm-h"><h3>📋 마감 리포트</h3><span class="muted">${esc(v.by || '')} 분석</span><button data-n>닫기 ✕</button></div><div id="fcout">${html}</div>`, (bg, close) => { $('[data-n]', bg).onclick = close; }, 'wide fcm');
    } catch (e) { toast(e.message, true); }
  }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#fcrep'); if (b) fcRepOpen(b.dataset.d); });
  // v37.16 : 평일 추가 출력 = 조립 전표(최근 6일 같은 시간대 × 오늘 지금까지 많고 적은 비율) + 가산배송 묶음(정해진 시각, 상황판 기록 평균). 전에는 배송 묶음이 빠져 하루 80~100대 적게 나왔음
  //   11/30~12/28 상황판 9일로 확인 : 새 물량 ≈ 조립 전표 건수 × 1.04 + 배송 묶음 대수 × 0.88 · 14시대 잔여 오차 평균 112 → 38대, 15시 전후 66 → 30대
  //   17:07·17:38은 웍스만 (하루 평균 약 7대씩, 추천은 이월)
  const FC_DLV = [[600, 66], [720, 49], [810, 28], [870, 26], [930, 26], [990, 26], [1027, 8], [1058, 8]], FC_LT = 1045;
  const fcLst = t => { const m = fcHm(t); return m != null && m >= 440 && m < FC_LT && (m < 540 || [7, 8, 9, 27, 28, 29, 47, 48, 49].indexOf(m % 60) >= 0); };   // 조립 전표 시각 (매시 7·27·47분, 아침 묶음)
  const fcBoardLst = R => { const o = {}; R.cards.forEach(c => { if (!fcLst(c.t)) return; const h = Math.floor(fcHm(c.t) / 60); if (c.sec === '안정화' || c.sec === String(h).padStart(2, '0') + '시') o[c.t] = (o[c.t] || 0) + 1; }); return o; };   // 오늘 나온 것만 (전날 남은 카드는 묶음 이름이 다름)
  function fcExtra(R, now) {
    const wd = fcDow(S.today); if (wd < 1 || wd > 5) return null;
    const P = ((S.fc && S.fc.prt) || []).filter(x => { if (x.d >= S.today || fcDow(x.d) < 1 || fcDow(x.d) > 5) return false; const L = (x.r || []).filter(v => fcLst(v[0]) && v[1] > 0); return L.length >= 18 && L.reduce((a, v) => a + v[1], 0) > 150; }).slice(-6); if (P.length < 4) return null;
    const W = P.map((x, i) => i + 1), ws = W.reduce((a, v) => a + v, 0), avg = (a, b) => P.reduce((s, x, i) => s + W[i] * x.r.reduce((q, v) => q + (fcLst(v[0]) && fcHm(v[0]) > a && fcHm(v[0]) <= b ? v[1] : 0), 0), 0) / ws;
    const from = now - 240, bl = fcBoardLst(R), td = Object.keys(bl).reduce((a, t) => a + (fcHm(t) > from && fcHm(t) <= now ? bl[t] : 0), 0), base = avg(from, now), ratio = base > 15 ? Math.max(0.6, Math.min(2.2, td / base)) : 1;
    const lst = now < FC_LT ? avg(now, FC_LT) * ratio * 1.04 : 0, dlv = FC_DLV.reduce((a, [m, u]) => a + (m > now ? u : 0), 0) * 0.88;
    return { units: Math.round(lst + dlv), lst, dlv, ratio, n: P.length, from: P[0].d, to: P[P.length - 1].d };
  }
  function fcBuild(R, now, C, extra, carry, snaps) {
    const pf = fcPrProf(S.today, now), upo = R.cards.length ? R.cards.reduce((a, c) => a + c.units, 0) / R.cards.length : 1.15;
    let auto = null; if (extra == null && pf) { const ex = fcExtra(R, now); auto = { ord: Math.round(pf.after), units: ex ? ex.units : Math.round(pf.after * upo), upo, pf, ex }; extra = auto.units; }
    const X = fcCalc(R, now, C, extra, carry, snaps); if (!(X.rate > 0)) return null;
    return { R, X, C, now, pf, auto, upo, extra: extra || 0, carry: carry || 0, A: fcCalcA(R, now, C, X, extra, carry), U: fcCalcU(R, now, C, X, extra, snaps), T: fcTypes(R, X, now, C), snaps: snaps || [] };
  }
  function fcOpen() {
    if (!canFc()) return; if (S._fcOt) S._fcOt.at = 0;
    const early = fcLocked();   // v33.99 : 14시 전 = 상황판 기록만 저장
    const C = fcCfg(), st = S.fcIn || (S.fcIn = { raw: '', extra: '', carry: '' });
    const L = S.fc && S.fc.last;
    if (!S.fcK && L && L.r && L.r.cards) fcFromLast();
    if (S.fcK && S.fcKDay !== S.today) S.fcK = null;
    const has = !!S.fcK && !early, stale = has && (fcNowM() - S.fcK.now) >= 60;   // v34.26 : 마지막 붙여넣기가 60분 넘게 지났으면 현재 상황판을 요청
    modal(`<div class="fcm-h"><h3>⏱ 마감 예측</h3><span class="muted" id="fcat">${has ? fcHead() : '관리툴 "조립처리 상황" 화면을 통째로 복사 → 붙여넣기 → 분석 · 판단용 예상치'}</span><button class="sm" id="fcre">${has ? '다시 붙여넣기' : '붙여넣기'}</button>${document.documentElement.dataset.fcb ? '<button class="sm" id="fcnow" title="관리툴 상황판을 지금 바로 읽습니다">지금 갱신</button>' : ''}<button class="sm" id="fccfg">근무시간 설정</button><button class="sm" id="fchist" title="날짜·시각별 저장된 화면 다시 보기">기록 보기</button><button class="sm" id="fcprup" title="cozmanager 전표 출력 현황 → 하루치 [엑셀출력] 파일 (여러 개 한 번에)">출력 기록 올리기</button><button data-n>닫기 ✕</button></div>
      <div class="fcin" id="fcinbox" ${has && !stale ? 'hidden' : ''}><div class="fcta"><b class="fctl">① 오늘 상황판 <small>${(() => { const t = new Date(S.today + 'T00:00:00'); return (t.getMonth() + 1) + '월 ' + t.getDate() + '일'; })()} 조립처리 상황</small></b><textarea id="fcraw" placeholder="관리툴 ${(() => { const t = new Date(S.today + 'T00:00:00'); return (t.getMonth() + 1) + '월 ' + t.getDate() + '일'; })()} 화면에서 Ctrl+A → Ctrl+C 한 뒤 여기에 Ctrl+V"></textarea></div><div class="fcta"><b class="fctl">② 안정화 준비중 <small>상황판에서 안정화로 검색한 화면 · 오늘 ${fcStbSet().size}건 기억</small></b><textarea id="fcraw3" placeholder="관리툴에서 처리구분 '안정화'로 검색한 화면 Ctrl+A → Ctrl+C → 여기에 Ctrl+V (주문번호만 읽음)"></textarea></div><div class="fcta"><b class="fctl">③ 내일 상황판 <small>${(() => { const t = new Date(S.today + 'T00:00:00'); t.setDate(t.getDate() + 1); return (t.getMonth() + 1) + '월 ' + t.getDate() + '일'; })()} 조립처리 상황 · 이미 내일로 넘긴 물량 (마감 후에 넣으면 그날 마감 기록)</small></b><textarea id="fcraw2" placeholder="관리툴 내일 날짜 화면 전체 붙여넣기 · 비우면 직전 값 유지"></textarea></div>
        <div class="fcopt"><label>마감 <input id="fcclose" value="${esc(C.close)}" maxlength="5"></label><label>추가 출력(대) <input id="fcext" inputmode="numeric" value="${esc(st.extra)}" placeholder="자동" title="비워 두면 출력 기록으로 자동 예상"></label><label>내일로 넘길 환산 <input id="fccar" inputmode="decimal" value="${esc(st.carry)}" placeholder="0"></label></div>
        <div class="fcbtns"><button class="primary" id="fcgo">${early ? '① 기록 저장' : '① 분석'}</button></div>
        <button id="fcgo2" hidden></button></div>
      <div id="fccfgbox" hidden class="fccfg"><label>출근 <input id="fcs" value="${esc(C.start)}"></label><label>점심 <input id="fcl1" value="${esc(C.lunch[0])}"> ~ <input id="fcl2" value="${esc(C.lunch[1])}"></label><label>조립중 진행률 <input id="fcw" value="${C.wipP}">%</label><label>안정화중 <input id="fcb" value="${C.stbP}">%</label><label>예측 시작 <input id="fco" value="${esc(C.open)}"></label><label>효율 제외 그룹 <input id="fcexg" style="width:110px" value="${esc(C.exg != null ? C.exg : FC_EXG)}" title="쉼표로 구분 · 완료 환산만 표시"></label><label>대량 인원 <input id="fcbk" style="width:190px" value="${esc(C.bulk != null ? C.bulk : FC_BULK)}" title="쉼표로 구분 · 효율 계산에서 빼고 완료 대수만 표시"></label><button class="sm primary" id="fccs">설정 저장</button></div>
      ${(() => { const t = new Date(S.today + 'T00:00:00'); t.setDate(t.getDate() - (t.getDay() === 1 ? 2 : 1)); const y = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); return S.fc && !S.fc.loading && S.fc.pcd !== y && t.getDay() !== 0 ? `<div class="fcwarn">어제(${y.slice(5)}) 마감 기록이 없습니다. 마감 후 [② 다음 날 상황판]을 저장해야 예측 정확도를 확인할 수 있습니다.</div>` : ''; })()}
      ${stale ? `<div class="fcwarn">⏱ 마지막 상황판은 <b>${fcFmt(S.fcK.now)} 기준 (${fcNowM() - S.fcK.now}분 전)</b>입니다. 지금 상황판을 위 ① 칸에 붙여넣고 [분석]을 눌러 주세요.</div>` : ''}
      <div id="fcout">${has ? fcView(S.fcK) : early ? `<p class="muted" style="margin:14px 2px">지금은 <b>기록만 저장</b>합니다 (예측은 ${esc(C.open)}부터). 상황판을 붙여 넣고 [기록 저장]을 누르세요. 10시부터 1시간마다 붙여 넣으면 시간대별 처리량 분석에 쓰입니다.</p>` : '<p class="muted" style="margin:14px 2px">붙여 넣고 [분석]을 누르세요. 오늘 1~2시간마다 다시 붙여 넣으면 최근 속도로 더 정확해집니다.</p>'}</div>`, (bg, close) => {
      $('[data-n]', bg).onclick = close;
      $('#fcext', bg).oninput = e => { st.extra = e.target.value.replace(/\D/g, ''); };
      $('#fccar', bg).oninput = e => { st.carry = e.target.value; };
      $('#fcre', bg).onclick = () => { const b = $('#fcinbox', bg); b.hidden = false; $('#fcraw', bg).value = ''; $('#fcraw2', bg).value = ''; $('#fcraw', bg).focus(); };
      $('#fccfg', bg).onclick = () => { $('#fccfgbox', bg).hidden = !$('#fccfgbox', bg).hidden; };
      { const b = $('#fcnow', bg); if (b) b.onclick = () => { b.disabled = true; toast('상황판을 읽는 중입니다'); window.postMessage({ __sr: 'boardNow' }, location.origin); }; }
      $('#fcprup', bg).onclick = () => fcPrOpen();
      $('#fchist', bg).onclick = () => fcHistOpen();
      $('#fcout', bg).onclick = e => { const sb = e.target.closest('[data-fcstb]'); if (sb && S.fcK) { S.fcStb = sb.dataset.fcstb; $('#fcout', bg).innerHTML = fcView(S.fcK); return; } const pb = e.target.closest('[data-fcpbase]'); if (pb && S.fcK) { S.ddPace.base = pb.dataset.fcpbase; fcPaceLoad(); $('#fcout', bg).innerHTML = fcView(S.fcK); return; } const gb = e.target.closest('[data-fcg]'); if (gb && S.fcK) { S.fcG = gb.dataset.fcg; $('#fcout', bg).innerHTML = fcView(S.fcK); return; } const t = e.target.closest('[data-fctab]'); if (t && S.fcK) { S.fcTab = t.dataset.fctab; $('#fcout', bg).innerHTML = fcView(S.fcK); return; } if (e.target.closest('[data-fcsw]') && S.fcK) { S.fcU = S.fcU === 'a' ? 'u' : 'a'; $('#fcout', bg).innerHTML = fcView(S.fcK); } };
      $('#fccs', bg).onclick = async () => { const c = Object.assign({}, (S.fc && S.fc.cfg) || {}, { start: $('#fcs', bg).value.trim(), lunch: [$('#fcl1', bg).value.trim(), $('#fcl2', bg).value.trim()], close: $('#fcclose', bg).value.trim(), wipP: Math.min(100, Math.max(0, +$('#fcw', bg).value || 50)), stbP: Math.min(100, Math.max(0, +$('#fcb', bg).value || 90)), open: $('#fco', bg).value.trim(), bulk: $('#fcbk', bg).value.trim(), exg: $('#fcexg', bg).value.trim() });
        if ([c.start, c.lunch[0], c.lunch[1], c.close, c.open].some(x => fcHm(x) == null)) return toast('시각은 10:00 처럼 적어 주세요', true);
        try { const r = await api('fc', { op: 'cfg', cfg: c }); S.fc.cfg = r.cfg; toast('근무시간 설정을 저장했습니다'); } catch (e) { toast(e.message, true); } };
      $('#fcgo2', bg).onclick = async () => {   // v33.88 : 다음 날 상황판 = 오늘 이월 내역
        const raw2 = $('#fcraw2', bg).value; if (!raw2.trim()) return toast('다음 날 상황판을 붙여 넣으세요', true);
        const R = fcParse(raw2), td = String(S.today).slice(5);
        if (!R.bd) return toast('상황판 제목(○월 ○일 조립처리 상황)을 찾지 못했습니다. 화면 전체(Ctrl+A)를 복사하세요', true);
        if (R.bd === td) return toast('오늘 상황판입니다. ① 오늘 상황판 칸에 붙여넣으세요', true);
        if (!R.cards.length) return toast('주문 카드를 읽지 못했습니다', true);
        const d0 = new Date(), cy = fcCarry(R, d0.getHours() * 60 + d0.getMinutes());
        fcTmrSave(R, fcFmt(d0.getHours() * 60 + d0.getMinutes()));   // v34.51 : 내일 상황판 = 이미 넘긴 물량 (하루 중 언제든)
        if (fcNowM() < fcHm(fcCfg().close)) { $('#fcraw2', bg).value = ''; toast(R.bd + ' 상황판 : 이월(미처리) ' + Math.round(R.cards.filter(c => c.sec === '미처리').reduce((a, c) => a + (+c.units || 0), 0)) + '대 반영'); if (S.fcK) $('#fcout', bg).innerHTML = fcView(S.fcK); return; }
        try { await api('fc', { op: 'carrySave', c: cy, r: { bd: R.bd, cards: R.cards } }); S.fc.carry = cy; toast(`${R.bd} 상황판을 오늘 이월 내역으로 저장했습니다 (실제 이월 ${cy.act.n}건)`); } catch (e) { return toast('이월 저장 실패 : ' + e.message, true); }
        $('#fcraw2', bg).value = ''; $('#fcinbox', bg).hidden = true;
        if (S.fcK) { S.fcTab = fcCanRep() ? 'rep' : 'sum'; $('#fcout', bg).innerHTML = fcView(S.fcK); } else $('#fcout', bg).innerHTML = `<div class="frep">${fcCarryHtml(cy, null)}</div><p class="muted">① 오늘 상황판을 분석하면 마감 리포트에 같이 나옵니다.</p>`;
      };
      $('#fcgo', bg).onclick = async () => {
        const raw = $('#fcraw', bg).value, raw2 = (($('#fcraw2', bg) || {}).value || '').trim();
        { const r3 = (($('#fcraw3', bg) || {}).value || '').trim(); if (r3) { const n = fcStbAdd(r3); toast('안정화 주문 ' + n + '건 새로 기억 (오늘 ' + fcStbSet().size + '건 · 내일 ' + fcStbSet(1).size + '건)'); $('#fcraw3', bg).value = ''; if (!raw.trim() && !raw2) { if (S.fcK) $('#fcout', bg).innerHTML = fcView(S.fcK); return; } } }   // v34.52 : ③만 넣어도 반영
        if (fcLocked()) {   // v33.99 : 오전 = 기록만 (시간대별 처리량 분석용)
          if (!raw.trim()) return toast('관리툴 화면을 붙여 넣으세요', true);
          const R0 = fcParse(raw);
          if (R0.bd && R0.bd !== String(S.today).slice(5)) return toast(`${R0.bd} 상황판입니다. 오늘 상황판을 붙여넣으세요`, true);
          if (R0.miss.length || !(R0.cards || []).length) return toast('상황판을 읽지 못했습니다. "조립처리 상황" 화면 전체(Ctrl+A)를 복사했는지 확인하세요', true);
          const d0 = new Date(), t0 = fcFmt(d0.getHours() * 60 + d0.getMinutes());
          try { await api('fc', { op: 'save', early: true, s: { t: t0, early: true, cards: R0.cards.length }, r: { outTot: R0.outTot, procTot: R0.procTot, out: R0.out, proc: R0.proc, cards: R0.cards, people: R0.people, miss: [] } }); } catch (e) { return toast('저장 실패 : ' + e.message, true); }
          S.fc.early = (S.fc.early || 0) + 1; $('#fcraw', bg).value = ''; const pv0 = S.fc.prev || null; S.fc.prev = fcPrevOf(R0.cards, t0);
          $('#fcout', bg).innerHTML = `<div class="fcwarn" style="background:#d3ddee;border-color:#b7c6e1;color:#1f3f74">✅ ${t0} 상황판 기록 저장 (주문 ${R0.cards.length}건) · 오늘 ${S.fc.early}번째<br><small>예측은 ${esc(fcCfg().open)}부터 보여 드립니다. 오전 기록은 시간대별 처리량 분석에 쓰입니다. 1시간마다 붙여넣어 주세요.</small></div>` + fcBoardHtml(R0.cards, pv0, fcHm(t0));
          const el0 = $('#fcchip'); if (el0) el0.outerHTML = fcChipHtml(); return;
        }
        if (!raw.trim()) { if (raw2) return $('#fcgo2', bg).onclick(); return toast('관리툴 화면을 붙여 넣으세요', true); }
        const R = fcParse(raw);
        if (R.bd && R.bd !== String(S.today).slice(5)) return toast(`${R.bd} 상황판입니다. 오늘 상황판(① 칸)이 아니라 ② 다음 날 상황판 칸에 붙여넣으세요`, true);
        if (R.miss.length) { $('#fcout', bg).innerHTML = `<div class="fcwarn">읽지 못한 부분이 있습니다 : ${esc(R.miss.join(' · '))}<br><small>관리툴 "조립처리 상황" 화면 전체(Ctrl+A)를 복사했는지 확인하세요. 화면 형식이 바뀌었으면 붙여넣기 내용을 보내 주세요.</small></div>`; return; }
        const C2 = Object.assign(fcCfg(), { close: fcHm($('#fcclose', bg).value.trim()) != null ? $('#fcclose', bg).value.trim() : fcCfg().close });
        const d = new Date(), now = d.getHours() * 60 + d.getMinutes(), extra = String(st.extra || '').trim() === '' ? null : +st.extra || 0, carry = +st.carry || 0;
        try { const r = await api('fc', { op: 'get' }); S.fc.canRep = !!r.canRep; S.fc.snaps = r.snaps || []; S.fc.cfg = r.cfg || S.fc.cfg; S.fc.base = r.base || S.fc.base; S.fc.prt = r.prt || S.fc.prt; S.fc.roster = r.roster || S.fc.roster; S.fc.pace = r.pace || S.fc.pace; S.fc.tgt = r.tgt || S.fc.tgt; S.fc.team = r.team || S.fc.team; S.fc.carry = r.carry || S.fc.carry; S.fc.pcarry = r.pcarry || S.fc.pcarry; S.fc.prev = r.prev || null; S.fc.skill = r.skill || (S.fc && S.fc.skill) || null; S.fc.pace2 = S.fc.pace2 || []; S.fc.pcd = r.pcd || null; } catch (e) { }
        { const t = new Date(S.today + 'T00:00:00'); t.setDate(t.getDate() - (t.getDay() === 1 ? 2 : 1)); const y = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');   // v34.35 : 전 근무일 마감 기록이 없으면 오늘 상황판의 이월 묶음으로 자동 기록
          if (t.getDay() !== 0 && S.fc.pcd !== y && !isRO()) { const cy = fcCarry(R, now); cy.auto = 1; cy.t = fcFmt(now) + ' 오늘 상황판 자동';
            api('fc', { op: 'carryAuto', d: y, c: cy }).then(x => { if (!x || x.skip) return; S.fc.pcd = y; S.fc.pcarry = cy; toast(y.slice(5) + ' 마감 기록이 없어 오늘 상황판 이월 묶음으로 자동 기록했습니다 (' + cy.act.n + '건)'); }).catch(() => { }); } }
        const K = fcBuild(R, now, C2, extra, carry, S.fc.snaps);
        if (!K) {   // v34.26 : 속도를 못 구해도(출근 직후 등) 기록은 저장하고 상황판 숫자는 보여줌
          try { await api('fc', { op: 'save', early: true, s: { t: fcFmt(now), early: true, cards: R.cards.length }, r: { outTot: R.outTot, procTot: R.procTot, out: R.out, proc: R.proc, cards: R.cards, people: R.people, miss: [] } }); S.fc.early = (S.fc.early || 0) + 1; } catch (e) { toast('저장 실패 : ' + e.message, true); }
          const pv0 = S.fc.prev || null; S.fc.prev = fcPrevOf(R.cards, fcFmt(now)); $('#fcraw', bg).value = '';
          $('#fcout', bg).innerHTML = `<div class="fcwarn">아직 처리 속도를 계산할 수 없어 <b>기록만 저장</b>했습니다 (출근 직후이거나 완료 물량이 없음). 상황판 숫자는 아래와 같습니다.</div><div class="fcbd fcb">${fcSrcHtml(R.cards, R)}</div>` + fcBoardHtml(R.cards, pv0, now, R); return;
        }
        K.prev = S.fc.prev || null; S.fc.prev = fcPrevOf(R.cards, fcFmt(now)); S.fcK = K; S.fcKDay = S.today; S.fcTab = now >= fcHm(C2.close) && fcCanRep() ? 'rep' : 'sum'; S.fcAt = fcFmt(now) + ' 붙여넣기 기준 · ' + S.me.name;
        $('#fcraw', bg).value = ''; $('#fcinbox', bg).hidden = true; $('#fcre', bg).textContent = '다시 붙여넣기';   // 붙여넣은 화면 내용은 지우고 결과만 남김
        $('#fcat', bg).innerHTML = fcHead();
        $('#fcout', bg).innerHTML = fcView(K);
        const sm = Object.assign(fcSum(K.X, extra, carry), { extra: extra == null ? null : extra, extraA: K.extra, eqU: Math.round(K.U.eq * 10) / 10, finU: K.U.mid, hiA: K.A.hi, hiU: K.U.hi, du: fcDu(R), pl: fcPlSm(K) });
        const rs = { outTot: R.outTot, procTot: R.procTot, out: R.out, proc: R.proc, cards: R.cards, people: R.people, miss: [] };
        if (now >= fcHm(C2.close)) { try { await api('fc', { op: 'repSave', rep: { t: sm.t, r: rs, extra, carry, cfg: C2, base: S.fc.base || null, pace: S.fc.pace || [], roster: S.fc.roster || [], tgt: S.fc.tgt || [], team: S.fc.team || null } }); toast('마감 리포트를 저장했습니다 (지난 날짜의 일일 업무현황에서도 볼 수 있음)'); } catch (e) { toast('리포트 저장 실패 : ' + e.message, true); } }
        try { await api('fc', { op: 'save', s: sm, r: rs }); S.fc.snaps.push({ at: '', by: S.me.name, s: sm }); S.fc.last = { d: S.today, t: sm.t, by: S.me.name, r: rs, extra, carry }; } catch (e) { toast('결과 저장 실패 : ' + e.message, true); }
        const el = $('#fcchip'); if (el) el.outerHTML = fcChipHtml();
        if (raw2) { $('#fcraw2', bg).value = raw2; await $('#fcgo2', bg).onclick(); }   // v33.89 : ② 칸도 채워져 있으면 [분석] 한 번에 이월까지
      };
    }, 'wide fcm');
  }
  // 팀 줄 : 목표 기준 버튼과 상관없이 항상 팀 목표로
  const teamLine = D => { const g = goalOf(D.GY), b = tBase(), W = D.work.filter(TBF[b]);
    let avg = W.length ? W.reduce((a, p) => a + p.v, 0) / W.length : null, cnt = W.length, lab = '입력', pend = 0;
    const T = adjOn(D.GY) && !D.r.staff ? teamDays(D.GY, D.r.date, D.r.date) : null;          // v28.52 : 출근 인원 기준 팀 효율
    if (T) { const s = teamSum(T, b); avg = s.avg; cnt = s.n; pend = s.pend; lab = '출근'; S._teamRows = T; }
    const rt = avg != null && g.team ? pctR(avg, g.team) : null; if (avg > 0) S._fcAvg = avg;   // 마감 예측 기준 속도용
    return `<div class="card ddteam"><b class="ddteam-t">팀</b><div class="seg ddtb">${TBASE.map(([k, t]) => `<button data-tb="${k}" class="${b === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="ddteam-k"><small>팀 목표</small><b>${g.team ? f1d(g.team) : '-'}</b></div>
      <div class="ddteam-k"><small>팀 평균 (${cnt}명 ${lab})</small><b>${f1d(avg)}</b></div>${pend ? `<button class="sm ddpend" id="ddpend" title="휴무 기록이 없는데 업무데이터가 없거나 실적 0인 사람 · 확인 전까지 팀 평균에서 뺌(실적 0은 0점으로 넣음)">확인 필요 <b>${pend}</b></button>` : ''}
      <div class="ddteam-k"><small>팀 달성률</small><b class="${rt == null ? '' : LVC[lvOf(avg, g.team, D.GY)] + 't'}">${rt == null ? (g.team ? '-' : '팀 목표 없음') : rt + '%'}</b></div>
      <div class="ddteam-k"><small>오늘 ${tMode() === 't' ? '팀' : '개인'} 목표 달성</small><b>${D.hit}<span> / ${D.tw.length}명</span></b></div>${D.r && D.r.date === S.today && canFc() ? fcChipHtml() + (D.r.prevWork && D.r.prevWork < S.today ? fcRepBtn(D.r.prevWork, true) : '') : D.r && D.r.date < S.today && canFc() ? fcRepBtn(D.r.date, false) : ''}</div>`; };
  // v34.98 : 현황 브리핑 — 팀 줄 숫자를 카드로 옮김 (계산은 teamLine 과 같음)
  const teamInfo = D => { const g = goalOf(D.GY), b = tBase(), W = D.work.filter(TBF[b]);
    let avg = W.length ? W.reduce((a, p) => a + p.v, 0) / W.length : null, cnt = W.length, lab = '입력', pend = 0;
    const T = adjOn(D.GY) && !D.r.staff ? teamDays(D.GY, D.r.date, D.r.date) : null;
    let P = W.map(p => ({ n: p.disp || p.name, g: p.grp, v: p.v, pt: p.ptarget }));
    if (T) { const s = teamSum(T, b); avg = s.avg; cnt = s.n; pend = s.pend; lab = '출근'; S._teamRows = T;
      const PT = {}; D.work.forEach(p => { PT[p.name] = p; }); P = T.filter(x => x.inc && TBF[b](x)).map(x => ({ n: (PT[x.name] || {}).disp || x.name, g: x.grp, v: x.score, pt: (PT[x.name] || {}).ptarget || 0 })); }   // v35.16 : 팀 평균과 같은 인원 · 같은 점수(보정)
    const rt = avg != null && g.team ? pctR(avg, g.team) : null; if (avg > 0) S._fcAvg = avg;
    const PP = P.filter(x => x.pt > 0), pAvg = PP.length ? PP.reduce((a, x) => a + x.v, 0) / PP.length : null, pTg = PP.length ? PP.reduce((a, x) => a + x.pt, 0) / PP.length : null;
    const tm = { tg: g.team || 0, avg, rt, all: P, miss: g.team ? P.filter(x => pctR(x.v, g.team) < 100).map(x => [x.n, x.g, x.v, g.team]) : [] };
    const pm = { tg: pTg, avg: pAvg, rt: pAvg != null && pTg ? pctR(pAvg, pTg) : null, all: PP, miss: PP.filter(x => pctR(x.v, x.pt) < 100).map(x => [x.n, x.g, x.v, x.pt]) };
    const fc = D.r && D.r.date === S.today && canFc() ? fcChipHtml() + (D.r.prevWork && D.r.prevWork < S.today ? fcRepBtn(D.r.prevWork, true) : '') : D.r && D.r.date < S.today && canFc() ? fcRepBtn(D.r.date, false) : '';
    return { g, b, avg, cnt, lab, pend, rt, fc, tm, pm, rc: rt == null ? '' : LVC[lvOf(avg, g.team, D.GY)] + 't' }; };
  // 이번 달 달성일 · 미달일 : 월 목록 자료(같은 캐시)로 계산해 채움
  async function fillHits(ym, scope) {
    if (!ym || !$('[data-hm]', scope)) return;
    const key = 'M|' + ym, tk = S.token; S._mcache = S._mcache || {};
    let r = S._mcache[key]; if (!r) { try { r = await api('listUsers', { ym }); S._mcache[key] = r; } catch (e) { return; } }
    if (tk !== S.token) return;
    const H = {}; (r.users || []).forEach(u => { const t = effT(u.target, ym); if (!(t > 0) || !u.items.length) return; const its = adjOn(ym) ? adjItems(u.name, u.items) : u.items; H[u.id] = dayHits(C.calcMonth(its, t, minsYm(ym)).daily, t, ym); });   // v28.52 : 보정 반영
    $$('[data-hm]', scope).forEach(el => { const h = H[el.dataset.hm]; if (el.dataset.hmc) { el.firstElementChild.innerHTML = h ? `<i class="y">${h.ok}</i>·<i class="n">${h.miss}</i>` : '-'; return; } el.innerHTML = h ? `<b class="y" title="${ymLabel(ym)} 달성일">달성 ${h.ok}</b>·<b class="n" title="${ymLabel(ym)} 미달일">미달 ${h.miss}</b>` : ''; });
  }
  // 달성일 · 미달일 : 실적 있는 날만 (실적 0 · 연차 · 대체 등 입력 없는 날은 안 셈)
  const dayHits = (daily, t, ym) => { let ok = 0, miss = 0; if (t > 0) (daily || []).forEach(d => { if (d.zero || d.hw) return; if (lvOf(d.f7, t, ym) === 'ok') ok++; else miss++; }); return { ok, miss }; };
  const goalBar = (ym, multi) => { const g = goalOf(ym || (curPeriod() || {}).ym), m = tMode();
    const tip = multi ? '날짜마다 그 귀속월의 기준으로 계산 · ' + ((S.goals || []).map(x => ymLabel(x.ym) + ' ' + x.ok + '/' + x.warn + '%' + (x.team ? ' 팀 ' + x.team : '')).join(' · ') || '모든 달 기본 90/80%') : '';
    return `<div class="gbar"><div class="seg gmode" title="달성률 · 달성일 · 칸 색을 어느 목표로 계산할지"><span class="muted">목표 기준</span><button data-tm="p" class="${m === 'p' ? 'on' : ''}">개인 목표</button><button data-tm="t" class="${m === 't' ? 'on' : ''}">팀 목표</button></div>
      <div class="gcrit${isAdm() && !isRO() ? ' pclk' : ''}" id="gcrit" title="${multi ? esc(tip) : g.ym ? ymLabel(g.ym) + '에 정한 기준' : '기본 기준'}${isAdm() && !isRO() ? ' · 누르면 관리자 설정 → 목표' : ''}"><small>${multi ? '월별 기준 적용' : ym ? ymLabel(ym) + ' 기준' : '기준'}</small><span><i class="r-hi"></i>달성 ${g.ok}% 이상</span><span><i class="r-mid"></i>주의 ${g.warn}% 이상</span><span><i class="r-lo"></i>노력 ${g.warn}% 미만</span></div></div>`; };
  const bindGoalBar = redraw => { $$('[data-tm]').forEach(b => (b.onclick = () => { setTMode(b.dataset.tm); S.pc = {}; redraw(); }));
    const c = $('#gcrit'); if (c && isAdm() && !isRO()) c.onclick = () => go('goal'); };
  // 그룹이 바뀌는 곳에 제목 줄 : ghd(목록, i, 그룹 꺼내는 함수, 칸 수, 덧붙일 글(같은 그룹 목록) )
  const ghd = (list, i, gf, cols, info) => (i > 0 && gf(list[i - 1]) === gf(list[i])) ? ''
    : `<tr class="ghd" style="--gc:${gcol(gf(list[i]))}"><td colspan="${cols}"><b>${gdot(gf(list[i]))}</b>${(info ? info(list.filter(x => gf(x) === gf(list[i]))) : []).map(t => `<span>${t}</span>`).join('')}</td></tr>`;
  // 사람 순서 (모든 화면 공통) : 그룹 순서 → 팀장 · 매니저 · 파트장 · 사원 → 사번(입사 순) → 이름
  const userKey = (u, groups) => { const gi = (groups || C.GROUP_LIST).indexOf(u.group), t = u.title || (u.role === '매니저' ? '매니저' : '');
    return String(gi < 0 ? 99 : gi).padStart(2, '0') + (t === '팀장' ? 0 : t === '매니저' ? 1 : t === '파트장' ? 2 : 3) + (u.empno ? String(u.empno).padStart(12, '0') : '999999999999') + u.name; };
  const who = () => S.target || S.me;
  // 항목별 분 : 그 귀속월(또는 그 이전 가장 가까운 달)에 정한 값, 없으면 기본값
  const rateSet = ym => { let best = null; (S.rates || []).forEach(r => { if (ym && r.ym <= ym && (!best || r.ym > best.ym)) best = r; }); return best; };
  const minsYm = ym => (rateSet(ym) || {}).mins || null;
  const tipsYm = ym => Object.assign({}, C.TIPS, (rateSet(ym) || {}).tips || {});
  const ymOfDate = d => (periodOf(d) || {}).ym || String(d || '').slice(0, 7);
  const minsOf = d => minsYm(ymOfDate(d));
  // v28.24 : 입력표 칸 — 프리 · 웍스(새 입력표만) · 빈 칸 이름 · 숨긴 칸
  const colPos = c => C.COLS.findIndex(x => x.c === c);
  // v28.49 : 추가 항목(N1~N10)은 그 달 설정에서 고른 구분 묶음 끝에 붙음
  const catsYm = ym => ((rateSet(ym) || {}).cats) || {};
  const EXT_CATS = { chk: ['운영체제', '출고 + 완충', '추가 항목'], num: ['케이스 쿨러', '제조+옵션변경', '조립+추가', '난이도 추가', '반조 + 개포', '추가 항목'] };
  const grpIdx = (c, cats) => { const x = C.COL[c]; if (x && x.ext && cats && cats[c]) { const gi = C.GROUPS.findIndex(g => g[0] === cats[c]); if (gi >= 0) return gi; }
    return C.GROUPS.findIndex(g => colPos(c) >= colPos(g[1]) && colPos(c) <= colPos(g[2])); };
  const lay2 = doc => !!doc && (doc.lay >= 2 || (doc.rows || []).some(r => r && r.m && (r.m.D2 || r.m.E2)));
  function gridCols(doc, date) {
    const rs = rateSet(ymOfDate(date)) || {}, NM = rs.names || {}, HD = rs.hide || [];
    const used = c => (doc.rows || []).some(r => r && r.m && r.m[c]);
    // 예전 기록도 같은 7칸 : 예전 특수·프리 → 특수 칸, 추천·웍스 → 추천 칸 (같은 D · E 칸이라 그대로 보임)
    const CT = rs.cats || {};
    return C.COLS.map(x => Object.assign({}, x, { label: NM[x.c] || x.label }))
      .filter(x => x.label !== '-' && (!HD.includes(x.c) || used(x.c)))
      .map(x => Object.assign(x, { gi: grpIdx(x.c, CT) })).sort((a, b) => a.gi - b.gi || colPos(a.c) - colPos(b.c));
  }
  // v29.74: 대상 직원 소속 기준. 기존 체크는 해제만 허용.
  const specialAllowed = u => !!u && ['1그룹', '안정화'].includes(u.group);
  const specialRestricted = (c, date, u = who()) => !specialAllowed(u) && !!(C.COL[c] && C.COL[c].ext) && String(((rateSet(ymOfDate(date)) || {}).names || {})[c] || '').replace(/\s/g, '') === '안정화(특수)';
  function syncSpecialCell(td, c, value) {
    const blocked = specialRestricted(c, S.date) && !value;
    td.classList.toggle('special-disabled', blocked);
    td.setAttribute('aria-disabled', String(blocked));
    td.title = blocked ? '1그룹 · 안정화 파트 전용' : specialRestricted(c, S.date) ? '기존 체크 해제 가능' : '';
  }
  // 수량 칸 : 조립 / 반조 / 제조사용(출고) / 제조
  const qtyChips = (P, oldLay) => P.by.filter(([, n]) => n).map(([c, n]) => `<span class="qchip">${C.QLAB[c]} ${n}</span>`).join('');

