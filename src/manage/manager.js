  // ================================================================ v28.59 : 매니저 관리
  const MGCFG0 = { cycle: 180, perDay: 2, days: [2, 3, 4], time: '16:00', step: 30, missAlert: true };   // v28.60 : 면담 기준 기본값 (반기 1회 · 하루 2명 · 화수목 16시부터 1명당 30분) — 팀장 · 관리자가 서버에 저장하면 모두 같은 기준
  const mgCfg = () => Object.assign({}, MGCFG0, (S.mgD && S.mgD.cfg) || {});
  const MGK = { e: ['교육', 'e'], m: ['면담', 'm'], p: ['개인', 'p'], w: ['업무', 'w'] };
  const PRI = { '긴급': 3, '중요': 2, '보통': 1 };
  const dGap = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
  const wkMon = d => { const w = new Date(d + 'T00:00:00').getDay(); return C.addDays(d, -((w + 6) % 7)); };
  const canMgr = () => !!(S.me && (S.me.role === '관리자' || S.me.role === '매니저') && !S.mgNo);   // v28.70 : 이사 계정 = 서버가 막음 (mgCan)
  const mgEnd = t => t.delayPlan && t.delayPlan > t.due ? t.delayPlan : t.due;
  const mgLate = t => t.status !== '완료' && mgEnd(t) < S.today;
  async function mgLoad(force) {
    if (!canMgr()) return null;
    if (S.mgD && !force) return S.mgD;
    try { S.mgD = await api('mgList'); } catch (e) { S.mgD = { err: e.message, tasks: [], logs: [], events: [], managers: [], me: { id: S.me.id } }; }
    mgBadge(); void mgAlertLoad(); return S.mgD;
  }
  const mgMine = () => { const D = S.mgD || {}; return { T: (D.tasks || []).filter(t => t.owner === S.me.id), E: (D.events || []).filter(e => e.owner === S.me.id) }; };
  const mgName = id => { const D = S.mgD || {}; const m = (D.managers || []).find(x => x.id === id); return m ? m.name : id === S.me.id ? S.me.name : '?'; };
  const mgLogs = id => ((S.mgD || {}).logs || []).filter(l => String(l.task) === String(id));
  // 이번 주 할 일 : 기한 초과 → 오늘 → 이번 주 (월~금, 금요일엔 다음 주 월요일까지)
  function mgWeek() {
    const td = S.today, mon = wkMon(td), w = new Date(td + 'T00:00:00').getDay(), end = w === 5 || w === 6 || w === 0 ? C.addDays(mon, 7) : C.addDays(mon, 4), { T, E } = mgMine(), L = [];
    T.filter(t => t.status !== '완료').forEach(t => { const k = mgEnd(t) < td ? 'late' : mgEnd(t) === td ? 'today' : mgEnd(t) <= end ? 'week' : ''; if (k) L.push({ k, type: 'w', id: t.id, title: t.title, date: mgEnd(t), time: '', pri: t.priority }); });
    E.filter(e => e.result === '예정').forEach(e => { const k = e.date < td ? 'late' : e.date === td ? 'today' : e.date <= end ? 'week' : ''; if (k) L.push({ k, type: e.kind, id: e.id, title: e.title + (e.people.length ? ' · ' + e.people.join(', ') : ''), date: e.date, time: e.time }); });
    const R = { late: 0, today: 1, week: 2 };
    return L.sort((a, b) => R[a.k] - R[b.k] || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) || String(a.time).localeCompare(String(b.time)));
  }

  // v28.60 : 전일 개인 목표 미달 인원 → 면담 · 피드백 기록 알림 (담당 그룹 · 피드백 면담을 남기면 사라짐)
  async function mgMiss(M) {
    if (!mgCfg().missAlert) return { day: '', L: [] };
    let day = ''; M.forEach(x => (x.u.items || []).forEach(it => { if (it.date < S.today && it.date > day) day = it.date; }));
    if (!day) return { day: '', L: [] };
    const ym = M.length ? M[0].ym : '', E = ((S.mgD || {}).events || []).filter(e => e.kind === 'm' && e.date >= day && e.result === '실시');
    const L = [];
    M.forEach(x => { const it = (x.u.items || []).find(i => i.date === day); const t = effT(x.u.target, ym); if (!it || !(t > 0)) return;
      const v = C.sumDay(it.sum, minsYm(ym)).f7; if (!(v > 1e-9) || lvOf(v, t, ym) === 'ok') return;
      const fb = E.find(e => e.people.includes(x.n)); L.push({ x, v, t, day, fb }); });
    return { day, L };
  }
  async function mgMissLoad() {
    if (S.me.role !== '매니저' && !(S.me.mg || []).length) { S.mgMiss = null; return; }
    try { const R = await mgMiss(await mgMembers(S.me.mg || [])); const ch = JSON.stringify((S.mgMiss || {}).L || []) !== JSON.stringify(R.L); S.mgMiss = R; mgBadge(); if (ch && S.view === 'mgr' && S.mgv && S.mgv.tab === 'home') drawMgr(); } catch (e) { }
  }
  const mgMissTodo = () => ((S.mgMiss && S.mgMiss.L) || []).filter(r => !r.fb);
  function mgMissFb(r) { mgEvent(null, { kind: 'm', title: '목표 미달 피드백', people: [r.x.name], result: '실시', date: S.today, detail: `${dLabel(r.day)} 평가평균 ${f2(r.v)} / 목표 ${r.t} (${pct(r.v / r.t)})\n원인 : \n피드백 : ` }); }
  function mgBadge() {          // v28.70 : 떠 있는 '이번 주 할 일' 탭 대신 왼쪽 메뉴 숫자 = 처리 필요 건수
    const t = document.getElementById('mgtab'); if (t) t.remove(); const p = document.getElementById('mgpanel'); if (p) p.remove(); S.mgPanel = false;
    const bd = document.getElementById('mgbd'); if (!bd) return;
    const n = canMgr() ? (S.mgAl || []).length : 0;
    const count = $('#mgAlertCount'); if (count) count.textContent = n;
    bd.setAttribute('role', 'button'); bd.setAttribute('tabindex', '0'); bd.setAttribute('aria-label', '처리 필요 알림 ' + n + '건 보기');
    bd.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); mgAlertsOpen(); };
    bd.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); mgAlertsOpen(); } };
    bd.textContent = n > 99 ? '99+' : String(n); bd.classList.toggle('hide', !n); bd.title = '처리 필요 ' + n + '건 (피드백 · 업무 지연 · 오늘 마감 · 면담 충돌 · 면담 기한 · 다가오는 일정)';
  }
  function mgPanel(toggle) {
    if (toggle) S.mgPanel = !S.mgPanel;
    let p = document.getElementById('mgpanel');
    if (!S.mgPanel) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement('aside'); p.id = 'mgpanel'; document.body.appendChild(p); }
    const L = mgWeek(), w = new Date(S.today + 'T00:00:00').getDay();
    const sec = (k, t) => { const A = L.filter(x => x.k === k); return `<div class="mgps ${k}">${t} <b>${A.length}</b></div>` + (A.length ? A.map(x => `<button class="mgpi ${k}" data-mo="${x.type}:${x.id}"><span class="mgk ${x.type}">${MGK[x.type][0]}</span><b>${esc(x.title)}</b><small>${dLabel(x.date)}${x.time ? ' ' + esc(x.time) : ''}</small></button>`).join('') : '<div class="muted" style="padding:2px 14px 8px">없음</div>'); };
    const MS = mgMissTodo(); p.innerHTML = `<div class="mgph"><b>이번 주 할 일</b><button class="sm" id="mgpx">접기 ›</button></div><div class="mgpb">${MS.length ? `<div class="mgps late">목표 미달 피드백 (${dLabel(S.mgMiss.day)}) <b>${MS.length}</b></div>` + MS.map((r, i) => `<button class="mgpi late" data-mf="${i}"><span class="mgk m">피드백</span><b>${esc(r.x.name)}</b><small>${f2(r.v)} / ${r.t}</small></button>`).join('') : ''}${sec('late', '기한 지남')}${sec('today', '오늘')}${sec('week', w === 5 || w === 6 || w === 0 ? '이번 주 + 다음 주 월요일' : '이번 주 (금요일까지)')}</div><div class="mgpf"><button class="sm" data-go="mgr">매니저 관리 열기</button></div>`;
    $('#mgpx', p).onclick = () => mgPanel(true);
    $$('[data-mo]', p).forEach(b => (b.onclick = () => { const [t, id] = b.dataset.mo.split(':'); t === 'w' ? mgTask(id) : mgEvent(id); }));
    $$('[data-mf]', p).forEach(b => (b.onclick = () => mgMissFb(MS[+b.dataset.mf])));
  }
  // ---------- 그룹원 (이번 달 업무데이터 + 면담 · 교육 이력)
  async function mgMembers(groups, month) {
    const ym = month || (curPeriod() || {}).ym; if (!ym) return [];
    const key = 'M|' + ym; S._mcache = S._mcache || {};
    let r = S._mcache[key]; if (!r) { try { r = await api('listUsers', { ym }); S._mcache[key] = r; } catch (e) { r = { users: [] }; } }
    const all = (r.users || []).concat((r.pending || []).map(p => ({ id: 'pend:' + p.name, name: p.name, group: p.group, role: '일반', pend: true, items: [], target: 0, title: p.title || '' })));
    const E = ((S.mgD || {}).events || []).filter(e => e.kind !== 'p');
    return all.filter(u => u.group !== '팀장' && (!groups || groups.includes(u.group)) && u.id !== S.me.id).map(u => {
      const n = normName(u.name), mine = E.filter(e => e.people.includes(n)), M = mine.filter(e => e.kind === 'm'), Ed = mine.filter(e => e.kind === 'e');
      const done = M.filter(e => e.result === '실시').map(e => e.date).sort(), lastM = done[done.length - 1] || '', nextM = M.filter(e => e.result === '예정' && e.date >= S.today).map(e => e.date).sort()[0] || '';
      const lastE = Ed.filter(e => e.result === '실시').map(e => e.date).sort().pop() || '';
      let f7 = null, c8 = null; if (u.items && u.items.length) { const its = adjOn(ym) ? adjItems(u.name, u.items) : u.items, t = effT(u.target, ym), m = C.calcMonth(its, t, minsYm(ym)); f7 = m.f7; c8 = t ? m.c8 : null; }
      const due = !u.pend && !nextM && (!lastM || dGap(lastM, S.today) >= mgCfg().cycle);
      return { u, name: u.name, n, group: u.group, title: u.title || '', lastM, nextM, cntM: done.length, lastE, f7, c8, due, ym };
    });
  }
  // ================================================================ v28.70 : 매니저 관리 v2 · 1단계
  // 파트원 업무관리 (목표 미달 → 특이사항 · 피드백) · 파트원 면담관리 (5근무일 면담 · 자동 예약) · 처리 필요 알림 숫자
  const MG_FBST = ['진행 중', '완료'];
  const MG2_START = '2026-10-26';   // 5근무일 기한은 v2 적용일 이후부터 계산 (그 전 미달은 적용일에 판정한 것으로 봄)
  const mgAllG = () => C.GROUP_LIST.filter(g => g !== '팀장');
  const mgGroupsOf = () => { const v = S.mgv || {}, my = S.me.mg || []; if (S.me.role === '관리자') return v.grp === '*' || (!v.grp && !my.length) ? mgAllG() : v.grp ? [v.grp] : my; return my; };
  const mgScope = () => (S.me.mg || []).length ? S.me.mg : S.me.role === '관리자' ? mgAllG() : [];
  const mgCanEditFb = g => !isRO() && !S.pv && (S.me.role === '관리자' || (S.me.mg || []).includes(g));
  const mgFbOf = (uid, d) => ((S.mgD || {}).fb || []).find(f => f.userId === uid && f.date === d);
  // v30.84 : 같은 내용 기록은 한 줄로 (날짜 칸만 늘어남) — 월간·주간계획 · 영상업무 공통
  const sameTxt = t => String(t || '').replace(/\s+/g, ' ').trim();
  const dayList = (a, b) => { const L = []; let d = a; for (let i = 0; d && d <= (b || a) && i < 400; i++) { L.push(d); d = C.addDays(d, 1); } return L; };
  function groupRecs(recs, txt, from, to) {
    const M = new Map();
    recs.forEach(r => { const k = sameTxt(txt(r)); let g = M.get(k); if (!g) M.set(k, g = { text: txt(r), recs: [], days: new Set() }); g.recs.push(r); dayList(from(r), to(r)).forEach(d => g.days.add(d)); });
    return [...M.values()].map(g => { const ds = [...g.days].sort(); g.first = ds[0]; g.last = ds[ds.length - 1]; g.latest = g.recs.slice().sort((a, b) => (from(b) || '').localeCompare(from(a) || '') || (+b.id || 0) - (+a.id || 0))[0]; g.byDay = d => g.recs.find(r => d >= from(r) && d <= (to(r) || from(r))); return g; }).sort((a, b) => a.first.localeCompare(b.first));
  }
  const grpTag = g => g.recs.length > 1 ? `<span class="grp-n" title="같은 내용 ${g.recs.length}번 기록">${g.recs.length}일</span>` : '';
  // v30.78 : 면담 = 기록 창 '면담 내용' 10자 이상(그날 1회) + 예전 면담관리 '실시' · 귀속월 2회 · 마지막 면담 후 12일 곧 · 15일 필요
  const MT_CFG = () => Object.assign({ per: 2, gap: 15, soon: 12 }, ((S.mgD || {}).talkCfg) || {});
  const mtCnt = s => String(s || '').replace(/\s/g, '').length;
  function mgTalkDates(uid, name) {
    const n = normName(name || ''), D = new Map();
    ((S.mgD || {}).fb || []).forEach(f => { if (f.userId === uid && mtCnt(f.talk) >= 10 && f.date <= S.today) D.set(f.date, { date: f.date, k: 'talk', text: f.talk, by: f.by }); });
    ((S.mgD || {}).events || []).forEach(e => { if (e.kind === 'm' && e.result === '실시' && (e.people || []).includes(n) && e.date <= S.today && !D.has(e.date)) D.set(e.date, { date: e.date, k: 'talk', text: e.detail || e.title || '면담', by: '' }); });
    return [...D.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
  function mgTalk(uid, name) {
    const c = MT_CFG(), p = curPeriod() || { start: '0000-00-00' }, all = mgTalkDates(uid, name).map(x => x.date);
    const last = all[all.length - 1] || '', cnt = all.filter(d => d >= p.start && (!p.end || d <= p.end)).length, gap = last ? dGap(last, S.today) : null;
    const k = cnt >= c.per ? 'done' : gap == null || gap >= c.gap ? 'need' : gap >= c.soon ? 'soon' : 'ok';
    const txt = k === 'done' ? `${cnt}/${c.per} 완료` : `${cnt}/${c.per} · ${gap == null ? '기록 없음' : 'D+' + gap}`;
    return { cnt, last, gap, k, txt, per: c.per };
  }
  const mtPill = t => `<span class="mtp ${t.k}" title="${t.last ? '마지막 면담 ' + t.last : '면담 기록 없음'}">${esc(t.txt)}</span>`;
  const mgDow = d => new Date(d + 'T00:00:00').getDay();
  function mgMissOf(x) {
    const ym = x.ym, t = effT(x.u.target, ym), out = { ok: 0, miss: 0, L: [], t };
    if (!(t > 0) || x.u.pend) return out;
    (x.u.items || []).forEach(it => { if (it.date >= S.today || mgDow(it.date) === 0 || C.isHW(it.date)) return; const v = C.sumDay(it.sum, minsYm(ym)).f7; if (!(v > 1e-9)) return; if (lvOf(v, t, ym) === 'ok') out.ok++; else { out.miss++; out.L.push({ date: it.date, v, t }); } });
    out.L.sort((a, b) => (a.date < b.date ? 1 : -1)); return out;
  }
  // 최근 5근무일 = 오늘 전, 팀에 업무데이터가 있는 날 5개
  const mgRecent = M => [...new Set([].concat(...M.map(x => (x.u.items || []).map(i => i.date))).filter(d => d < S.today && mgDow(d) !== 0 && !C.isHW(d)))].sort().reverse().slice(0, 5);
  function mgEvSt(e) {
    const D = S.mgD || {}, cfg = mgCfg(), mine = (D.events || []).filter(o => o.owner === e.owner && o.id !== e.id && o.result !== '취소' && o.date === e.date);
    const dayM = (D.events || []).filter(o => o.owner === e.owner && o.kind === 'm' && o.result === '예정' && o.date === e.date).sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')) || (+a.id - +b.id));
    const conflict = !!(e.time && mine.some(o => o.time === e.time)) || (e.kind === 'm' && e.result === '예정' && dayM.findIndex(o => o.id === e.id) >= cfg.perDay);   // 같은 시각 겹침 · 하루 면담 한도를 넘는 건만
    const due = (e.meta || {}).due || '', late = !!(due && e.date > due);
    return { conflict, late, due, auto: !!(e.meta || {}).auto };
  }
  // 근무일 계산 (주말 · 공휴일 제외)
  const mgWork = (d, hol) => { const w = mgDow(d); return w > 0 && w < 6 && !(hol && hol.has(d)); };
  const mgNextWork = (d, hol) => { let x = C.addDays(d, 1); for (let i = 0; i < 30 && !mgWork(x, hol); i++) x = C.addDays(x, 1); return x; };
  const mgAddWork = (d, n, hol) => { let x = d; for (let i = 0; i < n; i++) x = mgNextWork(x, hol); return x; };
  async function mgBI() {
    const k = S.today; if (S._mgBI && S._mgBI.k === k) return S._mgBI.v;
    const v = await api('boardInfo', { from: C.addDays(S.today, -40), to: C.addDays(S.today, 60) }); S._mgBI = { k, v }; return v;
  }
  // 면담 상태 (한 사람)
  function mgMeetRow(x, hol) {
    const cfg = mgCfg(), P = curPeriod() || {}, pe = P.end && P.end < S.today ? P.end : S.today;
    const ev = ((S.mgD || {}).events || []).filter(e => e.kind === 'm' && e.people.map(normName).includes(x.n));
    const done = ev.filter(e => e.result === '실시').map(e => e.date).sort(), lastM = done[done.length - 1] || '';
    const sch = ev.filter(e => e.result === '예정').sort((a, b) => (a.date + (a.time || '') < b.date + (b.time || '') ? -1 : 1))[0] || null;
    const ms = mgMissOf(x), un = ms.L.filter(m => !lastM || m.date > lastM).sort((a, b) => (a.date < b.date ? -1 : 1));
    let need = '', due = '';
    if (un.length) { need = 'miss'; let jd = mgNextWork(un[0].date, hol); if (jd < MG2_START) jd = mgWork(MG2_START, hol) ? MG2_START : mgNextWork(MG2_START, hol); due = mgAddWork(jd, 4, hol); }
    else if (!lastM || dGap(lastM, S.today) >= cfg.cycle) need = 'cycle';
    const st = sch ? mgEvSt(sch) : null;
    return { x, name: x.name, n: x.n, group: x.group, title: x.title, ms, lastM, cntAll: done.length, cntP: done.filter(d => P.start && d >= P.start && d <= pe).length,
      sch, st, need, due, un, next: lastM ? C.addDays(lastM, cfg.cycle) : '' };
  }
  function mgMeetNext(r) {
    const reserved = r.sch ? `<div><small class="muted">${r.sch.date < S.today ? '지난 예약' : '예약'}</small> <b>${dLabel(r.sch.date)}</b>${r.sch.time ? ' ' + esc(r.sch.time) : ''}</div>` : '<div class="muted">예약 없음</div>';
    return reserved + (r.next ? `<div class="muted" style="font-size:11px">주기 권장 ${dLabel(r.next)}</div>` : '<div class="muted" style="font-size:11px">주기 권장일: 실시 기록 없음</div>');
  }
  // ---------- 처리 필요 알림 (메뉴 숫자 = 이 목록 개수 · 같은 건은 1번만)
  async function mgAlertLoad() {
    if (!canMgr() || !S.mgD || S.mgD.err) { S.mgAl = []; mgBadge(); return; }
    const L = [], seen = new Set(), add = (key, o) => { if (!seen.has(key)) { seen.add(key); L.push(o); } };
    try { if (!S.cal || S.cal.err || Date.now() - S.cal.t > 300000) await calLoad(S.mgv && S.mgv.c ? S.mgv.c.cur : S.today, true); calAlerts().forEach(a => add(a.key, a.o)); } catch (e) { }   // v28.74 : 다가오는 일정 (팀장도)
    if (!isRO()) { try {
      if (mgCfg().missAlert !== false) { const M = (await mgMembers(mgScope().filter(g => !MG_NOFB.includes(g)))).filter(x => !/파트장|매니저|팀장/.test(x.title || '') && !['매니저', '관리자'].includes(x.u.role)), R = mgRecent(M);
        M.forEach(x => mgMissOf(x).L.filter(m => R.includes(m.date)).forEach(m => { if (!mgFbOf(x.u.id, m.date)) add('fb|' + x.u.id + '|' + m.date, { tag: '피드백', cls: 'fb', who: x.name, text: `${dLabel(m.date)} 목표 미달 (${f2(m.v)} / ${m.t}) · 특이사항 · 피드백 미작성`, date: m.date, lv: '긴급', act: { fb: x.u.id + '|' + m.date } }); })); }
    } catch (e) { }
    ((S.mgD || {}).fb || []).filter(f => mgFbRc(f) && mgScope().includes(f.group)).forEach(f => add('rc|' + f.id, { tag: '재확인', cls: 'today', who: f.name, text: `${dLabel(f.date)} 피드백 재확인일(${dLabel(f.rc)})이 됐습니다 → 결과 확인`, date: f.rc, lv: '높음', act: { fb: f.userId + '|' + f.date } }));
    const { T, E } = mgMine();
    T.filter(mgLate).forEach(t => add('t|' + t.id, { tag: '업무지연', cls: 'late', who: '', text: `${t.title} · ${dLabel(mgEnd(t))} 마감 ${dGap(mgEnd(t), S.today)}일 지남`, date: mgEnd(t), lv: '긴급', act: { task: t.id } }));
    T.filter(t => t.status !== '완료' && mgEnd(t) === S.today).forEach(t => add('t|' + t.id, { tag: '오늘마감', cls: 'today', who: '', text: `${t.title} · 오늘 마감`, date: mgEnd(t), lv: '높음', act: { task: t.id } }));
    E.filter(e => false && e.kind === 'm' && e.result === '예정').forEach(   /* v30.78 : 면담 예약 제도 종료 → 예약 알림 없음 */e => { const st = mgEvSt(e), nm = e.people.join(', ');
      if (e.date < S.today) add('e|' + e.id, { tag: '면담기한', cls: 'meet', who: nm, text: `${dLabel(e.date)} 면담 예정일이 지났습니다 → 실시 · 취소 처리`, date: e.date, lv: '긴급', act: { ev: e.id } });
      else if (st.late) add('e|' + e.id, { tag: '기한초과', cls: 'meet', who: nm, text: `기한 ${dLabel(st.due)} 넘긴 예약 (${dLabel(e.date)}) · 연차 · 휴무 예외 확인`, date: e.date, lv: '높음', act: { ev: e.id } });
      else if (st.conflict) add('e|' + e.id, { tag: '일정충돌', cls: 'conf', who: nm, text: `${dLabel(e.date)} ${e.time || ''} 면담이 다른 일정과 겹침 → 시간 조정`, date: e.date, lv: '높음', act: { ev: e.id } }); }); }
    S.mgAl = L; mgBadge(); mgTabN();
    if ($('#mgal')) mgAlDraw();
  }
  const M2C = ['#2f6fe4', '#7c4dff', '#12a37a', '#e8902a', '#d6409f', '#0f9fb5', '#e5484d', '#5b6ee1'];
  const m2av = (n, g) => `<span class="m2av" style="background:${M2C[[...String(n || '')].reduce((t, c) => t + c.charCodeAt(0), 0) % M2C.length]}">${esc(String(n || '?').charAt(0))}</span>`;
  const m2bar = (v, ym) => v == null ? '-' : `<span class="m2bar ${rateCls(v, ym)}"><i style="width:${Math.max(3, Math.min(100, Math.round(v * 100)))}%"></i></span><b class="m2bv ${rateCls(v, ym)}t">${pct(v)}</b>`;
  function mgAlertsOpen() {
    modal('<h3>처리 필요 알림</h3><div class="muted" style="margin-bottom:12px">피드백은 최근 5개 근무일, 업무·면담은 오늘 상태, 공유 일정은 3일 안의 시작일 기준입니다. 현재 화면의 조회 날짜와 범위가 다를 수 있습니다.</div><div id="mgal"></div><div class="acts"><button data-c>닫기</button></div>', (bg, close) => {
      $('[data-c]', bg).onclick = close; bg._mgAlertClose = close; mgAlDraw();
    }, 'wide');
  }
  function mgAlDraw() {
    const el = $('#mgal'); if (!el) return; const L = S.mgAl || [], ex = !!(S.mgv && S.mgv.alx), lim = ex ? L : L.slice(0, 10);
    el.innerHTML = `<div class="m2h"><b>확인 및 조치가 필요한 항목</b><span class="m2n ${L.length ? 'on' : ''}">${L.length}</span></div>` + (L.length ? lim.map((a, i) => `<button class="m2a" data-al="${i}"><span class="m2t ${a.cls}">${esc(a.tag)}</span><span class="m2x"><b>${esc(a.who || '')}</b>${esc(a.text)}</span><span class="m2l ${a.lv === '긴급' ? 'hi' : ''}">${esc(a.lv)}</span></button>`).join('') + (L.length > 10 ? `<button class="m2more" data-alx="1">${ex ? '접기 ▲' : `나머지 ${L.length - 10}건 더 보기 ▼`}</button>` : '') : '<div class="m2e">처리할 항목이 없습니다</div>');
    $$('[data-al]', el).forEach(b => (b.onclick = () => { const a = L[+b.dataset.al].act, bg = el.closest('.modal-bg'); if (bg && bg._mgAlertClose) bg._mgAlertClose(); if (a.task) mgTask(a.task); else if (a.ev) mgEvent(a.ev); else if (a.cal) { S.mgv = S.mgv || {}; calGo(a.cal); } else if (a.fb) { const [u, d] = a.fb.split('|'); mgFbOpen(u, d); } }));
    if ($('[data-alx]', el)) $('[data-alx]', el).onclick = () => { S.mgv = S.mgv || {}; S.mgv.alx = !S.mgv.alx; mgAlDraw(); };
  }
  // ---------- 1. 파트원 업무관리 (v28.71 : 그룹 카드 → 그룹별 미달 인원 → 특이사항 · 피드백)
  const mgFbSt = f => f ? '작성완료' : '미작성';
  const mgFbRc = () => false; // v28.97: manual recheck lifecycle retired; old data retained.
  function mgDays(x, includeToday = false) {   // 날짜별 결과 (근무한 날 · 일요일 휴일근무 제외)
    if (x._mgDM) return x._mgDM;
    const t = effT(x.u.target, x.ym), o = {}; if (!(t > 0) || x.u.pend) return o;
    (x.u.items || []).forEach(it => { if ((it.date > S.today || (!includeToday && it.date === S.today)) || mgDow(it.date) === 0 || C.isHW(it.date)) return; const v = C.sumDay(it.sum, minsYm(x.ym)).f7; if (!(v > 1e-9) && !(+it.sum.d > 0)) return; o[it.date] = { v, t, miss: lvOf(v, t, x.ym) !== 'ok' }; });
    return o;
  }
  const MG_NOFB = ['라인', '지원', '출력', '영상'];   // 실업무량이 없는 그룹은 이 화면에서 뺌
  const mgWeekMon = d => C.addDays(d, mgDow(d) === 0 ? -6 : 1 - mgDow(d));
  // v28.85: 그룹 업무 조회일과 귀속월을 함께 선택한다. 다른 매니저 탭의 기준은 유지.
  const mgFbPeriod = date => (S.periods || []).filter(p => p.start <= date && (!p.end || date <= p.end)).sort((a,b) => b.start.localeCompare(a.start))[0] || null;
  const mgPeriodLabel = p => p ? `${ymLabel(p.ym)} 귀속월 · ${p.start} ~ ${p.end || '종료일 미정'} · ${p.status || '상태 미확인'}` : '귀속월 미설정';
  // v28.95: day-first query; future feedback dates blocked, future interviews may be viewed.
  function mgQueryRange(v,key) {
    const q=v[key]=v[key]||{mode:'day',date:S.today};
    if(!['day','week','month','period'].includes(q.mode))q.mode='day';
    if(!/^\d{4}-\d{2}-\d{2}$/.test(q.date||'')||(key==='fbQuery'&&q.date>S.today))q.date=S.today;
    let from,to,label;
    if(q.mode==='day'){from=to=q.date;label='일간';}
    else if(q.mode==='week'){from=wkMon(q.date);to=C.addDays(from,4);label='주간 (월~금)';}
    else if(q.mode==='month'){from=q.date.slice(0,7)+'-01';const d=new Date(from+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);to=C.addDays(d.toISOString().slice(0,10),-1);label='월간';}
    else{const p=(S.periods||[]).find(p=>p.ym===q.ym&&p.start<=S.today)||mgFbPeriod(q.date);if(p){q.ym=p.ym;from=p.start;to=p.end||S.today;label=ymLabel(p.ym)+' 귀속월';}else{from=to=q.date;label='귀속월 미설정';}}
    return{from,to,label,mode:q.mode,date:q.date,ym:q.ym};
  }
  const mgRangeHas=(r,d)=>!!d&&d>=r.from&&d<=r.to&&(r.mode!=='week'||(mgDow(d)>0&&mgDow(d)<6));
  function mgQueryBar(v,key,groups,selected){
    const r=mgQueryRange(v,key),q=v[key],mon=wkMon(q.date),P=mgFbPeriod(q.date),fb=key==='fbQuery';
    return `<div class="card mg-query mg-query-compact"><div class="mg-query-period"><div class="seg">${[['day','일간'],['week','주간'],['month','월간'],['period','귀속월']].map(([k,t])=>`<button data-mq-mode="${k}" class="${q.mode===k?'on':''}" aria-pressed="${q.mode===k}">${t}</button>`).join('')}</div><div class="mg-query-date-nav" role="group" aria-label="조회 날짜 이동"><button type="button" class="sm" data-mq-date-step="-1" aria-label="이전 날짜" title="하루 전 조회">‹</button><label>조회일 <input data-mq-date type="date" value="${q.date}" ${fb?`max="${S.today}"`:''}></label><button type="button" class="sm" data-mq-date-step="1" aria-label="다음 날짜" title="하루 뒤 조회" ${fb&&q.date>=S.today?'disabled':''}>›</button></div>${q.mode==='period'?`<label>귀속월 <select data-mq-ym>${(S.periods||[]).filter(p=>p.start<=S.today).slice().sort((a,b)=>b.ym.localeCompare(a.ym)).map(p=>`<option value="${p.ym}" ${q.ym===p.ym?'selected':''}>${esc(ymLabel(p.ym))}</option>`).join('')}</select></label>`:''}<button class="sm" data-mq-today>오늘</button><div class="mg-query-inline-groups" role="group" aria-label="그룹 선택"><b>그룹</b>${[['','전체 그룹'],...groups.map(g=>[g,g])].map(([g,t])=>`<button type="button" class="sm mg-query-chip ${selected===g?'mg-selected':''}" data-mq-group="${esc(g)}" aria-pressed="${selected===g}" style="--mg-group:${g?gcol(g):'#2563eb'}">${g?`<i class="mg-query-dot" style="background:${gcol(g)}"></i>`:''}${esc(t)}</button>`).join('')}</div><button class="sm" data-mq-refresh>새로고침</button><span class="muted mg-query-caption">${esc(r.label)} · ${r.from}${r.to!==r.from?' ~ '+r.to:''} · ${P?esc(ymLabel(P.ym))+' 귀속월':'귀속월 미설정'}</span></div></div>`;
  }
  function mgQueryRefresh(range){
    for(const p of S.periods||[])if(p.start<=range.to&&(!p.end||p.end>=range.from)){if(S._mcache)delete S._mcache['M|'+p.ym];}
  }
  function mgQueryBind(box,v,key,groupKey){
    const setDate=date=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||(key==='fbQuery'&&date>S.today))return false;v[key].date=date;delete v[key].ym;return true;};
    $$('[data-mq-mode]',box).forEach(b=>b.onclick=()=>{v[key].mode=b.dataset.mqMode;drawMgr();});
    const gs=$('[data-mq-group-select]',box);if(gs)gs.onchange=()=>{v[groupKey]=gs.value;drawMgr();};
    $$('[data-mq-date-step]',box).forEach(b=>b.onclick=()=>{if(setDate(C.addDays(v[key].date,Number(b.dataset.mqDateStep))))drawMgr();});
    const d=$('[data-mq-date]',box);if(d)d.onchange=()=>{if(setDate(d.value))drawMgr();else d.value=v[key].date;};
    const ym=$('[data-mq-ym]',box);if(ym)ym.onchange=()=>{const p=(S.periods||[]).find(p=>p.ym===ym.value&&p.start<=S.today);if(!p)return;v[key].ym=p.ym;v[key].date=p.start;drawMgr();};
    $$('[data-mq-group]',box).forEach(b=>b.onclick=()=>{v[groupKey]=b.dataset.mqGroup;drawMgr();});
    $$('[data-mq-day]',box).forEach(b=>b.onclick=()=>{if(!setDate(b.dataset.mqDay))return;v[key].mode='day';drawMgr();});
    $$('[data-mq-step]',box).forEach(b=>b.onclick=()=>{let date=C.addDays(wkMon(v[key].date),7*Number(b.dataset.mqStep));if(key==='fbQuery'&&date>S.today)return;if(setDate(date)){v[key].mode='day';drawMgr();}});
    const today=$('[data-mq-today]',box);if(today)today.onclick=()=>{v[key].mode='day';setDate(S.today);mgQueryRefresh(mgQueryRange(v,key));drawMgr();};
    const refresh=$('[data-mq-refresh]',box);if(refresh)refresh.onclick=async()=>{refresh.disabled=true;mgQueryRefresh(mgQueryRange(v,key));try{await mgLoad(true);if(S.view==='mgr')drawMgr();}finally{refresh.disabled=false;}};
  }
  async function mgQueryMembers(groups,range){
    const periods=(S.periods||[]).filter(p=>p.start<=range.to&&(!p.end||p.end>=range.from)&&p.start<=S.today),merged=new Map();
    for(const p of periods){
      // Refresh today's summary on explicit view loads; no timer/polling.
      if(p.start<=S.today&&(!p.end||p.end>=S.today)&&mgRangeHas(range,S.today)&&S._mcache)delete S._mcache['M|'+p.ym];
      const members=await mgMembers(groups,p.ym);
      for(const x of members){
        let m=merged.get(x.u.id);if(!m){m={...x,u:{...x.u,items:[]},_mgDM:{}};merged.set(x.u.id,m);}
        const dm=mgDays(x,true);
        for(const[d,val]of Object.entries(dm))if(mgRangeHas(range,d))m._mgDM[d]={...val,ym:p.ym};
        m.u.items.push(...(x.u.items||[]).filter(it=>mgRangeHas(range,it.date)));
      }
    }
    return [...merged.values()];
  }

  async function mgFbTab(box) {
    const v = S.mgv, adm = S.me.role === '관리자', SG = (adm ? mgAllG() : (S.me.mg || [])).filter(g => !MG_NOFB.includes(g));
    box.innerHTML = '<div class="muted" style="padding:20px">그룹원 불러오는 중…</div>';
    const range = mgQueryRange(v,'fbQuery');
    const seq = v.fbReadSeq = (v.fbReadSeq || 0) + 1;
    const M = (await mgQueryMembers(SG,range)).filter(x => !/파트장|매니저|팀장/.test(x.title || '') && !['매니저','관리자'].includes(x.u.role));
    if (S.view !== 'mgr' || S.mgv !== v || v.tab !== 'fb' || seq !== v.fbReadSeq) return;
    const multi = SG.length > 1; if (!multi) v.fbg=SG[0]||''; else if(v.fbg && !SG.includes(v.fbg))v.fbg='';
    const DM = new Map(M.map(x=>[x.u.id,mgDays(x)]));
    const DS = [...new Set(M.flatMap(x=>Object.keys(mgDays(x))))].sort();
    const periodBar = mgQueryBar(v,'fbQuery',SG,v.fbg||'');
    const rowsOf = (g, ds) => { const out = []; M.filter(x => x.group === g).forEach(x => { const dm = DM.get(x.u.id); ds.forEach(d => { if (dm[d]) out.push({ x, d, m: dm[d], f: mgFbOf(x.u.id, d) }); }); }); return out; };
    const gst = (g, ds) => { const rows = rowsOf(g, ds), misses = rows.filter(r => r.m.miss), hits = rows.filter(r => !r.m.miss); return { tot: rows.length, ok: hits.length, miss: misses.length, todo: misses.filter(r => !r.f).length, ing: 0, ppl: new Set(misses.map(r => r.x.u.id)).size, hitPpl: new Set(hits.map(r => r.x.u.id)).size, done: rows.filter(r => !!r.f).length }; };
    const sel = SG.filter(g => !v.fbg || g === v.fbg);
    const tot = sel.reduce((t, g) => { const q = gst(g, DS); t.todo += q.todo; t.ppl += q.ppl; return t; }, { todo: 0, ppl: 0 });
    const rcN = ((S.mgD || {}).fb || []).filter(f => mgFbRc(f) && sel.includes(f.group)).length, { E, T } = mgMine(), todayN = calToday().length + E.filter(e => e.kind === 'm' && e.date === S.today && e.result === '예정').length + T.filter(t => t.status !== '완료' && mgEnd(t) === S.today).length;   // v28.74 : 오늘 일정 = 조립팀 일정(오늘 걸친 것) + 내 오늘 면담 + 오늘 마감 업무
    const card = (cls, ic, k, val, sub, key, unit) => `<div class="m2k ${cls}" ${key ? `data-kl="${key}" title="누르면 목록"` : ''}><span class="m2ki">${ic}</span><span class="m2kt"><small>${k}</small><b>${val}<em>${unit || (k === '미달 인원' ? '명' : '건')}</em></b><span>${sub}</span></span></div>`;
    const TK = new Map(M.map(x => [x.u.id, mgTalk(x.u.id, x.name)])), TM = M.filter(x => (!v.fbg || x.group === v.fbg) && SG.includes(x.group) && !x.u.pend);
    const tOrd = { need: 0, soon: 1, ok: 2, done: 3 }, tSort = (a, b) => tOrd[TK.get(a.u.id).k] - tOrd[TK.get(b.u.id).k] || (TK.get(b.u.id).gap ?? 999) - (TK.get(a.u.id).gap ?? 999) || a.name.localeCompare(b.name, 'ko');
    const tNeed = TM.filter(x => TK.get(x.u.id).k === 'need'), tDone = TM.filter(x => TK.get(x.u.id).k === 'done');
    const mtLegend = `<span class="mtlg"><span><i class="ok"></i>여유 0~${MT_CFG().soon - 1}일</span><span><i class="soon"></i>곧 필요 ${MT_CFG().soon}~${MT_CFG().gap - 1}일</span><span><i class="need"></i>면담 필요 ${MT_CFG().gap}일~</span><span><i class="done"></i>${MT_CFG().per}회 완료</span></span>`;
    const mtView = v.mtView || 'none';
    const mtPanel = !TM.length ? '' : mtView === 'card'
      ? `<div class="card mtpanel"><div class="mth"><b>면담 현황 · ${TM.length}명</b><small class="muted">이번 귀속월 횟수 · 마지막 면담 후 지난 날</small>${mtLegend}</div><div class="mtcards">${TM.slice().sort(tSort).map(x => { const t = TK.get(x.u.id); return `<button class="mtc ${t.k}" data-mto="${esc(x.u.id)}"><b>${esc(x.name)}${mgHlIc(x.u.id)}</b><span>${esc(t.txt)}</span><small>${t.last ? '마지막 ' + dLabel(t.last) : '귀속월 시작부터 없음'}</small></button>`; }).join('')}</div></div>`
      : mtView === 'table'
      ? `<div class="card mtpanel"><div class="mth"><b>면담 현황 · ${TM.length}명</b><small class="muted">급한 순서 · 이름을 누르면 기록 창</small>${mtLegend}<button class="sm" id="mtfold">${v.mtOpen ? '접기 ▲' : '전체 보기 ▼'}</button></div><table class="list mttbl"><thead><tr><th class="l">이름</th><th>이번 귀속월</th><th>마지막 면담</th><th>지난 날</th><th>상태</th><th></th></tr></thead><tbody>${TM.slice().sort(tSort).filter((x, i) => v.mtOpen || i < 6 || TK.get(x.u.id).k === 'need').map(x => { const t = TK.get(x.u.id); return `<tr><td class="l"><b class="pclk" data-pc="${esc(x.name)}">${esc(x.name)}</b>${mgHlIc(x.u.id)}${x.title ? ` <small class="muted">${esc(x.title)}</small>` : ''}</td><td><span class="mtdots">${'●'.repeat(Math.min(t.cnt, t.per))}${'○'.repeat(Math.max(0, t.per - t.cnt))}</span> ${t.cnt}/${t.per}</td><td>${t.last ? dLabel(t.last) : '<span class="muted">없음</span>'}</td><td>${t.gap == null ? '-' : t.gap + '일'}</td><td>${mtPill(t)}</td><td><button class="sm${t.k === 'need' ? ' primary' : ''}" data-mto="${esc(x.u.id)}">면담 기록</button></td></tr>`; }).join('')}</tbody></table>${!v.mtOpen && TM.length > Math.max(6, tNeed.length) ? `<div class="muted mtmore">나머지 ${TM.length - Math.max(6, tNeed.length)}명은 [전체 보기]</div>` : ''}</div>`
      : (() => {   // v30.96 : 여러 그룹이면 그룹별 인원수만 먼저 → 누르면 그 그룹 이름
        const nm = L => L.slice().sort(tSort).map(x => `<button class="mtc need sm1" data-mto="${esc(x.u.id)}">${esc(x.name)}${mgHlIc(x.u.id)} <small>${esc(TK.get(x.u.id).txt)}</small></button>`).join('');
        const NG = [...new Set(tNeed.map(x => x.group))].sort((a, b) => C.GROUP_LIST.indexOf(a) - C.GROUP_LIST.indexOf(b));
        if (NG.length < 2) return `<div class="card mtpanel mtbar"><b>면담 필요 ${tNeed.length}명</b><span>${nm(tNeed) || '<span class="muted">없음</span>'}</span>${mtLegend}</div>`;
        if (v.mtg && !NG.includes(v.mtg)) v.mtg = '';
        return `<div class="card mtpanel mtbar"><b>면담 필요 ${tNeed.length}명</b><span class="mtgs">${NG.map(g => `<button class="mtg${v.mtg === g ? ' on' : ''}" data-mtg="${esc(g)}" style="--gc:${gcol(g)}">${gdot(g)} <b>${tNeed.filter(x => x.group === g).length}</b>명 <i>${v.mtg === g ? '▲' : '▼'}</i></button>`).join('')}</span>${mtLegend}${v.mtg ? `<div class="mtgn"><small class="muted">${esc(v.mtg)} · 이름을 누르면 기록 창</small><span>${nm(tNeed.filter(x => x.group === v.mtg))}</span></div>` : ''}</div>`;
      })();
    const chips = periodBar + `<div class="muted mg-query-note">미달·피드백 집계: 선택 기간의 저장된 근무 기록 · 당일 입력 기준, 업무 종료 후 최종 확인 · 미달 인원은 중복 제외, 발생·처리는 건수 기준${range.mode !== 'day' ? ' · 여러 날짜를 조회하면 같은 사람이 달성·미달성 인원에 모두 포함될 수 있습니다.' : ''}</div>`;
    let body = '';
    if (!SG.length) body = '<div class="card m2c"><div class="m2e">이 화면에서 볼 그룹이 없습니다</div></div>';
    else if (multi && !v.fbg) {
      body = `<div class="m2gg">${SG.map(g => { const q = gst(g, DS), pc = q.tot ? Math.round(q.ok / q.tot * 100) : 0; return `<button class="m2gc ${q.miss ? '' : 'calm'}" data-gg="${esc(g)}" style="border-left:3px solid ${gcol(g)}"><span class="m2gh">${gdot(g)}<span style="flex:1"></span>${q.miss ? `<span class="m2gb">미달성 ${q.ppl}명 / 달성 ${q.hitPpl}명</span>` : q.tot ? `<span class="m2gb ok">미달성 0명 / 달성 ${q.hitPpl}명</span>` : '<span class="m2gb off">집계 기록 없음</span>'}</span>
          <span class="m2gn"><span>근무기록<b>${q.tot}</b></span><span>달성<b class="c-ok">${q.ok}</b></span><span>미달<b class="${q.miss ? 't-lo' : ''}">${q.miss}</b></span></span><span class="m2pb"><i style="width:${pc}%"></i></span>
          <span class="m2gf">${q.miss ? `미작성 <b class="${q.todo ? 't-lo' : ''}">${q.todo}</b> · 작성완료 <b>${q.done}</b>` : (q.tot ? '달성자에게도 피드백을 작성할 수 있습니다' : '선택 기간에 저장된 근무 기록이 없습니다 (미입력·휴무 등은 미달로 계산하지 않음)')}</span></button>`; }).join('')}</div>`;
    } else {
      const rows = rowsOf(v.fbg, DS); rows.sort((a, b) => Number(b.m.miss) - Number(a.m.miss) || a.m.v / a.m.t - b.m.v / b.m.t || a.d.localeCompare(b.d) || a.x.name.localeCompare(b.x.name, 'ko'));
      const q = gst(v.fbg, DS), canE = mgCanEditFb(v.fbg);
      const det = r => { const it = (r.x.u.items || []).find(i => i.date === r.d), s = (it && it.sum) || {}, Q = C.qtyParts(s), om = Object.values(s.o || {}).reduce((a, n) => a + (+n || 0), 0);
        return `<span class="m2dtl"><span><small>조립</small><b>${Q.asm || '-'}</b></span><span><small>출고</small><b>${Q.ship || '-'}</b></span><span><small>제조</small><b>${s.mq ? s.mq + '대' : '-'}</b></span><span><small>기타</small><b>${om ? om + '분' : '-'}</b></span></span>`; };
      body = `<div class="card m2c" style="border-left:3px solid ${gcol(v.fbg)}"><div class="m2h">${multi ? '<button class="sm" id="m2back">‹ 전체 그룹</button>' : ''}<b>${gdot(v.fbg)} 업무 피드백 · ${esc(range.label)}</b><span class="m2chips"><span>미달성 <b class="t-lo">${q.ppl}명</b></span><span>달성 <b class="c-ok">${q.hitPpl}명</b></span><span>근무기록 <b>${q.tot}건</b></span><span>미작성 <b class="${q.todo ? 't-lo' : ''}">${q.todo}</b></span></span></div>
        <div class="tbs m2sc"><table class="list m2t m2big"><thead><tr><th style="text-align:left">이름</th><th style="text-align:left">기록 요약 <small class="muted">(특이사항 · 피드백 · 면담 — 누르면 전체)</small></th><th>개인목표 <small class="muted">(목표 / 환산)</small></th><th>달성률</th><th>업무 세부 <small class="muted">(조립 · 출고 · 제조 · 기타)</small></th><th>면담 현황</th><th>기록</th></tr></thead><tbody>
        ${rows.map((r, idx) => { const section = idx === 0 || rows[idx - 1].m.miss !== r.m.miss ? `<tr class="mg-fb-section ${r.m.miss ? 'miss' : 'hit'}"><td colspan="7">${r.m.miss ? '미달성 인원' : '달성 인원'} · ${rows.filter(x => x.m.miss === r.m.miss).length}건</td></tr>` : ''; const f = r.f, st = mgFbSt(f), rc = mgFbRc(f); const pill = `<span class="m2s ${st === '미작성' ? '' : st === '작성완료' ? 's3' : rc ? 's4' : 's1'}">${rc ? '재확인 필요' : st}</span>${f && f.rc && st === '진행 중' ? `<small class="muted m2rcd">재확인 ${dLabel(f.rc)}</small>` : ''}`;
          return section + `<tr class="${r.m.miss ? (f ? '' : 'm2todo') : 'mg-fb-hit'}"><td class="l mtnm"><b class="pclk" data-pc="${esc(r.x.name)}" data-date="${r.d}">${esc(r.x.name)}</b>${mgHlIc(r.x.u.id)}${range.mode !== 'day' ? `<small class="muted"> ${esc(dLabel(r.d))}</small>` : ''}</td>
            <td class="l mtsum" ${f ? `data-fe="${esc(r.x.u.id)}|${r.d}" title="${esc([f.na ? '' : '특이사항: ' + (f.note || ''), f.fb ? '피드백: ' + f.fb : '', mtCnt(f.talk) ? '면담: ' + f.talk : ''].filter(Boolean).join('\n'))}"` : ''}>${f ? [f.na || !f.note ? '' : `<span><i>특</i>${esc(f.note)}</span>`, f.fb ? `<span><i>피</i>${esc(f.fb)}</span>` : '', mtCnt(f.talk) ? `<span class="t"><i>면</i>${esc(f.talk)}</span>` : ''].filter(Boolean).join('') || '<span class="muted">해당 없음</span>' : '<span class="muted">기록 없음</span>'}</td>
            <td><span class="m2gs">목표 <b>${r.m.t}</b> / 환산 <b class="${rateCls(r.m.v / r.m.t, r.m.ym || r.x.ym)}t">${f2(r.m.v)}</b></span></td><td>${m2bar(r.m.v / r.m.t, r.m.ym || r.x.ym)}</td><td>${det(r)}</td><td>${mtPill(TK.get(r.x.u.id))}</td>
            <td>${canE || f ? `<button class="m2sb" data-fe="${esc(r.x.u.id)}|${r.d}" title="${canE ? (f ? '수정' : '특이사항 · 피드백 작성') : '내용 보기'}">${pill}</button>` : pill}</td></tr>`; }).join('') || `<tr><td colspan="7" class="muted" style="padding:30px;font-size:14px">선택 기간에 집계할 근무 기록이 없습니다</td></tr>`}
        </tbody></table></div><div class="muted m2ft"><b>미작성</b> = 저장된 기록 없음 · 달성 · 미달성 모두 같은 창으로 기록 · <b>면담</b> 칸에 10자 이상 적으면 그날 면담 1회 · 면담 내용은 작성 매니저 · 팀장 · 관리자만 봄</div></div>`;
    }
    if (range.mode==='day') {
      const missing=M.filter(x=>sel.includes(x.group)&&!mgDays(x)[range.date]);
      if(missing.length)body+=`<div class="card mg-day-missing"><b>기록 없음·집계 제외 ${missing.length}명</b><span>${missing.slice(0,8).map(x=>esc(x.name)).join(' · ')}${missing.length>8?' 외 '+(missing.length-8)+'명':''}</span><small>미입력·휴무·목표 미설정 등은 목표 미달과 구분합니다.</small></div>`;
    }
    const ALL = [].concat(...sel.map(g => rowsOf(g, DS))), doneN = ALL.filter(r => r.f && mgFbSt(r.f) === '작성완료').length;   // v28.79 : 완료 칸 (선택한 날 미달 피드백 중 완료)
    const hlN = M.filter(x => sel.includes(x.group) && mgHlNow(x.u.id)).length;
    box.innerHTML = chips + `<div class="hlbar"><button class="sm" id="hlall">🩺 건강 관리 메모 <b>${hlN}</b>명 · 한번에 보기</button></div><div class="m2ks c5">${card('red', IC.warn, '미달 인원', tot.ppl, range.label + ' · 중복 제외', 'ppl')}${card('amber', IC.pen, '미작성 기록', tot.todo, '미달성 중 기록 없음', 'todo')}${card('blue', IC.cal, '재확인 필요', rcN, '재확인일이 된 기록', 'rc')}${card('red mtk', IC.warn, '면담 필요', tNeed.length, `마지막 면담 ${MT_CFG().gap}일 이상 · 기록 없음`, 'tneed', '명')}${card('green', IC.chk || IC.pen, '이번 귀속월 면담 완료', tDone.length, `${MT_CFG().per}회 채운 인원 / ${TM.length}명`, 'tdone', '명')}</div>${mtPanel}${body}`;
    const fbRow = r => ({ a: r.x.name, b: r.x.group, c: `${dLabel(r.d)} · 환산 ${f2(r.m.v)} / 목표 ${r.m.t} · ${mgFbSt(r.f)}`, go: () => mgFbOpen(r.x.u.id, r.d, M) });
    const KL = {
      ppl: () => mgKList('미달 인원', esc(range.label), ALL.filter(r => r.m.miss).map(fbRow)),
      todo: () => mgKList('미작성 피드백', esc(range.label), ALL.filter(r => r.m.miss && !r.f).map(fbRow)),
      done: () => mgKList('작성완료 피드백', esc(range.label), ALL.filter(r => r.f && mgFbSt(r.f) === '작성완료').map(fbRow)),
      tneed: () => mgKList('면담 필요', `마지막 면담 ${MT_CFG().gap}일 이상 · 기록 없음`, tNeed.slice().sort(tSort).map(x => ({ a: x.name, b: x.group, c: TK.get(x.u.id).txt + (TK.get(x.u.id).last ? ' · 마지막 ' + dLabel(TK.get(x.u.id).last) : ''), go: () => mgFbOpen(x.u.id, S.today, M) }))),
      tdone: () => mgKList('이번 귀속월 면담 완료', `${MT_CFG().per}회 채운 인원`, tDone.map(x => ({ a: x.name, b: x.group, c: '마지막 ' + dLabel(TK.get(x.u.id).last), go: () => mgFbOpen(x.u.id, S.today, M) }))),
      rc: () => mgKList('재확인 필요', '재확인일이 된 피드백', ((S.mgD || {}).fb || []).filter(f => mgFbRc(f) && sel.includes(f.group)).map(f => ({ a: f.name, b: f.group, c: `미달 ${dLabel(f.date)} · 재확인 ${dLabel(f.rc)}`, go: () => mgFbOpen(f.userId, f.date, M) }))),
      today: () => mgKList('오늘 일정', dLabel(S.today), [].concat(calToday().map(e => ({ a: e.title, b: '조립팀 일정', c: (e.tm || '종일') })), mgMine().E.filter(e => e.kind === 'm' && e.date === S.today && e.result === '예정').map(e => ({ a: e.title || '면담', b: '면담', c: (e.time || '') + ' ' + (e.people || []).join(', ') })), mgMine().T.filter(t => t.status !== '완료' && mgEnd(t) === S.today).map(t => ({ a: t.title, b: '업무 마감', c: '오늘 마감' })))),
    };
    $$('[data-kl]', box).forEach(b => (b.onclick = () => KL[b.dataset.kl] && KL[b.dataset.kl]()));
    mgQueryBind(box,v,'fbQuery','fbg');
    $$('[data-gg]', box).forEach(b => (b.onclick = () => { v.fbg = b.dataset.gg; drawMgr(); }));
    if ($('#m2back')) $('#m2back').onclick = () => { v.fbg = ''; drawMgr(); };
    $$('[data-fe]', box).forEach(b => (b.onclick = () => { const [u, d] = b.dataset.fe.split('|'); mgFbOpen(u, d, M); }));
    $$('[data-mto]', box).forEach(b => (b.onclick = () => mgFbOpen(b.dataset.mto, range.mode === 'day' && range.date <= S.today ? range.date : S.today, M)));
    if ($('#hlall', box)) $('#hlall', box).onclick = () => mgHlAll(M.filter(x => sel.includes(x.group)));
    if ($('#mtfold', box)) $('#mtfold', box).onclick = () => { v.mtOpen = !v.mtOpen; drawMgr(); };
    $$('[data-mtg]', box).forEach(b => b.onclick = () => { v.mtg = v.mtg === b.dataset.mtg ? '' : b.dataset.mtg; drawMgr(); });
  }
  // v28.79 : 요약칸을 누르면 해당 인원 목록 (이름을 누르면 상세) — rows : [{ a : 이름/제목, b : 그룹 · 구분, c : 설명, go : 누르면 실행(없으면 줄만 표시) }]
  function mgKList(title, sub, rows) {
    modal(`<h3>${esc(title)} <small class="muted">${esc(sub || '')} · ${rows.length}</small></h3>
      <div class="tbs" style="max-height:62vh;overflow:auto">${rows.length ? `<table class="list mgkl"><tbody>${rows.map((r, i) => `<tr ${r.go ? `class="click" data-ki="${i}"` : ''}><td class="l"><b>${esc(r.a)}</b></td><td>${esc(r.b || '')}</td><td class="l muted">${esc(r.c || '')}</td></tr>`).join('')}</tbody></table>` : '<div class="muted" style="padding:24px;text-align:center">해당하는 인원이 없습니다</div>'}</div>
      <div class="acts"><button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $$('[data-ki]', bg).forEach(b => (b.onclick = () => { const r = rows[+b.dataset.ki]; close(); r.go(); }));
    }, 'wide');
  }
  // v30.88 : 건강 관리 메모 (사람별 1개 · 계속 유지 · 바꿀 때마다 이력) — 담당 매니저 · 팀장 · 관리자만
  const mgHl = uid => ((S.mgD || {}).health || []).filter(h => h.userId === uid);
  const mgHlNow = uid => { const a = mgHl(uid), h = a[a.length - 1]; return h && h.text ? h : null; };
  const mgHlIc = uid => { const h = mgHlNow(uid); return h ? `<span class="hlic" title="${esc('건강 관리 : ' + h.text)}">🩺</span>` : ''; };
  function mgHlLog(uid, name) {
    const L = mgHl(uid).slice().reverse();
    modal(`<h3>🩺 ${esc(name)} 건강 관리 변경 이력 <small class="muted">${L.length}건 · 최신순</small></h3>
      <div class="tbs" style="max-height:62vh;overflow:auto">${L.length ? `<table class="list mgkl"><tbody>${L.map((h, i) => `<tr><td class="l" style="width:150px"><b>${esc(String(h.at || '').slice(0, 16))}</b>${i === 0 ? ' <small class="hlnow">현재</small>' : ''}</td><td style="width:70px">${esc(h.by || '')}</td><td class="l">${h.text ? esc(h.text) : '<span class="muted">(내용 지움)</span>'}</td></tr>`).join('')}</tbody></table>` : '<div class="muted" style="padding:24px;text-align:center">이력이 없습니다</div>'}</div>
      <div class="acts"><button data-c>닫기</button></div>`, (bg, close) => { $('[data-c]', bg).onclick = close; }, 'wide');
  }
  function mgHlAll(M) {
    const seen = new Map(); (M || []).forEach(x => seen.set(x.u.id, x));
    const rows = [...new Set(((S.mgD || {}).health || []).map(h => h.userId))].map(id => ({ id, h: mgHlNow(id), x: seen.get(id) })).filter(r => r.h)
      .map(r => ({ ...r, name: r.x ? r.x.name : (((S.mgD || {}).fb || []).find(f => f.userId === r.id) || {}).name || r.id, group: r.x ? r.x.group : '' }))
      .sort((a, b) => (a.group || '힣').localeCompare(b.group || '힣', 'ko') || a.name.localeCompare(b.name, 'ko'));
    modal(`<h3>🩺 건강 관리 메모 <small class="muted">${rows.length}명 · 담당 매니저 · 팀장 · 관리자만 봅니다</small></h3>
      <div class="tbs" style="max-height:62vh;overflow:auto">${rows.length ? `<table class="list mgkl"><thead><tr><th class="l">이름</th><th>그룹</th><th class="l">현재 내용</th><th>마지막 수정</th><th></th></tr></thead><tbody>${rows.map((r, i) => `<tr><td class="l" style="width:90px"><b>${esc(r.name)}</b></td><td style="width:80px">${r.group ? gdot(r.group) : '-'}</td><td class="l">${esc(r.h.text)}</td><td style="width:130px"><small>${esc(String(r.h.at || '').slice(5, 16))}<br>${esc(r.h.by || '')}</small></td><td style="width:110px"><button class="sm" data-hlg="${i}">이력 ${mgHl(r.id).length}</button>${r.x ? ` <button class="sm" data-hlo="${i}">열기</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="muted" style="padding:24px;text-align:center">작성된 건강 관리 메모가 없습니다<br><small>업무 기록 창의 ④ 건강 관리 칸에 적으면 여기 모입니다</small></div>'}</div>
      <div class="acts"><button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $$('[data-hlg]', bg).forEach(b => b.onclick = () => { const r = rows[+b.dataset.hlg]; close(); mgHlLog(r.id, r.name); });
      $$('[data-hlo]', bg).forEach(b => b.onclick = () => { const r = rows[+b.dataset.hlo]; close(); mgFbOpen(r.id, S.today, M); });
    }, 'wide');
  }
  // v28.99: the modal shows the entire attribution month, even in day/week views.
  async function mgFeedbackMonthMiss(x, date) {
    const p = mgFbPeriod(date), ym = p ? p.ym : x.ym;
    if (!ym) return { ym: null, count: null };
    const members = await mgMembers([x.group], ym), full = members.find(y => y.u.id === x.u.id);
    if (!full) return { ym, count: null };
    const days = mgDays(full, true);
    return { ym, count: Object.entries(days).filter(([d, q]) => q.miss && (!p || (d >= p.start && (!p.end || d <= p.end)))).length };
  }
  async function mgFbOpen(uid, d, M) {
    M = M || await mgMembers(mgScope().concat(mgGroupsOf()), (mgFbPeriod(d) || {}).ym); const x = M.find(y => y.u.id === uid); if (!x) return toast('파트원을 찾을 수 없습니다', true);
    const token = S.token, view = S.view, seq = S._fbOpenSeq = (S._fbOpenSeq || 0) + 1;
    const monthMiss = await mgFeedbackMonthMiss(x, d);
    if (token !== S.token || view !== S.view || seq !== S._fbOpenSeq) return;
    const m = (mgDays(x, true)[d]) || { v: null, t: mgMissOf(x).t }, f = mgFbOf(uid, d) || { note: '', na: false, fb: '', status: '진행 중', rc: '' }, ed = mgCanEditFb(x.group);
    const cnt = s => String(s || '').replace(/\s/g, '').length;
    const tk = mgTalk(uid, x.name), rec = mgRecentRec(uid, x.name);
    modal(`<h3>업무 기록 · ${esc(x.name)} <small class="muted">${esc(x.group)} · ${dLabel(d)}</small></h3>
      <div class="m2info"><span>개인목표 환산 <b class="${m.v == null || !m.t ? '' : rateCls(m.v / m.t, x.ym) + 't'}">${m.v == null ? '-' : f2(m.v)}</b></span><span>목표 <b>${m.t || '-'}</b></span><span>달성률 <b class="${m.v == null || !m.t ? '' : rateCls(m.v / m.t, x.ym) + 't'}">${m.v == null || !m.t ? '-' : pct(m.v / m.t)}</b></span><span title="${esc(monthMiss.ym ? ymLabel(monthMiss.ym) + ' 귀속월 전체 · 오늘 저장된 근무기록 포함' : '귀속월 미설정')}">귀속월 미달 (오늘 포함) <b>${monthMiss.count == null ? '조회 불가' : monthMiss.count + '일'}</b></span></div>
      <div class="fld"><label>① 업무 특이사항 <label class="row" style="gap:4px;display:inline-flex;margin-left:8px;font-weight:400"><input type="checkbox" id="fna" ${f.na ? 'checked' : ''} ${ed ? '' : 'disabled'}>해당 없음</label></label><textarea id="fnt" maxlength="1000" placeholder="업무 특이사항을 입력하세요" ${ed ? '' : 'readonly'} ${f.na ? 'disabled' : ''}>${esc(f.note)}</textarea></div>
      <div class="fld"><label>② 업무 피드백 <span class="muted" id="fbc">(${cnt(f.fb)}자 · ${m.v != null && m.t && m.v < m.t ? '미달성 · 피드백 또는 면담 중 하나 10자 이상' : '달성 인원은 선택'})</span></label><textarea id="ffb" maxlength="2000" style="min-height:90px" placeholder="업무 피드백을 입력하세요" ${ed ? '' : 'readonly'}>${esc(f.fb)}</textarea></div>
      <div class="fld mtfld"><label>③ 면담 내용 <span class="muted">(선택 · 공백 빼고 10자 이상 적으면 이 날 면담 1회)</span> ${mtPill(tk)}</label><textarea id="ftk" maxlength="2000" style="min-height:80px" placeholder="면담 내용을 입력하세요" ${ed ? '' : 'readonly'}>${esc(f.talk || '')}</textarea><small class="muted" id="ftkc">${mtCnt(f.talk) >= 10 ? '✓ 면담으로 기록됨' : '비워 두면 면담으로 세지 않습니다'} · 면담 내용은 작성 매니저 · 팀장 · 관리자만 봅니다</small></div>
      <div class="fld hlfld"><label>④ 건강 관리 <span class="muted">(날짜와 상관없이 계속 유지 · 바뀌면 고쳐 쓰기)</span><span style="flex:1"></span>${mgHl(uid).length ? `<button type="button" class="sm" id="hllog">변경 이력 ${mgHl(uid).length}건</button>` : ''}</label><textarea id="fhl" maxlength="1000" style="min-height:56px" placeholder="건강 관련 참고 사항을 입력하세요" ${ed ? '' : 'readonly'}>${esc((mgHlNow(uid) || {}).text || '')}</textarea><div class="hlft"><small class="muted">${mgHlNow(uid) ? `마지막 수정 ${esc(String(mgHlNow(uid).at).slice(5, 16))} · ${esc(mgHlNow(uid).by || '')}` : '아직 없음'} · 담당 매니저 · 팀장 · 관리자만 봅니다</small>${ed ? '<button type="button" class="sm" id="hlsave" disabled>건강 메모 저장</button>' : ''}</div></div>
      <div class="mtrec"><b>${esc(x.name)} 최근 기록 <small class="muted">최근 5건 · 면담 · 피드백 · 교육</small></b>${rec.slice(0, 5).map(r => `<div><span class="muted">${dLabel(r.date)}</span><em class="${r.k}">${r.k === 'talk' ? '면담' : r.k === 'fb' ? '피드백' : '교육'}</em><span>${esc(r.text)}</span></div>`).join('') || '<div class="muted">기록 없음</div>'}${rec.length > 5 ? `<button class="sm" id="mtall">전체 이력 ${rec.length}건 보기</button>` : ''}</div>
      <div class="acts">${ed && mgFbOf(uid, d) ? '<button id="fdel" style="color:var(--red);margin-right:auto">삭제</button>' : ''}<button data-c>닫기</button>${ed ? '<button class="primary" data-s>저장</button>' : ''}</div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      if ($('#hllog', bg)) $('#hllog', bg).onclick = () => mgHlLog(uid, x.name);
      if ($('#mtall', bg) && !ed) $('#mtall', bg).onclick = () => mgKList(x.name + ' 전체 이력', '면담 · 피드백 · 교육', mgRecentRec(uid, x.name).map(r => ({ a: dLabel(r.date), b: r.k === 'talk' ? '면담' : r.k === 'fb' ? '피드백' : '교육', c: r.text })));
      if (!ed) return;
      const hl0 = (mgHlNow(uid) || {}).text || '';
      $('#fhl', bg).oninput = e => { $('#hlsave', bg).disabled = e.target.value.trim() === hl0; $('#hlsave', bg).classList.toggle('primary', e.target.value.trim() !== hl0); };
      $('#hlsave', bg).onclick = async () => { const t = $('#fhl', bg).value.trim(); if (!t && hl0 && !(await confirmBox('건강 관리 메모를 지울까요? (이력에는 남습니다)', '지우기'))) return; try { await api('mgFb', { op: 'health', userId: uid, text: t }); toast('건강 관리 메모를 저장했습니다'); close(); await mgLoad(true); if (S.view === 'mgr') drawMgr(); } catch (e) { toast(e.message, true); } };
      $('#fna', bg).onchange = e => { $('#fnt', bg).disabled = e.target.checked; };
      $('#ffb', bg).oninput = e => { $('#fbc', bg).textContent = `(${cnt(e.target.value)}자)`; };
      $('#ftk', bg).oninput = e => { const n = cnt(e.target.value); $('#ftkc', bg).textContent = n >= 10 ? `✓ ${n}자 · 저장하면 이 날 면담 1회` : n ? `${n}자 · 10자 이상이어야 면담으로 셉니다` : '비워 두면 면담으로 세지 않습니다'; };
      if ($('#mtall', bg)) $('#mtall', bg).onclick = () => mgKList(x.name + ' 전체 이력', '면담 · 피드백 · 교육', mgRecentRec(uid, x.name).map(r => ({ a: dLabel(r.date), b: r.k === 'talk' ? '면담' : r.k === 'fb' ? '피드백' : '교육', c: r.text })));
      $('.acts [data-s]', bg).onclick = (async () => {
        const na = $('#fna', bg).checked, note = $('#fnt', bg).value.trim(), fb = $('#ffb', bg).value.trim();
        if (!na && cnt(note) < 2 && cnt(fb) < 2 && cnt($('#ftk', bg).value) < 2) return toast('특이사항 · 피드백 · 면담 중 하나는 적거나 [해당 없음]을 고르세요', true);
        const talk = $('#ftk', bg).value.trim(), miss = m.v != null && m.t && m.v < m.t;
        if (miss && cnt(fb) < 10 && cnt(talk) < 10) return toast('미달성 기록은 피드백 또는 면담 중 하나를 공백 빼고 10자 이상 적어 주세요', true);   // v31.27 : 면담만 적어도 됨
        if (talk && cnt(talk) < 10) return toast('면담 내용은 공백 빼고 10자 이상 (면담이 아니면 비워 두세요)', true);
        try { await api('mgFb', { userId: uid, date: d, note, na, fb, talk, status: '완료', rc: '', f7: m.v == null ? '' : Math.round(m.v * 100) / 100, tg: m.t || '' }); close(); toast('저장했습니다 (일일업무현황·현황에 반영)'); await mgLoad(true); if (S.view === 'mgr') drawMgr(); } catch (e) { toast(e.message, true); }
      });
      if ($('#fdel', bg)) $('#fdel', bg).onclick = async () => { if (!(await confirmBox('이 날의 기록 전체(특이사항 · 피드백 · 면담)를 지울까요? 면담 횟수에서도 빠집니다.', '삭제'))) return; try { await api('mgFb', { op: 'del', userId: uid, date: d }); close(); await mgLoad(true); if (S.view === 'mgr') drawMgr(); } catch (e) { toast(e.message, true); } };
    }, 'wide');
  }
  function mgRecentRec(uid, name) {
    const n = normName(name || ''), L = mgTalkDates(uid, name).map(x => ({ date: x.date, k: 'talk', text: x.text }));
    ((S.mgD || {}).fb || []).forEach(f => { if (f.userId === uid && f.fb) L.push({ date: f.date, k: 'fb', text: f.fb }); });
    ((S.mgD || {}).events || []).forEach(e => { if (e.kind === 'e' && e.result === '실시' && (e.people || []).includes(n)) L.push({ date: e.date, k: 'edu', text: e.title || '교육' }); });
    return L.sort((a, b) => b.date.localeCompare(a.date) || (a.k === 'talk' ? -1 : 1));
  }
  // ---------- 2. 파트원 면담관리
  // v30.72: fit the selected group's table to the visible monitor area, without changing the table or data.
  let mgMeetFitBound = false;
  function mgMeetFitHeight() {
    if (S.view !== 'mgr' || !S.mgv || S.mgv.tab !== 'meet') return;
    const pane = document.querySelector('#mgbody .m2c > .m2sc');
    if (!pane) return;
    const remaining = window.innerHeight - pane.getBoundingClientRect().top - 48;
    pane.style.maxHeight = Math.max(180, Math.floor(remaining)) + 'px';
  }
  const mgCanAuto = () => !isRO() && !S.pv && (S.me.mg || []).length > 0;
  async function mgMeet(box) {
    const v = S.mgv, adm = S.me.role === '관리자', cfg = mgCfg(), G = mgGroupsOf(), range=mgQueryRange(S.mgv,'meetQuery');
    const readSeq=v.meetReadSeq=(v.meetReadSeq||0)+1;
    box.innerHTML = '<div class="muted" style="padding:20px">파트원 불러오는 중…</div>';
    const M = await mgMembers(G); if (S.view !== 'mgr' || S.mgv!==v || v.tab !== 'meet' || readSeq!==v.meetReadSeq) return;
    let BI = null, biErr = ''; try { BI = await mgBI(); } catch (e) { biErr = e.message; }
    if (S.view!=='mgr'||S.mgv!==v||v.tab!=='meet'||readSeq!==v.meetReadSeq)return;
    const hol = new Set(((BI && BI.hol) || []).map(h => h[0]));
    if (BI && mgCanAuto()) { let k = ''; try { k = 'mga|' + S.me.id + '|' + S.today; } catch (e) { }
      let done = false; try { done = sessionStorage.getItem(k) === '1'; } catch (e) { done = !!v.autoDone; }
      if (!done && !v.autoDone) { v.autoDone = true; try { sessionStorage.setItem(k, '1'); } catch (e) { } const r = await mgAutoRun(M, BI, true); if (r && r.added) { await mgLoad(true); if (S.view === 'mgr' && v.tab === 'meet') drawMgr(); return; } } }
    // ---- v28.75 : 그룹 카드 → 그룹별 목록 → 이름 누르면 면담 내용 (그룹 업무관리와 같은 구조)
    const adm0 = S.me.role === '관리자', SG = adm0 ? mgAllG() : (S.me.mg || []);
    const allRows = M.filter(x => !x.u.pend && SG.includes(x.group)).map(x => mgMeetRow(x, hol));
    const selected=v.mmg && SG.includes(v.mmg)?v.mmg:'';
    allRows.forEach(r=>{r.cntP=((S.mgD||{}).events||[]).filter(e=>e.kind==='m' && e.result==='실시' && (e.people||[]).map(normName).includes(r.n) && mgRangeHas(range,e.date)).length; r.queryEvents=((S.mgD||{}).events||[]).filter(e=>e.kind==='m'&&mgRangeHas(range,e.date)&&(e.people||[]).map(normName).includes(r.n)).slice().sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));});
    const rows=allRows.filter(r=>!selected||r.x.group===selected);
    const stOf = r => { if (r.sch) { const s = r.st, past = r.sch.date < S.today; return past ? ['처리 필요', 'red'] : s.late ? ['기한 초과 예외', 'red'] : s.conflict ? ['일정 충돌', 'amber'] : [s.auto ? '자동 예약' : '예약', 'blue']; }
      if (r.need === 'miss') return r.due < S.today ? ['기한 초과', 'red'] : ['면담 필요 (미달)', 'amber']; if (r.need === 'cycle') return ['면담 필요 (주기)', 'gray']; return ['정상', 'green']; };
    const rk = r => r.need === 'miss' && !r.sch ? 0 : r.sch && (r.st.late || r.st.conflict || r.sch.date < S.today) ? 1 : r.need === 'miss' ? 2 : r.need === 'cycle' && !r.sch ? 3 : r.sch ? 4 : 5;
    const isOver = r => (r.need === 'miss' && !r.sch && r.due < S.today) || (r.sch && (r.st.late || r.sch.date < S.today));
    const gs = L => ({ n: L.length, need: L.filter(r => r.need && !r.sch).length, bk: L.filter(r => r.sch).length, over: L.filter(isOver).length, cm: L.reduce((a, r) => a + r.cntP, 0), cnt: L.reduce((a, r) => a + r.cntAll, 0), done: L.filter(r => r.lastM && dGap(r.lastM, S.today) < cfg.cycle).length });
    const T = gs(rows), single = SG.length === 1;
    if (single || !SG.includes(v.mmg)) { if (single) v.mmg = SG.length === 1 ? SG[0] : v.mmg; else if (!SG.includes(v.mmg)) v.mmg = ''; }
    const lastEv = r => ((S.mgD || {}).events || []).filter(e => e.kind === 'm' && e.result === '실시' && e.people.map(normName).includes(r.n)).sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
    const one = s => String(s || '').replace(/\s+/g, ' ').trim();
    const card = (cls, ic, k, val, sub, u, key) => `<div class="m2k ${cls}" ${key ? `data-kl="${key}" title="누르면 목록"` : ''}><span class="m2ki">${ic}</span><span class="m2kt"><small>${k}</small><b>${val}<em>${u || '건'}</em></b><span>${sub}</span></span></div>`;
    const kpi = `<div class="m2ks">${card('red', IC.warn, '면담 필요', T.need, '미달 5근무일 · 주기 도래, 예약 전', '명', 'need')}${card('amber', IC.clip, '기한 초과 · 처리 필요', T.over, '예정일이 지났거나 기한 넘김', '건', 'over')}${card('blue', IC.cal, '현재 예약된 면담', T.bk, '자동 예약 포함', '건', 'bk')}${card('violet', IC.pen, '선택 기간 면담 실시', T.cm, '누적 ' + T.cnt + '회 · 인원 ' + T.n + '명', '건', 'cm')}${card('green', IC.chk || IC.pen, '주기 내 면담 완료', T.done, '최근 ' + cfg.cycle + '일 안에 면담한 인원', '명', 'done')}</div>`;
    const auto = mgCanAuto() ? '<button id="m2auto" class="primary sm">🗓 면담 자동 배치</button>' : '';
    let body = '';
    if (!SG.length) body = '<div class="card m2c"><div class="m2e">담당 그룹이 없습니다</div></div>';
    else if (!v.mmg) {
      body = `<div class="m2gg">${SG.map(g => { const L = allRows.filter(r => r.x.group === g), q = gs(L), pc = q.n ? Math.round(q.done / q.n * 100) : 0;
        return `<button class="m2gc ${q.need || q.over ? '' : 'calm'}" data-mg="${esc(g)}" style="border-left:3px solid ${gcol(g)}"><span class="m2gh">${gdot(g)}<span style="flex:1"></span>${q.over ? `<span class="m2gb">기한 초과 ${q.over}</span>` : q.need ? `<span class="m2gb">면담 필요 ${q.need}</span>` : '<span class="m2gb ok">양호</span>'}</span>
          <span class="m2gn"><span>인원<b>${q.n}</b></span><span>면담 필요<b class="${q.need ? 't-lo' : ''}">${q.need}</b></span><span>예약<b>${q.bk}</b></span><span>기간 내 면담<b class="c-ok">${q.cm}</b></span></span><span class="m2pb"><i style="width:${pc}%"></i></span>
          <span class="m2gf">최근 ${cfg.cycle}일 면담 완료 <b>${q.done}/${q.n}명</b> · 누적 <b>${q.cnt}회</b></span></button>`; }).join('')}</div>`;
    } else {
      const L = rows.filter(r => r.x.group === v.mmg).sort((a, b) => rk(a) - rk(b) || (a.due || a.next || '9').localeCompare(b.due || b.next || '9') || a.name.localeCompare(b.name)), q = gs(L);
      body = `<div class="card m2c" style="border-left:3px solid ${gcol(v.mmg)}"><div class="m2h">${single ? '' : '<button class="sm" id="mmback">‹ 전체 그룹</button>'}<b>${gdot(v.mmg)} 면담</b><span class="m2chips"><span>인원 <b>${q.n}</b></span><span>면담 필요 <b class="${q.need ? 't-lo' : ''}">${q.need}</b></span><span>예약 <b>${q.bk}</b></span><span>기간 내 면담 <b>${q.cm}</b></span><span>누적 <b>${q.cnt}</b></span></span><span style="flex:1"></span>${auto}</div>
        ${biErr ? `<div class="warn" style="margin:8px 14px">휴무 · 연차 정보를 불러오지 못해 자동 예약을 하지 않았습니다 (${esc(biErr)}) — 새로고침 후 다시 시도하세요</div>` : ''}
        <div class="tbs m2sc"><table class="list m2t m2big"><thead><tr><th style="text-align:left">이름 · 최근 면담 · 후속 조치</th><th>현재 귀속월 평가평균</th><th>달성률</th><th>선택 기간 면담 일정</th><th>면담 예약 · 주기</th><th title="누적 / 선택 기간">면담 횟수</th><th>상태</th></tr></thead><tbody>
        ${L.map(r => { const [s, c] = stOf(r), x = r.x, le = lastEv(r);
          return `<tr class="click" data-mh="${esc(x.name)}"><td class="l m2who"><div class="m2nm1"><b>${esc(x.name)}</b>${x.title ? `<small class="muted"> ${esc(x.title)}</small>` : ''}</div>
            <div class="m2ln"><em>최근 면담</em>${le ? esc(dLabel(le.date) + ' · ' + (one(le.detail) || le.title)) : '<span class="muted">기록 없음</span>'}</div><div class="m2ln"><em>후속 조치</em>${le && le.followup ? esc(one(le.followup)) : '<span class="muted">-</span>'}</div></td>
            <td>${x.f7 == null ? '-' : f2(x.f7)}</td><td>${m2bar(x.c8, x.ym)}</td>
            <td>${(r.queryEvents||[]).map(e=>`<div><span class="lk" data-me="${e.id}">${dLabel(e.date)} ${esc(e.time||'')} · ${esc(e.result||'')}</span></div>`).join('') || '<span class="muted">선택 기간 일정 없음</span>'}${r.need==='miss'?`<small class="t-lo">현재 기한 ${dLabel(r.due)}</small>`:''}</td>
            <td>${mgMeetNext(r)}</td><td><b>${r.cntAll}</b> / ${r.cntP}</td><td><span class="m2st ${c}">${s}</span></td></tr>`; }).join('') || '<tr><td colspan="7" class="muted" style="padding:26px">파트원이 없습니다</td></tr>'}
        </tbody></table></div><div class="muted m2ft">목표 미달 인원 = 판정일부터 <b>5근무일 안에</b> 실제 면담 (예약은 완료가 아님) · 그 외 = 주기 <b>${cfg.cycle}일</b> 기준 · ${cfg.days.map(d => C.WD[d]).join('·')} ${cfg.time}부터 ${cfg.step}분 간격 · 하루 ${cfg.perDay}명 · 연차 · 휴무 · 공휴일 피함 · 이름을 누르면 면담 내용 · 이력이 열립니다 (본인이 기록한 면담 + 팀장 · 관리자)</div></div>`;
    }
    const periodNames=new Set(rows.map(r=>r.n));
    const periodEvents=((S.mgD||{}).events||[]).filter(e=>e.kind==='m' && mgRangeHas(range,e.date) && (e.people||[]).map(normName).some(n=>periodNames.has(n))).slice().sort((a,b)=>a.date.localeCompare(b.date));
    const periodInfo=`<div class="mg-query-period mg-query-note"><b>선택 기간 면담</b><span>예정 ${periodEvents.filter(e=>e.result==='예정').length}건 · 실시 ${periodEvents.filter(e=>e.result==='실시').length}건 · 취소 ${periodEvents.filter(e=>e.result==='취소').length}건</span><button class="sm" id="mgPeriodEvents">기간 내역 보기</button><span class="muted">실시 건수는 면담 일정 기준 · 인원별 횟수는 참여 인원별 집계</span></div>`;
    box.innerHTML = mgQueryBar(v,'meetQuery',SG,v.mmg||'') + `<div class="muted mg-query-note">상태 기준일 ${S.today} · 현재 ${esc(mgPeriodLabel(curPeriod()))}<br>면담 필요·기한 초과·예약·최근 면담은 오늘 기준 / 실시 건수는 선택 기간 기준</div>` + periodInfo + kpi + body;
    mgQueryBind(box,v,'meetQuery','mmg');
    mgMeetFitHeight();
    if (!mgMeetFitBound) { window.addEventListener('resize', mgMeetFitHeight, {passive:true}); mgMeetFitBound = true; }
    $('#mgPeriodEvents',box).onclick=()=>mgKList('선택 기간 면담 내역',range.from+' ~ '+range.to,periodEvents.map(e=>({a:e.date+' '+(e.time||''),b:(e.people||[]).filter(n=>periodNames.has(normName(n))).join(', '),c:(e.result||'')+' · '+(e.title||''),go:()=>mgEvent(e.id)})));
    const mRow = r => { const [st] = stOf(r); return { a: r.x.name, b: r.x.group, c: `${st}${r.sch ? ' · 예약 ' + dLabel(r.sch.date) : ''}${r.lastM ? ' · 최근 면담 ' + dLabel(r.lastM) : ''}`, go: () => mgHist(r.x.name) }; };
    const KL = {
      need: () => mgKList('면담 필요', '예약 전', rows.filter(r => r.need && !r.sch).map(mRow)),
      over: () => mgKList('기한 초과 · 처리 필요', '', rows.filter(isOver).map(mRow)),
      bk: () => mgKList('예약된 면담', '', rows.filter(r => r.sch).map(mRow)),
      cm: () => mgKList('선택 기간 면담 실시', '', rows.filter(r => r.cntP > 0).map(r => Object.assign(mRow(r), { c: `선택 기간 ${r.cntP}회 · 누적 ${r.cntAll}회` }))),
      done: () => mgKList('주기 내 면담 완료', `최근 ${cfg.cycle}일`, rows.filter(r => r.lastM && dGap(r.lastM, S.today) < cfg.cycle).map(mRow)),
    };
    $$('[data-kl]', box).forEach(b => (b.onclick = () => KL[b.dataset.kl] && KL[b.dataset.kl]()));
    $$('[data-mg]', box).forEach(b => (b.onclick = () => { v.mmg = b.dataset.mg; drawMgr(); }));
    if ($('#mmback')) $('#mmback').onclick = () => { v.mmg = ''; drawMgr(); };
    if ($('#m2auto')) $('#m2auto').onclick = async () => { if (!BI) return toast('휴무 · 연차 정보를 불러오지 못했습니다', true); const r = await mgAutoRun(M, BI, false); if (r && r.added) { await mgLoad(true); drawMgr(); } };
    $$('[data-me]', box).forEach(b => (b.onclick = ev => { ev.stopPropagation(); mgEvent(b.dataset.me); }));
    $$('[data-mh]', box).forEach(b => (b.onclick = () => mgHist(b.dataset.mh)));
  }
  // 자동 예약 : 미달 인원(5근무일 기한) 먼저 → 주기 대상(2주 안 빈자리만) · 빈자리가 없으면 미달 인원만 임의 배정(충돌 표시) · 휴무로 기한 안 불가 → 다음 근무일(기한 초과 예외)
  async function mgAutoRun(M, BI, quiet) {
    const cfg = mgCfg(), my = S.me.mg || [], hol = new Set((BI.hol || []).map(h => h[0])), off = {};
    const put = (n, d) => (off[normName(n) + '|' + d] = 1), each = (a, b, fn) => { for (let d = a; d <= b; d = C.addDays(d, 1)) fn(d); };
    (BI.leaves || []).forEach(([n, a, b]) => each(a, b, d => put(n, d))); (BI.alts || []).forEach(([n, d]) => put(n, d)); (BI.offs || []).forEach(([n, a, b]) => each(a, b, d => put(n, d)));
    const mine = ((S.mgD || {}).events || []).filter(e => e.owner === S.me.id && e.result !== '취소'), busy = new Set(mine.map(e => e.date + ' ' + (e.time || ''))), cnt = {};
    mine.filter(e => e.kind === 'm' && e.result === '예정').forEach(e => (cnt[e.date] = (cnt[e.date] || 0) + 1));
    const slot = k => { const [h, m] = cfg.time.split(':').map(Number), t = h * 60 + m + k * cfg.step; return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
    const ok = (n, d) => mgWork(d, hol) && !off[n + '|' + d];
    const free = (n, a, b, pref) => { for (let pass = pref ? 0 : 1; pass < 2; pass++) for (let d = a; d <= b; d = C.addDays(d, 1)) { if (!ok(n, d) || (pass === 0 && !cfg.days.includes(mgDow(d))) || (cnt[d] || 0) >= cfg.perDay) continue; for (let k = 0; k < cfg.perDay; k++) { const tm = slot(k); if (!busy.has(d + ' ' + tm)) return { d, tm }; } } return null; };
    const R = M.filter(x => my.includes(x.group) && !x.u.pend).map(x => mgMeetRow(x, hol)).filter(r => !r.sch && r.need);
    R.sort((a, b) => (a.need === 'miss' ? 0 : 1) - (b.need === 'miss' ? 0 : 1) || (a.due || '').localeCompare(b.due || '') || (a.lastM || '0').localeCompare(b.lastM || '0'));
    const from = C.addDays(S.today, 1), items = [];
    for (const r of R) {
      const miss = r.need === 'miss', to = miss ? (r.due < from ? from : r.due) : C.addDays(S.today, 14);
      let p = free(r.n, from, to, true), conflict = false, late = false;
      if (!p && miss) { for (let d = from; d <= to; d = C.addDays(d, 1)) if (ok(r.n, d)) { p = { d, tm: slot(Math.min(cnt[d] || 0, cfg.perDay)) }; conflict = true; break; } }
      if (!p && miss) { const p2 = free(r.n, C.addDays(to, 1), C.addDays(to, 30), false); if (p2) { p = p2; late = true; } else { let d = C.addDays(to, 1); for (let i = 0; i < 30 && !ok(r.n, d); i++) d = C.addDays(d, 1); if (ok(r.n, d)) { p = { d, tm: slot(Math.min(cnt[d] || 0, cfg.perDay)) }; late = true; conflict = true; } } }
      if (!p) continue;
      if (miss && p.d > r.due) late = true;
      items.push({ name: r.name, date: p.d, time: p.tm, title: miss ? '목표 미달 면담' : '정기 면담', due: miss ? r.due : '', reason: miss ? '미달' : '주기', conflict, late });
      cnt[p.d] = (cnt[p.d] || 0) + 1; busy.add(p.d + ' ' + p.tm);
      if (items.length >= 60) break;
    }
    if (!items.length) { if (!quiet) toast('새로 예약할 면담이 없습니다'); return { added: 0 }; }
    try { const r = await api('mgAuto', { items: items }); const c = items.filter(i => i.conflict).length, l = items.filter(i => i.late).length;
      toast(`면담 자동 예약 ${r.added}건${c ? ` · 일정 충돌 ${c}건` : ''}${l ? ` · 기한 초과 예외 ${l}건` : ''}${r.skipped ? ` · 이미 예약 ${r.skipped}건 건너뜀` : ''}`); return r; }
    catch (e) { toast('자동 예약 실패 : ' + e.message, true); return null; }
  }
  // Unified overview: period activity plus current saved task state. Private schedules excluded.
  async function mgLeadAll(box) {
    const v = S.mgv, wide = S.me.role === '관리자', q = v.overview = v.overview || { mode: 'day', date: S.today, owner: wide ? '*' : S.me.id };
    if (!wide) q.owner = S.me.id;
    if (!['day', 'week', 'month'].includes(q.mode)) q.mode = 'day';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(q.date || '')) q.date = S.today;
    const date = q.date, range = q.mode === 'week' ? { from: wkMon(date), to: C.addDays(wkMon(date), 6) } : q.mode === 'month' ? { from: date.slice(0, 7) + '-01', to: C.addDays(C.addDays(date.slice(0, 7) + '-28', 4).slice(0, 7) + '-01', -1) } : { from: date, to: date };
    const seq = v.ovSeq = (v.ovSeq || 0) + 1, token = S.token;
    box.innerHTML = '<div class="muted" style="padding:20px">현황 불러오는 중…</div>';
    let D, cal;
    try { [D, cal] = await Promise.all([api('mgList', { from: range.from, to: range.to }), api('calList', { from: range.from, to: range.to })]); }
    catch (e) { if (S.view === 'mgr' && S.mgv === v && seq === v.ovSeq && document.body.contains(box)) box.innerHTML = `<div class="warn">현황을 불러오지 못했습니다: ${esc(e.message)}</div><button id="ovretry">다시 시도</button>`; if ($('#ovretry', box)) $('#ovretry', box).onclick = () => mgLeadAll(box); return; }
    const alive = () => S.view === 'mgr' && S.mgv === v && v.tab === 'lead' && seq === v.ovSeq && token === S.token && document.body.contains(box);
    if (!alive()) return;
    if (D.err) { box.innerHTML = `<div class="warn">${esc(D.err)}</div>`; return; }
    // Merge authorized records so existing detail editors can resolve historical IDs.
    for (const key of ['tasks','logs','events','fb']) { const merged = new Map(((S.mgD || {})[key] || []).map(x => [String(x.id), x])); for (const x of D[key] || []) merged.set(String(x.id), x); S.mgD[key] = [...merged.values()]; }
    let owners = (D.managers || []).slice();
    if (!owners.some(o => o.id === S.me.id) && (!wide || (D.tasks || []).some(t => t.owner === S.me.id) || (D.events || []).some(e => e.owner === S.me.id))) owners.push({ id: S.me.id, name: S.me.name, mg: S.me.mg || [] });
    if (!wide) owners = owners.filter(o => o.id === S.me.id);
    if (wide && q.owner !== '*' && !owners.some(o => o.id === q.owner)) q.owner = '*';
    const chosen = owners.filter(o => q.owner === '*' || o.id === q.owner), ids = new Set(chosen.map(o => o.id)), inRange = d => !!d && d >= range.from && d <= range.to;
    const tasks = (D.tasks || []).filter(t => ids.has(t.owner) && t.full && ((t.start <= range.to && mgEnd(t) >= range.from) || (D.logs || []).some(l => String(l.task) === String(t.id) && inRange(l.date))));
    const tid = new Set(tasks.map(t => String(t.id))), logs = (D.logs || []).filter(l => tid.has(String(l.task)) && inRange(l.date));
    const events = (D.events || []).filter(e => ids.has(e.owner) && e.kind !== 'p' && inRange(e.date) && e.result !== '취소');
    const feedback = (D.fb || []).filter(f => ids.has(f.owner) && inRange(f.date));
    const schedules = (cal.ev || []).filter(e => ids.has(e.owner) && !e.private && !(cal.cats || []).some(k => String(k.id) === String(e.cat) && k.private));
    const groups = [...new Set(chosen.flatMap(o => o.mg || []))];
    const unassignedGroups = wide && q.owner === '*' ? mgAllG().filter(g => !MG_NOFB.includes(g) && !groups.includes(g)) : [];
    let members = [];
    try { if (groups.length) members = (await mgQueryMembers(groups, { ...range, mode: q.mode === 'day' ? 'day' : 'month' })).filter(x => !/파트장|매니저|팀장/.test(x.title || '') && !['매니저','관리자'].includes(x.u.role)); }
    catch (e) { if (alive()) { box.innerHTML = `<div class="warn">그룹 실적을 불러오지 못했습니다: ${esc(e.message)}</div>`; } return; }
    if (!alive()) return;
    const ref = range.to < S.today ? range.to : S.today;
    const missRows = members.flatMap(x => Object.entries(mgDays(x)).filter(([d,m]) => inRange(d) && m.miss).map(([d,m]) => ({ x, d, m, f: mgFbOf(x.u.id,d) })));
    const perOwner = o => {
      const T = tasks.filter(t => t.owner === o.id), E = events.filter(e => e.owner === o.id), F = feedback.filter(f => f.owner === o.id), M = missRows.filter(r => (o.mg || []).includes(r.x.group));
      return { o, T, E, F, M, late: T.filter(t => t.status !== '완료' && mgEnd(t) < ref), edu: E.filter(e => e.kind === 'e'), meet: E.filter(e => e.kind === 'm'), cal: schedules.filter(e => e.owner === o.id), todo: M.filter(r => !r.f) };
    };
    const summaries = chosen.map(perOwner), late = tasks.filter(t => t.status !== '완료' && mgEnd(t) < ref), interviews = events.filter(e => e.kind === 'm'), education = events.filter(e => e.kind === 'e'), todo = missRows.filter(r => !r.f);
    const stat = (key, title, count, sub) => `<button class="ov-stat" data-ovsection="${key}"><small>${title}</small><b>${count}</b><span>${sub}</span></button>`;
    const empty = (n, text) => `<tr><td colspan="${n}" class="muted" style="padding:18px">${text}</td></tr>`;
    const sec = v.ovSec = ['tasks', 'logs', 'events', 'feedback', 'calendar'].includes(v.ovSec) ? v.ovSec : 'tasks';
    const SECS = [['tasks', '업무 · 진행률', tasks.length], ['logs', '코멘트 · 진행 기록', logs.length], ['feedback', '특이사항 · 피드백', feedback.length], ['events', '교육 · 면담 일정', events.length], ['calendar', '공유 일정', schedules.length]];
    // v30.83 : 현황 = 요약 4칸 + 매니저 카드 + 세부 목록은 탭 1개씩
    const wkE = C.addDays(wkMon(ref), 6), uniq = A => [...new Map(A.map(x => [x.u.id, x])).values()];
    const card = r => { const mem = uniq(members.filter(x => (r.o.mg || []).includes(x.group))), TK = mem.map(x => mgTalk(x.u.id, x.name)), need = TK.filter(t => t.k === 'need').length, done = TK.filter(t => t.k === 'done').length;
      const act = r.T.filter(t => t.status !== '완료'), wk = act.filter(t => mgEnd(t) >= ref && mgEnd(t) <= wkE).length, avg = act.length ? Math.round(act.reduce((a, t) => a + (+t.progress || 0), 0) / act.length) : null;
      const talks = (D.fb || []).filter(f => f.owner === r.o.id && inRange(f.date) && mtCnt(f.talk) >= 10).length + r.meet.filter(e => e.result === '실시').length;
      const last = [...(D.logs || []).filter(l => (D.tasks || []).some(t => t.owner === r.o.id && String(t.id) === String(l.task))).map(l => l.date), ...(D.fb || []).filter(f => f.owner === r.o.id).map(f => f.date), ...(D.events || []).filter(e => e.owner === r.o.id && e.date <= S.today).map(e => e.date)].sort().pop() || '';
      const score = r.todo.length * 3 + need + r.late.length * 2, red = n => n ? ` class="t-lo"` : '';
      return { score, html: `<button class="lvov" style="--ovg:${gcol((r.o.mg || [])[0] || '')}" data-ovperson="${esc(r.o.id)}"><div class="ovch"><b>${esc(r.o.name)}</b>${score ? `<em class="ovi">확인 필요 ${r.todo.length + need + r.late.length}</em>` : ''}<span>${(r.o.mg || []).map(g => gdot(g)).join(' ') || '<span class="muted">담당 그룹 없음</span>'}</span></div>
        <div class="ovcb"><div><small>파트원 관리</small><p><span>미달</span><b>${r.M.length}건</b></p><p><span>피드백 미작성</span><b${red(r.todo.length)}>${r.todo.length}건</b></p><p><span>면담 완료</span><b>${done} / ${mem.length}명</b></p><p><span>면담 필요</span><b${red(need)}>${need}명</b></p></div>
        <div><small>업무</small><p><span>진행 중</span><b>${act.length}건</b></p><p><span>기한 지남</span><b${red(r.late.length)}>${r.late.length}건</b></p><p><span>이번 주 마감</span><b>${wk}건</b></p><p><span>평균 진행률</span><b>${avg == null ? '-' : avg + '%'}</b></p></div>
        <div><small>활동</small><p><span>교육</span><b>${r.edu.length}건</b></p><p><span>면담 기록</span><b>${talks}건</b></p><p><span>마지막 기록</span><b${!last || dGap(last, S.today) > 7 ? ' class="t-lo"' : ''}>${last ? dLabel(last) : '없음'}</b></p></div></div><div class="ovct"><small>지금 하고 있는 업무</small>${act.length ? act.slice().sort((x, y) => mgEnd(x).localeCompare(mgEnd(y))).slice(0, 3).map(t => { const lt = mgEnd(t) < ref, dd = dGap(ref, mgEnd(t)); return `<p><span class="tt">${esc(t.title)}</span><span class="mgbar"><i style="width:${+t.progress || 0}%"></i></span><em>${+t.progress || 0}%</em><b class="${lt ? 't-lo' : dd <= 2 ? 'soon' : ''}">${lt ? '기한 ' + (-dd) + '일 지남' : dd === 0 ? '오늘 마감' : 'D-' + dd}</b></p>`; }).join('') + (act.length > 3 ? `<p class="more">+ ${act.length - 3}건 더</p>` : '') : '<p class="muted">진행 중인 업무 없음</p>'}</div></button>` }; };
    const CARDS = summaries.map(card).sort((a, b) => b.score - a.score);
    const allMem = uniq(members), needAll = allMem.filter(x => mgTalk(x.u.id, x.name).k === 'need');
    const kc = (key, cls, title, n, sub) => `<button class="ovk ${cls}" data-ovk="${key}"><small>${title}</small><b>${n}</b><span>${sub}</span></button>`;
    const kpi = `<div class="ovks">${kc('todo', todo.length ? 'red' : '', '피드백 미작성', todo.length, '미달성 기록 중 미작성')}${kc('need', needAll.length ? 'red' : '', '면담 필요', needAll.length, '마지막 면담 ' + MT_CFG().gap + '일 이상 · 기록 없음')}${kc('late', late.length ? 'amber' : '', '기한 지난 업무', late.length, ref + ' 기준 미완료')}${kc('calendar', '', '공유 일정', schedules.length, '선택 기간')}</div>`;
    const cards = `<div class="ovcs">${CARDS.map(c => c.html).join('') || '<div class="muted">매니저가 없습니다</div>'}</div>`;
    const table = (title, id, heads, rows) => `<section class="card ov-section${sec === id ? '' : ' hide'}" id="ov-${id}"><h3>${title}</h3><div class="tbs"><table class="list"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
    box.innerHTML = `<div class="card ov-filter"><div class="seg">${[['day','일간'],['week','주간'],['month','월간']].map(([k,t]) => `<button data-ovmode="${k}" class="${q.mode === k ? 'on' : ''}">${t}</button>`).join('')}</div><label>기준일 <input id="ovdate" type="date" value="${date}"></label><button id="ovtoday">오늘</button>${wide ? `<label>매니저 <select id="ovowner"><option value="*">전체 매니저</option>${owners.map(o => `<option value="${esc(o.id)}" ${q.owner === o.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>` : `<b>${esc(S.me.name)} · 내 현황</b>`}<button id="ovrefresh">새로고침</button><span class="muted">${range.from}${range.to !== range.from ? ' ~ ' + range.to : ''}</span></div>
      <div class="muted ov-note">선택 기간의 업무·교육·면담·일정·피드백을 함께 조회합니다. 업무 상태·진행률은 현재 저장값이며, 개인일정은 제외합니다. 미작성 피드백은 선택 매니저의 담당 그룹 기준입니다.${unassignedGroups.length ? `<br>담당 매니저가 지정되지 않은 그룹: <b>${esc(unassignedGroups.join(' · '))}</b>. 해당 그룹의 미작성 피드백은 파트 인원 관리에서 확인하세요.` : ''}</div>
      ${kpi}${cards}
      <div class="ov-tabs">${SECS.map(([k, t, n]) => `<button data-ovsec="${k}" class="${sec === k ? 'on' : ''}">${t}<b>${n}</b></button>`).join('')}</div>
      ${table('업무 · 진행률','tasks',['담당자','업무','기간','상태 · 진행률','최근 코멘트'],tasks.map(t => { const L = (D.logs || []).filter(l => String(l.task) === String(t.id)).sort((a,b) => b.date.localeCompare(a.date) || +b.id - +a.id); return `<tr class="click" data-ovtask="${t.id}"><td>${esc(mgName(t.owner))}</td><td class="l"><b>${esc(t.title)}</b></td><td>${dLabel(t.start)} ~ ${dLabel(mgEnd(t))}${t.delayPlan && t.delayPlan > t.due ? ' · 연장' : ''}</td><td>${stChip(t)} ${pbar(t.progress)}</td><td class="l">${L[0] ? esc(L[0].text) : '-'}</td></tr>`; }).join('') || empty(5,'선택 기간의 업무가 없습니다'))}
      ${table('코멘트 · 진행 기록','logs',['처리일자','담당자','업무','내용'],logs.slice().sort((a,b) => b.date.localeCompare(a.date) || +b.id - +a.id).map(l => { const t = tasks.find(t => String(t.id) === String(l.task)); return `<tr class="click" data-ovlog="${l.id}"><td>${dLabel(l.date)}</td><td>${esc(mgName(t.owner))}</td><td>${esc(t.title)}</td><td class="l ov-text">${esc(l.text)}</td></tr>`; }).join('') || empty(4,'선택 기간의 코멘트가 없습니다'))}
      ${table('교육 · 면담','events',['일자','담당자','구분','제목 · 대상자','내용 · 후속 조치','결과'],events.map(e => `<tr class="click" data-ovevent="${e.id}"><td>${dLabel(e.date)} ${esc(e.time || '')}</td><td>${esc(mgName(e.owner))}</td><td>${e.kind === 'm' ? '면담' : '교육'}</td><td class="l"><b>${esc(e.title)}</b><div>${esc((e.people || []).join(' · '))}</div></td><td class="l ov-text">${esc(e.detail)}${e.followup ? '<div class="muted">후속: ' + esc(e.followup) + '</div>' : ''}</td><td>${esc(e.result)}</td></tr>`).join('') || empty(6,'선택 기간의 교육·면담 기록이 없습니다'))}
      ${table('특이사항 · 업무 피드백','feedback',['업무일','그룹 · 이름','작성자','환산 / 목표','특이사항','피드백','상태'],feedback.map(f => `<tr class="click" data-ovfb="${esc(f.userId)}|${f.date}"><td>${dLabel(f.date)}</td><td>${esc(f.group)} · <b>${esc(f.name)}</b></td><td>${esc(f.by || mgName(f.owner))}</td><td>${f.f7 == null ? '-' : f2(f.f7)} / ${f.tg || '-'}</td><td class="l ov-text">${f.na ? '해당 없음' : esc(f.note)}</td><td class="l ov-text">${esc(f.fb)}</td><td>작성완료</td></tr>`).join('') || empty(7,'선택한 업무일의 피드백이 없습니다'))}
      ${todo.length && sec === 'feedback' ? `<div class="card ov-section"><h3>미달성 피드백 미작성 ${todo.length}건</h3>${todo.map(r => `<button class="sm" data-ovfb="${esc(r.x.u.id)}|${r.d}">${esc(r.x.group)} · ${esc(r.x.name)} · ${dLabel(r.d)}</button>`).join(' ')}</div>` : ''}
      ${table('공유 일정','calendar',['기간','작성자','구분','제목','내용'],schedules.map(e => `<tr class="click" data-ovcal="${e.id}"><td>${dLabel(e.d)}${e.e > e.d ? ' ~ ' + dLabel(e.e) : ''} ${esc(e.tm || '')}</td><td>${esc(e.by)}</td><td>${esc(((cal.cats || []).find(k => String(k.id) === String(e.cat)) || {}).name || '')}</td><td class="l">${esc(e.title)}</td><td class="l ov-text">${esc(e.memo)}</td></tr>`).join('') || empty(5,'선택 기간의 공유 일정이 없습니다'))}
      <div class="card ov-links"><b>일일업무현황 연결</b><span>${dLabel(date)} · ${date > S.today ? '미래 날짜의 실적은 조회할 수 없습니다.' : '기준일과 같은 날짜로 이동합니다.'}</span><button id="ovdaily" ${date > S.today ? 'disabled' : ''}>${dLabel(date)} 일일업무현황 보기</button></div>`;
    const redraw = () => mgLeadAll(box);
    $$('[data-ovmode]',box).forEach(b => b.onclick = () => { q.mode = b.dataset.ovmode; redraw(); });
    $('#ovdate',box).onchange = e => { if (e.target.value) { q.date = e.target.value; redraw(); } };
    $('#ovtoday',box).onclick = () => { q.date = S.today; redraw(); };
    $('#ovrefresh',box).onclick = () => { mgQueryRefresh(range); redraw(); };
    if ($('#ovowner',box)) $('#ovowner',box).onchange = e => { q.owner = e.target.value; redraw(); };
    $$('[data-ovperson]',box).forEach(b => b.onclick = () => { q.owner = b.dataset.ovperson; redraw(); });
    $$('[data-ovsection]',box).forEach(b => b.onclick = () => $('#ov-' + b.dataset.ovsection,box)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    $$('[data-ovsec]',box).forEach(b => b.onclick = () => { v.ovSec = b.dataset.ovsec; redraw(); });
    $$('[data-ovk]',box).forEach(b => b.onclick = () => { const k = b.dataset.ovk; if (k === 'need') return ovNeedList(needAll); if (k === 'todo') return ovTodoList(todo); if (k === 'late') return ovLateList(late, ref); v.ovSec = k; redraw(); });
    $$('[data-ovtask]',box).forEach(b => b.onclick = () => planForm(b.dataset.ovtask));
    $$('[data-ovlog]',box).forEach(b => b.onclick = () => planLog(b.dataset.ovlog));
    $$('[data-ovevent]',box).forEach(b => b.onclick = () => mgEvent(b.dataset.ovevent));
    $$('[data-ovfb]',box).forEach(b => b.onclick = () => { const [u,d] = b.dataset.ovfb.split('|'); mgFbOpen(u,d); });
    $$('[data-ovcal]',box).forEach(b => b.onclick = () => { const e = schedules.find(e => String(e.id) === b.dataset.ovcal); if (!e) return; v.c = { view:'m', cur:e.d, sel:e.d, ev:e.id, list:false, off:[], grp:'전체', mine:false }; v.tab='cal'; drawMgr(); });
    $('#ovdaily',box).onclick = () => go('dash',{ date });
  }
  // v30.84 : 현황 목록 창 — 그룹별 묶음
  const ovGroups = A => [...new Set(A)].sort((a, b) => (mgAllG().indexOf(a) + 1 || 99) - (mgAllG().indexOf(b) + 1 || 99));
  function ovListModal(title, sub, sumHtml, bodyHtml, bind) {
    modal(`<h3>${esc(title)} <small class="muted">${esc(sub)}</small></h3>${sumHtml ? `<div class="ovl-sum">${sumHtml}</div>` : ''}<div class="ovl-w">${bodyHtml || '<div class="muted" style="padding:20px">없습니다</div>'}</div><div class="acts"><button data-c>닫기</button></div>`, (bg, close) => { $('[data-c]', bg).onclick = close; bind(bg, close); }, 'wide');
  }
  function ovNeedList(L) {
    const G = ovGroups(L.map(x => x.group)), T = new Map(L.map(x => [x.u.id, mgTalk(x.u.id, x.name)]));
    const ord = x => { const t = T.get(x.u.id); return t.gap == null ? 9999 : t.gap; };
    ovListModal('면담 필요', `마지막 면담 ${MT_CFG().gap}일 이상 · 기록 없음 · ${L.length}명`, G.map(g => `<span>${gdot(g)} <b>${L.filter(x => x.group === g).length}</b></span>`).join(''),
      `<table class="list ovl-t"><thead><tr><th class="l">이름</th><th>이번 귀속월</th><th>마지막 면담</th><th>지난 날</th></tr></thead><tbody>${G.map(g => `<tr class="ovl-gh"><td colspan="4">${gdot(g)} · ${L.filter(x => x.group === g).length}명</td></tr>` + L.filter(x => x.group === g).sort((a, b) => ord(b) - ord(a)).map(x => { const t = T.get(x.u.id); return `<tr class="click" data-ovn="${esc(x.u.id)}"><td class="l"><b>${esc(x.name)}</b></td><td>${t.cnt}/${t.per}</td><td>${t.last ? dLabel(t.last) : '<span class="muted">없음</span>'}</td><td class="${t.gap == null || t.gap >= MT_CFG().gap ? 't-lo' : ''}">${t.gap == null ? '기록 없음' : t.gap + '일'}</td></tr>`; }).join('')).join('')}</tbody></table>`,
      (bg, close) => $$('[data-ovn]', bg).forEach(b => (b.onclick = () => { close(); mgFbOpen(b.dataset.ovn, S.today); })));
  }
  function ovTodoList(rows) {
    const P = new Map(); rows.forEach(r => { let o = P.get(r.x.u.id); if (!o) P.set(r.x.u.id, o = { x: r.x, d: [] }); o.d.push(r.d); });
    const L = [...P.values()], G = ovGroups(L.map(o => o.x.group));
    ovListModal('피드백 미작성', `미달성 기록 중 미작성 · ${rows.length}건 · ${L.length}명`, G.map(g => `<span>${gdot(g)} <b>${L.filter(o => o.x.group === g).reduce((a, o) => a + o.d.length, 0)}</b>건</span>`).join(''),
      `<table class="list ovl-t"><thead><tr><th class="l">이름</th><th>건수</th><th class="l">날짜 (누르면 기록 창)</th></tr></thead><tbody>${G.map(g => `<tr class="ovl-gh"><td colspan="3">${gdot(g)} · ${L.filter(o => o.x.group === g).length}명 · ${L.filter(o => o.x.group === g).reduce((a, o) => a + o.d.length, 0)}건</td></tr>` + L.filter(o => o.x.group === g).sort((a, b) => b.d.length - a.d.length).map(o => `<tr><td class="l"><b>${esc(o.x.name)}</b></td><td><b class="${o.d.length >= 3 ? 't-lo' : ''}">${o.d.length}</b></td><td class="l">${o.d.sort().map(d => `<button class="sm ovl-d" data-ovt="${esc(o.x.u.id)}|${d}">${dLabel(d)}</button>`).join(' ')}</td></tr>`).join('')).join('')}</tbody></table>`,
      (bg, close) => $$('[data-ovt]', bg).forEach(b => (b.onclick = () => { const [u, d] = b.dataset.ovt.split('|'); close(); mgFbOpen(u, d); })));
  }
  function ovLateList(T, ref) {
    const O = ovGroups([]), L = T.slice().sort((a, b) => mgEnd(a).localeCompare(mgEnd(b)));
    ovListModal('기한 지난 업무', `${ref} 기준 미완료 · ${L.length}건`, '',
      L.length ? `<table class="list ovl-t"><thead><tr><th class="l">업무</th><th>담당 매니저</th><th>마감일</th><th>지난 날</th><th>진행률</th></tr></thead><tbody>${L.map(t => `<tr class="click" data-ovlt="${t.id}"><td class="l"><b>${esc(t.title)}</b></td><td>${esc(mgName(t.owner))}</td><td>${dLabel(mgEnd(t))}</td><td class="t-lo">${dGap(mgEnd(t), ref)}일</td><td>${+t.progress || 0}%</td></tr>`).join('')}</tbody></table>` : '',
      (bg, close) => $$('[data-ovlt]', bg).forEach(b => (b.onclick = () => { close(); planForm(b.dataset.ovlt); })));
  }
  // ---------- 화면
  async function renderMgr(opt) {
    const main = $('#main'); S.mgv = S.mgv || { tab: 'fb', cal: 'month', calD: S.today, grp: '' };
    if (opt && opt.tab) S.mgv.tab = opt.tab;
    main.innerHTML = pageHead('매니저 관리') + '<div class="pgb"><div class="muted" style="padding:20px">불러오는 중…</div></div>';
    await mgLoad(true); if (S.view !== 'mgr') return; drawMgr();
  }
  const mgTabs = () => [['fb', '파트 인원 관리'], ['cal', '일정관리'], ['plan', '월간·주간계획'], ['lead', '현황']];   // v36.00 : 파트 인원 관리 맨 앞   // v30.83 : 일정관리 맨 앞   // v30.78 : 그룹 업무관리 + 파트원 면담관리 → 파트 인원 관리
  function mgTabN() { const n = calAlerts().length; $$('[data-mgt="cal"] .mgtn, [data-mt="cal"] .mgtn').forEach(x => { x.textContent = n; x.classList.toggle('hide', !n); }); }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-mgt]'); if (!b || !S.me) return; S.mgv = S.mgv || { tab: 'fb', cal: 'month', calD: S.today, grp: '' }; S.mgv.tab = b.dataset.mgt; if (S.view === 'mgr' && S.mgD) drawMgr(); else go('mgr', { tab: b.dataset.mgt }); });
  function drawMgr() {
    const D = S.mgD, main = $('#main'), v = S.mgv, ro = isRO(), lead = S.me.role === '관리자';
    const TABS = mgTabs(), top = !!$('.czn');   // v28.74 : 탭은 위 흰 막대(세부 메뉴)로 올림 · 보기 전용 화면은 그대로
    if (['tasks','all'].includes(v.tab)) v.tab = 'plan';
    if (!TABS.some(t => t[0] === v.tab)) v.tab = TABS[0][0];
    const head = `<div class="ph mgph"><div class="mg-heading-row"><h1>${esc(TABS.find(t => t[0] === v.tab)[1])}</h1><button id="mgab">처리 필요 <b id="mgAlertCount">${(S.mgAl || []).length}</b></button><div class="mg-local-actions" aria-label="현재 메뉴 작업"></div>${ro ? '<span class="chip none mg-view-note">팀장 보기 · 일정관리만 등록 · 수정</span>' : ''}</div>${top ? '' : `<div class="seg mgseg">${TABS.map(([k, t]) => `<button data-mt="${k}" class="${v.tab === k ? 'on' : ''}">${t}${k === 'cal' ? `<i class="mgtn${calAlerts().length ? '' : ' hide'}">${calAlerts().length}</i>` : ''}</button>`).join('')}</div>`}</div>`;
    if (D.err) { main.innerHTML = head + `<div class="pgb"><div class="warn">${esc(D.err)}</div></div>`; return; }
    main.innerHTML = head.replace('class="ph"', 'class="ph mgph"') + `<div class="pgb mgpg" id="mgbody"></div>`; if (top) setNav();
    $$('[data-mt]').forEach(b => (b.onclick = () => { v.tab = b.dataset.mt; drawMgr(); }));
    $('#mgab').onclick = mgAlertsOpen;
    const currentTab = v.tab, box = $('#mgbody');
    const rendered = ({ fb: mgFbTab, meet: mgMeet, home: mgHome, tasks: mgTasks, group: mgGroup, cal: mgCal, plan: mgPlan, all: mgAll, lead: mgLeadAll })[currentTab](box);
    Promise.resolve(rendered).then(() => { if (S.view === 'mgr' && S.mgv === v && v.tab === currentTab && document.body.contains(box)) mgLocalActions(box, currentTab); }).catch(e => toast(e.message, true));
    mgBadge();
  }
  function mgLocalActions(box, tab) {
    // A stale asynchronous renderer must not replace the current menu's actions.
    if (!box || !document.body.contains(box) || S.mgv.tab !== tab) return;
    const bar = $('#main > .mgph .mg-local-actions'); if (!bar) return;
    const actions = [];
    if (tab === 'meet') {
      if (!isRO() && !S.pv) actions.push(['meet', '＋ 면담 등록']);
      if (S.me.role === '관리자' && !isRO()) actions.push(['cfg', '⚙ 면담 기준']);
    }
    if (tab === 'plan' && !isRO() && !S.pv) actions.push(['task', '＋ 업무 등록']);
    if (tab === 'cal') {
      if (calCanW()) actions.push(['schedule', '＋ 일정 등록']);
      if (!isRO() && !S.pv) actions.push(['edu', '＋ 교육 기록']);
    }
    bar.innerHTML = actions.map(([k, text], i) => `<button class="sm${i === 0 && k !== 'cfg' ? ' primary' : ''}" data-mgact="${k}">${text}</button>`).join('');
    $$('[data-mgact]', bar).forEach(b => (b.onclick = () => { const k = b.dataset.mgact; if (k === 'cfg') mgCfgModal(() => drawMgr()); else if (k === 'meet') mgEvent(null, { kind: 'm' }); else if (k === 'edu') mgEvent(null, { kind: 'e' }); else if (k === 'task') planForm(null); else if (k === 'schedule') calForm(null, S.mgv.c.sel); }));
  }
  const mgChip = (k, t) => `<span class="mgk ${k}">${esc(t || MGK[k][0])}</span>`;
  const stChip = t => `<span class="mgst ${t.status === '완료' ? 'done' : mgLate(t) ? 'late' : t.status === '진행 중' ? 'ing' : 'wait'}">${plSt(t)[0]}</span>`;
  const priChip = p => p && p !== '보통' ? `<span class="mgpr p${PRI[p]}">${PRN[p] || p}</span>` : '';
  const pbar = n => `<span class="mgbar"><i style="width:${+n || 0}%"></i></span><small>${+n || 0}%</small>`;
  const lastLog = id => { const L = mgLogs(id); return L.length ? L[L.length - 1].date : ''; };
  // 7일 기록 없음 : 진행 중 업무(또는 시작일이 지난 예정 업무) 중 마지막 진행 기록(없으면 시작일) 이후 7일 경과 · 새로 등록한 업무는 바로 경고하지 않음
  const mgStale = t => { if (t.status === '완료') return false; if (t.status === '예정' && t.start > S.today) return false; const base = lastLog(t.id) || t.start || (t.at || '').slice(0, 10); return !!base && dGap(base, S.today) >= 7; };
  function mgHome(box) {
    const { T, E } = mgMine(), W = mgWeek(), late = T.filter(mgLate), today = W.filter(x => x.k === 'today'), pln = T.filter(t => t.status === '예정' && !mgLate(t)).sort((a, b) => (a.start < b.start ? -1 : 1)), ing = T.filter(t => t.status === '진행 중' && !mgLate(t)).sort((a, b) => (PRI[b.priority] - PRI[a.priority]) || (mgEnd(a) < mgEnd(b) ? -1 : 1));
    const MS = (S.mgMiss && S.mgMiss.L) || [];
    box.innerHTML = `<div class="wkpi mgkpi"><span>목표 미달 피드백 <b class="${mgMissTodo().length ? 'c3' : ''}">${mgMissTodo().length}</b></span><span>오늘 <b>${today.length}</b></span><span>이번 주 <b>${W.filter(x => x.k === 'week').length}</b></span><span>기한 지남 <b class="${late.length ? 'c3' : ''}">${late.length}</b></span><span>진행 중 <b class="c1">${T.filter(t => t.status === '진행 중').length}</b></span><span id="mgdue">면담 필요 <b>…</b></span></div>
      <div class="mg2"><div>
        ${MS.length ? `<div class="card mgc ${mgMissTodo().length ? 'late' : ''}"><div class="mgch"><b>🔔 전일(${dLabel(S.mgMiss.day)}) 개인 목표 미달</b><span class="muted">면담 · 피드백을 남기면 완료로 바뀝니다 · 기록은 그 사람 이력에 쌓임</span></div>${MS.map((r, i) => `<div class="mgrow"><b>${esc(r.x.name)}</b><span class="muted">${esc(r.x.group)}</span><span>평가평균 <b class="t-lo">${f2(r.v)}</b> / 목표 ${r.t} (${pct(r.v / r.t)})</span><span style="flex:1"></span>${r.fb ? `<span class="mgst done">피드백 완료 ${dLabel(r.fb.date)}</span>` : `<button class="primary sm" data-mf="${i}">피드백 작성</button>`}</div>`).join('')}</div>` : ''}
        ${late.length ? `<div class="card mgc late"><div class="mgch"><b>⚠ 기한 지난 업무</b><span class="muted">지연 사유 · 처리 예정일을 적어 두세요 (완료 전까지 계속 표시)</span></div>${late.map(t => `<div class="mgrow" data-tk="${t.id}">${priChip(t.priority)}<b>${esc(t.title)}</b><span class="t-lo">${dLabel(mgEnd(t))} 마감 · ${dGap(mgEnd(t), S.today)}일 지남</span>${t.delayReason ? `<span class="muted">사유 : ${esc(t.delayReason)}${t.delayPlan ? ' → ' + dLabel(t.delayPlan) : ''}</span>` : '<span class="mgst late">사유 없음</span>'}</div>`).join('')}</div>` : ''}
        <div class="card mgc"><div class="mgch"><b>진행 중 업무</b><span class="muted">줄 오른쪽 칸에 오늘 한 일을 적고 Enter → 진행 기록</span></div>${ing.length ? ing.map(t => `<div class="mgrow"><span class="lk" data-tk="${t.id}">${priChip(t.priority)}<b>${esc(t.title)}</b></span><span class="muted">${dLabel(mgEnd(t))}까지</span>${pbar(t.progress)}<input class="mgql" data-ql="${t.id}" placeholder="+ 진행 기록 (Enter)" maxlength="300"></div>`).join('') : '<div class="muted" style="padding:14px">진행 중인 업무가 없습니다. [＋ 업무]로 등록하세요.</div>'}</div>
        ${pln.length ? `<div class="card mgc"><div class="mgch"><b>예정 업무</b><span class="muted">아직 시작 전 · 시작하면 상태를 '진행 중'으로 바꾸세요</span></div>${pln.map(t => `<div class="mgrow"><span class="lk" data-tk="${t.id}">${priChip(t.priority)}<b>${esc(t.title)}</b></span><span class="muted">${dLabel(t.start)} 시작 · ${dLabel(mgEnd(t))}까지</span></div>`).join('')}</div>` : ''}
      </div><div>
        <div class="card mgc"><div class="mgch"><b>오늘 일정</b><span class="muted">${dLabel(S.today)}</span></div>${today.length ? today.map(x => `<div class="mgrow lk" data-mo="${x.type}:${x.id}">${mgChip(x.type)}<b>${esc(x.title)}</b><span class="muted">${esc(x.time || '')}</span></div>`).join('') : '<div class="muted" style="padding:14px">오늘 일정이 없습니다.</div>'}</div>
        <div class="card mgc"><div class="mgch"><b>면담 필요 그룹원</b><span class="muted">마지막 면담 ${mgCfg().cycle}일 지남 · 예정 없음</span><span style="flex:1"></span><button class="sm" data-mt2="group">그룹관리 ›</button></div><div id="mgduel"><div class="muted" style="padding:14px">불러오는 중…</div></div></div>
      </div></div>`;
    $$('[data-tk]', box).forEach(b => (b.onclick = () => mgTask(b.dataset.tk)));
    $$('[data-mf]', box).forEach(b => (b.onclick = () => mgMissFb(MS[+b.dataset.mf])));
    $$('[data-mo]', box).forEach(b => (b.onclick = () => { const [t, id] = b.dataset.mo.split(':'); t === 'w' ? mgTask(id) : mgEvent(id); }));
    $$('[data-mt2]', box).forEach(b => (b.onclick = () => { S.mgv.tab = b.dataset.mt2; drawMgr(); }));
    $$('[data-ql]', box).forEach(inp => (inp.onkeydown = async e => { if (e.key !== 'Enter' || !inp.value.trim()) return; inp.disabled = true; try { await api('mgSave', { op: 'log', task: inp.dataset.ql, text: inp.value.trim() }); toast('진행 기록 저장'); await mgLoad(true); drawMgr(); } catch (er) { toast(er.message, true); inp.disabled = false; } }));
    mgMembers(S.me.mg || []).then(M => { const due = M.filter(x => x.due); const el = $('#mgduel'); if (!el) return; $('#mgdue').innerHTML = `면담 필요 <b class="${due.length ? 'c3' : ''}">${due.length}</b>`;
      el.innerHTML = due.length ? due.slice(0, 8).map(x => `<div class="mgrow lk" data-ph="${esc(x.name)}"><b>${esc(x.name)}</b><span class="muted">${esc(x.group)}</span><span class="${x.lastM ? '' : 't-lo'}">${x.lastM ? '마지막 ' + dLabel(x.lastM) + ' (' + dGap(x.lastM, S.today) + '일 전)' : '면담 기록 없음'}</span></div>`).join('') + (due.length > 8 ? `<div class="muted" style="padding:6px 14px">외 ${due.length - 8}명</div>` : '') + `<div style="padding:8px 14px"><button class="primary sm" id="mgauto2">면담 자동 배치</button></div>` : '<div class="muted" style="padding:14px">면담 주기를 넘긴 그룹원이 없습니다 👍</div>';
      $$('[data-ph]', el).forEach(b => (b.onclick = () => mgHist(b.dataset.ph))); if ($('#mgauto2')) $('#mgauto2').onclick = () => mgAuto(M); });
  }
  function mgTasks(box) {
    const D = S.mgD, adm = S.me.role === '관리자', v = S.mgv;
    let T = adm ? D.tasks.filter(t => t.full) : D.tasks.filter(t => t.owner === S.me.id);
    const owners = [...new Set(T.map(t => t.owner))];
    if (adm && v.own && owners.includes(v.own)) T = T.filter(t => t.owner === v.own);
    const showDone = !!v.done; const L = T.filter(t => showDone || t.status !== '완료').sort((a, b) => (mgLate(b) - mgLate(a)) || (a.status === '완료') - (b.status === '완료') || (PRI[b.priority] - PRI[a.priority]) || (mgEnd(a) < mgEnd(b) ? -1 : 1));
    box.innerHTML = `<div class="toolbar">${adm ? `<select id="mgown"><option value="">매니저 전체</option>${owners.map(o => `<option value="${o}" ${v.own === o ? 'selected' : ''}>${esc(mgName(o))}</option>`).join('')}</select>` : ''}<label class="row" style="gap:4px"><input type="checkbox" id="mgdone" ${showDone ? 'checked' : ''}>완료 포함</label><span class="muted">예정 → 진행 중 → 완료 · 승인 없음 · 마감일은 스케줄러에 자동 표시</span></div>
      <div class="card" style="padding:0;overflow:auto"><table class="list"><thead><tr>${adm ? '<th>매니저</th>' : ''}<th>우선순위</th><th>업무명</th><th>기간</th><th>상태</th><th>진행률</th><th>최근 기록</th><th>지연 사유</th></tr></thead><tbody>
      ${L.map(t => { const ll = lastLog(t.id), stale = mgStale(t); return `<tr class="click" data-tk="${t.id}">${adm ? `<td>${esc(mgName(t.owner))}</td>` : ''}<td>${priChip(t.priority) || '후순위'}</td><td><b>${esc(t.title)}</b></td><td>${dLabel(t.start)} ~ ${dLabel(mgEnd(t))}</td><td>${stChip(t)}</td><td>${pbar(t.progress)}</td><td class="${stale ? 't-lo' : ''}">${ll ? dLabel(ll) : '없음'}${stale ? ' ⚠' : ''}</td><td>${mgLate(t) ? (t.delayReason ? esc(t.delayReason) : '<span class="t-lo">미입력</span>') : '-'}</td></tr>`; }).join('') || `<tr><td colspan="8" class="muted" style="padding:24px">업무가 없습니다</td></tr>`}
      </tbody></table></div><div class="muted" style="margin-top:6px">⚠ = 7일 넘게 진행 기록 없음 (팀장 현황에도 표시)</div>`;
    if ($('#mgown')) $('#mgown').onchange = e => { v.own = e.target.value; drawMgr(); };
    $('#mgdone').onchange = e => { v.done = e.target.checked; drawMgr(); };
    $$('[data-tk]', box).forEach(b => (b.onclick = () => mgTask(b.dataset.tk)));
  }
  async function mgGroup(box) {
    const v = S.mgv, adm = S.me.role === '관리자', myG = S.me.mg || [], cfg = mgCfg();
    const allG = C.GROUP_LIST.filter(g => g !== '팀장'), G = adm ? (v.grp ? [v.grp] : (myG.length && !v.grpAll ? myG : allG)) : myG;
    box.innerHTML = '<div class="muted" style="padding:20px">그룹원 불러오는 중…</div>';
    const M = await mgMembers(G); if (S.view !== 'mgr' || S.mgv.tab !== 'group') return;
    const due = M.filter(x => x.due);
    M.sort((a, b) => (b.due - a.due) || ((a.lastM || '0') < (b.lastM || '0') ? -1 : 1));
    box.innerHTML = `<div class="toolbar">${adm ? `<select id="mggrp"><option value="">${myG.length ? '내 담당 그룹' : '전체 그룹'}</option>${myG.length ? '<option value="*" ' + (v.grpAll ? 'selected' : '') + '>전체 그룹</option>' : ''}${allG.map(g => `<option ${v.grp === g ? 'selected' : ''}>${g}</option>`).join('')}</select>` : `<b>담당 그룹 : ${esc(myG.join(', ') || '없음')}</b>`}
        <div class="wkpi" style="flex:0 1 auto"><span>인원 <b>${M.length}</b></span><span>면담 필요 <b class="${due.length ? 'c3' : ''}">${due.length}</b></span><span>최근 ${cfg.cycle}일 면담 <b class="c1">${M.filter(x => x.lastM && dGap(x.lastM, S.today) < cfg.cycle).length}</b></span><span>예정 면담 <b>${M.filter(x => x.nextM).length}</b></span></div>
        <span style="flex:1"></span>${isRO() ? '' : `<button id="mgedu">＋ 그룹 교육</button><button class="primary" id="mgauto">🗓 면담 자동 배치</button>`}</div>
      <div class="muted" style="margin:-4px 0 8px">면담 기준 (팀장 · 관리자 설정) : 주기 <b>${cfg.cycle}일</b> · 하루 최대 <b>${cfg.perDay}명</b> · <b>${cfg.days.map(d => C.WD[d]).join('·')}</b> ${cfg.time}부터 · 1명당 <b>${cfg.step}분</b> · 연차 · 휴무 · 공휴일 피함</div>
      <div class="card" style="padding:0;overflow:auto"><table class="list"><thead><tr><th>이름</th><th>그룹</th><th>직책</th><th>이번 달 평가평균</th><th>달성률</th><th>마지막 면담</th><th>면담 횟수</th><th>다음 면담</th><th>마지막 교육</th><th>상태</th></tr></thead><tbody>
      ${M.map(x => `<tr class="click" data-ph="${esc(x.name)}"><td><b>${esc(x.name)}</b>${x.u.pend ? ' <span class="rtag pendt">미가입</span>' : ''}</td><td>${gdot(x.group)}</td><td>${esc(x.title)}</td><td>${x.f7 == null ? '-' : f2(x.f7)}</td><td class="${x.c8 == null ? '' : rateCls(x.c8, x.ym) + 't'}">${x.c8 == null ? '-' : pct(x.c8)}</td>
        <td>${x.lastM ? dLabel(x.lastM) + ` <small class="muted">(${dGap(x.lastM, S.today)}일)</small>` : '<span class="muted">없음</span>'}</td><td>${x.cntM}</td><td>${x.nextM ? dLabel(x.nextM) : '-'}</td><td>${x.lastE ? dLabel(x.lastE) : '-'}</td><td>${x.due ? '<span class="mgst late">면담 필요</span>' : x.nextM ? '<span class="mgst ing">예정</span>' : '<span class="mgst done">양호</span>'}</td></tr>`).join('') || '<tr><td colspan="10" class="muted" style="padding:24px">그룹원이 없습니다 (매니저 담당 그룹 확인)</td></tr>'}
      </tbody></table></div><div class="muted" style="margin-top:6px">이름을 누르면 면담 · 교육 누적 이력 (인사평가 때 참고) · 평가평균 · 달성률은 업무데이터에서 자동</div>`;
    if ($('#mggrp')) $('#mggrp').onchange = e => { const x = e.target.value; v.grpAll = x === '*'; v.grp = x === '*' ? '' : x; mgGroup(box); };
    $$('[data-ph]', box).forEach(b => (b.onclick = () => mgHist(b.dataset.ph)));
    if ($('#mgauto')) { $('#mgauto').onclick = () => mgAuto(M); $('#mgedu').onclick = () => mgEvent(null, { kind: 'e', title: '그룹 교육', people: M.filter(x => !x.u.pend || true).map(x => x.name) }); }
  }
  function mgCfgModal(after) {
    const c = mgCfg(), ok = S.me.role === '관리자' && !isRO();
    if (!ok) return toast('면담 기준은 관리자가 정합니다', true);
    modal(`<h3>⚙ 면담 기준 (모든 매니저 공통)</h3><div class="note">팀장 · 관리자가 정하면 모든 매니저의 '면담 필요' 판정 · 자동 배치 · 팀장 현황 실시율에 똑같이 적용됩니다.${c.by ? `<br><span class="muted">마지막 변경 : ${esc(c.by)} · ${esc(String(c.at || '').slice(0, 16))}</span>` : ''}</div>
      <div class="fields2"><div class="fld"><label>면담 주기 (일 · 직접 입력)</label><input id="cc" type="number" min="1" max="400" step="1" value="${c.cycle}" list="ccl"><datalist id="ccl">${[3, 5, 7, 10, 14, 30, 90, 180].map(n => `<option value="${n}">`).join('')}</datalist><small class="muted">1~400일 · 예) 7 = 매주 · 10 · 30 = 매달</small></div>
      <div class="fld"><label>하루 최대 면담 인원</label><select id="cp">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<option ${n === c.perDay ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="fld"><label>첫 면담 시작 시각</label><input id="ct" type="time" value="${c.time}"></div>
      <div class="fld"><label>1명당 면담 시간</label><select id="cs">${[20, 30, 40, 60].map(n => `<option value="${n}" ${n === c.step ? 'selected' : ''}>${n}분</option>`).join('')}</select></div></div>
      <div class="muted" style="margin:-2px 0 8px">예) 16:00 시작 · 1명당 30분 · 하루 2명 → 16:00, 16:30 에 배치</div>
      <div class="fld"><label>면담 요일</label><div class="row">${[1, 2, 3, 4, 5].map(d => `<label class="row" style="gap:3px"><input type="checkbox" class="cd" value="${d}" ${c.days.includes(d) ? 'checked' : ''}>${C.WD[d]}</label>`).join('')}</div></div>
      <label class="row" style="gap:6px;margin-top:6px"><input type="checkbox" id="cm" ${c.missAlert ? 'checked' : ''}><b>전일 개인 목표 미달 인원 → 피드백 작성 알림</b> <span class="muted">(담당 매니저 화면 · 이번 주 할 일)</span></label>
      <div class="acts"><button data-r>기본값으로</button><button data-c>취소</button>${isRO() && !S.pv ? '' : ''}<button class="primary" data-s>저장</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      const save = async cfg => { try { const r = await api('mgCfgSave', { cfg }); S.mgD.cfg = r.cfg; close(); toast('면담 기준을 저장했습니다 (모든 매니저 적용)'); void mgAlertLoad(); after && after(); } catch (e) { toast(e.message, true); } };
      $('[data-r]', bg).onclick = () => { const d0 = MGCFG0; $('#cc', bg).value = d0.cycle; $('#cp', bg).value = d0.perDay; $('#ct', bg).value = d0.time; $('#cs', bg).value = d0.step; $$('.cd', bg).forEach(x => (x.checked = d0.days.includes(+x.value))); $('#cm', bg).checked = !!d0.missAlert; toast('기본값을 채웠습니다 — [저장]을 눌러야 적용됩니다'); };
      $('[data-s]', bg).onclick = () => { const d = $$('.cd', bg).filter(x => x.checked).map(x => +x.value); if (!d.length) return toast('요일을 하나 이상', true);
        const cy = Math.round(+$('#cc', bg).value); if (!(cy >= 1 && cy <= 400)) return toast('면담 주기는 1~400일', true);
        save({ cycle: cy, perDay: +$('#cp', bg).value, time: $('#ct', bg).value || '16:00', step: +$('#cs', bg).value, days: d, missAlert: $('#cm', bg).checked }); };
    }, 'wide');
  }
  // 면담 자동 배치 : 면담 필요 인원을 오래된 순으로 → 기준 요일 · 하루 N명 · 휴무 피해서 '예정 면담' 등록
  async function mgAuto(M) {
    const c = mgCfg(), L = M.filter(x => x.due).sort((a, b) => (a.lastM || '0000') < (b.lastM || '0000') ? -1 : 1);
    if (!L.length) return toast('면담 주기를 넘긴 그룹원이 없습니다');
    const from = C.addDays(S.today, 1), to = C.addDays(S.today, 42);
    let BI = null; try { BI = await api('boardInfo', { from, to }); } catch (e) { return toast('휴무 · 연차 정보를 불러오지 못해 자동 배치를 중단했습니다. 잠시 뒤 다시 시도하세요', true); }
    const off = {}; if (BI) { const put = (n, d) => (off[normName(n) + '|' + d] = 1), each = (a, b, fn) => { for (let d = a; d <= b; d = C.addDays(d, 1)) fn(d); };
      BI.leaves.forEach(([n, a, b]) => each(a, b, d => put(n, d))); BI.alts.forEach(([n, d]) => put(n, d)); BI.offs.forEach(([n, a, b]) => each(a, b, d => put(n, d))); }
    const hol = new Set(((BI && BI.hol) || []).map(h => h[0])), busy = {}; ((S.mgD || {}).events || []).filter(e => e.owner === S.me.id && e.kind === 'm' && e.result === '예정').forEach(e => (busy[e.date] = (busy[e.date] || 0) + 1));
    const plan = []; let d = from;
    const slot = (n) => { const [h, m] = c.time.split(':').map(Number), t = h * 60 + m + n * c.step; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
    const left = L.slice(); let guard = 0;
    while (left.length && d <= to && guard++ < 200) {
      const w = new Date(d + 'T00:00:00').getDay();
      if (c.days.includes(w) && !hol.has(d)) { let k = busy[d] || 0; for (let i = 0; i < left.length && k < c.perDay;) { const x = left[i]; if (off[x.n + '|' + d]) { i++; continue; } plan.push({ x, date: d, time: slot(k) }); left.splice(i, 1); k++; } }
      d = C.addDays(d, 1);
    }
    modal(`<h3>🗓 면담 자동 배치 (미리보기)</h3><div class="note">면담 필요 ${L.length}명 → 오래된 순 · ${c.days.map(x => C.WD[x]).join('·')} · 하루 ${c.perDay}명 · 연차 · 휴무 · 공휴일 피함. 날짜를 바꾸거나 빼고 [등록]하면 '예정 면담'으로 들어갑니다.</div>
      <div style="max-height:52vh;overflow:auto"><table class="list"><thead><tr><th>등록</th><th>이름</th><th>마지막 면담</th><th>날짜</th><th>시각</th></tr></thead><tbody>${plan.map((p, i) => `<tr><td><input type="checkbox" class="ap" data-i="${i}" checked></td><td><b>${esc(p.x.name)}</b> <small class="muted">${esc(p.x.group)}</small></td><td>${p.x.lastM ? dLabel(p.x.lastM) : '없음'}</td><td><input type="date" class="ad" data-i="${i}" value="${p.date}"></td><td><input type="time" class="at" data-i="${i}" value="${p.time}" style="width:100px"></td></tr>`).join('')}</tbody></table>
      ${left.length ? `<div class="warn" style="margin-top:8px">6주 안에 자리가 없어 못 넣은 사람 ${left.length}명 : ${esc(left.map(x => x.name).join(', '))} (기준에서 하루 인원을 늘려 보세요)</div>` : ''}</div>
      <div class="acts"><button data-c>취소</button><button class="primary" data-s>${plan.length}건 등록</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $('[data-s]', bg).onclick = async () => {
        const items = plan.map((p, i) => ({ p, i })).filter(({ i }) => $(`.ap[data-i="${i}"]`, bg).checked).map(({ p, i }) => ({ kind: 'm', title: '정기 면담', date: $(`.ad[data-i="${i}"]`, bg).value, time: $(`.at[data-i="${i}"]`, bg).value, people: [p.x.name], result: '예정' }));
        if (!items.length) return toast('등록할 사람이 없습니다', true);
        { const cnt = {}, seen = {}; for (const it of items) { const nm = it.people[0];
            if (!/^\d{4}-\d{2}-\d{2}$/.test(it.date) || !/^\d{2}:\d{2}$/.test(it.time)) return toast(nm + ' : 날짜 · 시각을 확인하세요', true);
            if (it.date <= S.today) return toast(nm + ' : 오늘 이전 날짜에는 예정 면담을 넣을 수 없습니다', true);
            if (hol.has(it.date)) return toast(nm + ' : ' + dLabel(it.date) + ' 은 공휴일입니다', true);
            if (off[normName(nm) + '|' + it.date]) return toast(nm + ' : ' + dLabel(it.date) + ' 은 연차 · 휴무입니다', true);
            cnt[it.date] = (cnt[it.date] || 0) + 1; if ((busy[it.date] || 0) + cnt[it.date] > c.perDay) return toast(dLabel(it.date) + ' : 하루 최대 면담 ' + c.perDay + '명을 넘습니다', true);
            const k = it.date + ' ' + it.time; if (seen[k]) return toast(dLabel(it.date) + ' ' + it.time + ' : 같은 시각에 면담이 겹칩니다', true); seen[k] = 1; } }
        try { await api('mgSave', { op: 'events', items }); close(); toast(items.length + '건 면담을 예정으로 등록했습니다'); await mgLoad(true); drawMgr(); } catch (e) { toast(e.message, true); }
      };
    }, 'wide');
  }
  // 한 사람 면담 · 교육 누적 이력 (인사평가 참고)
  function mgHist(name) {
    const n = normName(name), E = ((S.mgD || {}).events || []).filter(e => e.kind !== 'p' && e.people.includes(n)).sort((a, b) => (a.date < b.date ? 1 : -1));
    const M = E.filter(e => e.kind === 'm' && e.result === '실시');
    modal(`<h3>${esc(name)} · 면담 · 교육 이력</h3><div class="wkpi" style="justify-content:flex-start;margin-bottom:10px"><span>면담 <b>${M.length}</b>회</span><span>교육 <b>${E.filter(e => e.kind === 'e' && e.result === '실시').length}</b>회</span><span>마지막 면담 <b>${M[0] ? dLabel(M[0].date) : '-'}</b></span></div>
      <div class="mghist">${E.map(e => `<div class="mghi ${e.kind} ${e.result === '예정' ? 'plan' : ''}"><div class="mghd">${mgChip(e.kind)}<b>${dLabel(e.date)}</b> ${esc(e.time || '')} · ${esc(e.title)} <span class="muted">· ${esc(mgName(e.owner))}</span><span class="mgst ${e.result === '실시' ? 'done' : e.result === '취소' ? 'wait' : 'ing'}">${e.result}</span>${!isRO() && e.owner === S.me.id ? `<button class="sm" data-ee="${e.id}">수정</button>` : ''}</div>${e.detail ? `<div class="mgdt">${esc(e.detail).replace(/\n/g, '<br>')}</div>` : ''}${e.followup ? `<div class="mgfu">후속 조치 : ${esc(e.followup)}</div>` : ''}</div>`).join('') || '<div class="muted" style="padding:14px">기록이 없습니다</div>'}</div>
      <div class="muted" style="margin-top:6px">담당 매니저 · 팀장 · 관리자만 볼 수 있습니다 · 인사평가 때 참고</div>
      <div class="acts">${isRO() ? '' : `<button data-nm>＋ 면담 기록</button>`}<button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      if ($('[data-nm]', bg)) $('[data-nm]', bg).onclick = () => { close(); mgEvent(null, { kind: 'm', title: '면담', people: [name], result: '실시', date: S.today }); };
      $$('[data-ee]', bg).forEach(b => (b.onclick = () => { close(); mgEvent(b.dataset.ee); }));
    }, 'wide');
  }
