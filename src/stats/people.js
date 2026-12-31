  // ================================================================ 인원 관리 (관리자) : 한 사람 = 한 줄
  const ORG_DEF = {
    title: '조 립 팀   조 직 도', top: [{ rank: '이사', name: '이광영' }], resign: 0,
    blocks: [{ name: '1그룹 (특수 & 프리미엄)', cols: [['1그룹']], min: 20 }, { name: '2그룹 (일반)', cols: [['2그룹']], min: 20 }, { name: '3그룹 (일반 & 대량)', cols: [['3그룹']], min: 20 },
      { name: '4그룹 (일반 & 추천)', cols: [['4그룹']], min: 20 }, { name: '5그룹 (라인 / 제조)', cols: [['라인'], ['제조']], min: 20 },
      { name: '안정화 & O/S', cols: [['안정화']], min: 0 }, { name: '출력 & 재고 & 지원', cols: [['출력', '지원', '영상']], min: 0 }],
  };
  let ORGV = null;   // v28.63 : 조직도 보기 전용 자료 (모든 사용자)
  const orgCfg = () => { const o = Object.assign({}, ORG_DEF, ((ORGV || S._ppl) && (ORGV || S._ppl).org) || {}); if (!Array.isArray(o.blocks) || !o.blocks.length) o.blocks = ORG_DEF.blocks; if (!Array.isArray(o.top)) o.top = ORG_DEF.top; return o; };
  const LV = ['A', 'B', 'C', 'D'];
  const pRank = r => r.title === '팀장' ? -1 : r.title === '매니저' ? 0 : ['육아', '병가'].includes(r.status) ? 9 : r.title === '파트장' ? 1 : LV.includes(r.level) ? 2 + LV.indexOf(r.level) : 6;
  const listRank = r => r.title === '팀장' ? 0 : r.title === '매니저' ? 1 : r.title === '파트장' ? 2 : 3;   // 명단 · 업무 현황 · 연차 : 매니저 → 파트장 → 사원(사번 = 입사 순)
  const pSort = (a, b) => pRank(a) - pRank(b) || ((a.seq == null ? 1e9 : a.seq) - (b.seq == null ? 1e9 : b.seq)) || (a.ord - b.ord);
  const orgC3 = r => r.title === '매니저' ? '매니저' : ['계약', '육아', '병가'].includes(r.status) ? r.status : (r.level || r.job || '');
  const orgC4 = r => r.title === '매니저' ? '매' : r.title === '파트장' ? '파트' : (r.job || '');
  const orgKind = r => r.title === '팀장' ? 'tl' : r.title === '매니저' ? 'mg' : ['육아', '병가'].includes(r.status) ? 'off' : r.title === '파트장' ? 'pl' : '';
  function orgData() {
    const rows = ((ORGV || S._ppl).rows || []).slice().sort(pSort), cfg = orgCfg();
    const blocks = cfg.blocks.map(b => {
      const cols = b.cols.map(gs => rows.filter(r => gs.includes(r.grp)));
      const mg = []; cols.forEach(c => c.filter(r => r.title === '매니저').forEach(r => mg.push(r.disp || r.name)));
      return { name: b.name, g: (b.cols[0] || [])[0] || '', gs: b.cols, cols, mgr: b.mgr || (mg.length ? '매니저 : ' + mg.join('/') : ''), n: Math.max(b.min || 0, ...cols.map(c => c.length)) };
    });
    const st = rows.filter(r => r.title !== '팀장' && r.title !== '매니저' && r.title !== '파트장' && !['육아', '병가'].includes(r.status));
    const cnt = f => rows.filter(f).length, job = j => st.filter(r => (j === '안정화' ? r.job === '안정' : r.job === j)).length;
    const total = rows.length, contract = cnt(r => r.status === '계약'), sick = cnt(r => r.status === '병가'), baby = cnt(r => r.status === '육아'), acc = cnt(r => r.status === '사고처리');
    const sum = [['팀장', cnt(r => r.title === '팀장')], ['매니저', cnt(r => r.title === '매니저')], ['파트장', cnt(r => r.title === '파트장')], ['조립', job('조립')], ['지원', job('지원')], ['영상', job('영상')],
      ['출력', job('출력')], ['안정화', job('안정화')], ['사고처리', acc], ['인원', total], ['정규직', total - contract], ['계약직', contract], ['총인원', total], ['퇴사예정', +cfg.resign || 0],
      ['병가', sick], ['육아', baby], ['실근무인원', total - sick - baby - acc]];
    return { cfg, blocks, sum, heads: rows.filter(r => r.title === '팀장') };
  }
  let _libs = {};
  const loadLib = (name, url) => window[name] ? Promise.resolve(window[name]) : (_libs[name] = _libs[name] || new Promise((ok, no) => {
    const sc = document.createElement('script'); sc.src = url; sc.onload = () => ok(window[name]); sc.onerror = () => { _libs[name] = null; no(new Error('엑셀 도구를 불러오지 못했습니다 (인터넷 확인)')); }; document.head.appendChild(sc);
  }));
  async function renderOrgView() {
    const main = $('#main'); main.innerHTML = pageHead('조직도') + '<div class="pgb"><div class="muted">불러오는 중…</div></div>';
    const tk = S.token; let r;
    try { r = isAdm0() || (S.me.perms || []).includes('people') || isRO() ? await api('people') : await api('orgView'); } catch (e) { try { r = await api('orgView'); } catch (e2) { main.innerHTML = pageHead('조직도') + `<div class="pgb"><div class="warn">${esc(e2.message)}</div></div>`; return; } }
    if (tk !== S.token || S.view !== 'org') return;
    ORGV = r; main.innerHTML = pageHead('조직도', `<span class="muted">명단 ${r.rows.length}명</span>`) + '<div class="pgb" id="pbody"></div>'; drawOrg(true);
  }
  async function renderPeople(tab) {
    const main = $('#main'); if (tab) S.pTab = tab; if (!S.pTab) { try { S.pTab = sessionStorage.getItem('pTab'); } catch (e) { } } S.pTab = S.pTab === 'org' ? 'org' : 'list';
    main.innerHTML = admHead('인원 현황 / 관리', 'people') + '<div class="pgb"><div class="muted">불러오는 중…</div></div>';
    const tk = S.token, seq = S._peopleReadSeq = (S._peopleReadSeq || 0) + 1, period = curPeriod();
    // Read targets through the same API as monthly work; inherited values stay consistent.
    const [people, targets] = await Promise.allSettled([api('people'), period ? api('listUsers', { ym: period.ym }) : Promise.resolve(null)]);
    if (tk !== S.token || S.view !== 'people' || seq !== S._peopleReadSeq) return;
    if (people.status !== 'fulfilled') { main.innerHTML = admHead('인원 현황 / 관리', 'people') + '<div class="warn">' + esc(people.reason.message) + '</div>'; return; }
    S._ppl = people.value;
    const users = targets.status === 'fulfilled' && targets.value ? targets.value.users || [] : [];
    S._pplTargets = { ym: period ? period.ym : null, failed: targets.status === 'rejected', byId: new Map(users.map(u => [String(u.id), u])), byName: new Map(users.map(u => [normName(u.name), u])) };
    drawPeople();
  }
  function drawPeople() {
    ORGV = null;
    const P = S._ppl, rows = P.rows, reg = rows.filter(x => x.acct).length;
    $('#main').innerHTML = isRO() ? pageHead(S.pTab === 'org' ? '조직도' : '인원 현황', `<span class="muted">명단 ${rows.length}명 · 등록 ${reg}</span>`) + '<div class="pgb" id="pbody"></div>' : admHead('인원 현황 / 관리', 'people', `<span class="muted">명단 ${rows.length}명 · 등록 ${reg} · 아직 등록 안 함 ${rows.length - reg}${P.extra.length ? ' · <b class="t-lo">명단 외 계정 ' + P.extra.length + '</b>' : ''}</span>`,
      `<div class="seg"><button data-pt="list" class="${S.pTab === 'list' ? 'on' : ''}">명단</button><button data-pt="org" class="${S.pTab === 'org' ? 'on' : ''}">조직도</button></div>`) + '<div class="pgb" id="pbody"></div>';
    $$('[data-pt]').forEach(b => (b.onclick = () => { S.pTab = b.dataset.pt; try { sessionStorage.setItem('pTab', S.pTab); } catch (e) { } drawPeople(); }));
    if (S.pTab === 'org') drawOrg(); else drawPList();
  }
  // v37.76 : 제목 줄에 있던 [명단 | 조직도]와 등록 수를 아래 줄로
  function pplTop() {
    const t = $('#pbody>.toolbar'), P = S._ppl; if (!slim() || S.view !== 'people' || !t || !P) return;
    const h = $('#main>.ph'), c = $('.muted', h), d = $('.seg:not(.admseg)', h); if (!h || !c || !d) return;
    h.className = 'ph ph-0'; const s = d.cloneNode(true), n = c.cloneNode(true); n.innerHTML = n.innerHTML.replace(/^명단 \d+명 · /, ''); s.classList.add('pt-s'); $$('[data-pt]', s).forEach(b => (b.onclick = () => $(`.ph [data-pt="${b.dataset.pt}"]`).click()));
    t.prepend(s); if ($('#pcnt', t)) $('#pcnt', t).after(n); else s.after(n);
  }
  // v28.1 : 엑셀 필터처럼 열 제목을 눌러 값 고르기 (여러 화면 공용)
  //  colFilter({ key, cols:[[k,'제목',x=>값]], base:()=>다른 조건까지 거른 목록, redraw, scope:'.표클래스' })
  function colFilter(o) {
    const st = () => { S.cf = S.cf || {}; return (S.cf[o.key] = S.cf[o.key] || {}); };
    const col = k => o.cols.find(c => c[0] === k);
    const val = (k, x) => { const v = col(k)[2](x); return v == null || v === '' ? '(빈칸)' : String(v); };
    const ok = (x, skip) => Object.entries(st()).every(([k, set]) => k === skip || !set.length || !col(k) || set.includes(val(k, x)));
    const n = () => Object.values(st()).filter(v => v.length).length;
    const on = k => (st()[k] || []).length ? 'fon' : '';
    const F = {
      ok, n, filter: arr => arr.filter(x => ok(x)),
      th: (k, cls) => `<th data-fk="${k}" class="pfth ${cls || ''} ${on(k)}">${col(k)[1]} ▾</th>`,        // 칸 전체를 누르면 필터
      ico: k => `<b data-fk="${k}" class="pfb ${on(k)}" title="골라 보기">▾</b>`,                     // 정렬되는 제목 옆에 붙는 작은 ▾
      bar: () => n() ? `<button class="sm pfclr" data-cfclr="${o.key}">필터 ${n()}개 해제 ✕</button>` : '',
      bind() {
        $$(o.scope + ' [data-fk]').forEach(el => (el.onclick = e => { e.stopPropagation(); pop(el, el.dataset.fk); }));
        $$(`[data-cfclr="${o.key}"]`).forEach(b => (b.onclick = () => { S.cf[o.key] = {}; closeAll(); o.redraw(); }));
      },
    };
    const closeAll = () => document.querySelectorAll('.pfpop').forEach(e => e.remove());
    function pop(el, k) {
      closeAll();
      const cnt = {}; o.base().filter(x => ok(x, k)).forEach(x => { const v = val(k, x); cnt[v] = (cnt[v] || 0) + 1; });
      const ord = col(k)[3];        // 값 순서를 정해 둔 열 (없으면 가나다)
      const vals = Object.keys(cnt).sort((a, b) => a === '(빈칸)' ? 1 : b === '(빈칸)' ? -1 : ord ? (ord.indexOf(a) + 1 || 99) - (ord.indexOf(b) + 1 || 99) || a.localeCompare(b, 'ko') : a.localeCompare(b, 'ko', { numeric: true }));
      const cur = st()[k] || [];
      cur.forEach(v => { if (!(v in cnt)) { vals.push(v); cnt[v] = 0; } });
      const p = document.createElement('div'); p.className = 'pfpop';
      p.innerHTML = `<div class="pft">${col(k)[1]}</div><div class="pfl">${vals.map(v => `<label><input type="checkbox" value="${esc(v)}" ${cur.includes(v) ? 'checked' : ''}><span>${esc(v)}</span><em>${cnt[v]}</em></label>`).join('') || '<div class="muted">값 없음</div>'}</div>
        <div class="pfa"><button data-x>이 열 해제</button><button class="primary" data-c>닫기</button></div>`;
      document.body.appendChild(p);
      const r = el.getBoundingClientRect(); p.style.top = Math.min(r.bottom + 4, innerHeight - p.offsetHeight - 10) + 'px'; p.style.left = Math.max(10, Math.min(r.left, innerWidth - p.offsetWidth - 10)) + 'px';
      const reopen = () => { const n2 = document.querySelector(`${o.scope} [data-fk="${k}"]`); if (n2) pop(n2, k); };
      p.querySelectorAll('input').forEach(i => (i.onchange = () => { st()[k] = [...p.querySelectorAll('input:checked')].map(x => x.value); o.redraw(); reopen(); }));
      p.querySelector('[data-x]').onclick = () => { delete st()[k]; p.remove(); o.redraw(); };
      p.querySelector('[data-c]').onclick = () => p.remove();
      setTimeout(() => { const off = e => { if (!document.body.contains(p)) return document.removeEventListener('mousedown', off); if (!p.contains(e.target) && !e.target.closest('[data-fk]')) { p.remove(); document.removeEventListener('mousedown', off); } }; document.addEventListener('mousedown', off); }, 0);
    }
    return F;
  }
  const PCOL = [['title', '직책', x => x.title], ['rank', '직급', x => x.rank], ['level', '레벨', x => x.level], ['status', '상태', x => x.status], ['job', '세부직무', x => x.job],
    ['lvg', '연차 등급', x => x.lv_grade], ['sat', '토요', x => x.in_roster ? '포함' : '제외'], ['hrg', '레벨(목표수량)', x => x.hr_use ? (x.hr_grade || '-') : '대상 아님'],
    ['acct', '계정', x => !x.acct ? '미등록' : x.acct.nopin ? '비밀번호 없음' : x.acct.tmp ? '임시 비밀번호' : '등록됨']];
  const pBase = () => { const P = S._ppl, g = S.pG || '', f = S.pF || ''; return P.rows.filter(x => (!g || g.split(',').includes(x.grp)) && (!f || (f === 'y') === !!x.acct || (f === 'hr' && x.hr_use) || (f === 'sat' && x.in_roster))); };
  const PF = colFilter({ key: 'ppl', cols: PCOL, base: pBase, redraw: () => drawPList(), scope: '.plist' });
  function peopleTargetValue(x) {
    const T = S._pplTargets || {};
    if (!T.ym) return '귀속월 없음';
    if (!x.acct) return '계정 미등록';
    if (T.failed) return '조회 불가';
    const u = (T.byId && T.byId.get(String(x.acct.id))) || (T.byName && T.byName.get(normName(x.name)));
    return !u ? '조회 불가' : +u.target > 0 ? f1d(+u.target) : '미설정';
  }
  function drawPList() {
    const P = S._ppl, g = S.pG || '', f = S.pF || '', targetYm = (S._pplTargets || {}).ym, teamTarget = targetYm && goalOf(targetYm).team;
    const rows = PF.filter(pBase())
      .sort((a, b) => (P.groups.indexOf(a.grp) - P.groups.indexOf(b.grp)) || listRank(a) - listRank(b) || (a.empno ? String(a.empno).padStart(12, '0') : '999999999999').localeCompare((b.empno ? String(b.empno).padStart(12, '0') : '999999999999')) || a.name.localeCompare(b.name, 'ko'));
    // v37.65 : 심플 명단 — 직책 · 직급 · 레벨 한 칸, 팀 목표는 표 위에 한 번, 할 일이 없는 값은 짧은 표시 (마우스를 올리면 원래 말)
    const nil = t => `<span class="pl-n" title="${t}">–</span>`, yes = t => `<span class="pl-y" title="${t}">✓</span>`;
    const acc = x => !x.acct ? '<span class="pl-c wait">미등록</span>' : (x.acct.nopin ? '<span class="pl-c bad" title="비밀번호 없음 · 로그인할 수 없음">비번 없음</span>' : x.acct.tmp ? '<span class="pl-c tmp" title="임시 비밀번호">임시 비번</span>' : yes('등록됨')) + (x.acct.role !== '일반' ? `<span class="pl-c">${esc(x.acct.role)}</span>` : '');
    const pos = x => `<span class="pl-t"><b>${esc(x.title)}</b><small>${x.rank && x.rank !== x.title ? esc(x.rank) : ''}</small><i>${esc(x.level)}</i></span>`;
    const goal = x => { const v = peopleTargetValue(x); return v === '미설정' ? nil('개인 목표 미설정') : v === '계정 미등록' ? nil('계정 미등록') : /^[\d.]+$/.test(v) ? `<b>${esc(v)}</b>` : `<span class="muted">${esc(v)}</span>`; };
    const fk = (k, t) => PF.th(k).replace(/^<th/, '<span').replace(/<\/th>$/, '</span>').replace(/>[^<]* ▾/, `>${t} ▾`), open = S._pFold = S._pFold || {};
    const fold = (k, t, c, body) => `<details class="pl-f" data-pf="${k}"${open[k] ? ' open' : ''}><summary><b>${t}</b> <span data-cnt>${c}</span></summary><div class="pl-fb">${body}</div></details>`;
    $('#pbody').innerHTML = `<div class="toolbar pl-tb">
        <input id="pq" placeholder="이름 검색" value="${esc(S.pQ || '')}" style="width:150px">
        <span class="pgch">${[''].concat(P.groups).map(x => { const on = x ? g.split(',').includes(x) : !g; return `<button type="button" data-pgc="${esc(x)}" class="${on ? 'on' : ''}">${x ? gdot(x) : '전체 그룹'}</button>`; }).join('')}</span>
        <select id="pf"><option value="">전체</option><option value="y" ${f === 'y' ? 'selected' : ''}>등록함</option><option value="n" ${f === 'n' ? 'selected' : ''}>아직 등록 안 함</option><option value="hr" ${f === 'hr' ? 'selected' : ''}>월말데이터 대상</option><option value="sat" ${f === 'sat' ? 'selected' : ''}>토요 명단</option></select>
        <span class="muted" id="pcnt">${rows.length}명</span>${PF.bar()}<span style="flex:1"></span>
        ${isAdm0() && !isRO() ? `<label class="btn-file" title="처음 한 번 조직도 엑셀(조립팀 시트)로 명단을 채울 때만"><input type="file" id="rsfile" accept=".xlsm,.xlsx,.xls" hidden><span>조직도 엑셀로 한 번에 넣기…</span></label>` : ''}
        ${isRO() ? '' : '<button class="primary" id="padd">+ 인원 추가</button>'}
        <span class="pl-ref"><span>목표 기준 <b>${targetYm ? esc(ymLabel(targetYm)) + ' 귀속월' : '귀속월 미설정'}</b></span><span>팀 목표 <b>${teamTarget ? f1d(teamTarget) : '미설정'}</b></span><small>조회 전용 · 개인 목표 화면에서 설정${(S._pplTargets || {}).failed ? ' · 개인 목표 조회에 실패했습니다. 메뉴를 다시 열어 주세요.' : ''}</small></span></div>
      <div class="card pl-card"><table class="list plist"><thead><tr>
        <th>이름</th><th class="pl-h3">${fk('title', '직책')}${fk('rank', '직급')}${fk('level', '레벨')}</th>${PF.th('status')}${PF.th('job')}<th>사번</th>${PF.th('lvg')}${PF.th('sat')}${PF.th('hrg')}<th class="num">개인 목표</th>${PF.th('acct')}</tr></thead><tbody>
      ${rows.map((x, i) => ghd(rows, i, y => y.grp, 10, g => [g.length + '명', '등록 ' + g.filter(y => y.acct).length]) + `<tr data-n="${esc(x.name)}" class="gc" style="cursor:pointer;--gc:${gcol(x.grp)}"><td><b>${esc(x.disp || x.name)}</b></td><td>${pos(x)}</td>
        <td>${x.status && x.status !== '정규' ? `<span class="pl-c${x.status === '계약' ? '' : ' bad'}">${esc(x.status)}</span>` : esc(x.status)}</td><td>${esc(x.job)}</td><td class="pl-no">${esc(x.empno)}</td><td>${esc(x.lv_grade)}</td><td>${x.in_roster ? yes('토요 명단 포함') : nil('토요 명단 제외')}</td>
        <td>${x.hr_use ? esc(x.hr_grade) || '<span class="muted">미정</span>' : nil('월말데이터 대상 아님')}</td><td class="num people-goal">${goal(x)}</td><td>${acc(x)}</td></tr>`).join('')}<tr id="pnone" style="display:none"><td colspan="10" class="muted" style="padding:20px">없음</td></tr>
      </tbody></table></div>
      <div class="pl-fs">${P.extra.length ? fold('extra', '명단 외 계정', P.extra.length + '개', `<div class="muted">명단에 없는 이름의 계정 (테스트 · 중복 · 퇴사)</div>
        <table class="list"><thead><tr><th>이름</th><th>그룹</th><th>권한</th><th class="num">입력일수</th><th>마지막 입력</th><th></th></tr></thead><tbody>
        ${P.extra.map(u => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.group)}</td><td>${esc(u.role)}</td><td class="num">${u.days}</td><td>${esc(u.last || '-')}</td>
          <td style="white-space:nowrap">${isAdm0() && !isRO() ? `<button data-rn="${esc(u.id)}">이름 바꾸기</button>${u.role === '일반' ? ` <button class="danger" data-ud="${esc(u.id)}">계정 삭제</button>` : ''}` : ''}</td></tr>`).join('')}</tbody></table>`) : ''}
      ${isAdm0() && !isRO() ? fold('view', '보기 전용 계정', (P.viewers || []).length + '명', `<div class="muted">명단 밖 · 이사님 등 · 볼 수만 있고 명단 · 조직도 · 업무 현황 · 통계 · 연차에는 안 나옴<br>보안을 위해 <b>새 보기 전용 계정은 만들 수 없습니다</b> (v29.70). 지금 있는 계정의 비밀번호 초기화 · 빼기만 됩니다.</div>
        <table class="list"><thead><tr><th>이름</th><th>상태</th><th>마지막 로그인</th><th></th></tr></thead><tbody>
        ${(P.viewers || []).map(v => `<tr><td><b>${esc(v.name)}</b></td><td>${v.reg ? (v.tmp ? '<span class="lst">임시 비밀번호</span>' : '<span class="lst ok">등록됨</span>') : '<span class="muted">등록 전 (등록 불가)</span>'}</td><td class="muted">${esc(v.last ? v.last.slice(5, 16).replace('T', ' ') : '-')}</td>
          <td style="white-space:nowrap">${v.reg ? `<button data-vp="${esc(v.id)}" data-vn="${esc(v.name)}">비밀번호 초기화</button> ` : ''}<button class="danger" data-vd="${esc(v.name)}">빼기</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted" style="padding:12px">없음</td></tr>'}</tbody></table>`) : ''}
      ${isAdm0() ? fold('acc', '사고 담당', '', '<div id="accadm"><span class="muted">사고 담당 불러오는 중…</span></div>') : ''}</div>`;
    $$('#pbody details[data-pf]').forEach(d => (d.ontoggle = () => { open[d.dataset.pf] = d.open; }));
    pplTop();
    if ($('#accadm') && window.ACC) window.ACC.adminCard($('#accadm'));     // v28.42 : 사고 담당
    // 이름 검색은 줄을 숨기기만 함 (입력칸을 다시 그리지 않아 한글 입력이 ㄱㅏㅇ 처럼 풀리지 않음)
    const applyQ = () => {
      const q = normName(S.pQ || ''); let n = 0;
      $$('.plist tbody tr[data-n]').forEach(tr => { const m = !q || tr.dataset.n.includes(q) || tr.cells[0].textContent.includes(q); tr.style.display = m ? '' : 'none'; if (m) n++; });
      $$('.plist tbody tr.ghd').forEach(h => { let x = h.nextElementSibling, vis = false; while (x && !x.classList.contains('ghd')) { if (x.dataset.n && x.style.display !== 'none') vis = true; x = x.nextElementSibling; } h.style.display = vis ? '' : 'none'; });
      $('#pcnt').textContent = n + '명'; $('#pnone').style.display = n ? 'none' : '';
    };
    $('#pq').oninput = e => { S.pQ = e.target.value; applyQ(); };
    applyQ();
    $$('[data-pgc]').forEach(b => (b.onclick = () => { S.pG = window.CZFilterV4.toggle(S.pG, b.dataset.pgc).join(','); drawPList(); }));   // v28.47 : 여러 그룹
    $('#pf').onchange = e => { S.pF = e.target.value; drawPList(); };
    PF.bind();
    if ($('#padd')) $('#padd').onclick = () => personEdit(null);
    $$('.plist tbody tr[data-n]').forEach(tr => (tr.onclick = () => personEdit(P.rows.find(x => x.name === tr.dataset.n))));
    if ($('#rsfile')) $('#rsfile').onchange = async e => {
      const fl = e.target.files[0]; e.target.value = ''; if (!fl) return;
      let p; try { p = await readRosterFile(fl); } catch (err) { return toast('읽기 실패 : ' + err.message, true); }
      if (!p.rows.length) return toast('명단에 이름이 없습니다', true);
      rosterPreview(p, { rows: P.rows.map(x => Object.assign({}, x)), groups: P.groups });
    };
    // v28.37 : 보기 전용 계정 (명단 밖)
    const vwAfter = x => { P.viewers = x.viewers; S._mcache = {}; renderPeople(); };
    if ($('#vwadd')) $('#vwadd').onclick = async () => { const n = $('#vwn').value.trim(); if (!n) return toast('이름을 입력하세요', true); try { vwAfter(await api('viewerSet', { mode: 'add', name: n })); toast(n + ' 보기 전용 추가 · [처음 등록]에서 비밀번호를 정하시면 됩니다'); } catch (er) { toast(er.message, true); } };
    $$('[data-vd]').forEach(b => (b.onclick = async () => { const n = b.dataset.vd; if (!(await confirmBox('<b>' + esc(n) + '</b> 보기 전용 계정을 뺄까요?<br><span class="muted">등록된 계정도 지워져 더 이상 로그인할 수 없습니다.</span>', '빼기'))) return; try { vwAfter(await api('viewerSet', { mode: 'del', name: n })); toast(n + ' 뺌'); } catch (er) { toast(er.message, true); } }));
    $$('[data-vp]').forEach(b => (b.onclick = () => modal(`<h3>${esc(b.dataset.vn)} 비밀번호 초기화</h3><div class="fld"><label>임시 비밀번호 (숫자 4자리)</label><input id="vtp" inputmode="numeric" maxlength="4" autocomplete="off"></div><div class="note">로그인 후 [비밀번호 변경]으로 바꾸시라고 전해 주세요.</div><div class="acts"><button data-c>취소</button><button class="primary" data-s>초기화</button></div>`, (bg2, close2) => {
      $('[data-c]', bg2).onclick = close2;
      $('[data-s]', bg2).onclick = async () => { try { if (window.weakPin($('#vtp', bg2).value)) throw new Error(WEAK_PIN_MSG); await api('resetPin', { userId: b.dataset.vp, pin: $('#vtp', bg2).value }); close2(); toast(b.dataset.vn + ' 임시 비밀번호 설정'); renderPeople(); } catch (er) { toast(er.message, true); } };
    })));
    $$('[data-rn]').forEach(b => (b.onclick = () => {
      const u = P.extra.find(y => y.id === b.dataset.rn);
      modal(`<h3>${esc(u.name)} 이름 바꾸기</h3><div class="fld"><label>새 이름</label><input id="nn" value="${esc(u.name)}" autocomplete="off"></div>
        <div class="note">같은 이름의 계정이 이미 있으면 바꿀 수 없습니다. 중복 계정이면 기록을 확인한 뒤 삭제하세요.</div>
        <div class="acts"><button data-c>취소</button><button class="primary" data-s>바꾸기</button></div>`, (bg2, close2) => {
        $('[data-c]', bg2).onclick = close2;
        $('[data-s]', bg2).onclick = async () => { try { const x = await api('renameUser', { userId: u.id, name: $('#nn', bg2).value }); close2(); toast(u.name + ' → ' + x.name); S._mcache = {}; renderPeople(); } catch (er) { toast(er.message, true); } };
      });
    }));
    $$('[data-ud]').forEach(b => (b.onclick = async () => {
      const u = P.extra.find(y => y.id === b.dataset.ud);
      if (!(await confirmBox('<b>' + esc(u.name) + '</b> (' + esc(u.group) + ') 계정을 삭제할까요?<br><span class="muted">이 계정이 입력한 모든 달의 데이터와 목표도 함께 지워지며 되돌릴 수 없습니다.</span>' + (u.days ? '<br><b style="color:var(--red)">입력한 데이터 ' + u.days + '일이 있습니다.</b>' : ''), '삭제'))) return;
      try { const x = await api('deleteUser', { userId: u.id }); toast(u.name + ' 삭제 (데이터 ' + x.rows + '일)'); S._mcache = {}; renderPeople(); } catch (er) { toast(er.message, true); }
    }));
  }
  // 한 사람 편집 : 기본 · 계정 · 연차 · 월말데이터
  function personEdit(x) {
    const P = S._ppl, v = x || { grp: (S.pG || '').split(',').length === 1 ? (S.pG || '') : '', title: '사원', rank: '사원', in_roster: true, hr_use: true }, a = v.acct;
    const fullA = isAdm0() && !isRO(), locked = isRO() || (!isAdm0() && !!(a && a.role !== '일반'));   // v28 : 보기 전용 · 추가 권한 매니저
    const opt = (list, val, blank) => (blank ? '<option value=""></option>' : '') + list.concat(val && !list.includes(val) ? [val] : []).map(o => `<option ${o === (val || '') ? 'selected' : ''}>${esc(o)}</option>`).join('');
    // v37.66 : 수정 창 — 조직도 · 연차 토요 · 월말데이터를 한 화면에, 한 줄에 두 칸. 계정은 항목이 많아 탭으로. 입력 id · 저장 내용은 그대로
    const fld = (label, body, help, c) => `<div class="fld${c ? ' ' + c : ''}"><label>${label}${help ? ` <small>${help}</small>` : ''}</label>${body}</div>`;
    const inp = (id, label, val, help, at, c) => fld(label, `<input id="${id}" value="${esc(val == null ? '' : val)}" autocomplete="off"${at ? ' ' + at : ''}>`, help, c);
    const sel = (id, label, list, val, help) => fld(label, `<select id="${id}">${opt(list, val, true)}</select>`, help);
    const acS = !x ? null : !a ? ['미등록', 'wait'] : a.nopin ? ['비번 없음', 'bad'] : a.tmp ? ['임시 비번', 'tmp'] : null;
    let tab = 'base';
    modal(`<div class="dhd"><div><h3>${x ? esc(x.disp || x.name) : '인원 추가'}</h3><span class="muted">${x ? gdot(x.grp) + ' · ' + esc(x.title) : '조직도에 새 사람 추가 (등록은 본인이 [처음 등록])'}</span></div><button data-n>닫기</button></div>
      <div class="seg pe-tb"><button data-tb="base" class="on">인원 정보</button><button data-tb="acct">계정 · 권한${acS ? ` <span class="pl-c ${acS[1]}">${acS[0]}</span>` : ''}</button></div>
      <div data-pane="base" class="pe-g">
        <section class="pe-s"><h4>기본 <small>조직도</small></h4><div class="pe-f">
          ${inp('p_name', '이름', v.disp || v.name, '관리툴 이름 그대로')}${inp('p_empno', '사번', v.empno)}
          ${sel('p_grp', '그룹', P.groups, v.grp)}${sel('p_job', '세부직무', ['조립', '지원', '안정', '출력', '영상'], v.job)}
          ${sel('p_title', '직책', ['팀장', '매니저', '파트장', '사원'], v.title)}${sel('p_rank', '직급', ['팀장', '매니저', '사원', '계약직'], v.rank)}
          ${sel('p_level', '레벨', LV, v.level)}${inp('p_seq', '순번', v.seq, '조직도 안 순서')}
          ${fld('상태', `<select id="p_status" hidden>${opt(['육아', '계약', '병가', '사고처리'], v.status, true)}</select><div class="pe-st" role="group" aria-label="상태"></div>`, '', 'w2')}
          <div class="pe-hint w2" hidden></div></div>
          <div class="note">그룹 변경은 현황·연차·월말데이터에 바로 반영. 이름 변경 시 계정·기록 이름도 바뀝니다.</div></section>
        <div class="pe-r"><section class="pe-s"><h4>연차 · 토요</h4><div class="pe-f">
          ${sel('p_off', '토요제외', ['직무제외', '계약', '육아휴직', '병가', '근무제외'], v.sat_off)}${sel('p_lvg', '연차 등급', P.lvGrades, v.lv_grade, '토요근무 배정 기준')}
          <label class="dck w2"><input type="checkbox" id="p_sat" ${v.in_roster !== false ? 'checked' : ''}><span><b>토요 명단에 포함</b><small>끄면 토요근무 배정 · 연차 인원표에서 빠짐</small></span></label>
          ${inp('p_grant', '연차 부여일수', v.grant_days)}${inp('p_memo', '메모', v.memo, '관리자만 · 200자까지', 'maxlength="200"')}</div></section>
        <section class="pe-s"><h4>월말데이터</h4>${P.hrOn ? '' : '<div class="note">월말데이터 자료 전입니다. 이 값은 가져온 뒤 반영됩니다.</div>'}<div class="pe-f">
          <label class="dck w2"><input type="checkbox" id="p_hru" ${v.hr_use !== false ? 'checked' : ''}><span><b>월말데이터 대상</b><small>끄면 목록에서 빠짐 (기록은 남음)</small></span></label>
          ${sel('p_hrg', '레벨 (목표수량)', P.hrGrades, v.hr_grade)}${inp('p_alias', '원본이름', v.hr_alias, '이름이 다를 때')}
          ${inp('p_hnote', '비고', v.hr_note, '100자까지', 'maxlength="100"', 'w2')}</div>
          <div class="note">파트는 그룹(${esc(v.grp || '-')})을 따릅니다. 담당 매니저는 [데이터 마감 → 기준 · 명단 → 파트]에서 정합니다.</div></section></div>
      </div>
      <div data-pane="acct" class="hide">${!x ? '<div class="note">저장 후 본인이 [처음 등록]에서 이름 + 비밀번호 4자리로 등록합니다.</div>'
        : !a ? '<div class="note">미등록 · 본인이 [처음 등록]에서 이름 + 비밀번호 4자리로 등록합니다.</div>'
        : !fullA ? `<div class="fld"><label>권한</label><div><b>${esc(a.ro ? '관리자 (보기 전용)' : a.role)}</b>${(a.perms || []).length ? ' · 추가 권한 : ' + a.perms.map(k => PERM_L[k] || k).join(', ') : ''}</div></div>
          <div class="row" style="gap:8px;margin-top:6px">${!isRO() && a.role === '일반' ? `<button data-pin>${a.nopin ? '임시 비밀번호 정하기' : '비밀번호 초기화 (임시 번호)'}</button>` : ''}
          <span class="muted">${a.role !== '일반' ? '권한 · 매니저 정보는 관리자만 바꿉니다' : a.nopin ? '비밀번호 없음 — 로그인할 수 없습니다' : a.tmp ? '임시 비밀번호 상태' : ''}</span></div>`
        : `<div class="fld"><label>권한${a.self ? ' (본인 권한은 바꿀 수 없음)' : ''}</label><select id="a_role" ${a.self ? 'disabled' : ''}>${[['일반', '일반'], ['매니저', '매니저'], ['관리자', '관리자'], ['관리자ro', '관리자 (보기 전용)']].map(([k, t]) => `<option value="${k}" ${k === (a.role === '관리자' && a.ro ? '관리자ro' : a.role) ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          <div class="fld" id="a_mgw"><label>담당 그룹 (업무 현황 · 연차 1차 확인)</label><div class="chks">${C.GROUP_LIST.map(gg => `<label><input type="checkbox" value="${gg}" ${(a.mg || []).includes(gg) ? 'checked' : ''}>${gg}</label>`).join('')}</div></div>
          <label class="dck" id="a_law"><input type="checkbox" id="a_la" ${a.la || a.role === '관리자' ? 'checked' : ''} ${a.role === '관리자' ? 'disabled' : ''}><span><b>연차·토요근무 확정 권한</b><small>연차 확정 · 토요 배정 · 연차 마감</small></span></label>
          <label class="dck" id="a_acw"><input type="checkbox" id="a_acc" ${a.role === '관리자' ? 'checked disabled' : ''}><span><b>사고 등록 권한</b><small>사고 등록 · 고치기 · 지우기 · 전체 그룹 사고 보기</small></span></label>
          <label class="dck" id="a_eduw"><input type="checkbox" data-pm="edu" ${(a.perms || []).includes('edu') ? 'checked' : ''}><span><b>교육일정 등록·수정·확정 권한</b><small>교육 편성 · 엑셀 업로드 · 대상자 변경 · 최종 확정 (매니저에게 부여)</small></span></label>
          <label class="dck" id="a_prw"><input type="checkbox" id="a_prd" ${a.role === '관리자' ? 'checked disabled' : ''}><span><b>생산업무 입력·확정 권한</b><small>생산 목록 · 참여 인원 입력 · 실적 확정 (일반 사원 · 매니저 모두 줄 수 있음 · 역할은 그대로)</small></span></label>
          <div class="fld" id="a_pmw"><label>추가 권한 (관리자 기능 일부 · 전체 그룹)</label>${Object.entries(PERM_L).filter(([k])=>k!=='edu').map(([k, t]) => `<label class="dck"><input type="checkbox" data-pm="${k}" ${(a.perms || []).includes(k) ? 'checked' : ''}><span><b>${t}</b><small>${PERM_D[k]}</small></span></label>`).join('')}</div>
          ${S.me.period && !a.self ? `<label class="dck" id="a_paw"><input type="checkbox" id="a_pa" ${a.pa ? 'checked' : ''}><span><b>월 기간 설정 권한</b><small>월 기간 마감 · 항목별 분 · 데이터 전체 삭제</small></span></label>` : ''}
          <div class="row" style="gap:8px;margin-top:6px">${a.role !== '관리자' ? `<button data-pin>${a.nopin ? '임시 비밀번호 정하기' : '비밀번호 초기화 (임시 번호)'}</button>` : ''}${a.role === '일반' ? '<button class="danger" data-adel>계정 삭제</button>' : ''}
          <span class="muted">${a.nopin ? '비밀번호 없음 — 로그인할 수 없습니다' : a.tmp ? '임시 비밀번호 상태' : ''}</span></div>`}</div>
      <div class="grow"></div>
      ${locked ? `<div class="note">${isRO() ? '보기 전용 계정입니다' : '매니저 · 관리자 정보는 관리자만 고칠 수 있습니다'}</div>` : ''}
      <div class="acts">${x && !locked ? '<button class="danger" data-del style="margin-right:auto">퇴사 처리</button>' : ''}<button data-n>${locked ? '닫기' : '취소'}</button>${locked ? '' : '<button class="primary" data-y>저장</button>'}</div>`, (bg, close) => {
      const sw = t => { tab = t; $$('[data-tb]', bg).forEach(b => b.classList.toggle('on', b.dataset.tb === t)); $$('[data-pane]', bg).forEach(p => p.classList.toggle('hide', p.dataset.pane !== t)); };
      $$('[data-tb]', bg).forEach(b => (b.onclick = () => sw(b.dataset.tb)));
      const snap = () => $$('input, select', bg).map(i => i.type === 'checkbox' ? i.checked : i.value).join('\u0001');
      let s0 = ''; setTimeout(() => (s0 = snap()), 0);                     // 처음 값 (제안 등급이 채워진 뒤)
      bg._guard = () => (snap() === s0 ? Promise.resolve(true) : confirmBox('고친 내용을 저장하지 않고 닫을까요?', '저장 안 하고 닫기', '계속 고치기'));
      $$('[data-n]', bg).forEach(b => (b.onclick = async () => { if (await bg._guard()) close(); }));
      const role = $('#a_role', bg), la = $('#a_la', bg), mgw = $('#a_mgw', bg);
      const syncA = () => { if (!role) return; const rv = role.value; mgw.classList.toggle('hide', rv !== '매니저'); $('#a_pmw', bg).classList.toggle('hide', rv !== '매니저');$('#a_eduw', bg).classList.toggle('hide',rv!=='매니저');
        if ($('#a_paw', bg)) $('#a_paw', bg).classList.toggle('hide', rv !== '관리자'); $('#a_law', bg).classList.toggle('hide', rv === '관리자ro');
        la.disabled = rv.startsWith('관리자'); if (la.disabled) la.checked = true;
        const pr = $('#a_prd', bg); if (pr) { if (rv.startsWith('관리자')) { pr.disabled = true; pr.checked = true; } else if (pr.dataset.v != null) { pr.disabled = false; pr.checked = pr.dataset.v === '1'; } }
        const ac = $('#a_acc', bg); if (ac) { ac.disabled = rv.startsWith('관리자'); if (ac.disabled) ac.checked = true; else if (ac.dataset.v != null) ac.checked = ac.dataset.v === '1'; } }; syncA(); if (role) role.onchange = syncA;
      // v28.43 : 사고 등록 권한 (사고 담당 이름 목록) — 지금 값 불러오기
      const prd0 = { v: null }, prI = $('#a_prd', bg);
      if (prI && a && a.role !== '관리자') { prI.disabled = true;
        api('prEditors', { mode: 'get' }).then(r => { prd0.v = (r.editors || []).includes(a.id); prI.dataset.v = prd0.v ? '1' : '0'; prI.checked = prd0.v; prI.disabled = !!(role && role.value.startsWith('관리자')); })
          .catch(() => { prI.closest('label').querySelector('small').textContent = '불러오지 못했습니다 (SQL v28.63 실행 후 사용)'; }); }
      const acc0 = { v: null }, acI = $('#a_acc', bg);
      if (acI && a && a.role !== '관리자') { acI.disabled = true;
        api('accAdmins', {}).then(r => { acc0.v = (r.admins || []).some(z => z.name === v.name); acI.dataset.v = acc0.v ? '1' : '0'; acI.checked = acc0.v; acI.disabled = role && role.value.startsWith('관리자'); s0 = snap(); })
          .catch(() => { acI.closest('label').querySelector('small').textContent = '불러오지 못했습니다 · 인원 현황 아래 [사고 담당]에서 정하세요'; }); }
      if (acI) acI.onchange = () => (acI.dataset.v = acI.checked ? '1' : '0');
      // 직책 · 상태 · 세부직무를 고르면 연차 등급을 같이 제안
      const sug = () => { const r = { title: $('#p_title', bg).value, status: $('#p_status', bg).value, job: $('#p_job', bg).value, level: $('#p_level', bg).value };
        const gtxt = r.title === '매니저' ? '매니저' : r.title === '파트장' ? '파트장' : r.status === '육아' ? '육아휴직' : r.status === '병가' ? '병가휴가' : r.status === '계약' ? '계약' : ({ 출력: '출력', 안정: '안정화', 지원: '정리', 영상: '영상' })[r.job] || r.level;
        if (!x) { $('#p_lvg', bg).value = gtxt; if (!$('#p_hrg', bg).value || !x) $('#p_hrg', bg).value = ['조립'].includes(r.job) || !r.job ? r.level : ''; $('#p_hru', bg).checked = ['사원', '파트장'].includes(r.title) && r.status !== '계약'; } };
      ['#p_title', '#p_status', '#p_job', '#p_level'].forEach(s => ($(s, bg).onchange = sug)); if (!x) sug();
      // v37.66 : 상태 단추 (고르기 칸 p_status를 그대로 채움) + 상태와 토요제외 · 연차 등급이 안 맞으면 알려 주는 단추 (누를 때만 채움, 저장은 [저장]으로만)
      const stS = $('#p_status', bg), stB = $('.pe-st', bg), hint = $('.pe-hint', bg), st0 = stS.value;
      const OFFS = { 육아: '육아휴직', 병가: '병가', 계약: '계약' }, LVS = { 육아: '육아휴직', 병가: '병가휴가', 계약: '계약' };
      const want = () => {
        const st = stS.value, W = [];
        if (locked || !(['육아', '병가'].includes(st) || st !== st0)) return W;                 // 처음부터 계약이거나 빈칸이던 사람은 그대로 둠
        const add = (el, map, blank, label) => { const t = map[st] || (Object.values(map).includes(el.value) ? blank : null);
          if (t != null && el.value !== t && [...el.options].some(o => o.value === t)) W.push([el, t, label]); };
        add($('#p_off', bg), OFFS, '', '토요제외');
        if (!['매니저', '파트장'].includes($('#p_title', bg).value)) add($('#p_lvg', bg), LVS, $('#p_level', bg).value, '연차 등급');   // 매니저 · 파트장 등급은 직책을 따름
        return W;
      };
      const paint = () => {
        stB.innerHTML = [...stS.options].map(o => `<button type="button" data-st="${esc(o.value)}" class="${o.value === stS.value ? 'on' : ''}${['육아', '병가', '사고처리'].includes(o.value) ? ' off' : ''}" aria-pressed="${o.value === stS.value}"${locked ? ' disabled' : ''}>${esc(o.value || '없음')}</button>`).join('');
        $$('[data-st]', stB).forEach(b => (b.onclick = () => { stS.value = b.dataset.st; stS.dispatchEvent(new Event('change', { bubbles: true })); $('[data-st].on', stB).focus(); }));
        const W = want(); hint.hidden = !W.length; ['#p_off', '#p_lvg'].forEach(k => $(k, bg).classList.toggle('pe-no', W.some(q => q[0] === $(k, bg))));
        hint.innerHTML = !W.length ? '' : `<span>${stS.value ? `상태는 <b>${esc(stS.value)}</b>인데 ${W.map(q => q[2]).join(' · ')} 값이 달라요.` : '상태를 비웠는데 예전 값이 남아 있어요.'}</span>` + W.map((q, i) => `<button type="button" data-fx="${i}">${q[2]} → ${esc(q[1] || '비우기')}</button>`).join('');
        $$('[data-fx]', hint).forEach(b => (b.onclick = () => { const q = W[+b.dataset.fx]; q[0].value = q[1]; paint(); }));
      };
      bg.addEventListener('change', paint); paint();
      if (locked) $$('input, select', bg).forEach(e => (e.disabled = true));                     // 저장할 수 없는 화면은 칸도 잠금
      if ($('[data-pin]', bg)) $('[data-pin]', bg).onclick = () => tempPin({ id: a.id, name: v.name }, () => { close(); renderPeople(); });
      if ($('[data-adel]', bg)) $('[data-adel]', bg).onclick = async () => {
        if (!(await confirmBox('<b>' + esc(v.name) + '</b> 계정을 삭제할까요?<br><span class="muted">입력한 모든 일일 데이터·목표가 지워지며 되돌릴 수 없습니다. 명단은 남습니다 (다시 [처음 등록] 가능).</span>', '삭제'))) return;
        try { const r = await api('deleteUser', { userId: a.id }); close(); toast(v.name + ' 계정 삭제 (데이터 ' + r.rows + '일)'); S._mcache = {}; renderPeople(); } catch (e) { toast(e.message, true); }
      };
      if ($('[data-del]', bg)) $('[data-del]', bg).onclick = async () => {
        let dr; try { dr = await api('personDel', { name: v.name, dry: true }); } catch (e) { return toast(e.message, true); }
        const md2 = d => d.replace(/^\d{4}-0?(\d+)-0?(\d+)/, '$1/$2').replace(/~\d{4}-0?(\d+)-0?(\d+)/, '~$1/$2');
        const left = (dr.sat.length ? `<br>· 토요근무 : <b>${dr.sat.map(md2).join(', ')}</b>` : '') + (dr.leaves.length ? `<br>· 연차 : <b>${dr.leaves.map(md2).join(', ')}</b>` : '');
        if (!(await confirmBox(`<b>${esc(v.disp || v.name)}</b>을(를) 퇴사 처리할까요?<br><span class="muted">명단 · 조직도 · 토요 명단 · 월말데이터에서 빠집니다. 지난 기록은 남습니다.${dr.acct ? ' 계정도 남습니다 (필요하면 "명단 외 계정"에서 삭제).' : ''}</span>`
          + (left ? `<div class="warn" style="margin-top:8px">남은 일정이 있습니다 — 연차 · 토요에서 직접 정리하세요${left}</div>` : ''), '퇴사 처리'))) return;
        try { S._ppl = await api('personDel', { name: v.name }); close(); toast(v.name + ' 퇴사 처리'); drawPeople(); } catch (e) { toast(e.message, true); }
      };
      let busy = false;
      if ($('[data-y]', bg)) $('[data-y]', bg).onclick = async () => {
        if (busy) return; busy = true;
        const val = id => ($('#' + id, bg) || {}).value;
        const p = { name: val('p_name').trim(), empno: val('p_empno').trim(), grp: val('p_grp'), title: val('p_title'), rank: val('p_rank'), level: val('p_level'), status: val('p_status'), job: val('p_job'),
          seq: val('p_seq').trim(), lvGrade: val('p_lvg'), satOff: val('p_off'), inRoster: $('#p_sat', bg).checked, grant: val('p_grant').trim(), memo: val('p_memo').trim(),
          hrUse: $('#p_hru', bg).checked, hrGrade: val('p_hrg'), hrAlias: val('p_alias').trim(), hrNote: val('p_hnote').trim() };
        if (!p.name) { busy = false; sw('base'); return toast('이름을 입력하세요', true); }
        if (!p.grp) { busy = false; sw('base'); return toast('그룹을 고르세요', true); }
        if (a && role && role.value === '매니저' && !$$('#a_mgw .chks input:checked', bg).length) { busy = false; sw('acct'); return toast('매니저는 담당 그룹을 하나 이상 고르세요', true); }
        let saved = false;
        try {
          const r = await api('personSave', { old: x ? x.name : '', p }); saved = true;
          if (a && role) {                                                    // 계정 권한 · 담당 그룹
            const rv = role.value, nr = rv === '관리자ro' ? '관리자' : rv, nro = rv === '관리자ro';
            const mg = $$('#a_mgw .chks input:checked', bg).map(c => c.value), nla = nr === '관리자' ? !!a.la : la.checked;
            const pm = nr === '매니저' ? $$('[data-pm]', bg).filter(c => c.checked).map(c => c.dataset.pm) : [], npa = $('#a_pa', bg) ? $('#a_pa', bg).checked && rv === '관리자' : null;
            if (nr !== a.role || nro !== !!a.ro || nla !== !!a.la || (nr === '매니저' && mg.join() !== (a.mg || []).join()) || pm.slice().sort().join() !== (nr === '매니저' ? (a.perms || []).slice().sort().join() : '') || (npa !== null && npa !== !!a.pa))
              await api('updateUser', Object.assign({ userId: a.id, name: r.saved, group: p.grp || a.group, role: nr, mg: nr === '매니저' ? mg : [], leaveAdmin: nla, perms: pm, readOnly: nro }, npa !== null ? { periodAdmin: npa } : {}));
          }
          if (a && role && prI && prd0.v !== null && !role.value.startsWith('관리자') && prI.checked !== prd0.v) await api('prEditors', { mode: prI.checked ? 'add' : 'del', userId: a.id });
          if (a && role && acI && acc0.v !== null && !role.value.startsWith('관리자') && acI.checked !== acc0.v) await api('accAdmins', { mode: acI.checked ? 'add' : 'del', name: r.saved || p.name });
          S._ppl = (a && role) ? await api('people') : r;
          if (a && a.self) { const m = await api('me'); S.me = m.me; shell(S.layout); setNav(); }
          close(); S._mcache = {}; drawPeople();
          toast((p.name || '') + ' 저장했습니다' + (r.retired ? ` · 예전 퇴사자 기록은 "${r.retired}"(으)로 따로 남김` : '') + (!x && r.acctDays ? ` · 예전 계정(입력 ${r.acctDays}일)이 다시 연결됩니다` : ''));
        } catch (e) {
          toast(e.message, true); busy = false;
          if (saved) { try { S._ppl = await api('people'); close(); drawPeople(); toast('기본 정보는 저장됐고 계정 권한만 저장되지 않았습니다 : ' + e.message, true); } catch (e2) { } }
        }
      };
    }, 'drawer pe');
  }
  function tempPin(u, after) {
    modal(`<h3>${esc(u.name)} 임시 비밀번호</h3>
      <div class="fld"><label>임시 비밀번호 (숫자 4자리)</label><input id="tp" inputmode="numeric" maxlength="4" autocomplete="off"></div>
      <div class="note">본인에게 이 번호를 알려 주세요. 로그인하면 새 번호로 바꾸라는 안내가 나옵니다.</div>
      <div class="acts"><button data-c>취소</button><button class="primary" data-s>정하기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close; $('#tp', bg).focus();
      $('[data-s]', bg).onclick = async () => {
        const v = $('#tp', bg).value.trim(); if (!/^\d{4}$/.test(v)) return toast('숫자 4자리를 넣으세요', true); if (window.weakPin(v)) return toast(WEAK_PIN_MSG, true);
        try { await api('resetPin', { userId: u.id, pin: v }); close(); toast(u.name + ' 임시 비밀번호를 정했습니다'); after && after(); } catch (e) { toast(e.message, true); }
      };
    });
  }
  // ---- 조직도 (웹) : v37.60 카드 모양 (양매니저님 12/31) · 사람 · 순서 · 숫자는 orgData 그대로, 엑셀은 예전 모양 그대로
  const orgTitle = t => String(t || '').split(/\s{2,}/).map(w => /^(\S\s)+\S$/.test(w) ? w.replace(/\s/g, '') : w).join(' ');   // "조 립 팀   조 직 도" → "조립팀 조직도"
  function drawOrg(view) {
    const D = orgData(), cfg = D.cfg;
    const row = (r, i) => { const a = orgC3(r), b = r.title === '매니저' ? '' : orgC4(r);   // 매니저 '매' = 앞 칸과 같은 말이라 화면에서는 한 번만
      return `<div class="og-p ${orgKind(r)}" data-n="${esc(r.name)}"><i>${i + 1}</i><b>${esc(r.disp || r.name)}</b><span>${a && a !== b ? `<em>${esc(a)}</em>` : ''}${b ? `<small>${esc(b)}</small>` : ''}</span></div>`; };
    const col = (list, gs, many) => { const k = list.findIndex(r => orgKind(r) === 'off'), cut = k < 0 ? list.length : k;
      return `<div class="og-c" style="--gc:${gcol(gs[0])}">${many ? `<div class="og-s">${gs.map(gdot).join(' ')} <small>${list.length}명</small></div>` : ''}${list.length ? list.slice(0, cut).map(row).join('') : '<div class="og-z">인원 없음</div>'}${k < 0 ? '' : `<div class="og-off">${list.slice(cut).map((r, i) => row(r, cut + i)).join('')}</div>`}</div>`; };
    const top = cfg.top.map(t => `<div class="og-l"><span>${esc(t.rank)}</span><b>${esc(t.name)}</b></div>`).concat(D.heads.map(r => `<div class="og-l tl" data-n="${esc(r.name)}"><span>팀장</span><b>${esc(r.disp || r.name)}</b></div>`)).join('');
    const big = ['인원', '총인원', '실근무인원'];
    $('#pbody').innerHTML = `<div class="toolbar${view ? ' og-tb' : ''}"><span class="muted">${view && slim() && ORGV ? '명단 ' + ORGV.rows.length + '명 · ' : ''}${view ? '조직도 보기' : '이름 클릭 = 수정'} · 배치 : 매니저 → 파트장 → 사원(A→D) → 육아·병가</span><span style="flex:1"></span>
        ${view ? (isAdm0() && !isRO() ? '<button id="orgedit">✎ 편집 (인원 현황/관리)</button>' : '') : '<button id="orgcfg">조직도 제목 · 블록 설정</button>'}<button class="primary" id="orgxl">⬇ 조직도 엑셀</button></div>
      <div class="card orgwrap${view ? '' : ' ed'}">
        <div class="og-top"><div class="og-h"><h2>${esc(orgTitle(cfg.title))}</h2><div class="og-t">${top}</div><div class="og-g"><span class="mg">매니저</span><span class="pl">파트장</span><span class="off">육아 · 병가</span></div></div></div>
        <div class="og-w"><div class="og-m"><div class="og-r">${D.blocks.map(b => { const n = b.cols.reduce((a, c) => a + c.length, 0), m = String(b.mgr || '').match(/^매니저\s*:\s*(.+)$/), gs = b.gs;
          return `<section class="og-b" style="--gc:${gcol(b.g)};--n:${b.cols.length || 1}"><div class="og-hd"><h3>${esc(b.name)}</h3><p>${b.mgr ? `<span>${m ? `<small>매니저</small> <b>${esc(m[1]).replace(/\//g, '/<wbr>')}</b>` : `<b>${esc(b.mgr)}</b>`}</span>` : ''}<strong>${n}<small>명</small></strong></p></div><div class="og-cs">${b.cols.map((c, i) => col(c, gs[i], b.cols.length > 1)).join('')}</div></section>`; }).join('')}</div></div>
        <aside class="og-n"><h3>조립팀 인원현황</h3>${D.sum.map(([k, n]) => `<div class="${big.includes(k) ? 'big' : ''}${n ? '' : ' z'}"><small>${k}</small><b>${n}</b></div>`).join('')}</aside></div></div>`;
    if (!view) $$('#pbody [data-n]').forEach(t => (t.onclick = () => personEdit(S._ppl.rows.find(x => x.name === t.dataset.n))));
    else if ($('#orgedit')) $('#orgedit').onclick = () => { S.pTab = 'org'; try { sessionStorage.setItem('pTab', 'org'); } catch (e) { } go('people', { tab: 'org' }); };
    pplTop();
    $('#orgxl').onclick = orgExcel;
    if ($('#orgcfg')) $('#orgcfg').onclick = orgCfgEdit;
  }
  function orgCfgEdit() {
    const c = orgCfg();
    modal(`<h3>조직도 제목 · 블록 설정</h3>
      <div class="fld"><label>제목</label><input id="oc_t" value="${esc(c.title)}"></div>
      <div class="fld"><label>맨 위 칸 (팀장 위) — 한 줄에 "직급 이름"</label><textarea id="oc_top" rows="2">${esc(c.top.map(t => t.rank + ' ' + t.name).join('\n'))}</textarea></div>
      <div class="fld"><label>퇴사예정 인원 (인원현황 표시용)</label><input id="oc_r" inputmode="numeric" value="${esc(c.resign || 0)}"></div>
      <div class="fld"><label>블록 — 한 줄에 "블록 이름 | 그룹들 (쉼표, 칸 나눔은 /)" · 예) 5그룹 (라인 / 제조) | 라인/제조</label>
        <textarea id="oc_b" rows="8">${esc(c.blocks.map(b => b.name + ' | ' + b.cols.map(x => x.join(',')).join('/')).join('\n'))}</textarea></div>
      <div class="acts"><button data-r style="margin-right:auto">기본값으로</button><button data-c>취소</button><button class="primary" data-s>저장</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      const save = async org => { try { S._ppl.org = (await api('orgCfgSave', { org })).org; close(); toast('조직도 설정을 저장했습니다'); drawPeople(); } catch (e) { toast(e.message, true); } };
      $('[data-r]', bg).onclick = () => save({});
      $('[data-s]', bg).onclick = () => {
        const top = $('#oc_top', bg).value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf(' '); return i > 0 ? { rank: l.slice(0, i), name: l.slice(i + 1).trim() } : { rank: '', name: l }; });
        const blocks = $('#oc_b', bg).value.split('\n').map(l => l.trim()).filter(Boolean).map((l, i) => { const [n, g] = l.split('|'); const cols = String(g || '').split('/').map(x => x.split(',').map(y => y.trim()).filter(Boolean)).filter(x => x.length); return { name: (n || '').trim(), cols, min: i < 5 ? 20 : 0 }; }).filter(b => b.name && b.cols.length);
        if (!blocks.length) return toast('블록을 한 줄 이상 적으세요', true);
        const rs = $('#oc_r', bg).value.trim(); if (rs && !/^\d+$/.test(rs)) return toast('퇴사예정 인원은 숫자로', true);
        const used = blocks.flatMap(b => b.cols.flat()), G = S._ppl.groups;
        const bad = used.filter(g => !G.includes(g)); if (bad.length) return toast('없는 그룹 : ' + bad.join(', ') + ' (있는 그룹 : ' + G.filter(g => g !== '팀장').join(', ') + ')', true);
        const miss = G.filter(g => g !== '팀장' && !used.includes(g)).map(g => [g, S._ppl.rows.filter(r => r.grp === g).length]).filter(x => x[1]);
        const go2 = () => save({ title: $('#oc_t', bg).value.trim() || ORG_DEF.title, top, resign: +rs || 0, blocks });
        if (miss.length) confirmBox('조직도에 안 나오는 그룹이 있습니다 : <b>' + miss.map(x => x[0] + ' ' + x[1] + '명').join(', ') + '</b><br>이대로 저장할까요?', '그래도 저장', '고치기').then(ok => ok && go2());
        else go2();
      };
    }, 'md');
  }
  // ---- 조직도 엑셀 (웹 조직도와 같은 모양)
  async function orgExcel() {
    const btn = $('#orgxl'); btn.disabled = true;
    try {
      const EJ = await loadLib('ExcelJS', 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
      const D = orgData(), wb = new EJ.Workbook(), name = S.today.slice(2, 4) + '년' + S.today.slice(5, 7) + '월';
      const ws = wb.addWorksheet(name, { pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 1, paperSize: 9, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } }, views: [{ showGridLines: false }] });
      const F = 'Malgun Gothic', thin = { style: 'thin', color: { argb: 'FF9AA4B2' } }, box = { top: thin, left: thin, bottom: thin, right: thin };
      const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
      const KIND = { mg: { f: 'FF2F6FD6', c: 'FFFFFFFF', b: true }, pl: { f: 'FFDCE9FB', c: 'FF1F2D3D', b: true }, off: { f: 'FFFDECEA', c: 'FFC62828' }, tl: { f: 'FF1B2A4A', c: 'FFFFFFFF', b: true } };
      // 열 배치 : 블록마다 [번호 · 이름 · 등급 · 직무] + 빈 칸
      let c0 = 2; const starts = [];
      D.blocks.forEach(b => { const s = []; b.cols.forEach(() => { s.push(c0); c0 += 4; }); starts.push(s); c0 += 1; });
      const sumC = c0, lastC = sumC + 1;
      for (let c = 1; c <= lastC; c++) ws.getColumn(c).width = 2.2;
      starts.forEach(s => s.forEach(c => { ws.getColumn(c).width = 3.6; ws.getColumn(c + 1).width = 8.6; ws.getColumn(c + 2).width = 5.2; ws.getColumn(c + 3).width = 5.2; }));
      ws.getColumn(sumC).width = 10; ws.getColumn(sumC + 1).width = 6;
      const put = (r, c, v, st) => { const x = ws.getCell(r, c); x.value = v; x.font = Object.assign({ name: F, size: 9 }, st && st.font); x.alignment = { vertical: 'middle', horizontal: (st && st.h) || 'center' }; if (st && st.fill) x.fill = fill(st.fill); if (st && st.border !== false) x.border = box; return x; };
      // 제목 · 맨 위
      const mid = Math.max(2, Math.round(lastC / 2) - 6);
      ws.mergeCells(1, mid, 2, mid + 12); put(1, mid, D.cfg.title, { font: { size: 18, bold: true }, border: false });
      let rr = 3; D.cfg.top.concat(D.heads.map(h => ({ rank: '팀장', name: h.disp || h.name, tl: 1 }))).forEach(t => {
        put(rr, mid + 4, t.rank, { font: { bold: true }, fill: t.tl ? 'FF1B2A4A' : 'FFE8EDF5', font2: 0 }); if (t.tl) ws.getCell(rr, mid + 4).font = { name: F, size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
        ws.mergeCells(rr, mid + 5, rr, mid + 8); put(rr, mid + 5, t.name, { font: { bold: true, size: 10 } }); rr += 2;
      });
      const hr = Math.max(8, rr + 1), br = hr + 2, r0 = br + 1;
      D.blocks.forEach((b, i) => {
        const s = starts[i], first = s[0], last = s[s.length - 1] + 3;
        ws.mergeCells(hr, first, hr, last); put(hr, first, b.mgr, { font: { bold: true }, fill: 'FFE8EDF5' });
        ws.mergeCells(br, first, br, last); put(br, first, b.name, { font: { bold: true, size: 10 }, fill: 'FFD5DDEB' });
        b.cols.forEach((list, k) => { for (let j = 0; j < b.n; j++) { const p = list[j], c = s[k], kd = p ? KIND[orgKind(p)] : null; const st = kd ? { fill: kd.f, font: { color: { argb: kd.c }, bold: !!kd.b, size: p.title === '매니저' ? 9 : 8 } } : { font: { size: 8 } };
          put(r0 + j, c, j + 1, { font: { size: 8, color: { argb: 'FF6B7785' } } }); put(r0 + j, c + 1, p ? (p.disp || p.name) : '', st); put(r0 + j, c + 2, p ? orgC3(p) : '', st); put(r0 + j, c + 3, p ? orgC4(p) : '', st); } });
      });
      ws.mergeCells(br, sumC, br, sumC + 1); put(br, sumC, '조립팀 인원현황', { font: { bold: true, size: 10 }, fill: 'FFD5DDEB' });
      D.sum.forEach(([k, n], j) => { const bold = ['인원', '총인원', '실근무인원'].includes(k); put(r0 + j, sumC, k, { font: { bold } }); put(r0 + j, sumC + 1, n, { font: { bold } }); });
      const lg = r0 + D.sum.length + 1;
      ws.mergeCells(lg, sumC, lg, sumC + 1); put(lg, sumC, '색상 안내', { font: { bold: true } });
      [['매니저', 'mg'], ['파트장', 'pl'], ['육아 · 병가', 'off']].forEach(([t, k], j) => { ws.mergeCells(lg + 1 + j, sumC, lg + 1 + j, sumC + 1); const kd = KIND[k]; put(lg + 1 + j, sumC, t, { fill: kd.f, font: { color: { argb: kd.c }, bold: !!kd.b } }); });
      for (let r = r0; r < r0 + Math.max(...D.blocks.map(b => b.n), D.sum.length); r++) ws.getRow(r).height = 15;
      saveBlob(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), '조립팀 조직도_' + name + '.xlsx');
      toast('조직도 엑셀을 받았습니다');
    } catch (e) { toast(e.message, true); } finally { btn.disabled = false; }
  }

  // ------------------------------------------------ 시작
  // 매니저·관리자 : 관리 목록을 뒤에서 미리 받아 둠 → [관리] 누르면 바로 보임
  // v29.98 — 라인 상황판. 기존 prCalc/prSave/prConfirm과 별개 운영 기록.
