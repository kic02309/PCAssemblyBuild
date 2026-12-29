/* =========================================================
 * 연차·토요근무 계산 코어 (화면·엑셀 공용, Node 시험 가능)
 *  - 달력 칸 채우기 (원본 매크로 Only_Leave_Update_Fixed / FillVacationNames 와 같은 규칙)
 *  - 토요근무 자동 배정 (원본 매크로 M_SatDuty 규칙 그대로 이식)
 *  - 원본과 같은 양식의 엑셀 만들기 / 원본 엑셀 읽기
 * ========================================================= */
(function (root) {
  'use strict';
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const toD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, k) => { const d = toD(s); d.setDate(d.getDate() + k); return ymd(d); };
  const dow = s => toD(s).getDay();                                   // 0=일 … 6=토
  const diffDays = (a, b) => Math.round((toD(b) - toD(a)) / 86400000);
  const serial = s => { const [y, m, d] = s.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000); };
  const fromSerial = n => { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
  const ymOf = s => s.slice(0, 7);
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const mdLabel = s => (+s.slice(5, 7)) + '월' + (+s.slice(8, 10)) + '일';
  const ko = (a, b) => a < b ? -1 : a > b ? 1 : 0;                   // 엑셀 정렬과 같은 글자 순서
  const WEEK_COLORS = ['#c6deb5', '#b4c7e7', '#f8cbad', '#ffe699', '#d9d9d9'];   // 1~5주 (원본 조건부서식 색)

  // ---------------------------------------------------------------- 달력
  function monthFirst(ym) { return ym + '-01'; }
  function monthLast(ym) { const d = toD(ym + '-01'); d.setMonth(d.getMonth() + 1); d.setDate(0); return ymd(d); }
  // 엑셀 달력 5주 (일요일 시작) : 원본 수식과 같이 첫 주는 그 달 날짜만, 2주차부터는 다음 달로 이어짐
  function excelBlocks(ym) {
    const f = monthFirst(ym), sun0 = addDays(f, -dow(f)), out = [];
    for (let b = 0; b < 5; b++) {
      const sun = addDays(sun0, 7 * b), days = [];
      for (let i = 1; i <= 6; i++) { const d = addDays(sun, i); days.push(b > 0 || d >= f ? d : null); }
      out.push({ sun, days });                                         // days[0..5] = 월~토
    }
    return out;
  }
  // 화면 달력 : 그 달이 들어가는 모든 주 (월~토)
  function screenWeeks(ym) {
    const f = monthFirst(ym), l = monthLast(ym), out = [];
    let sun = addDays(f, -dow(f));
    while (sun <= l) { const days = []; for (let i = 1; i <= 6; i++) days.push(addDays(sun, i)); out.push(days); sun = addDays(sun, 7); }
    return out;
  }
  // 엑셀 토요근무 표의 토요일 5칸 (마지막 칸은 다음 달일 수 있음)
  function tableSaturdays(ym) { return excelBlocks(ym).map(b => b.days[5]).filter(Boolean); }
  // 그 달에 들어 있는 토요일 (화면·배정 기본값)
  function monthSaturdays(ym) { return tableSaturdays(ym).filter(d => ymOf(d) === ym); }

  function holidayMap(kv) { const m = {}; ((kv && kv.holidays) || []).forEach(h => { if (h && h.d) m[h.d] = h.n || '공휴일'; }); return m; }
  const isWork = (d, H) => { const w = dow(d); return w >= 1 && w <= 5 && !H[d]; };

  // 연차 일수 (기간 안 평일, 공휴일 제외, 반차 0.5)
  function leaveDays(l, H, from, to) {
    let a = l.d1 > (from || l.d1) ? l.d1 : (from || l.d1), b = l.d2 < (to || l.d2) ? l.d2 : (to || l.d2), n = 0;
    for (let d = a; d <= b; d = addDays(d, 1)) if (isWork(d, H)) n++;
    return l.h ? n * 0.5 : n;
  }
  // v28.21 : 사유로 경조휴가 구분 (출산 · 결혼 · 사망 · 조사 등) = 연차 일수에서 뺌
  function leaveKind(l) { if (l && l.st === '대체') return '대체'; const r = (l && (l.r != null ? l.r : l.reason)) || ''; if(r==='대체주휴일')return '대체'; if(r==='유계결근')return '유계결근'; const c=l&&(l.k!=null?l.k:l.category); if(c!=null)return c==='병가'?'병가':c==='경조사'?'경조':''; return /병가/.test(r) ? '병가' : /출산|결혼|사망|장례|부고|조문|조사|경조/.test(r) ? '경조' : ''; }   // v28.24 : 병가 (연차 일수 제외)   // 출산 · 결혼 · 조사 = 경조휴가
  function dispName(name, l) { const k = leaveKind(l); return name + (l.t ? '(훈)' : '') + (k ? '(' + k + ')' : '') + (l.h ? '(' + l.h + ')' : ''); }

  // 자료 묶음 → 빠른 조회용
  function index(data) {
    const S = {}; (data.staff || []).forEach(s => (S[s.id] = s));
    const H = holidayMap(data.kv);
    const byDate = {};                                                 // 날짜 → 연차 목록
    (data.leaves || []).forEach(l => {
      if (l.st === '대체') return;                                     // v28.32 : 토요 대체된 연차 = 대체휴무 칸(토요근무)으로만 보임
      for (let d = l.d1; d <= l.d2; d = addDays(d, 1)) if (isWork(d, H)) (byDate[d] = byDate[d] || []).push(l);
    });
    const duty = {}, alt = {};                                         // 토요일 → 명단, 대체휴무일 → 목록
    (data.duty || []).slice().sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.o - b.o).forEach(u => {
      (duty[u.d] = duty[u.d] || []).push(u);
      if (u.a) (alt[u.a] = alt[u.a] || []).push(u);
    });
    // v28.5 : 토요근무 명단은 어디서나 등급 순(매니저 → 파트장 → A → B → C → 정리 → 안정화 → 출력 → D) → 이름 순
    Object.values(duty).forEach(L => L.sort((a, b) => { const A = S[a.s] || {}, B = S[b.s] || {}; return (sortRank(A.grade) - sortRank(B.grade)) || binCmp(A.name || '', B.name || ''); }));
    // v36.58 : 장기휴무(병가 · 경조가 평일 5일 이상 이어짐) = 요일별 상한 인원에서 제외
    const long = {}; { const G = {}; Object.keys(byDate).forEach(d => byDate[d].forEach(l => { const k = leaveKind(l); if (k && k !== '대체' && (!l.st || l.st === '확정')) (G[l.s + '|' + k] = G[l.s + '|' + k] || new Set()).add(d); }));
      Object.entries(G).forEach(([k, set]) => { let run = []; const end = () => { if (run.length) { const o = { a: run[0], b: run[run.length - 1], n: run.length }; run.forEach(x => (long[k + '|' + x] = o)); } run = []; };
        [...set].sort().forEach(x => { if (run.length) { let t = addDays(run[run.length - 1], 1); while (t < x && !isWork(t, H)) t = addDays(t, 1); if (t !== x) end(); } run.push(x); }); end(); }); }
    return { S, H, byDate, duty, alt, long, managers: new Set((data.kv && data.kv.managers) || []) };
  }
  // 하루 칸 : 연차(정렬된 표시 이름) / 대체휴무 / 휴무 인원
  function dayCell(ix, d) {
    const standalone=(ix.byDate[d]||[]).filter(l=>leaveKind(l)==='대체');
    const lv = (ix.byDate[d] || []).filter(l=>leaveKind(l)!=='대체').map(l => ({ l, s: ix.S[l.s], name: dispName((ix.S[l.s] || {}).name || '?', l) })).sort((a, b) => ko(a.name, b.name));
    const al = (ix.alt[d] || []).map(u => ({ u, s: ix.S[u.s], name: (ix.S[u.s] || {}).name || '?' })).concat(standalone.map(l=>({u:{d,s:l.s,actualLeave:l.id},s:ix.S[l.s],name:(ix.S[l.s]||{}).name||'?'}))).sort((a, b) => ko(a.name, b.name));
    const lg = lv.filter(x => ((ix.long || {})[x.l.s + '|' + leaveKind(x.l) + '|' + d] || {}).n >= 5).length;
    return { lv, al, off: lv.length + al.length - lg, lg };                // off = 상한과 견주는 인원 (장기휴무 제외) · lg = 장기휴무
  }
  // 토요일이 그 달 몇 주차인지 (대체휴무 색) : 그 달 표에 없으면 0
  function satWeek(ym, sat) { const i = monthSaturdays(ym).indexOf(sat); return i + 1; }

  // ---------------------------------------------------------------- 토요근무 자동 배정 (M_SatDuty 이식)
  const EXCLUDE_GRADES = ['계약', '영상', '육아휴직', '병가휴가', '근무제외'];
  const LAST_GRADES = ['D'];
  const SORT_ORDER = ['매니저', '파트장', 'A', 'B', 'C', '정리', '안정화', '출력', 'D'];
  const MGR_IN_STAFF = false, LEADER_IN_STAFF = true, LEADER_ALL = true, LAST_GRADE_MIN = 0, MAX_PER_GROUP = 0;
  const gradeGroup = g => { g = (g || '').trim(); if (!g || EXCLUDE_GRADES.includes(g)) return ''; return g === '매니저' ? '매니저' : g === '파트장' ? '파트장' : '사원'; };
  const isLast = g => LAST_GRADES.includes((g || '').trim());
  const fitsSlot = (grp, need) => { if (!grp) return false; if (need === '사원') return grp === '사원' || (grp === '매니저' && MGR_IN_STAFF) || (grp === '파트장' && LEADER_IN_STAFF); return grp === need; };
  const sortRank = g => { const i = SORT_ORDER.indexOf((g || '').trim()); return i < 0 ? 999 : i; };
  const binCmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;

  // P = { roster:[{id,name,grade,grp,off}], slots:[16], weeks:[토요일…], lists:{date:[id…]}, score:{id:n}, rng }
  function makeAssigner(P) {
    const rng = P.rng || Math.random;
    const R = P.roster.slice().sort((a, b) => ko(a.name, b.name));
    const byId = {}; R.forEach(r => (byId[r.id] = r));
    const lists = {}; P.weeks.forEach(w => (lists[w] = (P.lists[w] || []).slice()));
    const sc = r => +(P.score[r.id] || 0);
    const grpOf = r => (r.grp || '').trim() || '(미지정)';
    const gradeKey = r => (r.grade || '').trim();
    const isCand = r => r.name && !(r.off || '').trim() && gradeGroup(r.grade);
    const inPool = r => isCand(r) && !isLast(r.grade) && fitsSlot(gradeGroup(r.grade), '사원');
    const bump = (d, k) => { if (k) d[k] = (d[k] || 0) + 1; };
    const slotRows = P.slots.map(x => (x || '').trim());
    const staffPerWeek = slotRows.filter(x => x && x !== '매니저').length;
    const monthStaffSlots = () => staffPerWeek * P.weeks.length;
    const usedMonth = skip => { const s = new Set(); P.weeks.forEach(w => { if (w !== skip) lists[w].forEach(id => s.add(id)); }); return s; };
    const remainWeeks = w => 1 + P.weeks.filter(x => x !== w && lists[x].length === 0).length;
    const weekOK = () => true;                                         // MAX_PER_GROUP = 0 (제한 없음)

    function pickLow(need, used, gkey, grp, lastOnly) {
      let best = 1e30, tie = [];
      R.forEach(r => {
        if (!isCand(r) || used.has(r.id)) return;
        if (isLast(r.grade) !== lastOnly) return;
        if (!fitsSlot(gradeGroup(r.grade), need)) return;
        if (gkey && gradeKey(r) !== gkey) return;
        const g = grpOf(r); if (grp && g !== grp) return;
        if (!weekOK(g)) return;
        const s = sc(r);
        if (s < best - 1e-7) { best = s; tie = [r]; } else if (Math.abs(s - best) < 1e-7) tie.push(r);
      });
      return tie.length ? tie[Math.floor(rng() * tie.length)] : null;
    }
    function countHave(w) {
      const gOth = {}, pOth = {}, gThis = {}, pThis = {};
      P.weeks.forEach(c => lists[c].forEach(id => {
        const r = byId[id]; if (!r || !inPool(r)) return;
        if (c === w) { bump(gThis, gradeKey(r)); bump(pThis, grpOf(r)); } else { bump(gOth, gradeKey(r)); bump(pOth, grpOf(r)); }
      }));
      return { gOth, pOth, gThis, pThis };
    }
    function pickStaff(need, used, w) {
      const gTot = {}, pTot = {}; let nPool = 0, nLeader = 0;
      R.forEach(r => { if (inPool(r)) { bump(gTot, gradeKey(r)); bump(pTot, grpOf(r)); nPool++; if (gradeKey(r) === '파트장') nLeader++; } });
      if (!nPool) return null;
      const H = countHave(w), Rw = remainWeeks(w);
      let cap = monthStaffSlots() - LAST_GRADE_MIN; if (cap > nPool) cap = nPool; if (cap < 0) cap = 0;
      const capRest = (LEADER_ALL && cap >= nLeader && nPool > nLeader) ? (cap - nLeader) / (nPool - nLeader) : cap / nPool;
      let bestV = -1e30, bestKey = '';
      Object.keys(gTot).forEach(k => {
        if (!pickLow(need, used, k, '', false)) return;
        const q = (k === '파트장' && LEADER_ALL && cap >= nLeader) ? gTot[k] : gTot[k] * capRest;
        const v = (q - (H.gOth[k] || 0)) / Rw - (H.gThis[k] || 0) + rng() * 0.001;
        if (v > bestV) { bestV = v; bestKey = k; }
      });
      if (!bestKey) return null;
      bestV = -1e30; let bestGrp = '';
      Object.keys(pTot).forEach(k => {
        if (!pickLow(need, used, bestKey, k, false)) return;
        const q = (pTot[k] / nPool) * cap;
        const v = (q - (H.pOth[k] || 0)) / Rw - (H.pThis[k] || 0) + rng() * 0.001;
        if (v > bestV) { bestV = v; bestGrp = k; }
      });
      if (!bestGrp) return null;
      return pickLow(need, used, bestKey, bestGrp, false);
    }
    function dSlotsThisWeek(w) {
      const nPool = R.filter(inPool).length, Dm = Math.max(monthStaffSlots() - nPool, LAST_GRADE_MIN);
      if (Dm <= 0) return 0;
      let dOther = 0; P.weeks.forEach(c => { if (c !== w) lists[c].forEach(id => { const r = byId[id]; if (r && isLast(r.grade)) dOther++; }); });
      const remain = Dm - dOther; if (remain <= 0) return 0;
      return Math.floor(remain / remainWeeks(w) + 0.5);
    }
    function managerRotation() {
      return R.filter(r => isCand(r) && gradeGroup(r.grade) === '매니저').sort((a, b) => sc(a) !== sc(b) ? sc(a) - sc(b) : a.name.localeCompare(b.name, 'ko'));
    }
    function sortWeek(w) {
      lists[w].sort((a, b) => { const A = byId[a] || {}, B = byId[b] || {}; return (sortRank(A.grade) - sortRank(B.grade)) || binCmp(A.name || '', B.name || ''); });
    }
    function assignOne(w, keep) {                                       // v28.34 : keep = 고정 인원 (연차 → 토요 대체) · 그 사람들이 차지한 칸은 빼고 나머지만 뽑음
      lists[w] = (keep || []).slice();
      const used = usedMonth(w), mgr = managerRotation(); let mp = 0;
      lists[w].forEach(id => used.add(id));
      const taken = slotRows.map(() => false); let keptD = 0;
      lists[w].forEach(id => {
        const r = byId[id], g = r ? gradeGroup(r.grade) : '';
        if (r && isLast(r.grade)) keptD++;
        let i = slotRows.findIndex((need, k) => need && !taken[k] && need !== '사원' && fitsSlot(g, need));
        if (i < 0) i = slotRows.findIndex((need, k) => need && !taken[k] && need === '사원' && (fitsSlot(g, need) || !g));
        if (i < 0) i = slotRows.findIndex((need, k) => need && !taken[k]);
        if (i >= 0) taken[i] = true;
      });
      let staffSlots = slotRows.filter((x, k) => x === '사원' && !taken[k]).length, dNeed = Math.max(0, Math.min(dSlotsThisWeek(w) - keptD, staffSlots)), staffIdx = 0;
      const short = [];
      for (let pass = 1; pass <= 2; pass++) {
        slotRows.forEach((need, k) => {
          if (!need || taken[k]) return;
          if (!((pass === 1 && need !== '사원') || (pass === 2 && need === '사원'))) return;
          let pick = null;
          if (need === '매니저') {
            while (mp < mgr.length && used.has(mgr[mp].id)) mp++;
            if (mp < mgr.length) pick = mgr[mp++];
            else pick = mgr.find(r => !lists[w].includes(r.id)) || null;
          } else if (need === '사원') {
            staffIdx++;
            if (staffIdx > staffSlots - dNeed) { pick = pickLow(need, used, '', '', true) || pickStaff(need, used, w); }
            else { pick = pickStaff(need, used, w) || pickLow(need, used, '', '', true); }
          } else pick = pickStaff(need, used, w);
          if (pick) { lists[w].push(pick.id); used.add(pick.id); }
          else short.push(need);
        });
      }
      sortWeek(w);
      return { week: w, filled: lists[w].length, short };
    }
    function summary() {
      const nUp = R.filter(inPool).length; let doneUp = 0, doneD = 0; const g = {}, seen = new Set();   // 같은 사람 두 번은 한 명으로
      P.weeks.forEach(w => lists[w].forEach(id => { const r = byId[id]; if (!r || seen.has(id)) return; seen.add(id); if (isLast(r.grade)) doneD++; else if (inPool(r)) { doneUp++; bump(g, gradeKey(r)); } }));
      return { nUp, doneUp, doneD, byGrade: g };
    }
    return { lists, assignOne, sortWeek, summary, nextEmpty: () => P.weeks.find(w => lists[w].length === 0) || null };
  }

  // ---------------------------------------------------------------- 엑셀 셀 쓰기 도우미
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const colN = c => { let n = 0; for (const ch of c) n = n * 26 + ch.charCodeAt(0) - 64; return n; };
  const colL = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  // vals : {ref: 숫자 | 글자 | null}. 칸이 없으면 만들고, 서식(s)은 그대로 둠
  function setCells(xml, vals) {
    const byRow = {};
    for (const ref in vals) { const m = ref.match(/^([A-Z]+)(\d+)$/); (byRow[m[2]] = byRow[m[2]] || {})[m[1]] = vals[ref]; }
    const cellXml = (ref, attrs, v) => {
      attrs = (attrs || '').replace(/\s+t="[a-zA-Z]+"/, '');
      if (v === null || v === undefined || v === '') return '<c r="' + ref + '"' + attrs + '/>';
      if (typeof v === 'number') return '<c r="' + ref + '"' + attrs + '><v>' + v + '</v></c>';
      return '<c r="' + ref + '"' + attrs + ' t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
    };
    for (const r in byRow) {
      const set = byRow[r];
      const re = new RegExp('<row r="' + r + '"([^>]*?)(/>|>([\\s\\S]*?)</row>)');
      const m = xml.match(re);
      const cells = [];
      if (m && m[3] !== undefined) {
        const cre = /<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>[\s\S]*?<\/c>)/g; let cm;
        while ((cm = cre.exec(m[3]))) cells.push({ c: cm[1], attrs: cm[2], xml: cm[0] });
      }
      for (const c in set) {
        const i = cells.findIndex(x => x.c === c);
        if (i >= 0) cells[i].xml = cellXml(c + r, cells[i].attrs, set[c]);
        else cells.push({ c, attrs: '', xml: cellXml(c + r, '', set[c]) });
      }
      cells.sort((a, b) => colN(a.c) - colN(b.c));
      const rowXml = '<row r="' + r + '"' + (m ? m[1].replace(/\s+spans="[^"]*"/, '') : '') + '>' + cells.map(x => x.xml).join('') + '</row>';
      if (m) xml = xml.replace(m[0], rowXml);
      else {                                                           // 행이 없으면 순서에 맞게 끼움
        const rows = [...xml.matchAll(/<row r="(\d+)"/g)];
        const after = rows.find(x => +x[1] > +r);
        if (after) xml = xml.slice(0, after.index) + rowXml + xml.slice(after.index);
        else xml = xml.replace('</sheetData>', rowXml + '</sheetData>');
      }
    }
    return xml;
  }

  // ---------------------------------------------------------------- 엑셀 만들기
  // info : { year, months:['2026-03',…], staff, leaves, duty, kv, batchYm }

  // ---------------------------------------------------------------- v28.20 : 깔끔한 내려받기 (info.clean)
  //  원본 양식 그대로 + 토요·시작·끝 시트 숨김 + 월 시트 오른쪽(사유 기록부 · 토요 표 · 매니저 칸 = V~BH) 숨김
  //  → 그 오른쪽(BJ~)에 파트별 연차 기록 (파트 · 이름 · 시작일 · 종료일 · 사유 · 일수 · 이달 합계)
  const CLEAN_PARTS = ['1그룹', '2그룹', '3그룹', '4그룹', '라인', '제조', '안정화', '지원·출력·기타'];
  let CX = null;                                                         // 추가한 셀 서식 번호
  function cleanStyles(x) {
    // v28.20 : 선 정리 — 안쪽 점선(hair) = 연한 회색 · 하루/주 테두리(thin) = 진한 회색 중간 굵기 → 하루 칸 구분이 보이게
    x = x.replace(/<borders[^>]*>[\s\S]*?<\/borders>/, B => B
      .replace(/(<(?:left|right|top|bottom) style=")hair(">)<color indexed="64"\/>/g, '$1hair$2<color rgb="FFC3C9D2"/>')
      .replace(/(<(?:left|right|top|bottom) style=")thin(">)<color indexed="64"\/>/g, '$1medium$2<color rgb="FF7F8794"/>'));
    const add = (tag, item) => { const m = x.match(new RegExp('<' + tag + ' count="(\\d+)"')); const n = +m[1]; x = x.replace(m[0], '<' + tag + ' count="' + (n + 1) + '"').replace('</' + tag + '>', item + '</' + tag + '>'); return n; };
    const fN = add('fonts', '<font><sz val="10"/><name val="맑은 고딕"/><family val="2"/><charset val="129"/></font>');
    const fB = add('fonts', '<font><b/><sz val="10"/><name val="맑은 고딕"/><family val="2"/><charset val="129"/></font>');
    const fG = add('fonts', '<font><sz val="9"/><color rgb="FF6B7280"/><name val="맑은 고딕"/><family val="2"/><charset val="129"/></font>');
    const fT = add('fonts', '<font><b/><sz val="12"/><name val="맑은 고딕"/><family val="2"/><charset val="129"/></font>');
    const pH = add('fills', '<fill><patternFill patternType="solid"><fgColor rgb="FFE8EDF4"/><bgColor indexed="64"/></patternFill></fill>');
    const pP = add('fills', '<fill><patternFill patternType="solid"><fgColor rgb="FFF1F4F8"/><bgColor indexed="64"/></patternFill></fill>');
    const b = add('borders', '<border><left style="thin"><color rgb="FFC9D1DC"/></left><right style="thin"><color rgb="FFC9D1DC"/></right><top style="thin"><color rgb="FFC9D1DC"/></top><bottom style="thin"><color rgb="FFC9D1DC"/></bottom><diagonal/></border>');
    const xf = (font, fill, border, center) => add('cellXfs', '<xf numFmtId="0" fontId="' + font + '" fillId="' + fill + '" borderId="' + border + '" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ' + (center ? 'horizontal="center" ' : '') + 'vertical="center"/></xf>');
    CX = { hd: xf(fB, pH, b, 1), part: xf(fB, pP, b, 0), txt: xf(fN, 0, b, 0), gray: xf(fG, 0, b, 0), num: xf(fN, 0, b, 1), numB: xf(fB, 0, b, 1), title: xf(fT, 0, 0, 0), empty: xf(fG, 0, 0, 0) };
    return x;
  }
  function cleanMonth(xml, ym, info, ix) {
    const C0 = 62, cl = n => colL(n);                                    // BJ 부터
    // 열 : V(22)~BH(60) 숨김 · BI 여백 · BJ~BP 기록표
    {
      const W = [2, 12, 8.5, 11, 11, 26, 5.5, 8], mine = W.map((w, k) => '<col min="' + (61 + k) + '" max="' + (61 + k) + '" width="' + w + '" customWidth="1"/>').join('');
      const cols = [...xml.matchAll(/<col min="(\d+)" max="(\d+)"([^>]*?)\/>/g)].map(m => ({ a: +m[1], z: +m[2], rest: m[3].replace(/ hidden="1"/, '') }));
      const seg = (a, z, rest, hid) => '<col min="' + a + '" max="' + z + '"' + rest + (hid ? ' hidden="1"' : '') + '/>';
      let out = '', put = false;
      cols.forEach(c => {
        if (c.a <= 21) out += seg(c.a, Math.min(c.z, 21), c.rest, 0);
        if (c.z >= 22 && c.a <= 60) out += seg(Math.max(c.a, 22), Math.min(c.z, 60), c.rest, 1);
        if (c.z >= 69) { if (!put) { out += mine; put = true; } out += seg(Math.max(c.a, 69), c.z, c.rest, 0); }
      });
      if (!put) out += mine;
      xml = xml.replace(/<cols>[\s\S]*?<\/cols>/, '<cols>' + out + '</cols>');
    }
    // 기록 만들기
    const f = monthFirst(ym), l = monthLast(ym), H = ix.H;
    const part = g => CLEAN_PARTS.includes(g) ? g : '지원·출력·기타';
    const recs = info.leaves.filter(x => x.d2 >= f && x.d1 <= l && ix.S[x.s]).map(x => ({ x, s: ix.S[x.s], p: part(ix.S[x.s].grp), n: leaveDays(x, H, f, l), k: leaveKind(x) }));
    recs.sort((a, b) => (CLEAN_PARTS.indexOf(a.p) - CLEAN_PARTS.indexOf(b.p)) || ko(a.s.name, b.s.name) || ko(a.x.d1, b.x.d1));
    const tot = {}; recs.forEach(o => (tot[o.s.name] = (tot[o.s.name] || 0) + (o.k ? 0 : o.n)));
    const md2 = d => (+d.slice(5, 7)) + '/' + (+d.slice(8)) + '(' + WD[dow(d)] + ')';
    const rows = {}, merges = [];
    const put = (r, c, v, st) => { (rows[r] = rows[r] || []).push('<c r="' + cl(c) + r + '" s="' + st + '"' + (v === '' || v == null ? '/>' : typeof v === 'number' ? '><v>' + v + '</v></c>' : ' t="inlineStr"><is><t>' + esc(String(v)) + '</t></is></c>')); };
    put(3, C0, (+ym.slice(5)) + '월 파트별 연차 기록', CX.title);
    ['파트', '이름', '시작일', '종료일', '사유', '일수', '이달 합계'].forEach((t, i) => put(5, C0 + i, t, CX.hd));
    let r = 6, lastP = null, lastN = null;
    if (!recs.length) put(6, C0, '이 달 연차 기록 없음', CX.empty);
    recs.forEach(o => {
      if (o.p !== lastP) {
        put(r, C0, o.p + '  (' + new Set(recs.filter(z => z.p === o.p).map(z => z.s.name)).size + '명)', CX.part);
        for (let i = 1; i < 7; i++) put(r, C0 + i, '', CX.part);
        merges.push(cl(C0) + r + ':' + cl(C0 + 6) + r); r++; lastP = o.p; lastN = null;
      }
      put(r, C0, o.p, CX.gray); put(r, C0 + 1, o.s.name, CX.txt); put(r, C0 + 2, md2(o.x.d1), CX.txt); put(r, C0 + 3, md2(o.x.d2), CX.txt);
      put(r, C0 + 4, (o.x.r || '') + (o.x.h ? ' (' + o.x.h + ' 반차)' : '') + (o.x.t ? ' (훈련)' : '') + (o.k === '대체' ? ' [토요 대체 · ' + String(o.x.as || '').slice(5).replace('-', '/') + ' 토요근무 · 연차 아님]' : o.k ? ' [' + o.k + '휴가 · 연차 아님]' : ''), CX.txt);
      put(r, C0 + 5, o.n, CX.num); put(r, C0 + 6, o.s.name !== lastN ? tot[o.s.name] : '', CX.numB);
      lastN = o.s.name; r++;
    });
    // 행에 붙이기 (기존 행 끝 / 없는 행은 새로)
    const want = Object.keys(rows).map(Number).sort((a, b) => a - b);
    want.forEach(rn => {
      const cells = rows[rn].join('');
      const re1 = new RegExp('<row r="' + rn + '"([^>]*?)/>'), re2 = new RegExp('(<row r="' + rn + '"[^>]*>[\\s\\S]*?)</row>');
      if (re1.test(xml)) xml = xml.replace(re1, (m0, a) => '<row r="' + rn + '"' + a.replace(/ spans="[^"]*"/, '') + '>' + cells + '</row>');
      else if (re2.test(xml)) xml = xml.replace(re2, (m0, a) => a.replace(/ spans="[^"]*"/, '') + cells + '</row>');
      else {                                                               // 새 행 : 다음 번호 행 앞
        const m = [...xml.matchAll(/<row r="(\d+)"/g)].find(x => +x[1] > rn);
        const nr = '<row r="' + rn + '">' + cells + '</row>';
        xml = m ? xml.slice(0, m.index) + nr + xml.slice(m.index) : xml.replace('</sheetData>', nr + '</sheetData>');
      }
    });
    if (merges.length) {
      const mc = xml.match(/<mergeCells count="(\d+)">/);
      if (mc) xml = xml.replace(mc[0], '<mergeCells count="' + (+mc[1] + merges.length) + '">').replace('</mergeCells>', merges.map(x => '<mergeCell ref="' + x + '"/>').join('') + '</mergeCells>');
      else xml = xml.replace('</sheetData>', '</sheetData><mergeCells count="' + merges.length + '">' + merges.map(x => '<mergeCell ref="' + x + '"/>').join('') + '</mergeCells>');
    }
    xml = xml.replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="A1:' + cl(C0 + 6) + Math.max(135, r) + '"/>');
    // 토요근무 2번 · 3번 강조 색 빼기 (웹에서 다 정한 결과만 내려받으므로 엑셀에선 필요 없음)
    xml = xml.replace(/<conditionalFormatting sqref="S7:T14 S16:T23[^"]*">(?:(?!<\/conditionalFormatting>)[\s\S])*?COUNTIF\(\$AO\$7[\s\S]*?<\/conditionalFormatting>/g, '');
    // 인쇄 : A4 가로 · 폭 한 장 (인쇄 범위는 workbook 에서 A1 ~ 기록표 끝)
    xml = xml.replace(/<sheetPr([^>]*?)\/>/, '<sheetPr$1><pageSetUpPr fitToPage="1"/></sheetPr>')
      .replace(/<pageMargins[^>]*\/>/, '<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>')
      .replace(/<pageSetup[^>]*\/>/, '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>');
    info._printRows = info._printRows || {}; info._printRows[ym] = Math.max(56, r - 1);
    return xml;
  }

  async function buildXlsx(JSZip, b64, info) {
    const tpl = await JSZip.loadAsync(b64, { base64: true });
    const T = p => tpl.file(p).async('string');
    const [satT, startT, monthT, endT] = await Promise.all([T('tpl/sat.xml'), T('tpl/start.xml'), T('tpl/month.xml'), T('tpl/end.xml')]);
    const stylesX = info.clean ? cleanStyles(await T('xl/styles.xml')) : null;   // v28.20 : 기록표 서식 (월 시트보다 먼저)
    const ix = index(info), kv = info.kv || {};
    const zone = s => { const g = (s && s.grp) || ''; return /^[12]그룹$/.test(g) ? 0 : /^[34]그룹$/.test(g) ? 1 : 2; };
    const warn = [];
    const sheets = [];

    // [토요] 시트
    const roster = info.staff.filter(s => s.roster).sort((a, b) => ko(a.name, b.name)).slice(0, 100);
    const org = info.staff.slice().sort((a, b) => ((a.seq == null ? 1e9 : a.seq) - (b.seq == null ? 1e9 : b.seq)) || ko(a.name, b.name));
    const sv = {};
    roster.forEach((s, i) => { sv['A' + (2 + i)] = s.name; sv['B' + (2 + i)] = s.grade || null; sv['G' + (2 + i)] = s.off || null; });
    org.forEach((s, i) => {
      const r = 2 + i;
      sv['AA' + r] = s.rank || null; sv['AB' + r] = s.name; sv['AC' + r] = s.empno ? (/^\d+$/.test(s.empno) ? +s.empno : s.empno) : null;
      sv['AD' + r] = s.grp || null; sv['AE' + r] = s.title || null; sv['AF' + r] = s.level || null; sv['AG' + r] = s.status || null;
      sv['AH' + r] = s.job || null; sv['AI' + r] = s.seq == null ? null : s.seq;
    });
    const slots = (kv.slots || []).slice(0, 16);
    slots.forEach((x, i) => (sv['I' + (5 + i)] = x || null));
    const bYm = info.batchYm || info.months[info.months.length - 1];
    const batch = ((kv.batches || {})[bYm] || monthSaturdays(bYm)).slice(0, 5);
    batch.forEach((d, k) => {
      const nc = 11 + 2 * k; sv[colL(nc) + '2'] = mdLabel(d);
      const ids = (ix.duty[d] || []).map(u => u.s).filter(id => ix.S[id]);
      ids.sort((a, b) => (sortRank(ix.S[a].grade) - sortRank(ix.S[b].grade)) || binCmp(ix.S[a].name, ix.S[b].name));
      const rows = []; slots.forEach((x, i) => { if ((x || '').trim()) rows.push(5 + i); });
      ids.slice(0, rows.length).forEach((id, i) => { sv[colL(nc) + rows[i]] = ix.S[id].name; sv[colL(nc + 1) + rows[i]] = ix.S[id].grade || null; });
    });
    sheets.push({ name: '토요', xml: setCells(satT, sv) });
    sheets.push({ name: '시작', xml: startT });

    // 월 시트
    for (const ym of info.months) {
      const v = {}, blocks = excelBlocks(ym), f = monthFirst(ym), l = monthLast(ym);
      v.A3 = serial(f);
      const onCal = new Set();
      blocks.forEach((b, bi) => {
        const r0 = 7 + 9 * bi;
        b.days.slice(0, 5).forEach((d, di) => {
          if (!d) return; onCal.add(d);
          const c = 4 + 3 * di, cell = dayCell(ix, d);
          cell.lv.forEach((x, i) => { if (i < 16) v[colL(c + (i < 8 ? 0 : 1)) + (r0 + (i % 8))] = x.name; else warn.push(ym + ' ' + d + ' 연차 칸 부족: ' + x.name); });
          cell.al.forEach((x, i) => { if (i < 8) v[colL(c + 2) + (r0 + i)] = x.name; else warn.push(ym + ' ' + d + ' 대체휴무 칸 부족: ' + x.name); });
        });
      });
      // 이 달 토요근무 표 (AO~AX) + 달력 밖 대체휴무(51행~)
      const spill = { 1: [], 2: [], 3: [], 4: [], 5: [] };
      // 달 경계 토요일(앞 달 5주차 = 이 달 1주차)은 원본처럼 앞 달 시트에만 적음 — 두 시트에 적으면 [토요] 횟수가 두 번 셈
      const pd = toD(f); pd.setDate(0); const prevYm = ymOf(ymd(pd));
      const prevSat = new Set(info.months.indexOf(prevYm) >= 0 ? tableSaturdays(prevYm) : []);
      blocks.forEach((b, bi) => {
        const sat = b.days[5]; if (!sat || (prevSat.has(sat) && !info.clean)) return;   // v33.41 : 웹에서 받는 깔끔한 엑셀은 달 경계 토요일(예: 12/5)도 이 달 시트 칸에 적음 (예전엔 앞 달에만 적혀 12월 시트 5일 칸이 비었음)
        const nc = 41 + 2 * bi;
        (ix.duty[sat] || []).forEach((u, i) => {
          const s = ix.S[u.s]; if (!s) return;
          if (i < 26) { v[colL(nc) + (7 + i)] = s.name; if (u.a) v[colL(nc + 1) + (7 + i)] = serial(u.a); }
          else warn.push(ym + ' ' + sat + ' 토요 표 칸 부족: ' + s.name);
          if (u.a && !onCal.has(u.a) && dow(u.a) >= 1 && dow(u.a) <= 5) spill[dow(u.a)].push(s.name);
        });
      });
      for (let w = 1; w <= 5; w++) spill[w].sort(ko).slice(0, 6).forEach((nm, i) => (v[colL(4 + 3 * (w - 1) + 2) + (51 + i)] = nm));
      // 연차 사유 기록부 (3구역)
      const recs = [[], [], []];
      info.leaves.filter(x => x.d2 >= f && x.d1 <= l).forEach(x => { const s = ix.S[x.s]; if (s) recs[zone(s)].push({ x, s }); });
      recs.forEach((list, zi) => {
        list.sort((a, b) => ko(a.s.name, b.s.name) || ko(a.x.d1, b.x.d1));
        const c = [22, 28, 34][zi];
        list.forEach((it, i) => {
          if (i >= 44) { warn.push(ym + ' 사유 기록부 칸 부족: ' + it.s.name); return; }
          const r = 7 + i;
          v[colL(c) + r] = it.s.name; v[colL(c + 1) + r] = serial(it.x.d1); v[colL(c + 2) + r] = serial(it.x.d2);
          v[colL(c + 3) + r] = (it.x.r || '') + (it.x.h ? ' (' + it.x.h + ' 반차)' : '');
        });
      });
      ((kv.managers || []).slice(0, 8)).forEach((nm, i) => (v['AZ' + (7 + i)] = nm));
      sheets.push({ ym, name: ym.slice(2, 4) + '년_' + (+ym.slice(5)) + '월', xml: info.clean ? cleanMonth(setCells(monthT, v), ym, info, ix) : setCells(monthT, v) });
    }
    sheets.push({ name: '끝', xml: endT });

    // 통합문서 조립
    const out = new JSZip();
    const F = (p, d) => out.file(p, d, { createFolders: false });
    for (const p of ['xl/theme/theme1.xml', 'xl/sharedStrings.xml']) F(p, await T(p));
    F('xl/styles.xml', stylesX || await T('xl/styles.xml'));
    let wbS = '', wbR = '', ct = '';
    sheets.forEach((s, i) => {
      const n = i + 1;
      F('xl/worksheets/sheet' + n + '.xml', s.xml);
      wbS += '<sheet name="' + esc(s.name) + '" sheetId="' + n + '"' + (info.clean && ['토요', '시작', '끝'].includes(s.name) ? ' state="hidden"' : '') + ' r:id="rId' + n + '"/>';
      wbR += '<Relationship Id="rId' + n + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + n + '.xml"/>';
      ct += '<Override PartName="/xl/worksheets/sheet' + n + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    });
    const k = sheets.length;
    wbR += '<Relationship Id="rId' + (k + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rId' + (k + 2) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>' +
      '<Relationship Id="rId' + (k + 3) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>';
    const active = Math.max(0, sheets.length - 2);
    F('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr defaultThemeVersion="166925"/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="12180" tabRatio="712"' + (info.clean ? ' firstSheet="2"' : '') + ' activeTab="' + active + '"/></bookViews><sheets>' + wbS + '</sheets>' + (info.clean ? '<definedNames>' + sheets.map((sh, i) => info._printRows && info._printRows[sh.ym] ? '<definedName name="_xlnm.Print_Area" localSheetId="' + i + '">\'' + esc(sh.name) + '\'!$A$1:$BP$' + info._printRows[sh.ym] + '</definedName>' : '').join('') + '</definedNames>' : '') + '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
    F('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + wbR + '</Relationships>');
    F('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + ct + '<Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>');
    F('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    F('docProps/core.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>연차관리</dc:title><dc:creator>조립팀 업무데이터</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>');
    F('docProps/app.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Microsoft Excel</Application></Properties>');
    return { zip: out, warn };
  }

  // ---------------------------------------------------------------- 원본 엑셀 읽기
  const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#10;/g, '\n').replace(/&amp;/g, '&');
  function readCells(xml, ss) {
    const out = {}, re = /<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g; let m;
    while ((m = re.exec(xml))) {
      const body = m[3]; if (!body) continue;
      const t = (m[2].match(/t="([a-zA-Z]+)"/) || [])[1];
      if (t === 'inlineStr') { out[m[1]] = unesc((body.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map(x => x.replace(/<[^>]+>/g, '')).join('')); continue; }
      const vm = body.match(/<v>([\s\S]*?)<\/v>/); if (!vm) continue;
      if (t === 's') out[m[1]] = ss[+vm[1]];
      else if (t === 'str' || t === 'e') out[m[1]] = unesc(vm[1]);
      else if (t === 'b') out[m[1]] = vm[1] === '1';
      else out[m[1]] = +vm[1];
    }
    return out;
  }
  async function readBook(JSZip, data) {
    const z = await JSZip.loadAsync(data);
    const R = p => z.file(p) ? z.file(p).async('string') : Promise.resolve('');
    const ssx = await R('xl/sharedStrings.xml');
    const ss = (ssx.match(/<si>[\s\S]*?<\/si>/g) || []).map(si => unesc((si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map(x => x.replace(/<[^>]+>/g, '')).join('')));
    const wb = await R('xl/workbook.xml'), rels = await R('xl/_rels/workbook.xml.rels');
    const relT = {}; (rels.match(/<Relationship [^>]*>/g) || []).forEach(r => { const id = (r.match(/Id="([^"]+)"/) || [])[1], t = (r.match(/Target="([^"]+)"/) || [])[1]; relT[id] = t.replace(/^\/?xl\//, '').replace(/^\//, ''); });
    const sheets = [];
    for (const s of (wb.match(/<sheet [^>]*>/g) || [])) {
      const name = unesc((s.match(/name="([^"]+)"/) || [])[1]), rid = (s.match(/r:id="([^"]+)"/) || [])[1];
      sheets.push({ name, cells: readCells(await R('xl/' + relT[rid]), ss) });
    }
    return sheets;
  }
  // 원본 연차관리 파일 → {staff, leaves, duty, kv, info}
  async function parseWorkbook(JSZip, data) {
    const book = await readBook(JSZip, data);
    const sat = book.find(s => s.name === '토요');
    if (!sat) throw new Error('[토요] 시트가 없습니다. 연차관리 원본 파일이 맞는지 확인하세요');
    const str = v => v == null ? '' : String(v).trim();
    const staff = {}, order = [];
    const get = nm => { nm = str(nm); if (!nm) return null; if (!staff[nm]) { staff[nm] = { id: 'T' + (order.length + 1), name: nm, grade: '', grp: '', title: '', status: '', off: '', roster: false, rank: '', empno: '', level: '', job: '', seq: null }; order.push(nm); } return staff[nm]; };
    const C = sat.cells;
    for (let r = 2; r <= 300; r++) {
      const nm = str(C['A' + r]);
      if (nm) { const s = get(nm); s.roster = true; s.grade = str(C['B' + r]); s.off = str(C['G' + r]); }
      const on = str(C['AB' + r]);
      if (on) { const s = get(on); s.rank = str(C['AA' + r]); s.empno = str(C['AC' + r]); s.grp = str(C['AD' + r]); s.title = str(C['AE' + r]); s.level = str(C['AF' + r]); s.status = str(C['AG' + r]); s.job = str(C['AH' + r]); s.seq = C['AI' + r] === undefined || C['AI' + r] === '' ? null : +C['AI' + r]; }
    }
    const slots = []; for (let r = 5; r <= 20; r++) slots.push(str(C['I' + r]));
    const months = book.filter(s => /^\d+년_\d+월$/.test(s.name)).map(s => {
      const [, y, m] = s.name.match(/^(\d+)년_(\d+)월$/);
      return { s, ym: (2000 + +y) + '-' + pad(+m) };
    }).sort((a, b) => a.ym < b.ym ? -1 : 1);
    if (!months.length) throw new Error('월 시트(예: 26년_10월)가 없습니다');
    const leaves = [], seenL = new Set(), duty = [], seenD = new Set(), warn = [];
    // 날짜 : 엑셀 날짜값 / 2026-10-01 / "9월 9일" (글자로 적은 경우 그 시트 연도 기준)
    const dateOf = (v, ym) => {
      if (typeof v === 'number') return fromSerial(v);
      const t = str(v); if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
      const mm = t.match(/^(\d{1,2})\s*월\s*(\d{1,2})\s*일?$/) || t.match(/^(\d{1,2})[\/.](\d{1,2})$/);
      if (mm && ym) { const y0 = +ym.slice(0, 4); return [y0 - 1, y0, y0 + 1].map(y => y + '-' + pad(+mm[1]) + '-' + pad(+mm[2])).sort((a, b) => Math.abs(diffDays(ym + '-15', a)) - Math.abs(diffDays(ym + '-15', b)))[0]; }
      return null;
    };
    let managers = [];
    for (const { s, ym } of months) {
      const c = s.cells;
      [22, 28, 34].forEach(col => {
        for (let r = 7; r <= 56; r++) {
          const nm = str(c[colL(col) + r]); if (!nm) continue;
          const d1 = dateOf(c[colL(col + 1) + r], ym), d2 = dateOf(c[colL(col + 2) + r], ym) || d1, reason = str(c[colL(col + 3) + r]);
          if (!d1) { warn.push(s.name + ' ' + colL(col) + r + ' ' + nm + ' : 날짜 없음 → 건너뜀'); continue; }
          const key = nm + '|' + d1 + '|' + d2 + '|' + reason; if (seenL.has(key)) continue; seenL.add(key);
          const st = get(nm);
          leaves.push({ s: st.id, d1: d1 <= d2 ? d1 : d2, d2: d1 <= d2 ? d2 : d1, r: reason, h: '', t: /훈련/.test(reason) });
        }
      });
      const mg = []; for (let r = 7; r <= 14; r++) { const nm = str(c['AZ' + r]); if (nm) mg.push(nm); }
      if (mg.length) managers = mg;
    }
    const ownFirst = [];
    months.forEach(({ s, ym }) => excelBlocks(ym).forEach((b, bi) => { if (b.days[5]) ownFirst.push({ s, ym, bi, sd: b.days[5], own: ymOf(b.days[5]) === ym }); }));
    ownFirst.sort((a, b) => (b.own - a.own));
    for (const { s, ym, bi, sd } of ownFirst) {
      const c = s.cells;
      {
        if (duty.some(u => u.d === sd)) continue;
        const nc = 41 + 2 * bi; let o = 0;
        for (let r = 7; r <= 32; r++) {
          const nm = str(c[colL(nc) + r]); if (!nm) continue;
          const st = get(nm), key = sd + '|' + st.id; if (seenD.has(key)) continue; seenD.add(key);
          let a = dateOf(c[colL(nc + 1) + r], ym);
          if (a && (diffDays(sd, a) < -5 || diffDays(sd, a) > 8)) { warn.push(s.name + ' ' + nm + ' 대체휴무 ' + a + ' 범위 밖 → 비움'); a = null; }
          duty.push({ d: sd, s: st.id, o: o++, a });
        }
      }
    }
    // [토요] 시트의 배정표 (월 시트에 아직 없는 토요일만)
    const lastYm = months[months.length - 1].ym, batches = {};
    const planDates = [];
    for (let k = 0; k < 5; k++) {
      const lab = str(C[colL(11 + 2 * k) + '2']); let d = null;
      const mm = lab.match(/(\d+)\s*월\s*(\d+)\s*일/);
      if (mm) {
        const y0 = +lastYm.slice(0, 4), cands = [y0 - 1, y0, y0 + 1].map(y => y + '-' + pad(+mm[1]) + '-' + pad(+mm[2]));
        d = cands.sort((a, b) => Math.abs(diffDays(lastYm + '-15', a)) - Math.abs(diffDays(lastYm + '-15', b)))[0];
      } else if (typeof C[colL(11 + 2 * k) + '2'] === 'number') d = fromSerial(C[colL(11 + 2 * k) + '2']);
      if (!d) continue;
      planDates.push(d);
      if (duty.some(u => u.d === d)) continue;
      let o = 0;
      for (let r = 3; r <= 22; r++) { const nm = str(C[colL(11 + 2 * k) + r]); if (!nm) continue; const st = get(nm); duty.push({ d, s: st.id, o: o++, a: null }); }
    }
    if (planDates.length) {
      const cnt = {}; planDates.forEach(d => (cnt[ymOf(d)] = (cnt[ymOf(d)] || 0) + 1));
      const bym = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || (a < b ? 1 : -1))[0];
      batches[bym] = planDates;
    }
    // 달력에만 있고 기록부에 없는 연차 (참고용)
    const ix = index({ staff: Object.values(staff), leaves, duty, kv: {} });
    const calOnly = [], seenC = new Set();
    for (const { s, ym } of months) {
      excelBlocks(ym).forEach((b, bi) => b.days.slice(0, 5).forEach((d, di) => {
        if (!d) return;
        const have = new Set((ix.byDate[d] || []).map(l => ix.S[l.s].name));
        for (let k = 0; k < 2; k++) for (let r = 0; r < 8; r++) {
          const raw = str(s.cells[colL(4 + 3 * di + k) + (7 + 9 * bi + r)]); if (!raw) continue;
          const nm = raw.replace(/\((훈|오전|오후)\)$/, '');
          const key = d + '|' + nm;
          if (!have.has(nm) && !seenC.has(key)) { seenC.add(key); calOnly.push({ d, name: nm, train: /\(훈\)$/.test(raw), sheet: s.name }); }
        }
      }));
    }
    return {
      staff: order.map(n => staff[n]), leaves, duty,
      kv: { slots, managers, batches },
      info: { months: months.map(m => m.ym), warn, calOnly, roster: order.filter(n => staff[n].roster).length },
    };
  }


  // ---------------------------------------------------------------- v28.20 : 깔끔한 연차 엑셀 (달력 + 파트별 연차 기록 · 월별 시트)
  //  달력 = 월~금 연차 · 반차 · 훈련 · 대체휴무(토요 주 색) / 토요일 = 토요근무자 · 오른쪽 = 파트별 연차 기록 (사유 · 날짜 · 일수 · 이달 합계)
  const PART_ORDER = ['1그룹', '2그룹', '3그룹', '4그룹', '라인', '제조', '안정화', '지원·출력·기타'];
  const partName = g => PART_ORDER.includes(g) ? g : '지원·출력·기타';
  async function buildCleanXlsx(EJ, info) {
    const ix = index(info), H = ix.H, wb = new EJ.Workbook(); wb.creator = '조립팀 업무데이터';
    const argb = h => 'FF' + h.replace('#', '').toUpperCase();
    const fill = h => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: argb(h) } });
    const thin = { style: 'thin', color: { argb: 'FFC9D1DC' } }, box = { top: thin, left: thin, bottom: thin, right: thin };
    const F0 = { name: '맑은 고딕', size: 10 };
    for (const ym of info.months) {
      const f = monthFirst(ym), l = monthLast(ym), y = +ym.slice(0, 4), m = +ym.slice(5);
      const ws = wb.addWorksheet(String(y).slice(2) + '년 ' + m + '월', { views: [{ state: 'frozen', ySplit: 3, showGridLines: false, zoomScale: 90 }],
        pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } } });
      // 열 : A 여백 · 월~금 = [연차 2칸 + 대체 1칸] × 5 (B~P) · 토 = 토요근무 2칸 (Q~R) · S 여백 · T~Z 파트별 연차 기록
      ws.columns = [{ width: 1.5 }].concat(...Array(5).fill([{ width: 8.6 }, { width: 8.6 }, { width: 8.6 }]), [{ width: 8.6 }, { width: 8.6 }, { width: 2 },
        { width: 12 }, { width: 8.5 }, { width: 10 }, { width: 10 }, { width: 24 }, { width: 5.5 }, { width: 7.5 }]);
      const C = (r, c) => ws.getCell(r, c), L0 = 20;                    // 기록표 첫 열 (T)
      ws.mergeCells(1, 2, 1, 18); Object.assign(C(1, 2), { value: y + '년 ' + m + '월', font: { name: '맑은 고딕', size: 20, bold: true, color: { argb: 'FF3A3F47' } }, alignment: { horizontal: 'center', vertical: 'middle' } }); ws.getRow(1).height = 34;
      ws.mergeCells(2, 2, 2, 18); Object.assign(C(2, 2), { value: '요일 칸 = 연차 2칸 + 대체휴무 1칸 (색 = 같은 색 토요일 근무분) · 반차 (오전/오후) · (훈) 훈련   |   토요일 = 토요근무자', font: { name: '맑은 고딕', size: 9, color: { argb: 'FF6B7280' } }, alignment: { horizontal: 'center' } });
      ['월', '화', '수', '목', '금', '토'].forEach((t, i) => {
        const c0 = 2 + 3 * i, c1 = i === 5 ? c0 + 1 : c0 + 2; ws.mergeCells(3, c0, 3, c1);
        Object.assign(C(3, c0), { value: t + '요일', font: { name: '맑은 고딕', size: 10, bold: true, color: { argb: i === 5 ? 'FF1F5FBF' : 'FF2F5597' } }, alignment: { horizontal: 'center', vertical: 'middle' } });
        for (let c = c0; c <= c1; c++) C(3, c).border = { bottom: { style: 'medium', color: { argb: 'FF8EA9DB' } } };
      });
      ws.getRow(3).height = 20;
      // 주 (월~토) : 이 달 날짜가 하나라도 있는 주
      const weeks = []; let mon = addDays(f, -((dow(f) + 6) % 7));
      while (mon <= l) { weeks.push([0, 1, 2, 3, 4, 5].map(k => addDays(mon, k))); mon = addDays(mon, 7); }
      const sats = monthSaturdays(ym), satCol = d => { const k = sats.indexOf(d); return k >= 0 ? WEEK_COLORS[k % 5] : null; };
      const HEAD = '#FFF2CC', OUT = '#FBE5D6', med = { style: 'thin', color: { argb: 'FF7F7F7F' } };
      let r = 4;
      weeks.forEach(days => {
        const cells = days.map((d, i) => {
          const out = d < f || d > l;
          if (i === 5) return { d, out, lv: out ? [] : (ix.duty[d] || []).map(u => (ix.S[u.s] || {}).name || '?'), al: [] };
          const dc = out ? { lv: [], al: [] } : dayCell(ix, d);
          return { d, out, lv: dc.lv.map(x => x.name), al: dc.al.map(x => ({ t: x.name, bg: satCol(x.u.d) || '#D9D9D9' })) };
        });
        const n = Math.max(8, ...cells.map(c => Math.max(Math.ceil(c.lv.length / 2), c.al.length)));
        days.forEach((d, i) => {
          const c0 = 2 + 3 * i, last = i === 5 ? c0 + 1 : c0 + 2, cl = cells[i], hol = H[d], cnt = cl.lv.length + cl.al.length;
          // 머리 줄 : 날짜 (+ 공휴일) · 인원
          const hb = cl.out ? OUT : i === 5 && satCol(d) ? satCol(d) : HEAD;
          ws.mergeCells(r, c0, r, c0 + 1);
          Object.assign(C(r, c0), { value: cl.out ? '' : (+d.slice(5, 7)) + '월 ' + (+d.slice(8)) + '일', font: { name: '맑은 고딕', size: 10, bold: true, color: { argb: hol ? 'FFC62828' : 'FF111827' } }, alignment: { horizontal: 'center', vertical: 'middle' } });
          if (i < 5) Object.assign(C(r, c0 + 2), { value: cl.out ? '' : hol ? hol.replace(/\(.*\)/, '') : cnt + '명', font: { name: '맑은 고딕', size: hol ? 8.5 : 10, bold: true, color: { argb: hol ? 'FFC62828' : 'FF4472C4' } }, alignment: { horizontal: 'center', vertical: 'middle', shrinkToFit: true } });
          else if (hol && !cl.out) C(r, c0).value += ' ' + hol.replace(/\(.*\)/, '');
          for (let c = c0; c <= last; c++) { C(r, c).fill = fill(hb); C(r, c).border = { top: med, bottom: thin, left: c === c0 ? med : undefined, right: c === last ? med : undefined }; }
          // 이름 칸 : 연차 = 왼쪽 위→아래, 넘치면 오른쪽 칸 / 대체 = 셋째 칸 (토요일은 두 칸에 토요근무자)
          for (let k = 0; k < n; k++) for (let c = c0; c <= last; c++) {
            const cell = C(r + 1 + k, c), j = c - c0;
            let v = '', bg = cl.out ? OUT : null;
            if (!cl.out) { if (j < 2) v = cl.lv[j * n + k] || ''; else { const a = cl.al[k]; if (a) { v = a.t; bg = a.bg; } } }
            cell.value = v; cell.font = Object.assign({}, F0, { size: 9.5 }); cell.alignment = { horizontal: 'center', vertical: 'middle', shrinkToFit: true };
            if (bg) cell.fill = fill(bg);
            cell.border = { top: thin, bottom: k === n - 1 ? med : thin, left: c === c0 ? med : thin, right: c === last ? med : thin };
          }
        });
        for (let k = 0; k <= n; k++) ws.getRow(r + k).height = 15;
        r += n + 1;
      });
      // 파트별 연차 기록
      const recs = info.leaves.filter(x => x.d2 >= f && x.d1 <= l && ix.S[x.s]).map(x => ({ x, s: ix.S[x.s], p: partName(ix.S[x.s].grp), n: leaveDays(x, H, f, l), k: leaveKind(x) }));
      recs.sort((a, b) => (PART_ORDER.indexOf(a.p) - PART_ORDER.indexOf(b.p)) || ko(a.s.name, b.s.name) || ko(a.x.d1, b.x.d1));
      const tot = {}; recs.forEach(o => (tot[o.s.name] = (tot[o.s.name] || 0) + (o.k ? 0 : o.n)));
      const hd = ['파트', '이름', '시작일', '종료일', '사유', '일수', '이달 합계'];
      hd.forEach((t, i) => { const c = C(3, L0 + i); c.value = t; c.font = { name: '맑은 고딕', size: 10, bold: true }; c.fill = fill('#E8EDF4'); c.border = box; c.alignment = { horizontal: 'center' }; });
      let rr = 4, lastP = null, lastN = null;
      if (!recs.length) { ws.mergeCells(4, L0, 4, L0 + 6); Object.assign(C(4, L0), { value: '이 달 연차 기록 없음', font: { name: '맑은 고딕', size: 10, color: { argb: 'FF9AA3B1' } } }); }
      recs.forEach(o => {
        if (o.p !== lastP) { ws.mergeCells(rr, L0, rr, L0 + 6); const c = C(rr, L0); c.value = o.p + '  (' + new Set(recs.filter(z => z.p === o.p).map(z => z.s.name)).size + '명)'; c.font = { name: '맑은 고딕', size: 10, bold: true }; c.fill = fill('#F1F4F8'); c.border = box; rr++; lastP = o.p; lastN = null; }
        const md2 = d => (+d.slice(5, 7)) + '/' + (+d.slice(8)) + '(' + WD[dow(d)] + ')';
        const v = [o.p, o.s.name, md2(o.x.d1), md2(o.x.d2), (o.x.r || '') + (o.x.h ? ' (' + o.x.h + ' 반차)' : '') + (o.x.t ? ' (훈련)' : '') + (o.k === '대체' ? ' [토요 대체 · ' + String(o.x.as || '').slice(5).replace('-', '/') + ' 토요근무 · 연차 아님]' : o.k ? ' [' + o.k + '휴가 · 연차 아님]' : ''), o.n, o.s.name !== lastN ? tot[o.s.name] : null];
        v.forEach((val, i) => { const c = C(rr, L0 + i); c.value = val; c.font = Object.assign({}, F0, i === 6 ? { bold: true } : i === 0 ? { color: { argb: 'FF6B7280' } } : {}); c.border = box; if (i >= 5) c.alignment = { horizontal: 'center' }; });
        lastN = o.s.name; rr++;
      });
    }
    if (!wb.worksheets.length) wb.addWorksheet('연차');
    return wb;
  }

  const api = { pad, ymd, toD, addDays, dow, diffDays, serial, fromSerial, ymOf, WD, mdLabel, ko, WEEK_COLORS, monthFirst, monthLast, excelBlocks, screenWeeks,
    monthSaturdays, tableSaturdays, holidayMap, isWork, leaveDays, leaveKind, dispName, index, dayCell, satWeek, gradeGroup, isLast, sortRank, makeAssigner, setCells, buildXlsx, readBook, parseWorkbook, buildCleanXlsx, EXCLUDE_GRADES, SORT_ORDER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LeaveCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
