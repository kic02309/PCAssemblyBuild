  // ================================================================ v28.74 : 일정관리 (조립팀 일정 달력 · 구분 · 붙여넣기 · 다가오는 일정 알림)
  // 보기 = 매니저 · 관리자 · 팀장 (이사 제외) / 등록 · 구분 추가 = 같음 / 수정 · 삭제 = 작성자 + 관리자 · 팀장 / 구분 이름 · 색 = 관리자 · 팀장
  const CAL_PAL = ['#2f6fe4', '#7c4dff', '#24467f', '#64748b', '#e8902a', '#d6409f', '#0f9fb5', '#e5484d', '#5b6ee1'];
  const CAL_W = ['일', '월', '화', '수', '목', '금', '토'];
  const cDow = d => new Date(d + 'T00:00:00').getDay();
  const cSun = d => C.addDays(d, -cDow(d));
  const calAdm = () => !!(S.me && S.me.role === '관리자');
  const calCanW = () => canMgr() && !S.pv && !isRO();   // v30.77 : 팀장(보기 전용)은 일정 확인만
  const calCanE = e => !e.plan && calCanW() && (!calCat(e.cat).private || e.owner === S.me.id) && (calAdm() || e.owner === S.me.id);
  const calCat = id => id === 'plan' ? PLAN_CAT : ((S.cal || {}).cats || []).find(c => String(c.id) === String(id)) || { name: '?', color: '#64748b' };
  const calMine = e => e.grp === '전체' || calAdm() || (S.me.mg || []).includes(e.grp);    // 알림 대상 : 전체 일정 = 모두 · 그룹 일정 = 그 그룹 매니저 + 관리자 · 팀장
  const calRange = d => { const f = C.addDays(cSun(d.slice(0, 8) + '01'), -7); return { from: f, to: C.addDays(f, 55) }; };
  const calRg = e => e.e > e.d ? dLabel(e.d) + ' ~ ' + dLabel(e.e) : dLabel(e.d);
  const calHol = () => { const o = {}; (((S._mgBI || {}).v || {}).hol || []).forEach(h => (o[h[0]] = h[1] || '공휴일')); return o; };
  async function calLoad(d, force) {
    const R = calRange(d || S.today), c = S.cal;
    if (!force && c && !c.err && c.from <= R.from && c.to >= R.to && Date.now() - c.t < 300000) return c;
    try { const r = await api('calList', R); S.cal = { cats: (r.cats || []).map(k => k.color === '#12a37a' ? { ...k, color: '#24467f' } : k), ev: r.ev || [], soon: r.soon || [], from: r.from, to: r.to, t: Date.now() }; }
    catch (e) { S.cal = { err: e.message, cats: [], ev: [], soon: [], from: '', to: '', t: Date.now() }; }
    return S.cal;
  }
  const calAlerts = () => ((S.cal || {}).soon || []).filter(calMine).map(e => { const g = dGap(S.today, e.d);
    return { key: 'cal|' + e.id, o: { tag: g ? 'D-' + g : 'D-day', cls: 'cal', who: calCat(e.cat).name, text: `${e.title} · ${dLabel(e.d)}${e.tm ? ' ' + e.tm : ''}${e.e > e.d ? ' ~ ' + dLabel(e.e) : ''}${e.grp !== '전체' ? ' · ' + e.grp : ''}`, date: e.d, lv: g <= 1 ? '긴급' : '높음', act: { cal: e.id } } }; });
  const calToday = () => ((S.cal || {}).ev || []).filter(e => !e.plan && e.d <= S.today && e.e >= S.today && calMine(e));
  async function calRefresh() { await calLoad(S.mgv && S.mgv.c ? S.mgv.c.cur : S.today, true); void mgAlertLoad(); if (S.view === 'mgr' && S.mgv.tab === 'cal' && $('#mgbody')) calDraw($('#mgbody')); }
  function calGo(id) {   // 알림 → 그 일정으로
    const e = ((S.cal || {}).soon || []).concat((S.cal || {}).ev || []).find(x => String(x.id) === String(id)); if (!e) return;
    S.mgv.c = Object.assign(S.mgv.c || {}, { view: 'm', cur: e.d, sel: e.d, ev: e.id, list: true }); S.mgv.tab = 'cal'; if (S.view === 'mgr') drawMgr(); else go('mgr', { tab: 'cal' });
  }
  async function mgCal(box) {
    const v = S.mgv; v.c = v.c || { view: 'm', cur: S.today, sel: S.today, ev: null, off: [], grp: '전체', mine: false, list: calViewPref() !== 'calendar' };
    const R = calRange(v.c.cur);
    if (!S.cal || S.cal.err || !(S.cal.from <= R.from && S.cal.to >= R.to)) { box.innerHTML = '<div class="muted" style="padding:20px">일정 불러오는 중…</div>'; await calLoad(v.c.cur); if (S.view !== 'mgr' || v.tab !== 'cal') return; }
    if (!S._mgBI) mgBI().then(() => { if (S.view === 'mgr' && v.tab === 'cal' && $('#mgbody')) calDraw($('#mgbody')); }).catch(() => { });
    calDraw(box);
  }
  function calDraw(box) {
    const c = S.mgv.c, D = S.cal, T = S.today, HOL = calHol(); c.view = 'm';
    if (D.err) { box.innerHTML = `<div class="warn">${esc(D.err)}</div>`; return; }
    D.ev = D.ev.filter(e => !e.plan).concat(calPlanEv().filter(e => e.d >= D.from && e.d <= D.to));   // v28.76 : 계획 마감
    const CK = D.cats.concat(D.ev.some(e => e.plan) ? [PLAN_CAT] : []);
    const off = new Set((c.off || []).map(String));
    const scope = e => (c.grp === '전체' || e.grp === '전체' || e.grp === c.grp) && (!c.mine || e.owner === S.me.id);
    const L = D.ev.filter(e => (!calCat(e.cat).private || e.owner === S.me.id) && !off.has(String(e.cat)) && scope(e)), cover = (e, d) => e.d <= d && e.e >= d;
    const m0 = c.cur.slice(0, 8) + '01', dim = new Date(+c.cur.slice(0, 4), +c.cur.slice(5, 7), 0).getDate(), mE = c.cur.slice(0, 8) + String(dim).padStart(2, '0');
    const inM = L.filter(e => e.d <= mE && e.e >= m0), soonN = calAlerts().length;
    const card = (cls, ic, k, val, sub, go) => `<div class="m2k ${cls}" ${go ? `data-kgo="${go}"` : ''}><span class="m2ki">${ic}</span><span class="m2kt"><small>${k}</small><b>${val}<em>건</em></b><span>${sub}</span></span></div>`;
    const kpi = `<div class="m2ks c4 mcks">${card('blue', IC.cal, (+c.cur.slice(5, 7)) + '월 일정', inM.length, '필터 기준 · 기간 일정 포함')}${card('violet', IC.clip, '오늘 일정', L.filter(e => !e.plan && cover(e, T)).length, dLabel(T), 'today')}${card('amber', IC.warn, '다가오는 일정', soonN, '3일 안에 시작 · 알림 숫자', 'soon')}${card('green', IC.pen, '내가 등록', inM.filter(e => !e.plan && e.owner === S.me.id).length, (+c.cur.slice(5, 7)) + '월 · 내 이름으로 등록', 'mine')}</div>`;
    const title = ymLabel(c.cur.slice(0, 7));
    const cnt = id => D.ev.filter(e => (!calCat(e.cat).private || e.owner === S.me.id) && String(e.cat) === String(id) && scope(e)).length;
    const chips = `<span class="mcpill"><button class="mcch all ${off.size ? '' : 'on'}" data-cfa="1">전체</button>${CK.map(k => `<button class="mcch ${off.has(String(k.id)) ? 'off' : 'on'}" style="--c:${k.color}" data-cf="${k.id}"><i></i>${esc(k.name)}<em>${cnt(k.id)}</em></button>`).join('')}${calCanW() ? '<button class="sm mcfilter-action" id="mccat">⚙ 구분</button><button class="sm mcfilter-action" id="mcps">📋 붙여넣기</button>' : ''}</span>`;
    const grp = `<select class="mcg" id="mcgrp">${['전체'].concat(C.GROUP_LIST).map(g => `<option value="${g}" ${g === c.grp ? 'selected' : ''}>${g === '전체' ? '그룹 전체' : g}</option>`).join('')}</select>`;
    const bar = `<div class="mcbar mcbar09"><div class="mcnav"><button id="mcp" title="이전 달">‹</button><b>${title}</b><button id="mcn" title="다음 달">›</button></div><button id="mct">오늘</button>${grp}<label class="mcsw ${c.mine ? 'on' : ''}"><input type="checkbox" id="mcmine" ${c.mine ? 'checked' : ''}>내가 등록한 일정</label>
      <div class="mcview09" role="group" aria-label="일정 보기 방식"><button type="button" id="manager-duty-open">당직 스케줄</button><span>보기 방식</span><div>${[[1, '▤', '다이어리'], [0, '▦', '달력']].map(([k, ic, t]) => `<button data-cl="${k}" aria-pressed="${+!!c.list === k}" class="${+!!c.list === k ? 'on' : ''}"><span aria-hidden="true">${ic}</span>${t}</button>`).join('')}</div></div>${chips}</div>`;
    // 한 주 줄 : 구분 이름만 보이는 얇은 막대 · 기간 일정은 여러 칸에 걸친 막대 · 겹치는 만큼 줄 높이가 늘어남 (12줄 넘으면 +N건)
    const row = (ws, lo, hi, minH, cap) => {
      const we = C.addDays(ws, 6), ev = L.filter(e => e.d <= we && e.e >= ws).map(e => ({ e, c0: cDow(e.d < ws ? ws : e.d), c1: cDow(e.e > we ? we : e.e) }));
      ev.sort((a, b) => a.c0 - b.c0 || (b.c1 - b.c0) - (a.c1 - a.c0) || String(a.e.tm || '~').localeCompare(String(b.e.tm || '~')) || (a.e.id - b.e.id));
      const lanes = []; ev.forEach(x => { let l = 0; while ((lanes[l] = lanes[l] || []).some(r => !(x.c1 < r[0] || x.c0 > r[1]))) l++; lanes[l].push([x.c0, x.c1]); x.l = l; });
      const nl = lanes.length, shown = Math.min(nl, cap), h = Math.max(minH, 36 + shown * 17 + (nl > cap ? 20 : 8));
      let o = `<div class="mcwk" style="height:${h}px">`;
      for (let i = 0; i < 7; i++) { const d = C.addDays(ws, i), out = lo && (d < lo || d > hi);
        o += `<div class="mcdc${out ? ' out' : ''}${d === T ? ' today' : ''}${d === c.sel ? ' sel' : ''}${i === 0 || HOL[d] ? ' sun' : i === 6 ? ' sat' : ''}" data-cd="${d}"><span class="mcdn">${+d.slice(8)}</span>${HOL[d] ? `<small class="mchol">${esc(HOL[d])}</small>` : ''}${calCanW() ? `<button class="mcadd" data-ca="${d}" title="${dLabel(d)} 일정 등록">＋</button>` : ''}</div>`; }
      ev.forEach(x => { if (x.l >= cap) return; const e = x.e, k = calCat(e.cat), cl = e.d < ws, cr = e.e > we;
        o += `<button class="mcb${e.e > e.d ? ' rng' : ''}${cl ? ' cl' : ''}${cr ? ' cr' : ''}${String(c.ev) === String(e.id) ? ' pick' : ''}" data-ev="${e.id}" style="--c:${k.color};left:calc(${x.c0 / 7 * 100}% + ${cl ? 0 : 4}px);width:calc(${(x.c1 - x.c0 + 1) / 7 * 100}% - ${(cl ? 0 : 4) + (cr ? 0 : 4)}px);top:${34 + x.l * 17}px" title="${esc(e.title)} · ${calRg(e)}${e.tm ? ' ' + esc(e.tm) : ''} · ${esc(e.grp)} · ${esc(e.by)}">${esc(e.tm ? e.tm + ' ' : '')}${esc(e.title)}</button>`; });
      if (nl > cap) for (let i = 0; i < 7; i++) { const d = C.addDays(ws, i), n = ev.filter(x => x.l >= cap && x.c0 <= i && x.c1 >= i).length; if (n) o += `<button class="mcmore" data-cd="${d}" style="left:calc(${i / 7 * 100}% + 6px)">+${n}건 더</button>`; }
      return o + '</div>';
    };
    const hd = `<div class="mchd">${CAL_W.map(w => `<span>${w}</span>`).join('')}</div>`;
    let cal = '';
    if (!c.list) {
      if (c.view === 'm') { const s0 = cSun(m0), nr = Math.ceil((cDow(m0) + dim) / 7); cal = hd; for (let r = 0; r < nr; r++) cal += row(C.addDays(s0, r * 7), m0, mE, 128, 12); }
      else if (c.view === 'w') cal = hd + row(cSun(c.cur), '', '', 440, 30);
      else { const ev = L.filter(e => cover(e, c.cur)).sort((a, b) => String(a.tm || '~').localeCompare(String(b.tm || '~')));
        cal = `<div class="mcday">${ev.map(e => { const k = calCat(e.cat); return `<div class="row" data-ev="${e.id}" style="--c:${k.color}"><b class="tm">${esc(e.tm || '종일')}</b><div><span class="mctag">${esc(k.name)}</span> <span class="muted">${esc(e.grp)} · ${esc(e.by)}${e.e > e.d ? ' · ' + calRg(e) : ''}</span><b class="tt">${esc(e.title)}</b></div></div>`; }).join('') || '<div class="mce">이 날 일정이 없습니다</div>'}</div>`; }
    }
    box.innerHTML = kpi + bar + (c.list ? calDiary09(L, HOL, m0, dim) : `<div class="card mccv mccalendar09">${cal}</div><div class="muted" style="margin-top:8px">날짜나 일정을 누르면 다이어리에서 상세 내용을 확인합니다.</div>`);
    // ---- 이벤트
    const re = () => calDraw(box), need = () => { const R = calRange(c.cur); if (!(D.from <= R.from && D.to >= R.to)) { mgCal(box); return true; } return false; };
    const mv = k => { if (c.view === 'm') { const d = new Date(+c.cur.slice(0, 4), +c.cur.slice(5, 7) - 1 + k, 1); c.cur = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01'; c.sel = c.cur.slice(0, 7) === T.slice(0, 7) ? T : c.cur; }
      else { c.cur = C.addDays(c.cur, k * (c.view === 'w' ? 7 : 1)); c.sel = c.cur; }
      c.ev = null; if (!need()) re(); };
    $('#mcp', box).onclick = () => mv(-1); $('#mcn', box).onclick = () => mv(1);
    $('#mct', box).onclick = () => { c.cur = c.sel = T; c.ev = null; if (!need()) re(); };
    $$('[data-cv]', box).forEach(b => (b.onclick = () => { c.view = b.dataset.cv; if (c.view !== 'm') c.cur = c.sel; re(); }));
    $$('[data-cl]', box).forEach(b => (b.onclick = () => { c.list = b.dataset.cl === '1'; calViewPref(c.list ? 'diary' : 'calendar'); re(); }));
    $$('[data-cf]', box).forEach(b => (b.onclick = () => { const id = b.dataset.cf, s = new Set((c.off || []).map(String));
      if (!s.size) { c.off = CK.map(k => String(k.id)).filter(x => x !== id); } else { s.has(id) ? s.delete(id) : s.add(id); c.off = s.size >= CK.length ? [] : [...s]; } re(); }));   // 처음 누르면 그 구분만 보기 (지도 필터처럼)
    $('[data-cfa]', box).onclick = () => { c.off = []; re(); };
    $('#mcgrp', box).onchange = e => { c.grp = e.target.value; re(); };
    $('#mcmine', box).onchange = e => { c.mine = e.target.checked; re(); };
    $$('[data-cd]', box).forEach(x => (x.onclick = () => { c.sel = x.dataset.cd; c.ev = null; c.cur = c.sel; c.list = true; calViewPref('diary'); if (!need()) re(); }));
    $$('[data-ev]', box).forEach(x => (x.onclick = ev => { ev.stopPropagation(); const e = D.ev.find(z => String(z.id) === x.dataset.ev); if (!e) return; c.ev = e.id; if (!cover(e, c.sel)) c.sel = e.d < m0 && !c.list && c.view === 'm' ? m0 : e.d; c.cur = c.sel; c.list = true; calViewPref('diary'); if (!need()) re(); }));
    $$('[data-ca]', box).forEach(b => (b.onclick = ev => { ev.stopPropagation(); calForm(null, b.dataset.ca); }));
    $$('[data-ce]', box).forEach(b => (b.onclick = ev => { ev.stopPropagation(); calForm(D.ev.find(z => String(z.id) === b.dataset.ce)); }));
    $$('[data-cpl]', box).forEach(b => (b.onclick = ev => { ev.stopPropagation(); planGo(b.dataset.cpl); }));
    $$('[data-cx]', box).forEach(b => (b.onclick = async ev => { ev.stopPropagation(); if (!(await confirmBox('이 일정을 지울까요?', '삭제'))) return; try { await api('calSave', { op: 'evDel', id: b.dataset.cx }); c.ev = null; toast('지웠습니다'); calRefresh(); } catch (er) { toast(er.message, true); } }));
    $$('[data-kgo]', box).forEach(b => (b.onclick = () => { const k = b.dataset.kgo; if (k === 'today') { c.cur = c.sel = T; c.ev = null; c.list = true; } else if (k === 'soon') { c.sel = T; c.cur = T; c.list = true; c.off = []; c.mine = false; } else if (k === 'mine') { c.mine = !c.mine; } if (!need()) re(); }));
    mgLocalActions(box, 'cal');
    if ($('#mcps', box)) $('#mcps', box).onclick = () => calPaste();
    const dutyButton = $('#manager-duty-open', box);
    if (dutyButton) dutyButton.onclick = () => openDutySchedule((c.sel||c.cur||S.today).slice(0,7));
    if ($('#mccat', box)) $('#mccat', box).onclick = () => calCats();
  }
  // v29.09: 보기 설정만 브라우저에 보관. 일정과 권한은 기존 API 사용.
  function calViewPref(value) {
    try { const key = 'assembly.calendar.view.' + S.me.id; if (value) localStorage.setItem(key, value); return localStorage.getItem(key); } catch (_) { return null; }
  }
  const CD09_IC = {   // v29.35 : 기간 일정 카드 아이콘 (선 그림)
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    ppl: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><circle cx="16.5" cy="9.5" r="2.6"/><path d="M15.5 14.6c2.6-.3 4.5 1.2 5 4.1"/></svg>',
    clk: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>' };
  function calDiary09(L, HOL, m0, dim) {
    const c = S.mgv.c, day = c.sel, covers = e => e.d <= day && e.e >= day;
    const active = L.filter(covers), long = active.filter(e => e.e > e.d).sort((a,b) => a.e.localeCompare(b.e) || String(a.title).localeCompare(String(b.title)));
    const daily = active.filter(e => e.d === e.e || e.e === day).sort((a,b) => String(a.tm || '').localeCompare(String(b.tm || '')) || String(a.title).localeCompare(String(b.title)));
    const entry = (e, period) => { const k = calCat(e.cat), selected = String(c.ev) === String(e.id);
      const content = `<div class="cd09-meta">${esc(e.plan ? '담당 ' + mgName(e.owner) : '작성 ' + (e.by || mgName(e.owner)))} · ${esc(e.grp)} · ${esc(e.tm || '종일')}${period ? ' · ' + esc(calRg(e)) : ''}</div>${e.memo ? `<div class="cd09-memo">${esc(e.memo)}</div>` : '<div class="cd09-empty">등록된 상세 내용이 없습니다.</div>'}<div class="cd09-actions">${e.plan ? `<button class="sm" data-cpl="${e.plan}">월간·주간계획에서 보기 ›</button>` : calCanE(e) ? `<button class="sm" data-ce="${e.id}">수정</button><button class="sm" data-cx="${e.id}">삭제</button>` : '<span class="muted">조회 전용</span>'}</div>`;
      if (period) {   // v29.35 : 기간 일정 = 카드 (글씨 확대 · 기간/담당/마감 한 줄 · 버튼 아래 오른쪽)
        const due = e.e === day ? (day === S.today ? '오늘 마감' : '당일 마감') : dLabel(e.e) + ' 마감';
        const who = esc(e.grp) + ' · ' + esc(e.plan ? '담당 ' + mgName(e.owner) : '작성 ' + (e.by || mgName(e.owner)));
        const acts = e.plan ? `<button class="sm" data-cpl="${e.plan}">월간·주간계획에서 보기 ›</button>` : calCanE(e) ? `<button class="sm" data-ce="${e.id}">수정</button><button class="sm" data-cx="${e.id}">삭제</button>` : '<span class="muted">조회 전용</span>';
        return `<article class="cd09-pcard${selected ? ' picked' : ''}" style="--c:${k.color}"><span class="cd09-chip"><i></i>${esc(k.name)}</span><h5>${esc(e.title)}</h5>`
          + `<div class="cd09-info"><span class="rg">${CD09_IC.cal}${esc(calRg(e))}${e.tm ? ' · ' + esc(e.tm) : ''}</span><span class="who">${CD09_IC.ppl}${who}</span><span class="due">${CD09_IC.clk}${esc(due)}</span></div>`
          + `${e.memo ? `<div class="cd09-pmemo">${esc(e.memo)}</div>` : ''}<div class="cd09-pact">${acts}</div></article>`;
      }
      return `<div class="cd09-slot"><div class="cd09-time">${esc(e.tm || '종일')}</div><article class="cd09-entry${selected ? ' picked' : ''}" style="--c:${k.color}"><div class="cd09-category">${esc(k.name)}${e.e > e.d ? '<strong>' + (day === S.today ? '오늘 마감' : '당일 마감') + '</strong>' : ''}${k.private ? '<span>본인만 보는 개인일정</span>' : '<span>공유 일정</span>'}</div><h4>${esc(e.title)}</h4>${content}</article></div>`;
    };
    const start = cSun(m0), rows = Math.ceil((cDow(m0) + dim) / 7);
    let mini = `<div class="cd09-minihead"><b>${ymLabel(m0.slice(0,7))}</b><small>날짜 선택</small></div><div class="cd09-week">${CAL_W.map(w => `<span>${w}</span>`).join('')}</div><div class="cd09-days">`;
    for (let i = 0; i < rows*7; i++) { const d = C.addDays(start, i), ev = L.filter(e => e.d <= d && e.e >= d), cats = [...new Set(ev.map(e => e.cat))];
      mini += `<button data-cd="${d}" class="${d === day ? 'selected ' : ''}${d.slice(0,7) !== m0.slice(0,7) ? 'outside ' : ''}${d === S.today ? 'today ' : ''}${i%7 === 0 || HOL[d] ? 'sun' : i%7 === 6 ? 'sat' : ''}" title="${dLabel(d)} · ${ev.length}건${HOL[d] ? ' · ' + esc(HOL[d]) : ''}"><b>${+d.slice(8)}</b><span class="cd09-dots">${cats.slice(0,3).map(k=>`<i style="background:${calCat(k).color}"></i>`).join('')}${ev.length ? `<small>${ev.length}</small>` : ''}</span></button>`;
    }
    mini += '</div><div class="cd09-legend">색상 점 = 일정 구분 · 숫자 = 해당 날짜 일정 수</div>';
    const next = L.filter(e => e.d > day).sort((a,b)=>a.d.localeCompare(b.d) || String(a.tm || '').localeCompare(String(b.tm || ''))).slice(0,4);
    return `<div class="cd09-layout"><aside><div class="card cd09-mini">${mini}</div><div class="card cd09-next"><h4>다가오는 일정</h4>${next.map(e=>`<button data-ev="${e.id}"><span>${dLabel(e.d)}</span><b>${esc(e.title)}</b><small>${esc(e.tm || '종일')} · ${esc(calCat(e.cat).name)}</small></button>`).join('') || '<p class="muted">조회 기간 내 예정 일정이 없습니다.</p>'}</div></aside><section class="card cd09-diary"><div class="cd09-head"><div><small>선택한 날짜의 업무 스케줄</small><h3>${dLabel(day)} ${CAL_W[cDow(day)]}요일 ${day === S.today ? '<em>오늘</em>' : ''}</h3>${HOL[day] ? `<small>${esc(HOL[day])}</small>` : ''}</div>${calCanW() ? `<button class="primary" data-ca="${day}">＋ 일정 등록</button>` : ''}</div><div class="cd09-body"><h4>당일 일정 <em>${daily.length}</em></h4>${daily.map(e=>entry(e,false)).join('') || '<div class="cd09-emptyday">이 날짜의 당일 일정이 없습니다.</div>'}<section class="cd09-periods"><h4>진행 중인 기간 일정 <em>${long.length}</em><small>선택 날짜 기준 · 마감일순</small></h4>${long.map(e=>entry(e,true)).join('') || '<div class="cd09-empty">진행 중인 기간 일정이 없습니다.</div>'}</section></div></section></div>`;
  }

  function calSide(L, HOL) {
    const c = S.mgv.c, D = S.cal, T = S.today, cover = (e, d) => e.d <= d && e.e >= d, ws = cSun(c.sel), we = C.addDays(ws, 6);
    const pk = c.ev ? D.ev.find(e => String(e.id) === String(c.ev)) : null, day = L.filter(e => cover(e, c.sel)).sort((a, b) => String(a.tm || '~').localeCompare(String(b.tm || '~')));
    const item = e => { const k = calCat(e.cat); return `<div class="mcit" data-ev="${e.id}" style="--c:${k.color}"><div class="r1"><span class="mctag">${esc(k.name)}</span>${esc(e.tm || '종일')} · ${esc(e.grp)}${e.e > e.d ? ' · ' + calRg(e) : ''}</div><b class="tt">${esc(e.title)}</b></div>`; };
    const detail = e => { const k = calCat(e.cat), n = dGap(e.d, e.e) + 1;
      return `<div class="mcit pk" style="--c:${k.color}"><div class="r1"><span class="mctag">${esc(k.name)}</span>${esc(e.grp === '전체' ? '조립팀 전체' : e.grp)}</div><b class="tt">${esc(e.title)}</b>
        <div class="mm">📅 ${calRg(e)}${n > 1 ? ` (${n}일간)` : ''} · 🕒 ${esc(e.tm || '종일')}</div><div class="mm">✍ 작성 ${esc(e.by)}</div>${e.memo ? `<div class="mcmemo">${esc(e.memo)}</div>` : ''}
        <div class="mcacts">${e.plan ? `<button class="sm" data-cpl="${e.plan}">월간·주간계획에서 보기 ›</button>` : calCanE(e) ? `<button class="sm" data-ce="${e.id}">수정</button><button class="sm" data-cx="${e.id}" style="color:var(--red)">삭제</button>` : `<span class="mclock">🔒 작성자(${esc(e.by)})와 팀장 · 관리자만 수정</span>`}</div></div>`; };
    let h = '';
    if (!c.list) {
      h += `<div class="mcsh"><b>${dLabel(c.sel)}</b><small>${HOL[c.sel] ? esc(HOL[c.sel]) + ' · ' : ''}${day.length}건</small></div>`;
      if (pk) h += detail(pk);
      h += day.filter(e => !pk || e.id !== pk.id).map(item).join('') || (pk ? '' : '<div class="mce">이 날 일정이 없습니다</div>');
      if (calCanW()) h += `<button class="mcaddday" data-ca="${c.sel}">＋ ${dLabel(c.sel)} 일정 등록</button>`;
    } else if (pk) h += detail(pk);
    h += `<div class="mcsec">이번 주 일정<small>${dLabel(ws)} ~ ${dLabel(we)}</small></div>`;
    let wn = 0;
    for (let i = 0; i < 7; i++) { const d = C.addDays(ws, i), ev = L.filter(e => e.d === d || (i === 0 && e.d < ws && e.e >= ws)).sort((a, b) => String(a.tm || '~').localeCompare(String(b.tm || '~')));
      if (!ev.length && !c.list) continue; wn += ev.length;
      h += `<div class="mcwl${d === c.sel ? ' sel' : ''}${d === T ? ' today' : ''}${i === 0 || HOL[d] ? ' sun' : i === 6 ? ' sat' : ''}" data-cd="${d}"><div class="dd">${+d.slice(5, 7)}/${+d.slice(8)}<small>${CAL_W[i]}${HOL[d] ? ' · ' + esc(HOL[d]) : ''}${d === T ? ' · 오늘' : ''}</small></div><div>${ev.map(e => { const k = calCat(e.cat); return `<div class="mcln" data-ev="${e.id}" style="--c:${k.color}"><i></i>${c.list ? `<span class="mctag">${esc(k.name)}</span>` : ''}<b>${esc(e.title)}</b>${c.list && e.grp !== '전체' ? `<small class="muted">${esc(e.grp)}</small>` : ''}<span>${e.e > e.d ? (e.d < ws ? '~' + dLabel(e.e) : calRg(e)) : esc(e.tm || '종일')}${c.list ? ' · ' + esc(e.by) : ''}</span></div>`; }).join('') || '<span class="muted">-</span>'}</div></div>`; }
    if (!wn && !c.list) h += '<div class="mce" style="padding:16px">이번 주 일정 없음</div>';
    h += `<div class="mcstat"><span>이번 주 <b>${wn}</b>건</span><span>오늘 <b>${L.filter(e => cover(e, T)).length}</b>건</span><span>다가오는 일정 <b>${calAlerts().length}</b>건</span></div>`;
    return h;
  }
  function calForm(e0, d0) {
    if (!calCanW()) return;
    const D = S.cal, e = e0 || { d: d0 || S.today, e: d0 || S.today, tm: '', title: '', cat: (D.cats.find(k => k.private) || D.cats[0] || {}).id, grp: '전체', memo: '' };
    if (e0 && !calCanE(e0)) return toast('작성자와 팀장 · 관리자만 고칠 수 있습니다', true);
    modal(`<h3>${e0 ? '일정 수정' : '일정 등록'}</h3><div class="muted" style="margin:-4px 0 10px">작성자 ${esc(e0 ? e0.by : S.me.name)} · 달력에는 제목 · 시간이 간단히 보이고 다이어리에서 내용을 확인합니다 · 공유 일정의 내용은 매니저 · 팀장 · 관리자에게 보입니다. <b>개인일정은 작성자만</b> 볼 수 있습니다.</div>
      <div class="fields2"><div class="fld"><label>시작일 *</label><input type="date" id="cfd" value="${e.d}"></div><div class="fld"><label>종료일 <span class="muted">(기간 일정만)</span></label><input type="date" id="cfe" value="${e.e}"></div>
      <div class="fld"><label>시간 <span class="muted">(비우면 종일)</span></label><input type="time" id="cft" value="${esc(e.tm)}"></div><div class="fld"><label>대상 그룹</label><select id="cfg">${['전체'].concat(C.GROUP_LIST).map(g => `<option ${g === e.grp ? 'selected' : ''}>${g}</option>`).join('')}</select></div></div>
      <div class="fld"><label>제목 *</label><input id="cfx" maxlength="120" value="${esc(e.title)}" placeholder="예: R-5193 모델 오픈"></div>
      <div class="fld"><label>구분 *</label><div class="mcpick">${D.cats.filter(k => !e0 || e0.owner === S.me.id || !k.private).map(k => `<button class="mcch ${String(k.id) === String(e.cat) ? 'on' : 'off'}" style="--c:${k.color}" data-pk="${k.id}"><i></i>${esc(k.name)}</button>`).join('')}</div></div>
      <div class="fld"><label>내용 <span class="muted" id="cfPrivacy"></span></label><textarea id="cfm" maxlength="2000" style="min-height:80px" ${e0 && e0.owner !== S.me.id ? 'readonly' : ''}>${esc(e.memo)}</textarea>${e0 && e0.owner !== S.me.id ? '<small class="muted">내용 수정은 작성자만 가능합니다.</small>' : ''}</div>
      <div class="acts">${e0 ? '<button id="cfdel" style="color:var(--red);margin-right:auto">삭제</button>' : ''}<button data-c>닫기</button><button class="primary" data-s>저장</button></div>`, (bg, close) => {
      let cat = e.cat; $('[data-c]', bg).onclick = close;
      const privacy = () => { $('#cfPrivacy', bg).textContent = calCat(cat).private ? '(개인일정 · 작성자만 조회)' : '(매니저 · 팀장 · 관리자 공유)'; }; privacy();
      $$('[data-pk]', bg).forEach(b => (b.onclick = () => { cat = b.dataset.pk; privacy(); $$('[data-pk]', bg).forEach(x => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); }); }));
      $('#cfd', bg).onchange = ev => { const x = $('#cfe', bg); if (!x.value || x.value < ev.target.value) x.value = ev.target.value; };
      $('[data-s]', bg).onclick = async () => {
        const b = { op: 'ev', id: e0 ? e0.id : '', d: $('#cfd', bg).value, e: $('#cfe', bg).value || $('#cfd', bg).value, tm: $('#cft', bg).value, title: $('#cfx', bg).value.trim(), cat, grp: $('#cfg', bg).value, memo: $('#cfm', bg) ? $('#cfm', bg).value : '' };   // v28.79 : 남의 일정은 메모 칸 없음 (서버도 작성자 메모 유지)
        if (!b.d || !b.title) return toast('날짜와 제목을 넣으세요', true); if (b.e < b.d) return toast('종료일은 시작일 이후로', true);
        try { const r = await api('calSave', b); close(); toast('저장했습니다'); const c = S.mgv.c; if (c) { c.sel = b.d; c.ev = r.ev ? r.ev.id : null; if (c.off && c.off.includes(String(cat))) c.off = c.off.filter(x => x !== String(cat)); if (c.view === 'm' && b.d.slice(0, 7) !== c.cur.slice(0, 7)) c.cur = b.d.slice(0, 8) + '01'; } calRefresh(); } catch (er) { toast(er.message, true); }
      };
      if ($('#cfdel', bg)) $('#cfdel', bg).onclick = async () => { if (!(await confirmBox('이 일정을 지울까요?', '삭제'))) return; try { await api('calSave', { op: 'evDel', id: e0.id }); close(); if (S.mgv.c) S.mgv.c.ev = null; toast('지웠습니다'); calRefresh(); } catch (er) { toast(er.message, true); } };
    }, 'wide');
  }
  function calCats() {
    const adm = calAdm() && calCanW(), D = S.cal;
    const draw = (bg) => {
      $('.mccl', bg).innerHTML = D.cats.map(k => `<div class="mccr" style="--c:${k.color}"><button class="mcsw2" data-sw="${k.id}" title="${adm ? '눌러서 색 바꾸기' : ''}" ${adm ? '' : 'disabled'}></button><input data-nm="${k.id}" value="${esc(k.name)}" maxlength="12" ${adm && !k.private ? '' : 'disabled'}><small class="muted">${k.private ? '본인만 조회 · ' : ''}${k.used || 0}건 사용</small></div>`).join('');
      $$('[data-nm]', bg).forEach(i => (i.onchange = async () => { const k = D.cats.find(x => String(x.id) === i.dataset.nm), n = i.value.trim(); if (!n || n === k.name) { i.value = k.name; return; } try { await api('calSave', { op: 'cat', id: k.id, name: n }); k.name = n; toast('이름을 바꿨습니다'); calRefresh(); } catch (er) { toast(er.message, true); i.value = k.name; } }));
      $$('[data-sw]', bg).forEach(b => (b.onclick = async () => { const k = D.cats.find(x => String(x.id) === b.dataset.sw), col = CAL_PAL[(CAL_PAL.indexOf(k.color) + 1) % CAL_PAL.length]; try { await api('calSave', { op: 'cat', id: k.id, name: k.name, color: col }); k.color = col; draw(bg); calRefresh(); } catch (er) { toast(er.message, true); } }));
    };
    modal(`<h3>⚙ 구분 관리</h3><div class="muted" style="margin:-4px 0 10px">새 구분 추가 = 매니저 이상 누구나 · <b>이름 · 색 변경 = 팀장 · 관리자만</b> · 개인일정은 이름과 공개 범위를 고정합니다. 삭제는 없습니다.</div><div class="mccl"></div>
      ${adm ? '' : '<div class="muted" style="margin-top:8px">🔒 이름 · 색은 팀장 · 관리자만 바꿀 수 있습니다</div>'}
      <div class="fld" style="margin-top:14px"><label>새 구분 추가 <span class="muted">(12자까지 · 짧을수록 달력에서 잘 보입니다)</span></label><div style="display:grid;grid-template-columns:1fr auto;gap:8px"><input id="ccn" maxlength="12" placeholder="예: 판매 일정"><button class="primary" id="cca">추가</button></div></div>
      <div class="acts"><button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close; draw(bg);
      $('#cca', bg).onclick = async () => { const n = $('#ccn', bg).value.trim(); if (!n) return; if (D.cats.some(k => k.name === n)) return toast('이미 있는 구분입니다', true);
        try { const r = await api('calSave', { op: 'cat', name: n, color: CAL_PAL[D.cats.length % CAL_PAL.length] }); D.cats.push(Object.assign({ used: 0 }, r.cat)); $('#ccn', bg).value = ''; draw(bg); toast('추가했습니다'); calRefresh(); } catch (er) { toast(er.message, true); } };
    });
  }
  // 붙여넣기 : 엑셀 복사(탭) 또는 쉼표 · 날짜 · 시간 · 제목 · 구분 · 그룹 · 메모 / 날짜에 11/10~11/14 = 기간 일정 / 같은 날짜 · 시간 · 제목은 건너뜀
  function calPaste() {
    const D = S.cal, yr = +S.today.slice(0, 4);
    const pd = s => { s = String(s || '').trim(); let m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(s); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
      m = /^(\d{1,2})[-./월]\s*(\d{1,2})일?$/.exec(s); if (!m) return ''; let y = yr; const d = `${y}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`; return dGap(d, S.today) > 180 ? `${y + 1}${d.slice(4)}` : d; };
    let rows = [];
    modal(`<h3>📋 붙여넣어 일정 등록</h3><div class="muted" style="margin:-4px 0 8px">엑셀에서 복사해 붙여넣기 (탭 구분) · 한 줄에 한 건 · 순서 : <b>날짜 · 시간 · 제목 · 구분 · 그룹 · 메모</b> (시간 · 그룹 · 메모는 비워도 됨) · 기간 일정은 날짜에 <b>11/10~11/14</b></div>
      <textarea id="cpt" class="mcpt" placeholder="11/10&#9;10:00&#9;R-6001 모델 오픈&#9;모델오픈&#9;전체&#10;11/11~11/13&#9;&#9;안전 교육&#9;교육&#9;2그룹"></textarea>
      <div class="acts" style="justify-content:flex-start"><button class="primary" id="cpv">미리보기</button><span class="muted">없는 구분은 새로 만들어 등록합니다 · 같은 날짜 · 시간 · 제목이 이미 있으면 건너뜀</span></div><div id="cpr"></div>
      <div class="acts"><button data-c>닫기</button><button class="primary" id="cpg" style="display:none">등록</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $('#cpv', bg).onclick = () => {
        const seen = new Set(D.ev.map(e => e.d + '|' + e.tm + '|' + e.title)), mine = new Set();
        rows = $('#cpt', bg).value.split(/\r?\n/).filter(x => x.trim()).map(l => { const p = (l.includes('\t') ? l.split('\t') : l.split(/\s*,\s*/)).map(x => x.trim());
          const [ds, tm0, t, k, g, m] = p, dd = String(ds || '').split('~'), r = { d: pd(dd[0]), e: dd[1] ? pd(dd[1]) : '', tm: tm0 || '', title: t || '', cat: k || '', grp: g || '전체', memo: m || '', st: 'ok', msg: '등록' };
          if (!r.d) return Object.assign(r, { st: 'bad', msg: '날짜를 알 수 없음 (11/10 · 2026-11-10)', d: ds || '' });
          if (!r.e) r.e = r.d; if (dd[1] && !pd(dd[1])) return Object.assign(r, { st: 'bad', msg: '종료일을 알 수 없음' }); if (r.e < r.d) return Object.assign(r, { st: 'bad', msg: '종료일이 시작일보다 앞' });
          if (!r.title) return Object.assign(r, { st: 'bad', msg: '제목 없음' });
          if (r.tm && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(r.tm)) return Object.assign(r, { st: 'bad', msg: `시간 형식 오류 "${r.tm}" (09:30 처럼) · 고치거나 비우세요` });   // v28.77 : 잘못된 시간은 오류 (종일로 바꾸지 않음)
          const w = [];
          if (r.grp !== '전체' && !C.GROUP_LIST.includes(r.grp)) { w.push(`그룹 "${r.grp}" 모름 → 전체`); r.grp = '전체'; }
          const key = r.d + '|' + r.tm + '|' + r.title; if (seen.has(key) || mine.has(key)) return Object.assign(r, { st: 'skip', msg: '이미 있음 → 건너뜀' }); mine.add(key);
          if (!r.cat) { r.cat = (D.cats[0] || {}).name || ''; w.push('구분 비어 있음 → ' + r.cat); } else if (!D.cats.some(c => c.name === r.cat)) { if (r.cat.length > 12) return Object.assign(r, { st: 'bad', msg: '구분 이름은 12자까지' }); w.push(`새 구분 "${r.cat}" 만들기`); }
          if (w.length) Object.assign(r, { st: 'warn', msg: w.join(' · ') }); return r; });
        const n = rows.filter(r => r.st === 'ok' || r.st === 'warn').length;
        $('#cpr', bg).innerHTML = rows.length ? `<div class="tbs" style="max-height:340px;overflow:auto;margin-top:10px"><table class="list"><thead><tr><th>#</th><th>날짜</th><th>시간</th><th>제목</th><th class="l">구분</th><th>그룹</th><th>결과</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.d && r.d.length === 10 ? dLabel(r.d) + (r.e !== r.d ? ' ~ ' + dLabel(r.e) : '') : r.d)}</td><td>${esc(r.tm || '-')}</td><td style="text-align:left">${esc(r.title || '-')}</td><td>${esc(r.cat || '-')}</td><td>${esc(r.grp)}</td><td class="mcr ${r.st}">${esc(r.msg)}</td></tr>`).join('')}</tbody></table></div><div class="muted" style="margin-top:6px">등록 <b>${n}</b>건 · 건너뜀 ${rows.filter(r => r.st === 'skip').length} · 오류 ${rows.filter(r => r.st === 'bad').length} (오류 줄은 고쳐서 다시 미리보기)</div>` : '<div class="muted" style="margin-top:8px">붙여넣은 줄이 없습니다</div>';
        $('#cpg', bg).style.display = n ? '' : 'none'; $('#cpg', bg).textContent = n + '건 등록';
      };
      $('#cpg', bg).onclick = async () => { const R = rows.filter(r => r.st === 'ok' || r.st === 'warn').map(r => ({ d: r.d, e: r.e, tm: r.tm, title: r.title, cat: r.cat, grp: r.grp, memo: r.memo, color: CAL_PAL[(D.cats.length + 4) % CAL_PAL.length] }));
        if (!R.length) return; $('#cpg', bg).disabled = true;
        try { const r = await api('calSave', { op: 'bulk', rows: R }); close(); toast(`${r.added}건 등록${r.skipped ? ' · ' + r.skipped + '건 건너뜀' : ''}${r.newCats ? ' · 새 구분 ' + r.newCats + '개' : ''}`); calRefresh(); } catch (er) { toast(er.message, true); $('#cpg', bg).disabled = false; } };
    }, 'wide');
  }
  function mgAll(box) {
    const D = S.mgD, adm = S.me.role === '관리자', T = D.tasks.filter(t => t.status !== '완료' || dGap(mgEnd(t), S.today) < 14);
    const by = {}; T.forEach(t => (by[t.owner] = by[t.owner] || []).push(t));
    box.innerHTML = `<div class="note"><b>전체 현황</b> = 모든 매니저의 업무 <b>목록</b> · ${adm ? '모든 매니저 업무 · 진행 상세까지 볼 수 있습니다 (확인만).' : '다른 매니저 업무는 제목 · 상태 · 기한만 보입니다. 진행 내용 · 면담 기록은 보이지 않습니다.'}</div>
      ${Object.keys(by).sort((a, b) => mgName(a).localeCompare(mgName(b))).map(o => `<div class="card" style="padding:0;overflow:auto;margin-bottom:10px"><div class="mgch"><b>${esc(mgName(o))}</b>${o === S.me.id ? ' <span class="rtag">나</span>' : ''}<span class="muted">${by[o].filter(t => t.status !== '완료').length}건 진행 · 기한 지남 ${by[o].filter(mgLate).length}</span></div><table class="list"><thead><tr><th>업무 제목</th><th>상태</th><th>기한</th></tr></thead><tbody>${by[o].sort((a, b) => (mgEnd(a) < mgEnd(b) ? -1 : 1)).map(t => `<tr class="${t.full ? 'click' : ''}" ${t.full ? `data-tk="${t.id}"` : ''}><td><b>${esc(t.title)}</b></td><td>${stChip(t)}</td><td>${dLabel(mgEnd(t))}</td></tr>`).join('')}</tbody></table></div>`).join('') || '<div class="muted" style="padding:24px">등록된 업무가 없습니다</div>'}`;
    $$('[data-tk]', box).forEach(b => (b.onclick = () => mgTask(b.dataset.tk)));
  }
  async function mgLead(box) {
    const D = S.mgD, adm = S.me.role === '관리자';
    if (!adm) { box.innerHTML = '<div class="card" style="padding:30px;text-align:center" class="muted">팀장 현황은 팀장 · 관리자만 볼 수 있습니다.</div>'; return; }
    const ym = S.today.slice(0, 7), mon0 = S.today.slice(0, 8) + '01', wkEnd = C.addDays(wkMon(S.today), 4), cfg = mgCfg();
    box.innerHTML = '<div class="muted" style="padding:20px">계산 중…</div>';
    const all = (await mgMembers(null)).filter(x => !x.u.pend); if (S.view !== 'mgr' || S.mgv.tab !== 'lead') return;   // v28.77 : 가입 안 한 인원은 면담 집계에서 뺌 (면담관리와 같은 기준)
    const rows = (D.managers || []).map(m => {
      const T = D.tasks.filter(t => t.owner === m.id), E = D.events.filter(e => e.owner === m.id), act = T.filter(t => t.status !== '완료');
      const stale = act.filter(mgStale).length;
      const mem = all.filter(x => (m.mg || []).includes(x.group)), cov = mem.filter(x => mgTalk(x.u.id, x.name).k === 'done').length, pS = (curPeriod() || { start: mon0 }).start;   // v30.78 : 귀속월 면담 기준 채운 인원
      const lastAct = [T.map(t => (t.at || '').slice(0, 10)).sort().pop() || '', D.logs.filter(l => T.some(t => String(t.id) === String(l.task))).map(l => l.date).sort().pop() || '', E.map(e => e.date).filter(d => d <= S.today).sort().pop() || ''].sort().pop();
      return { m, act: act.length, late: T.filter(mgLate).length, week: act.filter(t => mgEnd(t) >= S.today && mgEnd(t) <= wkEnd).length, done: T.filter(t => t.status === '완료' && (t.done || '') >= mon0).length, stale,
        edu: E.filter(e => e.kind === 'e' && e.result === '실시' && e.date >= mon0).length, meet: E.filter(e => e.kind === 'm' && e.result === '실시' && e.date >= pS).length + (D.fb || []).filter(f => f.owner === m.id && mtCnt(f.talk) >= 10 && f.date >= pS && f.date <= S.today).length, mem: mem.length, cov, lastAct };
    });
    const S2 = k => rows.reduce((a, r) => a + r[k], 0);
    box.innerHTML = `<div class="note">팀장 현황 = 매니저별 <b>요약표</b> (업무 · 교육 · 면담 숫자) · 업무 목록 자체는 [전체 현황]에서 봅니다.</div><div class="wkpi mgkpi"><span title="완료되지 않은 업무 (예정 + 진행 중)">미완료 업무 <b class="c1">${S2('act')}</b></span><span>기한 지남 <b class="${S2('late') ? 'c3' : ''}">${S2('late')}</b></span><span>7일 기록 없음 <b class="${S2('stale') ? 'c3' : ''}">${S2('stale')}</b></span><span>이번 주 마감 <b>${S2('week')}</b></span><span>이번 달 완료 <b class="c2">${S2('done')}</b></span><span>이번 달 교육 <b>${S2('edu')}</b></span><span>이번 귀속월 면담 <b>${S2('meet')}</b></span></div>
      <div class="card" style="padding:0;overflow:auto"><table class="list"><thead><tr><th>매니저</th><th>담당 그룹</th><th title="완료되지 않은 업무 (예정 + 진행 중)">미완료 업무</th><th title="마감일이 지났는데 완료되지 않은 업무">기한 지남</th><th title="진행 중인데 7일 넘게 진행 기록이 없는 업무">7일 기록 없음</th><th title="이번 주 안에 마감인 미완료 업무">이번 주 마감</th><th title="이번 달에 완료 처리한 업무">이번 달 완료</th><th>교육</th><th>면담</th><th>면담 완료 (귀속월 ${MT_CFG().per}회)</th><th>최근 활동</th><th></th></tr></thead><tbody>
      ${rows.map(r => `<tr><td><b>${esc(r.m.name)}</b></td><td>${(r.m.mg || []).map(g => gdot(g)).join(' ') || '-'}</td><td>${r.act}</td><td class="${r.late ? 't-lo' : ''}"><b>${r.late}</b></td><td class="${r.stale ? 't-lo' : ''}">${r.stale}</td><td>${r.week}</td><td>${r.done}</td><td>${r.edu}</td><td>${r.meet}</td>
        <td>${r.mem ? `<span class="mgbar"><i style="width:${Math.round(r.cov / r.mem * 100)}%"></i></span><small>${r.cov}/${r.mem}명</small>` : '-'}</td><td class="${!r.lastAct || dGap(r.lastAct, S.today) > 7 ? 't-lo' : ''}">${r.lastAct ? dLabel(r.lastAct) : '없음'}</td><td><button class="sm" data-rp="${r.m.id}">일일보고</button></td></tr>`).join('') || '<tr><td colspan="12" class="muted" style="padding:24px">매니저가 없습니다</td></tr>'}
      </tbody></table></div><div class="muted" style="margin-top:6px">빨간 숫자 = 확인 필요 · 7일 기록 없음 = 진행 중인데 일주일 넘게 진행 기록 없음 · 면담 완료 = 담당 그룹원 중 이번 귀속월 면담 ${MT_CFG().per}회를 채운 인원 · 면담 = 기록 창 '면담 내용' 기준 · 지시는 메신저로, 화면은 확인용</div>`;
    $$('[data-rp]', box).forEach(b => (b.onclick = () => mgReport(b.dataset.rp)));
  }
  // ---------- 업무 · 일정 창
  function mgTask(id) { return planForm(id); }
  async function mgEvent(id, pre) {
    const D = S.mgD, e0 = id ? D.events.find(e => String(e.id) === String(id)) : null; if (id && !e0) return toast('볼 수 없는 일정입니다', true);
    const e = e0 || Object.assign({ kind: 'm', title: '', date: S.today, time: '', people: [], detail: '', result: '예정', followup: '', owner: S.me.id }, pre || {});
    const ed = !isRO() && e.owner === S.me.id, dis = ed ? '' : 'disabled';
    let names = []; if (ed) { try { names = (await mgMembers(S.me.role === '관리자' && !(S.me.mg || []).length ? null : S.me.mg || [])).map(x => x.name); } catch (er) { } }
    const sel = new Set(e.people || []);
    const TIT = { m: '정기 면담', e: '교육', p: '' };
    modal(`<h3>${!id ? '일정 등록' : ed ? '일정 수정' : '일정 (확인만)'}${id && e.owner !== S.me.id ? ' · ' + esc(mgName(e.owner)) : ''}</h3>
      <div class="fields2"><div class="fld"><label>구분</label><select id="ek" ${dis}>${(e.kind === 'p' ? ['p'] : ['m', 'e']).map(k => `<option value="${k}" ${k === e.kind ? 'selected' : ''}>${MGK[k][0]}</option>`).join('')}</select></div>
      <div class="fld" style="grid-column:span 3"><label>제목</label><input id="et" maxlength="120" value="${esc(e.title || TIT[e.kind])}" ${dis}></div>
      <div class="fld"><label>날짜</label><input type="date" id="ed" value="${e.date}" ${dis}></div><div class="fld"><label>시각</label><input type="time" id="etm" value="${e.time || ''}" ${dis}></div>
      <div class="fld"><label>결과</label><select id="er" ${dis}>${['예정', '실시', '취소'].map(x => `<option ${x === e.result ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>
      <div class="fld" id="epw"><label>대상자 ${ed ? '<span class="muted">(눌러서 고르기 · 그룹원 외는 아래 칸에 쉼표로)</span>' : ''}</label>
        <div class="mgpp">${(ed ? [...new Set(names.concat([...sel]))] : [...sel]).map(n => `<button class="mgpn ${sel.has(n) ? 'on' : ''}" data-pn="${esc(n)}" ${dis}>${esc(n)}</button>`).join('') || '<span class="muted">없음</span>'}</div>
        ${ed ? '<input id="epx" placeholder="다른 사람 (쉼표로 구분)" style="margin-top:6px">' : ''}</div>
      <div class="fld"><label>내용 ${e.kind === 'm' ? '(면담 내용 · 본인 의견 · 고충)' : e.kind === 'e' ? '(교육 내용)' : ''}</label><textarea id="edt" maxlength="3000" style="min-height:90px" ${ed ? '' : 'readonly'}>${esc(e.detail || '')}</textarea></div>
      <div class="fld"><label>후속 조치</label><input id="efu" maxlength="1000" value="${esc(e.followup || '')}" placeholder="예: 다음 달 재면담 · 교육 추가" ${dis}></div>
      <div class="muted">면담 : 본인 · 팀장 · 관리자만 · 교육 : 매니저끼리 공유 · 회사 '교육일정' 메뉴와 별개 · 면담 기록은 그 사람 이력에 쌓여 인사평가 때 참고</div>
      <div class="acts">${ed && id ? '<button id="edel" style="color:var(--red);margin-right:auto">삭제</button>' : ''}<button data-c>닫기</button>${ed ? '<button class="primary" data-s>저장</button>' : ''}</div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close; if (!ed) return;
      const tog = () => { $('#epw', bg).style.display = $('#ek', bg).value === 'p' ? 'none' : ''; }; tog();
      $('#ek', bg).onchange = ev => { const t = $('#et', bg); if (!t.value || Object.values(TIT).includes(t.value)) t.value = TIT[ev.target.value]; tog(); };
      $$('[data-pn]', bg).forEach(b => (b.onclick = () => { const n = b.dataset.pn; sel.has(n) ? sel.delete(n) : sel.add(n); b.classList.toggle('on'); }));
      $('[data-s]', bg).onclick = async () => {
        const ex = ($('#epx', bg) ? $('#epx', bg).value : '').split(',').map(x => x.trim()).filter(Boolean);
        const b = { op: 'event', id: id || '', kind: $('#ek', bg).value, title: $('#et', bg).value.trim(), date: $('#ed', bg).value, time: $('#etm', bg).value, people: $('#ek', bg).value === 'p' ? [] : [...sel].concat(ex), detail: $('#edt', bg).value, result: $('#er', bg).value, followup: $('#efu', bg).value };
        if (!b.title) return toast('제목을 넣으세요', true); if (!b.date) return toast('날짜를 넣으세요', true); if (b.kind !== 'p' && !b.people.length) return toast('대상자를 고르세요', true);
        if (b.kind === 'm' && b.result === '실시' && b.detail.replace(/^.*평가평균.*$/m, '').replace(/원인\s*:|피드백\s*:/g, '').trim().length < 5) return toast('실시한 면담 · 피드백은 내용을 5자 이상 적어 주세요', true);
        try { await api('mgSave', b); close(); toast('저장했습니다'); await mgLoad(true); if (S.view === 'mgr') drawMgr(); } catch (er) { toast(er.message, true); }
      };
      if ($('#edel', bg)) $('#edel', bg).onclick = async () => { if (!(await confirmBox('이 일정을 지울까요?', '삭제'))) return; try { await api('mgSave', { op: 'eventDel', id }); close(); await mgLoad(true); if (S.view === 'mgr') drawMgr(); } catch (er) { toast(er.message, true); } };
    }, 'wide');
  }
  // ---------- 매니저 일일보고 (월간 계획 · 주간 업무 목표 · 교육 · 면담) — 화면 조회
  const mgPrevDay = d => { let x = C.addDays(d, -1); for (let i = 0; i < 7 && [0, 6].includes(mgDow(x)); i++) x = C.addDays(x, -1); return x; };
  function mgReport(owner) {
    S.mgv = S.mgv || {}; S.mgv.overview = { ...(S.mgv.overview || {}), mode: 'day', date: S.today, owner: S.me.role === '관리자' ? owner : S.me.id };
    S.mgv.tab = 'lead'; if (S.view === 'mgr') drawMgr(); else go('mgr', { tab: 'lead' });
  }
  // ================================================================ v28.76 : 월간계획 (영상업무 월간 업무표 구조 · 기존 업무 · 진행 기록 자료 그대로)
  // 월간 = 달력월 1일 ~ 말일 / 주간 = 월 ~ 일 · 업무 줄 = 시작 ~ 종료예정 막대 (연장 = 빗금) · 기록 줄 = 처리일자 칸 ●
  // 보기 : 본인 = 전부 · 다른 매니저 = 제목 · 기간 · 상태 · 우선순위 · 기록 개수 (서버가 상세를 안 보냄) · 팀장 · 관리자 = 상세 / 작성 · 수정 = 본인만
  const PRN = { '긴급': '우선', '중요': '차순위', '보통': '후순위' };
  const plPri = p => `<span class="plpr p${PRI[p] || 1}">${PRN[p] || '후순위'}</span>`;
  const plEnd = mgEnd;
  const plSt = t => t.status === '완료' ? ['완료', 's2'] : plEnd(t) < S.today ? ['기한 지남', 's3'] : t.delayPlan && t.delayPlan > t.due && t.due < S.today ? ['연장', 's4'] : t.status === '진행 중' ? ['진행 중', 's1'] : ['예정', 's0'];
  const plMon = d => C.addDays(d, -((cDow(d) + 6) % 7));
  function plOwners() {
    const D = S.mgD || {}, L = (D.managers || []).slice();
    if (!isRO() && !L.some(m => m.id === S.me.id) && ['관리자', '매니저'].includes(S.me.role)) L.push({ id: S.me.id, name: S.me.name, group: S.me.group || '', mg: S.me.mg || [] });
    const gk = m => ((m.mg && m.mg.length ? m.mg : [m.group || '']).join(' · '));
    return L.map(m => Object.assign({}, m, { gl: gk(m) })).sort((a, b) => a.gl.localeCompare(b.gl, 'ko', { numeric: true }) || a.name.localeCompare(b.name, 'ko'));
  }
  function plRange(p) {
    if (p.mode === 'w') { const f = plMon(p.wk); return { from: f, to: C.addDays(f, 6) }; }
    const [y, m] = p.ym.split('-').map(Number), n = new Date(y, m, 0).getDate();
    return { from: p.ym + '-01', to: p.ym + '-' + String(n).padStart(2, '0') };
  }
  function mgPlan(box) {
    const D = S.mgD, v = S.mgv, OW = plOwners();
    const p = v.pl = v.pl || { mode: 'm', ym: S.today.slice(0, 7), wk: plMon(S.today), own: '', open: {} };
    p.groups = Array.isArray(p.groups) ? p.groups : []; p.search = p.search || '';
    if (!p.own || (p.own !== '*' && !OW.some(o => o.id === p.own))) p.own = (OW.find(o => o.id === S.me.id) || OW[0] || {}).id || '';
    const R = plRange(p), own = OW.find(o => o.id === p.own) || { name: '-', gl: '' }, mine = p.own === S.me.id && !isRO() && !S.pv;
    const inR = t => t.start <= R.to && plEnd(t) >= R.from;
    const lgs = id => mgLogs(id).filter(l => l.date >= R.from && l.date <= R.to).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id));
    const owners = OW.filter(o => !p.groups.length || p.groups.some(g => (o.mg || []).includes(g) || o.group === g));
    const allowedOwners = new Set(owners.map(o => o.id)), query = p.search.trim().toLocaleLowerCase('ko');
    const T = (D.tasks || []).filter(t => allowedOwners.has(t.owner) && (p.own === '*' || t.owner === p.own) && (inR(t) || lgs(t.id).length) && (!query || [t.title, mgName(t.owner), ...(t.full ? [t.note, t.etc, ...mgLogs(t.id).map(l => l.text)] : [])].join(' ').toLocaleLowerCase('ko').includes(query))).sort((a, b) => (PRI[b.priority] - PRI[a.priority]) || (a.start < b.start ? -1 : 1) || (a.id - b.id));
    const anyEditable = !isRO() && !S.pv && T.some(t => t.owner === S.me.id);
    const cntOf = o => (D.tasks || []).filter(t => t.owner === o && (inR(t))).reduce((s, t) => s + (+t.nlog || 0), 0);
    const days = []; for (let d = R.from; d <= R.to; d = C.addDays(d, 1)) days.push(d);
    const HOL = calHol(), wide = p.mode === 'w';
    const lab = d => { const w = cDow(d); return `<th class="d ${HOL[d] ? 'hol' : w === 6 ? 'sat wk' : w === 0 ? 'sun wk' : ''}${d === S.today ? ' today' : ''}${wide ? ' plw' : ''}" title="${d}${HOL[d] ? ' ' + esc(HOL[d]) : ''}">${wide ? dLabel(d).replace(/\(.*/, '') : +d.slice(8)}<small>${HOL[d] ? esc(HOL[d].replace(/\(.*\)/, '').slice(0, 3)) : C.WD[w]}</small></th>`; };
    const sh = d => (d ? dLabel(d).replace(/\(.*/, '') : '');
    const OPEN = p.open, isOpen = id => OPEN[id] !== false;
    // v30.72: Show only that day's permitted work logs. The title and schedule are already in the table.
    const plHover = (t, d) => {
      if (!t.full) return '상세 비공개';
      const records = lgs(t.id).filter(l => d >= l.date && d <= (l.end || l.date));
      if (!records.length) return '등록된 작업 없음';
      return records.slice(0, 8).map(l => l.text).concat(records.length > 8 ? ['그 외 ' + (records.length - 8) + '건'] : []).join('\n');
    };
    const pcell = (t, d, ld) => { const e = plEnd(t), st = plSt(t)[1], inb = d >= t.start && d <= e, ext = t.delayPlan && t.delayPlan > t.due && d > t.due && d <= e;
      return `<td class="d pc${d === S.today ? ' today' : ''}${cDow(d) % 6 === 0 ? ' wkd' : ''}${wide ? ' plw' : ''}"${inb ? ` title="${esc(dLabel(d) + '\n' + plHover(t, d))}"` : ''}>${inb ? `<i class="pbr ${st}${ext ? ' x' : ''}${d === t.start || d === R.from ? ' s' : ''}${d === e || d === R.to ? ' e' : ''}${d === t.start ? ' ps' : ''}${d === e ? ' pe' : ''}"></i>` : ''}${ld.has(d) ? '<b class="pdt">●</b>' : ''}</td>`; };
    const rows = T.map(t => { const L = t.full ? lgs(t.id) : [], ld = new Set(L.flatMap(l => dayList(l.date, l.end || l.date))), [stx, stc] = plSt(t), op = t.full && isOpen(t.id), editable = !isRO() && !S.pv && t.owner === S.me.id, ext = t.delayPlan && t.delayPlan > t.due;
      return `<tr class="pj"><td class="f f0">${sh(t.start)}</td><td class="f f1">${sh(plEnd(t))}${ext ? '<span class="plex">연장</span>' : ''}</td><td class="f f2 lk" data-plt="${t.id}"${t.full && (t.note || t.etc) ? ` title="${esc(t.title + '\n\n' + (t.note || '') + (t.etc ? '\n기타: ' + t.etc : ''))}"` : ''}><div class="wtt2">${t.full ? `<span class="tog">${op ? '▾' : '▸'}</span>` : '<span class="tog">🔒</span>'}${plPri(t.priority)}${p.own === '*' ? `<small class="pl-owner">${esc(mgName(t.owner))}</small>` : ''}<span class="cl" title="${esc(t.title)}">${esc(t.title)}</span><span class="cnt">${t.full ? '기록 ' + (+t.nlog || mgLogs(t.id).length) + '건' : '기록 ' + (+t.nlog || 0) + '건 · 상세 비공개'}</span>${t.full && editable && t.status !== '완료' ? `<button type="button" class="pl-add-log" data-pladd="${t.id}" aria-label="${esc(t.title)} 추가 작업">＋ 추가 작업</button>` : ''}${t.full ? `<button class="sm ped" data-ple="${t.id}" title="${editable ? '계획 수정' : '계획 보기'}">${editable ? '✎' : 'ⓘ'}</button>` : ''}</div></td><td class="f f3"><span class="wst ${stc}">${stx}</span><div class="pl-progress">${pbar(t.progress)}</div></td>${days.map(d => pcell(t, d, ld)).join('')}</tr>`
        /* v30.86 : 상세(메모) 줄 없음 — 업무 제목에 마우스를 올리면 보임 */ + (op ? groupRecs(L, l => l.text, l => l.date, l => l.end || l.date).map(g => `<tr class="rc"><td class="f f0">${sh(g.first)}</td><td class="f f1">${g.last !== g.first ? sh(g.last) : ''}</td><td class="f f2 lk" data-pll="${g.latest.id}" title="${esc(g.text + '\n' + g.recs.map(l => dLabel(l.date) + (l.end && l.end !== l.date ? ' ~ ' + dLabel(l.end) : '')).join(', '))}"><div class="cl2">${esc(g.text)}${grpTag(g)}</div></td><td class="f f3"></td>${days.map(d => { const on = g.days.has(d), r = on && g.byDay(d); return `<td class="d${on ? ' won lk' : ''}${d === S.today ? ' today' : ''}${cDow(d) % 6 === 0 ? ' wkd' : ''}${wide ? ' plw' : ''}"${on ? ` data-pll="${r ? r.id : g.latest.id}" title="${esc(dLabel(d) + ' · ' + g.text)}"` : ''}></td>`; }).join('')}</tr>`).join('') : ''); }).join('');
    const sheet = T.length ? `<table class="wt plt"><thead><tr><th class="f f0">시작일</th><th class="f f1">종료예정</th><th class="f f2">업무 ${T.some(t => t.full) ? `<button class="sm wtall" id="plall">${T.filter(t => t.full).every(t => isOpen(t.id)) ? '모두 접기' : '모두 펼치기'}</button>` : ''}</th><th class="f f3">상태 · 진행률</th>${days.map(lab).join('')}</tr></thead><tbody>${rows}</tbody></table>`
      : `<div class="muted" style="padding:30px;text-align:center">${p.mode === 'w' ? '이번 주' : '이 달'}에 표시할 계획이 없습니다.${mine ? ' [＋ 업무 등록]으로 추가하세요.' : ''}</div>`;
    const late = T.filter(t => plSt(t)[0] === '기한 지남').length, nrec = T.reduce((s, t) => s + (t.full ? lgs(t.id).length : 0), 0);
    const kpi = `<div class="wkpi"><span>계획 <b>${T.length}</b></span><span>진행 중 <b class="c1">${T.filter(t => t.status === '진행 중').length}</b></span><span>완료 <b class="c2">${T.filter(t => t.status === '완료').length}</b></span><span>기한 지남 <b class="${late ? 'c3' : ''}">${late}</b></span>${T.some(t => t.full) ? `<span>${p.mode === 'w' ? '이번 주' : '이 달'} 기록 <b>${nrec}</b></span>` : ''}</div>`;
    const act = T.filter(t => t.status !== '완료');
    const draft = mine ? p.recordDraft : null;
    if (draft?.task && !act.some(t => String(t.id) === draft.task)) {
      const draftTask = (D.tasks || []).find(t => String(t.id) === draft.task && t.owner === S.me.id && t.status !== '완료');
      if (draftTask) act.unshift(draftTask);
    }
    const defD = S.today >= R.from && S.today <= R.to ? S.today : R.to < S.today ? R.to : S.today;
    const ent = mine ? `<div class="card wtent"><div class="wtehd"><b>코멘트 · 진행 기록</b><span class="muted">처리일자를 고르고 저장하면 그날 칸에 ● · 선택 날짜에 코멘트가 표시됩니다</span>${kpi}</div>
      ${act.length || draft?.text ? `<div class="wtg plg"><input type="date" id="pld" value="${esc(draft?.date ?? defD)}"><select id="plp">${draft && !act.some(t => String(t.id) === draft.task) ? '<option value="">저장할 업무를 선택하세요</option>' : ''}${act.map(t => `<option value="${t.id}" ${String(t.id) === draft?.task ? 'selected' : ''}>${esc(PRN[t.priority] + ' · ' + t.title)}</option>`).join('')}</select><button class="primary" id="plsv" ${p.recordSaving || !act.length ? 'disabled' : ''}>기록 저장</button></div>
      <textarea id="plx" maxlength="1000" rows="1" placeholder="진행 현황을 적으세요 (예: 구매1팀 강대진 팀장과 브랜드관 개편 사전 조율)">${esc(draft?.text || '')}</textarea>` : `<div class="row"><span class="muted">진행 중인 계획이 없습니다.</span></div>`}</div>`
      : `<div class="card wtent ro">${kpi}</div>`;
    const title = p.mode === 'w' ? `${dLabel(R.from)} ~ ${dLabel(R.to)}` : ymLabel(p.ym);
    box.innerHTML = `<div class="plbar"><div class="seg">${[['m', '월간 계획'], ['w', '주간 업무 목표']].map(([k, t]) => `<button data-plm="${k}" class="${p.mode === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        <div class="mcnav"><button id="plprev" title="이전">‹</button><b>${title}</b><button id="plnext" title="다음">›</button></div><button id="pltd">${p.mode === 'w' ? '이번 주' : '이번 달'}</button><span style="flex:1"></span><span class="muted">달력월 기준 · 귀속월과 무관</span></div>
      <div class="pl-filters"><b>그룹</b>${[...new Set(OW.flatMap(o => (o.mg || []).length ? o.mg : [o.group]).filter(Boolean))].map(g => `<button class="sm plg ${p.groups.includes(g) ? 'on' : ''}" style="--pg:${gcol(g)}" data-plgroup="${esc(g)}" aria-pressed="${p.groups.includes(g)}"><i></i>${esc(g)}</button>`).join('')}<button class="sm" id="plclear">그룹 선택 해제</button><form id="plsearchform"><input id="plsearch" value="${esc(p.search)}" placeholder="전체 검색 · 업무명 / 담당자" aria-label="전체 업무 검색"><button>전체 검색</button></form></div>
      <div class="plmg"><button class="plmc ${p.own === '*' ? 'on' : ''}" data-plo="*"><b>전체 매니저</b><small>선택 그룹 기준</small></button>${owners.map(o => { const gs = (o.mg || []).length ? o.mg : [o.group].filter(Boolean); return `<button class="plmc ${o.id === p.own ? 'on' : ''}" style="--pg:${gcol(gs[0] || '')}" data-plo="${o.id}"><b>${esc(o.name)}</b>${gs.length ? `<small>${gs.map(g => `<i style="background:${gcol(g)}"></i>${esc(g)}`).join(' ')}</small>` : ''}<em>기록 ${cntOf(o.id)}</em></button>`; }).join('') || '<span class="muted">매니저가 없습니다</span>'}</div>
      ${ent}
      <div class="card wtc"><div class="wth"><b>${p.mode === 'w' ? '주간 업무 목표' : (+p.ym.slice(5)) + '월 월간 계획'}</b><span class="muted">담당 : ${p.own === '*' ? '전체 매니저' : esc(own.name)}${own.gl ? ' · ' + esc(own.gl) : ''} · ${title}</span>${!mine && T.some(t => !t.full) ? '<span class="chip none">🔒 다른 매니저 계획 = 제목 · 기간 · 진행률 공개 (상세는 작성자 · 팀장 · 관리자)</span>' : ''}${anyEditable && p.own === '*' ? '<span class="chip none">본인 업무 줄에서 추가 작업 기록 가능</span>' : !anyEditable ? '<span class="chip none">보기 전용</span>' : ''}</div>
        <div class="wsw pl-table-scroll">${sheet}</div>
        <div class="muted wleg"><i class="plg1"></i>계획 기간 (시작 ~ 종료예정) <i class="plg2"></i>연장 기간 <i class="won"></i>진행 기록 (처리일자) · 업무 줄 = 눌러서 기록 펼치기 / 접기 · ${anyEditable ? '✎ = 본인 계획 수정 · ⓘ = 다른 계획 상세 · 기록 줄 = 보기 / 본인 기록 삭제' : T.some(t => t.full) ? 'ⓘ = 계획 상세' : '🔒 = 상세 비공개'} · 종료예정일은 일정관리 달력에 '계획 마감'으로 표시</div></div>`;
    const rd = () => { const w = $('.wsw', box), sl = w ? w.scrollLeft : 0; mgPlan(box); const w2 = $('.wsw', box); if (w2) w2.scrollLeft = sl; };
    $$('[data-plm]', box).forEach(b => (b.onclick = () => { p.mode = b.dataset.plm; if (p.mode === 'w' && !(p.wk >= p.ym + '-01' && p.wk <= p.ym + '-31')) p.wk = plMon(p.ym === S.today.slice(0, 7) ? S.today : p.ym + '-01'); if (p.mode === 'm') p.ym = plMon(p.wk) < p.wk ? p.wk.slice(0, 7) : C.addDays(p.wk, 3).slice(0, 7); mgPlan(box); }));
    const mv = k => { if (p.mode === 'w') p.wk = C.addDays(plMon(p.wk), 7 * k); else { const [y, m] = p.ym.split('-').map(Number), x = new Date(y, m - 1 + k, 1); p.ym = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); } mgPlan(box); };
    $('#plprev', box).onclick = () => mv(-1); $('#plnext', box).onclick = () => mv(1);
    $('#pltd', box).onclick = () => { p.ym = S.today.slice(0, 7); p.wk = plMon(S.today); mgPlan(box); };
    $$('[data-plo]', box).forEach(b => (b.onclick = () => { p.own = p.own === b.dataset.plo ? '*' : b.dataset.plo; mgPlan(box); }));
    $$('[data-plgroup]', box).forEach(b => b.onclick = () => { const g = b.dataset.plgroup; p.groups = p.groups.includes(g) ? p.groups.filter(x => x !== g) : [...p.groups, g]; p.own = '*'; mgPlan(box); });
    $('#plclear', box).onclick = () => { p.groups = []; p.own = '*'; mgPlan(box); };
    $('#plsearchform', box).onsubmit = e => { e.preventDefault(); p.search = $('#plsearch', box).value; p.own = '*'; mgPlan(box); };
    { const w = $('.wsw', box), t = w && w.querySelector('th.today'); if (w && t && !wide && w.clientWidth > 520) w.scrollLeft = Math.max(0, t.offsetLeft - w.clientWidth + 160); }
    $$('[data-plt]', box).forEach(td => (td.onclick = e => { if (e.target.closest('button')) return; const t = T.find(x => String(x.id) === td.dataset.plt); if (!t) return; if (!t.full) return toast('다른 매니저 계획은 제목 · 기간 · 진행률만 볼 수 있습니다'); OPEN[t.id] = !isOpen(t.id); rd(); }));
    if ($('#plall', box)) $('#plall', box).onclick = () => { const F = T.filter(t => t.full), all = F.every(t => isOpen(t.id)); F.forEach(t => (OPEN[t.id] = !all)); rd(); };
    $$('[data-ple]', box).forEach(b => (b.onclick = e => { e.stopPropagation(); planForm(b.dataset.ple); }));
    $$('[data-pladd]', box).forEach(button => (button.onclick = () => {
      const task = T.find(t => String(t.id) === button.dataset.pladd);
      if (task) planAddLog(task, p, defD);
    }));
    $$('[data-pll]', box).forEach(td => (td.onclick = () => planLog(td.dataset.pll)));
    mgLocalActions(box, 'plan');
    if (!mine) return;
    if ($('#plnew', box)) $('#plnew', box).onclick = () => planForm(null);
    const save = $('#plsv', box);
    if (!save) return;
    const taskInput = $('#plp', box), dateInput = $('#pld', box), textInput = $('#plx', box);
    const keepRecord = () => (p.recordDraft = {task:taskInput.value,date:dateInput.value,text:textInput.value});
    [taskInput,dateInput,textInput].forEach(input => { input.oninput = keepRecord; });
    save.onclick = async () => {
      if (p.recordSaving) return;
      const record = keepRecord();
      p.recordSaving = true;
      try {
        await planSaveLog(record, save, () => {
          OPEN[record.task] = true;
          if (p.recordDraft === record) {
            delete p.recordDraft;
            textInput.value = '';
          }
        });
      } finally {
        p.recordSaving = false;
        const currentSave = S.mgv?.pl === p && $('#plsv');
        if (currentSave) currentSave.disabled = !$('#plp').querySelector('option[value]:not([value=""])');
      }
    };
  }
  async function planSaveLog({task,date,date2,text}, button, onSaved) {
    if (button.disabled) return;
    if (!task) return toast('기록할 업무를 고르세요', true);
    if (!date) return toast('처리일자를 고르세요', true);
    text = text.trim();
    if (text.length < 2) return toast('내용을 2자 이상 적으세요', true);
    button.disabled = true;
    try {
      await api('mgSave', {op:'log',task,date,date2:date2||'',text});
    } catch (error) {
      button.disabled = false;
      return toast(error.message, true);
    }
    onSaved();
    toast('저장했습니다 — ' + dLabel(date) + ' 칸 ●');
    try {
      const fresh = await mgLoad(true);
      if (fresh?.err) throw new Error(fresh.err);
      if (S.view === 'mgr' && S.mgv.tab === 'plan') drawMgr();
    } catch (error) {
      toast('기록은 저장했습니다. 화면을 새로고침해 주세요.', true);
    }
  }
  function planAddLog(task, plan, defaultDate) {
    if (isRO() || S.pv || !task.full || task.owner !== S.me.id || task.status === '완료') return;
    modal(`<h3>추가 작업 기록</h3><p class="pl-log-parent"><b>${esc(task.title)}</b></p>
      <form id="plAddForm">
        <div class="fld"><label for="plAddDate">작업 기간</label><div class="pl-dr"><input type="date" id="plAddDate" value="${esc(defaultDate)}" required><span>~</span><input type="date" id="plAddEnd" value="${esc(defaultDate)}"></div><small class="muted">하루만 했으면 종료일을 그대로 두세요 · 여러 날이면 종료일을 고르세요</small></div>
        <div class="fld"><label for="plAddText">추가 작업 내용</label><textarea id="plAddText" maxlength="1000" rows="4" placeholder="이 업무에서 추가로 한 작업을 적으세요" required></textarea></div>
        <div class="acts"><button type="button" data-c>닫기</button><button type="submit" class="primary" id="plAddSave">추가 작업 저장</button></div>
      </form>`, (bg, close) => {
      const dateInput = $('#plAddDate', bg), textInput = $('#plAddText', bg);
      $('[data-c]', bg).onclick = close;
      $('#plAddForm', bg).onsubmit = event => {
        event.preventDefault();
        const date = dateInput.value;
        const date2 = $('#plAddEnd', bg).value;
        if (date2 && date2 < date) return toast('종료일은 시작일 이후로', true);
        return planSaveLog({task:String(task.id),date,date2:date2 && date2 !== date ? date2 : '',text:textInput.value}, $('#plAddSave', bg), () => {
          plan.open[task.id] = true;
          const range = plRange(plan);
          if (date < range.from || date > range.to) {
            plan.ym = date.slice(0, 7);
            plan.wk = plMon(date);
          }
          close();
        });
      };
      textInput.focus();
    });
  }
  function planForm(id) {
    const D = S.mgD, t0 = id ? D.tasks.find(t => String(t.id) === String(id)) : null; if (id && (!t0 || !t0.full)) return toast('볼 수 없는 계획입니다', true);
    const t = t0 || { title: '', start: S.today, due: C.addDays(S.today, 14), status: '예정', priority: '중요', progress: 0, note: '', etc: '', delayReason: '', delayPlan: '', owner: S.me.id, full: true };
    const ed = !isRO() && !S.pv && t.owner === S.me.id, dis = ed ? '' : 'disabled', late = id && mgLate(t), L = id ? mgLogs(id).slice().sort((a, b) => (a.date < b.date ? 1 : -1)) : [];
    modal(`<h3>${!id ? '계획 등록' : ed ? '계획 수정' : '계획 상세 (확인만)'}${id && t.owner !== S.me.id ? ' · ' + esc(mgName(t.owner)) : ''}</h3>
      <div class="fld"><label>업무명 *</label><input id="pt" maxlength="120" value="${esc(t.title)}" placeholder="예: 부품 테스트 가이드 작성" ${dis}></div>
      <div class="fields2"><div class="fld"><label>시작일 *</label><input type="date" id="ps" value="${t.start}" ${dis}></div><div class="fld"><label>종료예정 *</label><input type="date" id="pd" value="${t.due}" ${dis}></div>
      <div class="fld"><label>진행 상태</label><select id="pst" ${dis}>${['예정', '진행 중', '완료'].map(x => `<option ${x === t.status ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="fld"><label>우선순위</label><select id="pp" ${dis}>${['긴급', '중요', '보통'].map(x => `<option value="${x}" ${x === t.priority ? 'selected' : ''}>${PRN[x]}</option>`).join('')}</select></div></div>
      <div class="fld"><label>진행률 <b id="ppv">${+t.progress || 0}%</b></label><input type="range" id="ppr" min="0" max="100" step="1" value="${+t.progress || 0}" ${dis}></div>
      <div class="fld"><label>업무 처리내용</label><textarea id="pn" maxlength="2000" ${ed ? '' : 'readonly'} placeholder="무엇을 어떻게 할지">${esc(t.note || '')}</textarea></div>
      <div class="fields2"><div class="fld"><label>연장 종료일 ${late ? '*' : '(연장할 때만)'}</label><input type="date" id="px" value="${t.delayPlan || ''}" ${dis}></div><div class="fld" style="grid-column:span 3"><label>연장 사유 ${late ? '*' : ''}</label><input id="pr" maxlength="500" value="${esc(t.delayReason || '')}" placeholder="예: 테스트 항목 추가 요청" ${dis}></div></div>
      ${late && t.status !== '완료' ? `<div class="warn">⚠ 적용 종료예정(${dLabel(mgEnd(t))})이 ${dGap(mgEnd(t), S.today)}일 지났습니다 — 완료로 바꾸거나 연장 종료일 · 사유를 적어 주세요</div>` : ''}
      <div class="fld"><label>기타</label><input id="pe" maxlength="1000" value="${esc(t.etc || '')}" ${dis}></div>
      ${id ? `<div class="mgch" style="padding:8px 0 4px"><b>진행 현황 ${L.length}건</b></div><div class="mglogs">${L.map(l => `<div class="mglg"><b>${dLabel(l.date)}</b> ${esc(l.text)}${ed ? ` <button class="sm" data-el="${l.id}" title="기록 수정">✎</button> <button class="sm" data-dl="${l.id}" title="지우기">✕</button>` : ''}</div>`).join('') || '<div class="muted">없음</div>'}</div>` : ''}
      <div class="muted" style="margin-top:6px">다른 매니저에게는 업무명 · 기간 · 상태 · 우선순위 · 진행률이 보입니다 · 처리내용 · 진행 현황 · 연장 사유 · 기타는 본인 · 팀장 · 관리자만</div>
      <div class="acts">${ed && id ? '<button id="pdel" style="color:var(--red);margin-right:auto">삭제</button>' : ''}<button data-c>닫기</button>${ed ? '<button class="primary" data-s>저장</button>' : ''}</div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close; if (!ed) return;
      $('#ppr', bg).oninput = e => { $('#ppv', bg).textContent = e.target.value + '%'; };
      $('#pst', bg).onchange = e => { if (e.target.value === '완료') { $('#ppr', bg).value = 100; $('#ppv', bg).textContent = '100%'; } };
      const done = async () => { await mgLoad(true); if (S.view === 'mgr') drawMgr(); };
      $('[data-s]', bg).onclick = async () => {
        const st = $('#pst', bg).value, b = { op: 'task', id: id || '', title: $('#pt', bg).value.trim(), start: $('#ps', bg).value, due: $('#pd', bg).value, status: st, priority: $('#pp', bg).value,
          progress: st === '완료' ? 100 : +$('#ppr', bg).value, note: $('#pn', bg).value, etc: $('#pe', bg).value.trim(), delayPlan: $('#px', bg).value, delayReason: $('#pr', bg).value.trim() };
        if (b.title.length < 2) return toast('업무명을 2자 이상', true); if (!b.start || !b.due) return toast('시작일 · 종료예정을 넣으세요', true); if (b.due < b.start) return toast('종료예정은 시작일 이후로', true);
        if (b.delayPlan && b.delayPlan < b.due) return toast('연장 종료일은 종료예정 이후로', true);
        if (b.delayPlan && b.delayReason.length < 2) return toast('연장 사유를 적어 주세요', true);
        if (!b.delayPlan && b.delayReason) return toast('연장 종료일을 넣거나 연장 사유를 비우세요', true);
        if (late && st !== '완료' && b.due < S.today && !b.delayPlan) return toast('기한 지난 계획은 완료로 바꾸거나 연장 종료일 · 사유를 적어 주세요', true);
        try { await api('mgSave', b); close(); toast('저장했습니다'); await done(); } catch (e) { toast(e.message, true); }
      };
      $$('[data-el]', bg).forEach(x => (x.onclick = () => { close(); planLog(x.dataset.el); }));
      $$('[data-dl]', bg).forEach(x => (x.onclick = async () => { if (!(await confirmBox('이 기록을 지울까요?', '삭제'))) return; try { await api('mgSave', { op: 'logDel', id: x.dataset.dl }); close(); await done(); planForm(id); } catch (e) { toast(e.message, true); } }));
      if ($('#pdel', bg)) $('#pdel', bg).onclick = async () => { if (!(await confirmBox('이 계획과 진행 현황을 모두 지울까요?', '삭제'))) return; try { await api('mgSave', { op: 'taskDel', id }); close(); toast('지웠습니다'); await done(); } catch (e) { toast(e.message, true); } };
    }, 'wide');
  }
  function planLog(lid) {
    const l = ((S.mgD || {}).logs || []).find(x => String(x.id) === String(lid)); if (!l) return;
    const t = (S.mgD.tasks || []).find(x => String(x.id) === String(l.task)) || {}, ed = !isRO() && !S.pv && t.owner === S.me.id;
    let editing = ed;   // v30.85 : 본인 기록은 바로 고치고 [수정] = 저장
    modal(`<h3>진행 현황</h3><div class="muted">${esc(t.title || '')}</div><div class="fld" style="margin-top:8px"><label>작업 기간</label><div class="pl-dr"><input type="date" id="log-edit-date" value="${esc(l.date)}" ${ed ? '' : 'disabled'}><span>~</span><input type="date" id="log-edit-end" value="${esc(l.end || l.date)}" ${ed ? '' : 'disabled'}></div></div>
      <div class="fld"><label>내용</label><textarea id="log-edit-text" maxlength="1000" rows="5" ${ed ? '' : 'disabled'}>${esc(l.text)}</textarea></div><div class="muted">${l.by ? '작성 ' + esc(l.by) : ''}</div>
      <div class="acts">${ed ? '<button id="ldel" style="color:var(--red);margin-right:auto">삭제</button>' : ''}<button data-c>닫기</button>${ed ? '<button id="lsave" class="primary">수정</button>' : ''}</div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      if ($('#ledit', bg)) $('#ledit', bg).onclick = () => {
        editing = true;
        $('#log-edit-date', bg).disabled = false; $('#log-edit-end', bg).disabled = false;
        $('#log-edit-text', bg).disabled = false;
        $('#ledit', bg).style.display = 'none';
        $('#lsave', bg).style.display = '';
        $('#log-edit-text', bg).focus();
      };
      if ($('#lsave', bg)) $('#lsave', bg).onclick = async () => {
        if (!editing) return;
        const date = $('#log-edit-date', bg).value, end = $('#log-edit-end', bg).value, text = $('#log-edit-text', bg).value.trim();
        if (end && end < date) return toast('종료일은 시작일 이후로', true);
        if (!date) return toast('날짜를 넣으세요', true);
        if (text.length < 2) return toast('내용은 2자 이상 적으세요', true);
        const save = $('#lsave', bg); save.disabled = true;
        try {
          await api('mgSave', { op: 'logEdit', id: l.id, date, date2: end && end !== date ? end : '', text });
          close(); toast('진행 기록을 수정했습니다');
          await mgLoad(true); if (S.view === 'mgr') drawMgr();
        } catch (e) { save.disabled = false; toast(e.message, true); }
      };
      if ($('#ldel', bg)) $('#ldel', bg).onclick = async () => { if (!(await confirmBox('이 기록을 지울까요?', '삭제'))) return; try { await api('mgSave', { op: 'logDel', id: l.id }); close(); toast('지웠습니다'); await mgLoad(true); if (S.view === 'mgr') drawMgr(); } catch (e) { toast(e.message, true); } };
    });
  }
  // 일정관리 달력에 계획 종료예정일(연장 시 연장 종료일) = '계획 마감' (읽기 전용 · 눌러서 월간계획으로)
  const PLAN_CAT = { id: 'plan', name: '계획 마감', color: '#e8902a' };
  const calPlanEv = () => ((S.mgD || {}).tasks || []).filter(t => t.status !== '완료').map(t => { const d = plEnd(t); return { id: 'p' + t.id, plan: t.id, d, e: d, tm: '', title: mgName(t.owner) + ' · ' + t.title, cat: 'plan', grp: '전체', memo: '', owner: t.owner, by: mgName(t.owner), at: '' }; });
  function planGo(tid) { const t = ((S.mgD || {}).tasks || []).find(x => String(x.id) === String(tid)); if (!t) return; const p = S.mgv.pl = S.mgv.pl || { mode: 'm', open: {} }; p.mode = 'm'; p.ym = plEnd(t).slice(0, 7); p.wk = plMon(plEnd(t)); p.own = t.owner; p.open = p.open || {}; S.mgv.tab = 'plan'; drawMgr(); }
