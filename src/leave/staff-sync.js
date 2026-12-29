(function (root) {
  'use strict';
  const norm = s => String(s || '').normalize('NFC').replace(/\s+/g, '');
  const isCurrentStaff = s => !!s && s.cur === true && s.status !== '퇴사' && norm(s.name) !== '김보성2';
  function currentView(data) {
    const staff=(data.staff||[]).filter(isCurrentStaff), ids=new Set(staff.map(s=>s.id));
    return {...data,staff,leaves:(data.leaves||[]).filter(l=>ids.has(l.s)),duty:(data.duty||[]).filter(u=>ids.has(u.s))};
  }
  const kinds = ['연차휴가', '오전반차', '오후반차', '대체주휴일', '병가휴가', '경조휴가', '훈련/교육', '주말근무', '유계결근'];
  const dayName = ['일', '월', '화', '수', '목', '금', '토'];
  const day = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  const dow = d => new Date(d + 'T00:00:00Z').getUTCDay();
  const key = r => [r.date, r.name, r.kind].join('|');
  function parse(text, fallback) {
    const lines = String(text).replace(/\r/g, '').split('\n').map(s => s.replace(/[✓✔√]/g, '').trim()).filter(Boolean);
    const heads = [];
    lines.forEach((s, i) => { const m = s.match(/^(20\d{2})년\s*(\d{1,2})월$/); if (m) heads.push({ i, ym: m[1] + '-' + m[2].padStart(2, '0') }); });
    if (!heads.length) heads.push({ i: 0, ym: fallback });
    const out = { records: [], dates: [], months: [], errors: [], coverage: [] }, seenMonths = new Set();
    heads.forEach((head, hi) => {
      const ym = head.ym;
      if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(ym || '')) { out.errors.push('조회 연월을 읽지 못했습니다.'); return; }
      if (seenMonths.has(ym)) { out.errors.push(ym + ': 같은 달 자료가 중복되어 있습니다. 최신 월간 자료 한 번만 붙여넣어주세요.'); return; }
      seenMonths.add(ym);
      out.months.push(ym);
      const block = lines.slice(head.i, hi + 1 < heads.length ? heads[hi + 1].i : lines.length), headers = [];
      block.forEach((s, i) => {
        let m = s.match(/^([월화수목금토일])(?:요일)?\s+(\d{1,2})$/);
        if (!m && /^[월화수목금토일]$/.test(s) && /^\d{1,2}$/.test(block[i + 1] || '')) m = [null, s, block[i + 1]];
        if (m) headers.push({ i, wd: m[1], n: +m[2] });
      });
      if (!headers.length) { out.errors.push(ym + ': 날짜/요일을 찾지 못했습니다.'); return; }
      const anchors = [-1, 0, 1].map(offset => {
        const a = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1 + offset, 1));
        let yy = a.getUTCFullYear(), mm = a.getUTCMonth() + 1, prev = 0, hits = 0, valid = true;
        headers.forEach(h => {
          if (h.n < prev) { mm++; if (mm > 12) { mm = 1; yy++; } } prev = h.n;
          const d = day(yy, mm, h.n);
          if (+d.slice(5, 7) !== mm || dayName[dow(d)] !== h.wd) valid = false;
          if (d.slice(0, 7) === ym) hits++;
        });
        return { y:a.getUTCFullYear(), mo:a.getUTCMonth()+1, hits, valid };
      }).filter(a => a.valid && a.hits).sort((a,b) => b.hits-a.hits);
      if (!anchors.length || anchors[1] && anchors[0].hits === anchors[1].hits) { out.errors.push(ym + ': 날짜·요일로 월 경계를 확정할 수 없습니다. 월간 화면을 다시 복사하세요.'); return; }
      let { y, mo } = anchors[0], previous = 0;
      headers.forEach((h, j) => {
        if (h.n < previous) { mo++; if (mo > 12) { mo = 1; y++; } } previous = h.n;
        const date = day(y, mo, h.n);
        if (+date.slice(5, 7) !== mo || dayName[dow(date)] !== h.wd) { out.errors.push(ym + ': ' + h.wd + ' ' + h.n + '일의 날짜·요일이 맞지 않습니다.'); return; }
        if (date.slice(0, 7) !== ym) return; // 달력 앞뒤 달은 해당 달 복사본에서 제외
        let dept = false, kind = '', deptCount=null, expanded=false, expectedLeave=null, expectedTrain=null;
        const section = block.slice(h.i + 1, headers[j + 1] ? headers[j + 1].i : block.length);
        const recs = [];
        section.forEach((s, i) => {
          if (s === '고객지원부') { dept = true; kind = ''; const m=(section[i+1]||'').match(/^(\d+)명\s*\(/);deptCount=m?+m[1]:null;return; }
          if (/부$/.test(s) && ['구매부', '영업부', '기획부', '물류관리부', '관리부'].includes(s)) { dept = false; kind = ''; return; }
          if (!dept) return;
          const following=(section[i+1]||'').match(/^(\d+)명\s*\(/);
          if(s==='근무'&&following)expanded=true;
          if(s==='휴가'&&following)expectedLeave=+following[1];
          if(s==='훈련/교육'&&following)expectedTrain=+following[1];
          if (/^\d+명\s*\(/.test(s) || ['근무', '휴가', '육아/출산', '펼쳐보기', '추석', '개천절'].includes(s)) { kind = ''; return; }
          if (kinds.includes(s) || /휴가$|근무$|결근$/.test(s)) { kind = /^\d+명\s*\(/.test(section[i + 1] || '') ? '' : s; return; }
          if (kind && /^[가-힣A-Za-z][가-힣A-Za-z0-9·().]{0,29}$/.test(s)) recs.push({ date, name: s, kind, month: ym });
        });
        if (out.dates.includes(date)) out.errors.push(date + ': 날짜가 중복되어 있습니다. 월간 자료 한 번만 붙여넣어주세요.');
        out.dates.push(date); out.records.push(...recs);
        out.coverage.push({date,department:section.includes('고객지원부'),deptCount,expanded,expectedLeave,expectedTrain,observedLeave:recs.filter(r=>!['훈련/교육','주말근무'].includes(r.kind)).length,observedTrain:recs.filter(r=>r.kind==='훈련/교육').length,observedWeekend:recs.filter(r=>r.kind==='주말근무').length,holiday:section.some(s=>/^(추석|설날|설 연휴|개천절|한글날|제헌절|삼일절|3·1절|어린이날|현충일|광복절|성탄절|크리스마스|신정|근로자의 날|부처님오신날|대체공휴일|임시공휴일|.*선거일)/.test(s))});
      });
    });
    out.records = [...new Map(out.records.map(r => [key(r), r])).values()];
    out.dates = [...new Set(out.dates)].sort(); out.months = [...new Set(out.months)].sort();
    return out;
  }
  function spec(kind) {
    return { 연차휴가: { h: '', t: false, r: '' }, 오전반차: { h: '오전', t: false, r: '' }, 오후반차: { h: '오후', t: false, r: '' }, 병가휴가: { h: '', t: false, r: '병가' }, 경조휴가: { h: '', t: false, r: '경조' }, '훈련/교육': { h: '', t: true, r: '' } }[kind];
  }
  function leaveType(l) {
    if (l.st === '대체' || l.r === '대체주휴일') return '대체주휴일';
    if (l.r === '유계결근') return '유계결근';
    const kind=root.LeaveCore.leaveKind(l);
    if (kind==='병가') return '병가휴가';
    if (kind==='경조') return '경조휴가';
    if (l.t) return '훈련/교육';
    return l.h === '오전' ? '오전반차' : l.h === '오후' ? '오후반차' : '연차휴가';
  }
  function snapshot(data, staff, date) {
    return {
      leaves: (data.leaves || []).filter(l => l.s === staff && l.d1 <= date && l.d2 >= date).slice().sort((a, b) => a.id.localeCompare(b.id)),
      duties: (data.duty || []).filter(u => u.s === staff && (u.d === date || u.a === date)).slice().sort((a, b) => a.d.localeCompare(b.d))
    };
  }
  function compare(parsed, data, from, to, groups) {
    const rows = [], names = new Map(), H = Object.fromEntries(((data.kv || {}).holidays || []).map(h => [h.d, h.n]));
    (data.staff || []).forEach(s => { const n = norm(s.name); names.set(n, (names.get(n) || []).concat(s)); });
    const conflict = new Map();
    parsed.records.forEach(r => { const k = r.date + '|' + norm(r.name); conflict.set(k, new Set([...(conflict.get(k) || []), r.kind])); });
    parsed.records.filter(r => r.date.slice(0, 7) >= from && r.date.slice(0, 7) <= to).forEach(r => {
      const row = Object.assign({ id: key(r), status: 'hold', before: '-', note: '', action: null }, r), candidates = names.get(norm(r.name)) || [];
      rows.push(row);
      if (norm(r.name) === '김보성2' || !candidates.length) { row.status = 'exclude'; row.note = '조립팀 대상 명단 아님'; return; }
      if (candidates.length !== 1) { row.note = '같은 이름이 여러 명: 인원 확인 필요'; return; }
      const s = candidates[0]; row.staff = s.id; row.group = s.grp;
      if (s.cur === false || s.status === '퇴사') { row.status = 'exclude'; return; }
      if (groups && !groups.includes(s.grp)) { row.status = 'exclude'; row.note = '담당 파트 밖 인원'; return; }
      const old = snapshot(data, s.id, r.date); row.old = old;
      row.before = old.leaves.map(l => leaveType(l) + (l.st && l.st !== '확정' ? ' (' + l.st + ')' : '')).concat(old.duties.map(u => u.a === r.date ? '대체주휴일' : '토요근무')).join(' / ') || '기록 없음';
      if ((conflict.get(r.date + '|' + norm(r.name)) || new Set()).size > 1) { row.note = '복사 자료 내 구분 중복: 확인 필요'; return; }
      if (r.kind === '주말근무') {
        if (dow(r.date) !== 6) { row.note = '일요일/공휴일 근무: 토요근무로 자동 반영 안 함'; return; }
        if (old.duties.some(u => u.d === r.date)) { row.status = 'same'; return; }
        if (old.leaves.length || old.duties.length) { row.note = '같은 날 휴가/대체 기록 있음'; return; }
        row.action = { type: 'duty' }; row.status = 'add';
      } else if (r.kind === '대체주휴일') {
        if (old.duties.some(u => u.a === r.date) || old.leaves.some(l => l.st === '대체' && l.d1 === r.date)) row.status = 'same';
        else if (!old.leaves.length && !old.duties.length && dow(r.date) > 0 && dow(r.date) < 6 && !H[r.date] && !(data.closed || []).includes(r.date.slice(0,7))) {
          row.altOptions = (data.duty || []).filter(u => {
            const delta = (Date.parse(r.date) - Date.parse(u.d)) / 86400000;
            return u.s === s.id && !u.a && dow(u.d) === 6 && delta >= -5 && delta <= 8 && !(data.closed || []).includes(u.d.slice(0,7)) && !(data.leaves || []).some(l => l.s === s.id && l.st === '대체' && l.as === u.d);
          });
          row.note = row.altOptions.length ? '대체할 토요일을 선택하면 반영 가능' : '연결할 미사용 토요근무가 없음: 토요근무 화면에서 확인';
        } else row.note = '기존 휴가/대체 기록 또는 마감 상태 확인 필요';
        return;
      } else {
        const target = spec(r.kind);
        if (!target) { row.note = '지원하지 않는 휴가 구분'; return; }
        if (dow(r.date) === 0 || dow(r.date) === 6 || H[r.date]) { row.note = '주말/공휴일 휴가: 확인 필요'; return; }
        if (old.duties.length) { row.note = '토요근무/대체휴무 기록과 충돌'; return; }
        if (old.leaves.length === 1 && leaveType(old.leaves[0]) === r.kind && (!old.leaves[0].st || old.leaves[0].st === '확정')) row.status = 'same';
        else if (!old.leaves.length) { row.status = 'add'; row.action = { type: 'leave' }; }
        else if (old.leaves.length === 1 && old.leaves[0].d1 === r.date && old.leaves[0].d2 === r.date && old.leaves[0].st === '확정') { row.status = 'change'; row.action = { type: 'leave' }; }
        else row.note = '기간형/미확정 기록: 기존 신청 내용을 먼저 확인';
      }
      if (row.action && (data.closed || []).includes(r.date.slice(0, 7))) { row.status = 'hold'; row.action = null; row.note = '마감된 월: 비교만 가능'; }
    });
    const covered = new Set(parsed.dates.filter(d => d.slice(0, 7) >= from && d.slice(0, 7) <= to)), existing = new Set(parsed.records.map(r => r.date + '|' + norm(r.name)));
    // 명단에 보이지 않는 기존 기록은 취소하지 않고 확인 목록으로만 표시
    (data.leaves || []).forEach(l => {
      const s = (data.staff || []).find(s => s.id === l.s);
      if (!s || norm(s.name) === '김보성2' || s.cur === false || groups && !groups.includes(s.grp)) return;
      covered.forEach(date => { if (date >= l.d1 && date <= l.d2 && dow(date) > 0 && dow(date) < 6 && !H[date] && !existing.has(date + '|' + norm(s.name))) rows.push({ id: 'missing|' + l.id + '|' + date, date, name: s.name, group: s.grp, kind: '복사 명단에 없음', before: leaveType(l), status: 'missing', note: '기존 기록 유지 · 취소 여부 별도 확인' }); });
    });
    (data.duty || []).forEach(u => {
      const s = (data.staff || []).find(s => s.id === u.s);
      if (!s || norm(s.name) === '김보성2' || s.cur === false || groups && !groups.includes(s.grp)) return;
      if (covered.has(u.d) && !existing.has(u.d + '|' + norm(s.name))) {
        rows.push({ id: 'missing-duty|' + u.d + '|' + u.s, date: u.d, name: s.name, staff:s.id, group: s.grp, kind: '복사 명단에 없음', before: '토요근무', status: 'missing', note:'기존 근무 유지' });
      }
    });
    // 실제 자료의 같은 사람 주말근무를 우선 사용. 하나로 정해질 때만 자동 연결.
    rows.filter(r => r.kind === '대체주휴일' && r.status === 'hold' && r.staff && r.old).forEach(r => {
      delete r.altOptions;
      if ((conflict.get(r.date+'|'+norm(r.name))||new Set()).size>1) return;
      if (r.old.leaves.length || r.old.duties.length || (data.closed || []).includes(r.date.slice(0,7)) || dow(r.date) === 0 || dow(r.date) === 6 || H[r.date]) return;
      const near = d => { const n=(Date.parse(r.date)-Date.parse(d))/86400000; return n>=-5&&n<=8; };
      const sourceWork = parsed.records.filter(p => norm(p.name) === norm(r.name) && p.kind === '주말근무' && near(p.date));
      if(sourceWork.some(p=>(conflict.get(p.date+'|'+norm(p.name))||new Set()).size>1)){r.note='복사 자료의 근무 구분 확인 필요';return;}
      const actualSats = [...new Set(sourceWork.filter(p => dow(p.date) === 6 && p.date.slice(0,7)>=from && p.date.slice(0,7)<=to).map(p => p.date))];
      if (!actualSats.length && sourceWork.some(p => dow(p.date) !== 6)) { r.note='일요일 근무와의 연결은 확인 필요'; return; }
      const dates = actualSats.length ? actualSats : [...new Set((data.duty || []).filter(u => u.s===r.staff && near(u.d) && dow(u.d)===6).map(u => u.d))];
      if (dates.length !== 1) { r.note=dates.length ? '연결 후보가 여러 개: 확인 필요' : '연결할 주말근무 확인 필요'; return; }
      const sat=dates[0], oldSat=(data.duty || []).find(u => u.s===r.staff && u.d===sat) || null;
      if ((data.closed || []).includes(sat.slice(0,7))) { r.note='토요근무 월 마감: 비교만 가능'; return; }
      if (oldSat?.a || (data.leaves || []).some(l => l.s===r.staff && l.st==='대체' && l.as===sat)) { r.note='기존 대체휴무 연결 확인 필요'; return; }
      if (!oldSat && !actualSats.includes(sat)) return;
      r.status='change'; r.note=sat+' 근무 ↔ '+r.date+' 대체휴무';
      r.action={type:'alt',sat,satOld:oldSat,createSaturday:!oldSat};
    });
    const links=new Map();
    rows.filter(r=>r.action?.type==='alt').forEach(r=>{const k=r.staff+'|'+r.action.sat;links.set(k,(links.get(k)||[]).concat(r));});
    links.forEach(list=>{
      if (list.length>1) { list.forEach(r=>{r.action=null;r.status='hold';r.note='같은 근무에 대체휴무가 여러 개: 확인 필요';}); return; }
      const alt=list[0];
      rows.filter(r=>r.staff===alt.staff&&r.date===alt.action.sat&&r.kind==='주말근무'&&r.action?.type==='duty').forEach(r=>{r.action=null;r.status='linked';r.note='대체휴무 선택 시 함께 반영';});
    });
    return rows.filter(r => r.status !== 'exclude').map(r=>{delete r.altOptions;return r;}).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'ko'));
  }
  root.AttendanceCore = { norm, kinds, isCurrentStaff, currentView, parse, spec, leaveType, snapshot, compare, key };
})(typeof window !== 'undefined' ? window : globalThis);

