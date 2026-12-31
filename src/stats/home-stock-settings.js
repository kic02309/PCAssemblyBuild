  // Read-only home: today in Korea; refresh on initial entry or explicit user request only.
  const roToday = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const roClock = () => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  function roSummary(r) {
    const D = ddModel(r);
    const hasSaved = (r.people || []).some(p => p.sum && typeof p.sum === 'object' && Object.keys(p.sum).length)
      || !!(r.line && (r.line.conv != null || r.line.qty != null));
    return { D, hasSaved, attendance: hasSaved ? `${D.total - D.off.length}/${D.total}명` : '집계 전',
      assembly: hasSaved ? `${D.sumQ}개` : '집계 전', average: hasSaved ? (D.work.length ? f1d(D.sumV / D.work.length) : '—') : '집계 전' };
  }
  function renderRoHome() {
    if (!isRO()) return;
    const main = $('#main');
    // v28.64 : 팀장 · 이사 처음 화면 — 큰 카드 2 · 중간 카드 6 · 아래 가로 카드 2 (얇은 선 아이콘 · 흰 바탕 · 오늘 숫자)
    const cd = (v, ic, title, desc, foot, tone) => `<button type="button" class="rh2-card${tone ? ' ' + tone : ''}" data-go="${v}" data-k="${v}"><span class="rh2-ic" aria-hidden="true">${ic}</span><span class="rh2-tx"><strong>${title}</strong><span class="rh2-ds">${desc}</span></span><span class="rh2-ft" id="rhFoot-${v}">${foot}</span><span class="rh2-ar" aria-hidden="true">→</span></button>`;
    const big = [
      `<button type="button" class="rh2-card big" data-go="dash" data-k="dash"><span class="rh2-ic" aria-hidden="true">${IC.dash}</span><span class="rh2-tx"><strong>일일업무현황</strong><span class="rh2-ds">출근 · 조립 실적 · 월별 현황</span></span>
        <span class="rh2-kpi"><span><small>출근</small><b id="rhAttendance">집계 전</b></span><span><small>조립</small><b id="rhAssembly">집계 전</b></span><span><small>평균 환산</small><b id="rhAverage">집계 전</b></span></span><span class="rh2-ar" aria-hidden="true">→</span></button>`,
      canMgr() ? `<button type="button" class="rh2-card big" data-go="mgr" data-k="mgr"><span class="rh2-ic" aria-hidden="true">${IC.clip}</span><span class="rh2-tx"><strong>매니저 관리</strong><span class="rh2-ds">이번 주 할 일 · 면담 · 피드백</span></span><span class="rh2-kpi"><span><small>바로 열기</small><b>상세 보기</b></span></span><span class="rh2-ar" aria-hidden="true">→</span></button>` : ''];
    const mid = [
      msCanSee() ? cd('mstk', IC.box, '제조수량', '추천 · 웍스 완료 · 부품', '확인 중…') : '',   // v35.40 · v35.50 이사 제외
      cd('acc', IC.warn, '사고', '사고 유형 · 접수 · 처리', S.me.acc ? '확인 중…' : '사고 현황 확인', 'rh2w'),
      cd('stats', IC.chart, '통계', '수량 · 평균 환산 · 그룹 비교', '주 · 월 · 분기 · 연간'),
      canProd() ? cd('prod', IC.box, '라인생산', '라인 생산 · 실적 배분', '확정 · 배분 현황') : '',
      cd('people', IC.ppl, '인원현황', '직원 명단 · 직책 · 소속', '구성원 확인')];
    const wide = [
      cd('leave', IC.cal, '연차현황', '연차 · 대체휴무 · 토요근무', '휴무 일정 확인'),
      `<button type="button" class="rh2-card rh2sp" data-go="leave" data-tab="satpay" data-k="satpay"><span class="rh2-ic" aria-hidden="true">${IC.cal}</span><span class="rh2-tx"><strong>수당근무 조사</strong><span class="rh2-ds">토요 수당근무 · 토요근무 명단</span></span><span class="rh2-ft" id="rhFoot-satpay">확인 중…</span><span class="rh2-ar" aria-hidden="true">→</span></button>`,
      `<button type="button" class="rh2-card rh2ot" data-go="leave" data-tab="ot" data-k="otc"><span class="rh2-ic" aria-hidden="true">${IC.cal}</span><span class="rh2-tx"><strong>야근조사</strong><span class="rh2-ds">평일 야근 · 간식 · 확정</span></span><span class="rh2-ft" id="rhFoot-otc">확인 중…</span><span class="rh2-ar" aria-hidden="true">→</span></button>`,   // v35.49   // v34.60 : 팀장 처음 화면에서 바로
      cd('education', IC.hr, '교육일정', '교육 날짜 · 시간 · 장소', '확인 중…'),
      canWtMenu() ? cd('wt', IC.video, '영상업무', '월간 업무표 · 프로젝트', '업무표 ' + wtUsers().filter(w => wtOnU(w, (curPeriod() || {}).ym)).length + '명') : '',
      cd('org', IC.org, '조직도', '그룹 · 파트장 · 인원 배치', '구성 확인')];
    main.innerHTML = `<section id="roHome" class="rh-home rh2">
      <div class="rh-heading"><div><div class="rh-eyebrow">ASSEMBLY TEAM</div><h1>조립팀 <span>현황</span></h1>
        <div class="rh-summary"><span class="rh-date" id="rhDate">오늘 ${esc(dLabel(roToday()))}</span></div></div>
        <div class="rh-update"><span id="rhUpdated" role="status">불러오는 중…</span><button type="button" id="rhRefresh" aria-label="오늘 조립팀 현황 새로고침">↻ 새로고침</button></div></div>
      <div class="rh2-row r2">${big.join('')}</div>
      <div class="rh2-row r${Math.min(5, mid.filter(Boolean).length)}">${mid.join('')}</div>
      <div class="rh2-row r4">${wide.join('')}</div>
    </section>`;
    const home = $('#roHome');
    home._ro = { token: S.token, uid: S.me.id, busy: false, date: roToday(), lastSuccess: '' };
    $('#rhRefresh', home).onclick = () => refreshRoHome();
    return refreshRoHome();
  }
  // 교육 미확인 · 오늘 사고 접수 건수 (카드 아래 한 줄) — 실패해도 카드는 그대로
  async function roHomeCounts(home, valid, text) {
    try { let d = roToday(); while ([0, 6].includes(new Date(d + 'T00:00:00').getDay())) d = C.addDays(d, -1);   // v35.49 : 야근조사 카드 (주말이면 직전 금요일)
      const r = await api('otPlan', { op: 'get', d }); if (!valid()) return; const P = Object.values(r.plan || {}), n = P.filter(x => x && x[0] > 0).length, sn = P.filter(x => x && x[0] >= 60).length;
      text('rhFoot-otc', `${+d.slice(5, 7)}/${+d.slice(8)} 야근 ${n}명 · 간식 ${sn}${r.conf ? ' · 확정' : ' · 조사중'}`); } catch (e) { if (valid()) text('rhFoot-otc', '야근조사 확인'); }
    if (msCanSee()) try { const r = await api('mfgStock', { op: 'get', from: roToday(), to: roToday() }); if (!valid()) return; const L = r.last, v = b => { const x = L && msV(L[1][b]); return x ? msDone(x) + '대' : '-'; };   // v35.46 : 추천 · 웍스 완료 따로
      text('rhFoot-mstk', !L ? '입력 없음' : `${+L[0].slice(5, 7)}/${+L[0].slice(8)}\n추천 ${v('r')} · 웍스 ${v('w')}`); msPop(); } catch (e) { if (valid()) text('rhFoot-mstk', '제조수량 확인'); }   // v35.40
    try { const r = await api('eduNotice'); if (!valid()) return; const n = (r.items || []).length; text('rhFoot-education', n ? `하루 전·당일 미확인 ${n}건` : '미확인 일정 없음'); } catch (e) { if (valid()) text('rhFoot-education', '교육 일정 확인'); }
    try { let d = roToday(); while (new Date(d + 'T00:00:00').getDay() !== 6) d = new Date(new Date(d + 'T00:00:00').getTime() + 864e5 + 9 * 36e5).toISOString().slice(0, 10);   // v34.60 : 이번 주 토요일 수당근무 인원
      const r = await api('satPlan', { op: 'get', d }); if (!valid()) return; const P = new Set(Object.keys(r.plan || {}).filter(n => r.plan[n] && r.plan[n][0]).concat(r.conv || [], r.dpay || [], r.old || [])), dn = (r.duty || []).filter(n => !P.has(n)).length, pn = P.size;   // v35.69 : 조사 화면과 같은 기준 (토요→수당 = 수당)
      text('rhFoot-satpay', `${+d.slice(5, 7)}/${+d.slice(8)} 토요 ${dn}명 · 수당 ${pn}명${r.conf ? ' · 확정' : ' · 조사중'}`); } catch (e) { if (valid()) text('rhFoot-satpay', '수당근무 조사 확인'); }
    if (S.me.acc) { try { const r = await api('accNotice'); if (!valid()) return; const n = Math.max(0, Number(r.count) || 0); text('rhFoot-acc', n ? `오늘 접수 ${n}건` : '오늘 접수 없음'); } catch (e) { if (valid()) text('rhFoot-acc', '사고 현황 확인'); } }
  }
  async function refreshRoHome() {
    const home = $('#roHome');
    if (!home || !home._ro || !isRO() || S.view !== 'home' || document.hidden) return;
    const state = home._ro;
    if (state.busy || state.token !== S.token || state.uid !== S.me.id) return;
    const valid = () => $('#roHome') === home && S.view === 'home' && isRO() && S.token === state.token && S.me.id === state.uid;
    const text = (id, value) => { const el = $('#' + id, home); if (el) el.textContent = value; };
    const resetDate = date => {
      if (date === state.date) return;
      state.date = date; state.lastSuccess = '';
      text('rhDate', '오늘 ' + dLabel(date));
      ['rhAttendance', 'rhAssembly', 'rhAverage'].forEach(id => text(id, '집계 전'));
      text('rhFoot-leave', '휴무 일정 확인');
    };
    const button = $('#rhRefresh', home);
    state.busy = true; button.disabled = true;
    let date = roToday(); resetDate(date);
    text('rhUpdated', state.lastSuccess ? '갱신 중 · 마지막 갱신 ' + state.lastSuccess : '불러오는 중…');
    try {
      let r = await api('daily', { date });
      if (!valid()) return;
      // Use the server's Korean date if the PC clock differs or midnight passed.
      if (/^\d{4}-\d{2}-\d{2}$/.test(r.today || '') && r.today !== date) {
        date = r.today; resetDate(date);
        r = await api('daily', { date });
        if (!valid()) return;
      }
      if (r.date !== date || (r.today && r.today !== date)) throw new Error('오늘 날짜의 자료를 확인하지 못했습니다');
      if (!Array.isArray(r.people)) throw new Error('오늘 인원 자료를 확인하지 못했습니다');
      const summary = roSummary(r), D = summary.D;
      text('rhDate', '오늘 ' + dLabel(date));
      text('rhAttendance', summary.attendance); text('rhAssembly', summary.assembly); text('rhAverage', summary.average);
      text('rhFoot-leave', `오늘 등록 휴무 ${D.off.length}명`);
      text('rhFoot-people', `명단 ${r.people.length}명`);
      text('rhFoot-org', `${new Set(r.people.map(p => p.grp).filter(Boolean)).size}개 그룹`);
      roHomeCounts(home, valid, text);
      state.lastSuccess = roClock();
      text('rhUpdated', '마지막 갱신 ' + state.lastSuccess + (summary.hasSaved ? '' : ' · 집계 전'));
    } catch (e) {
      if (!valid()) return;
      text('rhUpdated', state.lastSuccess ? '갱신 실패 · 마지막 갱신 ' + state.lastSuccess : '조회 실패 · 새로고침해 주세요');
    } finally {
      state.busy = false;
      if (valid()) button.disabled = false;
    }
  }

  // ---- v28.15 : 제조 내역 (매니저 = 담당 그룹 · 관리자 = 전체) — 관리툴 [제조 내역 조회]와 같은 기준 + 관리툴 대조 ----
  const mkind = sn => !sn ? '' : /^\d+-/.test(sn) ? '아이웍스' : /^\d+_/.test(sn) ? '추천조립' : '기타';
  const mdl = d => d.slice(5).replace('-', '/');
  const nrm = n => String(n || '').replace(/\s+/g, '');
  // v35.40 : 제조수량 — 추천·웍스 재고조사 붙여넣기 → 완료(조립+용산출고) · 부품 · 전일대비 (주 단위 월~토)
  const MS_CSS = `<style>
.mst-wrap{display:flex;justify-content:center}
.mst{border-collapse:collapse;table-layout:fixed;text-align:center;font-variant-numeric:tabular-nums;background:var(--card,#fff)}
.mst th{font-weight:600;color:#64748b;font-size:13px;padding:8px 2px;background:#fafbfc}
.mst tr.h1 th{font-size:14.5px;padding-top:11px}.mst tr.h2 th{border-bottom:1px solid #e2e8f0;border-left:1px solid #eef0f3}
.mst .gh.r{color:#be185d;box-shadow:inset 0 -2px #f9a8d4}.mst .gh.w{color:#6d28d9;box-shadow:inset 0 -2px #c4b5fd}.mst .gh.s{color:#334155;box-shadow:inset 0 -2px #e2e8f0}
.mst td{padding:12px 2px;border-bottom:1px solid #f3f4f6;border-left:1px solid #f1f3f6;font-size:15px}
.mst .gl{border-left:1px solid #dfe3e8 !important}
.mst td.dt{font-weight:700;color:#334155;border-left:0;white-space:nowrap}.mst td.dt small{font-weight:400;color:#94a3b8;font-size:12.5px}
.mst td.tt,.mst td.s2{color:#94a3b8;font-size:14.5px}
.mst td.cp{font-size:21px;font-weight:800}
.mst td.cp.r{background:#fdf2f8}.mst td.cp.w{background:#f5f3ff}
.mst td.cp.r{color:#be185d}.mst td.cp.w{color:#6d28d9}
.mst td.dl{font-size:14px}
.mst td.pt{font-weight:600;color:#334155}
.mst td.sum{font-size:21px;font-weight:800;background:#fffbeb;color:#1f2937}.mst td.sumd{background:#fffbeb}
.mst .dn{color:#dc2626;font-weight:700}.mst .up{color:#2563eb;font-weight:700}   /* v35.45 : 줄어듦 빨강 · 늘어남 파랑 */.mst .dz{color:#cbd5e1}
.mst td.e{color:#d1d5db}
.mst tr.today td{background:#fffbeb}.mst tr.today td.cp.r{background:#fce7f3}.mst tr.today td.cp.w{background:#ede9fe}.mst tr.today td.sum,.mst tr.today td.sumd{background:#fef3c7}
.mst tr.wk td{background:#f8fafc;font-size:12px;color:#475569;border-top:1px solid #e2e8f0;border-bottom:0}
.mst-hd{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;margin-bottom:10px}
.mst-hd>:last-child{justify-self:end}
.mst-nav{display:flex;align-items:center;gap:6px;font-size:16px;font-weight:700;color:#334155}
.mst-nav button{border:0;background:transparent;font-size:18px;color:#64748b;padding:0 8px;cursor:pointer}
.mst-nav button:disabled{opacity:.3;cursor:default}
.mst-ps{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}
.mst-sl{border:1px dashed #cbd5e1;border-radius:8px;padding:9px;text-align:center;font-size:12px;color:#64748b}
.mst-sl b{display:block;color:#1f2937;font-size:12.5px;margin-bottom:2px}
.mst-sl.ok{border:1px solid #b7c6e1;background:#edf1f8;color:#1f3f74}
.mst-sl.u{grid-column:1/-1}
.mst-ta{width:100%;height:90px;border:1px solid #e2e8f0;border-radius:8px;padding:8px;font-size:12px;resize:vertical}
.mst-pv{font-size:12.5px;color:#334155;margin-top:8px;line-height:1.7}
html[data-theme=dark] .mst{background:#fff;color:#1f2937}
.modal.mstw{width:min(1180px,96vw)}.modal.mstw h3{font-size:19px}
</style>`;
  const MSW = ['월', '화', '수', '목', '금', '토'];
  const msMon = d => { const x = new Date(d + 'T00:00:00'); return C.addDays(d, -((x.getDay() + 6) % 7)); };
  const msMD = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
  const msV = b => b && b.part != null && b.done != null ? { asm: (+b.done || 0) + (+b.bad || 0), ys: b.ys == null ? null : +b.ys, part: +b.part } : null;   // 불량 = 완료에 포함
  const msDone = v => v ? v.asm + (v.ys || 0) : null;
  const msTot = data => { const r = msV((data || {}).r), w = msV((data || {}).w); return r || w ? (msDone(r) || 0) + (msDone(w) || 0) : null; };
  const msDl = (v, p) => { if (v == null || p == null) return '<span class="dz">-</span>'; const d = v - p; return d === 0 ? '<span class="dz">0</span>' : `<span class="${d < 0 ? 'dn' : 'up'}">${d < 0 ? '▼' : '▲'}${Math.abs(d)}</span>`; };
  function msTable(mon, rows, prev, wk) {
    const by = {}; (rows || []).forEach(x => { by[x[0]] = x[1]; });
    let pd = prev ? prev[1] : null, h = '';
    const head = `<colgroup><col style="width:104px">${'<col style="width:70px"><col style="width:82px"><col style="width:62px"><col style="width:60px"><col style="width:60px"><col style="width:72px">'.repeat(2)}<col style="width:86px"><col style="width:64px"></colgroup>
      <tr class="h1"><th rowspan="2">날짜</th><th colspan="6" class="gh r gl">추천제조</th><th colspan="6" class="gh w gl">아이웍스</th><th colspan="2" class="gh s gl">총합</th></tr>
      <tr class="h2">${'<th class="gl">총</th><th>완료</th><th>전일</th><th>조립</th><th>용산</th><th>부품</th>'.repeat(2)}<th class="gl">합계</th><th>전일</th></tr>`;
    const grp = (v, pv, k) => v ? `<td class="tt gl">${msDone(v) + v.part}</td><td class="cp ${k}">${msDone(v)}</td><td class="dl ${k}">${msDl(msDone(v), msDone(pv))}</td><td class="s2">${v.asm}</td><td class="s2">${v.ys == null ? '-' : v.ys}</td><td class="pt">${v.part}</td>`
      : `<td class="e gl">-</td>${'<td class="e"></td>'.repeat(5)}`;
    let first = null, last = null;
    for (let i = 0; i < 6; i++) {
      const d = C.addDays(mon, i), x = by[d];
      if (i === 5 && !x) continue;   // v36.26 : 토요일은 입력이 있을 때만 줄 표시
      if (!x) { h += `<tr><td class="dt">${msMD(d)} <small>${MSW[i]}</small></td>${grp(null, null, 'r')}${grp(null, null, 'w')}<td class="e gl">-</td><td class="e"></td></tr>`; continue; }
      const r = msV(x.r), w = msV(x.w), pr = pd ? msV(pd.r) : null, pw = pd ? msV(pd.w) : null, t = msTot(x), pt = pd ? msTot(pd) : null;
      if (!first) first = { r, w, t }; last = { r, w, t };
      h += `<tr class="${d === S.today ? 'today' : ''}"><td class="dt">${msMD(d)} <small>${MSW[i]}</small></td>${grp(r, pr, 'r')}${grp(w, pw, 'w')}<td class="sum gl">${t == null ? '-' : t}</td><td class="dl sumd">${msDl(t, pt)}</td></tr>`;
      pd = x;
    }
    if (wk && first && last && first !== last) {
      const p = (a, b, f) => a && b ? msDl(f(b), f(a)) : '<span class="dz">-</span>';
      h += `<tr class="wk"><td class="dt">주간 <small>월→토</small></td><td class="gl" colspan="6">완료 ${p(first.r, last.r, msDone)} &nbsp;·&nbsp; 부품 ${p(first.r, last.r, v => v.part)}</td><td class="gl" colspan="6">완료 ${p(first.w, last.w, msDone)} &nbsp;·&nbsp; 부품 ${p(first.w, last.w, v => v.part)}</td><td class="gl" colspan="2">${msDl(last.t, first.t)}</td></tr>`;
    }
    return `<div class="mst-wrap"><table class="mst">${head}${h}</table></div>`;
  }
  async function msLoad(mon) { return api('mfgStock', { op: 'get', from: mon, to: C.addDays(mon, 5) }); }
  // 재고조사 / 재고현황 화면 붙여넣기 판별
  function msParse(t) {
    const out = {}, got = []; let x; t = String(t || '').replace(/\r/g, '');
    const dm = t.match(/날짜\s*(\d{4}-\d{2}-\d{2})/), d = dm ? dm[1] : null;
    const re = /(아이웍스|추천조립)\s*합계\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/g;
    while ((x = re.exec(t))) { const b = x[1] === '아이웍스' ? 'w' : 'r'; out[b] = { stock: +x[2], part: +x[3], done: +x[4], bad: +x[5] }; got.push(b + 's'); }
    if (/조립팀 재고 현황|용산출고/.test(t)) {
      const rr = /(?:^|\n)\s*\d+\t([A-Z]{1,2}-\d+)\t(\d{4,8})\t([^\t\n]+)\t\s*(\d+)\s+(\d+)\s+(\d+)/g, ys = { r: 0, w: 0 }, n = { r: 0, w: 0 };
      while ((x = rr.exec(t))) { const b = /아이웍스/.test(x[3]) ? 'w' : /추천/.test(x[3]) ? 'r' : null; if (!b) continue; n[b]++; ys[b] += +x[6]; }
      ['r', 'w'].forEach(b => { if (n[b]) { out[b] = Object.assign(out[b] || {}, { ys: ys[b], ysn: n[b] }); got.push(b + 'y'); } });
    }
    // v36.09 : 부품 미회수 수량 = 컴퓨존 '회수 및 반납 현황' 표 (구역 · 상품코드 · 미회수 · 회수완료 · 반납 … · 총) · 재고조사 앱이 미회수 칸에 미리 채움
    if (!got.length && /반납|미회수/.test(t)) { const u = msUnc(t); if (u.length) { out.u = u; got.push('u'); } }
    if (!got.length && !/반납|회수/.test(t)) { const b = msBad(t); if (b.rows.length) { out.b = b; got.push('b'); } }   // v36.65 : 부품 불량 (구역 · 상품코드 · 수량)
    // 회수 및 반납 현황의 '날짜'는 검색 기간(어제 ~ 오늘)이라 저장 날짜로 쓰지 않음 · 재고조사 화면의 날짜만 따름
    return { d: got.some(k => /s$/.test(k)) ? d : null, out, got };
  }
  function msUnc(t) {   // cz_inv.js preParse 와 같은 규칙 : 미회수 = 상품코드 바로 뒤 한 칸 · 프리미엄반납 표는 빼기 · 같은 상품코드는 합침
    const m = {}; let skip = false;
    String(t || '').split(/\r?\n/).forEach(ln => {
      if (/반납/.test(ln) && !/\d{5,9}/.test(ln) && /\d{1,2}-\d{1,2}/.test(ln)) skip = /프리미엄/.test(ln);
      if (skip) return;
      const c = ln.split(/\s+/).filter(x => x !== ''); let i;
      for (i = 0; i < c.length - 1; i++) if (/^[A-Za-z]{1,3}-\d{1,4}$/.test(c[i]) && /^\d{5,9}$/.test(c[i + 1])) break;
      if (i >= c.length - 1) return;
      const u = c[i + 2]; if (u === undefined || !/^-?\d+$/.test(u)) return;
      const k = c[i + 1]; if (!m[k]) m[k] = { c: k, a: c[i].toUpperCase(), q: 0 }; m[k].q += +u;
    });
    return Object.values(m).filter(x => x.q > 0).map(x => [x.c, x.a, x.q]);
  }
  function msBad(t) {   // v36.65 : 부품 불량 목록 'Y-5  1381592  5개' · 같은 상품코드는 합침 · 못 읽은 줄은 저장 전에 보여줌
    const m = {}, miss = [];
    String(t || '').split(/\r?\n/).forEach(ln => {
      if (!/\d{5,9}/.test(ln)) return; const x = ln.trim().match(/^(?:\d{1,3}\s+)?([A-Za-z]{1,3}-\d{1,4})\s+(\d{5,9})\s+(\d{1,4})\s*개?$/);
      if (!x || !+x[3]) return miss.push(ln.trim()); const k = x[2]; if (!m[k]) m[k] = [k, x[1].toUpperCase(), 0]; m[k][2] += +x[3];
    });
    return { rows: Object.values(m).sort((a, b) => a[1].localeCompare(b[1], 'en', { numeric: true })), miss };
  }
  const msAdm = () => !!(S.me && S.me.role === '관리자' && !S.me.readonly);   // v36.29 : 지난 날짜 제조수량 수정 = 관리자만
  function msPaste(onSaved) {
    const T0 = app_today();   // 어제부터 열어 둔 화면에서도 기본 날짜는 실제 오늘 (S.today 는 화면을 연 날)
    const P = { d: T0, r: {}, w: {}, u: null, b: null, got: {} };
    // 저장된 내용(SV)을 그 날짜로 불러와 보여 줌 · 새로 붙이면 그 칸만 초록 '저장 전'으로 바뀌고 저장하면 덮어씀
    let SV = {}, svSeq = 0, uAll = false;   // uAll : 미회수 목록 펼침
    const chips = (rows, c, max) => `<br><small style="color:#64748b">${rows.slice().sort((x, y) => String(x[1]).localeCompare(String(y[1]), 'en', { numeric: true })).slice(0, max || rows.length).map(x => '<span style="display:inline-block;margin:2px 7px;white-space:nowrap">' + esc(x[1]) + ' ' + esc(x[0]) + ' <span style="font-weight:700;color:' + c + '">' + (+x[2] || 0) + '개</span></span>').join('')}</small>`;
    const sum = rows => rows.reduce((a, x) => a + (+x[2] || 0), 0), hm = m => m && m.at ? `${esc(m.at)}${m.by ? ' ' + esc(m.by) : ''}` : '';
    const slot = (k, t, has, sub, m) => P.got[k] ? `<div class="mst-sl ok"><b>${t} ✓</b><span style="color:#1f3f74;font-weight:700">새로 붙임 · 저장 전</span><br>${sub(true)}</div>`
      : has ? `<div class="mst-sl" style="border-style:solid;background:#f5f8fd;border-color:#c9d8ee"><b>${t}</b><span style="color:#1d63cf;font-weight:700">저장됨${hm(m) ? ' · ' + hm(m) : ''}</span><br>${sub(false)}</div>` : `<div class="mst-sl"><b>${t}</b>미입력</div>`;
    const draw = bg => {
      const D = SV.data || {}, src = (b, n) => n ? P[b] : D[b] || {}, su = n => n ? P.u : SV.unc.rows, sb = n => n ? P.b.rows : SV.bad.rows;
      const js = b => n => { const v = src(b, n); return `부품 ${v.part} · 완료 ${v.done} · 불량 ${v.bad}`; }, jy = b => n => { const v = src(b, n); return `용산출고 ${v.ys}대${v.ysn ? ` (${v.ysn}개 모델)` : ''}`; };
      $('.mst-ps', bg).innerHTML = slot('rs', '추천 재고조사', (D.r || {}).part != null, js('r'), SV.mfg) + slot('ws', '웍스 재고조사', (D.w || {}).part != null, js('w'), SV.mfg)
        + slot('ry', '추천 재고현황', (D.r || {}).ys != null, jy('r'), SV.mfg) + slot('wy', '웍스 재고현황', (D.w || {}).ys != null, jy('w'), SV.mfg)
        + slot('u', '부품 미회수 수량', SV.unc, n => `${su(n).length}개 상품 · 미회수 합 ${sum(su(n))}개${chips(su(n), '#b45309', uAll ? 0 : 4)}${su(n).length > 4 ? `<br><button type="button" data-ua aria-expanded="${uAll}" style="margin-top:4px;padding:3px 12px;border:1px solid #cbd5e1;border-radius:999px;background:#fff;color:#1d63cf;font-size:12px;font-weight:700;cursor:pointer">${uAll ? '접기 ▴' : `외 ${su(n).length - 4}개 더 보기 ▾`}</button>` : ''}`, SV.unc)
        + slot('b', '부품 불량 수량', SV.bad, n => `${sb(n).length}개 상품 · 불량 합 ${sum(sb(n))}개${n && P.b.miss.length ? ` <span style="color:#dc2626">· 못 읽은 줄 ${P.b.miss.length}개</span>` : ''}${chips(sb(n), '#dc2626')}${n && P.b.miss.length ? `<br><small style="color:#dc2626">${P.b.miss.slice(0, 5).map(esc).join('<br>')}</small>` : ''}`, SV.bad);
      if ($('[data-ua]', bg)) $('[data-ua]', bg).onclick = () => { uAll = !uAll; draw(bg); $('[data-ua]', bg)?.focus(); };
      const r = msV(Object.assign({}, D.r, P.r)), w = msV(Object.assign({}, D.w, P.w));
      $('.mst-pv', bg).innerHTML = [['추천', r], ['웍스', w]].filter(z => z[1]).map(([n, v]) => `<b>${n}</b> 완료 ${msDone(v)} (조립 ${v.asm} / 용산 ${v.ys == null ? '-' : v.ys}) · 부품 ${v.part}`).join('<br>') || '<span class="muted">관리툴 화면을 Ctrl+A → Ctrl+C 해서 아래 칸에 붙여넣으세요 (재고조사 · 재고현황 둘 다, 추천 · 웍스 따로 여러 번 가능)</span>';
      $('[data-sv]', bg).disabled = !Object.keys(P.got).length;
    };
    const loadSaved = async bg => { const n = ++svSeq, d = P.d; let r = {}; SV = {}; draw(bg); try { r = await api('mfgStock', { op: 'saved', d }); } catch (e) { return; } if (n !== svSeq || d !== P.d || !bg.isConnected) return; SV = r || {}; draw(bg); };
    modal(`${MS_CSS}<div class="dhd"><div><h3>📥 재고 붙여넣기</h3></div><button data-n>닫기</button></div>
      ${msAdm() ? `<label style="font-size:13px">날짜 <input type="date" data-d value="${P.d}" max="${T0}"> <span class="muted" style="font-size:12px">관리자만 날짜 변경 가능</span></label>` : `<div style="font-size:13px">날짜 <b>${msMD(P.d)}</b> <span class="muted" style="font-size:12px">· 오늘 날짜로만 저장 (지난 날짜 수정은 관리자)</span></div>`}
      <div class="mst-ps"></div>
      <textarea class="mst-ta" data-t placeholder="여기에 붙여넣기 (붙여넣을 때마다 자동 판별)"></textarea>
      <div class="mst-pv"></div>
      <div class="muted" style="font-size:12px;margin-top:6px">완료 = 조립 완료(불량 포함) + 용산출고 · 저장한 내용은 다시 열어도 보임 · 같은 날짜에 다시 붙이면 붙인 항목만 덮어씀 · 재고현황 · 미회수는 날짜가 없어 위 날짜로 저장 · 미회수는 컴퓨존 회수 및 반납 현황 표를 붙이세요 · 불량은 <b>구역 상품코드 수량</b> 목록을 붙이세요 (예: Y-5 1381592 5개, 저장한 날짜 하루만 앱에 표시)</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px"><button class="primary" data-sv disabled>저장</button></div>`, (bg, close) => {
      draw(bg); loadSaved(bg);
      $('[data-n]', bg).onclick = close;
      if ($('[data-d]', bg)) $('[data-d]', bg).onchange = e => { P.d = e.target.value || T0; loadSaved(bg); };   // v36.29 : 날짜 칸은 관리자만
      $('[data-t]', bg).addEventListener('paste', e => {
        const t = (e.clipboardData || window.clipboardData).getData('text'); e.preventDefault();
        const R = msParse(t);
        if (!R.got.length) return toast('재고조사 · 재고현황 · 반납 현황 화면이 아닙니다 (합계 줄 · 용산출고 칸 · 상품코드 뒤 미회수 칸 · 불량 목록을 못 찾음)', true);
        if (R.out.u) { P.u = R.out.u; delete R.out.u; } if (R.out.b) { P.b = R.out.b; delete R.out.b; }
        if (R.d) { if (R.d > T0) return toast('미래 날짜 재고조사입니다', true); if (!msAdm() && R.d !== T0) { e.target.value = ''; return toast(`붙인 화면 날짜가 ${msMD(R.d)}입니다 — 오늘(${msMD(T0)}) 날짜 화면만 저장할 수 있습니다`, true); } const dd = P.d; P.d = R.d; if ($('[data-d]', bg)) $('[data-d]', bg).value = R.d; if (dd !== R.d) setTimeout(() => loadSaved(bg)); }   // v36.29
        ['r', 'w'].forEach(b => { if (R.out[b]) Object.assign(P[b], R.out[b]); });
        R.got.forEach(k => { P.got[k] = 1; });
        e.target.value = ''; draw(bg); toast('인식: ' + R.got.map(k => ({ rs: '추천 재고조사', ws: '웍스 재고조사', ry: '추천 재고현황', wy: '웍스 재고현황', u: '부품 미회수 수량', b: '부품 불량 수량' })[k]).join(' · '));
      });
      $('[data-sv]', bg).onclick = async () => {
        const data = {}; ['r', 'w'].forEach(b => { if (Object.keys(P[b]).length) data[b] = P[b]; });
        { const t0 = app_today();   // v36.96 : 오늘이 아닌 날짜로 저장하면 한 번 묻기 (날짜 칸을 바꿨거나, 지난날 열어 둔 화면을 새로고침 없이 쓴 경우)
          if (P.d !== t0 && !(await confirmBox(`<b>${msMD(P.d)}</b> 날짜로 저장합니다.<br>오늘(<b>${msMD(t0)}</b>)이 아닙니다. 이 날짜가 맞나요?${S.today !== t0 ? `<br><small style="color:#dc2626">이 화면은 ${msMD(S.today)}에 열어 둔 화면입니다 · 새로고침(F5) 후 다시 저장하는 것을 권합니다</small>` : ''}`, `${msMD(P.d)}로 저장`))) return; }
        try {
          if (Object.keys(data).length) await api('mfgStock', { op: 'save', d: P.d, data });
          if (P.u) await api('mfgStock', { op: 'unc', d: P.d, rows: P.u });   // v36.09 : 부품 미회수 (따로 저장 · 같은 날짜에 다시 붙이면 통째로 바꿈)
          if (P.b) await api('mfgStock', { op: 'bad', d: P.d, rows: P.b.rows });   // v36.65 : 부품 불량
          toast(`${msMD(P.d)} ${[Object.keys(data).length && '제조수량', P.u && '부품 미회수', P.b && '부품 불량'].filter(Boolean).join(' · ')} 저장`); close(); onSaved && onSaved(P.d);
        } catch (e) { toast(e.message, true); }
      };
    }, 'wide');
  }
  async function renderMstk(mon) {
    const main = $('#main'); MS.mon = mon || MS.mon || msMon(S.today);
    main.innerHTML = MS_CSS + pageHead('제조수량') + '<div class="pgb"><div class="card muted" style="padding:30px">불러오는 중…</div></div>';
    let r; try { r = await msLoad(MS.mon); } catch (e) { main.innerHTML = MS_CSS + pageHead('제조수량') + `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
    if (S.view !== 'mstk') return;
    const cur = msMon(S.today), nx = C.addDays(MS.mon, 7);
    main.innerHTML = MS_CSS + pageHead('📦 제조수량') + `<div class="pgb"><div class="card" style="padding:14px 16px">
      <div class="mst-hd"><span></span><div class="mst-nav"><button data-pw>‹</button>${msMD(MS.mon)} (월) ~ ${msMD(C.addDays(MS.mon, 5))} (토)<button data-nw ${nx > cur ? 'disabled' : ''}>›</button></div>
        ${r.can ? '<button class="primary" data-ps>📥 재고 붙여넣기</button>' : '<span></span>'}</div>
      ${msTable(MS.mon, r.rows, r.prev, true)}
      ${r.rows.length ? `<div class="muted" style="font-size:12px;margin-top:8px;text-align:center">마지막 입력 ${esc(r.rows[r.rows.length - 1][2] || '')} · ${esc(String(r.rows[r.rows.length - 1][3] || '').slice(5, 16).replace('T', ' '))} (UTC)</div>` : ''}
      ${r.can && r.rows.length ? `<div style="text-align:right;margin-top:6px"><select data-del style="font-size:12px"><option value="">입력 지우기…</option>${r.rows.filter(x => msAdm() || x[0] === S.today).map(x => `<option value="${x[0]}">${msMD(x[0])} 지우기</option>`).join('')}</select></div>` : ''}
    </div></div>`;
    $('[data-pw]', main).onclick = () => renderMstk(C.addDays(MS.mon, -7));
    $('[data-nw]', main).onclick = () => renderMstk(nx);
    if ($('[data-ps]', main)) $('[data-ps]', main).onclick = () => msPaste(d => renderMstk(msMon(d)));
    if ($('[data-del]', main)) $('[data-del]', main).onchange = async e => { const d = e.target.value; if (!d) return; if (!(await confirmBox(`${msMD(d)} 제조수량 입력을 지울까요?`, '지우기', '취소'))) { e.target.value = ''; return; } try { await api('mfgStock', { op: 'del', d }); toast('지웠습니다'); renderMstk(); } catch (x) { toast(x.message, true); } };
  }
  const MS = { mon: null };
  // v35.42 : 제조수량 창 — 일일 업무현황 [📦 제조수량] · 팀장 메인 카드 · 팀장 첫 접속 팝업(하루 1번) 모두 같은 창
  const czInvCan = () => !S.mgNo && !(S.me && S.me.viewer) && !['김명남', '이광영'].includes(S.me && S.me.name) && (isManager() || ['이영삼', '양주성', '최형석', '김홍록', '김현준3'].includes(S.me && S.me.name));   // v36.02 : 조립QC 재고조사 메뉴 = 매니저·관리자 + 5명 (이사 등 제외)
  const msCanSee = () => !S.mgNo && !(S.me && S.me.viewer) && (isManager() || ['양주성', '이영삼'].includes(S.me && S.me.name));   // v35.50 : 이사 제외
  async function msOpen(auto) {
    let mon = msMon(S.today), r; try { r = await msLoad(mon); } catch (e) { if (!auto) toast(e.message, true); return; }
    if (auto && !r.rows.length) return;
    const key = 'msPop:' + S.me.id;
    modal(`${MS_CSS}<div class="mst-hd"><h3 style="margin:0">📦 제조 수량</h3><div class="mst-nav"><button data-pw>‹</button><span data-lb></span><button data-nw>›</button></div>${r.can && !S.pv ? '<button class="primary" data-ps>📥 재고 붙여넣기</button>' : '<span></span>'}</div>
      <div data-tb></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px">${auto ? '<label style="font-size:12px;color:#64748b"><input type="checkbox" data-ck checked> 오늘 다시 보지 않기</label>' : '<span></span>'}<button class="primary" data-n>닫기</button></div>`, (bg, close) => {
      const show = async (m, force) => {
        if (m !== mon || force) { try { r = await msLoad(m); } catch (e) { return toast(e.message, true); } mon = m; }
        $('[data-lb]', bg).textContent = `${msMD(mon)} (월) ~ ${msMD(C.addDays(mon, 4))} (금)`;
        $('[data-tb]', bg).innerHTML = msTable(mon, r.rows, r.prev, false);
        $('[data-nw]', bg).disabled = C.addDays(mon, 7) > msMon(S.today);
      };
      show(mon);
      $('[data-pw]', bg).onclick = () => show(C.addDays(mon, -7));
      $('[data-nw]', bg).onclick = () => show(C.addDays(mon, 7));
      if ($('[data-ps]', bg)) $('[data-ps]', bg).onclick = () => msPaste(d => show(msMon(d), true));
      $('[data-n]', bg).onclick = () => { if (auto && $('[data-ck]', bg).checked) { try { localStorage.setItem(key, S.today); } catch (e) { } } close(); };
    }, 'wide mstw');
  }
  async function msPop() {
    if (!isRO() || S.mgNo || S.pv || msPop._done) return; msPop._done = true;
    try { if (localStorage.getItem('msPop:' + S.me.id) === S.today) return; } catch (e) { }
    try { const c = await api('mgCan'); if (c && c.can === false) return; } catch (e) { }
    msOpen(true);
  }
  async function renderMfg(reload) {
    const main = $('#main'), F = S.mf = Object.assign({ from: S.today, to: S.today, who: '', no: '', sn: '', k: { 아이웍스: 1, 추천조립: 1, 기타: 1 }, mode: 'list', cmp: null, data: null }, S.mf || {});
    if (!F.data || reload) {
      main.innerHTML = pageHead('제조 내역') + '<div class="pgb"><div class="card muted" style="padding:30px">불러오는 중…</div></div>';
      try { F.data = await api('mfgList', { from: F.from, to: F.to }); F.cmp = null; }
      catch (e) { main.innerHTML = pageHead('제조 내역') + `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
      if (S.view !== 'mfg') return;
    }
    const R = F.data.rows.map(x => ({ d: x[0], name: x[1], g: x[2], no: x[3], sn: x[4], hand: x[5], q: x[6], kind: mkind(x[4]) }));
    const cnt = {}; R.forEach(r => { if (r.sn) cnt[r.sn] = (cnt[r.sn] || 0) + 1; });
    const fsn = F.sn.trim().toUpperCase(), fno = F.no.trim();
    const L = R.filter(r => (!F.grp || F.grp.split(',').includes(r.g)) && (!F.who || r.name === F.who) && (!fno || r.no.includes(fno)) && (!fsn || r.sn.toUpperCase().includes(fsn)) && (!F.term || [r.name, r.no, r.sn, r.g].some(v => String(v || '').toLowerCase().includes(F.term.toLowerCase()))) && (!r.sn || F.k[r.kind]));
    const sum = k => L.filter(r => !k || r.kind === k).reduce((a, r) => a + r.q, 0);
    const old = L.filter(r => !r.sn), dup = L.filter(r => r.sn && cnt[r.sn] > 1);
    const names = [...new Set(R.map(r => r.name))].sort();
    const range = d => { const t = S.today; if (d === 'w') { const x = new Date(t + 'T00:00:00'), k = (x.getDay() + 6) % 7; return [C.addDays(t, -k), t]; } if (d === 'p') { const p = curPeriod(); return p ? [p.start, t] : [t, t]; } return [C.addDays(t, d), C.addDays(t, d)]; };
    const tile = (l, v, cls, sub) => `<div class="mft ${cls || ''}"><span>${l}</span><b>${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
    let body = '';
    if (F.mode === 'list') {
      const rows = L.slice().sort((a, b) => b.d.localeCompare(a.d) || a.name.localeCompare(b.name) || a.no.localeCompare(b.no) || a.sn.localeCompare(b.sn));
      body = `<table class="list mft2"><thead><tr><th class="num">No</th><th>제조자</th><th>그룹</th><th>제조번호</th><th>S/N</th><th class="num">수량</th><th class="l">구분</th><th>입력일</th><th>방식</th></tr></thead><tbody>${rows.length ? rows.map((r, i) => `<tr class="${r.sn && cnt[r.sn] > 1 ? 'dupr' : ''}"><td class="num muted">${rows.length - i}</td><td><b class="pclk" data-pc="${esc(r.name)}" data-date="${r.d}">${esc(r.name)}</b></td><td>${gdot(r.g)}</td><td>${esc(r.no)}</td><td class="snc">${r.sn ? esc(r.sn) : '<span class="mfo">S/N 없음 (예전 입력)</span>'}${r.sn && cnt[r.sn] > 1 ? ' <span class="mfb dup">🔁 중복 ' + cnt[r.sn] + '번</span>' : ''}</td><td class="num">${r.q}</td><td>${r.kind ? `<span class="mfk ${r.kind === '아이웍스' ? 'a' : r.kind === '추천조립' ? 'b' : ''}">${r.kind} 제조</span>` : '-'}</td><td>${mdl(r.d)}</td><td>${!r.sn ? '-' : r.hand ? '<span class="mfb hand">손입력</span>' : '<span class="muted">스캔</span>'}</td></tr>`).join('') : '<tr><td colspan="9" class="muted" style="padding:28px;text-align:center">이 기간에 입력된 제조 라벨이 없습니다</td></tr>'}</tbody></table>`;
    } else {
      const G = {}; L.forEach(r => { const g = G[r.no] = G[r.no] || { no: r.no, q: 0, ppl: {}, sn: [], hand: 0, kind: r.kind, d: r.d }; g.q += r.q; g.ppl[r.name] = (g.ppl[r.name] || 0) + r.q; if (r.sn) g.sn.push(r.sn); if (r.hand) g.hand++; if (r.d > g.d) g.d = r.d; if (!g.kind) g.kind = r.kind; });
      const gl = Object.values(G).sort((a, b) => b.d.localeCompare(a.d) || b.q - a.q);
      const gap = g => { const sf = g.sn.map(x => +x.split('_').pop()).filter(n => !isNaN(n)).sort((a, b) => a - b); if (sf.length < 2) return []; const pre = g.sn[0].replace(/_[^_]*$/, ''), set = new Set(sf), out = []; if (sf[sf.length - 1] - sf[0] > 300) return []; for (let n = sf[0]; n <= sf[sf.length - 1]; n++) if (!set.has(n)) out.push(n); return out.map(n => pre + '_' + n); };
      body = `<table class="list mft2"><thead><tr><th>제조번호</th><th class="l">구분</th><th class="num">대수</th><th>인원별</th><th>S/N 범위</th><th>빈 번호 (범위 안 미입력)</th><th class="num">손입력</th><th>마지막 입력</th></tr></thead><tbody>${gl.length ? gl.map(g => { const gp = gap(g); return `<tr><td><b>${esc(g.no)}</b></td><td>${g.kind ? `<span class="mfk ${g.kind === '아이웍스' ? 'a' : g.kind === '추천조립' ? 'b' : ''}">${g.kind}</span>` : '<span class="mfo">S/N 없음</span>'}</td><td class="num"><b>${g.q}</b></td><td>${Object.entries(g.ppl).sort((a, b) => b[1] - a[1]).map(([n, q]) => `${esc(n)} <b>${q}</b>`).join(' · ')}</td><td class="snc">${esc(C.snRange(g.sn) || '-')}</td><td class="snc">${gp.length ? `<span class="mfb miss" title="${esc(gp.join(', '))}">${gp.length}개</span> ${esc(gp.slice(0, 4).map(x => x.split('_').pop()).join(', '))}${gp.length > 4 ? ' …' : ''}` : '<span class="muted">없음</span>'}</td><td class="num">${g.hand || ''}</td><td>${mdl(g.d)}</td></tr>`; }).join('') : '<tr><td colspan="8" class="muted" style="padding:28px;text-align:center">이 기간에 입력된 제조 라벨이 없습니다</td></tr>'}</tbody></table>`;
    }
    main.innerHTML = pageHead('제조 내역', `<span class="muted" style="font-size:13px">${S.me.role === '관리자' ? '전체 그룹' : '담당 그룹 (' + esc((S.me.mg || []).join(', ')) + ')'} · 업무데이터에 찍은 제조 라벨</span>`) + `<div class="pgb">
      <div class="card mff">
        <div class="r"><b>날짜</b><input type="date" id="mfF" value="${F.from}"> ~ <input type="date" id="mfT" value="${F.to}">
          <span class="seg">${[[0, '오늘'], [-1, '어제'], ['w', '이번 주'], ['p', '이번 달']].map(([k, t]) => `<button data-rg="${k}" class="${range(k)[0] === F.from && range(k)[1] === F.to ? 'on' : ''}">${t}</button>`).join('')}</span>
          <button class="primary" id="mfGo">검색</button></div>
        <div class="r"><b>제조자</b><select id="mfW"><option value="">전체</option>${names.map(n => `<option ${n === F.who ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
          <b>제조번호</b><input id="mfN" value="${esc(F.no)}" placeholder="일부만 써도 됨" style="width:130px">
          <b>S/N</b><input id="mfS" value="${esc(F.sn)}" placeholder="일부만 써도 됨" style="width:150px">
          ${['아이웍스', '추천조립', '기타'].map(k => `<label class="ck"><input type="checkbox" data-k="${k}" ${F.k[k] ? 'checked' : ''}> ${k}</label>`).join('')}</div>
      </div>
      <div class="mfts">${tile('합계', sum() + '<small>대</small>', 'tot')}${tile('아이웍스', sum('아이웍스') + '<small>대</small>', 'a')}${tile('추천조립', sum('추천조립') + '<small>대</small>', 'b')}${sum('기타') ? tile('기타', sum('기타') + '<small>대</small>') : ''}
        ${tile('손입력', L.filter(r => r.hand).length + '<small>대</small>', L.some(r => r.hand) ? 'hand' : '', '키보드로 친 S/N')}${tile('중복', new Set(dup.map(r => r.sn)).size + '<small>개</small>', dup.length ? 'dup' : '', '같은 S/N 2번 이상')}${old.length ? tile('S/N 없음', old.reduce((a, r) => a + r.q, 0) + '<small>대</small>', 'old', '예전 숫자만 입력') : ''}
        <span style="flex:1"></span><button class="mfcmpb" id="mfCmp">📋 관리툴 대조</button></div>
      ${F.cmp ? mfgCmpHtml(F.cmp) : ''}
      <div class="card" style="padding:0;overflow:auto">
        <div class="mfh"><span class="seg"><button data-md="list" class="${F.mode === 'list' ? 'on' : ''}">S/N 목록</button><button data-md="group" class="${F.mode === 'group' ? 'on' : ''}">제조번호별</button></span><span class="muted">${L.length}줄 · ${esc(mdl(F.data.from))} ~ ${esc(mdl(F.data.to))}</span></div>
        ${body}</div></div>`;
    const setF = () => { F.who = $('#mfW').value; F.no = $('#mfN').value; F.sn = $('#mfS').value; };
    $('#mfGo').onclick = () => { const a = $('#mfF').value, b = $('#mfT').value; if (!a || !b || a > b) return toast('날짜를 확인하세요', true); setF(); F.from = a; F.to = b; renderMfg(true); };
    $$('[data-rg]', main).forEach(b => (b.onclick = () => { const [a, c] = range(b.dataset.rg === 'w' || b.dataset.rg === 'p' ? b.dataset.rg : +b.dataset.rg); setF(); F.from = a; F.to = c; renderMfg(true); }));
    $('#mfW').onchange = () => { setF(); renderMfg(); };
    [['#mfN'], ['#mfS']].forEach(([id]) => { const el = $(id); el.onkeydown = e => { if (e.key === 'Enter') { setF(); renderMfg().then(() => { const x = $(id); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }); } }; el.onchange = () => { setF(); renderMfg(); }; });
    $$('.mff [data-k]', main).forEach(c => (c.onchange = () => { F.k[c.dataset.k] = c.checked ? 1 : 0; setF(); renderMfg(); }));
    $$('[data-md]', main).forEach(b => (b.onclick = () => { F.mode = b.dataset.md; setF(); renderMfg(); }));
    if (window.CZFilterV4) {
      const mfGroups = [...new Set(R.map(r => r.g).filter(Boolean))].sort((a,b) => C.GROUP_LIST.indexOf(a)-C.GROUP_LIST.indexOf(b));
      const bar = window.CZFilterV4.mount($('.pgb', main), {
        id: 'mfg', modes: ['당일','주간','월간'], mode: F.queryMode || '당일',
        label: F.from === F.to ? F.from : F.from + ' ~ ' + F.to,
        groups: [{ label:'전체 그룹',value:''},...mfGroups.map(g => ({label:g,value:g}))], selected: F.grp||'',
        todayLabel:'오늘',onToday: () => { F.from = F.to = S.today; F.queryMode = '당일'; renderMfg(true); },
        range:{type:'date',from:F.from,to:F.to,note:'원하는 시작일~종료일 전체 제조 내역을 검색합니다.'},
        onStep: step => { const span = Math.round((new Date(F.to) - new Date(F.from))/86400000)+1;
          const a=C.addDays(F.from,span*step),b=C.addDays(F.to,span*step); if (b>S.today) return toast('미래 날짜는 조회할 수 없습니다',true);
          setF();F.from=a;F.to=b;renderMfg(true); },
        onMode: m => {setF();const [a,b]=m==='주간'?range('w'):m==='월간'?range('p'):[S.today,S.today]; F.from=a;F.to=b;F.queryMode=m;renderMfg(true);},
        onRange:(a,b)=>{setF();F.from=a;F.to=b;F.queryMode='기간 지정';renderMfg(true);},
        onGroup:g=>{setF();F.grp=window.CZFilterV4.toggle(F.grp,g).join(',');renderMfg();},
        onSearch:()=>{setF();const q=$('#czfMfKeyword');if(q)F.term=q.value.trim();renderMfg(true);},
        onReset:()=>{F.from=S.today;F.to=S.today;F.queryMode='당일';F.grp='';F.who='';F.no='';F.sn='';F.term='';F.k={아이웍스:1,추천조립:1,기타:1};F.details=false;renderMfg(true);},
        onDetail:(on,detail)=>{F.details=on; const original=$('.mff',main); if(original)original.classList.toggle('czf-expanded',on); if(on){detail.innerHTML='<label class="muted">전체 검색 <input id="czfMfKeyword" placeholder="제조번호 / S/N / 이름" style="margin-left:8px;width:230px" value="'+esc(F.term||'')+'"></label>';const inp=$('#czfMfKeyword');if(inp)inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();F.term=inp.value.trim();setF();renderMfg(true);}};}},
        onError:e=>toast(e.message,true)
      });
      if(F.details){const detail=bar.querySelector('[data-czf-detail]');if(detail)detail.click();}
    }
    $('#mfCmp').onclick = () => mfgCmpOpen();
    $$('[data-cf]', main).forEach(b => (b.onclick = () => { F.cmp.f = F.cmp.f === b.dataset.cf ? '' : b.dataset.cf; renderMfg(); }));
    const cx = $('#mfCx'); if (cx) cx.onclick = () => { F.cmp = null; renderMfg(); };
  }
  // 관리툴 [제조 내역 조회] 표를 드래그 → 복사 → 붙여넣기 : 제조자 · 제조번호 · S/N 을 읽음
  function mfgParsePaste(txt) {
    const T = String(txt || '').split(/[\t\r\n]+/).map(x => x.trim()).filter(Boolean), out = [], seen = new Set();
    T.forEach((t, i) => {
      let sn = '', no = '', name = '';
      const q = C.parseMfg(t);
      if (q) { sn = q.sn; no = q.no; }
      else if (/^\S+_\d{4,}$/.test(t) && !/^\d{4}-\d{2}/.test(t)) { sn = t; if (/^\d{5,}$/.test(T[i - 1] || '')) { no = T[i - 1]; if (/^[가-힣]{2,5}$/.test(T[i - 2] || '')) name = T[i - 2]; } }
      if (!sn || seen.has(sn)) return; seen.add(sn); out.push({ sn, no, name });
    });
    return out;
  }
  function mfgCmpOpen() {
    const F = S.mf;
    modal(`<h3>관리툴 대조</h3>
      <div class="mfhelp">① 관리툴 <b>[제조 내역 조회]</b>에서 <b>같은 날짜</b>로 검색<br>② 표를 마우스로 드래그해서 선택 → <b>Ctrl+C</b><br>③ 아래 칸을 누르고 <b>Ctrl+V</b> → [대조하기]<br><span class="muted">날짜 : ${esc(F.data.from)} ~ ${esc(F.data.to)} · 여러 쪽이면 이어서 붙여넣어도 됩니다</span></div>
      <textarea id="mfTx" class="mftx" placeholder="여기에 붙여넣기 (Ctrl+V)"></textarea><div class="muted" id="mfTi" style="margin-top:6px;font-size:12.5px">읽은 S/N 0개</div>
      <div class="acts"><button data-c>취소</button><button class="primary" data-ok>대조하기</button></div>`, (bg, close) => {
      const ta = $('#mfTx', bg), info = () => { const P = mfgParsePaste(ta.value), wn = P.filter(x => x.name).length; $('#mfTi', bg).textContent = '읽은 S/N ' + P.length + '개' + (P.length ? ' · 제조자 이름 ' + wn + '개' : ''); };
      ta.oninput = info; ta.focus();
      $('[data-c]', bg).onclick = close;
      $('[data-ok]', bg).onclick = async () => {
        const P = mfgParsePaste(ta.value); if (!P.length) return toast('S/N을 찾지 못했습니다 — 관리툴 표를 복사해서 붙여넣으세요', true);
        const b = $('[data-ok]', bg); b.disabled = true; b.textContent = '대조 중…';
        try { const r = await api('mfgList', { from: F.data.from, to: F.data.to, sns: P.map(x => x.sn) }); F.data = r; F.cmp = mfgCompare(P, r); close(); renderMfg(); }
        catch (e) { toast(e.message, true); b.disabled = false; b.textContent = '대조하기'; }
      };
    }, 'mfm');
  }
  function mfgCompare(P, r) {
    const mine = new Set(r.names.map(nrm)), byS = {}, inP = new Set(P.map(x => x.sn)), out = [];
    r.found.forEach(([sn, d, name, no]) => (byS[sn] = byS[sn] || []).push({ d, name, no }));
    let skip = 0;
    P.forEach(p => {
      const f = byS[p.sn] || [];
      if (p.name && !mine.has(nrm(p.name)) && !f.some(x => mine.has(nrm(x.name)))) { skip++; return; }   // 매니저 : 다른 그룹 사람 줄은 빼고
      const st = f.length > 1 ? 'dup' : !f.length ? 'miss' : p.name && nrm(p.name) !== nrm(f[0].name) ? 'who' : 'ok';
      out.push({ st, sn: p.sn, no: p.no || (f[0] || {}).no || '', tool: p.name, got: f.map(x => x.name + ' ' + mdl(x.d)).join(', ') });
    });
    r.rows.forEach(x => { if (x[4] && !inP.has(x[4])) out.push({ st: 'none', sn: x[4], no: x[3], tool: '', got: x[1] + ' ' + mdl(x[0]) }); });
    return { list: out, skip, n: P.length, f: '' };
  }
  function mfgCmpHtml(c) {
    const M = { ok: ['✅', '일치', 'ok'], miss: ['⚠️', '업무데이터 미입력', 'miss'], none: ['❌', '관리툴에 없음', 'none'], who: ['👤', '제조자 다름', 'who'], dup: ['🔁', '중복 입력', 'dup'] };
    const n = k => c.list.filter(x => x.st === k).length, bad = c.list.filter(x => x.st !== 'ok'), show = (c.f ? c.list.filter(x => x.st === c.f) : bad);
    return `<div class="card mfcmp"><div class="mfh"><b>관리툴 대조 결과</b><span class="muted">관리툴 S/N ${c.n}개${c.skip ? ` · 다른 그룹 ${c.skip}개 제외` : ''}</span><span style="flex:1"></span><button id="mfCx">결과 닫기</button></div>
      <div class="mfcs">${Object.keys(M).map(k => `<button data-cf="${k}" class="mfc ${M[k][2]} ${c.f === k ? 'on' : ''}">${M[k][0]} ${M[k][1]} <b>${n(k)}</b></button>`).join('')}</div>
      <div class="muted" style="font-size:12.5px;margin:2px 0 8px">❌ = 업무데이터엔 있는데 붙여넣은 관리툴 표엔 없음 (날짜 범위가 다르면 생길 수 있음 · 같은 날짜로 비교) · 👤 = 관리툴 제조자와 입력한 사람이 다름</div>
      ${show.length ? `<div style="max-height:360px;overflow:auto"><table class="list"><thead><tr><th>결과</th><th>S/N</th><th>제조번호</th><th>관리툴 제조자</th><th>업무데이터 입력</th></tr></thead><tbody>${show.map(x => `<tr><td><span class="mfc ${M[x.st][2]}">${M[x.st][0]} ${M[x.st][1]}</span></td><td class="snc">${esc(x.sn)}</td><td>${esc(x.no)}</td><td>${esc(x.tool || '-')}</td><td>${esc(x.got || '-')}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="mfallok">✅ 모두 일치합니다</div>'}</div>`;
  }

  // 관리자 설정 : 고르기 화면 (인원 현황/관리 · 기간 · 백업 · 설정 · 통계)
  function renderAdminHub() {
    const main = $('#main'), cp = curPeriod();
    main.innerHTML = pageHead('관리자 설정', '<span class="muted" style="font-size:14px">' + (isAdm0() ? (isRO() ? '보기 전용' : '할 일을 고르세요') : '받은 권한만 보입니다') + '</span>') + `<div class="pgb"><div class="hub">
      ${can('people') ? `<button class="hubc p" data-go="people"><span class="go">›</span><div class="ic">${IC.ppl}</div><h2>인원 현황 / 관리</h2>
        <p>인원 추가 · 수정 · 퇴사 처리<br>조직도 · 그룹 · 직책 · 계정 권한 · 임시 비밀번호</p><div class="st" id="hbp"><span>불러오는 중…</span></div></button>` : ''}
      ${canSetPage() ? `<button class="hubc s" data-go="settings"><span class="go">›</span><div class="ic">${IC.gear}</div><h2>운영 설정</h2>
        <p>월 기간 열기 · 마감 · 항목별 분<br>월 백업 · 지운 자료 보관함 · 자동 백업 열쇠</p><div class="st" id="hbs"><span>${cp ? esc(ymLabel(cp.ym)) + ' ' + (cp.status === '진행' ? '진행중' : esc(cp.status)) : '기간 없음'}</span></div></button>` : ''}
      ${can('stats') ? `<button class="hubc t" data-go="stats"><span class="go">›</span><div class="ic">${IC.chart}</div><h2>통계</h2>
        <p>조립 수량 · 평균 환산 · 그룹 비교 · 업무 종류 비중<br>근태 · 연차 · 인원별 순위 (주 · 월 · 분기 · 연간)</p><div class="st"><span>그래프로 한눈에</span><span>그룹 · 기간 고르기</span></div></button>` : ''}
      ${isAdm0() && !isRO() ? `<button class="hubc t" data-go="goal"><span class="go">›</span><div class="ic">${IC.chart}</div><h2>목표</h2>
        <p>팀 목표 · 달성 기준 (달성 % · 주의 %)<br>귀속월마다 · 안 바꾸면 다음 달로 이어짐</p><div class="st"><span>${(() => { const g = goalOf((cp || {}).ym); return '팀 목표 ' + (g.team ? f1d(g.team) : '-') + ' · 달성 ' + g.ok + '% · 주의 ' + g.warn + '%'; })()}</span></div></button>` : ''}</div></div>`;
    const tk = S.token;
    if (can('people')) api('people').then(P => { if (tk !== S.token || S.view !== 'admin' || !$('#hbp')) return; S._ppl = P; const reg = P.rows.filter(x => x.acct).length;
      $('#hbp').innerHTML = `<span>명단 ${P.rows.length}명</span><span>등록 ${reg}</span><span>미등록 ${P.rows.length - reg}</span>`; }).catch(() => { if ($('#hbp')) $('#hbp').innerHTML = ''; });
    if (isAdm0()) api('autoBkKey').then(r => { if (S.view !== 'admin' || !$('#hbs')) return;
      $('#hbs').insertAdjacentHTML('beforeend', `<span>자동 백업 ${r.on ? '켜짐' + (r.last ? ' · ' + esc(r.last.slice(5, 16)) : '') : '<b class="t-lo">꺼짐</b>'}</span>`); }).catch(() => { });
  }


  // ---- v34.29 : 토요 수당근무 — 토요근무 명단 밖 추가 근무자는 대체휴무가 없어 근무일에 넣지 않고 실적만 총량에 더함 (토요 가산 유지 · 12월 귀속월부터)
  async function satPayModal(done) {
    const P = curPeriod(); if (!P) return;
    const from = P.start < '2026-12-01' ? '2026-12-01' : P.start, to = S.today;
    let R; try { R = await api('satPay', { op: 'list', from, to }); } catch (e) { return toast(e.message, true); }
    const md = d => +d.slice(5, 7) + '/' + +d.slice(8) + '(' + C.WD[new Date(d + 'T00:00:00').getDay()] + ')';
    let changed = false;
    const set = async (name, date, on) => { await api('satPay', { op: 'set', name, date, on }); changed = true; S._mcache = {}; S.pc = {}; S.stCache = {}; S._gm = {}; R = await api('satPay', { op: 'list', from, to }); };
    const GO = C.GROUP_LIST || [], gi = g => { const k = GO.indexOf(g); return k < 0 ? 99 : k; };
    const gtab = (list, cols, row) => {   // v35.26 : 날짜별 → 그룹(조직도 순) → 이름
      if (!list.length) return '';
      const byD = {}; list.forEach(x => (byD[x.d] = byD[x.d] || []).push(x));
      return Object.keys(byD).sort().reverse().map(d => { const byG = {}; byD[d].forEach(x => (byG[x.g || '기타'] = byG[x.g || '기타'] || []).push(x));
        return `<tr class="spd"><td colspan="${cols}">${md(d)} <small>${byD[d].length}명</small></td></tr>` + Object.keys(byG).sort((a, b) => gi(a) - gi(b)).map(g => `<tr class="bfmt-g" style="--gc:${gcol(g)}"><td colspan="${cols}"><i></i>${esc(g)} <small>${byG[g].length}명</small></td></tr>` + byG[g].sort((a, b) => a.n.localeCompare(b.n)).map(row).join('')).join(''); }).join('');
    };
    modal('<div id="spbody" class="spbody"></div>', (bg, close) => {
      const draw = () => {
        const pay = R.pay || [], cand = (R.cand || []).filter(c => !pay.some(x => x[0] === c.name && x[1] === c.date));
        $('#spbody', bg).innerHTML = `<h3>토요 수당근무 <small class="muted">${ymLabel(P.ym)}</small></h3>
          <div class="muted" style="font-size:12.5px;line-height:1.6;margin-bottom:10px">토요근무 명단에 없는데 일한 사람입니다. 수당근무로 확인하면 그날은 <b>근무일에 넣지 않고 실적만 월 총량에 더합니다</b> (토요 가산 25% 유지).</div>
          <b>확인 필요 ${cand.length}명</b> <small class="muted">토요일에 일했는데 토요근무 명단에 없는 사람 · 수당근무가 맞으면 [수당근무]</small>
          <table class="bfmt sptb"><thead><tr><th>이름</th><th>실적</th><th></th></tr></thead><tbody>${gtab(cand.map((c, i) => ({ d: c.date, g: c.group, n: c.name, i, e: c.e2 })), 3, x => `<tr><td>${esc(x.n)}</td><td>${f2(x.e)}</td><td><button class="sm primary" data-ok="${x.i}">수당근무</button></td></tr>`) || '<tr><td colspan="3" class="mu" style="padding:14px">확인할 사람이 없습니다</td></tr>'}</tbody></table>
          <button type="button" class="sptg" id="sptg">${S._spOpen ? '▾' : '▸'} 수당근무로 확인됨 ${pay.length}명 <small>(지난 기록 · 잘못 등록했을 때 취소)</small></button>
          <table class="bfmt sptb"${S._spOpen ? '' : ' hidden'}><thead><tr><th>이름</th><th>확인</th><th></th></tr></thead><tbody>${gtab(pay.map((x, i) => ({ d: x[1], g: x[4], n: x[0], i, by: (x[2] || '').replace(' 확정', '') + ' · ' + (x[3] || '').slice(5, 10) })), 3, x => `<tr><td>${esc(x.n)}</td><td class="mu">${esc(x.by)}</td><td><button class="sm" data-no="${x.i}">취소</button></td></tr>`) || '<tr><td colspan="3" class="mu" style="padding:14px">없음</td></tr>'}</tbody></table>
          <div class="row" style="gap:8px;flex-wrap:wrap"><input type="date" id="spd" style="width:auto" min="${from}" max="${to}"><input id="spn" placeholder="이름 직접 추가" style="width:150px"><button id="spadd">＋ 직접 추가</button></div>
          <div class="acts"><button data-n>닫기</button></div>`;
        const run = async (f) => { try { await f(); draw(); } catch (e) { toast(e.message, true); } };
        $$('[data-ok]', bg).forEach(b => (b.onclick = () => run(() => set(cand[+b.dataset.ok].name, cand[+b.dataset.ok].date, true))));
        $$('[data-no]', bg).forEach(b => (b.onclick = () => run(() => set(pay[+b.dataset.no][0], pay[+b.dataset.no][1], false))));
        $('#sptg', bg).onclick = () => { S._spOpen = !S._spOpen; draw(); };   // v35.30 : 확인됨 명단은 기본 접기
        $('#spadd', bg).onclick = () => run(async () => { const d = $('#spd', bg).value, n = $('#spn', bg).value.trim(); if (!d || !n) throw new Error('날짜와 이름을 입력하세요'); if (new Date(d + 'T00:00:00').getDay() !== 6) throw new Error('토요일만 등록할 수 있습니다'); await set(n, d, true); });
        $('[data-n]', bg).onclick = () => { close(); if (changed && done) done(); };
      };
      draw();
    });
  }
  // ---- v28.72 : 휴일근무일 (일요일 자동 + 관리자 등록) — 10월 귀속월부터 근무일 수에 넣지 않고 실적만 총량에 더함
  const HW_YM = '2026-10';
  const hwFrom = () => { const p = (S.periods || []).filter(x => x.ym >= HW_YM && x.start).sort((a, b) => (a.ym < b.ym ? -1 : 1))[0]; return p ? p.start : HW_YM + '-01'; };   // 10월 귀속월 시작일
  function hwApply(list) { if (list) S.hw = list; C.setHW(S.hw || [], hwFrom()); S._mcache = {}; S.pc = {}; S.stCache = {}; }
  function hwCard(box) {
    let L = (S.hw || []).map(x => ({ d: x.d, n: x.n || '' })).sort((a, b) => (a.d < b.d ? -1 : 1)); const from = hwFrom();
    const draw = () => {
      box.innerHTML = `<div class="card scard gset" style="margin-top:16px"><div class="sct"><b>휴일근무일</b><span>연휴 중 임시 출근 · 단축근무 날 — 그날은 <b>근무일 수에 넣지 않고 실적만 월 총량에 더합니다</b> (토요 가산 없음) · 일요일은 자동 · ${dLabel(from)}(10월 귀속월)부터 적용</span></div>
        <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px"><input type="date" id="hwd" style="width:auto"><input id="hwn" placeholder="메모 (예: 추석 연휴 마지막날 단축 출근)" maxlength="40" style="flex:1;min-width:220px"><button id="hwadd">＋ 추가</button></div>
        <table class="list"><thead><tr><th>날짜</th><th>메모</th><th></th></tr></thead><tbody>${L.map((x, i) => `<tr><td>${dLabel(x.d)}${x.d < from ? ' <small class="t-lo">적용 전 날짜</small>' : ''}</td><td class="l">${esc(x.n || '')}</td><td><button class="sm" data-hx="${i}">빼기</button></td></tr>`).join('') || '<tr><td colspan="3" class="muted" style="padding:16px">등록한 날짜가 없습니다 (일요일은 등록하지 않아도 자동 적용)</td></tr>'}</tbody></table>
        <div class="row" style="margin-top:12px;gap:8px"><span class="muted" style="flex:1" id="hwmsg">저장 전에 [영향 미리보기]로 평가평균이 바뀌는 사람을 확인할 수 있습니다</span><button id="hwpv">영향 미리보기</button><button class="primary" id="hwsave">저장</button></div><div id="hwres"></div></div>`;
      $('#hwadd', box).onclick = () => { const d = $('#hwd', box).value, n = $('#hwn', box).value.trim(); if (!d) return toast('날짜를 고르세요', true); if (L.some(x => x.d === d)) return toast('이미 있는 날짜입니다', true); if (mgDow(d) === 0) return toast('일요일은 자동 적용이라 등록하지 않아도 됩니다', true); L.push({ d, n }); L.sort((a, b) => (a.d < b.d ? -1 : 1)); draw(); };
      $$('[data-hx]', box).forEach(b => (b.onclick = () => { L.splice(+b.dataset.hx, 1); draw(); }));
      $('#hwpv', box).onclick = () => hwPreview(L, $('#hwres', box));
      $('#hwsave', box).onclick = async () => {
        if (!(await confirmBox(`휴일근무일 <b>${L.length}</b>개를 저장합니다.<br>그날 일한 사람의 평가평균 · 달성일 · 엑셀 통계가 바로 다시 계산됩니다.`, '저장'))) return;
        try { const r = await api('goalSave', { op: 'hw', hw: L }); hwApply(r.hw || []); toast('휴일근무일을 저장했습니다'); hwCard(box); } catch (e) { toast(e.message, true); }
      };
    };
    draw();
  }
  async function hwPreview(L, el) {
    const P = curPeriod(); if (!P) return; el.innerHTML = '<div class="muted" style="padding:10px">계산 중…</div>';
    let r; try { r = await api('listUsers', { ym: P.ym }); } catch (e) { el.innerHTML = `<div class="warn">${esc(e.message)}</div>`; return; }
    const calc = (list, from) => { C.setHW(list, from || hwFrom()); const o = {}; (r.users || []).forEach(u => { if (!u.items || !u.items.length) return; const its = adjOn(P.ym) ? adjItems(u.name, u.items) : u.items, m = C.calcMonth(its, 0, minsYm(P.ym)); o[u.id] = { n: u.name, g: u.group, f7: m.f7, ev: m.ev, hw: m.hw }; }); return o; };
    const A = calc([], '9999-12-31'), B = calc(L); C.setHW(S.hw || [], hwFrom());
    const ch = Object.keys(B).map(k => ({ ...B[k], a: A[k] ? A[k].f7 : null, aev: A[k] ? A[k].ev : 0 })).filter(x => x.a == null || Math.abs(x.f7 - x.a) > 0.005 || x.ev !== x.aev).sort((a, b) => (b.f7 - b.a) - (a.f7 - a.a));
    el.innerHTML = `<div class="sct" style="margin-top:14px"><b>${ymLabel(P.ym)} 미리보기</b><span>휴일근무 적용 전 → 적용 후 (일요일 + 지금 목록) · 바뀌는 사람 ${ch.length}명</span></div>` + (ch.length ? `<table class="list"><thead><tr><th>이름</th><th>그룹</th><th>평가 일수</th><th>평가평균</th><th>차이</th></tr></thead><tbody>${ch.map(x => `<tr><td>${esc(x.n)}</td><td>${gdot(x.g)}</td><td>${x.aev} → <b>${x.ev}</b>${x.hw ? ` <small class="muted">(휴일 ${x.hw})</small>` : ''}</td><td>${x.a == null ? '-' : f2(x.a)} → <b>${f2(x.f7)}</b></td><td class="${x.f7 - x.a >= 0 ? 'c1' : 't-lo'}">${x.f7 - x.a >= 0 ? '+' : ''}${f2(x.f7 - x.a)}</td></tr>`).join('')}</tbody></table>` : '<div class="muted" style="padding:10px">바뀌는 사람이 없습니다</div>');
  }
  // ---- v28.51 : 관리자 설정 → 목표 (팀 목표 · 달성 기준) · 관리자만
  function goalYms() { const s = new Set(S.periods.map(p => p.ym).concat((S.goals || []).map(g => g.ym))); const last = Array.from(s).sort().pop() || S.today.slice(0, 7); s.add(nextYmOf(last)); return Array.from(s).sort().reverse(); }
  function renderGoal(ym0) {
    const main = $('#main'), yms = goalYms(), ym = ym0 || S.goalYm || (curPeriod() || {}).ym || yms[0]; S.goalYm = ym;
    const g = goalOf(ym), own = (S.goals || []).find(x => x.ym === ym), prev = goalOf(prevYmOf(ym));
    main.innerHTML = admHead('목표', 'goal') + `<div class="pgb"><div class="card scard gset">
      <div class="sct"><b>팀 목표 · 달성 기준</b><span>관리자만 수정 · 고른 귀속월부터 적용 · 안 바꾸면 다음 달로 이어짐 · 지난달 기록은 그대로</span></div>
      <div class="row" style="gap:8px;margin-bottom:14px"><label class="muted">귀속월</label><select id="gym">${yms.map(y => `<option value="${y}" ${y === ym ? 'selected' : ''}>${ymLabel(y)}</option>`).join('')}</select>
        <span class="muted">${own ? '이 달에 정한 값 (' + esc(own.by || '') + ' · ' + esc((own.at || '').slice(0, 16)) + ')' : g.ym ? ymLabel(g.ym) + ' 값이 이어지는 중' : '아직 정한 적 없음 (기본 90 / 80%)'}</span></div>
      <div class="gfrm">
        <div class="gf"><label>팀 목표</label><input id="gteam" type="number" step="0.1" min="0" max="100" value="${g.team || ''}" placeholder="없음"><small>지난달 ${prev.team ? f1d(prev.team) : '-'} · 비우면 팀 목표 없음</small></div>
        <div class="gf"><label><i class="sq r-hi"></i>달성</label><span><input id="gok" type="number" step="1" min="1" max="200" value="${g.ok}"> % 이상</span><small>90.0% 이상만 달성 (89.9%는 주의)</small></div>
        <div class="gf"><label><i class="sq r-mid"></i>주의</label><span><input id="gwarn" type="number" step="1" min="1" max="199" value="${g.warn}"> % 이상</span><small>그 아래 = <b class="t-lo">노력</b></small></div>
      </div>
      <div class="row" style="margin-top:14px"><span class="muted" style="flex:1">팀 목표를 바꿔도 사람들의 개인 목표는 바뀌지 않습니다 · '팀 목표' 기준 화면과 팀 달성률에만 쓰입니다</span><button class="primary" id="gsave">${ymLabel(ym)} 저장</button></div>
      ${(S.goals || []).length ? `<table class="list" style="margin-top:16px"><thead><tr><th>정한 달</th><th class="num">팀 목표</th><th class="num">달성 %</th><th class="num">주의 %</th><th>정한 사람</th></tr></thead><tbody>${S.goals.slice().reverse().map(x => `<tr><td>${ymLabel(x.ym)}부터</td><td class="num">${x.team ? f1d(+x.team) : '-'}</td><td class="num">${x.ok}</td><td class="num">${x.warn}</td><td class="muted">${esc(x.by || '')} · ${esc((x.at || '').slice(0, 16))}</td></tr>`).join('')}</tbody></table>` : ''}
    </div></div>`;
    $('.pgb', main).insertAdjacentHTML('beforeend', '<div id="hwbox"></div>'); hwCard($('#hwbox'));
    if (isAdm0()) { $('.pgb', main).insertAdjacentHTML('beforeend', '<div class="card scard gset" style="margin-top:16px"><div class="sct"><b>토요 수당근무</b><span>토요근무 명단 밖 추가 근무자 — 근무일에 넣지 않고 실적만 총량에 더함 (토요 가산 유지 · 12월 귀속월부터)</span></div><div class="row"><button class="primary" id="spopen">수당근무 확인 · 수정</button></div></div>'); $('#spopen').onclick = () => satPayModal(() => renderGoal($('#gym') ? $('#gym').value : undefined)); }
    $('#gym').onchange = e => renderGoal(e.target.value);
    $('#gsave').onclick = async () => {
      const team = $('#gteam').value.trim(), ok = +$('#gok').value, warn = +$('#gwarn').value;
      if (team && !(+team > 0 && +team <= 100)) return toast('팀 목표 값을 확인하세요', true);
      if (!(ok > 0 && warn > 0 && warn < ok && ok <= 200)) return toast('주의 % 는 달성 % 보다 작아야 합니다', true);
      if (!(await confirmBox(`<b>${ymLabel(ym)}</b>부터 적용합니다.<br>팀 목표 <b>${team || '없음'}</b> · 달성 <b>${ok}%</b> 이상 · 주의 <b>${warn}%</b> 이상`, '저장'))) return;
      const b = $('#gsave'); b.disabled = true;
      try { const r = await api('goalSave', { ym, team: team || '', ok, warn }); S.goals = r.goals || []; S.pc = {}; toast(ymLabel(ym) + ' 목표 · 기준을 저장했습니다'); renderGoal(ym); }
      catch (e) { toast(e.message, true); b.disabled = false; }
    };
  }
  // ---- v28.51 : 업무 → 개인 목표 (관리자 · 매니저 자기 그룹) — 그룹별 표 · 한꺼번에 채우기 · 저장
  async function renderPTarget(ym0) {
    const main = $('#main'), yms = S.periods.map(p => p.ym).sort().reverse(), ym = ym0 || S.ptYm || (curPeriod() || {}).ym || yms[0]; S.ptYm = ym;
    main.innerHTML = pageHead('개인 목표', dailyTabs('ptarget')) + '<div class="pgb" id="ptb"><div class="muted" style="padding:30px">불러오는 중…</div></div>';
    bindDailyTabs();
    if (!ym) { $('#ptb').innerHTML = '<div class="warn">아직 월 기간이 없습니다.</div>'; return; }
    const tk = S.token, idx = yms.indexOf(ym), back = [1, 2, 3].map(k => yms[idx + k]).filter(Boolean);
    const get = async y => { const k = 'M|' + y; S._mcache = S._mcache || {}; if (S._mcache[k] && y !== ym) return S._mcache[k]; const r = await api('listUsers', { ym: y }); S._mcache[k] = r; return r; };
    let r, B = [];
    try { [r, ...B] = await Promise.all([get(ym)].concat(back.map(y => get(y).catch(() => null)))); } catch (e) { $('#ptb').innerHTML = '<div class="warn">' + esc(e.message) + '</div>'; return; }
    if (tk !== S.token || S.view !== 'ptarget') return;
    const prevYm = back[0], g = goalOf(ym), P = {};
    // 최근 3개월 실제 평균 (그 달 평가평균의 평균, 입력 있는 달만) · 지난달 목표
    B.forEach((x, i) => x && x.users.forEach(u => { const o = P[u.id] = P[u.id] || { s: 0, n: 0, prev: null }; if (u.items.length) { o.s += C.calcMonth(u.items, 0, minsYm(back[i])).f7; o.n++; } if (i === 0) o.prev = +u.target || 0; }));
    const users = r.users.filter(u => u.group !== '팀장').sort((a, b) => userKey(a, r.groups).localeCompare(userKey(b, r.groups)));
    const T = {}; users.forEach(u => (T[u.id] = +u.target || 0));
    const groups = Array.from(new Set(users.map(u => u.group)));
    const ch = () => users.filter(u => (+T[u.id] || 0) !== (+u.target || 0));
    const draw = () => {
      const nt = users.filter(u => u.role === '일반' && !T[u.id]).length, c = ch().length;
      $('#ptb').innerHTML = `<div class="card ptbar"><div class="row" style="gap:8px;flex-wrap:wrap">
          <label class="muted">귀속월</label><select id="pym">${yms.map(y => `<option value="${y}" ${y === ym ? 'selected' : ''}>${ymLabel(y)}</option>`).join('')}</select>
          <span class="muted">팀 목표 <b>${g.team ? f1d(g.team) : '-'}</b> · 달성 ${g.ok}% · 주의 ${g.warn}% ${isAdm() ? '<button class="sm" id="pgoal">관리자 설정 → 목표</button>' : ''}</span>
          <span style="flex:1"></span>${prevYm ? `<button id="pcopy">지난달(${ymLabel(prevYm)}) 목표 그대로</button>` : ''}</div>
        <div class="row ptfill" style="gap:8px;margin-top:10px"><b>한꺼번에</b><select id="pg"><option value="">전체 그룹</option>${groups.map(x => `<option>${esc(x)}</option>`).join('')}</select> 일반 인원을
          <select id="pv"><option value="">목표 선택</option>${C.TARGETS.map(t => `<option>${t}</option>`).join('')}</select>(으)로 <button id="pfill">표에 채우기</button>
          <label class="muted"><input type="checkbox" id="pall"> 이미 정한 사람도 바꾸기</label></div></div>
        <div class="ptgrid">${groups.map(gr => { const L = users.filter(u => u.group === gr), set = L.filter(u => T[u.id]), av = set.length ? set.reduce((a, u) => a + T[u.id], 0) / set.length : null;
          return `<div class="card ptg" style="--gc:${gcol(gr)}"><div class="ptgh"><b>${gdot(gr)}</b><span class="muted">${L.length}명 · 목표 평균 ${f1d(av)}</span></div>
          <table class="list"><thead><tr><th>이름</th><th class="num" title="최근 3개월 평가평균의 평균 (입력 있는 달만)">최근 3개월 평균</th><th class="num">${prevYm ? ymLabel(prevYm).replace(/^\d+년 /, '') : '지난달'}</th><th class="num">${ymLabel(ym).replace(/^\d+년 /, '')} 목표</th><th>팀 목표 대비</th></tr></thead><tbody>
          ${L.map(u => { const o = P[u.id] || {}, v = T[u.id], d = v && g.team ? Math.round((v - g.team) * 10) / 10 : null, chg = v !== (+u.target || 0);
            return `<tr data-pu="${u.id}" class="${chg ? 'ptchg' : ''}${!v && u.role === '일반' ? ' ptnone' : ''}"><td><b>${esc(u.name)}</b>${u.role !== '일반' ? ` <span class="rtag">${esc(u.role)}</span>` : ''}</td>
              <td class="num">${o.n ? f1d(o.s / o.n) : '<span class="muted">-</span>'}</td><td class="num muted">${o.prev ? o.prev : '-'}</td>
              <td class="num"><select class="ptv"><option value="">${v ? '-' : '미설정'}</option>${targetChoices(v).map(t => `<option ${t === +v ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
              <td>${d == null ? '<span class="muted">-</span>' : d > 0 ? `<b class="t-hi">▲ +${d}</b>` : d < 0 ? `<b class="t-lo">▼ ${d}</b>` : '<span class="muted">= 같음</span>'}</td></tr>`; }).join('')}</tbody></table></div>`; }).join('')}</div>
        <div class="card ptfoot"><span class="muted">${c ? `<b>고친 칸 ${c}개</b> · ` : ''}일반 인원 미설정 ${nt}명 · 안 바꾸면 지난달 목표가 이어집니다</span><span style="flex:1"></span><button id="pundo" ${c ? '' : 'disabled'}>되돌리기</button><button class="primary" id="psave" ${c ? '' : 'disabled'}>개인 목표 저장${c ? ' (' + c + '명)' : ''}</button></div>`;
      $('#pym').onchange = async e => { if (ch().length && !(await confirmBox('저장하지 않은 칸이 있습니다. 다른 달로 옮길까요?', '옮기기'))) { e.target.value = ym; return; } renderPTarget(e.target.value); };
      if ($('#pgoal')) $('#pgoal').onclick = () => go('goal');
      $$('select.ptv').forEach(s => (s.onchange = () => { T[s.closest('tr').dataset.pu] = +s.value || 0; draw(); }));
      $('#pfill').onclick = () => { const v = +$('#pv').value, gr = $('#pg').value, all = $('#pall').checked; if (!v) return toast('목표를 고르세요', true);
        let n = 0; users.forEach(u => { if (u.role !== '일반' || (gr && u.group !== gr) || (!all && T[u.id])) return; T[u.id] = v; n++; }); toast(n ? n + '명 칸을 채웠습니다 · [저장]을 눌러야 반영' : '채울 사람이 없습니다 (이미 정한 사람은 건너뜀)', !n); draw(); };
      if ($('#pcopy')) $('#pcopy').onclick = () => { let n = 0; users.forEach(u => { const p = (P[u.id] || {}).prev; if (p && T[u.id] !== p) { T[u.id] = p; n++; } }); toast(n ? n + '명 칸을 지난달 값으로 · [저장]을 눌러야 반영' : '바꿀 칸이 없습니다', !n); draw(); };
      $('#pundo').onclick = () => { users.forEach(u => (T[u.id] = +u.target || 0)); draw(); };
      $('#psave').onclick = async () => {
        const L = ch(); if (!L.length) return;
        if (!(await confirmBox(`${ymLabel(ym)} 개인 목표 <b>${L.length}명</b>을 저장합니다.`, '저장'))) return;
        const b = $('#psave'); b.disabled = true; let ok = 0; const bad = [];
        for (let i = 0; i < L.length; i += 6) await Promise.all(L.slice(i, i + 6).map(u => api('setTarget', { userId: u.id, ym, target: T[u.id] || 0 }).then(() => { u.target = T[u.id] || 0; ok++; dropPc(u.id); }).catch(e => bad.push(u.name + ' (' + e.message + ')'))));
        S._mcache = {}; toast(bad.length ? ok + '명 저장 · 실패 ' + bad.length + '명 : ' + bad.slice(0, 3).join(', ') : ok + '명 목표를 저장했습니다', !!bad.length); draw();
      };
    };
    draw();
  }
  const IMP_T = '여러 명의 기존 개인 엑셀을 한꺼번에 (파일 이름으로 인원 찾기)', IMP_B = '<button id="bimp">📥 여러 명 엑셀 가져오기</button>';   // v37.68 : 백업 화면 안으로 (백업 권한이 없으면 예전처럼 따로 메뉴)
  function renderSettings(sec) {
    const main = $('#main'), me = S.me;
    sec = sec || (isSetView(S.view) && S.view !== 'settings' ? S.view : (SET_SECS().find(x => x[2]) || ['setperiod'])[0]);
    const T = (SET_SECS().find(x => x[0] === sec) || [, '운영 설정'])[1], on = k => k === sec;
    main.innerHTML = admHead(T, sec, isAdm0() ? '' : '<span class="muted">받은 권한만</span>') + `<div class="pgb"><div class="sgrid sgrid1">
      ${me.period && on('setperiod') ? `<section class="card scard"><div class="sct"><b>월 기간 · 마감</b><span>귀속월 열기 · 마감 · 기간 수정</span></div>${periodBody()}</section>` : ''}
      <div class="scol">
      ${me.period && on('setrates') ? `<section class="card scard"><div class="sct"><b>항목별 분 · 설명</b><span>귀속월마다 적용 · 항목 이름은 못 바꿈</span></div>
        <div class="row"><span class="muted" style="flex:1">${(S.rates || []).length ? '설정된 달 : ' + S.rates.map(r => ymLabel(r.ym)).join(', ') : '지금은 기본값(원본 엑셀)으로 계산 중'}</span><button class="primary" id="prt">항목별 분 · 설명 열기</button></div></section>` : ''}
      ${isRO() || !on('setimport') ? '' : `<section class="card scard"><div class="sct"><b>예전 엑셀 가져오기</b><span>${IMP_T}</span></div>
        <div class="row"><span class="muted" style="flex:1">처음 옮길 때만 쓰는 기능</span>${IMP_B}</div></section>`}
      </div>
      ${can('hr') && on('setbackup') ? `<section class="card scard" style="grid-column:1/-1"><div class="sct"><b>월 백업 · 오래된 달 정리</b><span>한 달 자료를 파일 1개로 · 마감 후 받아 두세요</span></div>
        <div id="bkbox"><div class="muted">불러오는 중…</div></div>
        ${isAdm0() ? `<div class="set-t"><div><p><b>지운 자료 보관함</b><span class="muted">지우거나 바꾼 자료는 180일 동안 보관됩니다</span></p><button id="trashb">보관함 열기</button></div>
          <div><p><b>자동 백업</b><span class="muted" id="abst">자동 백업 (매일) : 확인 중…</span></p><button id="abkey">열쇠 관리</button></div></div>` : ''}
        <div class="pl-fs set-f">${isRO() ? '' : `<details class="pl-f"><summary>예전 엑셀 가져오기 <span>처음 옮길 때만</span></summary><div class="pl-fb"><div class="row"><span class="muted" style="flex:1">${IMP_T}</span>${IMP_B}</div></div></details>`}
        ${me.period && me.role === '관리자' ? '<details class="pl-f"><summary>시험 자료 지우기 <span>평소에는 쓰지 않음</span></summary><div class="pl-fb"><div class="row"><span class="muted" style="flex:1">운영 전 시험 데이터 삭제용 · <b>한 달만</b> = 그 귀속월의 일일 입력 · 근태 · 일일 현황만 (기간 · 목표 · 다른 달 그대로)</span><button class="danger" id="pmwipe">한 달 데이터만 지우기…</button><button class="danger" id="pwipe">데이터 전체 삭제…</button></div></div></details>' : ''}</div></section>` : ''}
      </div></div>`;
    if (me.period && on('setperiod')) bindPeriodPanel();
    if ($('#prt')) $('#prt').onclick = editRates;
    if ($('#bimp')) $('#bimp').onclick = async () => { try { if (!S._musers) S._musers = (await api('listUsers', ulistReq())).users || [];   /* v28.30 : 귀속월 없이 부르면 서버가 거절하던 것 */ } catch (e) { return toast(e.message, true); } bulkImport(); };
    if ($('#bkbox')) drawBackup();
    if ($('#trashb')) $('#trashb').onclick = trashModal;
    if ($('#abkey')) { $('#abkey').onclick = autoBkModal; autoBkStatus(); }
  }
  // ---- 인원 명단 (조직도) : 등록 허용 명단 ----
  const RS_COLS = [['name', '이름'], ['grp', '그룹'], ['title', '직책'], ['rank', '직급'], ['level', '레벨'], ['status', '상태'], ['job', '세부직무'], ['empno', '사번']];
  const RS_HEAD = { '이름': 'name', '직급': 'rank', '사번': 'empno', '그룹': 'grp', '직책': 'title', '레벨': 'level', '상태': 'status', '세부직무': 'job', '순번': 'seq' };
  let _xlsxP = null;
  const loadXLSX = () => window.XLSX ? Promise.resolve(window.XLSX) : (_xlsxP = _xlsxP || new Promise((ok, no) => {
    const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    sc.onload = () => ok(window.XLSX); sc.onerror = () => { _xlsxP = null; no(new Error('엑셀 도구를 못 불러왔습니다. 인터넷 확인 후 다시 하세요')); }; document.head.appendChild(sc);
  }));
  const normName = v => String(v == null ? '' : v).replace(/\s+/g, '');
  // 조직도 파일 → [{name, grp, ...}] : '조립팀' 시트(없으면 '이름' 머리글이 있는 첫 시트)
  async function readRosterFile(f) {
    const X = await loadXLSX();
    const wb = X.read(new Uint8Array(await f.arrayBuffer()), { type: 'array' });
    const names = wb.SheetNames.includes('조립팀') ? ['조립팀'].concat(wb.SheetNames.filter(n => n !== '조립팀')) : wb.SheetNames;
    for (const sn of names) {
      const aoa = X.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' });
      const hi = aoa.slice(0, 6).findIndex(r => r.some(v => String(v).trim() === '이름'));
      if (hi < 0) continue;
      const col = {}; aoa[hi].forEach((v, i) => { const k = RS_HEAD[String(v).trim()]; if (k && col[k] === undefined) col[k] = i; });
      const rows = [], bad = [];
      aoa.slice(hi + 1).forEach((r, i) => {
        const raw = String(r[col.name] == null ? '' : r[col.name]).trim(); if (!raw) return;
        const o = {}; Object.keys(col).forEach(k => { const v = r[col[k]]; o[k] = v == null ? '' : String(v).trim(); });
        o.name = raw;
        if (!/^[가-힣A-Za-z0-9]{2,10}$/.test(normName(raw))) bad.push((hi + i + 2) + '행 "' + raw + '"'); else rows.push(o);
      });
      return { sheet: sn, rows, bad };
    }
    throw new Error("'이름' 머리글이 있는 시트를 찾지 못했습니다 (조직도 '조립팀' 시트)");
  }
  async function drawRoster() {
    const box = $('#rsbox'); if (!box) return;
    let r; try { r = await api('roster'); } catch (e) { box.innerHTML = '<div class="warn">' + esc(e.message) + '</div>'; return; }
    if (!document.body.contains(box)) return;
    S._roster = r;
    const reg = r.rows.filter(x => x.acct).length, diff = r.rows.filter(x => x.acct && x.acct.group !== x.grp).length;
    box.innerHTML = (r.rows.length ? `<div class="kv2" style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:10px">
        <span>명단 <b>${r.rows.length}</b>명</span><span>등록 <b>${reg}</b></span><span>아직 등록 안 함 <b>${r.rows.length - reg}</b></span>
        <span>명단 외 계정 <b class="${r.extra.length ? 't-lo' : ''}">${r.extra.length}</b></span>${diff ? `<span>계정 그룹 ≠ 명단 <b>${diff}</b></span>` : ''}</div>`
        : '<div class="warn" style="margin-bottom:10px">명단이 비어 아무도 [처음 등록]을 못 합니다. 조직도 파일을 올려 주세요.</div>') + `
      <div class="row" style="gap:8px;flex-wrap:wrap"><span class="muted" style="flex:1">${r.at ? '마지막 변경 ' + esc(r.at.slice(5, 16)) : ''}</span>
        <button id="rsview" ${r.rows.length || r.extra.length ? '' : 'disabled'}>명단 보기 · 고치기</button>
        <label class="btn-file"><input type="file" id="rsfile" accept=".xlsm,.xlsx,.xls" hidden><span>조직도 파일 올리기…</span></label></div>`;
    $('#rsview').onclick = () => rosterModal();
    if ($('#rsfile')) $('#rsfile').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      let p; try { p = await readRosterFile(f); } catch (err) { return toast('읽기 실패 : ' + err.message, true); }
      if (!p.rows.length) return toast('명단에 이름이 없습니다', true);
      rosterPreview(p, r);
    };
  }
  function rosterPreview(p, cur) {
    const old = {}; cur.rows.forEach(x => (old[x.name] = x));
    const seen = {}, dup = [];
    p.rows.forEach(x => { const k = normName(x.name); if (seen[k]) dup.push(x.name); seen[k] = 1; });
    const add = p.rows.filter(x => !old[normName(x.name)]);
    const gone = cur.rows.filter(x => !seen[x.name]);
    const chg = p.rows.filter(x => { const o = old[normName(x.name)]; return o && RS_COLS.some(([k]) => k !== 'name' && String(o[k] || '') !== String(x[k] || '')); });
    const GL = cur.groups, badG = p.rows.filter(x => !GL.includes(x.grp));
    const acctDiff = p.rows.filter(x => { const o = old[normName(x.name)]; return o && o.acct && o.acct.group !== x.grp && GL.includes(x.grp); });
    const goneAcct = gone.filter(x => x.acct);
    const li = (arr, f) => arr.length ? '<div class="muted" style="margin:2px 0 8px 10px;line-height:1.6">' + arr.slice(0, 40).map(f).join(', ') + (arr.length > 40 ? ' 외 ' + (arr.length - 40) + '명' : '') + '</div>' : '';
    modal(`<h3>조직도 명단 적용 — '${esc(p.sheet)}' 시트 ${p.rows.length}명</h3>
      <div style="max-height:56vh;overflow:auto;line-height:1.6">
        ${dup.length ? `<div class="warn">같은 이름이 두 번 있습니다 : ${esc(dup.join(', '))} — 파일을 고친 뒤 다시 올려 주세요.</div>` : ''}
        ${p.bad.length ? `<div class="warn">이름 형식이 맞지 않아 뺀 행 : ${esc(p.bad.join(', '))}</div>` : ''}
        <div>새로 추가 <b>${add.length}</b>명</div>${li(add, x => esc(x.name) + ' <small>' + esc(x.grp) + '</small>')}
        <div>정보 바뀜 <b>${chg.length}</b>명</div>${li(chg, x => { const o = old[normName(x.name)]; return esc(x.name) + (o.grp !== x.grp ? ' <small>' + esc(o.grp) + '→' + esc(x.grp) + '</small>' : ''); })}
        <div>명단에서 빠짐 = 퇴사 처리 <b>${gone.length}</b>명 <span class="muted">(새 등록 막힘 · 토요 명단 · 월말데이터에서 빠짐 · 계정 · 기록은 그대로)</span></div>${li(gone, x => esc(x.name) + (x.acct ? ' <small>계정 있음</small>' : ''))}
        ${badG.length ? `<div class="warn">그룹을 알 수 없는 인원 ${badG.length}명 (${esc(badG.slice(0, 10).map(x => x.name + ':' + (x.grp || '빈칸')).join(', '))}) — 이 사람들은 [처음 등록]이 안 됩니다.</div>` : ''}
        ${acctDiff.length ? `<div class="note">이미 등록된 계정 중 그룹이 명단과 다른 사람 ${acctDiff.length}명 : ${esc(acctDiff.map(x => x.name + '(계정 ' + old[normName(x.name)].acct.group + ' → 명단 ' + x.grp + ')').join(', '))}<br>계정 그룹은 자동으로 안 바뀝니다. [인원 관리]에서 고치세요.</div>` : ''}
        ${goneAcct.length ? `<div class="note">명단에서 빠지는 ${goneAcct.length}명은 계정이 있어 로그인됩니다. 퇴사자는 [명단 보기 · 고치기]의 "명단 외 계정"에서 정리하세요.</div>` : ''}
      </div>
      ${dup.length ? '<div class="acts"><button data-c>닫기</button></div>' : `<div class="muted" style="margin-top:8px">명단을 이 파일로 바꿉니다. 계속하려면 <b>적용</b>이라고 입력하세요.</div>
      <div class="fld" style="margin-top:6px"><input id="cf" placeholder="여기에 직접 입력"></div><div class="acts"><button data-c>취소</button><button class="primary" data-s>적용</button></div>`}`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      const sb = $('[data-s]', bg); if (!sb) return;
      sb.onclick = async () => {
        if (sb.disabled) return; sb.disabled = true;
        try { await api('rosterSave', { mode: 'replace', confirm: $('#cf', bg).value.trim(), rows: p.rows }); close(); toast('명단 ' + p.rows.length + '명을 적용했습니다'); if (S.view === 'people') renderPeople(); else drawRoster(); }
        catch (e) { toast(e.message, true); sb.disabled = false; }
      };
    }, 'wide');
  }
  function rosterModal() {
    let q = '';
    modal(`<div class="dhd"><div><h3>인원 명단 (조직도)</h3><span class="muted">여기 있는 이름만 [처음 등록] 가능 (예: 홍길동2)</span></div><button data-n>닫기</button></div>
      <div class="row" style="gap:8px;margin:8px 0"><input id="rsq" placeholder="이름 · 그룹 검색" style="flex:1"><select id="rsf"><option value="">전체</option><option value="y">등록함</option><option value="n">아직 등록 안 함</option></select><button class="primary" id="rsadd">+ 한 명 추가</button></div>
      <div id="rsbody" style="max-height:62vh;overflow:auto"></div>`, (bg, close) => {
      $$('[data-n]', bg).forEach(x => (x.onclick = () => { close(); drawRoster(); }));
      const draw = () => {
        const r = S._roster, k = normName(q);
        const fv = ($('#rsf', bg) || {}).value || '';
        const rows = r.rows.filter(x => (!k || x.name.includes(k) || (x.grp || '').includes(k)) && (!fv || (fv === 'y') === !!x.acct));
        $('#rsbody', bg).innerHTML = `<table class="list rstbl"><thead><tr>${RS_COLS.map(c => `<th>${c[1]}</th>`).join('')}<th>계정</th><th></th></tr></thead><tbody>
          ${rows.map(x => `<tr><td><b>${esc(x.disp || x.name)}</b></td>${RS_COLS.slice(1).map(([c]) => `<td${c === 'grp' && !r.groups.includes(x.grp) ? ' class="t-lo"' : ''}>${esc(x[c] || '')}</td>`).join('')}
            <td>${x.acct ? '등록됨' + (x.acct.group !== x.grp ? ` <small class="t-lo">(계정 ${esc(x.acct.group)})</small>` : '') + (x.acct.role !== '일반' ? ` <small>${esc(x.acct.role)}</small>` : '') : '<span class="muted">미등록</span>'}</td>
            <td style="white-space:nowrap"><button data-e="${esc(x.name)}">수정</button> <button class="danger" data-d="${esc(x.name)}">빼기</button></td></tr>`).join('') || `<tr><td colspan="${RS_COLS.length + 2}" class="muted">없음</td></tr>`}
          </tbody></table>
          <h4 style="margin:18px 0 6px">명단 외 계정 <span class="muted">${r.extra.length}개 · 조직도에 없는 이름의 계정 (테스트·중복·퇴사)</span></h4>
          <table class="list"><thead><tr><th>이름</th><th>그룹</th><th>권한</th><th class="num">입력일수</th><th>마지막 입력</th><th></th></tr></thead><tbody>
          ${r.extra.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.group)}</td><td>${esc(u.role)}</td><td class="num">${u.days}</td><td>${esc(u.last || '-')}</td>
            <td style="white-space:nowrap">${isAdm0() && !isRO() ? `<button data-rn="${esc(u.id)}">이름 바꾸기</button>${u.role === '일반' ? ` <button class="danger" data-ud="${esc(u.id)}">계정 삭제</button>` : ''}` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">없음</td></tr>'}
          </tbody></table>`;
        $$('[data-e]', bg).forEach(b => (b.onclick = () => rosterEdit(r.rows.find(x => x.name === b.dataset.e), draw)));
        $$('[data-d]', bg).forEach(b => (b.onclick = async () => {
          const x = r.rows.find(y => y.name === b.dataset.d);
          if (!(await confirmBox('<b>' + esc(x.name) + '</b>을(를) 명단에서 뺄까요?<br><span class="muted">새로 등록할 수 없게 됩니다.' + (x.acct ? ' 이미 있는 계정과 기록은 그대로입니다.' : '') + '</span>', '빼기'))) return;
          try { S._roster = await api('rosterSave', { mode: 'del', name: x.name }); toast(x.name + ' 명단에서 뺌'); draw(); } catch (e) { toast(e.message, true); }
        }));
        $$('[data-rn]', bg).forEach(b => (b.onclick = () => {
          const u = r.extra.find(y => y.id === b.dataset.rn);
          modal(`<h3>${esc(u.name)} 이름 바꾸기</h3><div class="fld"><label>새 이름</label><input id="nn" value="${esc(u.name)}" autocomplete="off"></div>
            <div class="note">같은 이름 계정이 있으면 못 바꿉니다. 중복이면 기록 확인 후 삭제하세요.</div>
            <div class="acts"><button data-c>취소</button><button class="primary" data-s>바꾸기</button></div>`, (bg2, close2) => {
            $('[data-c]', bg2).onclick = close2;
            $('[data-s]', bg2).onclick = async () => {
              try { const x = await api('renameUser', { userId: u.id, name: $('#nn', bg2).value }); close2(); toast(u.name + ' → ' + x.name); S._mcache = {}; S._roster = await api('roster'); draw(); } catch (e) { toast(e.message, true); }
            };
          });
        }));
        $$('[data-ud]', bg).forEach(b => (b.onclick = async () => {
          const u = r.extra.find(y => y.id === b.dataset.ud);
          if (!(await confirmBox('<b>' + esc(u.name) + '</b> (' + esc(u.group) + ') 계정을 삭제할까요?<br><span class="muted">입력한 모든 달의 데이터·목표도 지워지며 되돌릴 수 없습니다.</span>' + (u.days ? '<br><b style="color:var(--red)">입력한 데이터 ' + u.days + '일이 있습니다.</b>' : ''), '삭제'))) return;
          try { const x = await api('deleteUser', { userId: u.id }); toast(u.name + ' 삭제 (데이터 ' + x.rows + '일)'); S._mcache = {}; S._roster = await api('roster'); draw(); } catch (e) { toast(e.message, true); }
        }));
      };
      $('#rsq', bg).oninput = e => { q = e.target.value; draw(); };
      $('#rsf', bg).onchange = () => draw();
      $('#rsadd', bg).onclick = () => rosterEdit(null, draw);
      draw();
    }, 'wide');
  }
  function rosterEdit(x, after) {
    const GL = S._roster.groups, v = x || {};
    modal(`<h3>${x ? esc(x.disp || x.name) + ' 수정' : '명단에 한 명 추가'}</h3>
      <div class="fld"><label>이름 (관리툴 이름 그대로)</label><input id="rf_name" value="${esc(v.disp || v.name || '')}" autocomplete="off"></div>
      <div class="fld"><label>그룹</label><select id="rf_grp">${(GL.includes(v.grp) || !v.grp ? GL : [v.grp].concat(GL)).map(g => `<option ${g === v.grp ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></div>
      <div class="row" style="gap:8px">${[['title', '직책'], ['rank', '직급'], ['level', '레벨']].map(([k, l]) => `<div class="fld" style="flex:1"><label>${l}</label><input id="rf_${k}" value="${esc(v[k] || '')}"></div>`).join('')}</div>
      <div class="row" style="gap:8px">${[['status', '상태'], ['job', '세부직무'], ['empno', '사번']].map(([k, l]) => `<div class="fld" style="flex:1"><label>${l}</label><input id="rf_${k}" value="${esc(v[k] || '')}"></div>`).join('')}</div>
      ${x && x.acct ? '<div class="note">계정 이름은 안 바뀝니다. [인원 관리]에서 따로 바꾸세요.</div>' : ''}
      <div class="acts"><button data-c>취소</button><button class="primary" data-s>저장</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $('[data-s]', bg).onclick = async () => {
        const row = {}; ['name', 'grp', 'title', 'rank', 'level', 'status', 'job', 'empno'].forEach(k => (row[k] = $('#rf_' + k, bg).value.trim()));
        try { S._roster = await api('rosterSave', { mode: 'put', old: x ? x.name : '', row }); close(); toast(row.name + ' 저장'); after(); } catch (e) { toast(e.message, true); }
      };
    });
  }
  // 자동 백업 (매주 · 비공개 GitHub 저장소) : 열쇠는 만들 때 한 번만 보임 · 서버엔 지문만
  async function autoBkStatus() {
    const el = $('#abst'); if (!el) return;
    try { const r = await api('autoBkKey');
      el.innerHTML = !r.on ? '자동 백업 (매일) : <b class="t-lo">꺼짐</b> · 열쇠를 GitHub 비공개 저장소에 넣으면 켜집니다'
        : '자동 백업 (매일) : <b>켜짐</b> · 마지막 자동 백업 ' + (r.last ? '<b>' + esc(r.last.slice(0, 16)) + '</b> (' + r.lastRows.toLocaleString() + '행)' + (Date.now() - new Date(r.last.replace(' ', 'T') + '+09:00') > 2 * 864e5 ? ' <b class="t-lo">· 2일 넘게 안 됨 → GitHub 확인</b>' : '') : '<span class="t-lo">아직 없음</span>');
    } catch (e) { el.textContent = '자동 백업 : ' + e.message; }
  }
  async function autoBkModal() {
    let r; try { r = await api('autoBkKey'); } catch (e) { return toast(e.message, true); }
    modal(`<h3>🔑 자동 백업 열쇠</h3><div style="line-height:1.7">
      매일 새벽 1시, 비공개 GitHub 저장소가 이 열쇠로 <b>전체 자료</b>를 받아 날짜별 파일로 쌓습니다.<br>
      이 열쇠로는 <b>읽기만</b> 됩니다 (고치기 · 지우기 · 로그인 불가). 비밀번호는 백업에 들어가지 않습니다.<br>
      ${r.on ? `지금 열쇠 : ${esc(r.made.slice(0, 16))} · ${esc(r.madeBy)} 만듦<br><b class="t-lo">새로 만들면 예전 열쇠는 바로 못 쓰게 됩니다</b> → GitHub 비밀값도 새 열쇠로 바꿔야 합니다.` : '아직 열쇠가 없습니다.'}
      <div id="about" style="margin-top:10px"></div></div>
      <div class="row" style="margin-top:14px;justify-content:flex-end">${r.on ? '<button class="danger" data-off>자동 백업 끄기</button>' : ''}<span style="flex:1"></span><button data-n>닫기</button><button class="primary" data-mk>${r.on ? '열쇠 새로 만들기' : '열쇠 만들기'}</button></div>`, (bg, close) => {
      $$('[data-n]', bg).forEach(b => (b.onclick = () => { close(); autoBkStatus(); }));
      const off = $('[data-off]', bg); if (off) off.onclick = async () => {
        if (!(await confirmBox('자동 백업 열쇠를 지웁니다. 다음부터 GitHub 자동 백업이 실패합니다.', '끄기'))) return;
        try { await api('autoBkKey', { op: 'off' }); toast('자동 백업을 껐습니다'); close(); autoBkStatus(); } catch (e) { toast(e.message, true); }
      };
      $('[data-mk]', bg).onclick = async () => {
        if (r.on && !(await confirmBox('새로 만들면 지금 GitHub의 열쇠는 못 씁니다. 계속할까요?', '새로 만들기'))) return;
        try { const x = await api('autoBkKey', { op: 'make' }); r.on = true;
          $('#about', bg).innerHTML = `<div class="card" style="padding:10px;background:var(--bg2,#f6f7f9)"><div class="muted" style="margin-bottom:6px">아래 열쇠를 복사해 GitHub 저장소 &gt; Settings &gt; Secrets and variables &gt; Actions 의 <b>BACKUP_KEY</b> 에 붙여 넣으세요. <b>이 창을 닫으면 다시 볼 수 없습니다.</b></div>
            <div class="row"><input id="abk" readonly value="${esc(x.key)}" style="flex:1;font-family:monospace;font-size:12px"><button class="primary" id="abcp">복사</button></div></div>`;
          $('[data-mk]', bg).remove(); if ($('[data-off]', bg)) $('[data-off]', bg).remove(); bg._lock = true;
          $('#abcp', bg).onclick = async () => { $('#abk', bg).select(); try { await navigator.clipboard.writeText(x.key); toast('복사했습니다'); } catch (e) { document.execCommand('copy'); toast('복사했습니다'); } };
        } catch (e) { toast(e.message, true); }
      };
    });
  }
  // 월 백업 : 가장 오래된 달은 [마감 + 백업 후 변경 없음]일 때만 지울 수 있음
  // 지운 자료 보관함 : 목록 · 파일로 받기 (복구가 필요하면 이 파일로)
  async function trashModal() {
    let r; try { r = await api('trash'); } catch (e) { return toast(e.message, true); }
    modal(`<div class="dhd"><div><h3>🗂 지운 자료 보관함</h3><span class="muted">최근 180일 · 되살리려면 [받기]로 파일을 받아 두세요</span></div><button data-n>닫기</button></div>
      <div style="max-height:60vh;overflow:auto;margin-top:8px"><table class="list"><thead><tr><th>언제</th><th>무엇</th><th>내용</th><th>누가</th><th class="num">크기</th><th></th></tr></thead><tbody>
      ${r.list.map(t => `<tr><td>${esc(t.at.slice(5, 16))}</td><td><b>${esc(t.kind)}</b></td><td>${esc(t.label)}</td><td>${esc(t.by)}</td><td class="num">${Math.max(1, Math.round(t.size / 1024))}KB</td><td><button class="sm" data-tg="${t.id}">받기</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted" style="padding:16px">없음</td></tr>'}
      </tbody></table></div>`, (bg, close) => {
      $$('[data-n]', bg).forEach(b => (b.onclick = close));
      $$('[data-tg]', bg).forEach(b => (b.onclick = async () => {
        try { const x = await api('trash', { id: b.dataset.tg }); const it = x.item;
          saveBlob(new Blob([JSON.stringify(it, null, 1)], { type: 'application/json' }), `보관함_${it.kind}_${it.at.slice(0, 10)}_${it.id}.json`); } catch (e) { toast(e.message, true); }
      }));
    }, 'wide');
  }
  async function drawBackup() {
    const box = $('#bkbox'); if (!box) return;
    let r; try { r = await api('bkList'); } catch (e) { box.innerHTML = '<div class="warn">' + esc(e.message) + '</div>'; return; }
    if (!document.body.contains(box)) return;                              // 기다리는 동안 다른 화면으로 옮김
    const st = x => [x.period ? '업무 ' + x.period : '', x.hr === null || x.hr === undefined ? '' : (x.hr ? '데이터 마감' : '월말데이터 진행'), x.lvClosed ? '연차 마감' : ''].filter(Boolean).join(' · ') || '-';
    box.innerHTML = `<div style="max-height:360px;overflow:auto;border:1px solid var(--line);border-radius:8px"><table class="list bktbl"><thead><tr><th>달</th><th>상태</th><th class="num">일일</th><th class="num">연차</th><th class="num">평가</th><th>마지막 백업</th><th></th></tr></thead><tbody>
      ${r.months.slice().reverse().map((x, i) => `<tr class="${i >= 3 && !x.changed && !x.oldest ? 'bkold' : ''}"><td><b>${ymLabel(x.ym)}</b>${x.oldest ? ' <span class="muted">(가장 오래됨)</span>' : ''}</td><td class="muted">${esc(st(x))}</td>
        <td class="num">${x.days}${x.imageCount ? ' <span class="muted">(증빙 이미지 있음 · 삭제 불가)</span>' : ''}</td><td class="num">${x.leaves}</td><td class="num">${x.hrRecs}</td>
        <td>${x.backupAt ? esc(x.backupAt.slice(5, 16)) + ' · ' + esc(x.backupBy) + (x.changed ? ' <b class="t-lo">· 바뀜 → 다시 백업</b>' : '') : '<span class="muted">없음</span>'}</td>
        <td><button data-bk="${x.ym}">⬇ 백업</button>${x.oldest && isAdm0() && !isRO() ? ` <button class="danger" data-bd="${x.ym}" ${x.canDelete ? '' : 'disabled title="12개월 지난 가장 오래된 달 · 마감 · 백업 후 변경 없음일 때만"'}>이 달 지우기</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">데이터가 없습니다</td></tr>'}
      </tbody></table></div>
      ${(() => { const n = r.months.filter((x, i, A) => { const j = A.length - 1 - i; return j >= 3 && !x.changed && !x.oldest; }).length; return n ? `<button class="sm fold-b" id="bkmore" data-n="${n}">${box.classList.contains('bkall') ? '접기 ▴' : '지난 달 ' + n + '개 보기 ▾'}</button>` : ''; })()}
      <div class="row" style="margin-top:10px"><span class="muted" style="flex:1">지우기는 <b>12개월이 지난</b> 가장 오래된 달이 마감·백업 후 변경 없을 때만 켜집니다. 월 백업에는 사고 증빙 이미지가 포함되지 않으며, 이미지가 있는 달은 삭제할 수 없습니다.</span>
        ${isAdm0() && !isRO() ? '<label class="btn-file"><input type="file" id="bkfile" accept=".json" hidden><span>백업 파일로 복원…</span></label>' : ''}</div>`;
    if ($('#bkmore', box)) $('#bkmore', box).onclick = e => { const on = box.classList.toggle('bkall'); e.target.textContent = on ? '접기 ▴' : '지난 달 ' + e.target.dataset.n + '개 보기 ▾'; };
    $$('[data-bk]', box).forEach(b => (b.onclick = async () => {
      const ym = b.dataset.bk; b.disabled = true;
      try {
        const x = await bkDownload(ym);
        toast(ymLabel(ym) + ' 백업을 받았습니다 (일일 ' + x.days.length + ' · 연차 ' + x.leaves.length + ' · 평가 ' + x.hrRec.length + ')'); drawBackup();
      } catch (e) { toast(e.message, true); b.disabled = false; }
    }));
    $$('[data-bd]', box).forEach(b => (b.onclick = () => modal(`<h3 style="color:var(--red)">${ymLabel(b.dataset.bd)} 지우기</h3>
      <div style="line-height:1.6">이 달의 <b>일일 입력 · 목표 · 기간 · 연차 · 토요근무 · 월말데이터 · 근태</b>가 서버에서 지워집니다.<br>백업 파일로만 되살릴 수 있습니다. 계속하려면 <b>삭제</b>라고 입력하세요.</div>
      <div class="fld" style="margin-top:10px"><input id="cf" placeholder="여기에 직접 입력"></div><div class="acts"><button data-c>취소</button><button class="danger" data-s>지우기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $('[data-s]', bg).onclick = async () => {
        try { const x = await api('bkDelete', { ym: b.dataset.bd, confirm: $('#cf', bg).value.trim() }); S.periods = x.periods; S._mcache = {}; S.pc = {}; close(); toast(ymLabel(x.deleted) + '을(를) 지웠습니다'); renderSettings(); }
        catch (e) { toast(e.message, true); }
      };
    })));
    if ($('#bkfile')) $('#bkfile').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      let data; try { data = JSON.parse(await f.text()); } catch (err) { return toast('백업 파일을 읽지 못했습니다', true); }
      if (!data || data.app !== '조립팀 업무데이터' || !data.ym) return toast('업무데이터 백업 파일이 아닙니다', true);
      modal(`<h3>${ymLabel(data.ym)} 복원</h3><div style="line-height:1.6">백업 시각 ${esc(data.at || '')}<br>일일 ${(data.days || []).length}건 · 연차 ${(data.leaves || []).length}건 · 평가 ${(data.hrRec || []).length}건을 되살립니다.<br>비어 있는(지운) 달에만 복원됩니다. 자료가 있으면 거절됩니다.<br>계속하려면 <b>복원</b>이라고 입력하세요.</div>
        <div class="fld" style="margin-top:10px"><input id="cf" placeholder="여기에 직접 입력"></div><div class="acts"><button data-c>취소</button><button class="primary" data-s>복원</button></div>`, (bg, close) => {
        $('[data-c]', bg).onclick = close;
        $('[data-s]', bg).onclick = async () => {
          try { const x = await api('bkRestore', { data, confirm: $('#cf', bg).value.trim() }); S.periods = x.periods; S._mcache = {}; S.pc = {}; close(); toast(`${ymLabel(x.ym)} 복원 : 일일 ${x.days}건${x.skipped ? ' (계정 없는 ' + x.skipped + '건 제외)' : ''} · 연차 ${x.leaves} · 평가 ${x.hr}`); renderSettings(); }
          catch (err) { toast(err.message, true); }
        };
      });
    };
  }
  // 시작일로 귀속월 짐작 : 15일 이후에 시작하면 다음 달 (예: 10/23 시작 → 11월)
  const ymForStart = st => { if (!st) return ''; const ym = st.slice(0, 7); return +st.slice(8, 10) >= 15 ? nextYmOf(ym) : ym; };
  const prevYmOf = ym => { let [y, m] = ym.split('-').map(Number); m--; if (m < 1) { m = 12; y--; } return y + '-' + C.pad(m); };
  const nextYmOf = ym => { let [y, m] = ym.split('-').map(Number); m++; if (m > 12) { m = 1; y++; } return y + '-' + C.pad(m); };
  const addDaysStr = (s, k) => C.addDays(s, k);
  function bindPeriodPanel() {
    const upd = r => { S.periods = r.periods; S.manageYm = null; S.mMode = 'month'; S._mcache = {}; S.pc = {}; renderSettings(); };
    const refreshAfterFail = async () => { try { const m = await api('me'); S.periods = m.periods; S.manageYm = null; renderSettings(); } catch (e) { } };
    const b = id => $('#' + id);
    if (b('popen')) {
      b('pst').onchange = () => { const g = ymForStart(b('pst').value); if (g && !S.periods.length) b('pym').value = g; };
      b('popen').onclick = async () => {
        const ym = b('pym').value, st = b('pst').value;
        if (!ym || !st) return toast('귀속월과 시작일을 넣으세요', true);
        const g = ymForStart(st);
        if (!(await confirmBox(`<b>${ymLabel(ym)}</b> 을(를) <b>${st}</b> 부터 시작합니다.` + (g && g !== ym ? `<br><b style="color:var(--red)">⚠ 시작일 기준이면 보통 ${ymLabel(g)} 입니다. 귀속월을 확인하세요.</b>` : ''), '시작'))) return;
        try { upd(await api('openPeriod', { ym, start: st })); toast('기간을 시작했습니다'); } catch (e) { toast(e.message, true); }
      };
    }
    if (b('pclose')) b('pclose').onclick = async () => {
      const ym = b('pym').value, st = b('pst').value, en = b('pen').value;
      if (!en) return toast('마감일을 선택하세요', true);
      if (!(await confirmBox(`<b>${ymLabel(ym)}</b> (${st} ~ ${en}) 을 마감합니다.<br>다음 달은 ${C.addDays(en, 1)} 부터 자동으로 시작됩니다.` +
        (en >= S.today ? `<br><b style="color:var(--red)">⚠ 마감일(${en}) 전입니다. 마감하면 ${en}까지 입력을 고칠 수 없습니다.</b>` : ''), '마감'))) return;
      try { upd(await api('closePeriod', { ym, start: st, end: en })); toast('마감했습니다'); } catch (e) { toast(e.message, true); }
    };
    if (b('pedit')) b('pedit').onclick = async () => {
      try { upd(await api('editOpen', { ym: b('pym').value, start: b('pst').value })); toast('수정했습니다'); } catch (e) { toast(e.message, true); }
    };
    if (b('pcancel')) b('pcancel').onclick = async () => {
      const lc = S.periods.filter(p => p.status === '마감').pop(), op = S.periods.find(p => p.status === '진행');
      if (!(await confirmBox(`가장 최근 마감(<b>${lc ? ymLabel(lc.ym) : ''}</b>)을 취소하고 다시 진행 상태로 돌립니다.` + (op ? `<br>그 뒤에 자동으로 열린 <b>${ymLabel(op.ym)}</b> 기간은 없어지고, 그 기간에 입력한 날짜는 ${lc ? ymLabel(lc.ym) : '이전 달'}로 합쳐집니다 (입력 자체는 지워지지 않음).` : ''), '마감 취소'))) return;
      try { upd(await api('cancelClose')); toast('마감을 취소했습니다'); } catch (e) { toast(e.message, true); }
    };
    if (b('ppadd')) {                                           // v28.31 : 지난 달 한꺼번에 (마감일 = 뒤 달 시작 전날)
      const PR = pastRows(), rows = () => $$('.ppast tbody tr');
      const calc = () => { let nextStart = PR.first.start, ok = 0;
        rows().forEach(tr => { const on = $('.ppc', tr).checked, st = $('.pps', tr).value, e = $('.ppe', tr);
          if (!on || !st) { e.textContent = '-'; e.className = 'ppe muted'; return; }
          const en = C.addDays(nextStart, -1); e.textContent = en; e.className = 'ppe' + (st > en ? ' pbad' : '');
          if (st <= en) ok++; nextStart = st; });
        b('ppadd').textContent = '체크한 달 추가 (' + ok + '개)'; return ok; };
      rows().forEach(tr => { $('.pps', tr).onchange = calc; $('.ppc', tr).onchange = calc; });
      b('ppall').onchange = e => { $$('.ppc').forEach(c => (c.checked = e.target.checked)); calc(); };
      calc();
      b('ppadd').onclick = async () => {
        const jobs = []; let nextStart = PR.first.start, bad = '';
        rows().forEach(tr => { if (!$('.ppc', tr).checked) return; const st = $('.pps', tr).value; if (!st) return; const en = C.addDays(nextStart, -1); if (st > en) bad = bad || ymLabel(tr.dataset.pym); jobs.push({ ym: tr.dataset.pym, start: st, end: en }); nextStart = st; });
        if (bad) return toast(bad + ' : 시작일이 마감일보다 뒤입니다', true);
        if (!jobs.length) return toast('시작일을 넣은 달이 없습니다', true);
        if (!(await confirmBox('지난 달 <b>' + jobs.length + '개</b>를 마감 상태로 추가합니다.<br>' + jobs.map(j => ymLabel(j.ym) + ' : ' + j.start + ' ~ ' + j.end).join('<br>'), '추가'))) return;
        let r = null, n = 0;
        for (const j of jobs) { try { r = await api('addPastPeriod', j); n++; } catch (e) { toast(ymLabel(j.ym) + ' : ' + e.message, true); break; } }
        if (r) { upd(r); toast('지난 달 ' + n + '개를 추가했습니다'); } else refreshAfterFail();
      };
    }
    if (b('pmwipe')) b('pmwipe').onclick = () => {           // v28.31 : 한 귀속월만
      const L = S.periods.slice().reverse(); if (!L.length) return toast('귀속월이 없습니다', true);
      const def = (curPeriod() || L[0]).ym;
      modal(`<h3 style="color:var(--red)">한 달 데이터만 지우기</h3>
      <div class="fld"><label>귀속월</label><select id="pmym">${L.map(p => `<option value="${p.ym}" ${p.ym === def ? 'selected' : ''}>${ymLabel(p.ym)} (${p.start} ~ ${p.end || '진행 중'})</option>`).join('')}</select></div>
      <div style="line-height:1.7"><b>지워지는 것</b> : 그 기간 모든 인원의 일일 입력 · 근태 기록 · 일일 현황(업무배정 · 특이사항 · 병가/경조 · 라인 총량) · 수정 요청<br><b>남는 것</b> : 귀속월 기간 · 월 목표 · 다른 달 · 계정 · 연차 · 월말데이터<br><span class="muted">지운 내용은 [지운 자료 보관함]에 남습니다.</span></div>
      <div class="fld" style="margin-top:10px"><label>확인 : 귀속월 <b id="pmcf"></b> 을(를) 그대로 입력</label><input id="pmin" placeholder="예) 2026-10" autocomplete="off"></div>
      <div class="acts"><button data-c>취소</button><button class="danger" data-s>지우기</button></div>`, (bg, close) => {
        const sh = () => ($('#pmcf', bg).textContent = $('#pmym', bg).value); sh(); $('#pmym', bg).onchange = sh;
        $('[data-c]', bg).onclick = close;
        $('[data-s]', bg).onclick = async () => {
          try { const r = await api('deletePeriodData', { ym: $('#pmym', bg).value, confirm: $('#pmin', bg).value.trim() }); close(); upd(r); toast('일일 ' + r.n + '건을 지웠습니다'); } catch (e) { toast(e.message, true); }
        };
      });
    };
    if (b('pwipe')) b('pwipe').onclick = () => modal(`<h3 style="color:var(--red)">데이터 전체 삭제</h3>
      <div style="line-height:1.6"><b>지워지는 것</b> : 모든 인원의 일일 입력 · 월 목표 · 월 기간 · 월말데이터 <u>근태</u> 기록<br><b>남는 것</b> : 계정 · 조직도 명단 · 연차·토요 · 월말데이터 점수·평가 기록<br>운영 전 시험 데이터 삭제용 <b>한 번만</b> 쓰세요.<br>되돌릴 수 없습니다. 계속하려면 <b>전체삭제</b> 라고 입력하세요.</div>
      <div class="fld" style="margin-top:10px"><input id="cf" placeholder="여기에 직접 입력"></div>
      <div class="acts"><button data-c>취소</button><button class="danger" data-s>삭제</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $('[data-s]', bg).onclick = async () => {
        try { upd(await api('deleteAllData', { confirm: $('#cf', bg).value })); close(); toast('전체 삭제했습니다'); } catch (e) { toast(e.message, true); }
      };
    });
  }

