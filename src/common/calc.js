/* =========================================================
 * 업무데이터 계산 + 엑셀 내보내기 (엑셀 원본 수식과 동일하게)
 * 브라우저/Node 공용
 * ========================================================= */
(function (root) {
  'use strict';

  // ---- 열 정의 (엑셀 날짜 시트 C~AT 열과 1:1) ----
  // kind: type=조립구분(하나만), ship=운송(하나만, 건당), case/cool=하나만(수량배), chk=체크(수량배), num=개수 입력
  const COLS = [
    ['C', 'type', '일반', 0], ['D', 'type', '특수', 0], ['D2', 'type', '프리', 0, 'D'], ['E', 'type', '추천', 0], ['E2', 'type', '웍스', 0, 'E'], ['F', 'type', '출고', 0], ['G', 'type', '반조', 0],   // v28.24 : 프리 · 웍스 따로 (엑셀은 D · E 칸에 합쳐 적음)
    ['H', 'ship', '방문', 0], ['I', 'ship', '퀵', 0], ['J', 'ship', '당일', 0],
    ['K', 'case', 'A', 12], ['L', 'case', 'B', 17], ['M', 'case', 'C', 21], ['N', 'case', 'D', 25], ['O', 'case', 'E', 30], ['P', 'case', 'F', 35],
    ['Q', 'cool', 'A', 2.5], ['R', 'cool', 'B', 5], ['S', 'cool', 'C', 7], ['T', 'cool', 'D', 13], ['U', 'cool', 'E', 16], ['V', 'cool', 'F', 22],
    ['W', 'num', 'A', 3], ['X', 'num', '-', 0], ['Y', 'num', 'C', 4.2], ['Z', 'num', '제거', 1],
    ['AA', 'chk', 'O/S', 6], ['AB', 'chk', 'D+M', 7], ['AC', 'chk', '재\n인증', 5], ['AD', 'chk', '안정화', 5], ['AE', 'chk', '안+\n삭제', 6], ['AF', 'chk', 'Bios\n+Up', 1.5],
    ['AG', 'chk', '검수', 5], ['AH', 'chk', '완충\n1', 3], ['AI', 'chk', '완충\n2', 4],
    ['AJ', 'num', '옵1', 1], ['AK', 'num', '옵2', 3], ['AL', 'num', '옵3', 4], ['AM', 'num', '옵4', 2], ['AN', 'num', '옵5', 5],
    ['AO', 'num', '난1', 1.5], ['AP', 'num', '-', 0], ['AQ', 'num', '난3', 4], ['AR', 'num', '특/추', 10],
    ['AS', 'num', '반조\n받음', -3], ['AT', 'num', '개인\n포장', 5],
    // v28.48 : 추가 항목 10칸 (항목 설정에서 이름 · 구분을 넣으면 그 묶음 끝에 생김 · 엑셀 양식에는 칸이 없어 엑셀에는 안 들어감)
    ['N1', 'chk', '-', 0], ['N2', 'chk', '-', 0], ['N3', 'chk', '-', 0], ['N4', 'chk', '-', 0], ['N5', 'chk', '-', 0],   // v28.49 : N1~N5 체크형 · N6~N10 개수형
    ['N6', 'num', '-', 0], ['N7', 'num', '-', 0], ['N8', 'num', '-', 0], ['N9', 'num', '-', 0], ['N10', 'num', '-', 0],
  ].map(([c, kind, label, min, xl]) => ({ c, kind, label, min, rate: min / 30, xl: xl || c, v: !!xl, ext: /^N\d+$/.test(c) }));
  const COL = {}; COLS.forEach(x => (COL[x.c] = x));
  // 항목별 분 : 기본값(원본 엑셀) + 관리자가 귀속월별로 바꾼 값
  const DEFAULT_MINS = {}; COLS.forEach(x => (DEFAULT_MINS[x.c] = x.min));
  function minsMap(over) {
    const m = Object.assign({}, DEFAULT_MINS);
    if (over) for (const k in over) if (k in m && over[k] !== '' && over[k] != null && isFinite(+over[k])) m[k] = +over[k];
    return m;
  }

  const GROUPS = [
    ['조립 구분', 'C', 'G'], ['운송 방법', 'H', 'J'], ['케이스', 'K', 'P'], ['쿨러', 'Q', 'V'], ['케이스 쿨러', 'W', 'Z'],
    ['운영체제', 'AA', 'AF'], ['출고 + 완충', 'AG', 'AI'], ['제조+옵션변경', 'AJ', 'AL'], ['조립+추가', 'AM', 'AN'],
    ['난이도 추가', 'AO', 'AR'], ['반조 + 개포', 'AS', 'AT'], ['추가 항목', 'N1', 'N10'],
  ];
  const EXCLUSIVE = { type: ['C', 'D', 'D2', 'E', 'E2', 'F', 'G'], ship: ['H', 'I', 'J'], case: ['K', 'L', 'M', 'N', 'O', 'P'], cool: ['Q', 'R', 'S', 'T', 'U', 'V'] };
  const TIPS = {
    K: '상단/미니타워 > 예시 라피네/V200', L: '하단/선정리 기본형 > 예시 D6/U30', M: '하단/팬 5V 연결/B와D 중간 난이도(케이스는 크나 선정리 기본형) > 예시 DS900/UH40',
    N: 'C급대비 선정리 난이도 높음/허브 장착 케이스 > 예시 DLX21/3100M', O: 'FLUX PRO급 크기&무게 선정리 난이도 기본', P: 'FLUX PRO급 크기&무게 케이스 선정리 난이도 상',
    Q: 'AG 400 기준 싱글 공랭 기본형 + 쌍팬 일체형 (오쓰 CV620)', R: '(팬2개 장착) 쌍팬 기본형 (어쎄신 120 SE)', S: '(팬2개 장착) + 5V 선정리 (쌍철봉)',
    T: '기본수냉(라디에이터+팬 일체형)', U: '수냉 팬 별도 장착/수냉 5V', V: '수냉쿨러중 컨트롤러가 포함',
    W: '기본형 케이스 쿨러/팬2개 일체형일 경우', Y: '5V 선정리 필요한 경우', Z: '케이스 기본 쿨러 제거할 경우',
    F: '제조사용 완제품 출고 — 검수 또는 케이스 검수(B·C·D · E·F)까지 체크해야 출고 수량에 들어감 (검수 없으면 OS·안정화 등 작업 환산만 인정)',
    AA: 'COEM+일반DOEM 설치건', AB: 'DOEM+마에스트로', AC: 'O/S 재인증건', AD: '안정화 테스트건', AE: 'O/S미구매 안정화 테스트건', AF: '바이오스 업데이트',
    AG: '부팅후 사진촬영/완충없이 케이스 박스에 담아 송장 붙이는 시간까지/제조완포 포함', AH: 'A,B,C,D,E 급(완충)', AI: '케이스 F급 이상(완충)',
    AJ: 'SSD, 메모리 간단변경', AK: '쌍팬 쿨러 제거후 메모리 변경 / 박스 제외건', AL: '그래픽 탈거후 SSD 변경',
    AM: 'HDD, ODD추가 / 기타 장치 추가 (랜카드, 시리얼카드)', AN: '와이파이 모듈 추가', AO: '모듈파워/그래픽카드 LP 변경/그래픽 지지대 장착',
    AQ: 'A급 케이스에 쌍팬 또는 풀보드 장착할 경우/메모리 조립형 방열판 장착', AR: 'S/W테스트 / 5090그래픽카드 포장',
    AS: '반조립된 주문건 처리시', AT: '당일/경동/새벽/개인택배 포장건',
  };
  const TARGETS = [8, 9, 10, 11, 12, 13, 13.5, 14, 14.5, 15, 15.5, 16, 16.5, 17, 17.5, 18, 18.5, 19];
  const OT_LIST = []; for (let i = 0; i <= 180; i += 10) OT_LIST.push(i);
  const OTHER = [['K7', '포장지원'], ['M7', '정리지원'], ['O7', '청 소'], ['Q7', '담당/교육'], ['S7', '불량처리'], ['U7', '기타시간']];
  const GROUP_LIST = ['1그룹', '2그룹', '3그룹', '4그룹', '라인', '제조', '안정화', '지원', '출력', '영상'];
  const MAX_ROWS = 120, BASE_ROWS = 50, MAX_DAYS = 30;

  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };

  // 바코드 변환 (엑셀 매크로와 동일)
  function normOrder(v) {
    let s = String(v == null ? '' : v).trim();
    if (s.length >= 12) {
      if (s[0] === '2') s = s.substr(1, 9);
      else if (s[0] === '1') s = s.substr(1, 8);
    }
    return s;
  }

  // v28.7 : 제조 라벨 QR "시리얼|제조번호|구역" (예 7951_26101381|151841163|E-13)
  function parseMfg(v) {
    const p = String(v == null ? '' : v).trim().split('|').map(x => x.trim());
    if (p.length >= 2 && /^\S+_\d{4,}$/.test(p[0]) && /^\d{5,}$/.test(p[1])) return { sn: p[0], no: p[1], zone: p[2] || '' };
    return null;
  }
  function snRange(sn) {
    const L = (sn || []).slice().sort(); if (!L.length) return '';
    if (L.length === 1) return L[0];
    const a = L[0], b = L[L.length - 1]; let k = 0; while (k < a.length && a[k] === b[k]) k++;
    return a + '~' + b.slice(Math.min(k, b.length - 2)) + ' (' + L.length + '대)';
  }

  // v28.24 : 수량 나누기 — 조립(일반 · 특수 · 프리 · 추천 · 웍스) / 반조 / 제조사용(출고)
  const ASM = ['C', 'D', 'D2', 'E', 'E2'];
  const asmQty = r10 => ASM.reduce((a, c) => a + num((r10 || {})[c]), 0);
  // src = 하루 요약(sum) 또는 월 계산 결과 : ta(제조 줄 뺀 조립 구분 수량)가 있으면 그걸, 없으면(예전 기록) r10
  function qtyParts(src) { src = src || {}; const T = src.ta || src.r10 || {}, R = src.r10 || {}; return { asm: asmQty(T), ban: num(T.G), ship: num(T.F), mfg: num(src.mq), by: ASM.map(c => [c, num(T[c])]), os: 'OS' in T ? num(T.OS) : num(R.AA) + num(R.AB), st: 'ST' in T ? num(T.ST) : num(R.AD) + num(R.AE) }; }   // v29.51 : os · st (예전 기록은 r10 근사)
  // v29.51 : 출고(F)는 검수(AG)까지 체크된 줄만 = 제조사용 출고 / 검수 없는 출고 체크는 중간 작업(환산만) · OS · ST = 그날 OS(O/S·D+M) · 안정화(안정화·안+삭제) 작업 대수 (줄당 한 번)
  // v33.96 : 출고(F) = 검수(AG) 또는 케이스 검수 N3(B·C·D) · N4(E·F) 체크된 줄 (11/25 기간부터 N3·N4 = 검수+완충)
  // v36.83 : 조립수량 = 케이스(K~P)나 쿨러(Q~V)를 체크한 줄만. 조립 구분만 체크한 검수 · OS · 옵션 줄은 점수만 넣고 대수에서 뺌 (12월 귀속 11/25부터 · 그 전 날짜는 예전 기준)
  const ASM_FROM = '2026-11-25', BUILD_COLS = EXCLUSIVE.case.concat(EXCLUSIVE.cool);
  const isBuilt = m => BUILD_COLS.some(c => (m || {})[c]);
  function typeCounts(doc, date) { const strict = !date || date >= ASM_FROM, ta = { OS: 0, ST: 0 }; (doc.rows || []).forEach(r => { if (!r || r.k === '제조' || String(r.o || '').trim() === '' || r.q === '' || r.q == null) return; const m = r.m || {}, q = num(r.q); for (const c of EXCLUSIVE.type) if (m[c]) { if (c === 'F' ? (m.AG || m.N3 || m.N4) : c === 'G' || !strict || isBuilt(m)) ta[c] = (ta[c] || 0) + q; break; } if (m.AA || m.AB) ta.OS += q; if (m.AD || m.AE) ta.ST += q; }); return ta; }
  const QLAB = { C: '일반', D: '특수', D2: '프리', E: '추천', E2: '웍스' };
  function emptyDay(dateStr) {
    const dow = new Date(dateStr + 'T00:00:00').getDay();
    return { kind: (dow === 6 || dow === 0) ? '휴일' : '평일', days: 1, ot: 0, meal: '-', asmOt: 0, other: {}, rows: [], lay: 2 };   // lay 2 = 프리 · 웍스 따로 쓰는 새 입력표
  }

  // ---- 하루 계산 (엑셀 날짜 시트 1~10행과 동일) ----
  function calcDay(doc, target, mins) {
    const M = minsMap(mins), rt = c => M[c] / 30;
    const r10 = {}, r9 = {}, t = {}; let gq = 0;
    COLS.forEach(x => (r10[x.c] = 0));
    EXCLUSIVE.type.forEach(c => (r9[c] = 0));
    (doc.rows || []).forEach(row => {
      // 엑셀 매크로와 동일 : 주문번호와 수량이 모두 있어야 계산
      if (!row || (row.k !== '제조' && String(row.o || '').trim() === '') || row.q === '' || row.q == null) return;
      const q = num(row.q), m = row.m || {};
      let typeCol = null, score = 0;
      for (const c of EXCLUSIVE.type) if (m[c]) { typeCol = c; r10[c] += q; break; }
      COLS.forEach(x => {
        if (x.kind === 'type') return;
        const v = m[x.c];
        if (!v) return;
        const n = x.kind === 'ship' ? 1 : x.kind === 'num' ? num(v) : q;
        r10[x.c] += n; score += rt(x.c) * n;
        if (typeCol) t[x.c] = (t[x.c] || 0) + n;          // 조립구분이 있는 줄의 개수 (점수 바뀌어도 다시 계산할 수 있게)
      });
      if (typeCol) {
        if (typeCol === 'G') { score += q * 0.1; gq += q; }
        r9[typeCol] += score;
      }
    });
    const o = doc.other || {};
    const otherMin = OTHER.reduce((s, [k]) => s + num(o[k]), 0);
    const w7 = otherMin / 30;
    const sumType = EXCLUSIVE.type.reduce((a, c) => a + r9[c], 0);
    const pv = num(doc.prod && doc.prod.v);                              // v28.62 : 생산업무 확정 배분 (라인 공동실적)
    const e2 = sumType + w7 + pv;
    const g2 = asmQty(r10);
    const e4 = Math.max(0, num(doc.ot) - (doc.meal === 'O' ? 10 : 0));
    const work = doc.kind === '휴일' ? 0 : num(doc.days);
    const hol = doc.kind === '휴일' ? num(doc.days) : 0;
    const f6 = work + hol + num(doc.asmOt) / 60 / 8.5;
    const f7 = f6 ? (sumType + w7 + pv) / f6 : 0;
    const c8 = target ? f7 / target : null;
    return { r9, r10, t, gq, w7, e2, g2, e4, f6, f7, c8, otherMin, pv, qty: g2, orders: (doc.rows || []).filter(r => r && String(r.o || '').trim()).length };
  }

  // 서버에 함께 저장하는 요약 (관리 화면 월 집계용)
  function daySummary(doc, mins, date) {
    const d = calcDay(doc, 0, mins);
    const r10 = {}; COLS.forEach(x => { if (d.r10[x.c]) r10[x.c] = d.r10[x.c]; });
    const o = {}; OTHER.forEach(([k]) => { if (num((doc.other || {})[k])) o[k] = num(doc.other[k]); });
    const mf = (doc.rows || []).filter(r => r && r.k === '제조' && r.q !== '' && r.q != null);          // v28.7 : 제조 건수 · 대수 (주문과 나눠 보기용)
    return { mfgCalc: 1, r10, ta: typeCounts(doc, date), t: d.t, gq: d.gq, d: num(doc.days), e2: d.e2, e4: d.e4, h7: num(doc.asmOt), f7: d.f7, o, n: d.orders, mf: mf.length, mq: mf.reduce((a, r) => a + num(r.q), 0), kind: doc.kind, ...(d.pv ? { prod: d.pv } : {}), ...(doc && doc._pay ? { pay: 1 } : {}) };   // v34.29 : 토요 수당근무 표시 (서버가 정한 값 · 저장되지 않는 표시)
  }
  // 저장된 요약으로 그날 기본환산·평가평균을 그 달 점수로 다시 계산 (예전 요약은 저장값 사용)
  function sumDay(s, mins) {
    if (!s || !s.t) return { e2: num(s && s.e2), f7: num(s && s.f7) };
    const M = minsMap(mins); let sc = num(s.gq) * 0.1;
    for (const c in s.t) sc += num(s.t[c]) * (M[c] || 0) / 30;
    const w7 = OTHER.reduce((a, [k]) => a + num((s.o || {})[k]), 0) / 30;
    const e2 = sc + w7 + num(s.prod), f6 = num(s.d) + num(s.h7) / 60 / 8.5;   // v28.62 : 생산업무 배분 포함
    return { e2, f7: f6 ? e2 / f6 : 0 };
  }

  // ---- v28.72 : 휴일근무 (연휴 임시 출근 · 일요일 단축근무) — 근무일 수에 넣지 않고 실적만 총량에 더함 (토요 가산 없음)
  // 적용 : from(10월 귀속월 시작일) 이후 · 일요일은 자동 · 그 밖의 날은 관리자가 등록한 날짜
  let HW = { from: '9999-12-31', set: new Set() };
  function setHW(list, from) { HW = { from: from || '9999-12-31', set: new Set((list || []).map(x => typeof x === 'string' ? x : x && x.d).filter(Boolean)) }; }
  const isHW = d => !!d && d >= HW.from && (HW.set.has(d) || new Date(d + 'T00:00:00').getDay() === 0);
  const PAY_FROM = '2026-12-01';   // v34.29 : 토요 수당근무 적용 시작 (12월 귀속월)

  // ---- v36.90 : 실제평균 = 실제로 일한 시간 대비 성과 (양매니저님 12/28 · 12월 귀속부터, 그 전 달은 예전 계산)
  //  실적(조립 · 배분 · 기타시간, 토요 가산 25% 뺌) ÷ (근무일 + 실제 야근/510분 + 수당근무 시간) · 지원 · 교육으로 평균을 채운 날은 빼서 본인 평균과 같게
  //  수당근무 : 9시 시작, 점심 18시까지 1시간 · 그 전 퇴근 30분 (수당 통계와 같음) → 8시간 = 1일 (일반 토요근무도 1일)
  const REAL_FROM = '2026-11-25';
  const payDay = hh => { const h = num(hh); return h > 9.5 && h < 18 ? (h - 9.5) / 8 : 1; };

  // ---- 월 계산 (엑셀 통계 시트와 동일) ----
  // items: [{date:'yyyy-mm-dd', sum: daySummary}]  (날짜순)
  const dayWeight = s => num(s?.d) === 0.5 ? 0.5 : 1;
  function calcMonth(items, target, mins) {
    const M = minsMap(mins);
    items = items.slice().sort((a, b) => a.date < b.date ? -1 : 1);
    let c4 = 0, d4 = 0; const osum = {}; OTHER.forEach(([k]) => (osum[k] = 0));
    const r10 = {}; COLS.forEach(x => (r10[x.c] = 0)); const ta = {}; EXCLUSIVE.type.forEach(c => (ta[c] = 0));
    let supportWork = 0;
    let sumAU = 0, sumAV = 0, sumAW = 0, sumP = 0, otCount = 0, mf = 0, mq = 0, z = 0, zAV = 0, zAU = 0, hwN = 0, payN = 0, rq = 0, rd = 0;   // v28.18 : z = 실적 0인 날 (지원 등) — 근무일엔 넣고 평균에선 뺌
    const daily = items.map(it => {
      const s = it.sum, dow = new Date(it.date + 'T00:00:00').getDay(), hwd = isHW(it.date), pay = !hwd && !!(s && s.pay) && dow === 6 && it.date >= PAY_FROM, hw = hwd || pay;   // v34.29 : 수당근무 = 휴일근무처럼 근무일에 안 넣고 실적만 더함 (토요 가산은 유지)
      const weight = dayWeight(s);
      if (pay) payN += weight;
      if (hw) hwN += weight; else if (dow === 6) d4 += weight; else c4 += weight;
      OTHER.forEach(([k]) => (osum[k] += num((s.o || {})[k])));
      const replacedSupport = it._adj?.kind === 'support' && it._adj.base != null;
      COLS.forEach(x => {
        const quantity = num((s.r10 || {})[x.c]);
        r10[x.c] += quantity;
        if (replacedSupport && x.kind !== 'type') supportWork += quantity * M[x.c] / 30;
      });
      { const T = s.ta || s.r10 || {}; EXCLUSIVE.type.forEach(c => (ta[c] += num(T[c]))); }   // v28.24 : 제조 줄 뺀 조립 구분 수량 (예전 기록은 r10)
      sumAU += num(s.e4); sumAV += num(s.h7); if (num(s.e4) > 0) otCount++; sumP += num(s.prod);   // v28.62 : 생산업무 배분
      const sd = sumDay(s, mins);
      const aw = !hwd && (dow === 6 || dow === 0) && sd.e2 ? sd.e2 * 0.25 : 0;
      const zero = !(Math.abs(sd.e2) > 1e-9); if (zero && !hw) { z += weight; zAV += num(s.h7); zAU += num(s.e4); }
      sumAW += aw; mf += num(s.mf); mq += num(s.mq);
      if (!zero && !(it._adj && it._adj.base != null && (it._adj.kind === 'support' || it._adj.kind === 'training'))) { rq += sd.e2; rd += (pay ? payDay(s.ph) : weight) + num(s.e4) / 510; }
      return { date: it.date, dow, zero, hw, pay, weight, f7: sd.f7, e2: sd.e2, e4: num(s.e4), h7: num(s.h7), n: s.n || 0, mf: num(s.mf), mq: num(s.mq), kind: s.kind, aw };
    });
    const days = c4 + d4 + hwN;
    const otherTotal = OTHER.reduce((a, [k]) => a + osum[k], 0);
    const ev = Math.max(0, days - z - hwN);                             // v28.72 : 휴일근무 날은 평가 일수에서 뺌                                   // 평가에 들어가는 날
    const w7 = ev ? (otherTotal / 30) / ev : 0;
    let sumH_AT = 0;
    COLS.forEach(x => { if (x.kind !== 'type') sumH_AT += r10[x.c] * M[x.c] / 30; });
    sumH_AT += sumP - supportWork;
    const cd = c4 + d4, ce = Math.max(0, cd - z);
    const g4 = ce ? sumAW / ce : 0;
    const f6 = ce + (sumAV - zAV) / 60 / 8.5;
    const f7 = (f6 ? sumH_AT / f6 : 0) + g4 + w7;
    const i6 = ce + (sumAU - zAU) / 60 / 8.5;
    const rn = items.some(it => it.date >= REAL_FROM);
    const i7 = !rn ? (i6 ? sumH_AT / i6 : 0) + g4 + w7 : rd ? rq / rd : (i6 ? sumH_AT / i6 : 0) + w7;
    const e2 = (ce ? sumH_AT / ce : 0) + g4;
    const g2 = asmQty(r10);
    return {
      days, c4, d4, z, ev, ot: (sumAV - zAV) / 60 / 8.5, otMin: sumAV - zAV, hw: hwN, pay: payN, osum, otherTotal, w7, r10, ta, sumH_AT, prodT: sumP, g4, f6, f7, i6, i7, rn, rq, rd, e2, g2,
      e4: sumAU, f4: otCount, c8: target ? f7 / target : null, daily, truncated: false, mf, mq,   // v28.9 : 제조 건수 · 대수
    };
  }

  // ---- 날짜 도우미 ----
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const addDays = (s, k) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + k); return ymd(d); };
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const sheetName = s => { const d = new Date(s + 'T00:00:00'); return (d.getMonth() + 1) + '월' + d.getDate() + '일'; };
  const serial = s => { const [y, m, d] = s.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000); };

  // ---- 엑셀 내보내기 ----
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function fillCells(xml, values, dropAfterRow, maxCol) {
    // values: {ref: number|string}.  템플릿의 빈칸 <c r="X1" s="n"/> 만 채운다
    return xml.replace(/<c r="([A-Z]+)(\d+)"( s="\d+")?\/>/g, (m, c, r, s) => {
      const ref = c + r;
      if (dropAfterRow && +r > dropAfterRow && colN(c) <= maxCol) return '';
      if (!(ref in values)) return m;
      const v = values[ref];
      s = s || '';
      if (v === null || v === undefined || v === '') return m;
      if (typeof v === 'number') return '<c r="' + ref + '"' + s + '><v>' + v + '</v></c>';
      return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
    });
  }
  // 3행(분) 값을 그 달 점수로 바꿈 (날짜 시트·통계 시트 모두 숫자로)
  function setMinsRow(xml, M) {
    COLS.forEach(x => {
      if (x.kind === 'type' || x.ext) return;
      xml = xml.replace(new RegExp('<c r="' + x.c + '3"( s="\\d+")?(?:/>|>(?:(?!</c>).)*</c>)'), (m, st) => '<c r="' + x.c + '3"' + (st || '') + '><v>' + M[x.c] + '</v></c>');
    });
    return xml;
  }
  // v28.24 : 빈 칸(X · AP)에 이름을 붙였으면 엑셀 제목 칸도 그 이름으로
  function setNames(xml, names) {
    if (!names) return xml;
    Object.keys(names).forEach(c => { const t = String(names[c] || '').trim(); if (!t) return;
      xml = xml.replace(new RegExp('<c r="' + c + '(1[0-5]|[1-9])"( s="\\d+")? t="s"><v>(\\d+)</v></c>', 'g'), (m, row, st, k) => SST_DASH.has(+k) ? '<c r="' + c + row + '"' + (st || '') + ' t="inlineStr"><is><t>' + esc(t) + '</t></is></c>' : m); });
    return xml;
  }
  let SST_DASH = new Set();
  function setTips(xml, tips) {
    if (!tips) return xml;
    return xml.replace(/<hyperlink ref="([A-Z]+)13"([^>]*?) tooltip="[^"]*"/g, (m, c, mid) => tips[c] ? '<hyperlink ref="' + c + '13"' + mid + ' tooltip="' + esc(tips[c]) + '"' : m);
  }
  function colN(c) { let n = 0; for (const ch of c) n = n * 26 + ch.charCodeAt(0) - 64; return n; }

  async function buildXlsx(JSZip, templateB64, info) {
    // 기존 업무데이터 엑셀 양식은 날짜 시트 30개까지만 지원한다. 조용히 누락시키지 않는다.
    if (info.days.length > MAX_DAYS) throw new Error('이 엑셀 양식은 최대 ' + MAX_DAYS + '일까지 지원합니다. 자료 누락을 막기 위해 다운로드를 중단했습니다 (현재 ' + info.days.length + '일)');
    if (info.days.some(x => (x.doc.rows || []).filter(r => r && (String(r.o || '').trim() || r.memo)).length > MAX_ROWS)) throw new Error('엑셀 한 날짜는 최대 ' + MAX_ROWS + '행입니다. 초과 자료가 있어 내보내기를 중단했습니다');
    // info: {name, ym:'2026-11', target, days:[{date, doc}]}
    const tpl = await JSZip.loadAsync(templateB64, { base64: true });
    const T = async p => tpl.file(p).async('string');
    let [stat, start, end, day] = await Promise.all([T('tpl/stat.xml'), T('tpl/start.xml'), T('tpl/end.xml'), T('tpl/day.xml')]);
    const M = minsMap(info.mins);
    { const ss = await T('xl/sharedStrings.xml'), L = []; ss.replace(/<si>([\s\S]*?)<\/si>/g, (m, x) => { L.push(x.replace(/<[^>]+>/g, '').trim()); return m; }); SST_DASH = new Set(L.map((t, i) => t === '-' ? i : -1).filter(i => i >= 0)); }
    day = setNames(setTips(setMinsRow(day, M), info.tips), info.names); stat = setNames(setMinsRow(stat, M), info.names);
    const days = info.days.slice().sort((a, b) => a.date < b.date ? -1 : 1).slice(0, MAX_DAYS);
    const out = new JSZip();
    const F = (p, d) => out.file(p, d, { createFolders: false });
    for (const p of ['xl/styles.xml', 'xl/theme/theme1.xml', 'xl/sharedStrings.xml']) F(p, await T(p));

    const sheets = [{ name: '통계', xml: null }, { name: '시작', xml: start }];
    const monthItems = [];
    for (const it of days) {
      const doc = it.doc, nm = sheetName(it.date);
      const v = {};
      const kindCell = doc.kind === '휴일' ? 'D4' : 'C4';
      v[kindCell] = (num(doc.days) || 1) + '일';
      v.F4 = num(doc.ot); v.G4 = doc.meal || '-';
      const zeroDay = !(Math.abs(sumDay(daySummary(doc, info.mins), info.mins).e2) > 1e-9);       // v28.18 : 실적 0인 날은 조립 야근을 평균에 안 넣음 (웹과 같게)
      if (num(doc.asmOt) && !zeroDay) v.H7 = num(doc.asmOt);
      OTHER.forEach(([k]) => { if (num((doc.other || {})[k])) v[k] = num(doc.other[k]); });
      const rows = (doc.rows || []).filter(r => r && (String(r.o || '').trim() || r.memo));
      rows.slice(0, MAX_ROWS).forEach((r, i) => {
        const rr = 14 + i;
        if (r.k === '제조' || String(r.o || '').trim()) v['A' + rr] = (r.k === '제조' ? '제조 ' : '') + String(r.o);
        if (r.q !== '' && r.q != null) v['B' + rr] = num(r.q);
        COLS.forEach(x => { const mv = (r.m || {})[x.c]; if (mv && !x.ext) v[x.xl + rr] = x.kind === 'num' ? num(mv) : 1; });   // 프리 → D(특수프리) · 웍스 → E(추천웍스)
        const mm2 = [r.k === '제조' && (r.sn || []).length ? snRange(r.sn) : '', r.memo || ''].filter(Boolean).join(' · ');
        if (mm2) v['AU' + rr] = mm2;
      });
      const nRows = Math.min(MAX_ROWS, Math.max(BASE_ROWS, Math.ceil(rows.length / 5) * 5));
      let xml = fillCells(day, v, 13 + nRows, 47);
      xml = xml.split("'__SHEET__'!").join("'" + nm + "'!");
      if (doc.kind === '휴일') xml = xml.replace('<dimension ', '<sheetPr><tabColor rgb="FFFF0000"/></sheetPr><dimension ');
      sheets.push({ name: nm, xml });
      monthItems.push({ date: it.date, sum: Object.assign(daySummary(doc, info.mins, it.date), (info.payh || {})[it.date] > 1 ? { ph: +info.payh[it.date] } : {}) });
    }
    sheets.push({ name: '끝', xml: end });

    // 통계 시트 : 매크로(Worksheet_Activate)가 채우던 값을 그대로 채움
    const mc = calcMonth(monthItems, num(info.target), info.mins);
    const sv = {};
    days.forEach((it, i) => (sv['A' + (14 + i)] = serial(it.date)));
    if (num(info.target)) sv.C2 = num(info.target);
    { const zs = mc.daily.filter(d => d.zero && !d.hw && d.dow === 6).reduce((n, d) => n + d.weight, 0), zw = mc.z - zs; sv.C4 = Math.max(0, mc.c4 - zw); sv.D4 = Math.max(0, mc.d4 - zs); }   // v28.18 : 실적 0인 날 빼고 (웹 평가평균과 같게)
    OTHER.forEach(([k]) => (sv[k] = mc.osum[k]));
    sv.W7 = mc.w7;
    sheets[0].xml = fillCells(stat, sv);
    if (mc.rn) {   // v36.90 : 실제평균 = (실적 + 기타시간) ÷ 실제 일한 날 (토요 가산 뺌 · 수당근무 시간 더함)
      const ex = Math.max(0, Math.round((mc.rd - (mc.i6)) * 1e4) / 1e4);
      sheets[0].xml = sheets[0].xml.replace('(C4 + D4) + (SUM($AU$14:$AU$43) / 60 / 8.5)', '(C4 + D4) + (SUM($AU$14:$AU$43) / 60 / 8.5) + ' + ex).replace('IFERROR((SUM($H$9:$AT$9) / $I$6), 0) + G4 + W7', 'IFERROR((SUM($H$9:$AT$9) + (K7+M7+O7+Q7+S7+U7) / 30) / $I$6, 0)');
    }
    // v28.72 : 휴일근무 — 통계 시트 토요 가산(AW열) 식에서 일요일 · 등록한 휴일근무일 빼기 (10월 귀속월부터 · 웹 계산과 같게)
    if (days.length && days[0].date >= HW.from) {
      const L = days.filter(it => isHW(it.date)).map(it => serial(it.date));
      sheets[0].xml = sheets[0].xml.replace(/OR\(WEEKDAY\(\$A(\d+)\)=7, WEEKDAY\(\$A\1\)=1\)/g, (m, r) => L.length ? `AND(WEEKDAY($A${r})=7, ISNA(MATCH($A${r}, {${L.join(',')}}, 0)))` : `WEEKDAY($A${r})=7`);
    }

    // 통합문서 구성
    let wbSheets = '', wbRels = '', ct = '';
    sheets.forEach((s, i) => {
      const n = i + 1;
      F('xl/worksheets/sheet' + n + '.xml', s.xml);
      wbSheets += '<sheet name="' + esc(s.name) + '" sheetId="' + n + '" r:id="rId' + n + '"/>';
      wbRels += '<Relationship Id="rId' + n + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + n + '.xml"/>';
      ct += '<Override PartName="/xl/worksheets/sheet' + n + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    });
    const k = sheets.length;
    wbRels += '<Relationship Id="rId' + (k + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '<Relationship Id="rId' + (k + 2) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>' +
      '<Relationship Id="rId' + (k + 3) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>';
    F('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr defaultThemeVersion="166925"/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="12180" tabRatio="772" activeTab="0"/></bookViews><sheets>' + wbSheets + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
    F('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + wbRels + '</Relationships>');
    F('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + ct + '<Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>');
    F('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    F('docProps/core.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>업무데이터</dc:title><dc:creator>' + esc(info.name) + '</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>');
    F('docProps/app.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Microsoft Excel</Application></Properties>');
    return out;
  }
  function fileName(name, ym) {
    const [y, m] = ym.split('-').map(Number);
    return String(y).slice(2) + '년 ' + m + '월 업무데이터_' + name + '.xlsx';
  }


  // ---- 기존 엑셀(.xlsm/.xlsx) 읽기 → 날짜별 doc ----
  function colN2(c) { let n = 0; for (const ch of c) n = n * 26 + ch.charCodeAt(0) - 64; return n; }
  function xmlText(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&'); }
  async function parseWorkbook(JSZip, data, today) {
    const z = await JSZip.loadAsync(data);
    const rd = async p => (z.file(p) ? z.file(p).async('string') : '');
    const wb = await rd('xl/workbook.xml'), rels = await rd('xl/_rels/workbook.xml.rels');
    if (!wb) throw new Error('엑셀 파일이 아닙니다');
    const relMap = {};
    rels.replace(/<Relationship\b[^>]*>/g, m => { const id = (m.match(/Id="([^"]+)"/) || [])[1], t = (m.match(/Target="([^"]+)"/) || [])[1]; if (id && t) relMap[id] = t.replace(/^\/?xl\//, '').replace(/^\//, ''); return m; });
    const sst = [];
    (await rd('xl/sharedStrings.xml')).replace(/<si>([\s\S]*?)<\/si>/g, (m, inner) => { let t = ''; inner.replace(/<t[^>]*>([\s\S]*?)<\/t>/g, (a, b) => (t += b)); sst.push(xmlText(t)); return m; });
    const sheets = [];
    wb.replace(/<sheet\b[^>]*>/g, m => { const name = xmlText((m.match(/name="([^"]+)"/) || [])[1] || ''), rid = (m.match(/r:id="([^"]+)"/) || [])[1]; sheets.push({ name, path: 'xl/' + relMap[rid] }); return m; });
    const ty = +today.slice(0, 4), out = [];
    for (const sh of sheets) {
      const mm = sh.name.replace(/\s/g, '').match(/^(\d{1,2})월(\d{1,2})일$/);
      if (!mm) continue;
      const xml = await rd(sh.path); if (!xml) continue;
      const V = {};
      xml.replace(/<c r="([A-Z]+)(\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (m, col, row, attr, body) => {
        row = +row; const cn = colN2(col);
        if (!((row >= 14 && row <= 133 && cn <= 47) || (row <= 7 && cn <= 21))) return m;
        if (!body) return m;
        const t = (attr.match(/t="(\w+)"/) || [])[1];
        let v = null;
        if (t === 's') { const k = body.match(/<v>(\d+)<\/v>/); if (k) v = sst[+k[1]]; }
        else if (t === 'inlineStr') { let s = ''; body.replace(/<t[^>]*>([\s\S]*?)<\/t>/g, (a, b) => (s += b)); v = xmlText(s); }
        else { const k = body.match(/<v>([^<]*)<\/v>/); if (k) v = t === 'str' || t === 'e' ? xmlText(k[1]) : (t === 'b' ? k[1] : (isFinite(+k[1]) ? +k[1] : xmlText(k[1]))); }
        if (v !== null && v !== '') V[col + row] = v;
        return m;
      });
      const nm = x => { if (x == null) return 0; const n = parseFloat(String(x).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
      const hol = V.D4 != null && String(V.D4).trim() !== '' && nm(V.D4) !== 0;
      const doc = { kind: hol ? '휴일' : '평일', days: nm(hol ? V.D4 : V.C4) || 1, ot: nm(V.F4), meal: ['O', 'X'].includes(String(V.G4 || '').trim()) ? String(V.G4).trim() : '-', asmOt: nm(V.H7), other: {}, rows: [] };
      OTHER.forEach(([k]) => { const v = nm(V[k]); if (v) doc.other[k] = v; });
      for (let r = 14; r <= 133; r++) {
        let o = V['A' + r]; const hasMemo = V['AU' + r] != null && String(V['AU' + r]).trim() !== '';
        if ((o == null || String(o).trim() === '') && !hasMemo) continue;   // 주문번호도 메모도 없으면 건너뜀
        if (o == null) o = '';
        if (typeof o === 'number') o = String(o);
        const row = { o: String(o).trim(), q: V['B' + r] == null ? '' : nm(V['B' + r]), m: {}, memo: V['AU' + r] ? String(V['AU' + r]) : '' };
        if (/^제조\s*/.test(row.o)) { row.o = row.o.replace(/^제조\s*/, ''); row.k = '제조'; }
        COLS.forEach(x => {
          if (x.v || x.ext) return;                                        // 프리 · 웍스는 예전 엑셀에 칸이 없음 (특수프리 · 추천웍스 칸 그대로)
          const v = V[x.c + r]; if (v == null || String(v).trim() === '') return;
          if (x.kind === 'num') { const n = nm(v); if (n) row.m[x.c] = n; }
          else { const s = String(v).trim().toUpperCase(); if (s === 'V' || s === '1' || s === 'TRUE' || s === 'O') row.m[x.c] = 1; }
        });
        if (!row.memo) delete row.memo;
        doc.rows.push(row);
      }
      const M = +mm[1], D = +mm[2];
      let y = ty, date = y + '-' + pad(M) + '-' + pad(D);
      if (date > addDays(today, 45)) { y--; date = y + '-' + pad(M) + '-' + pad(D); }
      const ok = M >= 1 && M <= 12 && D >= 1 && D <= 31 && ymd(new Date(date + 'T00:00:00')) === date;
      out.push({ sheet: sh.name, date: ok ? date : '', doc });
    }
    return out;
  }


  // ---- v28.52 : 지원 보정 (2026년 11월 귀속부터) — 원본 요약은 그대로 두고 계산용 복사본만 만든다
  //  · 기타시간 6항목 합계 240분 이상 → 기타시간 점수 = 시간 × (전날까지 본인 평균 ÷ 8.5)  (30분당 1점 대신)
  //  · 지원 확인 및 업무지원 배정은 실적이 있어도 평균 대체. 별도 확인이 있으면 그 확인을 우선 적용.
  //  · 전날까지 평균 = 그 귀속월 첫날 ~ 전날 (보정된 날 포함) · 없으면 직전 귀속월 평균 · 둘 다 없으면 기존 계산
  const ADJ_START = '2026-11', ADJ_MIN = 240;
  const isSupportDay = (conf, task) => conf === 'support' || (!conf && !!task);
  const otherMinOf = s => OTHER.reduce((a, [k]) => a + num(((s || {}).o || {})[k]), 0);
  // items : 그 귀속월의 [{date, sum}] · o : { ym, mins, prev(직전월 평균|null), conf:{date:'support'|'training'|...}, asg:{date:task}, off:{date:true} }
  function adjustMonthLegacy(items, o) {
    o = o || {};
    const src = (items || []).slice().sort((a, b) => a.date < b.date ? -1 : 1);
    if (!o.ym || o.ym < ADJ_START) return { items: src, meta: {}, avg: src.length ? calcMonth(src, 0, o.mins).f7 : null, ev: src.length ? calcMonth(src, 0, o.mins).ev : 0, on: false };
    const conf = o.conf || {}, asg = o.asg || {}, off = o.off || {}, byDate = {};
    src.forEach(it => (byDate[it.date] = it));
    Object.keys(conf).forEach(d => { if ((conf[d] === 'training' || (o.supportAverage !== false && conf[d] === 'support')) && !byDate[d] && !off[d]) byDate[d] = { date: d, sum: null, virtual: true }; });
    Object.keys(asg).forEach(d => { if (o.supportAverage !== false && !byDate[d] && !off[d] && !conf[d]) byDate[d] = { date: d, sum: null, virtual: true, byAsg: true }; });
    const dates = Object.keys(byDate).sort(), out = [], meta = {};
    for (const d of dates) {
      const it = byDate[d], s0 = it.sum || { d: o.half?.[d] ? 0.5 : 1, t: {}, r10: {}, o: {}, e2: 0, f7: 0 }, raw = sumDay(s0, o.mins), min = otherMinOf(s0);
      const pre = out.length ? calcMonth(out, 0, o.mins) : null, hasPre = pre && pre.ev > 0;
      const base = hasPre ? pre.f7 : (o.prev != null && isFinite(o.prev) && o.prev > 0 ? +o.prev : null);
      const src2 = hasPre ? '당월 전날까지 평균' : base != null ? '직전 귀속월 평균' : '평균 자료 없음';
      const cf = conf[d] || (asg[d] ? 'support' : ''), zero = !(Math.abs(raw.e2) > 1e-9);
      let s = s0, kind = '', reason = '', support = min / 30;
      if (!off[d] && ((o.supportAverage !== false && isSupportDay(conf[d], asg[d])) || (zero && cf === 'training'))) {
        const lb = cf === 'training' ? '교육' : '지원';
        if (base != null) { const dd = num(s0.d) > 0 ? num(s0.d) : 1; s = Object.assign({}, s0, { d: dd, h7: 0, t: {}, gq: 0, prod: 0, r10: s0.r10 || {}, o: { U7: base * dd * 30 } }); support = base * dd; kind = cf; reason = lb + ' · 평균 대체' + (asg[d] && !conf[d] ? ' (업무배정)' : ''); }
        else { kind = cf; reason = lb + ' · 평균 자료 없음'; if (!it.sum) s = Object.assign({}, s0); }
      } else if (o.supportAverage !== false && min >= ADJ_MIN && it.sum && o.reviews?.[d]?.decision === 'support' && JSON.stringify(OTHER.map(([k])=>num(s0.o?.[k]))) === JSON.stringify(OTHER.map(([k])=>num(o.reviews[d].snapshot.other?.[k])))) {
        if (base != null) { support = min / 60 * base / 8.5; const r = support / (min / 30), oo = {}; OTHER.forEach(([k]) => { if (num((s0.o || {})[k])) oo[k] = num(s0.o[k]) * r; }); s = Object.assign({}, s0, { o: oo }); kind = 'adjusted'; reason = '지원 4시간 이상 · 평균 보정'; }
        else reason = '지원 4시간 이상 · 평균 자료 없음 (기존 계산)';
      }
      if (o.pay && o.pay[d] && s && !s.pay && new Date(d + 'T00:00:00').getDay() === 6) s = Object.assign({}, s, { pay: 1 });   // v34.30 : 수당근무 날 지원(평균 대체)도 수당으로
      if (o.pay && num(o.pay[d]) > 1 && s) s = Object.assign({}, s, { ph: num(o.pay[d]) });   // v36.90 : 수당근무 퇴근 시간
      const now = sumDay(s, o.mins);
      if (kind || reason) meta[d] = { kind, reason, base, source: src2, min, actual: raw.e2 - min / 30, support: kind ? support : min / 30, before: raw.f7, f7: now.f7, e2: now.e2, virtual: !!it.virtual };
      out.push({ date: d, sum: s, _adj: meta[d] || null });
    }
    const m = out.length ? calcMonth(out, 0, o.mins) : null;
    return { items: out, meta, avg: m && m.ev > 0 ? m.f7 : null, ev: m ? m.ev : 0, on: true };
  }
  function adjustMonth(items, o) {
    const result = adjustMonthLegacy(items, o);
    if (!result.on || !result.items.some(it => it._adj?.kind === 'support')) return result;
    const mins = o.mins;
    const actual = (items || []).filter(it => it.sum && !o.off?.[it.date] && !isSupportDay(o.conf?.[it.date], o.asg?.[it.date]) && Math.abs(sumDay(it.sum, mins).e2) > 1e-9)
      .map(it => result.meta[it.date]?.kind === 'adjusted' ? { ...it, sum: { ...it.sum, o: {} } } : it);
    const observed = calcMonth(actual, 0, mins);
    const prior = Number.isFinite(o.prev) && o.prev > 0 ? o.prev : null;
    const base = observed.ev > 0 ? observed.f7 : prior;
    const source = observed.ev > 0 ? '당월 실제 실적 평균' : prior != null ? '직전 귀속월 평균 · 임시' : '산정 대기';
    const raw = new Map((items || []).map(it => [it.date,it.sum]));
    result.items = result.items.map(it => {
      if (it._adj?.kind !== 'support') return it;
      const original = raw.get(it.date) || { d: o.half?.[it.date] ? 0.5 : 1, t: {}, r10: {}, o: {}, e2: 0, f7: 0 };
      const days = num(original.d) > 0 ? num(original.d) : 1;
      const support = base == null ? 0 : base * days;
      const sum0 = base == null ? original : { ...original, d: days, h7: 0, t: {}, gq: 0, prod: 0, r10: original.r10 || {}, o: { U7: support * 30 } };
      const sum = o.pay && o.pay[it.date] && !sum0.pay && new Date(it.date + 'T00:00:00').getDay() === 6 ? { ...sum0, pay: 1 } : sum0;   // v34.30
      const day = sumDay(sum, mins);
      const reason = base == null ? '지원 · 산정 대기' : '지원 · ' + source + (o.asg?.[it.date] && !o.conf?.[it.date] ? ' (업무배정)' : '');
      const _adj = { ...it._adj, base, source, reason, support, actual: sumDay(original, mins).e2, f7: day.f7, e2: day.e2 };
      result.meta[it.date] = _adj;
      return { ...it, sum, _adj };
    });
    const month = calcMonth(result.items, 0, mins);
    result.avg = month.ev > 0 ? month.f7 : null;
    result.ev = month.ev;
    return result;
  }
  root.Core = {
    COLS, COL, DEFAULT_MINS, ASM, asmQty, qtyParts, typeCounts, isBuilt, ASM_FROM, QLAB, minsMap, sumDay, GROUPS, EXCLUSIVE, TIPS, TARGETS, OT_LIST, OTHER, GROUP_LIST, MAX_ROWS, BASE_ROWS, MAX_DAYS,
    num, normOrder, parseMfg, snRange, emptyDay, calcDay, daySummary, calcMonth, buildXlsx, fileName,
    ymd, addDays, WD, sheetName, serial, pad, parseWorkbook, adjustMonth, otherMinOf, ADJ_START, ADJ_MIN, setHW, isHW,
  };
})(typeof window !== 'undefined' ? window : globalThis);