(function(root){
 'use strict';
 const C=root.AttendanceCore,wd=d=>new Date(d+'T00:00:00Z').getUTCDay();
 const supported=C.kinds;
 const canonical=events=>[...new Map(events.map(e=>[JSON.stringify(e),e])).values()].sort((a,b)=>(a.d+'|'+a.s+'|'+a.k+'|'+a.st).localeCompare(b.d+'|'+b.s+'|'+b.k+'|'+b.st));
 function current(data,months,ids){
  const out=[],H=Object.fromEntries(((data.kv||{}).holidays||[]).map(h=>[h.d,h.n]));
  for(const l of data.leaves||[]){if(!ids.includes(l.s))continue;for(let d=l.d1;d<=l.d2;){if(months.includes(d.slice(0,7))&&wd(d)>0&&wd(d)<6&&!H[d])out.push({s:l.s,d,k:C.leaveType(l),st:l.st==='대체'?'확정':l.st||'확정'});const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+1);d=t.toISOString().slice(0,10);}}
  for(const u of data.duty||[]){if(!ids.includes(u.s))continue;if(months.includes(u.d.slice(0,7)))out.push({s:u.s,d:u.d,k:'주말근무',st:'확정'});if(u.a&&months.includes(u.a.slice(0,7)))out.push({s:u.s,d:u.a,k:'대체주휴일',st:'확정'});}
  return canonical(out);
 }
 function prepare(parsed,data){
  const errors=[...parsed.errors],months=[...new Set(parsed.months)].sort();
  const sourceDates=new Set(parsed.dates),preservedDates=[];
  // 달력·연차일수에 사용하는 관리자 공휴일 날짜를 가져오기 검사에도 동일하게 적용.
  const holidays=new Set(((data.kv||{}).holidays||[]).map(h=>h.d));
  // 토요일·일요일의 미펼친 칸과 휴일의 부서 없는 칸은 빈 자료로 단정하지 않는다.
  // 해당 날짜만 보존하고, 다른 날의 상세 명단은 원본과 대조한다.
  const coverage=(parsed.coverage||[]).map(c=>{
    const holiday=c.holiday||holidays.has(c.date), weekend=wd(c.date)===0||wd(c.date)===6;
    const preserve=(!c.department&&(holiday||weekend)) ||
     (weekend&&c.department&&c.deptCount===null&&c.observedWeekend===0&&c.expectedLeave===null&&c.expectedTrain===null);
    return {...c,holiday,preserve};
  });
  for(const m of months){
   const n=new Date(+m.slice(0,4),+m.slice(5),0).getDate();
   const firstSupplied=parsed.dates.filter(d=>d.slice(0,7)===m).sort()[0];
   for(let day=1;day<=n;day++){
    const date=m+'-'+String(day).padStart(2,'0');if(sourceDates.has(date))continue;
    if(firstSupplied&&date<firstSupplied&&day<=2&&(wd(date)===0||wd(date)===6))preservedDates.push(date);
    else errors.push(m+': '+date+' 날짜가 빠졌습니다. 월간 전체 날짜를 복사해주세요.');
   }
  }
  for(const c of coverage){
   if(c.preserve){preservedDates.push(c.date);continue;}
   if(!c.department){errors.push(c.date+': 고객지원부를 펼쳐 복사해주세요.');continue;}
   if(wd(c.date)>0&&wd(c.date)<6&&!c.holiday&&!c.expanded)errors.push(c.date+': 상세 명단이 펼쳐지지 않았습니다.');
   if(c.expectedLeave!==null&&c.expectedLeave!==c.observedLeave)errors.push(c.date+': 휴가 인원 수와 복사된 이름 수가 다릅니다.');
   if(c.expectedTrain!==null&&c.expectedTrain!==c.observedTrain)errors.push(c.date+': 훈련 인원 수와 복사된 이름 수가 다릅니다.');
   if((wd(c.date)===0||wd(c.date)===6)&&c.deptCount!==c.observedWeekend)errors.push(c.date+': 주말근무 명단을 모두 펼쳐주세요.');
  }
  const staff=(data.staff||[]).filter(C.isCurrentStaff),names=new Map();
  staff.forEach(s=>{const n=C.norm(s.name);if(names.has(n))errors.push(s.name+': 같은 이름이 여러 명입니다.');names.set(n,s);});
  const events=[],pairs=new Map();
  for(const r of parsed.records){const s=names.get(C.norm(r.name));if(!s)continue;if(!supported.includes(r.kind)){errors.push(r.date+' '+r.name+': 구분을 읽지 못했습니다.');continue;}const key=s.id+'|'+r.date;const old=pairs.get(key);if(old&&old!==r.kind)errors.push(r.date+' '+r.name+': 서로 다른 구분이 중복됩니다.');pairs.set(key,r.kind);events.push({s:s.id,d:r.date,k:r.kind,st:'확정'});}
  // 실제 반영 대상은 현재 인원. 비교/정리 대상은 달력에 표시될 수 있는 전체 등록 인원.
  const allStaff=data.staff||[];
  if(!staff.length)errors.push('현재 인원 명단을 불러오지 못했습니다.');
  const syncDates=new Set(coverage.filter(c=>!c.preserve).map(c=>c.date));
  const desired=canonical(events),ids=allStaff.map(s=>s.id),before=current(data,months,ids).filter(e=>syncDates.has(e.d)),by=new Map(),after=new Map();
  for(const e of before){const k=e.s+'|'+e.d;by.set(k,(by.get(k)||[]).concat(e));}for(const e of desired){const k=e.s+'|'+e.d;after.set(k,(after.get(k)||[]).concat(e));}
  const rows=[];for(const key of new Set([...by.keys(),...after.keys()])){const a=by.get(key)||[],b=after.get(key)||[];const e=b[0]||a[0],s=allStaff.find(s=>s.id===e.s);const status=!a.length?'add':!b.length?'delete':JSON.stringify(a.map(x=>[x.k,x.st]).sort())===JSON.stringify(b.map(x=>[x.k,x.st]).sort())?'same':'change';rows.push({date:e.d,name:s.name,before:a.map(x=>x.k+(x.st!=='확정'?' ('+x.st+')':'')).join(' / ')||'-',after:b.map(x=>x.k).join(' / ')||'-',status});}
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,'ko'));
  return {errors:[...new Set(errors)],months,coverage,preservedDates:[...new Set(preservedDates)].sort(),scope:Object.fromEntries(staff.map(s=>[s.id,C.norm(s.name)])),cleanupScope:Object.fromEntries(allStaff.map(s=>[s.id,C.norm(s.name)])),events:desired,rows,counts:Object.fromEntries(['add','change','delete','same'].map(k=>[k,rows.filter(r=>r.status===k).length]))};
 }
 root.ActualSyncCore={prepare,current,canonical};
})(window);
