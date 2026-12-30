  // ================================================================ v28.55 : 영상업무 월간 업무표
  const WT_ST = ['대기', '진행중', '완료', '보류'], WT_OTH = ['포장지원', '정리지원', '청소', '담당/교육', '불량처리', '기타시간'];
  const wtUsers = () => (S.wt && S.wt.users) || [];
  const wtOnU = (u, ym) => { const x = wtUsers().find(w => (u.id && w.id === u.id) || w.name === u.name); return !!(x && ym && x.from && x.from <= ym && (!x.to || ym <= x.to)); };
  const wtSelf = () => !!(S.me && wtOnU(S.me, (curPeriod() || {}).ym));
  const canWtMenu = () => !!(S.me && (isAdm() || wtUsers().some(w => w.view)));
  async function wtLoad() { try { const r = await api('wtList'); S.wt = { users: r.users || [], cands: r.cands || [], log: r.log || [] }; } catch (e) { S.wt = { users: [], cands: [], log: [], err: e.message }; } }
  const wtState = (p, ym) => { const k = Object.keys(p.states || {}).filter(y => y <= ym).sort(); return k.length ? p.states[k[k.length - 1]] : '대기'; };
  const prevYm = ym => { const L = S.periods.map(p => p.ym).sort(), i = L.indexOf(ym); return i > 0 ? L[i - 1] : ''; };
  function wtShown(D) {                                                   // 그 달에 보일 프로젝트 : 이 달에 만든 것 · 지난 달까지 완료 안 된 것 · 이 달 기록이 있는 것
    const ym = D.period.ym, pv = prevYm(ym), has = new Set(D.recs.map(r => String(r.proj)));
    return D.projects.filter(p => p.created === ym || has.has(String(p.id)) || (p.created < ym && wtState(p, pv || p.created) !== '완료'));
  }
  function wtDays(D) {
    const used = new Set(D.recs.map(r => r.date)), a = [], end = D.period.end;
    for (let d = D.period.start; d <= end && a.length < 80; d = C.addDays(d, 1)) { const w = new Date(d + 'T00:00:00').getDay(); if ((w > 0 && w < 6) || used.has(d)) a.push(d); }
    return a;
  }
  function wtOffMap(D) { const M = {}; (D.off || []).forEach(([a, b, k]) => { for (let d = a; d <= b; d = C.addDays(d, 1)) if (!M[d] || k !== '반차') M[d] = k; }); return M; }
  const wtLate = (p, ym, today) => p.due && p.due < today && wtState(p, ym) !== '완료';
  function wtRows(D) {
    const P = wtShown(D), R = {}; D.recs.forEach(r => (R[r.proj] = R[r.proj] || []).push(r));
    return P.map(p => ({ p, recs: (R[p.id] || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id)) }));
  }
  const wtText = r => (r.kind === 'support' ? '[' + r.cat + ' ' + r.mins + '분] ' : '') + r.text;
  async function renderWt(opt) {
    const main = $('#main'); if (!S.wt) await wtLoad();
    const cp = curPeriod() || {}; S.wtv = S.wtv || {};
    if (opt && opt.uid) S.wtv.uid = opt.uid;
    const L = wtUsers().filter(w => w.view);
    if (!S.wtv.uid || !L.some(w => w.id === S.wtv.uid)) S.wtv.uid = (L.find(w => w.id === S.me.id) || L.find(w => wtOnU(w, cp.ym)) || L[0] || {}).id || '';
    S.wtv.ym = S.wtv.ym || cp.ym;
    const adm = isAdm() && !isRO();
    const head = pageHead('영상업무 <small class="muted" style="font-size:14px;font-weight:500">월간 업무표</small>', '', adm ? '<button id="wtcfg">⚙ 업무표 사용 설정</button>' : '');
    if (!S.wtv.uid) { main.innerHTML = head + `<div class="pgb"><div class="card" style="padding:28px;text-align:center"><b>업무표를 쓰는 사람이 아직 없습니다.</b><p class="muted">${adm ? '오른쪽 위 [업무표 사용 설정]에서 사원을 고르면 그 사람은 수량 업무데이터 대신 월간 업무표를 씁니다.' : '관리자가 사용 설정을 하면 여기에 보입니다.'}${S.wt && S.wt.err ? '<br>(' + esc(S.wt.err) + ')' : ''}</p></div></div>`; if (adm) $('#wtcfg').onclick = wtCfg; return; }
    main.innerHTML = head + '<div class="pgb"><div class="muted" style="padding:20px">불러오는 중…</div></div>';
    const seq = S.wtSeq = (S.wtSeq || 0) + 1; let D;
    try { D = await api('wtGet', { userId: S.wtv.uid, ym: S.wtv.ym }); } catch (e) { if (seq === S.wtSeq) main.innerHTML = head + '<div class="pgb"><div class="warn">' + esc(e.message) + '</div></div>'; if (adm && $('#wtcfg')) $('#wtcfg').onclick = wtCfg; return; }
    if (seq !== S.wtSeq || S.view !== 'wt') return;
    S.wtD = D; drawWt(); }
  function drawWt() {
    const D = S.wtD, main = $('#main'), ym = D.period.ym, today = D.today, adm = isAdm() && !isRO(), ed = D.edit && !S.pv;
    const L = wtUsers().filter(w => w.view), rows = wtRows(D), dd = wtDays(D), OFF = wtOffMap(D), HOL = {}; (D.hol || []).forEach(([d, n]) => (HOL[d] = n || '공휴일'));
    const sup = D.recs.filter(r => r.kind === 'support').reduce((a, r) => a + (+r.mins || 0), 0);
    const ps = rows.map(x => x.p), inP = r => D.recs.filter(x => x.date === r).length;
    const OPEN = S.wtOpen = S.wtOpen || {}, isOpen = id => OPEN[id] !== false;   // v28.58 : 프로젝트 줄 눌러 기록 펼치기 / 접기 (기본 펼침)
    const cell = (d, has, pj, detail = '') => { const o = OFF[d], tip = dLabel(d) + (o ? ' · ' + o : '') + (has && detail ? '\n' + detail : ''); return `<td class="d${o ? ' wlv' : ''}${has ? (pj ? ' wonp' : ' won') : ''}${d === today ? ' today' : ''}"${has || o ? ` title="${esc(tip)}"` : ''}></td>`; };
    const lab = d => { const w = new Date(d + 'T00:00:00').getDay(), o = OFF[d]; return `<th class="d ${HOL[d] ? 'hol' : w === 6 ? 'sat wk' : w === 0 ? 'sun wk' : ''}${o ? ' wlvh' : ''}${d === today ? ' today' : ''}" title="${d}${HOL[d] ? ' ' + esc(HOL[d]) : ''}${o ? ' · ' + esc(o) : ''}${w % 6 === 0 ? ' · 주말 기록이 있어 생긴 칸' : ''}">${+d.slice(5, 7)}/${+d.slice(8)}<small>${HOL[d] ? esc(HOL[d].replace(/\(.*\)/, '').slice(0, 3)) : C.WD[w]}</small>${o ? `<em class="lvt">${esc(o)}</em>` : ''}</th>`; };
    const sheet = rows.length ? `<table class="wt"><thead><tr><th class="f f0">시작일</th><th class="f f1">예상완료</th><th class="f f2">업무 / 프로젝트 <button class="sm wtall" id="wtall">${rows.every(x => isOpen(x.p.id)) ? '모두 접기' : '모두 펼치기'}</button></th><th class="f f3">상태</th>${dd.map(lab).join('')}</tr></thead><tbody>${rows.map(({ p, recs }) => {
      const ds = new Set(recs.map(r => r.date)), st = wtState(p, ym), lt = wtLate(p, ym, today), op = isOpen(p.id);
      const tipFor = d => { const items = recs.filter(r => r.date === d); return [...items.slice(0, 8).map(r => wtText(r)), ...(items.length > 8 ? ['그 외 ' + (items.length - 8) + '건'] : [])].join('\n'); };
      return `<tr class="pj"><td class="f f0">${p.start ? dLabel(p.start).replace(/\(.*/, '') : ''}</td><td class="f f1">${p.due ? dLabel(p.due).replace(/\(.*/, '') : ''}</td><td class="f f2 lk" data-wt="${p.id}"><div class="wtt2"><span class="tog">${op ? '▾' : '▸'}</span><span class="cl">${esc(p.title)}</span>${p.created < ym ? `<span class="wcar">${ymLabel(p.created)}에서 이월</span>` : ''}<span class="cnt">${recs.length}건</span>${ed || true ? `<button class="sm ped" data-wp="${p.id}" title="${ed ? '프로젝트 수정' : '프로젝트 보기'}">${ed ? '✎' : 'ⓘ'}</button>` : ''}</div></td><td class="f f3"><span class="wst s${WT_ST.indexOf(st)}">${st}</span>${lt ? '<span class="wlate">기한 초과</span>' : ''}</td>${dd.map(d => cell(d, ds.has(d), true, tipFor(d))).join('')}</tr>`
        + (op ? groupRecs(recs, r => wtText(r), r => r.date, r => r.date).map(g => { const r = g.latest; return `<tr class="rc"><td class="f f0">${dLabel(g.first).replace(/\(.*/, '')}</td><td class="f f1">${g.last !== g.first ? dLabel(g.last).replace(/\(.*/, '') : ''}</td><td class="f f2 lk" data-wr="${r.id}" title="${esc(g.text + '\n' + g.recs.map(x => dLabel(x.date)).join(', ') + (r.by ? '\n작성 ' + r.by : ''))}"><div class="cl2">${r.kind === 'support' ? `<b class="wsup">[${esc(r.cat)} ${r.mins}분]</b> ` : ''}${esc(r.text)}${grpTag(g)}</div></td><td class="f f3"></td>${dd.map(d => cell(d, g.days.has(d), false, g.days.has(d) ? g.text : '')).join('')}</tr>`; }).join('') : '');
    }).join('')}</tbody></table>` : '<div class="muted" style="padding:30px;text-align:center">이 귀속월에 표시할 프로젝트가 없습니다.' + (ed ? ' [＋ 프로젝트]로 추가하세요.' : '') + '</div>';
    const pOpts = ps.filter(p => wtState(p, ym) !== '완료' || true).map(p => `<option value="${p.id}">${esc(p.title)} · ${wtState(p, ym)}</option>`).join('');
    const defD = today >= D.period.start && today <= D.period.end ? today : D.period.end < today ? D.period.end : D.period.start;
    main.innerHTML = pageHead('영상업무 <small class="muted" style="font-size:14px;font-weight:500">월간 업무표</small>', '', adm ? '<button id="wtcfg">⚙ 업무표 사용 설정</button>' : '') + `<div class="pgb wtpg">
      <div class="toolbar">
        ${L.length > 1 || isManager() ? `<select id="wtu">${L.map(w => `<option value="${w.id}" ${w.id === D.user.id ? 'selected' : ''}>${esc(w.name)} · ${esc(w.group)}${w.to ? ' (' + ymLabel(w.to) + '까지)' : ''}</option>`).join('')}</select>` : `<b style="font-size:15px">${esc(D.user.name)}</b><span class="muted">${esc(D.user.group)}</span>`}
        <button id="wtp">‹</button><select id="wtym">${periodOptions(ym)}</select><button id="wtn">›</button>${periodChip(D.period)}
        ${D.on ? '<span class="chip open">업무표 사용 중</span>' : '<span class="chip none">이 달은 업무표 미사용 (수량 입력 달)</span>'}
        <span style="flex:1"></span>${ed ? '' : '<span class="chip none">보기 전용</span>'}<button class="primary" id="wtxl">⬇ 엑셀 (업무표 모양)</button>
      </div>
      ${ed ? `<div class="card wtent"><div class="wtehd"><b>오늘 한 일</b><span class="muted">저장하면 그날 칸이 칠해집니다 · 마감된 달도 고칠 수 있음</span>${`<div class="wkpi"><span>프로젝트 <b>${ps.length}</b></span><span>진행 중 <b class="c1">${ps.filter(p => wtState(p, ym) === '진행중').length}</b></span><span>완료 <b class="c2">${ps.filter(p => wtState(p, ym) === '완료').length}</b></span><span>기록 <b>${D.recs.length}</b>${sup ? ` · 지원 <b>${sup}</b>분` : ''}</span><span>기한 초과 <b class="${ps.some(p => wtLate(p, ym, today)) ? 'c3' : ''}">${ps.filter(p => wtLate(p, ym, today)).length}</b></span></div>`}</div>
        ${ps.length ? `<div class="wtg"><input type="date" id="wd" value="${defD}" min="${D.period.start}" max="${D.period.end < today ? D.period.end : today}"><select id="wp">${pOpts}</select><select id="wk"><option value="work">진행 기록</option><option value="support">지원 업무</option></select><button id="wnp">＋ 프로젝트</button><button class="primary" id="wsv">기록 저장</button></div>
        <div class="wsupf hide" id="wsf"><select id="wc">${WT_OTH.map(o => `<option ${o === '정리지원' ? 'selected' : ''}>${o}</option>`).join('')}</select><input id="wm" inputmode="numeric" placeholder="분" style="width:80px"><span class="muted">기타시간처럼 항목 + 사유 + 분</span></div>
        <textarea id="wtx" maxlength="500" rows="1" placeholder="한 일을 적으세요 (예: 원팬편 사운드 작업 · 쌍팬편 편집 시작)"></textarea>`
        : `<div class="row"><span class="muted">먼저 프로젝트를 추가하세요.</span><button class="primary" id="wnp">＋ 프로젝트</button></div>`}</div>` : `<div class="card wtent ro">${`<div class="wkpi"><span>프로젝트 <b>${ps.length}</b></span><span>진행 중 <b class="c1">${ps.filter(p => wtState(p, ym) === '진행중').length}</b></span><span>완료 <b class="c2">${ps.filter(p => wtState(p, ym) === '완료').length}</b></span><span>기록 <b>${D.recs.length}</b>${sup ? ` · 지원 <b>${sup}</b>분` : ''}</span><span>기한 초과 <b class="${ps.some(p => wtLate(p, ym, today)) ? 'c3' : ''}">${ps.filter(p => wtLate(p, ym, today)).length}</b></span></div>`}</div>`}
      <div class="card wtc"><div class="wth"><b>20${ymLabel(ym)} 영상업무 월간 업무표</b><span class="muted">담당자 : ${esc(D.user.name)} · 귀속 ${D.period.start.slice(5).replace('-', '/')} ~ ${D.period.status === '마감' ? D.period.end.slice(5).replace('-', '/') : '진행중'}</span></div>
        <div class="wsw">${sheet}</div>
        <div class="muted wleg"><i class="won"></i>일한 날 (기록에서 자동) <i class="wlv"></i>연차 · 반차 · 대체 (연차 자료에서 자동) <i class="wk"></i>주말 기록 칸 · 프로젝트 줄 = 눌러서 기록 펼치기 / 접기 · ${ed ? '✎ = 프로젝트 수정 · 기록 줄 = 수정 / 삭제' : 'ⓘ / 기록 줄 = 내용 보기'}</div></div>
    </div>`;
    if ($('#wtcfg')) $('#wtcfg').onclick = wtCfg;
    if ($('#wtu')) $('#wtu').onchange = e => { S.wtv.uid = e.target.value; renderWt(); };
    $('#wtym').onchange = e => { S.wtv.ym = e.target.value; renderWt(); };
    const mv = k => { const Ls = S.periods.map(p => p.ym).sort(), i = Ls.indexOf(ym) + k; if (i < 0 || i >= Ls.length) return toast('해당 귀속월 기간이 없습니다', true); S.wtv.ym = Ls[i]; renderWt(); };
    $('#wtp').onclick = () => mv(-1); $('#wtn').onclick = () => mv(1);
    $('#wtxl').onclick = async () => { try { saveBlob(await wtXlsx(D, rows, dd, OFF), ymLabel(ym) + '_' + D.user.name + '_월간업무표.xlsx'); toast('엑셀을 내려받았습니다'); } catch (e) { toast('엑셀 생성 실패: ' + e.message, true); } };
    { const w = $('.wsw'); const t = w && w.querySelector('th.today'); if (t) w.scrollLeft = Math.max(0, t.offsetLeft - w.clientWidth + 120); }
    $$('[data-wp]').forEach(b => (b.onclick = e => { e.stopPropagation(); wtProj(D.projects.find(p => String(p.id) === b.dataset.wp), ed); }));
    $$('[data-wt]').forEach(td => (td.onclick = () => { const id = td.dataset.wt; S.wtOpen[id] = !isOpen(id); const sl = $('.wsw').scrollLeft; drawWt(); $('.wsw').scrollLeft = sl; }));
    if ($('#wtall')) $('#wtall').onclick = e => { e.stopPropagation(); const all = rows.every(x => isOpen(x.p.id)); rows.forEach(x => (S.wtOpen[x.p.id] = !all)); drawWt(); };
    $$('[data-wr]').forEach(td => (td.onclick = () => wtRec(D.recs.find(r => String(r.id) === td.dataset.wr), ed, ps)));
    if (!ed) return;
    $('#wnp').onclick = () => wtProj(null, true);
    if (!$('#wsv')) return;
    $('#wk').onchange = () => $('#wsf').classList.toggle('hide', $('#wk').value !== 'support');
    $('#wsv').onclick = async () => {
      const k = $('#wk').value, body = { op: 'rec', proj: $('#wp').value, date: $('#wd').value, kind: k, text: $('#wtx').value.trim() };
      if (body.text.length < 2) return toast('내용을 2자 이상 적으세요', true);
      if (k === 'support') { body.cat = $('#wc').value; body.mins = parseInt($('#wm').value, 10); if (!(body.mins >= 1 && body.mins <= 720)) return toast('지원 시간은 1~720분', true); }
      const b = $('#wsv'); b.disabled = true;
      try { await api('wtSave', body); toast('저장했습니다 — ' + dLabel(body.date) + ' 칸 표시'); renderWt(); } catch (e) { toast(e.message, true); b.disabled = false; }
    };
  }
  function wtProj(p, ed) {
    const D = S.wtD, ym = D.period.ym, st = p ? wtState(p, ym) : '대기', dis = ed ? '' : 'disabled';
    modal(`<h3>${p ? (ed ? '프로젝트 수정' : '프로젝트') : '프로젝트 추가'}</h3>
      <div class="fld"><label>업무 / 프로젝트</label><input id="pt" maxlength="120" value="${esc(p ? p.title : '')}" placeholder="예: 조립 교육 영상 (쌍팬편)" ${dis}></div>
      <div class="row" style="gap:10px"><div class="fld"><label>시작일</label><input type="date" id="ps" value="${p ? p.start : (D.today <= D.period.end ? D.today : D.period.start)}" ${dis}></div><div class="fld"><label>예상완료 (선택)</label><input type="date" id="pd" value="${p ? p.due : ''}" ${dis}></div>
      <div class="fld"><label>상태 (${ymLabel(ym)})</label><select id="pst" ${dis}>${WT_ST.map(s => `<option ${s === st ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>
      <div class="muted">완료가 아니면 다음 귀속월에도 이어서 보입니다 (진행 기록은 쓴 달에 남음) · 상태는 귀속월마다 따로 저장</div>
      <div class="acts">${ed && p ? '<button id="pdel" style="color:var(--red);margin-right:auto">삭제</button>' : ''}<button data-c>닫기</button>${ed ? '<button class="primary" id="psv">저장</button>' : ''}</div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      if (!ed) return;
      $('#psv', bg).onclick = async () => {
        const body = { op: 'proj', id: p ? p.id : '', userId: D.user.id, ym, title: $('#pt', bg).value.trim(), start: $('#ps', bg).value, due: $('#pd', bg).value, state: $('#pst', bg).value };
        if (body.title.length < 2) return toast('이름을 2자 이상', true); if (!body.start) return toast('시작일을 넣으세요', true); if (body.due && body.due < body.start) return toast('예상완료는 시작일 이후로', true);
        try { await api('wtSave', body); close(); toast('저장했습니다'); renderWt(); } catch (e) { toast(e.message, true); }
      };
      if ($('#pdel', bg)) $('#pdel', bg).onclick = async () => { if (!(await confirmBox('이 프로젝트를 지울까요?<br><span class="muted">진행 기록이 있으면 지울 수 없습니다.</span>', '삭제'))) return; try { await api('wtSave', { op: 'projDel', id: p.id }); close(); toast('지웠습니다'); renderWt(); } catch (e) { toast(e.message, true); } };
    });
  }
  function wtRec(r, ed, ps) {
    if (!r) return; const D = S.wtD, dis = ed ? '' : 'disabled';
    modal(`<h3>진행 기록${ed ? ' 수정' : ''}</h3>
      <div class="row" style="gap:10px"><div class="fld"><label>날짜</label><input type="date" id="rd" value="${r.date}" max="${D.today}" ${dis}></div><div class="fld" style="flex:1"><label>프로젝트</label><select id="rp" ${dis}>${ps.map(p => `<option value="${p.id}" ${String(p.id) === String(r.proj) ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></div></div>
      ${r.kind === 'support' ? `<div class="row" style="gap:10px"><div class="fld"><label>지원 항목</label><select id="rc" ${dis}>${WT_OTH.map(o => `<option ${o === r.cat ? 'selected' : ''}>${o}</option>`).join('')}</select></div><div class="fld"><label>분</label><input id="rm" value="${r.mins}" inputmode="numeric" style="width:90px" ${dis}></div></div>` : ''}
      <div class="fld"><label>내용</label><textarea id="rt" maxlength="500" ${ed ? '' : 'readonly'}>${esc(r.text)}</textarea></div>
      <div class="muted">${r.by ? '마지막 작성 ' + esc(r.by) + ' · ' : ''}지우거나 날짜를 바꾸면 ● 도 같이 바뀝니다</div>
      <div class="acts">${ed ? '<button id="rdel" style="color:var(--red);margin-right:auto">삭제</button>' : ''}<button data-c>닫기</button>${ed ? '<button class="primary" id="rsv">저장</button>' : ''}</div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close; if (!ed) return;
      $('#rsv', bg).onclick = async () => {
        const body = { op: 'rec', id: r.id, proj: $('#rp', bg).value, date: $('#rd', bg).value, kind: r.kind, text: $('#rt', bg).value.trim() };
        if (r.kind === 'support') { body.cat = $('#rc', bg).value; body.mins = parseInt($('#rm', bg).value, 10); }
        try { await api('wtSave', body); close(); toast('저장했습니다'); renderWt(); } catch (e) { toast(e.message, true); }
      };
      $('#rdel', bg).onclick = async () => { if (!(await confirmBox('이 기록을 지울까요?', '삭제'))) return; try { await api('wtSave', { op: 'recDel', id: r.id }); close(); toast('지웠습니다'); renderWt(); } catch (e) { toast(e.message, true); } };
    });
  }
  async function wtCfg() {
    await wtLoad(); const W = S.wt, cp = (curPeriod() || {}).ym;
    modal(`<h3>업무표 사용 설정</h3>
      <div class="note">켜면 <b>이번 귀속월(${ymLabel(cp)})부터</b> 그 사람은 업무데이터 입력 대신 월간 업무표를 씁니다 · 팀 효율 · 목표 · 확인 필요에서 빠짐.<br>끄면 <b>이번 달까지</b> 업무표, 다음 귀속월부터 다시 수량 입력. 쓴 기록은 지우지 않습니다.</div>
      <table class="list" style="margin:10px 0"><thead><tr><th>이름</th><th>그룹</th><th>기간</th><th></th></tr></thead><tbody>
      ${W.users.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.group)}</td><td>${ymLabel(u.from)} ~ ${u.to ? ymLabel(u.to) : '계속'}</td><td>${!u.to || u.to >= cp ? (u.to ? `<button class="sm" data-on="${u.id}">다시 켜기</button>` : `<button class="sm" data-off="${u.id}">끄기</button>`) : `<button class="sm" data-on="${u.id}">다시 켜기</button>`}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">아직 없음</td></tr>'}
      </tbody></table>
      <div class="row"><select id="wcand" style="flex:1"><option value="">사원 고르기…</option>${(W.cands || []).filter(c => !W.users.some(u => u.id === c[0] && !u.to)).map(c => `<option value="${esc(c[0])}">${esc(c[1])} · ${esc(c[2])}</option>`).join('')}</select><button class="primary" id="won">업무표 사용 켜기</button></div>
      ${(W.log || []).length ? `<details style="margin-top:10px"><summary class="muted">변경 기록</summary><div class="muted" style="line-height:1.7">${W.log.slice(0, 10).map(l => esc(l[4].slice(0, 16).replace('T', ' ') + ' · ' + l[0] + ' ' + l[1] + ' (' + ymLabel(l[2]) + ') · ' + l[3])).join('<br>')}</div></details>` : ''}
      <div class="acts"><button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      const set = async (id, on) => { try { await api('wtSet', { userId: id, on }); close(); await wtLoad(); toast(on ? '켰습니다 — 이번 귀속월부터 업무표' : '껐습니다 — 다음 귀속월부터 수량 입력'); S._mcache = {}; S._mlist = null; if (S.view === 'wt') renderWt(); wtCfg(); } catch (e) { toast(e.message, true); } };
      $('#won', bg).onclick = () => { const v = $('#wcand', bg).value; if (!v) return toast('사원을 고르세요', true); set(v, true); };
      $$('[data-on]', bg).forEach(b => (b.onclick = () => set(b.dataset.on, true)));
      $$('[data-off]', bg).forEach(b => (b.onclick = async () => { if (await confirmBox('업무표 사용을 끌까요?<br><span class="muted">이번 귀속월까지는 업무표, 다음 달부터 수량 입력입니다.</span>', '끄기')) set(b.dataset.off, false); }));
    });
  }
  async function wtXlsx(D, rows, dd, OFF) {
    const EJ = await loadLib('ExcelJS', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
    const wb = new EJ.Workbook(), ws = wb.addWorksheet('월간 업무표', { pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
    const N = 4 + dd.length, ym = D.period.ym, thin = { style: 'thin', color: { argb: 'FFBFC7D2' } }, B = { top: thin, left: thin, bottom: thin, right: thin };
    ws.columns = [{ width: 11 }, { width: 11 }, { width: 70 }, { width: 9 }].concat(dd.map(() => ({ width: 5.2 })));
    ws.mergeCells(1, 1, 1, N); const t = ws.getCell(1, 1); t.value = '20' + ymLabel(ym) + ' 영상업무 월간 업무표'; t.font = { bold: true, size: 16 }; t.alignment = { horizontal: 'center', vertical: 'middle' }; ws.getRow(1).height = 30;
    ws.mergeCells(2, 3, 2, N); const p = ws.getCell(2, 3); p.value = '담당자 : ' + D.user.name; p.alignment = { horizontal: 'right' };
    const h = ws.getRow(4); ['시작일', '예상완료', '업무 / 프로젝트', '상태'].concat(dd.map(d => (+d.slice(5, 7)) + '/' + (+d.slice(8)) + (OFF[d] ? '\n' + OFF[d] : ''))).forEach((v, i) => { const c = h.getCell(i + 1); c.value = v; const lv = i >= 4 && OFF[dd[i - 4]]; c.font = { bold: true, color: lv ? { argb: 'FFC62828' } : undefined }; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: lv ? 'FFF9D4D4' : 'FFE9EDF2' } }; c.border = B; }); h.height = 30;
    let r = 5; const ymd = s => s ? s.slice(0, 10) : '';
    rows.forEach(({ p: pj, recs }) => {
      const put = (vals, ds, isP) => { const row = ws.getRow(r++); vals.concat(dd.map(d => ds.has(d) ? '●' : '')).forEach((v, i) => { const c = row.getCell(i + 1); c.value = v; c.border = B; c.alignment = { horizontal: i === 2 ? 'left' : 'center', vertical: 'middle', wrapText: i === 2 }; if (isP) { c.font = { bold: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF3FB' } }; }
        if (i >= 4) { const d = dd[i - 4], on = ds.has(d); if (on) { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isP ? 'FFBCD3FA' : 'FF5B8DEF' } }; c.font = { color: { argb: isP ? 'FF1D4ED8' : 'FFFFFFFF' }, bold: true }; } else if (OFF[d]) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDE7E7' } }; } }); };
      put([ymd(pj.start), ymd(pj.due), pj.title, wtState(pj, ym) + (wtLate(pj, ym, D.today) ? ' (기한 초과)' : '')], new Set(recs.map(x => x.date)), true);
      recs.forEach(x => put(['', '', ' - ' + wtText(x), ''], new Set([x.date]), false));
    });
    ws.views = [{ state: 'frozen', xSplit: 4, ySplit: 4 }]; ws.pageSetup.printTitlesRow = '1:4';
    return new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  // v28.54 : 개인 월 화면 — 일자별 현황판 한 줄 + 더 많은 칸의 날짜별 표
  function personStrip(r, m, RAW, ADJ, ym, TG) {
    const P = S.periods.find(p => p.ym === ym) || r.period || {}, st = P.start, en0 = P.end || S.today; if (!st) return '';
    const en = en0 > S.today ? S.today : en0, tg = TG, D = {}; m.daily.forEach(d => (D[d.date] = d));
    const dates = []; for (let d = st; d <= en && dates.length < 100; d = C.addDays(d, 1)) dates.push(d);
    const h = dayHits(m.daily, tg, ym);
    return `<div class="card board pstrip" style="padding:0;overflow:auto"><table class="bd"><thead><tr><th class="bn">일자별 현황판</th>${dates.map(d => { const w = new Date(d + 'T00:00:00').getDay(); return `<th class="${w === 6 ? 'sat' : w === 0 ? 'sun' : ''}" data-hd="${d}">${+d.slice(8)}<small>${C.WD[w]}</small></th>`; }).join('')}<th class="bt r4">근무일</th><th class="bt r3 t-hi">달성일</th><th class="bt r2 t-lo">미달일</th><th class="bt r1">평가평균</th><th class="bt r0">달성률</th></tr></thead><tbody><tr>
      <td class="bn"><b>${esc(r.user.name)}</b><small><span class="tgl">${tg ? `${tMode() === 't' ? '팀 목표' : '개인 목표'} <b>${tg}</b>` : '목표 없음'}</span></small></td>${dates.map(d => {
        const x = D[d], aj = ADJ[d], w = new Date(d + 'T00:00:00').getDay();
        if (!x) return `<td class="e${w === 0 || w === 6 ? ' hc' : ''}" data-hd="${d}"></td>`;
        if (x.zero) return `<td class="z" data-sd="${d}" title="${dLabel(d)} · 실적 0${aj ? ' (' + esc(aj.reason) + ')' : ''}">${aj ? adjTag(aj) : '0'}</td>`;
        if (x.pay) return `<td class="hwc" data-sd="${d}" title="${dLabel(d)} · 토요 수당근무 — 근무일에 넣지 않고 실적 ${f2(x.e2)}만 총량에 더함 (토요 가산 유지)">${f2(x.e2)}<i>수</i></td>`;   // v34.29
        if (x.hw) return `<td class="hwc" data-sd="${d}" title="${dLabel(d)} · 휴일근무 — 근무일에 넣지 않고 실적 ${f2(x.e2)}만 총량에 더함">${f2(x.e2)}<i>휴</i></td>`;   // v28.72
        const rc = tg ? LVC[lvOf(x.f7, tg, ym)] : 'r-no';
        return `<td class="${rc}${aj ? ' adjc' : ''}" data-sd="${d}" title="${dLabel(d)} · 평가평균 ${f2(x.f7)}${tg ? ' (' + pct(x.f7 / tg) + ')' : ''} · 주문 ${x.n}건">${(Math.round(x.f7 * 10) / 10).toFixed(1)}${aj ? adjTag(aj) : ''}</td>`;
      }).join('')}<td class="bt r4" title="${wdTip(m)}">${m.c4 + m.d4 ? wdN(wdTot(m)) : '-'}</td><td class="bt r3 t-hi"><b>${tg ? h.ok : '-'}</b></td><td class="bt r2 t-lo"><b>${tg ? h.miss : '-'}</b></td><td class="bt r1"><b>${m.daily.length ? f2(m.f7) : '-'}</b></td><td class="bt r0 ${tg && m.daily.length ? rateCls(m.c8, ym) + 't' : ''}">${tg && m.daily.length ? pct(m.c8) : '-'}</td></tr></tbody></table></div>`;
  }
  // 개인 월 일자별 현황판 : 빈 날짜에 공휴일 · 연휴 · 연차 · 대체 · 휴무 · 업무배정 표시
  async function personMarks(r, ym) {
    const P = S.periods.find(p => p.ym === ym) || r.period || {}, st = P.start; if (!st) return; const en0 = P.end || S.today, en = en0 > S.today ? S.today : en0, nm = normName(r.user.name);
    let BI = null; S._pbi = S._pbi || {}; const k = st + '|' + en;
    try { BI = S._pbi[k] || (S._pbi[k] = await api('boardInfo', { from: st, to: en })); } catch (e) { delete S._pbi[k]; }
    const HOL = {}, W = {};
    if (BI) {
      (BI.hol || []).forEach(([d, n]) => (HOL[d] = n || '공휴일'));
      const put = (n, d, t) => { if (normName(n) === nm && !W[d]) W[d] = t; }, each = (a, b, fn) => { for (let d = a; d <= b; d = C.addDays(d, 1)) fn(d); };
      (BI.leaves || []).forEach(([n, a, b, h, tr, rs]) => each(a, b, d => put(n, d, tr ? '훈련' : lvKind(rs) || (h ? '반차' : '연차'))));
      (BI.alts || []).forEach(([n, d]) => put(n, d, '대체')); (BI.offs || []).forEach(([n, a, b, kk]) => each(a, b, d => put(n, d, kk))); (BI.asg || []).forEach(([n, d, t]) => put(n, d, t));
    } else { try { const A = await attOf(ym); if (A && A.hol) A.hol.forEach(d => (HOL[d] = '휴일')); } catch (e) { } }
    if (S.monthYm !== ym) return;
    $$('.pstrip [data-hd]').forEach(el => { const d = el.dataset.hd, h = HOL[d], w = W[d];
      if (el.tagName === 'TH') { if (h) { el.classList.add('hol'); const sm = $('small', el); if (sm) sm.textContent = h.replace(/\(.*\)/, '').slice(0, 3); el.title = dLabel(d) + ' ' + h + ' (휴무)'; } return; }
      if (!el.classList.contains('e')) return;
      if (h) el.classList.add('hc');
      if (w) { el.classList.add('why'); el.innerHTML = `<span>${esc(whyAb(w))}</span>`; el.title = `${r.user.name} ${dLabel(d)} · ${w}`; } else if (h) el.title = h;
    });
  }
  function personDayTable(m, RAW, ADJ, tg, ym) {
    const hasMf = !!m.mf, oth = s => C.OTHER.map(([k, l]) => [l, Math.round(+((s && s.o) || {})[k] || 0)]).filter(x => x[1]);
    const head = ['날짜', '구분', '주문'].map(t => `<th${t === '주문' ? ' class="num"' : ''}>${t}</th>`).join('') + (hasMf ? '<th class="num mfgv">제조</th>' : '')
      + '<th class="num">조립수량</th><th class="num">출고</th><th class="num" title="포장지원 · 정리지원 · 청소 · 담당/교육 · 불량처리 · 기타시간 합계">기타시간(분)</th><th class="num">실제야근(분)</th><th class="num">조립야근(분)</th><th class="num">기본환산</th><th class="pvh">평가평균</th>'
      + (tg ? '<th class="pvh">목표 대비</th>' : '') + '<th class="num">토요가산</th><th>보정</th>';
    const cols = 13 + (hasMf ? 1 : 0) + (tg ? 1 : 0);
    const T = { q: 0, ship: 0, o: 0 };
    const rows = m.daily.map(d => {
      const s = RAW[d.date] || {}, P = C.qtyParts(s), O = oth(s), om = O.reduce((a, x) => a + x[1], 0), aj = ADJ[d.date];
      T.q += P.asm; T.ship += P.ship; T.o += om;
      const lv = tg && !d.zero && !d.hw ? lvOf(d.f7, tg, ym) : null;
      return `<tr class="click${d.hw ? ' hwr' : ''}${aj?.kind === 'support' ? ' support-day' : ''}" data-d="${d.date}"><td class="${d.dow === 6 ? 'sat' : d.dow === 0 ? 'sun' : ''}">${dLabel(d.date)}</td><td>${d.pay ? '<span class="hwt" title="근무일에 넣지 않고 실적만 총량에 더함 · 토요 가산은 유지">수당근무</span>' : d.hw ? '<span class="hwt" title="근무일에 넣지 않고 실적만 총량에 더함 · 토요 가산 없음">휴일근무</span>' : esc(d.kind || '')}</td><td class="num">${d.n - (d.mf || 0)}</td>${hasMf ? `<td class="num mfgv">${d.mf ? d.mq + '대' : ''}</td>` : ''}`
        + `<td class="num" title="${esc(P.by.filter(x => x[1]).map(([c, n]) => C.QLAB[c] + ' ' + n).join(' · ') || '')}">${P.asm || ''}</td><td class="num shipv">${P.ship || ''}</td>`
        + `<td class="num" title="${esc(O.map(x => x[0] + ' ' + x[1] + '분').join('\n'))}">${om || ''}</td><td class="num">${d.e4 || ''}</td><td class="num">${d.h7 || ''}</td>`
        + `<td class="num">${f2(d.e2)}</td><td class="lvc${lv ? ' ' + LVC[lv] : ''}"><b>${f2(d.f7)}</b></td>${tg ? `<td class="lvp ${lv ? LVC[lv] + 't' : ''}">${d.zero || d.hw ? '' : pct(d.f7 / tg)}</td>` : ''}<td class="num">${d.aw ? f2(d.aw) : ''}</td><td${aj?.kind === 'support' ? ' class="support-cell"' : ''}>${aj ? adjTag(aj) : ''}</td></tr>`;
    }).join('');
    const foot = m.daily.length ? `<tfoot><tr><td>합계 · 평균</td><td title="${wdTip(m)}">${wdN(wdTot(m))}일${m.ot > 0 ? `<small> (야근 ${wdN(m.ot)})</small>` : ''}${m.hw - (m.pay || 0) > 0 ? `<small> + 휴일 ${m.hw - (m.pay || 0)}</small>` : ''}${m.pay ? `<small> + 수당 ${m.pay}</small>` : ''}</td><td class="num">${m.daily.reduce((a, d) => a + d.n - (d.mf || 0), 0)}</td>${hasMf ? `<td class="num mfgv">${m.mq}대</td>` : ''}<td class="num">${T.q}</td><td class="num shipv">${T.ship}</td><td class="num">${T.o}</td><td class="num">${m.e4 || ''}</td><td class="num">${m.daily.reduce((a, d) => a + d.h7, 0) || ''}</td><td class="num">${f2(m.e2)}</td><td class="lvc"><b>${f2(m.f7)}</b></td>${tg ? `<td class="lvp">${m.c8 != null ? pct(m.c8) : ''}</td>` : ''}<td class="num">${m.g4 ? f2(m.g4) : ''}</td><td></td></tr></tfoot>` : '';
    return `<div class="card pdt" style="padding:0;overflow:auto;max-height:calc(100vh - 300px)"><table class="list"><thead><tr>${head}</tr></thead><tbody>${rows || `<tr><td colspan="${cols}" class="muted" style="padding:24px">입력된 날짜가 없습니다</td></tr>`}</tbody>${foot}</table></div>`;
  }
  const whyAb = w => /^영상/.test(w) ? '영상' : w.length > 3 ? w.slice(0, 3) : w;   // v28.54 : 영상 업무배정 = '영상' (영상 전용 업무표는 추후)
  function renderBoard(r) {
    const list = S._mlist, end = r.range.end > S.today ? S.today : r.range.end, dates = [];
    // v28.18 : 빈칸 · 0 칸 사유 (연차 · 반차 · 대체 · 병가 · 경조 · 업무배정)
    const BI = S._bi && S._bi.k === r.range.start + '|' + end ? S._bi.v : null, W = {};
    if (!BI) api('boardInfo', { from: r.range.start, to: end }).then(v => { S._bi = { k: r.range.start + '|' + end, v }; if (S.view === 'manage' && S.mView === 'board') renderBoard(r); }).catch(() => { });
    else {
      const put = (n, d, t) => { const k = normName(n) + '|' + d; if (!W[k]) W[k] = t; };
      const each = (a, b, fn) => { for (let d = a; d <= b; d = C.addDays(d, 1)) fn(d); };
      BI.leaves.forEach(([n, a, b, h, tr, rs]) => each(a, b, d => put(n, d, tr ? '훈련' : lvKind(rs) || (h ? '반차' : '연차'))));
      BI.alts.forEach(([n, d]) => put(n, d, '대체'));
      BI.offs.forEach(([n, a, b, k]) => each(a, b, d => put(n, d, k)));
      BI.asg.forEach(([n, d, t]) => put(n, d, t));
    }
    const bWhy = (n, d) => W[normName(n) + '|' + d] || '';
    const WTD = {}, wtk = r.range.start + '|' + end;                                       // v28.55 : 업무표 사용자 = 그날 기록 수
    if (list.some(u => wtOnU(u, S._gym))) { if (S._wtd && S._wtd.k === wtk) S._wtd.v.forEach(([id, d, n]) => (WTD[id + '|' + d] = n));
      else api('wtList', { from: r.range.start, to: end }).then(v => { S._wtd = { k: wtk, v: v.days || [] }; if (S.view === 'manage' && S.mView === 'board') renderBoard(r); }).catch(() => { }); }
    const HOL = {}; ((BI && BI.hol) || []).forEach(([d, n]) => (HOL[d] = n || '공휴일'));          // v28.21 : 공휴일 머리 표시
    for (let d = r.range.start; d <= end && dates.length < 100; d = C.addDays(d, 1)) dates.push(d);
    const byU = {}, byA = {}; list.forEach(u => { byU[u.id] = {}; byA[u.id] = {}; u.items.forEach(it => { byU[u.id][it.date] = it.sum || {}; if (it._adj) byA[u.id][it.date] = it._adj; }); });   // v28.52 : 보정 표시
    const cnt = {}; dates.forEach(d => (cnt[d] = list.filter(u => byU[u.id][d]).length));
    $('#mbody').innerHTML = `
      <div class="legend"><span><i class="r-no"></i>목표 미설정</span><span class="muted">색 = 위 '달성 기준' · 숫자 = 그날 평가평균 · 칸 클릭 = 그날 입력 화면</span></div>
      <div class="card board" style="padding:0;overflow:auto;max-height:calc(100vh - 220px)">
      <table class="bd"><thead><tr><th class="bn">이름</th>${dates.map(d => { const w = new Date(d + 'T00:00:00').getDay(), hn = HOL[d]; return `<th class="${hn ? 'hol' : w === 6 ? 'sat' : w === 0 ? 'sun' : ''}" ${hn ? `title="${esc(hn)}"` : ''}>${+d.slice(8)}<small>${hn ? esc(hn.replace(/\(.*\)/, '').slice(0, 3)) : C.WD[w]}</small></th>`; }).join('')}<th class="bt r4">근무일</th><th class="bt r3 t-hi">달성일</th><th class="bt r2 t-lo">미달일</th><th class="bt r1">평가평균</th><th class="bt r0">달성률</th></tr></thead><tbody>
      ${list.map((u, i) => (S.mSort.k === 'group' ? ghd(list, i, x => x.group, dates.length + 6, g => [g.length + '명']) : '') + `<tr data-u="${u.id}" class="gc" style="--gc:${gcol(u.group)}"><td class="bn"><b class="pclk" data-bu="${u.id}">${esc(u.name)}</b>${wtOnU(u, S._gym) ? ' <span class="rtag wtt">업무표</span>' : ''}${u.pend ? ' <span class="rtag pendt">미가입</span>' : ''}<small>${gdot(u.group)}${u.tg ? ` · <span class="tgl">${tMode() === 't' ? '팀 목표' : '개인 목표'} <b>${u.tg}</b></span>` : ''}</small></td>${dates.map(d => {
        const s = byU[u.id][d], why = bWhy(u.name, d), wn = WTD[u.id + '|' + d]; if (!s && wn) return `<td class="wtc${why ? ' why' : ''}" title="${esc(u.name)} ${dLabel(d)} · 업무표 기록 ${wn}건${why ? ' · ' + esc(why) : ''}">${why ? `<span>${esc(whyAb(why))}</span>` : ''}●${wn > 1 ? wn : ''}</td>`; if (!s) return `<td class="e${why ? ' why' : ''}${HOL[d] && !why ? ' hc' : ''}" data-d="${d}" ${why ? `title="${esc(u.name)} ${dLabel(d)} · ${esc(why)}"` : HOL[d] ? `title="${esc(HOL[d])}"` : ''}>${why ? `<span>${esc(whyAb(why))}</span>` : ''}</td>`;
        const v = C.sumDay(s, minsOf(d)).f7, rc = u.tg ? LVC[lvOf(v, u.tg, S._gym)] : 'r-no';
        const aj = byA[u.id][d];
        if (!(v > 1e-9)) return `<td class="z" data-d="${d}" title="${esc(u.name)} ${dLabel(d)} · 실적 0 (${esc(aj ? aj.reason : why || '사유 없음')}) · 근무일엔 들어가고 평가평균에선 빠짐">${aj ? adjTag(aj) : why ? `<span>${esc(whyAb(why))}</span>` : '0'}</td>`;
        return `<td class="${rc}${aj ? ' adjc' : ''}" data-d="${d}" title="${esc(u.name)} ${dLabel(d)} · 평가평균 ${f2(v)}${u.tg ? ' (' + pct(v / u.tg) + ')' : ''} · 주문 ${s.n || 0}건${aj ? ' · ' + esc(aj.reason) + ' (실제 ' + f2(aj.actual) + (aj.kind === 'support' ? ' · 지원 평가 ' : ' + 지원 ') + f2(aj.support) + (aj.base != null ? ' · 기준 평균 ' + f2(aj.base) : '') + ')' : ''}">${(Math.round(v * 10) / 10).toFixed(1)}${aj ? adjTag(aj) : ''}</td>`;
      }).join('')}<td class="bt r4" title="${u.items.length ? wdTip(u.m) : ''}">${u.items.length ? wdN(u.days) : '-'}</td><td class="bt r3 t-hi"><b>${u.items.length && u.tg ? u.hit : '-'}</b></td><td class="bt r2 t-lo"><b>${u.items.length && u.tg ? u.miss : '-'}</b></td><td class="bt r1"><b>${u.items.length ? f2(u.m.f7) : '-'}</b></td><td class="bt r0 ${u.tg && u.items.length ? rateCls(u.m.c8, S._gym) + 't' : ''}">${u.tg && u.items.length ? pct(u.m.c8) : '-'}</td></tr>`).join('') || '<tr><td class="muted" style="padding:24px">표시할 인원이 없습니다</td></tr>'}
      </tbody><tfoot><tr><td class="bn">입력 인원</td>${dates.map(d => `<td>${cnt[d] || ''}</td>`).join('')}<td class="bt r0" colspan="5"></td></tr></tfoot></table></div>`;
    $$('.bd td[data-d]').forEach(td => (td.onclick = () => { const u = S._mlist.find(x => x.id === td.closest('tr').dataset.u); if (!u || u.pend) return; openUser(u, 'day', td.dataset.d); }));
    { const bx = $('#mbody .board'); if (bx && !bx._sc) { bx.scrollLeft = bx.scrollWidth; } }   // v28.55 : 최근 날짜가 보이게
    $$('.bd [data-bu]').forEach(b => (b.onclick = () => { const u = S._mlist.find(x => x.id === b.dataset.bu); if (u && u.pend) return personCard({ name: u.name, group: u.group }); if (u) personCard({ id: u.id, name: u.name, group: u.group, role: u.role, date: u.last || S.today, edit: isAdm() && !isRO() ? () => editUser(u) : null }); }));
  }
  // v28.56 : 월 백업 받기 (설정 화면 · 알림 창 같이 씀)
  async function bkDownload(ym) {
    const x = await api('bkMonth', { ym }); delete x.ok; delete x._ms;
    saveBlob(new Blob([JSON.stringify(x)], { type: 'application/json' }), '업무데이터_월백업_' + ym + '_' + S.today + '.json');
    return x;
  }
  // v28.56 : 월 백업 알림 (백업 권한자 · 하루 한 번) — 마감한 달을 아직 안 받았거나 받은 뒤 바뀐 달 · 진행 중인 달은 14일 넘게 안 받았을 때
  async function bkRemind() {
    if (!S.me || S.pv || isRO() || !can('hr')) return;
    try { if (localStorage.getItem('bkSnooze') === S.today || sessionStorage.getItem('bkAsked')) return; sessionStorage.setItem('bkAsked', '1'); } catch (e) { }
    let r; try { r = await api('bkList'); } catch (e) { return; }
    const age = t => t ? (Date.now() - new Date(String(t).replace(' ', 'T') + '+09:00')) / 864e5 : 1e9, cp = curPeriod();
    const L = (r.months || []).filter(x => x.period === '마감' && (!x.backupAt || x.changed) && x.days > 0);
    const cur = (r.months || []).find(x => cp && x.ym === cp.ym && x.period === '진행');
    if (cur && cp.start && (Date.now() - new Date(cp.start + 'T00:00:00+09:00')) / 864e5 >= 14 && age(cur.backupAt) >= 14) L.push(Object.assign({ mid: true }, cur));
    if (!L.length || !S.me) return;
    try { localStorage.setItem('bkSnooze', S.today); } catch (e) { }   // v36.82 : 어떻게 닫아도 오늘은 다시 안 뜸
    modal(`<h3>💾 월 백업을 받아 둘까요?</h3>
      <div class="note">월 백업 = 한 달 자료를 파일 1개로 (업무 · 연차 · 평가 · 업무배정 · 출근 확인 · 영상 업무표 …). PC나 공유 폴더에 보관하세요. 매일 자동 백업과 별도 사본입니다.</div>
      <div class="bk-remind-table"><table class="list"><colgroup><col style="width:20%"><col style="width:14%"><col style="width:46%"><col style="width:20%"></colgroup><thead><tr><th>귀속월</th><th>상태</th><th>마지막 백업</th><th>다운로드</th></tr></thead><tbody>
      ${L.map(x => `<tr><td><b>${ymLabel(x.ym)}</b></td><td>${x.mid ? '진행 중' : '마감'}</td><td>${x.backupAt ? esc(x.backupAt.slice(0, 16)) + (x.changed ? ' <b class="t-lo">· 그 뒤 바뀜</b>' : '') : '<b class="t-lo">없음</b>'}</td><td><button class="primary sm" data-bkr="${x.ym}">받기</button></td></tr>`).join('')}
      </tbody></table></div>
      <div class="acts"><span class="muted" style="font-size:12px;margin-right:auto;align-self:center">닫으면 오늘은 다시 안 뜹니다</span>${L.length > 1 ? `<button class="primary" data-all>전체 받기 (${L.length}개)</button>` : ''}<button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      const one = async b => { b.disabled = true; try { const x = await bkDownload(b.dataset.bkr); b.textContent = '받음 ✓'; b.dataset.ok = 1; return x; } catch (e) { b.disabled = false; throw e; } };
      $$('[data-bkr]', bg).forEach(b => (b.onclick = async () => { try { const x = await one(b); toast(ymLabel(b.dataset.bkr) + ' 백업을 받았습니다 (일일 ' + x.days.length + '건)'); } catch (e) { toast(e.message, true); } }));
      const all = $('[data-all]', bg);
      if (all) all.onclick = async () => {   // 한 달씩 차례로 (파일은 달마다 1개)
        all.disabled = true; let ok = 0; const bad = [];
        for (const b of $$('[data-bkr]', bg).filter(b => !b.dataset.ok && !b.disabled)) { try { await one(b); ok++; } catch (e) { bad.push(ymLabel(b.dataset.bkr)); } all.textContent = `받는 중 ${ok + bad.length}`; await new Promise(r => setTimeout(r, 700)); }
        all.textContent = bad.length ? '남은 것 받기' : '모두 받음 ✓'; all.disabled = !bad.length;
        toast(bad.length ? bad.join(', ') + ' 백업을 못 받았습니다. 다시 눌러 주세요' : `월 백업 ${ok}개를 받았습니다`, !!bad.length);
      };
    }, 'bk-reminder');
  }
  let monthlyExportInProgress = false;
  async function zipAll(ym, original = false) {
    if (monthlyExportInProgress) return;
    if (!canMonthlyExport()) return toast('관리자만 월 업무현황 엑셀을 다운로드할 수 있습니다', true);
    const list = (S._mlist || []).filter(u => u.items.length);
    if (!list.length) return toast('받을 데이터가 없습니다', true);
    const token = S.token;
    const buttons = [$('#zip'), $('#zipo')].filter(Boolean);
    const pg = $('#pg'), pgt = $('#pgt'), share = shareTot();
    const group = S.manageGroup;
    monthlyExportInProgress = true;
    try {
      if (!(await confirmBox(list.length + '명의 엑셀을 zip 하나로 받습니다. 몇 분 걸릴 수 있습니다.', '받기')) || token !== S.token) return;
      buttons.forEach(button => { button.disabled = true; });
      pg.classList.remove('hide');
      const zip = new JSZip(), fails = [];
      let done = 0;
      for (const u of list) {
        if (token !== S.token) return;
        pgt.textContent = done + '/' + list.length + ' ' + u.name;
        try {
          const mr = await api('getMonth', { userId: u.id, ym });
          if (token !== S.token) return;
          if (original) zip.file(C.fileName(u.name, ym), await makeXlsxBlob(mr.user, ym, mr.target, mr.days));
          else zip.file(sxName(u.name, ym), await simpleXlsxBlob(mr.user, ym, mr.target, mr.days, share));
        } catch (e) { fails.push(u.name); }
        done++; $('i', pg).style.width = (done / list.length * 100) + '%';
      }
      pgt.textContent = '압축 중…';
      const blob = await zip.generateAsync({ type: 'blob' });
      if (token !== S.token) return;
      saveBlob(blob, ymLabel(ym) + ' 업무데이터' + (group ? '_' + group.split(',').join('·') : '') + '.zip');
      pgt.textContent = fails.length ? '실패: ' + fails.join(', ') : '완료';
    } catch (error) {
      if (token === S.token) {
        pgt.textContent = '엑셀 생성 실패';
        toast(error.message, true);
      }
    } finally {
      monthlyExportInProgress = false;
      buttons.forEach(button => { button.disabled = false; });
    }
  }

  const rerender = () => (isSetView(S.view) ? renderSettings() : renderManage());
  // v28.31 : 기간 화면 정리 — ① 진행 중인 달 ② 귀속월 목록 (이어짐 확인) ③ 지난 달 한꺼번에 추가 (시작일만 넣으면 마감일 자동)
  function pastRows() {
    const L = S.periods.slice().sort((a, b) => (a.start < b.start ? -1 : 1)), first = L[0];
    if (!first) return [];
    const out = []; let ym = ymAdd(first.ym, -1);
    for (let i = 0; i < 12; i++) { out.push(ym); if (ym.slice(5) === '01' && i >= 0 && first.ym.slice(5) !== '01') break; ym = ymAdd(ym, -1); }
    return { first, yms: out };
  }
  function periodBody() {
    const open = S.periods.find(p => p.status === '진행');
    const lastClosed = S.periods.filter(p => p.status === '마감').pop();
    const nextYm = open ? open.ym : (lastClosed ? nextYmOf(lastClosed.ym) : ymForStart(C.addDays(S.today, 1)));
    const L = S.periods.slice().sort((a, b) => (a.start < b.start ? 1 : -1));            // 최신 → 예전
    const link = (p, i) => { const older = L[i + 1]; if (!older || !older.end) return ''; const want = addDaysStr(older.end, 1); if (want === p.start) return '<span class="pok">✓ 이어짐</span>';
      return want < p.start ? `<span class="pbad">⚠ 빈 날 ${older.end} ~ ${p.start}</span>` : `<span class="pbad">⚠ ${ymLabel(older.ym)}와 겹침</span>`; };
    const pr = (p, i) => `<tr><td><b>${ymLabel(p.ym)}</b></td><td>${p.start}</td><td>${p.end || '-'}</td><td>${periodChip(p)}</td><td>${link(p, i)}</td></tr>`;
    const PR = pastRows(), guess = (ym, ref) => { const d = +(ref || '').slice(8) || 1; const [y, m] = ymAdd(ym, -1).split('-'); const last = new Date(+y, +m, 0).getDate(); return y + '-' + m + '-' + String(Math.min(d, last)).padStart(2, '0'); };
    return `
      <div class="psec"><div class="psh"><b>① 진행 중인 달</b><span class="muted">${open ? ymLabel(open.ym) + ' · ' + open.start + ' 부터' : '진행 중인 달 없음'}</span></div>
      ${open ? `
      <div class="row" style="gap:12px;align-items:flex-end">
        <div class="fld"><label>귀속월</label><input type="month" id="pym" value="${open.ym}"></div>
        <div class="fld"><label>시작일</label><input type="date" id="pst" value="${open.start}"></div>
        <div class="fld"><label>마감일</label><input type="date" id="pen"></div>
        <button class="primary" id="pclose">${ymLabel(open.ym)} 마감</button>
        <button id="pedit">귀속월 · 시작일만 수정</button>
      </div>
      <div class="note">${ymLabel(open.ym)} 전용 칸입니다. 마감하면 다음 달이 마감일 다음 날부터 자동으로 열립니다.</div>` : `
      <div class="row" style="gap:12px;align-items:flex-end">
        <div class="fld"><label>귀속월</label><input type="month" id="pym" value="${nextYm}"></div>
        <div class="fld"><label>시작일</label><input type="date" id="pst" value="${lastClosed ? addDaysStr(lastClosed.end, 1) : ''}"></div>
        <button class="primary" id="popen">이 달 시작</button>
      </div>`}
      ${lastClosed ? `<div class="row" style="margin-top:8px"><button class="sm" id="pcancel">최근 마감 취소 (${ymLabel(lastClosed.ym)})</button></div>` : ''}</div>
      <div class="psec"><div class="psh"><b>② 귀속월 목록</b><span class="muted">${L.length}개 · 날짜가 빈 곳 · 겹친 곳은 빨간색</span></div>
        <table class="list"><thead><tr><th>귀속월</th><th>시작일</th><th>마감일</th><th>상태</th><th>앞 달과</th></tr></thead><tbody>
        ${L.slice(0, 4).map(pr).join('') || '<tr><td colspan="5" class="muted">기간 없음</td></tr>'}</tbody></table>
        ${L.length > 4 ? `<details class="fold"><summary>나머지 ${L.length - 4}개 보기</summary><table class="list"><tbody>${L.slice(4).map((p, i) => pr(p, i + 4)).join('')}</tbody></table></details>` : ''}</div>
      ${PR.first ? `<div class="psec"><div class="psh"><b>③ 지난 달 추가</b><span class="muted">웹 쓰기 전 달 (엑셀로 가져올 달) · <b>시작일만 확인</b>하면 마감일은 뒤 달 시작 전날로 자동</span></div>
        <table class="list ppast"><thead><tr><th><input type="checkbox" id="ppall" checked aria-label="모두"></th><th>귀속월</th><th>시작일</th><th>마감일 (자동)</th></tr></thead><tbody>
        ${PR.yms.map((ym, i) => `<tr data-pym="${ym}"><td><input type="checkbox" class="ppc" checked aria-label="추가"></td><td><b>${ymLabel(ym)}</b></td><td><input type="date" class="pps" value="${guess(ym, i ? '' : PR.first.start) && ''}"></td><td class="ppe muted">-</td></tr>`).join('')}
        </tbody></table>
        <div class="row" style="gap:10px;margin-top:8px;align-items:center"><button class="primary" id="ppadd">체크한 달 추가</button><span class="muted" id="ppmsg">위에서부터 (최신 달부터) 차례로 이어 붙입니다 · 시작일이 빈 달은 건너뜀</span></div></div>` : ''}`;
  }
