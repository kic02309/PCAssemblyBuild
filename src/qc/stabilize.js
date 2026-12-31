  // ================================================================ v29.53 : 안정화 업무 (폰 입력) — 주문번호 + 업무 체크 → 본인 오늘 입력표에 한 줄 추가
  const canSmob = () => !!(S.me && !isRO() && (S.me.group === '안정화' || S.me.role === '관리자' || S.mpv === 'smob'));   // v33.18 : 관리자 포함
  const SM_A = [['AG', '검수'], ['AH', '완충1'], ['AI', '완충2'], ['AT', '개인포장']];
  const SM_OS = [['AD', '안정화'], ['AA', 'O/S'], ['AB', 'DOEM + M'], ['AC', 'OS 재인증'], ['AE', '안정화 설치<br>+ OS삭제'], ['AF', 'Bios+Up']];
  const SM_OP = [['AJ', '옵1'], ['AK', '옵2'], ['AL', '옵3'], ['AM', '옵4']];
  const SM_TAG = { F: '출고', AG: '검수', AH: '완충1', AI: '완충2', AA: 'OS', AB: 'D+M', AC: '재인증', AD: '안정화', AE: '안정화+삭제', AF: 'Bios', AJ: '옵1', AK: '옵2', AL: '옵3', AM: '옵4', AT: '개인포장', C: '일반', D: '특수', D2: '프리', E: '추천', E2: '웍스', G: '반조' };
  const smSpecial = () => {                                          // '안정화(특수)' = 항목 설정에서 이름 붙인 추가 칸 → 이름으로 찾음
    const set = rateSet(ymOfDate(S.today)) || (S.rates || []).slice(-1)[0] || {}, NM = set.names || {};
    return Object.keys(NM).find(c => C.COL[c] && C.COL[c].ext && String(NM[c]).replace(/[\s\n]/g, '') === '안정화(특수)') || null;
  };
  async function smDup(order) {                                      // 같은 날 다른 안정화 담당자가 같은 주문번호를 넣었는지 (서버 함수 order_dup · SQL 적용 전이면 건너뜀)
    const r = await fetch(SB_URL + '/rest/v1/rpc/order_dup', { method: 'POST', headers: API_HEADERS(), body: JSON.stringify({ req: { token: S.token, date: S.today, order } }) });
    if (!r.ok) throw new Error('off');
    const j = await r.json(); if (!j || j.ok !== true) throw new Error('off');
    return (j.dups || []).map(x => x.by).filter(n => !(S.pv && n === S.me.name));   // 미리보기 중: 보고 있는 사원 본인은 제외
  }
  const smClean = () => { S._adj = {}; S._gm = {}; S.stCache = {}; S._mcache = {}; if (S.stv) { S.stv.key = ''; S.stv.data = null; } try { dropPc(S.me.id); } catch (e) { } };
  async function smDay() { const r = await api('getDay', { userId: S.me.id, date: S.today }); return { r, doc: r.doc ? JSON.parse(JSON.stringify(r.doc)) : C.emptyDay(S.today) }; }
  // ───────── v30.91 : 휴대폰 첫 화면 메뉴 (권한 있는 메뉴만 · 그룹 업무가 맨 위) ─────────
  const isPhone = () => !!(window.matchMedia && matchMedia('(max-width:700px)').matches);
  // v36.30 : 폰 첫 화면 고급형 2열 타일 — 권한 없는 메뉴는 숨김 · 8개까지 큰 타일, 9~10개는 가로 칸 · 홀수면 마지막 칸 넓게
  const MH_P = { wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>', factory: '<path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M17 18h1M12 18h1M7 18h1"/>', check: '<path d="M20 6 9 17l-5-5"/>', clip: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/>', chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>', doc: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M8 13h8M8 17h5"/>', cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' };
  const MH_G = { blue: ['#7cb4ff', '#2f6bef'], orange: ['#ffb27a', '#f0523a'], green: ['#6ee7a0', '#16a34a'], amber: ['#ffd479', '#f59e0b'], indigo: ['#9db4ff', '#4b5fe0'], teal: ['#7ee0d0', '#0d9488'], violet: ['#c4b0ff', '#7c5ce6'] };
  const mhIc = (n, c) => { const [a, b] = MH_G[c], i = 'mhg' + n + c; return `<svg viewBox="0 0 56 56"><defs><linearGradient id="${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><linearGradient id="${i}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="56" height="56" rx="16" fill="url(#${i})"/><rect width="56" height="56" rx="16" fill="url(#${i}h)"/><g transform="translate(14 14) scale(1.17)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${MH_P[n]}</g></svg>`; };
  const mhSvg = (d, w) => `<svg viewBox="0 0 24 24" width="${w || 13}" height="${w || 13}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  async function renderMhome() {
    const main = $('#main'), me = S.me, mgr = isManager() && !S.mpv;
    const W = [];
    const grp = me.group || '';
    // v36.30 : 권한 있는 메뉴만 보임 (v33.18 자물쇠 표시 없앰 · 사용자 결정)
    if (canSmob()) W.push(['smob', mhIc('wrench', 'blue'), '안정화 업무', '주문번호 · 작업 입력', '주문번호 · 작업 입력']);
    if (canPmob()) W.push(['pmob', mhIc('factory', 'orange'), '라인생산', '간편 입력', '간편 입력']);
    W.push([APPCAM ? 'qc1' : 'qc1app', Q1_ICON.replace('q1ap-ic', 'q1ap-ic sm'), '조립QC <em class="mh-beta">베타</em>', '주문서 ↔ CMOS 대조', '주문서 ↔ CMOS']);
    // v36.31 : 2차 검수 · 검수 내역은 폰 첫 화면에서 뺌 (사용자 결정 · 기능은 그대로, PC 메뉴로 열 수 있음)
    if (false && canQc()) W.push(['qc', mhIc('check', 'green'), '2차 검수', '주문서 찍고 4가지 체크', '주문서 4가지 체크']);
    if (!mgr) W.push(['input', mhIc('doc', 'teal'), '업무데이터 보기', '오늘 입력 내용 (보기 전용)', '오늘 입력 (보기 전용)']);
    if (!mgr) W.push(['month', mhIc('cal', 'violet'), '이번 달 내 실적', '월 현황 · 달성률 (보기 전용)', '월 현황 · 달성률']);
    if (false && mgr) W.push(['qcr', mhIc('clip', 'amber'), '검수 내역', '검수율 · 그룹별 · 검수자별', '검수율 · 검수자별']);
    if (czInvCan()) W.push(['invapp', INV_ICON, '재고조사 <em class="mh-beta inv">Inven</em>', '컴퓨존 재고조사 앱', '재고조사 앱']);   // v36.09 : 재고조사 전용 앱 (13명만 보임)
    if (mgr) W.push(['mdash', mhIc('chart', 'indigo'), '일일 업무현황', '출근 · 실적 · 그룹별 현황', '그룹별 현황']);   // v36.31 : 폰 전용 화면으로
    const n = W.length, cp = n > 8, odd = n % 2 === 1, rowsN = Math.ceil(n / 2) - (odd && !cp ? 1 : 0);
    const rows = Array(rowsN).fill(cp ? 'minmax(64px,1fr)' : `minmax(118px,${rowsN <= 2 ? '170px' : '1fr'})`).concat(odd && !cp ? ['74px'] : []).join(' ');
    const card = ([v, ic, t, sub, sub2], i) => { const wide = odd && i === n - 1, row = cp || wide;
      return `<button type="button" class="mhx-t${i === 0 ? ' main' : ''}${row ? ' row' : ''}${wide ? ' wide' : ''}" data-mh="${v}"><span class="mhx-ic">${ic}</span><span class="mhx-tx"><b>${t}</b><small>${cp ? sub2 : sub}</small></span>${wide && !cp ? '<span class="mhx-go">›</span>' : ''}</button>`; };
    main.innerHTML = `<div class="mhx"><div class="mhx-hd"><i class="mhx-glow"></i><svg class="mhx-mon" viewBox="0 0 120 90" fill="none" stroke="rgba(170,200,255,.55)" stroke-width="2.2" stroke-linejoin="round"><rect x="8" y="6" width="104" height="62" rx="7"/><rect x="15" y="13" width="90" height="48" rx="3" stroke="rgba(170,200,255,.25)"/><path d="M48 68l-5 14h34l-5-14M36 84h48" stroke-linecap="round"/></svg>
      <div class="mhx-k"><span>PC ASSEMBLY WORK</span><span class="mhx-lk"><button type="button" id="mhpc">PC 화면</button><button type="button" id="mhlo">로그아웃 ${mhSvg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>')}</button></span></div>
      <h1>조립팀 업무데이터</h1><div class="mhx-mt">${mhSvg(MH_P.cal)} ${dLabel(S.today)} · ${esc(me.name)}${grp ? ' · ' + esc(grp) : ''}</div></div>
      <div class="mhx-g${cp ? ' cp' : ''}" style="grid-template-rows:${rows}">${W.map(card).join('')}</div>
      <div class="mhx-ft"><span>${APP_VER} · 오늘도 안전하게</span></div></div>`;
    $$('[data-mh]', main).forEach(b => b.onclick = () => b.dataset.mh === 'qc1app' ? q1AppInfo() : b.dataset.mh === 'invapp' ? invAppInfo() : go(b.dataset.mh));
    $('#mhpc').onclick = () => { S.pcMode = 1; go(mgr ? 'dash' : 'input'); };
    $('#mhlo').onclick = () => logout();
  }
  // v36.31 : 폰 전용 일일 업무현황 — PC renderDash와 같은 자료·계산(daily · prGet · ddModel · teamInfo · ddGroupForRole), 요약만 한 화면에
  async function renderMdash() {
    const main = $('#main');
    if (S._mdToday !== S.today) { S.mdDate = null; S._mdToday = S.today; }
    const hd = (dl, r) => { const d0 = dl ? new Date(dl + 'T00:00:00') : null, pw = r && r.prevWork;
      return `<div class="mhx-hd mdx-hd"><div class="mhx-k mdx-k"><button type="button" id="mdback">${mhSvg('<path d="m15 18-6-6 6-6"/>', 15)} 메뉴</button><button type="button" id="mdpc">PC 화면으로 보기</button></div>
        <h1>일일 업무현황</h1><div class="mdx-dt">${d0 ? `<button type="button" class="mdx-nv" id="mdprev">‹</button><b>${d0.getMonth() + 1}월 ${d0.getDate()}일 (${C.WD[d0.getDay()]})</b><button type="button" class="mdx-nv" id="mdnext" ${dl >= r.today ? 'disabled' : ''}>›</button>
        <span class="mdx-seg">${pw && pw < r.today ? `<button type="button" data-mdgo="${pw}" class="${dl === pw ? 'on' : ''}">전 근무일</button>` : ''}<button type="button" data-mdgo="${r.today}" class="${dl === r.today ? 'on' : ''}">오늘</button></span>` : '<b>불러오는 중…</b>'}</div></div>`; };
    const bindTop = r => { $('#mdback').onclick = () => go('mhome'); $('#mdpc').onclick = () => { if (r) S.ddDate = r.date; go('dash'); };
      if (!r) return; const goD = d => { if (!d) return; S.mdDate = d > r.today ? r.today : d; renderMdash(); };
      if ($('#mdprev')) $('#mdprev').onclick = () => goD(ddStep(r.date, -1)); if ($('#mdnext')) $('#mdnext').onclick = () => goD(ddStep(r.date, 1));
      $$('[data-mdgo]', main).forEach(b => b.onclick = () => goD(b.dataset.mdgo)); };
    main.innerHTML = `<div class="mhx mdx">${hd()}<div class="mdx-bd"><div class="mdx-c mdx-wait">불러오는 중…</div></div></div>`; bindTop(null);
    const seq = S.mdSeq = (S.mdSeq || 0) + 1, tk = S.token, alive = () => seq === S.mdSeq && tk === S.token && S.view === 'mdash';
    let r;
    try { r = await api('daily', { date: S.mdDate || '', satPrev: 1, def: 'today' }); }   // v36.91 : 폰도 토요일
    catch (e) { if (alive()) $('.mdx-bd', main).innerHTML = '<div class="mdx-c mdx-wait">' + esc(e.message) + '</div>'; return; }
    if (!alive()) return;
    S.mdDate = r.date; if (Array.isArray(r.satDays)) S.ddSat = new Set(r.satDays); if (Array.isArray(r.dataDays)) S.ddData = new Set(r.dataDays); const staff = !!r.staff;
    { const gy = (periodOf(r.date) || {}).ym, rg = gy && periodRange(gy); if (!staff && rg && adjOn(gy)) { await adjPrep(rg.from, rg.to); if (!alive()) return; } }   // PC와 같은 지원 보정
    if (!staff) { try { r._prod = ddProdOverlay(await api('prGet', { date: r.date })); } catch (e) { r._prodError = true; } if (!alive()) return; }
    const D = ddModel(r, true), prodOk = !!(r._prod && r._prod.status === '확정'), prodWait = r._prod && !prodOk && r._prod.qty > 0 ? r._prod : null;
    if (prodOk) { D.sumMQ += r._prod.qty; const line = D.G.find(x => x.g === '라인'); if (line) line.mq = (line.mq || 0) + r._prod.qty; }
    const TI = !staff || !adjOn(D.GY) ? teamInfo(D) : null;
    const groupRole = staff && adjOn(D.GY) ? 'all' : tBase(), groups = D.G.map(g => ddGroupForRole(g, groupRole));
    if (prodOk && groupRole !== 'all') { const line = groups.find(x => x.g === '라인'); if (line) line.mq += r._prod.qty; }
    const act = groups.filter(x => x.w || (x.g === '라인' && r._prod));
    const pc = v => v == null ? '<b class="mdx-p">-</b>' : `<b class="mdx-p" style="color:${v >= 100 ? '#2878e8' : v >= 90 ? '#d97706' : '#dc2626'}">${v}<small>%</small></b>`;
    const att = D.total - D.off.length;
    const Q = [['#8daed5', '조립', D.sumQ, '대']].concat(D.sumBan ? [['#94a3b8', '반조', D.sumBan, '대']] : [], [['#d5ab8b', '출고', D.sumShip, '대'], ['#b5a1e1', '제조', D.sumMQ, '대'], ['#56b4aa', 'OS', D.sumOS || 0, '건'], ['#dfc562', '안정화', D.sumST || 0, '건']]);
    const sat = Array.isArray(r.satDuty);
    const tr = (lab, o) => `<span class="l">${lab}</span><span class="n">${o.tg ? f1d(o.tg) : '-'}</span><em>→</em><span class="n">${o.avg == null ? '-' : f1d(o.avg)}</span><em>=</em>${pc(o.rt)}`;
    const body = `<div class="mdx-c mdx-kp"><div>${D.off.length && !sat ? `<button type="button" id="mdoff">` : '<div>'}<span class="t">출근</span><span class="v">${att}<small>명</small></span><span class="s">${sat ? '토요근무' : '휴무 ' + D.off.length + '명' + (D.off.length ? ' ▾' : '')}</span>${D.off.length && !sat ? '</button>' : '</div>'}</div><i></i>
        <div><span class="t">조립 실적 (환산)</span><span class="v">${f1d(D.sumV)}</span><span class="s">${D.work.length ? '1인 평균 ' + f1d(D.sumV / D.work.length) : '&nbsp;'}</span></div></div>
      <div class="mdx-off" id="mdoffl" hidden>${D.off.map(p => `<span>${esc(p.disp || p.name)}<small>${esc(p.off || '휴무')}</small></span>`).join('')}</div>
      <div class="mdx-c"><div class="mdx-ct">처리 수량</div><div class="mdx-q" style="grid-template-columns:repeat(${Q.length},1fr)">${Q.map(([c, l, v, u]) => `<div><span class="t"><i style="background:${c}"></i>${l}</span><b>${v}<small>${u}</small></b></div>`).join('')}</div>
        ${prodWait ? `<div class="mdx-wt">라인생산 ${prodWait.status === '재확정 필요' ? '재확정 전' : '진행중'} <b>${prodWait.qty}대</b> · 확정 전 (합계 미포함)</div>` : ''}</div>
      ${TI ? `<div class="mdx-c"><div class="mdx-ct">목표 달성<small>평가 ${TI.cnt}명</small></div><div class="mdx-tg"><span></span><span class="h">목표</span><span></span><span class="h">1인 평균</span><span></span><span class="h">달성률</span>${tr('팀 목표', TI.tm)}${tr('개인 목표', TI.pm)}</div></div>` : ''}
      <div class="mdx-c"><div class="mdx-ct">그룹별 평균 환산</div><div class="mdx-g h"><span>그룹</span><span>인원</span><span>평균</span><span>목표</span><span>달성률</span></div>
        ${act.map(x => `<div class="mdx-g r"><span class="gn"><i style="background:${gcol(x.g)}"></i>${esc(x.g)}</span><span>${x.w}<small>명</small></span><b>${f1d(x.avg)}</b><span>${x.tg ? f1d(x.tg) : '-'}</span>${pc(x.avg != null && x.tg ? pctR(x.avg, x.tg) : null)}</div>`).join('') || '<div class="mdx-wait">입력된 실적이 없습니다</div>'}</div>
      ${r._prodError ? '<div class="mdx-wait">라인생산 진행 현황을 불러오지 못했습니다 · 확정 실적 기준</div>' : ''}
      <button type="button" class="mdx-ft" id="mdpc2">자세한 표 · 체크사항은 PC 화면으로 보기 ›</button>`;
    main.innerHTML = `<div class="mhx mdx">${hd(r.date, r)}<div class="mdx-bd">${body}</div></div>`;
    bindTop(r); $('#mdpc2').onclick = () => { S.ddDate = r.date; go('dash'); };
    const ob = $('#mdoff'); if (ob) ob.onclick = () => { const l = $('#mdoffl'); l.hidden = !l.hidden; };
  }
  // v36.09 : 재고조사 전용 앱 받기 (컴퓨존 재고조사 덧대기만 · 조립QC와 따로 설치) — Releases 'apk-inv'
  const INV_ICON = `<svg class="q1ap-ic" viewBox="0 0 108 108"><defs><linearGradient id="invg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34D399"/><stop offset="1" stop-color="#059669"/></linearGradient></defs><rect width="108" height="108" fill="url(#invg)"/><g transform="translate(54 54) scale(0.74) translate(-54 -54) translate(0 -12.2)"><path d="M30,44 L54,33 L78,44 V68 A4,4 0 0 1 75.5,71.7 L54,81 L32.5,71.7 A4,4 0 0 1 30,68 Z" fill="#fff"/><path d="M30,44 L54,54 L78,44 M54,54 V81" stroke="#A7F3D0" stroke-width="2.4" fill="none" stroke-linejoin="round"/><path d="M42,38.5 L66,49.5" stroke="#A7F3D0" stroke-width="2.4"/><circle cx="71" cy="68" r="11" fill="#047857" stroke="#fff" stroke-width="2.5"/><path d="M65.8,68.3 l3.5,3.5 l6.5,-7" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g><path d="M37.4 74.41H39.28V81.7H37.4ZM41.12 74.41H43.22L45.88 79.41V74.41H47.66V81.7H45.56L42.91 76.7V81.7H41.12ZM48.62 74.41H50.51L52.45 79.79L54.38 74.41H56.27L53.57 81.7H51.32ZM57.23 74.41H62.31V75.83H59.11V77.19H62.12V78.61H59.11V80.28H62.41V81.7H57.23ZM64.06 74.41H66.16L68.81 79.41V74.41H70.6V81.7H68.5L65.85 76.7V81.7H64.06Z" fill="#fff"/></svg>`;
  const INV_APK = 'https://github.com/kic02309/PCAssemblyBuild/releases/download/apk-inv/Inven.apk';
  async function invDl(e) {   // 버전 붙은 파일(Inven_1.0.N.apk) — 릴리스에서 찾고, 없으면 고정 이름
    if (e) e.preventDefault(); let u = INV_APK;
    try { const r = await fetch('https://api.github.com/repos/kic02309/PCAssemblyBuild/releases/tags/apk-inv', { headers: { Accept: 'application/vnd.github+json' } });
      if (r.ok) { const a = ((await r.json()).assets || []).find(x => /^Inven_1\.0\.\d+\.apk$/.test(x.name)); if (a) u = a.browser_download_url; } } catch (e2) { }
    location.href = u;
  }
  function invAppInfo() {
    if (!czInvCan()) return;
    const and = /Android/i.test(navigator.userAgent), ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    modal(`<div class="q1ap"><div class="q1ap-hd">${INV_ICON}<div><b>Inven</b><small>컴퓨존 재고조사 앱 · 안드로이드</small></div></div>
      <p class="q1ap-d">재고조사를 <b>큰 화면 · 숫자판</b>으로 입력</p>
      <div class="q1ap-s">${[['<b>예전 Inven 지우기</b>', '쓰던 분만 · 안 지우면 설치 안 됨'], ['<b>앱 받기</b> → 설치', '막히면 설정 → 이 출처 허용'], ['<b>컴퓨존 로그인</b>', '컴퓨존 관리 아이디 (업무데이터 아이디 아님)']].map(([t, d], i) => `<div class="q1ap-st"><i>${i + 1}</i><span>${t}${d ? `<small>${d}</small>` : ''}</span></div>`).join('')}</div>
      ${ios ? '<div class="q1ap-w">아이폰은 설치 불가 · 안드로이드 폰에서 열어 주세요</div>' : ''}
      <a class="q1ap-dl${ios ? ' off' : ''}" href="${INV_APK}" ${ios ? 'aria-disabled="true"' : ''}>⬇ 앱 받기 <small>APK · 약 6MB</small></a>
      ${!and && !ios ? '<div class="q1ap-w">안드로이드 폰에서 받는 것을 권장합니다</div>' : ''}
      <div class="acts"><button data-x>닫기</button></div></div>`, (bg, close) => { $('[data-x]', bg).onclick = close; const a = $('.q1ap-dl', bg); if (a) a.onclick = ios ? (e => e.preventDefault()) : invDl; });
  }
  // v32.53 : 1차 검수 앱 받기 (안드로이드 · 베타) — GitHub 자동 빌드 최신 APK
  const Q1_ICON = `<svg class="q1ap-ic" viewBox="0 0 108 108"><rect width="108" height="108" rx="24" fill="#0F1E3D"/><path d="M29.82,22.02H56.34A4.68,4.68 0 0 1 61.02,26.7V79.74A4.68,4.68 0 0 1 56.34,84.42H29.82A4.68,4.68 0 0 1 25.14,79.74V26.7A4.68,4.68 0 0 1 29.82,22.02Z" fill="#1B3A78" stroke="#7DA2E8" stroke-width="2.34"/><path d="M31.38,31.38H54.78M31.38,37.62H54.78" stroke="#7DA2E8" stroke-width="2.34" stroke-linecap="round" fill="none"/><path d="M33.72,64.14A9.36,9.36 0 1 0 52.44,64.14A9.36,9.36 0 1 0 33.72,64.14Z" stroke="#7DA2E8" stroke-width="2.34" fill="none"/><rect x="46.98" y="50.1" width="37.44" height="37.44" rx="9.36" fill="#0F1E3D"/><rect x="48.54" y="51.66" width="34.32" height="34.32" rx="7.8" fill="#22C55E"/><path d="M57.12,68.82L63.36,75.06L75.06,61.8" stroke="#fff" stroke-width="4.68" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
  function q1AppInfo() {   // v36.80 : 앱 받기 + 사용 설명서 (접는 묶음 · 폰에서 읽기 쉽게)
    const and = /Android/i.test(navigator.userAgent), ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const st = L => `<div class="q1ap-s">${L.map(([t, d], i) => `<div class="q1ap-st"><i>${i + 1}</i><span>${t}${d ? `<small>${d}</small>` : ''}</span></div>`).join('')}</div>`;
    const li = L => `<ul class="q1ap-l">${L.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul>`;
    const sec = (t, body, open) => `<details class="q1ap-g"${open ? ' open' : ''}><summary>${t}</summary>${body}</details>`;
    modal(`<div class="q1ap"><div class="q1ap-hd">${Q1_ICON}<div><b>조립QC</b><small>안드로이드 앱 · 베타</small></div></div>
      <p class="q1ap-d">주문서와 CMOS 사진으로 사양을 <b>자동 대조</b>하는 카메라</p>
      ${st([['<b>예전 조립QC 지우기</b>', '쓰던 분만 · 안 지우면 설치 안 됨'], ['<b>앱 받기</b> → 설치', '막히면 설정 → 이 출처 허용'], ['"조립QC" 열기', '카메라 허용'], ['<b>로그인</b>', '업무데이터 아이디 · 비밀번호']])}
      ${ios ? '<div class="q1ap-w">아이폰은 설치 불가 · 안드로이드 폰에서 열어 주세요</div>' : '<div class="q1ap-w">지우기 전 : 설정 → NAS 전송에서 보낼 사진이 0장인지 확인 (안 보낸 사진은 앱과 함께 지워짐)</div>'}
      <a class="q1ap-dl${ios ? ' off' : ''}" href="${Q1_APK}" ${ios ? 'aria-disabled="true"' : ''} download>⬇ 앱 받기 <small>APK · 75MB</small></a>
      ${!and && !ios ? '<div class="q1ap-w">안드로이드 폰에서 받는 것을 권장합니다</div>' : ''}
      <div class="q1ap-man"><b class="q1ap-mt">사용 설명서</b>
      ${sec('검수 순서', st([['<b>주문서 비추기</b>', '주문번호 · CPU · 메모리 · 저장장치 칩이 차례로 채워져요'], ['<b>안 읽히는 줄은 가까이</b>', '그 줄에 폰을 가까이 대면 다시 읽어요 · 칩 아래 목록으로 종이와 비교'], ['<b>[다음]</b> (가운데 셔터)', '"다 읽었어요"가 뜨면 누르기 · 자동으로 안 넘어가요'], ['<b>사양 확인 카드</b>', '주문서와 같으면 [맞아요]'], ['<b>CMOS 화면 한 장 + 본체 사진</b>', 'CMOS 사진은 조용히 대조 · 다 맞으면 "사양 일치"'], ['<b>[마감]</b>', '사진 저장 · 다음 주문으로']]), true)}
      ${sec('자주 나오는 창', li([['주문서에 ○○가 없습니다', '[맞아요] = 미구매(고객 부품) · 대조 안 함 / [아니에요] = 다시 읽기'], ['○○ 못 읽음 · [다음] = CMOS에서 확인', '5초 지나도 못 읽으면 넘어가서 CMOS 사진으로 확인'], ['사양이 달라요 / ○○가 잘 안 보여요', '본체가 맞으면 [맞아요] (직접 확인으로 기록) · 다르면 [달라요]'], ['부품 확인 후 주문서부터 다시 검수해 주세요', '[달라요]를 누른 뒤 · 부품 고치고 주문서부터 다시'], ['본체가 섞인 주문이에요', '[사진만 찍기] = 사양 대조 없이 사진만 · 잘못 뜬 거면 [다시 읽기]'], ['CMOS 사진이 없어요', '[마감] 때 CMOS를 안 찍었으면 · [CMOS 찍기] 또는 [그냥 마감]'], ['주문서부터 다시 읽을까요?', '사진 단계에서 뒤로 가기 · 찍은 사진은 폰에 남아요'], ['이어서 할까요?', '앱을 껐다 켰을 때 · [이어서] 또는 [처음부터]']]))}
      ${sec('화면 버튼', li([['⚡ 플래시', '왼쪽 위 · 어두울 때'], ['3:4 · 9:16 · Full', '사진 비율'], ['가운데 "조립 QC"', '지금 주문번호 · 단계 · 파랑 = 사양 검수 사용함 · 주황 = 사용 안 함'], ['⚙ 설정', '오른쪽 위'], ['사양표', '왼쪽 아래 · 읽은 사양 다시 보기'], ['사진 미리보기', '셔터 옆 · 찍은 사진 보기'], ['다시 읽기', '사진 단계 · 주문서부터 다시'], ['화면 누르기', '초점 맞추기']]))}
      ${sec('설정 (⚙)', li([['사양 검수', '사용함(기본) = 주문서 사양을 확인해요 · 사용 안 함 = 주문번호만 읽고 사진만 찍어요'], ['NAS 전송', '사진을 회사 NAS로 자동 전송 · 계정 입력 · 백그라운드 전송 허용'], ['고급 → 주문서 다 읽은 뒤', '직접 [다음] (기본) · 끝까지 읽으면 자동'], ['고급 → 사양 확인 카드', '주문서 다음 (기본) · CMOS 다음 · 안 보임'], ['고급 → 마감 때 최종 사양 확인', '변경 주문만 마감 전에 한 번 더'], ['로그아웃', '맨 아래']]))}
      ${sec('알아 두면 좋은 것', li([['미구매 표시', '못 읽은 칩을 길게 누르면 미구매 · 다시 길게 누르면 취소'], ['사진 이름', '주문번호가 붙어요 · CMOS 사진은 _CMOS'], ['인터넷이 끊겨도', '검수 기록은 폰에 두었다가 나중에 보내요'], ['같은 값 두 번', '같은 값이 두 번 보여야 칩이 채워져요 (잘못 읽기 방지)']]))}
      </div>
      <div class="acts"><button data-x>닫기</button></div></div>`, (bg, close) => { $('[data-x]', bg).onclick = close; const a = $('.q1ap-dl.off', bg); if (a) a.onclick = e => e.preventDefault(); else { const d = $('.q1ap-dl', bg); if (d && Q1_APK === Q1_APK_QC) d.onclick = q1Dl; } });
  }
  // v30.93 : 업무데이터 입력표 — 2차 검수된 주문번호는 초록 글씨 · 마우스 올리면 2차 검수자 · 시간
  async function qcMarkGrid() {
    const doc = S.day && S.day.doc; if (!doc || !$('#grid')) return;
    const ords = [...new Set((doc.rows || []).map(r => String(r.o || '').replace(/\D/g, '')).filter(x => x.length >= 8))];
    if (!ords.length) return;
    const key = (S.day.userId || '') + '|' + (doc.date || S.day.date || '') + '|' + ords.join(',');
    const C0 = S.qcMk || {};
    if (C0.key !== key || Date.now() - (C0.t || 0) > 60000) { try { const r = await api('qc', { op: 'marks', orders: ords }); S.qcMk = { key, t: Date.now(), map: r.map || {} }; } catch (e) { return; } }
    const M = (S.qcMk || {}).map || {};
    $$('#grid input[data-f="o"]').forEach(inp => { const k = String(inp.value || '').replace(/\D/g, ''), x = M[k], td = inp.closest('td'); if (!td) return; td.classList.toggle('qc2', !!x); if (x) td.dataset.qt = `✓ 2차 검수 ${x.by} · ${String(x.at).slice(5, 16).replace('-', '/')}`; else delete td.dataset.qt; });
  }
