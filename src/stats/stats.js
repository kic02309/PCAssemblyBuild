  // ============================================================ 통계 (관리자 설정 › 통계)
  // 계산 원칙 : 서버는 [사람 · 귀속월 · 주 · 요일구분]별 원재료 합계만 보내고, 계산은 core.js(엑셀 통계 시트)와 같은 식으로 여기서 함
  //   개인 평가평균(환산) = (Σ 항목수×분/30 ÷ (근무일 + 조립야근/60/8.5)) + 주말가산 + 기타시간  ← 월 업무현황 · 월말데이터와 같은 값
  const STC = [['kpi', '요약'], ['trend', '추이'], ['cmp', '그룹 비교'], ['flow', '그룹별 흐름'], ['mix', '업무 종류 비중'], ['dist', '달성률 분포'], ['rank', '인원별 순위']];
  const STC4 = [['요약', ['kpi', 'trend', 'dist']], ['그룹', ['cmp', 'flow']], ['인원 순위', ['rank']], ['업무 종류', ['mix']], ['사고', ['acc']]];   // v28.26 : 사고     // v28.18 : 고르는 칸 4개로
  const STU = [['week', '주'], ['month', '월'], ['quarter', '분기'], ['year', '연간']];
  const STG = () => C.GROUP_LIST.filter(g => g !== '영상');
  const stState = () => (S.stv = S.stv || { unit: 'month', anchor: null, custom: null, sel: [], grp: [], trendM: 'q', mixG: '', mixItems: [], mixBy: 'n', rankM: 'top', data: null, key: '' });
  const ymAdd = (ym, k) => { let [y, m] = ym.split('-').map(Number); m += k; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } return y + '-' + C.pad(m); };
  const monOf = d => { const x = new Date(d + 'T00:00:00'), w = (x.getDay() + 6) % 7; return C.addDays(d, -w); };
  const qOf = ym => ym.slice(0, 4) + '-Q' + Math.ceil(+ym.slice(5, 7) / 3);
  const stLab = (u, k, short) => u === 'week' ? (() => { const e = C.addDays(k, 6); return (+k.slice(5, 7)) + '/' + (+k.slice(8)) + (short ? '' : '~' + (+e.slice(5, 7)) + '/' + (+e.slice(8))); })()
    : u === 'month' ? (short ? (+k.slice(5)) + '월' : ymLabel(k)) : u === 'quarter' ? (short ? k.slice(2, 4) + '.' + k.slice(-1) + 'Q' : k.slice(2, 4) + '년 ' + k.slice(-1) + '분기') : (short ? k.slice(2) + '년' : k + '년');
  const stStep = (u, k, n) => u === 'week' ? C.addDays(k, 7 * n) : u === 'month' ? ymAdd(k, n)
    : u === 'quarter' ? (() => { let y = +k.slice(0, 4), q = +k.slice(-1) + n; while (q < 1) { q += 4; y--; } while (q > 4) { q -= 4; y++; } return y + '-Q' + q; })() : String(+k + n);
  function stCurKey(u) {
    const cp = curPeriod(), ym = cp ? cp.ym : S.today.slice(0, 7);
    return u === 'week' ? monOf(S.today) : u === 'month' ? ym : u === 'quarter' ? qOf(ym) : ym.slice(0, 4);
  }
  // 화면에 보여 줄 칸(기간)들 + 비교용 바로 앞 칸
  function stKeys(V) {
    const u = V.unit;
    if (V.custom) {
      const out = []; let k = V.custom.a; for (let i = 0; i < 120 && k <= V.custom.b; i++) { out.push(k); k = stStep(u, k, 1); }
      return { keys: out, prevKeys: out.map((x, i) => stStep(u, out[0], i - out.length)) };
    }
    const a = V.anchor || stCurKey(u), keys = [];
    // 연간은 자료가 있는 해부터만 (빈 해 12칸을 그리지 않게)
    const y0 = (S.periods || []).reduce((m, p) => p.ym.slice(0, 4) < m ? p.ym.slice(0, 4) : m, a.slice(0, 4)), n = u === 'year' ? Math.min(11, Math.max(1, +a - +y0)) : 11;
    for (let i = n; i >= 0; i--) keys.push(stStep(u, a, -i));
    return { keys, prevKeys: [stStep(u, a, -1)] };
  }
  // 칸 → 날짜 범위 (서버에서 받을 범위 · 연차 셀 때)
  // 진행 중인 달은 마감일이 비어 있음 → 서버(app.range_end)와 같게 '오늘+7일 (시작+70일 넘지 않게)'까지로 봄
  // (v27.1 : 이게 없어서 통계를 처음 열면 진행 중인 달이 앞 달 마감일에서 잘려 수량·연차·근태가 적게 나왔음)
  function stEnd(p) {
    if (p.end) return p.end;
    const a = C.addDays(S.today, 7), b = C.addDays(p.start, 70), e = a < p.start ? p.start : a;
    return e > b ? b : e;
  }
  function stRange(u, k, P) {
    if (u === 'week') return [k, C.addDays(k, 6)];
    const yms = u === 'month' ? [k] : u === 'quarter' ? (() => { const y = k.slice(0, 4), q = +k.slice(-1); return [1, 2, 3].map(i => y + '-' + C.pad((q - 1) * 3 + i)); })() : Array.from({ length: 12 }, (x, i) => k + '-' + C.pad(i + 1));
    const ps = yms.map(m => (P || []).find(p => p.ym === m)).filter(Boolean);
    const lo = ps.length ? ps[0].start : C.addDays(ymAdd(yms[0], -1) + '-01', 20), hi = ps.length && ps.length === yms.length ? stEnd(ps[ps.length - 1]) : C.addDays(yms[yms.length - 1] + '-28', 3);
    return [lo, hi];
  }
  // 원재료 → 사람 × 칸 합계
  function stAgg(D, bucket) {
    const users = {}; D.users.forEach(u => (users[u.id] = u));
    const out = {}, MM = {}, mm = ym => (MM[ym] = MM[ym] || C.minsMap(minsYm(ym)));
    const TGT = {}; D.targets.forEach(([u, ym, t]) => (TGT[u + '|' + ym] = +t || 0));
    const CO = D.cols || [], OT = D.oth || [];
    D.agg.forEach(row => {
      const [u, ym, wk, dw, n, ra, ta, oa, h7, e4, otc, le2, ln, mgq, mos, mf, mq, z, zh, zu, tya] = row, key = bucket(ym, wk); if (key == null || !users[u]) return;   // mf · mq : v28.9 서버부터 (없으면 0)
      const r10 = {}, t = {}, o = {}; CO.forEach((c, i) => { if (ra[i]) r10[c] = ra[i]; if (ta[i]) t[c] = ta[i]; }); OT.forEach((k, i) => { if (oa[i]) o[k] = oa[i]; });
      const M = mm(ym), id = u + '|' + key;
      const a = out[id] = out[id] || { u, key, n: 0, c4: 0, d4: 0, z: 0, zh: 0, sumH: 0, av: 0, au: 0, otc: 0, aw: 0, oth: 0, q: 0, ship: 0, ban: 0, mf: 0, mq: 0, r10: {}, rmin: {}, ot: {}, yms: {} };
      const hw = dw === 'h' || dw === 'p';   // v34.29 : 'p' = 토요 수당근무 (휴일근무처럼 근무일에서 빼되 토요 가산은 유지) · v28.78 : 휴일근무 (서버가 'h'로 보냄) — 월 현황(Core.calcMonth)과 같게 근무일 · 0실적일 · 주말 가산에서 뺌, 실적 · 시간은 더함
      if (hw) a.hw = (a.hw || 0) + n; else { a.n += n; a.z += +z || 0; a.zh += +zh || 0; } a.mf += +mf || 0; a.mq += +mq || 0; if (dw === 's') a.d4 += n; else if (!hw) a.c4 += n;
      let e2w = (+mgq || 0) * 0.1 + (+mos || 0) / 30;
      for (const c in r10) { const v = +r10[c] || 0, x = C.COL[c]; if (!x) continue; a.r10[c] = (a.r10[c] || 0) + v; a.rmin[c] = (a.rmin[c] || 0) + v * (M[c] || 0); if (x.kind !== 'type') a.sumH += v * (M[c] || 0) / 30; if (x.kind === 'type' && !tya) a.q += v; }
      if (tya) { const TY = D.tys || [], T = {}; TY.forEach((c, i) => (T[c] = +tya[i] || 0)); a.q += C.asmQty(T); a.ship += T.F || 0; a.ban += T.G || 0; }   // v28.24 : 조립수량 = 일반·특수·프리·추천·웍스 (제조 줄 · 출고 · 반조 따로)
      for (const c in t) e2w += (+t[c] || 0) * (M[c] || 0) / 30;
      for (const k in o) { a.ot[k] = (a.ot[k] || 0) + (+o[k] || 0); a.oth += +o[k] || 0; }
      a.av += +h7 || 0; a.au += +e4 || 0; a.otc += +otc || 0;
      if (dw === 's' || dw === 'u' || dw === 'p') a.aw += 0.25 * (e2w + (+le2 || 0));
      if (!hw) a.yms[ym] = (a.yms[ym] || 0) + n;
    });
    Object.values(out).forEach(a => {
      const cd = Math.max(0, a.c4 + a.d4 - a.z), g4 = cd ? a.aw / cd : 0, f6 = cd + (a.av - a.zh) / 60 / 8.5, w7 = cd ? (a.oth / 30) / cd : 0;   // v28.18 : 실적 0인 날 빼고
      a.f7 = (f6 ? a.sumH / f6 : 0) + g4 + w7;
      let tw = 0, td = 0; for (const ym in a.yms) { const tg = effT(TGT[a.u + '|' + ym] || 0, ym); if (tg > 0) { tw += tg * a.yms[ym]; td += a.yms[ym]; } }
      a.tg = td ? tw / td : 0; a.c8 = a.tg ? a.f7 / a.tg : null;
      const us = users[a.u]; a.grp = us.grp; a.name = us.name; a.title = us.title;
    });
    return out;
  }
  // v28.11 : 월 마감 자료 (월말데이터에 엑셀로 올린 사람별 한 달 실적) → 날짜별 입력이 없는 달만 칸에 더함
  //  같은 사람이 같은 칸에 날짜별 자료도 있으면 근무일로 가중 평균
  function stMonthly(D, bucket, out) {
    const daily = new Set((D.agg || []).map(r => r[0] + '|' + r[1])), byName = {}, rg = {};   // v28.41 : 사람 단위 — 날짜별 입력이 있는 사람만 그 달 월 마감 자료를 안 씀
    (D.users || []).forEach(u => (byName[normName(u.name)] = u)); (D.roster || []).forEach(([n, g, t]) => (rg[normName(n)] = { g, t, n }));
    const HG = { 생산: '라인', 영상: '제조' }, names = Array.from(new Set(Object.keys(byName).concat(Object.keys(rg))));
    const alias = k => { const L = names.filter(x => x.length > k.length && x.startsWith(k) && /^\d+$/.test(x.slice(k.length))); return L.length === 1 ? L[0] : null; };
    const nb = v => v === null || v === undefined || v === '' || !isFinite(+v) ? null : +v;
    const MM = {};
    (D.hrm || []).forEach(([ym, name, og, q, f7, tg, c8, dd, role, items]) => {
      const key = bucket(ym, null); if (key == null) return;
      let k = normName(name);
      if (!byName[k] && !rg[k]) { const al = alias(k); if (al) k = al; }          // v28.25 : 예전 이름 (홍길동 → 홍길동3 처럼 뒤에 숫자 붙은 명단 이름) = 같은 사람
      const us = byName[k], cur = rg[k], f = nb(f7) || 0, n = Math.round(nb(dd) || 0), t = nb(tg) || 0;
      if (!n && !f) return;
      const uid = us ? us.id : 'h:' + k, id = uid + '|' + key;
      if (daily.has(uid + '|' + ym)) return;
      const g0 = HG[String(og || '').trim()] || String(og || '').trim();            // v28.25 : 지난 달 = 그때 그룹 (엑셀 그대로 · 생산 → 라인 · 영상 → 제조)
      const a = out[id] = out[id] || { u: uid, key, n: 0, c4: 0, d4: 0, sumH: 0, av: 0, au: 0, otc: 0, aw: 0, oth: 0, q: 0, mf: 0, mq: 0, r10: {}, rmin: {}, ot: {}, yms: {}, f7: 0, tg: 0, c8: null,
        grp: (STG().includes(g0) && g0) || (cur && cur.g) || (us && us.grp) || g0, name: us ? us.name : cur ? cur.n : name, title: (cur && cur.t) || (us && us.title) || String(role || '') };
      const n0 = a.n, n1 = n0 + n;
      a.f7 = n1 ? (a.f7 * n0 + f * n) / n1 : f;
      if (t) a.tg = a.tg && n0 ? (a.tg * n0 + t * n) / n1 : t;
      a.n = n1; a.c4 += n; a.q += nb(q) || 0; a.hist = (a.hist || 0) + 1; a.yms[ym] = (a.yms[ym] || 0) + n;
      if (items && typeof items === 'object') {                         // v28.12 : 업무 종류 (5월 이후 업무통계의 항목별 개수)
        const M = MM[ym] = MM[ym] || C.minsMap(minsYm(ym));
        for (const c in items) { const v = nb(items[c]) || 0; if (!v || !C.COL[c]) continue; a.r10[c] = (a.r10[c] || 0) + v; a.rmin[c] = (a.rmin[c] || 0) + v * (M[c] || 0); }
      }
      a.c8 = a.tg ? a.f7 / a.tg : nb(c8);
    });
    return out;
  }
  // 날짜 → 칸
  function stDateKey(u, d, P) {
    if (u === 'week') return monOf(d);
    const p = (P || []).find(x => x.start <= d && d <= x.end); if (!p) return null;
    return u === 'month' ? p.ym : u === 'quarter' ? qOf(p.ym) : p.ym.slice(0, 4);
  }
  // 지금 고른 그룹 · 칸으로 화면에 쓸 숫자 모두 만들기
  function stModel(V) {
    const D = V.data, u = V.unit, { keys, prevKeys } = stKeys(V), G = STG(), gs = V.grp.length ? V.grp : G, inG = g => gs.includes(g);
    const K = new Set(keys), PK = new Set(prevKeys);
    const bk = (ym, wk) => u === 'week' ? wk : u === 'month' ? ym : u === 'quarter' ? qOf(ym) : ym.slice(0, 4);
    const per = stAgg(D, (ym, wk) => { const k = bk(ym, wk); return K.has(k) ? k : null; });
    if (u !== 'week') stMonthly(D, ym => { const k = bk(ym); return K.has(k) ? k : null; }, per);
    const sumKey = V.custom ? (ym, wk) => { const k = bk(ym, wk); return K.has(k) ? 'R' : PK.has(k) ? 'P' : null; }
      : (ym, wk) => { const k = bk(ym, wk); return k === keys[keys.length - 1] ? 'R' : PK.has(k) ? 'P' : null; };
    const tot = stAgg(D, sumKey);
    if (u !== 'week') stMonthly(D, ym => sumKey(ym, null), tot);
    const ok = a => a.grp !== '팀장' && (V.grp.length ? inG(a.grp) : G.includes(a.grp) || !!a.hist);   // 예전 그룹 이름(웍스 · 대량 등)도 전체에는 넣음
    const evalP = a => ok(a) && a.n > 0 && a.f7 > 0;
    const minD = u === 'week' ? 3 : 5;
    const nameG = {}; (D.roster || []).forEach(([n, g]) => (nameG[normName(n)] = g)); D.users.forEach(x => (nameG[normName(x.name)] = x.grp));
    const H = {}; (D.holidays || []).forEach(h => h && h.d && (H[h.d] = 1));
    const isW = d => { const w = new Date(d + 'T00:00:00').getDay(); return w >= 1 && w <= 5 && !H[d]; };
    const AK = keys[keys.length - 1], dkey = d => { const k = stDateKey(u, d, D.periods); return V.custom ? (K.has(k) ? 'R' : PK.has(k) ? 'P' : null) : (k === AK ? 'R' : PK.has(k) ? 'P' : null); };
    // 칸별
    const B = {}; keys.concat(['R', 'P']).forEach(k => (B[k] = { k, ps: [], q: 0, mf: 0, mq: 0, n: 0, hist: 0, dates: 0, lv: 0, tr: 0, att: { 지각: 0, 조퇴: 0, 결근: 0, 당일연차: 0 }, r10: {}, rmin: {}, ot: {} }));
    const addTo = (b, a) => { b.ps.push(a); b.q += a.q; b.ship = (b.ship || 0) + (a.ship || 0); b.ban = (b.ban || 0) + (a.ban || 0); if (a.hist) b.hist++; b.mf += a.mf || 0; b.mq += a.mq || 0; b.n += a.n; for (const c in a.r10) { b.r10[c] = (b.r10[c] || 0) + a.r10[c]; b.rmin[c] = (b.rmin[c] || 0) + a.rmin[c]; } for (const k in a.ot) b.ot[k] = (b.ot[k] || 0) + a.ot[k]; };
    Object.values(per).forEach(a => { if (ok(a) && B[a.key]) addTo(B[a.key], a); });
    Object.values(tot).forEach(a => { if (ok(a) && B[a.key]) addTo(B[a.key], a); });
    if (u !== 'week') {                                                  // v28.13 : 월 마감 자료 달의 근무일 = 사람별 근무일수 중 가장 흔한 값
      const daily = new Set((D.agg || []).map(r => r[1])), cnt = {};
      (D.hrm || []).forEach(r => { if (daily.has(r[0])) return; const d = Math.round(+r[7] || 0); if (d > 0) { const m = cnt[r[0]] = cnt[r[0]] || {}; m[d] = (m[d] || 0) + 1; } });
      Object.entries(cnt).forEach(([ym, m]) => { const wd = +Object.entries(m).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0], k1 = bk(ym), k2 = sumKey(ym, null);
        if (B[k1] && K.has(k1)) B[k1].dates += wd; if (k2 === 'R' || k2 === 'P') B[k2].dates += wd; });
    }
    D.dates.forEach(([d]) => { const k1 = stDateKey(u, d, D.periods); if (B[k1] && K.has(k1)) B[k1].dates++; const k2 = dkey(d); if (k2 === 'R' || k2 === 'P') B[k2].dates++; });
    D.leaves.forEach(([nm, d1, d2, half, train]) => {
      if (V.grp.length && !inG(nameG[normName(nm)] || '')) return;
      for (let d = d1 > D.from ? d1 : D.from; d <= d2 && d <= D.to; d = C.addDays(d, 1)) {
        if (!isW(d)) continue; const w = half ? 0.5 : 1;
        [stDateKey(u, d, D.periods), dkey(d)].forEach((k, i) => { if (!B[k] || (i === 0 && !K.has(k)) || (i === 1 && k !== 'R' && k !== 'P')) return; if (train) B[k].tr += w; else B[k].lv += w; });
      }
    });
    D.att.forEach(([nm, d, kind]) => {
      if (V.grp.length && !inG(nameG[normName(nm)] || '')) return;
      [stDateKey(u, d, D.periods), dkey(d)].forEach((k, i) => { if (!B[k] || (i === 0 && !K.has(k)) || (i === 1 && k !== 'R' && k !== 'P')) return; if (kind in B[k].att) B[k].att[kind]++; });
    });
    Object.values(B).forEach(b => {
      const ev = b.ps.filter(evalP), tg = ev.filter(a => a.c8 != null);
      b.ev = ev; b.avg = ev.length ? ev.reduce((s, a) => s + a.f7, 0) / ev.length : null;
      const okA = a => Math.round(a.c8 * 1000) / 10 >= goalOf(Object.keys(a.yms || {}).sort().pop()).ok;   // v28.51 : 달성 기준
      b.hit = tg.length ? tg.filter(okA).length / tg.length : null; b.hitN = tg.filter(okA).length; b.tgN = tg.length;
      b.ppd = b.dates ? b.n / b.dates : null;                               // 근무 인원 (하루 평균)
      const qp = b.ps.filter(a => ok(a) && a.q > 0 && a.n > 0); b.qpp = qp.length ? qp.reduce((s, a) => s + a.q, 0) / qp.reduce((s, a) => s + a.n, 0) : null;   // 1인 하루 조립 수량
      b.head = b.ps.filter(a => ok(a) && a.n > 0).length;                 // 총원 (그 기간 실적 있는 인원)
      b.byG = {}; G.forEach(g => { const L = ev.filter(a => a.grp === g), T = L.filter(a => a.tg > 0); b.byG[g] = { avg: L.length ? L.reduce((s, a) => s + a.f7, 0) / L.length : null, n: L.length, tg: T.length ? T.reduce((s, a) => s + a.tg, 0) / T.length : null, hc: b.ps.filter(a => a.grp === g && a.n > 0).length, q: b.ps.filter(a => a.grp === g).reduce((s, a) => s + a.q, 0), mq: b.ps.filter(a => a.grp === g).reduce((s, a) => s + (a.mq || 0), 0), ship: b.ps.filter(a => a.grp === g).reduce((s, a) => s + (a.ship || 0), 0), nd: b.ps.filter(a => a.grp === g).reduce((s, a) => s + (a.n || 0), 0), dl: b.ps.filter(a => a.grp === g && !a.hist && a.n > 0).length, hs: b.ps.filter(a => a.grp === g && a.hist && a.n > 0).length, r10: {}, rmin: {}, ot: {} }; });
      b.ps.forEach(a => { const x = b.byG[a.grp]; if (!x) return; for (const c in a.r10) { x.r10[c] = (x.r10[c] || 0) + a.r10[c]; x.rmin[c] = (x.rmin[c] || 0) + a.rmin[c]; } for (const k in a.ot) x.ot[k] = (x.ot[k] || 0) + a.ot[k]; });
    });
    return { u, keys, prevKeys, B, R: B.R, P: B.P, gs, minD, G };
  }
  // ---- 그래프 (SVG · 색은 CSS 변수라 다크 모드도 그대로)
  const f1 = v => v == null || !isFinite(v) ? '-' : (Math.round(v * 10) / 10).toFixed(1);
  const fN = v => v == null || !isFinite(v) ? '-' : Math.round(v).toLocaleString();
  const svgW = (w, h, g) => `<svg class="stg" width="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">${g}</svg>`;
  const tip = t => `<title>${esc(t)}</title>`;
  const niceMax = v => { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
  const colPath = (x, y, w, b) => { const r = Math.min(4, w / 2, Math.max(0, b - y)); return `M${x},${b} V${y + r} q0,-${r} ${r},-${r} h${w - 2 * r} q${r},0 ${r},${r} V${b} Z`; };
  // 세로 막대 (한 계열) : 마지막(기준) 칸만 진하게
  function stBars(w, h, vals, labs, opt = {}) {
    const pl = 52, pb = 26, pt = 22, mx = niceMax(Math.max(opt.line || 0, ...vals.filter(v => v != null)) * 1.08), st = (w - pl) / vals.length, bw = Math.min(24, st * 0.6), base = h - pb, ph = h - pt - pb;
    let g = ''; for (let k = 0; k <= 4; k++) { const y = pt + ph * (1 - k / 4); g += `<line class="gl" x1="${pl}" x2="${w}" y1="${y}" y2="${y}"/><text class="ax" x="${pl - 8}" y="${y + 4}" text-anchor="end">${opt.dec ? (mx * k / 4).toFixed(1) : fN(mx * k / 4)}</text>`; }
    if (opt.line) { const y = pt + ph * (1 - opt.line / mx); g += `<line class="tgl" x1="${pl}" x2="${w}" y1="${y}" y2="${y}"/><text class="ax" x="${w}" y="${y - 5}" text-anchor="end">목표 ${f1(opt.line)}</text>`; }
    const every = Math.ceil(vals.length / Math.max(1, Math.floor((w - pl) / 46)));
    vals.forEach((v, i) => { const x = pl + st * i + (st - bw) / 2, last = opt.hi === i;
      if (v != null && v > 0) { const y = pt + ph * (1 - v / mx), sv = opt.sub ? Math.min(v, +opt.sub[i] || 0) : 0, tt = labs[i] + ' : ' + (opt.dec ? f1(v) : fN(v)) + (opt.unit || '') + (sv ? ' (주문 ' + fN(v - sv) + ' · 제조 ' + fN(sv) + ')' : '');
        g += `<path class="${last ? 'b1' : 'b0'}${opt.hist && opt.hist[i] ? ' bh' : ''}" d="${colPath(x, y, bw, base)}">${tip(tt + (opt.hist && opt.hist[i] ? ' · 월 마감 자료' : ''))}</path>`;
        if (sv) { const hs = ph * sv / mx; g += `<rect class="${last ? 'bm1' : 'bm0'}" x="${x}" y="${base - hs}" width="${bw}" height="${Math.max(1, hs)}">${tip(tt)}</rect>`; }   // v28.9 : 제조 몫
        if (last || opt.all) g += `<text class="vl" x="${x + bw / 2}" y="${y - 7}" text-anchor="middle">${opt.dec ? f1(v) : fN(v)}</text>`; }
      else g += `<text class="ax" x="${x + bw / 2}" y="${base - 6}" text-anchor="middle">-</text>`;
      if (i % every === 0 || last) g += `<text class="ax" x="${x + bw / 2}" y="${h - 7}" text-anchor="middle">${labs[i]}</text>`; });
    return svgW(w, h, g);
  }
  // 쌓은 막대 (여러 계열)
  function stStack(w, h, rows, labs, keys, cols, hi) {
    const pl = 40, pb = 26, pt = 16, mx = niceMax(Math.max(1, ...rows.map(r => keys.reduce((s, k) => s + (r[k] || 0), 0))) * 1.1), st = (w - pl) / rows.length, bw = Math.min(24, st * 0.6), base = h - pb, ph = h - pt - pb;
    let g = ''; for (let k = 0; k <= 2; k++) { const y = pt + ph * (1 - k / 2); g += `<line class="gl" x1="${pl}" x2="${w}" y1="${y}" y2="${y}"/><text class="ax" x="${pl - 6}" y="${y + 4}" text-anchor="end">${fN(mx * k / 2)}</text>`; }
    const every = Math.ceil(rows.length / Math.max(1, Math.floor((w - pl) / 46)));
    rows.forEach((r, i) => { const x = pl + st * i + (st - bw) / 2; let y0 = base; const tot = keys.reduce((s, k) => s + (r[k] || 0), 0), top = keys.map(k => r[k] || 0).reduce((t, v, j) => v > 0 ? j : t, -1);
      keys.forEach((k, j) => { const v = r[k] || 0; if (!(v > 0)) return; const hh = ph * v / mx, y = y0 - hh;
        g += j === top ? `<path d="${colPath(x, y, bw, y0 - (j ? 0 : 0))}" style="fill:${cols[j]}">${tip(labs[i] + ' ' + k + ' ' + fN(v))}</path>` : `<rect x="${x}" y="${y + 2}" width="${bw}" height="${Math.max(0, hh - 2)}" style="fill:${cols[j]}">${tip(labs[i] + ' ' + k + ' ' + fN(v))}</rect>`; y0 = y; });
      if (tot > 0 && i === hi) g += `<text class="vl" x="${x + bw / 2}" y="${y0 - 6}" text-anchor="middle">${fN(tot)}</text>`;
      if (i % every === 0 || i === hi) g += `<text class="ax" x="${x + bw / 2}" y="${h - 7}" text-anchor="middle">${labs[i]}</text>`; });
    return svgW(w, h, g);
  }
  // 가로 막대 (그룹 비교) : 막대 = 평균, 검은 선 = 그룹 목표
  function stHBars(w, rows, mxv) {
    const pl = rows.some(r => r.hc != null) ? 118 : 86, pr = 92, rh = 32, mx = niceMax(Math.max(mxv || 0, ...rows.map(r => Math.max(r.v || 0, r.t || 0))) * 1.05), tw = w - pl - pr; let g = '';
    rows.forEach((r, i) => { const y = i * rh + 8;
      g += `<circle cx="8" cy="${y + 9}" r="4.5" style="fill:${gcol(r.g)}"/><text class="lb" x="19" y="${y + 13}">${esc(r.g)}${r.hc ? `<tspan class="hc" dx="5">${r.hc}명</tspan>` : ''}</text><rect class="trk" x="${pl}" y="${y + 2}" width="${tw}" height="14" rx="7"/>`;
      if (r.v != null) { const bw = Math.max(8, tw * r.v / mx); g += `<rect x="${pl}" y="${y + 2}" width="${bw}" height="14" rx="7" class="gb" style="--gc:${gcol(r.g)}">${tip(r.g + ' 평균 ' + f1(r.v) + (r.t ? ' / 목표 ' + f1(r.t) : '') + ' · ' + r.n + '명')}</rect>`; }
      if (r.t) { const x = pl + tw * r.t / mx; g += `<line class="tk" x1="${x}" x2="${x}" y1="${y - 2}" y2="${y + 20}"/>`; }
      g += `<text class="vl" x="${w - pr + 10}" y="${y + 14}">${r.v == null ? '자료 없음' : f1(r.v)}</text>`;
      if (r.v != null && r.d != null && Math.abs(r.d) >= 0.05) g += `<text class="${r.d > 0 ? 'up' : 'dn'}" x="${w - pr + 52}" y="${y + 14}">${r.d > 0 ? '▲' : '▼'}${f1(Math.abs(r.d))}</text>`; });
    return svgW(w, rows.length * rh + 12, g);
  }
  // v28.41 : 그룹별 수량 막대 (합계 · 1인 하루)
  function stQBars(w, rows, unit) {
    const pl = 118, pr = 250, rh = 36, mx = niceMax(Math.max(1, ...rows.map(r => r.v || 0)) * 1.05), tw = w - pl - pr; let g = '';
    rows.forEach((r, i) => { const y = i * rh + 8;
      g += `<circle cx="8" cy="${y + 10}" r="5" style="fill:${gcol(r.g)}"/><text class="lbm" x="20" y="${y + 15}">${esc(r.g)}${r.hc ? `<tspan class="hc" dx="5">${r.hc}명</tspan>` : ''}</text><rect class="trk" x="${pl}" y="${y + 1}" width="${tw}" height="18" rx="9"/>`;
      if (r.v != null && r.v > 0) g += `<rect x="${pl}" y="${y + 1}" width="${Math.max(8, tw * r.v / mx)}" height="18" rx="9" class="gb" style="--gc:${gcol(r.g)}">${tip(r.g + ' ' + fN(r.v) + unit + (r.pd != null ? ' · 1인 하루 ' + f1(r.pd) : ''))}</rect>`;
      g += `<text class="vlh" x="${w - pr + 12}" y="${y + 16}" style="font-size:14px">${r.v == null ? '자료 없음' : fN(r.v) + unit}</text>`;
      if (r.v != null) g += `<text class="ax" x="${w - pr + 92}" y="${y + 16}">1인 하루 ${f1(r.pd)}${r.part ? ' · 일부만' : ''}</text>`;
      if (r.v != null && r.d != null && Math.abs(r.d) >= 0.5) g += `<text class="${r.d > 0 ? 'up' : 'dn'}" x="${w - 46}" y="${y + 16}">${r.d > 0 ? '▲' : '▼'}${fN(Math.abs(r.d))}</text>`; });
    return svgW(w, rows.length * rh + 12, g);
  }
  // 작은 선 그래프 (그룹별 흐름)
  function stSpark(w, h, vals, col, tg, labs) {
    const ok = vals.filter(v => v != null); if (!ok.length) return `<div class="stno">자료 없음</div>`;
    const mn = Math.min(...ok, tg || Infinity) - 0.6, mx = Math.max(...ok, tg || -Infinity) + 0.6, px = i => 6 + (w - 12) * (vals.length > 1 ? i / (vals.length - 1) : 0.5), py = v => 6 + (h - 12) * (1 - (v - mn) / (mx - mn || 1));
    let g = tg ? `<line class="tgl" x1="0" x2="${w}" y1="${py(tg)}" y2="${py(tg)}"/>` : '', d = '', last = null;
    vals.forEach((v, i) => { if (v == null) return; d += (d && vals[i - 1] != null ? 'L' : 'M') + px(i) + ',' + py(v); last = i; });
    g += `<path d="${d}" fill="none" style="stroke:${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    vals.forEach((v, i) => { if (v != null) g += `<circle cx="${px(i)}" cy="${py(v)}" r="${i === last ? 4 : 7}" style="fill:${i === last ? col : 'transparent'}" ${i === last ? 'class="ring"' : ''}>${tip(labs[i] + ' : ' + f1(v))}</circle>`; });
    return svgW(w, h, g);
  }
  // 여러 선 (업무 항목 추이 · 6개까지)
  function stLines(w, h, series, labs) {
    const pl = 46, pb = 26, pt = 14, all = series.flatMap(s => s.v.filter(v => v != null)), mx = niceMax(Math.max(1, ...all) * 1.08), ph = h - pt - pb, st = (w - pl) / Math.max(1, labs.length - 1);
    let g = ''; for (let k = 0; k <= 4; k++) { const y = pt + ph * (1 - k / 4); g += `<line class="gl" x1="${pl}" x2="${w}" y1="${y}" y2="${y}"/><text class="ax" x="${pl - 8}" y="${y + 4}" text-anchor="end">${fN(mx * k / 4)}</text>`; }
    const px = i => pl + (labs.length > 1 ? st * i : (w - pl) / 2), py = v => pt + ph * (1 - v / mx), every = Math.ceil(labs.length / Math.max(1, Math.floor((w - pl) / 46)));
    labs.forEach((l, i) => { if (i % every === 0 || i === labs.length - 1) g += `<text class="ax" x="${px(i)}" y="${h - 7}" text-anchor="middle">${l}</text>`; });
    series.forEach(s => { let d = ''; s.v.forEach((v, i) => { if (v == null) return; d += (d && s.v[i - 1] != null ? 'L' : 'M') + px(i) + ',' + py(v); });
      g += `<path d="${d}" fill="none" class="mxl" style="--mc:${s.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      s.v.forEach((v, i) => { if (v != null) g += `<circle class="ring mxd" cx="${px(i)}" cy="${py(v)}" r="4" style="--mc:${s.c}">${tip(s.n + ' · ' + labs[i] + ' : ' + fN(v))}</circle>`; }); });
    return svgW(w, h, g);
  }
  // 100% 가로 막대 (업무 비중)
  function stMix(w, rows, keys, cols) {
    const pl = 84; let g = '';                                            // v28.40 : 줄 38 · 막대 26 · 글씨 크게
    rows.forEach((r, i) => { const y = i * 38 + 4, tot = keys.reduce((s, k) => s + (r.v[k] || 0), 0); g += `<text class="lbm" x="0" y="${y + 18}">${esc(r.g)}</text>`;
      if (!(tot > 0)) { g += `<text class="ax" x="${pl}" y="${y + 18}">자료 없음</text>`; return; }
      let x = pl; const vis = keys.filter(k => (r.v[k] || 0) > 0), lastK = vis[vis.length - 1];
      keys.forEach((k, j) => { const v = r.v[k] || 0; if (!(v > 0)) return; const ww = (w - pl) * v / tot, pct = v / tot * 100;
        g += `<rect x="${x}" y="${y}" width="${Math.max(1, ww - (k === lastK ? 0 : 2))}" height="26" rx="${k === vis[0] || k === lastK ? 6 : 0}" style="fill:${cols[j]}">${tip(r.g + ' · ' + k + ' ' + pct.toFixed(1) + '% (' + fN(v) + ')')}</rect>`;
        const lab = pct.toFixed(0) + '%'; if (ww > lab.length * 8 + 12) g += `<text class="inlm" x="${x + ww / 2 - 1}" y="${y + 17.5}" text-anchor="middle">${lab}</text>`; x += ww; }); });
    return svgW(w, rows.length * 38 + 6, g);
  }
  // 분포 막대 (달성률)
  function stHist(w, h, bins, labs) {                                    // v28.40 : 막대 넓게 · 위에 n명 + %
    const tot = bins.reduce((a, b) => a + b, 0) || 1, pl = 6, pb = 30, pt = 44, mx = Math.max(1, ...bins) * 1.05, st = (w - pl) / bins.length, bw = Math.min(160, st - 16), base = h - pb, ph = h - pt - pb; let g = `<line class="gl" x1="0" x2="${w}" y1="${base}" y2="${base}"/>`;
    bins.forEach((v, i) => { const x = pl + st * i + (st - bw) / 2, y = base - ph * v / mx, ty = (v > 0 ? y : base);
      if (v > 0) g += `<path d="${colPath(x, y, bw, base)}" class="${i >= 5 ? 'bg' : 'ba'}">${tip(labs[i] + ' : ' + v + '명 · ' + Math.round(v / tot * 100) + '%')}</path>`;
      g += `<text class="vlh" x="${x + bw / 2}" y="${ty - 22}" text-anchor="middle">${v}명</text><text class="ax" x="${x + bw / 2}" y="${ty - 7}" text-anchor="middle">${Math.round(v / tot * 100)}%</text><text class="axh" x="${x + bw / 2}" y="${h - 8}" text-anchor="middle">${labs[i]}</text>`; });
    return svgW(w, h, g);
  }
  // v37.43 : 업무 종류 색 — 업무 색(일일 업무현황)과 같은 이름은 그 색, 나머지는 서로 구별되는 부드러운 색 (그룹 색과 안 겹치게)
  const MIXN = { '운영체제': '#56b4aa', 'O/S': '#56b4aa', '출고 + 완충': '#d5ab8b', '출고': '#d5ab8b', '제조+옵션변경': '#b5a1e1', '조립+추가': '#8daed5', '안정화': '#dfc562', '기타시간': '#b8c0cd' };
  const MIXP = ['#8bcbe0', '#e6c877', '#6f86b8', '#eab1c8', '#e59a8f', '#8daed5', '#b5a1e1', '#56b4aa', '#d5ab8b', '#c2c98a', '#a7b4ea', '#b8c0cd'];
  const mixCols = ks => { const used = new Set(ks.map(k => MIXN[k]).filter(Boolean)), pool = MIXP.filter(c => !used.has(c)); let i = 0; return ks.map(k => MIXN[k] || pool[i++ % pool.length]); };
  // 업무 묶음 : 입력 표 윗줄 이름 그대로 + 기타시간
  const stMixGroups = () => { const last = (S.rates || []).slice(-1)[0] || {}, CT = last.cats || {}, NM = last.names || {};   // v28.49 : 추가 항목은 최근 설정의 구분으로
    return C.GROUPS.map(([n], gi) => ({ n, cols: C.COLS.filter(x => (x.label !== '-' || (x.ext && NM[x.c])) && grpIdx(x.c, CT) === gi).map(x => x.c) })).filter(g => g.cols.length); };
  const stMixTop = () => stMixGroups().filter(x => x.cols.some(c => C.DEFAULT_MINS[c] !== 0 || Object.values(S.rates || []).some(r => r.mins && +r.mins[c]))).map(x => x.n).concat(['기타시간']);
  const colLab = c => { const x0 = C.COL[c]; if (x0.ext) return (((S.rates || []).slice(-1)[0] || {}).names || {})[c] || c; const l = x0.label.replace(/\n/g, ''); return /^[A-F]$/.test(l) && C.COL[c].kind !== 'num' ? l + '급' : l; };
  // ---- 화면

  // v29.60 : 입력 시간 분석 (관리자 전용) — 주문번호 · 제조 라벨이 서버에 저장된 시각으로 건당 · 대당 걸린 시간을 분석 (월 단위)
  //   걸린 시간 = 이 줄을 저장한 시각 ~ 같은 사람 · 같은 날 · 같은 구분의 다음 줄을 저장한 시각 (그날 마지막 줄은 계산 안 함)
  // v29.79: 입력 시간 분석 제외 기준 기본값 10~60분, 브라우저별 적용값 보존
  const RT = { ym: '', from: '', to: '', gap: 60, min: 10, grp: '', data: null, open: {}, det: null, tab: 'group', prefsLoaded: false };   // v33.64 : 귀속월 + 기간
  const RT_PREF_KEY = 'cz_rt_avg_limits_v2979';
  function rtReadPrefs() {
    if (RT.prefsLoaded) return;
    RT.prefsLoaded = true;
    try {
      const saved = JSON.parse(localStorage.getItem(RT_PREF_KEY) || 'null');
      if (!saved) return;
      const mn = Number(saved.min), gp = Number(saved.gap);
      if (Number.isInteger(mn) && Number.isInteger(gp) && mn >= 0 && mn <= 60 && gp >= 5 && gp <= 600 && mn < gp) {
        RT.min = mn; RT.gap = gp;
      }
    } catch (_) { /* 저장소 접근이 제한되어도 기본값 10~60을 사용 */ }
  }
  const RTK = k => (k === 'm' ? '제조' : '주문건');
  function rtOpen() {
    rtReadPrefs();
    RT.ym = RT.ym || ymOfDate(S.today); RT.det = null; RT.tab = 'group';
    modal('<div id="rtb"></div>', (bg, close) => { RT.close = close; rtLoad(bg); }, 'rtm');
  }
  async function rtLoad(bg) {
    const box = bg.querySelector('#rtb'); box.innerHTML = '<div class="muted" style="padding:24px">불러오는 중…</div>';
    try { RT.data = await api('rt', { ym: RT.ym, from: RT.from, to: RT.to, gap: RT.gap, min: RT.min, grp: RT.grp }); RT.from = RT.data.from || RT.from; RT.to = RT.data.to || RT.to; } catch (e) { box.innerHTML = '<div class="muted" style="padding:20px">' + esc(e.message || '불러오지 못했습니다') + '</div><div class="acts"><button data-x>닫기</button></div>'; box.querySelector('[data-x]').onclick = () => RT.close(); return; }
    rtDraw(bg);
  }
  async function rtDetail(bg, u, d) {
    const box = bg.querySelector('#rtb'); box.innerHTML = '<div class="muted" style="padding:24px">불러오는 중…</div>';
    let r; try { r = await api('rt', { uid: u.uid, date: d, gap: RT.gap, min: RT.min }); } catch (e) { toast(e.message || '불러오지 못했습니다', true); return rtDraw(bg); }
    RT.det = { u, d, rows: r.rows || [], gap: r.gap, min: r.min }; rtDraw(bg);
  }
  function rtDraw(bg) {
    const D = RT.data, box = bg.querySelector('#rtb'), f1 = v => (v == null ? '–' : (+v).toFixed(1));
    if (RT.det) {   // 이름 + 날짜 : 그날 입력 내역
      const X = RT.det;
      box.innerHTML = `<div class="rtfixed"><h3>${esc(X.u.name)} · ${esc(X.d)} 입력 내역 <small class="muted">주문건 · 제조 전체</small></h3>
        <div class="muted" style="font-size:12px;margin:2px 0 8px">입력 시각은 서버에 저장된 시각입니다 · 걸린 시간 = 다음 줄 저장 시각까지 (같은 구분 기준) · ${X.min}분 미만 · ${X.gap}분 초과 간격은 평균에서 제외</div></div>
        <div class="rtbody"><table class="rtt"><thead><tr><th>시각</th><th class="l">구분</th><th class="l">주문건 / S·N</th><th>수량</th><th class="l">작업 종류</th><th>걸린 시간(분)</th><th>대당(분)</th><th class="l">비고</th></tr></thead><tbody>
        ${X.rows.map(r => { const dur = r[5], over = dur != null && (dur > X.gap || dur < X.min); return `<tr class="${over ? 'rtx' : ''}"><td>${esc(r[0])}</td><td class="l">${esc(RTK(r[1]))}</td><td class="l">${esc(String(r[2]).replace(/^n:/, ''))}</td><td class="n">${r[3]}</td><td class="l">${esc(r[4])}</td><td class="n">${f1(dur)}</td><td class="n">${dur != null ? f1(dur / r[3]) : '–'}</td><td class="l">${dur == null ? '마지막 줄' : dur > X.gap ? '제외(너무 김)' : dur < X.min ? '제외(너무 짧음)' : ''}</td></tr>`; }).join('') || '<tr><td colspan="8" class="muted">이 날 기록이 없습니다</td></tr>'}</tbody></table></div>
        <div class="rtfoot"><div class="acts"><button data-back>◀ 목록으로</button><button data-x>닫기</button></div></div>`;
      box.querySelector('[data-back]').onclick = () => { RT.det = null; rtDraw(bg); }; box.querySelector('[data-x]').onclick = () => RT.close(); return;
    }
    const mv = d => { const [y, m] = RT.ym.split('-').map(Number), x = new Date(y, m - 1 + d, 1); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'); };
    const G = D.groups || [], gAll = G.filter(g => g.grp === '전체'), gOth = G.filter(g => g.grp !== '전체');
    const base = {}; gAll.forEach(g => (base[g.kind] = g.avgu));
    const bar = (v, ref) => { if (v == null || !ref) return ''; const w = Math.min(100, Math.round((v / (ref * 1.6)) * 100)); return `<i class="rtbar2"><b style="width:${w}%" class="${v > ref * 1.15 ? 'sl' : v < ref * 0.85 ? 'fa' : ''}"></b></i>`; };
    const grow = g => `<tr class="${g.grp === '전체' ? 'rtall' : ''}"><td>${esc(g.grp || '–')}</td><td class="l">${RTK(g.kind)}</td><td class="n">${g.people}</td><td class="n">${g.used}</td><td class="n"><b>${f1(g.avgu)}</b></td><td class="n">${f1(g.avg)}</td><td class="n">${f1(g.medu)}</td><td>${g.grp === '전체' ? '' : bar(g.avgu, base[g.kind])}</td></tr>`;
    const us = (D.users || []).map(u => {
      const key = u.uid + '|' + u.kind, op = RT.open[key], ref = base[u.kind];
      return `<tr class="rtu" data-k="${esc(key)}"><td>${esc(u.grp || '–')}</td><td>${esc(u.name)}</td><td class="l">${RTK(u.kind)}</td><td class="n">${u.n}</td><td class="n">${u.used}</td><td class="n">${(u.skip || 0) + (u.short || 0)}<small class="muted"> (길 ${u.skip || 0}·짧 ${u.short || 0})</small></td><td class="n"><b>${f1(u.avgu)}</b></td><td class="n">${f1(u.avg)}</td><td class="n">${f1(u.medu)}</td><td>${bar(u.avgu, ref)}</td><td class="n">${op ? '▲' : '▼'}</td></tr>`
        + (op ? `<tr class="rtd"><td colspan="11">${(u.days || []).map(d => `<button class="sm rtday" data-u="${esc(key)}" data-d="${esc(d[0])}">${esc(String(d[0]).slice(5).replace('-', '/'))} · ${d[1]}건${d[4] != null ? ' · 대당 ' + f1(d[4]) + '분' : ''}</button>`).join('')}</td></tr>` : '');
    }).join('');
    const ty = (D.types || []).map(t => `<tr><td class="l">${esc(t.ty)}</td><td class="l">${RTK(t.kind)}</td><td class="n">${t.used}</td><td class="n">${t.units}</td><td class="n"><b>${f1(t.avgu)}</b></td><td class="n">${f1(t.avg)}</td><td>${bar(t.avgu, base[t.kind])}</td></tr>`).join('');
    const TYS = ['일반', '특수', '프리', '추천', '웍스', '출고', '반조', '제조'];
    const mcell = (c, ref) => { if (!c) return '<td class="n muted">–</td>'; const cls = c.used < 5 ? 'rtlow' : ref && c.avgu > ref * 1.15 ? 'rtsl' : ref && c.avgu < ref * 0.85 ? 'rtfa' : ''; return `<td class="n ${cls}"><b>${f1(c.avgu)}</b><small>${c.used}건</small></td>`; };
    const gtM = {}; (D.gt || []).forEach(x => ((gtM[x.grp] = gtM[x.grp] || {})[x.ty] = x));
    const gtRows = ['전체', ...Object.keys(gtM).filter(g => g !== '전체').sort()].filter(g => gtM[g]);
    const gtT = gtRows.length ? `<table class="rtt rtm"><thead><tr><th>그룹</th>${TYS.map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${gtRows.map(g => `<tr class="${g === '전체' ? 'rtall' : ''}"><td>${esc(g)}</td>${TYS.map(t => mcell(gtM[g][t], g === '전체' ? 0 : (gtM['전체'] || {})[t] && gtM['전체'][t].avgu)).join('')}</tr>`).join('')}</tbody></table>` : '<div class="muted">데이터 없음</div>';
    const utM = {}, utO = []; (D.ut || []).forEach(x => { if (!utM[x.uid]) { utM[x.uid] = { name: x.name, grp: x.grp, t: {} }; utO.push(x.uid); } utM[x.uid].t[x.ty] = x; });
    const utT = utO.length ? `<table class="rtt rtm"><thead><tr><th>그룹</th><th>이름</th>${TYS.map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${utO.map(id => `<tr><td>${esc(utM[id].grp || '–')}</td><td>${esc(utM[id].name)}</td>${TYS.map(t => mcell(utM[id].t[t], (gtM['전체'] || {})[t] && gtM['전체'][t].avgu)).join('')}</tr>`).join('')}</tbody></table>` : '<div class="muted">데이터 없음</div>';
    const chips = ['', ...(D.grps || [])].map(g => `<button class="sxchip rtchip ${RT.grp === g ? 'on' : ''}" data-g="${esc(g)}">${g ? esc(g) : '전체'}</button>`).join('');
    const rtTabs = [
      ['group', '그룹별 비교'], ['groupType', '그룹 × 작업 종류'], ['personType', '인원 × 작업 종류'],
      ['type', '작업 종류별 평균'], ['person', '개인별']
    ];
    if (!rtTabs.some(t => t[0] === RT.tab)) RT.tab = 'group';
    const hasRows = !!(gOth.length || us);
    const panes = {
      group: `<h4 class="rth">그룹별 비교 <small class="muted">막대는 전체 평균 대비 (빨강 = 느림 · 초록 = 빠름)</small></h4>
        <table class="rtt"><thead><tr><th>그룹</th><th class="l">구분</th><th>인원</th><th>계산한 건수</th><th>대당 평균(분)</th><th>건당 평균(분)</th><th>대당 중앙값</th><th></th></tr></thead><tbody>${gAll.map(grow).join('')}${gOth.map(grow).join('')}</tbody></table>`,
      groupType: `<h4 class="rth">그룹 × 작업 종류 <small class="muted">대당 평균(분) · 건수 5건 미만은 흐리게(참고) · 전체 평균보다 15% 넘게 느리면 빨강, 빠르면 초록</small></h4>${gtT}`,
      personType: `<h4 class="rth">인원 × 작업 종류 <small class="muted">아래 그룹 칩으로 범위 선택</small></h4><div class="rtchips">${chips}</div>${utT}`,
      type: `<h4 class="rth">작업 종류별 평균 <small class="muted">선택한 범위</small></h4><table class="rtt"><thead><tr><th class="l">작업 종류</th><th class="l">구분</th><th>건수</th><th>대수</th><th>대당 평균(분)</th><th>건당 평균(분)</th><th></th></tr></thead><tbody>${ty || '<tr><td colspan="7" class="muted">데이터 없음</td></tr>'}</tbody></table>`,
      person: `<h4 class="rth">개인별 <small class="muted">줄을 누르면 날짜 → 날짜를 누르면 그날 입력 시각 목록</small></h4>
        <table class="rtt"><thead><tr><th>그룹</th><th>이름</th><th class="l">구분</th><th>입력 줄</th><th>계산한 건수</th><th>제외</th><th>대당 평균(분)</th><th>건당 평균(분)</th><th>대당 중앙값</th><th></th><th></th></tr></thead><tbody>${us || '<tr><td colspan="11" class="muted">데이터 없음</td></tr>'}</tbody></table>`
    };
    box.innerHTML = `<div class="rtfixed">
      <h3>입력 시간 분석 <small class="muted">관리자 전용 · 사용자 화면에는 시각이 나오지 않습니다</small></h3>
      <div class="rtbar"><label>귀속월 <select id="rtym">${(D.yms && D.yms.length ? D.yms : [RT.ym]).map(y => `<option value="${esc(y)}" ${y === RT.ym ? 'selected' : ''}>${esc(y.replace('-', '년 ') + '월')}</option>`).join('')}</select></label>
        <label>기간 <input type="date" id="rtfrom" value="${esc(D.from || '')}" min="${esc(D.pfrom || '')}" max="${esc(D.pto || '')}"> ~ <input type="date" id="rtto" value="${esc(D.to || '')}" min="${esc(D.pfrom || '')}" max="${esc(D.pto || '')}"></label>
        <label>평균 제외 기준 <input type="number" id="rtmin" min="0" max="60" value="${D.min}"> 분 미만 · <input type="number" id="rtgap" min="5" max="600" value="${D.gap}"> 분 초과</label><button type="button" class="sm" id="rtapply">기준 적용</button></div>
      <div class="muted" style="margin:2px 0 6px;font-size:12px">${D.since ? '시각 기록 시작일 ' + esc(D.since) + ' (그 전 데이터는 분석 불가)' : '아직 기록된 시각이 없습니다 (적용한 날부터 쌓입니다)'} · <b>걸린 시간</b> = 줄을 저장한 시각부터 같은 사람 · 같은 날 다음 줄을 저장한 시각까지 (그날 마지막 줄 제외) · <b>대당</b> = 걸린 시간 ÷ 수량 · 본인이 오늘 직접 입력한 줄만</div>
      <div class="rttabs" role="tablist" aria-label="입력 시간 분석 항목">${rtTabs.map(([k, label]) => `<button type="button" role="tab" class="rttab ${RT.tab === k ? 'on' : ''}" aria-selected="${RT.tab === k}" aria-controls="rtpane" data-rt-tab="${k}">${label}</button>`).join('')}</div>
      </div>
      <div class="rtbody" id="rtpane" role="tabpanel" tabindex="0">${hasRows ? panes[RT.tab] : '<div class="muted" style="padding:20px 0">이 달에 기록된 데이터가 없습니다</div>'}</div>
      <div class="rtfoot"><div class="acts"><button data-x>닫기</button></div></div>`;
    box.querySelectorAll('[data-rt-tab]').forEach(b => (b.onclick = () => { if (RT.tab === b.dataset.rtTab) return; RT.tab = b.dataset.rtTab; rtDraw(bg); }));
    { const ys = box.querySelector('#rtym'); if (ys) ys.onchange = () => { RT.ym = ys.value; RT.from = ''; RT.to = ''; RT.open = {}; rtLoad(bg); }; }   // v33.64 : 귀속월 고르면 그 귀속 기간 전체
    { const f = box.querySelector('#rtfrom'), t = box.querySelector('#rtto'), go = () => { if (!f.value || !t.value) return; if (f.value > t.value) return toast('시작일이 종료일보다 늦습니다', true); if (f.value < D.pfrom || t.value > D.pto) return toast('귀속월 기간(' + D.pfrom + ' ~ ' + D.pto + ') 안에서 고르세요', true); RT.from = f.value; RT.to = t.value; RT.open = {}; rtLoad(bg); }; if (f) f.onchange = go; if (t) t.onchange = go; }
    // 두 값을 모두 입력한 뒤 명시적으로 적용한다. 닫기 버튼은 설정 저장 동작이 아니다.
    const rtApply = () => {
      const mn = Number(box.querySelector('#rtmin').value);
      const gp = Number(box.querySelector('#rtgap').value);
      if (!Number.isInteger(mn) || !Number.isInteger(gp) || mn < 0 || mn > 60 || gp < 5 || gp > 600 || mn >= gp) {
        toast('기준을 확인하세요: 0~60분 미만, 5~600분 초과 · 앞 숫자는 뒤 숫자보다 작아야 합니다', true);
        return;
      }
      RT.min = mn; RT.gap = gp;
      try { localStorage.setItem(RT_PREF_KEY, JSON.stringify({ min: mn, gap: gp })); }
      catch (_) { toast('이 브라우저에 기준을 저장하지 못했습니다. 현재 화면에는 적용됩니다', true); }
      rtLoad(bg);
    };
    box.querySelector('#rtapply').onclick = rtApply;
    ['rtmin', 'rtgap'].forEach(id => { box.querySelector('#' + id).onkeydown = e => { if (e.key === 'Enter') rtApply(); }; });
    box.querySelectorAll('.rtchip').forEach(b => (b.onclick = () => { RT.grp = b.dataset.g; RT.open = {}; rtLoad(bg); }));
    box.querySelectorAll('.rtu').forEach(tr => (tr.onclick = () => { RT.open[tr.dataset.k] = !RT.open[tr.dataset.k]; rtDraw(bg); }));
    box.querySelectorAll('.rtday').forEach(b => (b.onclick = e => { e.stopPropagation(); const [uid, kind] = b.dataset.u.split('|'); const u = (D.users || []).find(x => x.uid === uid && x.kind === kind); rtDetail(bg, u, b.dataset.d); }));
    box.querySelector('[data-x]').onclick = () => RT.close();
  }
  async function renderStats() {
    const V = stState(), main = $('#main');
    main.innerHTML = admHead('통계', 'stats', '', `<div class="seg" id="stu">${STU.map(([k, t]) => `<button data-su="${k}" class="${V.unit === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="stnav"><button class="sm" id="stp" title="앞 기간">◀</button><b id="stl"></b><button class="sm" id="stn" title="다음 기간">▶</button></div><button class="sm" id="stc">📅 기간 직접</button>${window.HR && window.HR.rankBoard && S.me && (S.me.role === '관리자' || S.me.role === '매니저') ? '<button class="sm" id="stRk" title="엑셀 통계시트와 같은 전체 인원 순위">📊 마감 데이터 순위</button>' : ''}${S.me && S.me.role === '관리자' && !S.me.ro ? '<button class="sm" id="stRt" title="주문건 · 제조 입력 시각으로 걸린 시간 분석 (관리자 전용)">입력 시간 분석</button>' : ''}`)
      + `<div class="stpick card"><div class="prow"><b>통계</b><div id="stcc"></div></div><div class="prow"><b>그룹</b><div id="stgc"></div></div></div><div class="pgb" id="stb"><div class="muted" style="padding:30px">불러오는 중…</div></div>`;
    $$('[data-su]').forEach(b => (b.onclick = () => { if (V.unit === b.dataset.su) return; V.unit = b.dataset.su; V.anchor = null; V.custom = null; renderStats(); }));
    $('#stp').onclick = () => { if (V.custom) return; V.anchor = stStep(V.unit, V.anchor || stCurKey(V.unit), -1); stLoad(); };
    $('#stn').onclick = () => { if (V.custom) return; const n = stStep(V.unit, V.anchor || stCurKey(V.unit), 1); if (n > stCurKey(V.unit)) return toast('아직 오지 않은 기간입니다'); V.anchor = n; stLoad(); };
    $('#stc').onclick = stCustom;
    if ($('#stRk')) $('#stRk').onclick = () => window.HR.rankBoard();
    if ($('#stRt')) $('#stRt').onclick = () => rtOpen();
    stPicks();
    if (window.CZFilterV4) {
      const V0=stState(),opts=[['week','주간'],['month','월간'],['quarter','분기'],['year','연간']];
      const key=V0.anchor||stCurKey(V0.unit),current=V0.custom?stLab(V0.unit,V0.custom.a)+' ~ '+stLab(V0.unit,V0.custom.b):stLab(V0.unit,key);
      const todayYm=S.today.slice(0,7),monthUnits=V0.unit!=='week';
      const startRange=V0.custom?V0.custom.a:V0.unit==='week'?C.addDays(S.today,-28):ymAdd(todayYm,-2);
      const endRange=V0.custom?V0.custom.b:V0.unit==='week'?S.today:todayYm;
      const holder=document.createElement('div');holder.id='czfStatHost';$('.stpick',main).before(holder);
      const available=STG();
      const bar=window.CZFilterV4.mount(holder,{
        id:'stats',one:slim(),modes:opts.map(x=>x[1]),mode:opts.find(x=>x[0]===V0.unit)[1],label:current,
        groups:[{label:'전체 그룹',value:''},...available.map(g=>({label:g,value:g}))],selected:V0.grp,
        todayLabel:'이번 기간',onToday:()=>{V0.anchor=null;V0.custom=null;renderStats();},
        range:{type:monthUnits?'month':'date',from:startRange,to:endRange,note:'조회 기간 전체를 통합하고 이전 같은 기간과 비교합니다.'},
        onStep:step=>{if(V0.custom){const a=stStep(V0.unit,V0.custom.a,step),b=stStep(V0.unit,V0.custom.b,step);if(b>stCurKey(V0.unit))return toast('아직 오지 않은 기간입니다',true);V0.custom={a,b};}
          else{const next=stStep(V0.unit,V0.anchor||stCurKey(V0.unit),step);if(next>stCurKey(V0.unit))return toast('아직 오지 않은 기간입니다',true);V0.anchor=next;}renderStats();},
        onMode:m=>{V0.unit=opts.find(x=>x[1]===m)[0];V0.anchor=null;V0.custom=null;renderStats();},
        onRange:(from,to)=>{const val=x=>V0.unit==='week'?monOf(x):V0.unit==='quarter'?qOf(x):V0.unit==='year'?x.slice(0,4):x;
          V0.custom={a:val(from),b:val(to)};V0.anchor=null;renderStats();},
        onGroup:g=>{V0.grp=window.CZFilterV4.toggle(V0.grp,g);renderStats();},
        noSearch:!!$('.czn'),onSearch:()=>stLoad(),onReset:()=>{V0.unit='month';V0.anchor=null;V0.custom=null;V0.grp=[];V0.sel=[];V0.details=false;renderStats();},
        onDetail:on=>{V0.details=on;const old=$('.stpick',main);if(old)old.style.display=on?'':'none';},onError:e=>toast(e.message,true),extra:goalBar(null,true)
      });
      bindGoalBar(()=>renderStats());
      slimTake($('.czf-actions',bar),'#stRk,#stRt');
      const old=$('.stpick',main);if(old)old.style.display=V0.details?'':'none';
      const hd=$('#stu');if(hd)hd.style.display='none';const nv=$('.stnav',main);if(nv)nv.style.display='none';const btn=$('#stc');if(btn)btn.style.display='none';
      if(V0.details){const b=bar.querySelector('[data-czf-detail]');if(b)b.click();}
    }
    await stLoad();
  }
  function stPicks() {
    const V = stState();
    $('#stcc').innerHTML = `<button class="stch ${V.sel.length ? '' : 'on'}" data-sc="">전체</button>` + STC4.map(([t, ks], i) => `<button class="stch ${ks.every(k => V.sel.includes(k)) ? 'on' : ''}" data-sc="${i + 1}">${t}</button>`).join('');
    $('#stgc').innerHTML = `<button class="stch ${V.grp.length ? '' : 'on'}" data-sg="">전체 그룹</button>` + STG().map(g => `<button class="stch g ${V.grp.includes(g) ? 'gon' : ''}" style="--gcol:${gcol(g)}" data-sg="${esc(g)}"><span class="gdot" style="background:${gcol(g)}"></span>${esc(g)}</button>`).join('');
    const tog = (arr, k) => { const i = arr.indexOf(k); if (i < 0) arr.push(k); else arr.splice(i, 1); };
    $$('[data-sc]').forEach(b => (b.onclick = () => { const k = b.dataset.sc; if (!k) V.sel = []; else { const ks = STC4[+k - 1][1], on = ks.every(x => V.sel.includes(x)); V.sel = V.sel.filter(x => !ks.includes(x)).concat(on ? [] : ks); } stPicks(); stDraw(); }));
    $$('[data-sg]').forEach(b => (b.onclick = () => { const k = b.dataset.sg; if (!k) V.grp = []; else tog(V.grp, k); if (V.grp.length === STG().length) V.grp = []; stPicks(); stDraw(); }));
  }
  // v28.52 : 통계 합계(서버 집계)에 지원 보정 차이를 더함 — 날짜별 보정 결과와 같은 값이 되도록
  async function statsAdj(D, by, F, T) {
    const yms = Array.from(new Set(D.agg.map(r => r[1]).concat(ymsIn(F, T)))).filter(adjOn); if (!yms.length) return;   // v28.53 : 입력 없이 확인만 있는 달도
    for (const ym of yms) { try { await adjYm(ym); } catch (e) { } }
    const OT = D.oth || C.OTHER.map(x => x[0]), RL = D.cols ? D.cols.length : 0, TL = (D.tys || []).length || 7, byName = {};
    (D.users || []).forEach(u => (byName[nmKey(u.name)] = u.id));
    const idx = {}, rows = D.agg.map(r => r.slice()); rows.forEach((r, i) => (idx[r[0] + '|' + r[1] + '|' + (r[2] || '') + '|' + r[3]] = i));
    const wkOf = d => { const x = new Date(d + 'T00:00:00'), k = (x.getDay() + 6) % 7; return C.addDays(d, -k); };
    const dwOf = (d, pay) => { if (C.isHW(d)) return 'h'; const k = new Date(d + 'T00:00:00').getDay(); if (pay && k === 6 && d >= '2026-12-01') return 'p'; return k === 6 ? 's' : k === 0 ? 'u' : 'w'; };   // v28.78 : 휴일근무 = 'h' (서버와 같게)
    yms.forEach(ym => { const A = S._adj && S._adj[ym]; if (!A) return;
      Object.keys(A.by).forEach(n => { const uid = byName[n]; if (!uid) return;
        const raw = {}; (A.src.users.find(u => nmKey(u.name) === n) || { items: [] }).items.forEach(it => (raw[it.date] = it.sum || {}));
        A.by[n].items.forEach(it => { const a = it._adj; if (!a?.kind && C.num(it.sum?.d) !== 0.5) return;
          if (it.date < F || it.date > T) return;
          const key = uid + '|' + ym + '|' + (by === 'week' ? wkOf(it.date) : '') + '|' + dwOf(it.date, it.sum && it.sum.pay);
          let i = idx[key];
          if (i == null) { i = rows.length; idx[key] = i; rows.push([uid, ym, by === 'week' ? wkOf(it.date) : null, dwOf(it.date, it.sum && it.sum.pay), 0, Array(RL).fill(0), Array(RL).fill(0), OT.map(() => 0), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, Array(TL).fill(0)]); }
          const r = rows[i], s0 = raw[it.date] || null, s1 = it.sum || {}, md = !!(s1.t && typeof s1.t === 'object');
          r[7] = r[7].slice(); let dm = 0;
          OT.forEach((k, j) => { const d = C.num((s1.o || {})[k]) - C.num(((s0 || {}).o || {})[k]); r[7][j] += d; dm += d; });
          if (md) r[14] += dm;
          const z0 = !s0 || !(Math.abs(C.sumDay(s0, minsYm(ym)).e2) > 1e-9), z1 = !(Math.abs(C.sumDay(s1, minsYm(ym)).e2) > 1e-9);
          const weight = C.num(s1.d) === 0.5 ? 0.5 : 1;
          r[4] += weight - (s0 ? 1 : 0);
          r[17] += (z1 ? weight : 0) - (s0 && z0 ? 1 : 0);
          if (s0 && z0 && !z1) { r[18] -= C.num(s0.h7); r[19] -= C.num(s0.e4); r[8] -= C.num(s0.h7) - C.num(s1.h7); }
        }); }); });
    D.agg = rows;
  }
  document.addEventListener('click', e => { if (S.view === 'stats' && e.target.closest && e.target.closest('.czn button.on[data-go=stats]')) go('stats'); });   // v37.91 : 켜져 있는 [통계] 메뉴를 한 번 더 누르면 새로 불러옴 (월 업무현황과 같음)
  async function stLoad() {
    const V = stState(), { keys, prevKeys } = stKeys(V), P = (V.data && V.data.periods) || S.periods || [];
    const all = prevKeys.concat(keys), rs = all.map(k => stRange(V.unit, k, P));
    // 귀속월 기간이 있는 범위 밖은 자료가 없으니 받지 않음
    const pmin = (S.periods || []).reduce((m, p) => !m || p.start < m ? p.start : m, ''), lo = pmin ? C.addDays(pmin, -7) : '';
    let from = rs.reduce((a, r) => r[0] < a ? r[0] : a, rs[0][0]); const to = rs.reduce((a, r) => r[1] > a ? r[1] : a, rs[0][1]);
    if (lo && from < lo) from = lo > to ? to : lo;
    $('#stl').textContent = V.custom ? stLab(V.unit, keys[0]) + ' ~ ' + stLab(V.unit, keys[keys.length - 1]) : stLab(V.unit, keys[keys.length - 1]);
    $('#stp').disabled = $('#stn').disabled = !!V.custom; $('#stc').classList.toggle('primary', !!V.custom); $('#stc').textContent = V.custom ? '📅 직접 고른 기간 ✕' : '📅 기간 직접';
    const by = V.unit === 'week' ? 'week' : 'ym', ck = by + '|' + from + '|' + to + '|' + rs[0][0];
    if (V.key !== ck || !V.data) {
      const tk = S.token; $('#stb').classList.add('loading');
      try {
        // 합계는 달력 한 달씩 나눠 받고 한 번 받은 조각은 다시 쓰기 · 명단 · 연차 · 근태는 한 번에
        const C2 = S.stCache = S.stCache || {}, chunks = [];
        for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) for (let q = 0; q < 12; q++) {         // 달력 한 달씩 (서버 시간 여유)
          const a = y + '-' + C.pad(q + 1) + '-01', b = C.addDays(q === 11 ? (y + 1) + '-01-01' : y + '-' + C.pad(q + 2) + '-01', -1);
          if (b < from || a > to) continue; chunks.push({ a, b, k: by + '|' + a });
        }
        const need = chunks.filter(c => !C2[c.k] || (c.b >= S.today && Date.now() - C2[c.k].at > 60000));
        for (let i = 0; i < need.length; i += 4) await Promise.all(need.slice(i, i + 4).map(async c => { C2[c.k] = { at: Date.now(), d: await api('stats', { from: c.a, to: c.b, by, part: 'agg' }) }; }));
        const hfrom = rs.reduce((a, r) => r[0] < a ? r[0] : a, rs[0][0]).slice(0, 7), hto = rs.reduce((a, r) => r[1] > a ? r[1] : a, rs[0][1]).slice(0, 7);   // v28.11 : 월 마감 자료는 기간 없는 달도
        const mfrom = rs.reduce((a, r) => r[0] < a ? r[0] : a, rs[0][0]);   // v28.13 : 연차 · 근태는 기간 없는 달(1~9월)도
        const meta = await api('stats', { from: mfrom < from ? mfrom : from, to, part: 'meta', hfrom, hto });
        if (tk !== S.token || S.view !== 'stats') return;
        const D = Object.assign({}, meta, { agg: [], dates: [], targets: [], cols: null, oth: null });
        chunks.forEach(c => { const x = C2[c.k].d; D.cols = x.cols; D.oth = x.oth; D.agg = D.agg.concat(x.agg); D.dates = D.dates.concat(x.dates); D.targets = D.targets.concat(x.targets); });
        await statsAdj(D, by, from, to);                                            // v28.52 : 11월 귀속부터 지원 보정 (월 목록과 같은 계산)
        if (tk !== S.token || S.view !== 'stats') return;
        V.data = D; V.key = ck;
      }
      catch (e) { $('#stb').innerHTML = '<div class="warn">' + esc(e.message) + '</div>'; return; }
      finally { const b = $('#stb'); if (b) b.classList.remove('loading'); }
    }
    stDraw();
  }
  function stCustom() {
    const V = stState();
    if (V.custom) { V.custom = null; return stLoad(); }
    const u = V.unit, cur = stCurKey(u), opts = []; let k = cur; for (let i = 0; i < (u === 'week' ? 104 : u === 'month' ? 60 : u === 'quarter' ? 24 : 8); i++) { opts.push(k); k = stStep(u, k, -1); }
    const sel = (id, def) => u === 'week' ? `<input type="date" id="${id}" value="${def}">` : `<select id="${id}">${opts.map(o => `<option value="${o}" ${o === def ? 'selected' : ''}>${stLab(u, o)}</option>`).join('')}</select>`;
    modal(`<h3>📅 기간 직접 고르기 (${STU.find(x => x[0] === u)[1]} 단위)</h3><div class="row" style="gap:10px;margin:8px 0"><div class="fld"><label>처음</label>${sel('sca', opts[Math.min(5, opts.length - 1)])}</div><span style="margin-top:18px">~</span><div class="fld"><label>끝</label>${sel('scb', cur)}</div></div>
      <div class="muted" style="font-size:12px;line-height:1.6">고른 기간 전체를 합쳐 계산하고, <b>같은 길이의 바로 앞 기간</b>과 비교합니다.${u === 'week' ? '<br>주 단위는 월~일 기준입니다.' : ''}</div>
      <div class="acts"><button data-n>취소</button><button class="primary" data-y>보기</button></div>`, (bg, close) => {
      $('[data-n]', bg).onclick = close;
      $('[data-y]', bg).onclick = () => {
        let a = $('#sca', bg).value, b = $('#scb', bg).value; if (!a || !b) return toast('기간을 고르세요', true);
        if (u === 'week') { a = monOf(a); b = monOf(b); } if (a > b) [a, b] = [b, a];
        let n = 0, k2 = a; while (k2 <= b && n < 200) { k2 = stStep(u, k2, 1); n++; } if (n > 120) return toast('너무 긴 기간입니다 (120칸까지)', true);
        V.custom = { a, b }; close(); stLoad();
      };
    });
  }
  const stCard = (id, wide, html) => `<section class="card stcard ${wide ? 'wide' : ''}" data-stk="${id}">${html}</section>`;
  // v28.85: 월 통계는 종료일뿐 아니라 저장된 귀속월 마감 상태를 따른다.
  function stKeyLive(unit, key, periods, today) {
    const p = unit === 'month' ? (periods || []).find(p => p.ym === key) : null;
    if (p && p.status === '마감') return false;
    if (p && p.status === '진행') return true;
    return stRange(unit, key, periods)[1] >= today;
  }
  function stPeriodCaption(unit, keys, periods, today) {
    if (unit === 'month' && keys.length === 1) {
      const p = (periods || []).find(p => p.ym === keys[0]);
      if (p) return mgPeriodLabel(p);
    }
    const from=stRange(unit,keys[0],periods)[0], to=stRange(unit,keys[keys.length-1],periods)[1];
    return `${unit==='week'?'달력 주':'귀속월 묶음'} 기준 · 조회 기간 ${from} ~ ${to} · ${keys.some(k=>stKeyLive(unit,k,periods,today))?'진행 중':'조회 기간 종료'}`;
  }
  function stDraw() {
    const V = stState(), box = $('#stb'); if (!box || !V.data) return;
    const m = stModel(V), { u, keys, B, R, P, gs } = m, labs = keys.map(k => stLab(u, k, true)), labsL = keys.map(k => stLab(u, k)), AK = keys.length - 1;
    const show = k => !V.sel.length || V.sel.includes(k), one = V.sel.length === 1, wide = V.sel.length > 0;
    const W = Math.max(520, box.clientWidth - 60), Wh = wide || window.innerWidth <= 1300 ? W : Math.max(420, Math.floor((box.clientWidth - 74) / 2) - 44);   // 1300px 이하는 한 줄에 하나 (CSS와 같은 기준)
    const periodMap = new Map((V.data.periods || []).map(p=>[p.ym,p]));
    (S.periods || []).forEach(p=>periodMap.set(p.ym,Object.assign({},periodMap.get(p.ym)||{},p)));
    const viewPeriods = [...periodMap.values()];
    const focusKeys = V.custom ? keys : [keys[AK]];
    const gl = V.grp.length ? V.grp.join(' · ') : '전체', live = focusKeys.some(k=>stKeyLive(u,k,viewPeriods,V.data.today));
    const rl = (V.custom ? labsL[0] + ' ~ ' + labsL[AK] : labsL[AK]) + (live ? ' (진행 중)' : '');
    const pv = V.custom ? '앞 같은 기간 대비' : { week: '지난주 대비', month: '지난달 대비', quarter: '지난 분기 대비', year: '작년 대비' }[u];
    const dl = (a, b, fmt, good, unit) => a == null || b == null ? `<i>${pv} -</i>` : (() => { const d = a - b; if (Math.abs(d) < 1e-9) return `<em class="eq">－ 0${unit || ''}</em> <i>${pv}</i>`; return `<em class="${good == null ? 'eq' : (d > 0) === good ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d))}${unit || ''}</em> <i>${pv}</i>`; })();
    let h = `<div class="banner info" style="margin-bottom:12px">${esc(stPeriodCaption(u,focusKeys,viewPeriods,V.data.today))}</div>`;
    if (!V.data.agg.length && !(V.data.hrm || []).length) h += `<div class="banner warn" style="margin-bottom:14px">이 기간에 입력된 데이터가 없습니다.</div>`;
    if (show('kpi') && R.hist) h += `<div class="muted" style="font-size:12px;margin:-4px 0 8px">※ ${esc(rl)} : <b>월 마감 자료</b>(월말데이터에 올린 업무통계)로 계산 · 일별 숫자는 없음 · 근무 인원은 근무일수로 추정 (업무 종류는 5월 이후 업무통계만 · 운송 방법 제외)</div>`;
    // 요약
    if (show('kpi') && live) h += `<div class="muted" style="font-size:12px;margin:-4px 0 8px">※ ${esc(rl)} : 진행 중인 기간이라 합계(수량)는 비교하지 않습니다 · 평균은 그대로 비교</div>`;
    if (show('kpi')) {
      const tgA = R.ev.filter(a => a.tg > 0), tgAvg = tgA.length ? tgA.reduce((s, a) => s + a.tg, 0) / tgA.length : null, att = R.att;
      h += `<div class="stkpis" data-stk="kpi">
        <div class="card kpi"><span>조립 수량 · ${esc(gl)}</span><b>${fN(R.q)}<small> 대</small></b>${R.ship || R.mq || R.ban ? `<i class="mfsplit">${R.ban ? '반조 ' + fN(R.ban) + ' · ' : ''}<span class="shipv">출고 ${fN(R.ship || 0)}</span> · <span class="mfgv">제조 ${fN(R.mq || 0)}</span></i>` : ''}${live ? `<em class="eq live">진행 중</em> <i>${P.q == null ? '' : pv.replace(' 대비', '') + ' 전체 ' + fN(P.q) + '대'}</i>` : dl(R.q, P.q, v => P.q ? (v / P.q * 100).toFixed(1) : fN(v), true, P.q ? '%' : '')}</div>
        <div class="card kpi"><span>일평균 환산수량</span><b>${f1(R.avg)}${tgAvg ? `<small> / 목표 ${f1(tgAvg)}</small>` : ''}</b>${dl(R.avg, P.avg, f1, true)}</div>
        <div class="card kpi"><span title="그 기간 평균이 목표의 달성 기준(%) 이상인 인원">목표 달성 인원</span><b>${R.hit == null ? '-' : Math.round(R.hit * 100)}<small>%</small></b>${R.tgN ? `<i>${R.tgN}명 중 ${R.hitN}명</i> ` : ''}${dl(R.hit == null ? null : R.hit * 100, P.hit == null ? null : P.hit * 100, v => v.toFixed(0), true, '%p')}</div>
        <div class="card kpi"><span>일평균 조립수량 <small style="font-weight:500">(1인)</small></span><b>${R.qpp == null ? '-' : (Math.round(R.qpp * 10) / 10).toFixed(1)}<small> 대</small></b>${dl(R.qpp, P.qpp, f1, true)}</div>
        <div class="card kpi"><span>근무 인원 (하루 평균)</span><b>${f1(R.ppd)}<small> 명</small></b><i>총원 ${R.head}명</i> ${dl(R.ppd, P.ppd, f1, null)}</div></div>`;
    }
    const cards = [];
    if (show('trend')) {
      const tm = V.trendM, vals = keys.map(k => tm === 'q' ? B[k].q : tm === 'avg' ? B[k].avg : B[k].ppd), tgs = R.ev.filter(a => a.tg > 0), tgv = tgs.length ? tgs.reduce((s, a) => s + a.tg, 0) / tgs.length : null;
      const nm = { q: '조립 수량', avg: '평균 환산', ppd: '근무 인원 (하루 평균)' }[tm];
      cards.push(stCard('trend', true, `<div class="sthd"><div><h3>${nm} 추이 · ${esc(gl)}</h3><div class="cap">${keys.length}개 ${STU.find(x => x[0] === u)[1]} · ${V.custom ? '' : '기준 기간 진하게 · '}막대에 마우스를 올리면 숫자${tm === 'q' && keys.some(k => B[k].mq) ? ' · <span class="mflg">■</span> 보라 = 제조' : ''}${keys.some(k => B[k].hist) ? ' · <span class="hilg">▭</span> 점선 = 월 마감 자료' : ''}</div></div><span class="sp"></span>
        <div class="seg sm2">${[['q', '수량'], ['avg', '평균 환산'], ['ppd', '근무 인원']].map(([k, t]) => `<button data-tm="${k}" class="${tm === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
        ${stBars(W, one ? 420 : 250, vals, labs, { hi: V.custom ? -1 : AK, dec: tm !== 'q', line: tm === 'avg' ? tgv : 0, all: one && keys.length <= 16, unit: tm === 'q' ? '대' : '', hist: keys.map(k => B[k].hist > 0), sub: null })}
        ${one ? `<table class="list sttbl"><thead><tr><th>기간</th><th class="num">조립 수량</th>${keys.some(k => B[k].mq) ? '<th class="num mfgv">제조</th>' : ''}<th class="num">평균 환산</th><th class="num">평가 인원</th><th class="num">근무 인원(하루)</th><th class="num">목표 달성</th></tr></thead><tbody>${keys.map((k, i) => `<tr><td>${labsL[i]}</td><td class="num">${fN(B[k].q)}</td>${keys.some(k2 => B[k2].mq) ? `<td class="num mfgv">${B[k].mq ? fN(B[k].mq) : ''}</td>` : ''}<td class="num">${f1(B[k].avg)}</td><td class="num">${B[k].ev.length}</td><td class="num">${f1(B[k].ppd)}</td><td class="num">${B[k].hit == null ? '-' : Math.round(B[k].hit * 100) + '%'}</td></tr>`).reverse().join('')}</tbody></table>` : ''}`));
    }
    if (show('cmp')) {
      const rows = gs.map(g => ({ g, v: R.byG[g].avg, t: R.byG[g].tg, n: R.byG[g].n, hc: R.byG[g].hc, d: R.byG[g].avg != null && P.byG[g].avg != null ? R.byG[g].avg - P.byG[g].avg : null })).sort((a, b) => (b.v == null ? -1 : b.v) - (a.v == null ? -1 : a.v));
      const cm = V.cmpM || 'avg', cmB = `<div class="seg sm2">${[['avg', '평균 환산'], ['q', '조립 수량'], ['mq', '제조'], ['ship', '출고']].map(([k, t]) => `<button data-cm="${k}" class="${cm === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
      if (cm !== 'avg') {                                                // v28.41 : 그룹별 수량 (조립 · 제조 · 출고)
        const nm = { q: '조립 수량', mq: '제조 수량', ship: '출고 수량' }[cm], qr = gs.map(g => { const x = R.byG[g], y = P.byG[g], noD = cm !== 'q' && !x.dl;
          return { g, v: noD ? null : x[cm] || 0, pd: !noD && x.nd ? (x[cm] || 0) / x.nd : null, part: cm !== 'q' && x.dl && x.hs, d: !live && !noD && y && (cm === 'q' || y.dl) ? (x[cm] || 0) - (y[cm] || 0) : null, hc: x.hc }; }).sort((a, b) => (b.v == null ? -1 : b.v) - (a.v == null ? -1 : a.v));
        cards.push(stCard('cmp', true, `<div class="sthd"><div><h3>그룹 비교 · ${esc(rl)} ${nm}</h3><div class="cap">막대 = 그룹 합계 · 오른쪽 = 합계 · 1인 하루 평균 · ${live ? '진행 중이라 합계는 비교 안 함' : '▲▼ ' + pv}${cm !== 'q' ? ' · 지난 달(업무통계 엑셀만 있는 달)은 ' + nm.replace(' 수량', '') + ' 자료 없음' : ''}</div></div><span class="sp"></span>${cmB}</div>${stQBars(W, qr, cm === 'q' ? '대' : '대')}`));
      } else
      cards.push(stCard('cmp', true, `<div class="sthd"><div><h3>그룹 비교 · ${esc(rl)} 평균 환산</h3><div class="cap">막대 = 그룹 평균 · 검은 선 = 그룹 목표 평균 · ▲▼ ${pv}</div></div><span class="sp"></span>${cmB}</div>${stHBars(W, rows)}
        ${one ? `<table class="list sttbl"><thead><tr><th>그룹</th><th class="num">평균 환산</th><th class="num">목표</th><th class="num">평가 인원</th><th class="num">조립 수량</th><th class="num">${pv.replace(' 대비', '')}</th></tr></thead><tbody>${rows.map(r => `<tr><td>${gdot(r.g)}</td><td class="num">${f1(r.v)}</td><td class="num">${f1(r.t)}</td><td class="num">${r.n}</td><td class="num">${fN(R.byG[r.g].q)}</td><td class="num">${r.d == null ? '-' : (r.d > 0 ? '▲' : r.d < 0 ? '▼' : '') + f1(Math.abs(r.d))}</td></tr>`).join('')}</tbody></table>` : ''}`));
    }
    if (show('flow')) {
      const cols = one ? Math.min(3, gs.length) : 3, sw = Math.floor(((wide ? W : W) - (cols - 1) * 10) / cols) - 24;
      cards.push(stCard('flow', true, `<div><h3>그룹별 평균 환산 흐름</h3><div class="cap">그룹마다 작은 그래프 · 가는 선 = 그룹 목표 · 오른쪽 숫자 = ${esc(rl)}</div></div>
        <div class="stsm" style="grid-template-columns:repeat(${cols},1fr)">${gs.map(g => { const vals = keys.map(k => B[k].byG[g].avg); return `<div class="stsmc"><div class="t">${gdot(g)}<small>${keys.length}칸</small><em>${f1(R.byG[g].avg)}</em></div>${stSpark(sw, one ? 120 : 64, vals, gcol(g), R.byG[g].tg, labsL)}</div>`; }).join('')}</div>`));
    }
    if (show('mix')) cards.push(stCard('mix', true, stMixHtml(V, m, W, labs, labsL, one)));
    if (show('dist')) {
      const ed = [0.6, 0.7, 0.8, 0.9, 1.0, 1.1], bins = [0, 0, 0, 0, 0, 0, 0], tp = R.ev.filter(a => a.c8 != null);
      tp.forEach(a => { let i = ed.findIndex(e => a.c8 < e); if (i < 0) i = 6; bins[i]++; });
      const hit = bins[5] + bins[6], pcT = n => tp.length ? Math.round(n / tp.length * 100) + '%' : '-';
      cards.push(stCard('dist', true, `<div><h3>목표 달성률 분포 · ${esc(gl)}</h3><div class="cap">${esc(rl)} · 사람 수 · 초록 = 100% 이상 · 목표가 있는 평가 인원 ${tp.length}명</div></div>
        <div class="stdw"><div class="stdsum"><div><span>목표 달성 (100% 이상)</span><b>${hit}<small> 명 / ${tp.length}명 · ${pcT(hit)}</small></b></div><div><span>90 ~ 99%</span><b>${bins[4]}<small> 명 · 조금만 더</small></b></div><div><span>80% 미만</span><b>${bins[0] + bins[1] + bins[2]}<small> 명 · ${pcT(bins[0] + bins[1] + bins[2])}</small></b></div></div>
        <div>${stHist(Math.max(420, W - 300), one ? 340 : 270, bins, ['~60%', '60~', '70~', '80~', '90~', '100~', '110%~'])}</div></div>`));
    }
    // v28.40 : 근태 · 연차 카드 뺌 (근태 = 근태표 · 연차 = 연차 관리) — 통계는 업무 데이터만
    if (show('rank')) cards.push(stCard('rank', true, stRankHtml(V, m, gl, rl, pv, one)));
    if (show('acc')) cards.push(stCard('acc', true, stAccHtml(V, m, W, labs, gl, rl, pv, dl, live)));
    h += cards.join('');                                                  // v28.40 : 카드는 한 줄에 하나씩 (전체 폭)
    box.innerHTML = h;
    $$('[data-tm]', box).forEach(b => (b.onclick = () => { V.trendM = b.dataset.tm; stDraw(); }));
    $$('[data-cm]', box).forEach(b => (b.onclick = () => { V.cmpM = b.dataset.cm; stDraw(); }));
    $$('[data-mg]', box).forEach(b => (b.onclick = () => { V.mixG = b.dataset.mg; V.mixItems = []; if (V.mixG === '기타시간' || !V.mixG) V.mixBy = 'm'; stDraw(); }));
    $$('[data-mi]', box).forEach(b => (b.onclick = () => { const k = b.dataset.mi, i = V.mixItems.indexOf(k); if (i < 0) { if (V.mixItems.length >= 6) return toast('항목은 6개까지 고를 수 있습니다'); V.mixItems.push(k); } else V.mixItems.splice(i, 1); stDraw(); }));
    $$('[data-mb]', box).forEach(b => (b.onclick = () => { V.mixBy = b.dataset.mb; stDraw(); }));
    $$('[data-rm]', box).forEach(b => (b.onclick = () => { V.rankM = b.dataset.rm; stDraw(); }));
    $$('[data-rg]', box).forEach(b => (b.onclick = () => { V.rankGone = !V.rankGone; stDraw(); }));
    $$('[data-acs]', box).forEach(b => (b.onclick = () => { const v = b.dataset.acs; if (!v) V.accSel = null; else { const [t, ...r] = v.split('|'), val = r.join('|'); V.accSel = V.accSel && V.accSel.t === t && V.accSel.v === val ? null : { t, v: val }; } stDraw(); }));   // v28.26
    $$('[data-acp]', box).forEach(b => (b.onclick = () => { V.accP = V.accP === b.dataset.acp ? null : b.dataset.acp; stDraw(); }));
    $$('[data-pu]', box).forEach(b => (b.onclick = () => { const u = ((V.data || {}).users || []).find(x => x.id === b.dataset.pu) || {}; personCard({ id: b.dataset.pu, name: u.name || b.textContent.trim(), group: u.grp || '', stat: () => stPerson(b.dataset.pu) }); }));
  }
  // ---- v28.26 : 사고 (월말데이터에 올린 사고 파일 · 월 단위)
  const ACC_K = ['오조립', '파손', '오발송', '미발송', '품질지적', '지시불이행'], ACC_C = ['#c83229', '#6b7280', '#b0801f', '#3f5a92', '#7d5cc7', '#334155'];   // v37.43 : 사고 메뉴와 같은 구분 색
  const accSt = i => `--k:${ACC_C[i]}${i === 5 ? ';--kp:68%' : ''}`;
  const ACC_W = [['메모리', /메모리|램|RAM|DIMM/i], ['CPU 쿨러', /쿨러|써멀|서멀|비닐/], ['그래픽카드', /그래픽|VGA|글카|RTX|GTX|라데온/i], ['SSD · 저장장치', /SSD|HDD|NVMe|M\.2|하드/i], ['파워', /파워|PSU|전원/i],
    ['메인보드 · 바이오스', /메인보드|보드|바이오스|BIOS/i], ['케이스 · 팬', /케이스|팬|RGB/i], ['윈도우 · OS', /윈도우|OS|정품|드라이버|인증/i], ['박스 · 구성품', /박스|구성품|설명서|부속|나사|케이블|브라켓/], ['배송 · 송장', /배송|송장|택배|퀵|주소|출고지/], ['파손 · 흠집', /파손|깨|스크래치|찍힘|휨|흠집|기스/]];
  function stAccData(V, m) {
    const D = V.data, u = V.unit, { keys, prevKeys } = m, K = new Set(keys), PK = new Set(prevKeys), AK = keys[keys.length - 1];
    const bk = ym => u === 'month' ? ym : u === 'quarter' ? qOf(ym) : ym.slice(0, 4);
    const rk = ym => { const k = bk(ym); return V.custom ? (K.has(k) ? 'R' : PK.has(k) ? 'P' : null) : (k === AK ? 'R' : PK.has(k) ? 'P' : null); };
    const byName = {}, rg = {}; (D.users || []).forEach(x => (byName[normName(x.name)] = x)); (D.roster || []).forEach(([n, g]) => (rg[normName(n)] = { g, n }));
    const names = Array.from(new Set(Object.keys(byName).concat(Object.keys(rg))));
    const alias = k => { const L = names.filter(x => x.length > k.length && x.startsWith(k) && /^\d+$/.test(x.slice(k.length))); return L.length === 1 ? L[0] : null; };
    const HG = { 생산: '라인', 영상: '제조' }, hg = {}; (D.hrm || []).forEach(r => (hg[r[0] + '|' + normName(r[1])] = String(r[2] || '').trim()));
    const G = STG(), out = [];
    (D.acc || []).forEach(([ym, name, row]) => {
      let k = normName(name); if (!byName[k] && !rg[k]) { const al = alias(k); if (al) k = al; }
      const us = byName[k], cur = rg[k], g0 = row && row.src === 'web' && row.grp ? row.grp : HG[hg[ym + '|' + normName(name)]] || hg[ym + '|' + normName(name)] || '';
      const grp = (G.includes(g0) && g0) || (cur && cur.g) || (us && us.grp) || g0, uid = us ? us.id : 'h:' + k, nm = us ? us.name : cur ? cur.n : name;
      if (grp === '팀장' || (V.grp.length && !V.grp.includes(grp))) return;
      const det = Array.isArray(row && row.내역) ? row.내역 : null, used = {};
      if (det) det.forEach(x => { const kd = ACC_K.includes(x[2]) ? x[2] : null; if (!kd) return; used[kd] = (used[kd] || 0) + 1; out.push({ ym, key: bk(ym), r: rk(ym), uid, name: nm, grp, kind: kd, d: x[0] || '', ord: x[1] || '', txt: x[3] || '', act: x[4] || '', det: 1 }); });
      ACC_K.forEach(kd => { const n = Math.max(0, (+(row || {})[kd] || 0) - (used[kd] || 0)); for (let i = 0; i < n; i++) out.push({ ym, key: bk(ym), r: rk(ym), uid, name: nm, grp, kind: kd, d: '', ord: '', txt: '', act: '', det: 0 }); });
    });
    out.pHas = (D.acc || []).some(r => rk(r[0]) === 'P');                  // 비교 기간에 사고 파일이 있었는지
    return out;
  }
  function stAccHtml(V, m, w, labs, gl, rl, pv, dl, live) {
    const D = V.data, { keys, R, P } = m, AK = keys.length - 1;
    if (V.unit === 'week') return `<div><h3>사고 · ${esc(gl)}</h3><div class="cap">사고는 달마다 올린 사고 파일이라 주 단위가 없습니다 · [월] · [분기] · [연간]에서 보세요</div></div>`;
    const A = stAccData(V, m), cmp = (a, b, f, unit) => !A.pHas ? `<i>${pv} - (비교할 사고 파일 없음)</i>` : dl(a, b, f, false, unit), RA = A.filter(x => x.r === 'R'), PA = A.filter(x => x.r === 'P'), sel = V.accSel || null;
    if (!(D.acc || []).length) return `<div><h3>사고 · ${esc(gl)}</h3><div class="cap">이 기간에 올린 사고 파일이 없습니다 · [사고] 메뉴에서 등록하면 여기에 나옵니다</div></div>`;
    const per = (n, q) => q > 0 ? n / q * 100 : null, f2x = v => v == null ? '-' : v.toFixed(2), pc = (n, t) => t ? Math.round(n / t * 100) + '%' : '-';   // v28.36 : 사고율 % = 사고 ÷ 조립수량(출고 · 반조 · 제조 제외)
    const ppl = {}; RA.forEach(x => { const p = ppl[x.uid] = ppl[x.uid] || { uid: x.uid, name: x.name, grp: x.grp, n: 0, k: {}, list: [] }; p.n++; p.k[x.kind] = (p.k[x.kind] || 0) + 1; p.list.push(x); });
    const qOfU = {}; (R.ps || []).forEach(a => (qOfU[a.u] = (qOfU[a.u] || 0) + (a.q || 0)));
    const P2 = Object.values(ppl).sort((a, b) => b.n - a.n || LC0(a.name, b.name));
    const kc = {}; RA.forEach(x => (kc[x.kind] = (kc[x.kind] || 0) + 1)); const top = ACC_K.slice().sort((a, b) => (kc[b] || 0) - (kc[a] || 0))[0];
    const noDet = RA.some(x => !x.det);
    // 최근 3달 (기준 기간 끝 달까지)
    const endYm = RA.length ? RA.map(x => x.ym).sort().pop() : (D.acc.map(r => r[0]).sort().pop() || ''), y3 = [0, 1, 2].map(i => { const [y, mm] = endYm.split('-').map(Number); const d = new Date(y, mm - 1 - i, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); });
    const in3 = A.filter(x => y3.includes(x.ym)), rep = uid => { const mk = {}; in3.filter(x => x.uid === uid).forEach(x => ((mk[x.kind] = mk[x.kind] || new Set()).add(x.ym))); return Object.values(mk).some(s => s.size >= 2); };
    let h = `<div><h3>사고 · ${esc(gl)}</h3><div class="cap">${esc(rl)} · 월말데이터에 올린 사고 파일 + [사고] 메뉴 웹 등록 · 그룹 = 그 달 업무통계의 그룹 (웹 등록은 등록 때 그룹)${D.accScope === 'mg' ? ' · <b>담당 그룹 사고만 보입니다</b>' : ''}${noDet ? ' · <b>내용 · 처리는 사고 파일을 다시 올린 달부터 보입니다</b>' : ''}</div></div>`;
    h += `<div class="stkpis" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">
      <div class="card kpi"><span>사고 건수</span><b>${RA.length}<small> 건</small></b>${live ? '<em class="eq live">진행 중</em> <i>사고 파일을 올린 만큼만</i>' : cmp(RA.length, PA.length, fN, '건')}</div>
      <div class="card kpi"><span title="사고 건수 ÷ 조립수량 (출고 · 반조 · 제조 제외)">사고율</span><b>${live && !RA.length ? '-' : f2x(per(RA.length, R.q))}<small> %</small></b><i>조립 ${fN(Math.round(R.q || 0))}대 중 ${RA.length}건</i> ${live ? '<i>· 진행 중이라 비교 안 함</i>' : cmp(per(RA.length, R.q), per(PA.length, P.q), f2x, '%p')}</div>
      <div class="card kpi"><span>사고 난 인원</span><b>${P2.length}<small> 명 / ${R.head || 0}명</small></b><i>2건 이상 ${P2.filter(p => p.n >= 2).length}명 · 반복 ${P2.filter(p => rep(p.uid)).length}명</i></div>
      <div class="card kpi"><span>많은 종류 1 ~ 3위</span>${(() => { const L = ACC_K.filter(k => kc[k]).sort((a, b) => kc[b] - kc[a]); if (!L.length) return '<b>-</b>';   // v28.37 : 같은 건수 = 같은 순위
        const rk = L.map((k, i) => 1 + L.filter(z => kc[z] > kc[k]).length), top3 = L.filter((k, i) => rk[i] <= 3);
        return `<div class="acctop">${top3.map(k => { const r = rk[L.indexOf(k)], tie = rk.filter(x => x === r).length > 1; return `<div class="r${r}"><span class="n">${tie ? '공동 ' : ''}${r}위</span><i class="kb" style="${accSt(ACC_K.indexOf(k))}"></i><b>${esc(k)}</b><em><b>${kc[k]}</b>건 · ${pc(kc[k], RA.length)}</em></div>`; }).join('')}</div>`; })()}</div></div>`;
    // 달별 추이 · 그룹별
    const rows = keys.map(k => { const o = {}; A.filter(x => x.key === k).forEach(x => (o[x.kind] = (o[x.kind] || 0) + 1)); return o; });
    const ww = Math.floor((w - 20) / 2);
    const G = STG(), gq = {}; (R.ps || []).forEach(a => (gq[a.grp] = (gq[a.grp] || 0) + (a.q || 0)));
    const gr = G.map(g => ({ g, n: RA.filter(x => x.grp === g).length, q: gq[g] || 0 })).filter(x => x.n || x.q), gmx = Math.max(0.01, ...gr.map(x => per(x.n, x.q) || 0));
    const bar = (lab, v, mx, txt, attr, col, on) => `<div class="accb${on ? ' on' : ''}" ${attr}><span>${lab}</span><span class="t"><i class="kb" style="width:${mx ? Math.max(v ? 2 : 0, v / mx * 100) : 0}%;--k:${col}"></i></span><em>${txt}</em></div>`;
    const kbar = (k, i) => { const v = kc[k] || 0; return `<div class="accb big${sel && sel.t === 'kind' && sel.v === k ? ' on' : ''}" data-acs="kind|${k}"><span><b>${k}</b></span><span class="t"><i class="kb" style="width:${RA.length ? v / RA.length * 100 : 0}%;${accSt(i)}"></i></span><em><b>${v}</b>건 <small>${pc(v, RA.length)}</small></em></div>`; };
    const few = x => x.q > 0 && x.q < 300;
    h += `<div class="stat2 accsp"><div><div class="sub">${esc(rl)} 종류별 <small>건수 · 전체 사고 중 비율 · 누르면 내역</small></div><div class="accbars">${ACC_K.map(kbar).join('')}</div></div>
      <div><div class="sub">그룹별 <small>건수 · 전체 사고 중 비율 · 회색 = 사고율 (조립 대비) · 누르면 내역</small></div><div class="accbars">${gr.filter(x => x.n).sort((a, b) => b.n - a.n).map(x => `<div class="accb big gw${sel && sel.t === 'grp' && sel.v === x.g ? ' on' : ''}" data-acs="grp|${esc(x.g)}"><span><b>${esc(x.g)}</b></span><span class="t"><i class="kb" style="width:${RA.length ? x.n / RA.length * 100 : 0}%;--k:${gcol(x.g)}"></i></span><em><b>${x.n}</b>건 <small>${pc(x.n, RA.length)}</small> <small class="ar">· 사고율 ${f2x(per(x.n, x.q))}%</small>${few(x) && x.n ? ' <span class="accfew" title="조립 대수가 적어 1~2건만 나도 사고율이 크게 나옵니다">조립 적음</span>' : ''}</em></div>`).join('') || '<div class="muted">없음</div>'}</div>${gr.some(x => !x.n) ? `<div class="muted" style="font-size:12px;margin-top:8px">사고 없음 : ${gr.filter(x => !x.n).map(x => esc(x.g)).join(' · ')}</div>` : ''}</div></div>`;
    // 흐름 : 한 줄 = 한 칸 (가로 막대 · 칸 안 숫자 · 고른 칸 강조) — 자료 없는 앞쪽 칸은 뺌
    { const tot = r => ACC_K.reduce((a, k) => a + (r[k] || 0), 0), f0 = rows.findIndex(r => tot(r) > 0), idx = f0 < 0 ? [] : keys.map((k, i) => i).filter(i => i >= f0), mx = Math.max(1, ...idx.map(i => tot(rows[i]))), on = V.custom ? -1 : AK;
      h += `<div class="accflow"><div class="sub">흐름 (${esc(idx.length ? labs[idx[0]] + ' ~ ' + labs[idx[idx.length - 1]] : '-')}) <small>막대 길이 = 건수 · 칸 숫자 = 종류별 건수${on >= 0 ? ' · 고른 ' + (V.unit === 'month' ? '달' : '기간') + ' 강조' : ''} · 마우스를 올리면 자세히</small></div>
        <div class="leg accleg">${ACC_K.map((k, i) => `<span><i class="kb" style="${accSt(i)}"></i>${k}</span>`).join('')}</div>
        ${idx.map((i, j) => { const r = rows[i], t = tot(r), pv = j ? tot(rows[idx[j - 1]]) : null, d = pv == null ? null : t - pv, tip = ACC_K.filter(k => r[k]).map(k => k + ' ' + r[k]).join(' · ');
          return `<div class="accm${i === on ? ' on' : ''}" title="${esc(labs[i])} ${t}건${tip ? ' — ' + esc(tip) : ''}"><span class="l">${esc(labs[i])}</span><span class="t"><span style="width:${t / mx * 100}%">${ACC_K.map((k, ci) => r[k] ? `<i class="kb" style="width:${r[k] / t * 100}%;${accSt(ci)}">${r[k] / mx >= 0.025 ? r[k] : ''}</i>` : '').join('')}</span></span><em><b>${t}</b>건${d == null || !d ? (d === 0 ? ' <small>－0</small>' : '') : ` <small class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</small>`}</em></div>`; }).join('') || '<div class="muted">사고 파일이 없습니다</div>'}</div>`; }
    // 원인 단어 · 처리 방법 (1건 이하 = 기타)
    const group = (fnOf) => { const c = {}; RA.filter(x => x.det).forEach(x => fnOf(x).forEach(v => (c[v] = c[v] || []).push(x))); const L = Object.entries(c).filter(([k, v]) => k !== '기타' && v.length > 1).sort((a, b) => b[1].length - a[1].length);
      const etc = Object.entries(c).filter(([k, v]) => k === '기타' || v.length <= 1).flatMap(([, v]) => v); const seen = new Set(), etcU = etc.filter(x => !seen.has(x) && seen.add(x)); if (etcU.length) L.push(['기타', etcU]); return L; };
    const kw = group(x => { const t = x.txt || ''; const hit = ACC_W.filter(([, re]) => re.test(t)).map(([n]) => n); return hit.length ? hit : ['기타']; });
    const act = group(x => [String(x.act || '').trim() || '(적지 않음)']);
    const kmx = Math.max(1, ...kw.map(x => x[1].length)), amx = Math.max(1, ...act.map(x => x[1].length));
    h += `<div class="stat2"><div><div class="sub">원인 단어 (사고 내용) · 1건뿐인 것은 기타 · 누르면 내역</div><div class="accbars">${kw.map(([k, v]) => bar(esc(k), v.length, kmx, `<b>${v.length}</b>건`, `data-acs="kw|${esc(k)}"`, '#c2410c', sel && sel.t === 'kw' && sel.v === k)).join('') || '<div class="muted">내용이 있는 사고가 없습니다</div>'}</div></div>
      <div><div class="sub">처리 방법 · 1건뿐인 것은 기타 · 누르면 내역</div><div class="accbars">${act.map(([k, v]) => bar(esc(k), v.length, amx, `<b>${v.length}</b>건`, `data-acs="act|${esc(k)}"`, '#1f3f74', sel && sel.t === 'act' && sel.v === k)).join('') || '<div class="muted">처리 내용이 있는 사고가 없습니다</div>'}</div></div></div>`;
    const detT = list => `<div class="tw"><table class="list acct"><thead><tr><th>출고일</th><th>이름</th><th>그룹</th><th class="l">구분</th><th>주문번호</th><th>내용</th><th>처리</th></tr></thead><tbody>${list.slice(0, 300).map(x => `<tr><td>${esc(x.d ? x.d.slice(5).replace('-', '/') : (+x.ym.slice(5)) + '월')}</td><td>${esc(x.name)}</td><td>${esc(x.grp)}</td><td><span class="acck soft" style="--k:${ACC_C[ACC_K.indexOf(x.kind)]}">${esc(x.kind)}</span></td><td class="muted">${esc(x.ord)}</td><td>${x.det ? esc(x.txt) : '<span class="muted">내용 없음 (예전에 올린 파일)</span>'}</td><td>${esc(x.act)}</td></tr>`).join('')}</tbody></table></div>`;
    if (sel) { const L = sel.t === 'grp' ? RA.filter(x => x.grp === sel.v) : sel.t === 'kind' ? RA.filter(x => x.kind === sel.v) : ((sel.t === 'kw' ? kw : act).find(([k]) => k === sel.v) || [, []])[1];
      h += `<div class="accdet"><div class="sub"><b>${esc(sel.v)}</b> 내역 ${L.length}건 <button class="sm" data-acs="">닫기</button></div>${detT(L.slice().sort((a, b) => LC0(b.d, a.d)))}</div>`; }
    // 사람별
    h += `<div class="sub" style="margin-top:14px">사람별 사고 · 건수 많은 순 · 줄을 누르면 내역 · <span class="accrep">반복</span> = 같은 종류가 최근 3달(${y3.slice().reverse().map(y => +y.slice(5) + '월').join('·')}) 안에 두 달 이상</div>
      <div class="tw"><table class="list acct"><thead><tr><th>이름</th><th>그룹</th><th class="num">건수</th><th>종류</th><th class="num">조립수량</th><th class="num">사고율</th><th class="num">최근 3달</th></tr></thead><tbody>
      ${P2.map(p => { const q = qOfU[p.uid] || 0, op = V.accP === p.uid; return `<tr class="click${op ? ' on' : ''}" data-acp="${esc(p.uid)}"><td><b>${esc(p.name)}</b>${rep(p.uid) ? ' <span class="accrep">반복</span>' : ''}</td><td>${esc(p.grp)}</td><td class="num"><b>${p.n}</b></td>
        <td>${ACC_K.filter(k => p.k[k]).map(k => `<span class="acck soft" style="--k:${ACC_C[ACC_K.indexOf(k)]}">${k} ${p.k[k]}</span>`).join('')}</td><td class="num">${q ? fN(q) : '-'}</td><td class="num">${q ? f2x(per(p.n, q)) + '%' : '-'}</td><td class="num">${in3.filter(x => x.uid === p.uid).length}건</td></tr>
        ${op ? `<tr class="accsub"><td colspan="7">${detT(p.list.slice().sort((a, b) => LC0(b.d, a.d)))}</td></tr>` : ''}`; }).join('') || '<tr><td colspan="7" class="muted" style="padding:16px">이 기간에 사고가 없습니다</td></tr>'}
      </tbody></table></div>`;
    return h;
  }
  const stLv = a => { if (a.c8 == null) return ''; const p = Math.round(a.c8 * 1000) / 10, g = goalOf(Object.keys(a.yms || {}).sort().pop()); return p >= g.ok ? 'sr-hi' : p >= g.warn ? 'sr-md' : 'sr-lo'; };   // v37.43
  const LC0 = (a, b) => String(a || '').localeCompare(String(b || ''), 'ko');
  function stMixHtml(V, m, w, labs, labsL, one) {
    const { R, B, keys, gs } = m, MG = stMixGroups(), g0 = V.mixG, by = g0 && g0 !== '기타시간' ? V.mixBy : 'm';
    const chips = `<div class="stmg"><button class="stch ${g0 ? '' : 'on'}" data-mg="">전체 묶음</button>${MG.map(x => `<button class="stch ${g0 === x.n ? 'on' : ''}" data-mg="${esc(x.n)}">${esc(x.n)}</button>`).join('')}<button class="stch ${g0 === '기타시간' ? 'on' : ''}" data-mg="기타시간">기타시간</button></div>`;
    let keysM, cols, val, unitT;
    if (!g0) { keysM = stMixTop(); unitT = '환산 시간(분) 기준 · 조립 구분 · 운송 방법 제외';
      val = src => { const o = {}; MG.forEach(x => (o[x.n] = x.cols.reduce((s, c) => s + (src.rmin[c] || 0), 0))); o['기타시간'] = C.OTHER.reduce((s, [k]) => s + (src.ot[k] || 0), 0); return o; }; }
    else if (g0 === '기타시간') { keysM = C.OTHER.map(x => x[1]); unitT = '분 기준'; val = src => { const o = {}; C.OTHER.forEach(([k, n]) => (o[n] = src.ot[k] || 0)); return o; }; }
    else { const G = MG.find(x => x.n === g0); keysM = G.cols.map(colLab); unitT = by === 'n' ? '건수 기준 (조립 구분은 대수)' : '환산 시간(분) 기준';
      val = src => { const o = {}; G.cols.forEach(c => (o[colLab(c)] = by === 'n' ? (src.r10[c] || 0) : (src.rmin[c] || 0))); return o; }; }
    cols = mixCols(keysM);
    const rows = (gs.length > 1 ? [{ g: '전체', v: val(R) }] : []).concat(gs.filter(g => V.grp.length || R.byG[g].q > 0 || Object.keys(R.byG[g].ot).length).map(g => ({ g, v: val(R.byG[g]) })));
    const byBtns = g0 && g0 !== '기타시간' ? `<div class="seg sm2">${[['n', '건수'], ['m', '환산 시간']].map(([k, t]) => `<button data-mb="${k}" class="${by === k ? 'on' : ''}">${t}</button>`).join('')}</div>` : '';
    let trend = '';
    if (g0) {
      const its = keysM, sel = V.mixItems.filter(x => its.includes(x));
      trend = `<div class="stmi"><span class="muted" style="font-size:12px">항목을 고르면 추이 표시 (6개까지)</span>${its.map((k, i) => `<button class="stch ${sel.includes(k) ? 'on' : ''}" data-mi="${esc(k)}"><i style="background:${cols[i]}"></i>${esc(k)}</button>`).join('')}</div>`;
      if (sel.length) trend += stLines(w, one ? 300 : 200, sel.map(k => ({ n: k, c: cols[its.indexOf(k)], v: keys.map(kk => { const x = val(B[kk])[k]; return B[kk].n ? x : null; }) })), labs);
    }
    const tot = val(R), sum = keysM.reduce((s, k) => s + (tot[k] || 0), 0);
    return `<div class="sthd"><div><h3>업무 종류 비중${g0 ? ' · ' + esc(g0) : ''}</h3><div class="cap">${esc(V.custom ? '고른 기간' : stLab(V.unit, keys[keys.length - 1]))} · ${unitT}</div></div><span class="sp"></span>${byBtns}</div>${chips}
      <div class="leg">${keysM.map((k, i) => `<span><i style="background:${cols[i]}"></i>${esc(k)}</span>`).join('')}</div>${stMix(w, rows, keysM, cols)}${trend}
      ${one ? `<table class="list sttbl"><thead><tr><th>항목</th><th class="num">${by === 'n' ? '건수' : '분'}</th><th class="num">비중</th></tr></thead><tbody>${keysM.map(k => `<tr><td>${esc(k)}</td><td class="num">${fN(tot[k])}</td><td class="num">${sum ? (tot[k] / sum * 100).toFixed(1) + '%' : '-'}</td></tr>`).join('')}</tbody></table>` : ''}`;
  }
  // v36.88 : 통계의 근무일도 공식 야근을 더한 소수로 (평균이 나누는 일수와 같음 · 월 마감 자료만 있는 달은 야근 기록이 없어 그대로)
  const stWd = a => { const mn = Math.max(0, (a.av || 0) - (a.zh || 0)); return `<td class="num"${mn ? ` title="평일 · 토요 ${wdN(a.n)}일 · 공식 야근 ${wdN(mn / 510)}일 (${mn}분)"` : ''}>${wdN(a.n + mn / 510)}</td>`; };
  function stRankHtml(V, m, gl, rl, pv, one) {
    const { R, P, minD } = m, md = V.rankM, n = one ? 30 : 10;
    // v28.39 : 퇴사자(지금 명단에 없는 사람)는 순위에서 뺌 · [퇴사자 보기]로 따로 · 합계 · 평균에는 그대로
    const RN = new Set((V.data.roster || []).map(x => normName(x[0]))), UN = {}; (V.data.users || []).forEach(u => (UN[u.id] = normName(u.name)));
    const gone = a => RN.size > 0 && !RN.has(String(a.u).startsWith('h:') ? String(a.u).slice(2) : (UN[a.u] || normName(a.name)));
    const goneL = R.ev.filter(a => a.n >= minD && gone(a)), showG = !!V.rankGone;
    const ok = R.ev.filter(a => a.n >= minD && (showG || !gone(a))), pm = {}; P.ev.filter(a => a.n >= minD).forEach(a => (pm[a.u] = a));
    let rows, head;
    if (md === 'top' || md === 'bottom') {
      rows = ok.slice().sort((a, b) => md === 'top' ? b.f7 - a.f7 : a.f7 - b.f7).slice(0, n);
      const anyM = rows.some(a => a.mq), pl0 = pv.replace(' 대비', '');      // v28.14 : 칸 추가 · 이름 누르면 개인 상세
      head = `<th>순위</th><th>이름</th><th>그룹</th><th class="num">일평균 환산</th><th class="num">목표</th><th class="num">달성률</th><th class="num">일평균 조립</th><th class="num">조립 수량</th>${anyM ? '<th class="num mfgv">제조</th>' : ''}<th class="num">근무일</th><th class="num">${esc(pl0)} 대비</th>`;
      rows = rows.map((a, i) => { const p0 = pm[a.u], d = p0 ? a.f7 - p0.f7 : null;
        return `<tr><td><span class="rk ${i < 3 && md === 'top' ? 't t' + (i + 1) : ''}">${i + 1}</span></td><td><b class="stpu" data-pu="${esc(a.u)}" title="눌러서 개인 상세">${esc(a.name)}</b>${a.hist ? ' <span class="hmk" title="월 마감 자료">월</span>' : ''}${showG && gone(a) ? ' <span class="hmk gone" title="지금 조립팀 명단에 없음 (퇴사 · 부서 이동)">팀 외</span>' : ''}</td><td>${gdot(a.grp)}</td><td class="num"><b>${f1(a.f7)}</b></td>
          <td class="num">${a.tg ? f1(a.tg) : '-'}</td><td class="num ${stLv(a)}">${a.c8 == null ? '-' : Math.round(a.c8 * 100) + '%'}</td><td class="num">${a.q > 0 && a.n ? f1(a.q / a.n) : '-'}</td><td class="num">${a.q ? fN(a.q) : '-'}</td>${anyM ? `<td class="num mfgv">${a.mq || ''}</td>` : ''}${stWd(a)}
          <td class="num">${d == null ? '<span class="muted">-</span>' : Math.abs(d) < 0.05 ? '<span class="muted">－</span>' : `<span class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'}${f1(Math.abs(d))}</span>`}</td></tr>`; });
    } else {
      const both = ok.filter(a => pm[a.u]).map(a => ({ a, p: pm[a.u], d: a.f7 - pm[a.u].f7 }));
      rows = both.sort((x, y) => md === 'up' ? y.d - x.d : x.d - y.d).filter(x => md === 'up' ? x.d > 0 : x.d < 0).slice(0, n);
      const pl = pv.replace(' 대비', '');
      head = `<th>순위</th><th>이름</th><th>그룹</th><th class="num">${esc(pl)}</th><th class="num">${esc(V.custom ? '고른 기간' : rl)}</th><th class="num">변화</th>`;
      rows = rows.map((x, i) => `<tr><td><span class="rk">${i + 1}</span></td><td><b class="stpu" data-pu="${esc(x.a.u)}" title="눌러서 개인 상세">${esc(x.a.name)}</b></td><td>${gdot(x.a.grp)}</td><td class="num">${f1(x.p.f7)}</td><td class="num">${f1(x.a.f7)}</td><td class="num"><b class="${x.d > 0 ? 'up' : 'dn'}">${x.d > 0 ? '▲' : '▼'} ${f1(Math.abs(x.d))}</b> <span class="muted">(${x.d > 0 ? '+' : '−'}${x.p.f7 ? Math.abs(x.d / x.p.f7 * 100).toFixed(0) : '-'}%)</span></td></tr>`);
    }
    return `<div class="sthd"><div><h3>인원별 순위 · ${esc(gl)}</h3><div class="cap">${esc(rl)} 일평균 환산 · 근무일 ${minD}일 이상인 사람만 · 이름을 누르면 개인 상세${md === 'up' || md === 'down' ? ' · ' + pv + ' (두 기간 모두 ' + minD + '일 이상)' : ''}${goneL.length ? ` · 지금 팀에 없는 ${goneL.length}명(퇴사 · 부서 이동) ${showG ? '포함' : '빠짐'} <button class="sm" data-rg>${showG ? '빼고 보기' : '같이 보기'}</button>` : ''}</div></div><span class="sp"></span>
      <div class="seg sm2">${[['top', '상위'], ['bottom', '하위'], ['up', '많이 오른 사람'], ['down', '많이 내린 사람']].map(([k, t]) => `<button data-rm="${k}" class="${md === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <div style="overflow-x:auto"><table class="list strank" style="min-width:${md === 'top' || md === 'bottom' ? 760 : 0}px"><thead><tr>${head}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="11" class="muted" style="padding:18px">해당하는 사람이 없습니다</td></tr>`}</tbody></table></div>`;
  }
  // v28.14 : 개인 상세 — 받아 둔 통계 자료로 달마다 (날짜별 입력 + 월 마감 자료)
  function stPerson(uid) {
    const V = stState(), D = V.data; if (!D) return;
    const all = stAgg(D, ym => ym); stMonthly(D, ym => ym, all);
    const L = Object.values(all), me = L.filter(a => a.u === uid).sort((a, b) => a.key < b.key ? -1 : 1); if (!me.length) return toast('이 사람의 자료가 없습니다', true);
    const last = me[me.length - 1], minD = 5;
    const rk = a => { const G = L.filter(x => x.key === a.key && x.grp === a.grp && x.n >= minD && x.f7 > 0 && x.grp !== '팀장').sort((x, y) => y.f7 - x.f7); const i = G.findIndex(x => x.u === uid); return i < 0 ? null : [i + 1, G.length]; };
    const labs = me.map(a => (+a.key.slice(5)) + '월');
    const att = {}; (D.att || []).filter(r => normName(r[0]) === normName(last.name)).forEach(r => { const k = stDateKey('month', r[1], D.periods) || r[1].slice(0, 7); att[k] = att[k] || {}; att[k][r[2]] = (att[k][r[2]] || 0) + 1; });
    const M = C.minsMap(minsYm(last.key)), CTk = catsYm(last.key), gk = c => (C.GROUPS[grpIdx(c, CTk)] || [''])[0];
    const mix = {}; let mt = 0; Object.entries(last.r10 || {}).forEach(([c, v]) => { const x = C.COL[c]; if (!x || x.kind === 'type' || x.kind === 'ship') return; const g = gk(c), m = v * (M[c] || 0); mix[g] = (mix[g] || 0) + m; mt += m; });
    const MK = stMixTop(), MCL = mixCols(MK), mcOf = g => MCL[MK.indexOf(g)] || '#b8c0cd';
    const mixH = mt ? `<div class="pmix">${Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([g, m], i) => `<i style="flex:${m};background:${mcOf(g)}" title="${esc(g)} ${Math.round(m / mt * 100)}%"></i>`).join('')}</div>
        <div class="pmixl">${Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([g, m], i) => `<span><b style="background:${mcOf(g)}"></b>${esc(g)} ${Math.round(m / mt * 100)}%</span>`).join('')}</div>` : '<div class="muted" style="font-size:12px">업무 종류 자료 없음 (1~4월 예전 양식은 없음)</div>';
    const r0 = rk(last);
    modal(`<div class="dhd"><div><h3>${esc(last.name)} <span class="muted" style="font-size:14px;font-weight:600">${gdot(last.grp)}${last.title ? ' · ' + esc(last.title) : ''}</span></h3>
        <span class="muted">${esc(labs[labs.length - 1])} 기준 · 일평균 환산 <b>${f1(last.f7)}</b>${last.tg ? ' / 목표 ' + f1(last.tg) : ''}${r0 ? ' · 그룹 안 ' + r0[0] + '위 / ' + r0[1] + '명' : ''}</span></div><button data-n>닫기</button></div>
      <div class="pgrid"><div><div class="sub">일평균 환산 (선 = 목표)</div>${stBars(420, 190, me.map(a => a.f7 || null), labs, { hi: me.length - 1, dec: true, line: last.tg || 0, all: me.length <= 12, hist: me.map(a => !!a.hist) })}</div>
        <div><div class="sub">조립 수량 (대)</div>${stBars(420, 190, me.map(a => a.q || null), labs, { hi: me.length - 1, all: me.length <= 12, unit: '대', hist: me.map(a => !!a.hist), sub: null })}</div></div>
      <div class="sub" style="margin-top:6px">업무 종류 비중 · ${esc(labs[labs.length - 1])} (환산 시간 기준 · 조립 구분 · 운송 제외)</div>${mixH}
      <div style="max-height:34vh;overflow:auto;margin-top:12px;border:1px solid var(--line);border-radius:10px"><table class="list sttbl"><thead><tr><th>달</th><th class="num">일평균 환산</th><th class="num">목표</th><th class="num">달성률</th><th class="num">일평균 조립</th><th class="num">조립 수량</th><th class="num">근무일</th><th class="num">그룹 안 순위</th><th>근태</th></tr></thead><tbody>
        ${me.slice().reverse().map(a => { const r = rk(a), t = att[a.key] || {}; return `<tr><td>${esc((+a.key.slice(5)) + '월')}${a.hist ? ' <span class="hmk" title="월 마감 자료">월</span>' : ''}</td><td class="num"><b>${f1(a.f7)}</b></td><td class="num">${a.tg ? f1(a.tg) : '-'}</td><td class="num ${stLv(a)}">${a.c8 == null ? '-' : Math.round(a.c8 * 100) + '%'}</td>
          <td class="num">${a.q > 0 && a.n ? f1(a.q / a.n) : '-'}</td><td class="num">${a.q ? fN(a.q) : '-'}${a.mq ? ` <small class="mfgv">제조 ${a.mq}</small>` : ''}</td>${stWd(a)}<td class="num">${r ? r[0] + ' / ' + r[1] : '-'}</td><td class="muted">${Object.entries(t).map(([k, v]) => k + ' ' + v).join(' · ') || '-'}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="muted" style="font-size:12px;margin-top:8px">"월" 표시 = 월 마감 자료(월말데이터에 올린 업무통계) · 그룹 안 순위 = 같은 그룹 · 근무일 ${minD}일 이상 · 보이는 달 = 지금 통계 화면이 불러온 기간</div>`,
      (bg, close) => { $('[data-n]', bg).onclick = close; }, 'wide');
  }
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__st = { stAgg, stModel, stKeys, stRange, stState, minsYm };   // 시험용 (로컬에서만)
  window.addEventListener('resize', () => { clearTimeout(S._str); S._str = setTimeout(() => { if (S.view === 'stats') stDraw(); }, 200); });
