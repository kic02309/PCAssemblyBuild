/* 월말데이터 계산 (예전 구글 앱스 스크립트 Code.gs 의 buildMonth_ · items_ · orderRows_ 를 그대로 옮김) */
(function (G) {
  const str = v => (v === null || v === undefined) ? '' : String(v).trim();
  const num = v => {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const s = String(v).replace(/[,%\s대점건일위]/g, '');
    if (s === '' || s === '-') return null;
    const n = Number(s);
    return isFinite(n) ? n : null;
  };
  const normName = s => str(s).replace(/\s+/g, '');
  const fmt = (v, d) => v === null || v === undefined ? '-' : (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toString();

  const HEADERS = {
    '설정': ['항목', '값', '설명'],
    '파트': ['파트', '담당매니저', '순서'],
    '명단': ['이름', '파트', '직책', '등급', '원본이름', '사용', '비고'],
    '등급목표': ['등급', '목표수량', '설명'],
    '원본': ['평가월', '이름', '원본그룹', '직위', '조립수량', '목표수량', '평가평균', '실제평균', '근무일수', '총량',
      '달성률', '순위', '조퇴', '지각', '당일연차', '결근', '품질지적', '지시불이행', '미발송', '오발송', '오조립', '파손', '원본등급'],
    '수정기록': ['시각', '작성자', '평가월', '이름', '칸', '이전값', '새값'],
    '마감': ['평가월', '마감', '시각', '처리자'],
    '보고순서': ['블록', '위치', '블록순서', '순서', '직급', '이름', '사번', '계약월', '비고']
  };
  const ATT_KINDS = ['지각', '조퇴', '결근', '당일연차'];
  const ACC_KINDS = ['품질지적', '미발송', '오발송', '오조립', '파손'];

  function person(r, joinMap) {
    return { name: str(r['이름']), part: str(r['파트']), role: str(r['직책']) || '사원', grade: str(r['등급']).toUpperCase(),
      alias: str(r['원본이름']), memo: str(r['비고']), join: (joinMap && joinMap[normName(r['이름'])]) || '' };
  }

  function rankDesc(list) {
    const arr = list.filter(x => x.v !== null && x.v > 0), res = {};
    arr.forEach(x => { res[x.id] = 1 + arr.filter(y => y.v > x.v).length; });
    return res;
  }

  // 서버 hrMonth 응답 → { items, list:[{person, data, refs, notes, rec}] }  (Code.gs buildMonth_ + getPart_ 와 같은 결과)
  function build(resp) {
    const join = {};
    (resp.order || []).forEach(r => { if (str(r['이름'])) join[normName(r['이름'])] = str(r['계약월']).slice(0, 10); });

    const people = (resp.list || []).map(e => {
      const p = person(e.person, join);
      let r = e.raw ? Object.assign({}, e.raw) : null;
      if (e.acc) {                                   // 사고 파일 (예전 업로드와 같은 방식으로 합침)
        if (!r) r = { 이름: e.acc['이름'], 품질지적: 0, 미발송: 0, 오발송: 0, 오조립: 0, 파손: 0 };
        ACC_KINDS.forEach(t => (r[t] = e.acc[t] || 0));
        if (e.acc['지시불이행']) r['지시불이행'] = Math.max(num(r['지시불이행']) || 0, e.acc['지시불이행']);
      }
      const rk = (r && r._rank) || {};
      const personalTarget = num(e.personalTarget);
      const recordedTarget = num(r && r['목표수량']);
      const att = e.att || {};
      const addAtt = (base, k) => { const n = att[k] || 0; if (!n) return base; return (base === null ? 0 : base) + n; };
      const d = {
        hasData: !!r,
        총수량: r ? num(r['총량']) : null,
        총수량순위: r ? (rk.t || null) : null,
        일평균: r ? num(r['평가평균']) : null,
        실제평균: r ? num(r['실제평균']) : null,
        평균순위: r ? (num(r['순위']) || rk.a || null) : null,
        개인목표: personalTarget > 0 ? personalTarget : (recordedTarget > 0 ? recordedTarget : null),
        근무일수: r ? num(r['근무일수']) : null,
        당일연차: addAtt(r ? num(r['당일연차']) : null, '당일연차'),
        지각: addAtt(r ? num(r['지각']) : null, '지각'),
        조퇴: addAtt(r ? num(r['조퇴']) : null, '조퇴'),
        결근: addAtt(r ? num(r['결근']) : null, '결근'),
        품질지적: r ? num(r['품질지적']) || 0 : null,
        지시불이행: r ? num(r['지시불이행']) || 0 : null,
        미발송: r ? num(r['미발송']) || 0 : null,
        오발송: r ? num(r['오발송']) || 0 : null,
        오조립: r ? num(r['오조립']) || 0 : null,
        파손: r ? num(r['파손']) || 0 : null
      };
      d.미오발송 = d.미발송 === null ? null : (d.미발송 || 0) + (d.오발송 || 0);
      d.전월평균 = e.prev ? num(e.prev.v) : (e.prevRec ? num(e.prevRec.v) : null);
      d.달성률 = (d.일평균 !== null && d.개인목표) ? d.일평균 / d.개인목표 : null;
      d.근태기록 = att;
      return { person: p, data: d, rec: e.rec || null };
    });

    const byPart = {};
    people.forEach(x => { (byPart[x.person.part] = byPart[x.person.part] || []).push(x); });
    Object.keys(byPart).forEach(pt => {
      const rk = rankDesc(byPart[pt].map(x => ({ id: x.person.name, v: x.data.총수량 })));
      byPart[pt].forEach(x => { x.data.파트순위 = rk[x.person.name] || null; x.data.파트인원 = byPart[pt].length; });
    });

    people.forEach(x => { x.refs = []; x.notes = []; });   // v29.70 : 점수 계산 삭제 (업무데이터만)
    return { items: [], list: people };
  }

  // 보고순서 : 블록별 팀장·매니저 → 파트장 → 계약월(입사) 빠른 순 → 기존 순서
  function orderRows(orderRows0, roster) {
    const leads = {};
    (roster || []).forEach(r => { if (str(r['직책']) === '파트장') leads[normName(r['이름'])] = 1; });
    const rank = r => { const g = str(r['직급']); if (g === '팀장') return 0; if (g === '매니저') return 1; return leads[normName(r['이름'])] ? 2 : 3; };
    const rows = (orderRows0 || []).map(r => { const o = {}; HEADERS['보고순서'].forEach(h => (o[h] = str(r[h]))); o['계약월'] = o['계약월'].slice(0, 10); return o; });
    const vote = {};
    rows.forEach(r => { const k = r['블록']; if (!k) return; vote[k] = vote[k] || {}; const v = r['위치'] + '|' + r['블록순서']; vote[k][v] = (vote[k][v] || 0) + 1; });
    const pos = {};
    Object.keys(vote).forEach(k => { let best = null; Object.keys(vote[k]).forEach(v => { if (best === null || vote[k][v] > vote[k][best]) best = v; }); pos[k] = best.split('|'); });
    rows.forEach(r => { if (pos[r['블록']]) { r['위치'] = pos[r['블록']][0]; r['블록순서'] = pos[r['블록']][1]; } });
    rows.sort((a, b) => {
      if (a['위치'] !== b['위치']) return a['위치'] === '왼쪽' ? -1 : 1;
      const bo = (num(a['블록순서']) || 99) - (num(b['블록순서']) || 99); if (bo) return bo;
      if (a['블록'] !== b['블록']) return a['블록'] < b['블록'] ? -1 : 1;
      if (!a['이름'] !== !b['이름']) return a['이름'] ? 1 : -1;
      const rk = rank(a) - rank(b); if (rk) return rk;
      const ja = a['계약월'] || '9999', jb = b['계약월'] || '9999'; if (ja !== jb) return ja < jb ? -1 : 1;
      return (num(a['순서']) || 9999) - (num(b['순서']) || 9999);
    });
    const cnt = {};
    rows.forEach(r => { if (r['이름']) { cnt[r['블록']] = (cnt[r['블록']] || 0) + 1; r['순서'] = cnt[r['블록']]; } else r['순서'] = 0; });
    return rows;
  }

  // 업무데이터(웹) → 원본 한 줄 (업무통계 엑셀과 같은 칸)
  // v36.89 : 근무일수 = 12월 귀속부터 공식 야근(510분 = 1일)을 더한 소수 둘째 자리 (그 전 달은 정수 그대로)
  function webRow(u, m, qty, conv, ym) {
    const r4 = v => v === null || v === undefined || !isFinite(v) ? null : Math.round(v * 10000) / 10000;
    return { 이름: u.name, 원본그룹: u.group || '', 직위: u.role || '', 조립수량: qty, 목표수량: u.target || null,
      평가평균: r4(m.f7), 실제평균: r4(m.i7), 근무일수: Math.round(((m.c4 || 0) + (m.d4 || 0) + (ym >= '2026-12' ? m.ot || 0 : 0)) * 100) / 100, 총량: r4(conv), 달성률: u.target ? r4(m.c8) : null, 순위: null };
  }

  G.HRC = { HEADERS, ATT_KINDS, num, str, normName, build, orderRows, webRow };
})(typeof window !== 'undefined' ? window : globalThis);
