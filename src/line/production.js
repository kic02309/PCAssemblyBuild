  // ================================================================ v28.62 : 생산업무 (라인 공동실적 → 개인 배분) + 모바일 입력
  const PR_CS = ['A', 'B', 'C', 'D', 'E', 'F'], PR_CL = ['A', 'B', 'C', 'D', 'E', 'F', '없음'], PR_OTH = ['포장지원', '정리지원', '청소', '담당/교육', '불량처리', '기타시간'];
  const canPmob = () => !!(S.me && !isRO() && (S.me.group === '라인' || S.prEd || S.me.role === '관리자' || S.mpv === 'pmob'));   // v33.18 : 관리자 포함
  const canProd = () => !!(S.me && (S.me.role === '관리자' || S.me.role === '매니저' || S.prEd || S.me.group === '라인' || isRO()));   // 보기 = 라인 · 매니저 · 관리자 · 팀장 / 입력 · 확정은 서버가 정함
  const prUid = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // v33.67 : 공동작업 등록 시간 (월-일 시:분) · 재고 적재구역 (제품코드 → 구역)
  const prAtNow = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
  const prZNorm = t => String(t || '').replace(/\[[^\]]*\]/g, '').replace(/▶.*?◀/g, '').replace(/\s+/g, '').toLowerCase();
  function prZoneOf(x) {
    const Z = (S.prCfg && S.prCfg.zones) || {}; if (!Object.keys(Z).length) return '';
    const code = String((x.ops && x.ops.code) || x.code || '').replace(/\D/g, ''); if (code && Z[code]) return Z[code][0];
    const m = prZNorm(x.model); if (!m) return '';
    let hit = Object.values(Z).find(v => prZNorm(v[1]) === m); if (hit) return hit[0];
    const id = (String(x.model).match(/아이웍스\s*[0-9X]-\s*\d{3,4}/i) || [])[0];
    if (id) { const k = id.replace(/\s+/g, '').toLowerCase(); hit = Object.values(Z).find(v => prZNorm(v[1]).startsWith(k + '(') || prZNorm(v[1]) === k); if (hit) return hit[0]; }
    return '';
  }
  // 사양표 붙여넣기 → 제조번호 · 모델 · 수량 · 케이스 · 쿨러 · 파워 (여러 건 한 번에) — 못 읽으면 빈칸 + '확인 필요' (추측 금지)
  function prParseOne(txt) {
    const T = String(txt || '').replace(/\r/g, '').replace(/ /g, ' ');
    const out = { no: '', model: '', q: '', case: '', cooler: '', psu: '', warn: [] };
    const m1 = T.match(/제조번호\s*[:：]\s*([0-9A-Za-z-]+)/); if (m1) out.no = m1[1];
    const lines = T.split('\n').map(x => x.trim()).filter(Boolean);
    out.ops = loParseSpecs(T);
    const mi = lines.findIndex(l => /^\[컴퓨존\]/.test(l) && !/조립비|추가 조립/.test(l));
    if (mi >= 0 && !out.ops.modelName) { out.model = lines[mi].replace(/^\[컴퓨존\]\s*/, '').replace(/\s*수량\s*$/, '').trim();
      for (let k = mi; k < Math.min(lines.length, mi + 4); k++) { if (k > mi && /^\d+$/.test(lines[k])) { out.q = +lines[k]; break; } } }
    if (out.ops.modelName) { out.model = out.ops.modelName; out.q = out.ops.modelQty || ''; }
    const explicitQty = T.match(/제조\s*(?:개수|수량)\s*[:：]\s*(\d+)/);
    if (explicitQty) out.q = +explicitQty[1];
    out.no ||= out.ops.number || '';
    if (!out.no && out.ops.modelName) out.no = lines.slice(0, 12).find(l => /^\[\d{8,12}\]$/.test(l))?.slice(1,-1) || '';
    const names = out.ops.modelName ? out.ops.specs.map(part => part.name) :
      lines.filter(l => /^\[[^\]]+\]/.test(l) && !/^\[컴퓨존\]/.test(l));
    const sh = s => s.replace(/\s+/g, ' ').trim();
    const isCase = s => /\[(미니타워|미들타워|빅타워|슬림|큐브|빌트인|HTPC|미니ITX)[^\]]*\]|(^|\s)케이스(\s|$)/.test(s);
    const isCool = s => /CPU\s*쿨러|\[수랭|수냉|\[공랭|AIO/.test(s) && !/(라이젠|코어 i\d|Ryzen|i[3579]-)/.test(s);
    const isPsu = s => /\[\d{3,4}W\]|\b\d{3,4}W\b/.test(s) && /(ATX|80PLUS|BRONZE|GOLD|SILVER|PLATINUM|STANDARD|파워|SFX)/i.test(s);
    const cpu = names.find(s => /(라이젠|코어 i\d|Ryzen|Core Ultra|코어 울트라|애슬론|i[3579]-\d)/.test(s)), c = names.find(isCase), cl = names.find(isCool), p = names.find(isPsu);
    if (c) out.case = sh(c); if (p) out.psu = sh(p);
    if (cl) out.cooler = sh(cl); else if (cpu && /쿨러\s*포함|쿨러포함/.test(cpu)) out.cooler = '기본 쿨러 (CPU 동봉)'; else out.warn.push('쿨러');
    if (!out.case) out.warn.push('케이스'); if (!out.psu) out.warn.push('파워'); if (!out.model) out.warn.push('모델명');
    return out;
  }
  const prParse = txt => { const parts = String(txt || '').split(/(?=[^\n]*제조번호\s*[:：])/).filter(x => /제조번호\s*[:：]/.test(x)); return (parts.length ? parts : [txt]).map(prParseOne).filter(x => x.no || x.model); };
  // 계산 : 품목 = 수량 × (케이스분 + 쿨러분) ÷ 30 · S(공동+개별) + 기타 H/30 = T → 인정분(정상 480 · 반차 240 · 지원 실제분 + 야근 참여분) 비율 배분
  function prCalc(P) {
    const dr = P.draft || {}, ym = (P.period && P.period.ym) || ymOfDate(P.date), M = C.minsMap(minsYm(ym));
    const CS = { A: M.K, B: M.L, C: M.M, D: M.N, E: M.O, F: M.P }, CL = { A: M.Q, B: M.R, C: M.S, D: M.T, E: M.U, F: M.V, '없음': 0 };
    const ex = new Set((dr.mobEx || []).map(String)), mobE = dr.mobEdit || {};
    const items = (dr.items || []).map(x => Object.assign({}, x)).concat((P.mobile || []).filter(m => m.kind === 'asm' && !ex.has(String(m.id))).map(m => Object.assign({ id: 'm' + m.id, mob: m.id, src: '개별', who: m.userId, whoName: m.name }, m.data, mobE[m.id] || {})));
    items.forEach(x => { const q = +x.q, ok = q >= 1 && CS[x.cs] != null && CL[x.cl] != null; x.conv = ok ? q * (CS[x.cs] + CL[x.cl]) / 30 : null; x.unit = ok ? (CS[x.cs] + CL[x.cl]) / 30 : null; });
    const oth = (dr.oth || []).map(x => Object.assign({}, x)).concat((P.mobile || []).filter(m => m.kind === 'oth' && !ex.has(String(m.id))).map(m => Object.assign({ id: 'm' + m.id, mob: m.id, who: m.userId, whoName: m.name }, m.data)));
    const Sv = items.reduce((a, x) => a + (x.conv || 0), 0), H = oth.reduce((a, x) => a + (+x.mins || 0), 0), O = H / 30, T = Sv + O;
    const ppl = (dr.people || []).filter(p => p.inc).map(p => Object.assign({}, p, { m: (+p.base || 0) + (+p.ot || 0) }));
    const Mt = ppl.reduce((a, p) => a + p.m, 0);
    ppl.forEach(p => { const w = Mt > 0 ? p.m / Mt : 0; p.s = Sv * w; p.o = O * w; p.p = T * w; });
    const iss = [];
    items.forEach(x => { if (x.conv == null) iss.push(`${x.no || '(제조번호 없음)'} : ${!(+x.q >= 1) ? '수량' : !x.cs ? '케이스 난이도' : '쿨러 난이도'} 미선택`); if (!x.no) iss.push('제조번호 없는 줄이 있습니다'); if (x.src === '개별' && !x.who) iss.push(`${x.no} : 개별 조립 수행자를 고르세요`); });
    oth.forEach(x => { if (!x.who) iss.push('기타시간 수행자를 고르세요'); if (!(+x.mins > 0)) iss.push('기타시간 분을 넣으세요'); if (!(String(x.reason || '').trim().length >= 2)) iss.push(`기타시간 사유 (${x.cat || ''} ${x.mins || ''}분)`); });
    if (!ppl.length) iss.push('참여자가 없습니다'); else if (!(Mt > 0)) iss.push('참여시간 합계가 0입니다');
    ppl.forEach(p => { if (!p.userId && !String(p.name || '').trim()) iss.push('이름 없는 참여자가 있습니다'); if (!(p.m > 0)) iss.push(`${p.name} : 인정분 0`); if ((+p.ot || 0) > (P.asmOt || 0)) iss.push(`${p.name} : 야근 참여분이 공식 야근 ${P.asmOt || 0}분을 넘음`); });
    const D = {}; (P.days || []).forEach(d => (D[d.userId] = d));
    items.filter(x => x.src === '개별' && x.who && x.no).forEach(x => { const d = D[x.who]; if (d && (d.orders || []).includes(String(x.no))) iss.push(`${x.no} : ${x.whoName || '수행자'} 개인 업무데이터에 같은 제조번호가 이미 있음 (중복 확인)`); });
    oth.forEach(x => { if (x.cat === '청소' && /기본/.test(x.reason || '')) iss.push('기본 청소 15분은 기타시간에 넣지 않습니다'); });
    return { CS, CL, items, oth, ppl, S: Sv, H, O, T, M: Mt, iss: [...new Set(iss)], qty: items.reduce((a, x) => a + (+x.q || 0), 0) };
  }

  // v28.64 : 계산 방법 · 설정 · 이 날 계산 근거 (매니저 · 관리자 · 팀장 · 이사 · 입력 권한자)
  const prShowHelp = P => !!(P && (P.edit || S.me.role === '관리자' || S.me.role === '매니저' || S.loMgr || isRO()));
  const PRL = ['A', 'B', 'C', 'D', 'E', 'F'];
  function prCfgLine() {
    const c = ((S.prCfg || {}).cfg) || {};
    return `근무 구성(참고) : 출근 ${esc(c.start || '-')} ~ 퇴근 ${esc(c.end || '-')} · 식사 ${+c.meal || 0}분 · 휴식 ${+c.rest || 0}분${c.note ? ' · ' + esc(c.note) : ''}`;
  }
  function prBasis(P, R) {
    const n = x => f2(x), CS = R.CS || {}, CL = R.CL || {};
    const rows = R.items.filter(x => x.conv != null).map(x => `<li>${esc(x.no || '-')} ${esc(x.model || '')} : <b>${+x.q}대</b> × (케이스 ${esc(x.cs)} ${CS[x.cs]}분 + 쿨러 ${esc(x.cl)} ${CL[x.cl]}분) ÷ 30 = <b>${n(x.conv)}</b></li>`).join('') || '<li class="muted">입력된 생산 건이 없습니다</li>';
    const oth = R.oth.filter(x => +x.mins > 0).map(x => `<li>${esc(x.whoName || (P.users || []).find(u => u.id === x.who)?.name || '')} · ${esc(x.cat || '')} <b>${+x.mins}분</b>${x.reason ? ' (' + esc(x.reason) + ')' : ''}</li>`).join('') || '<li class="muted">기타시간 없음</li>';
    const inc = R.ppl, full = inc.filter(p => !p.half && p.line !== false && !(p.st === '지원')).length;
    const ex = inc.find(p => p.m > 0 && R.M > 0);
    return `<div class="card prc prb"><div class="mgch"><b>④ 이 날 계산 근거</b><span class="muted">입력된 숫자로 계산 과정을 그대로 풀어 쓴 것입니다 (누가 봐도 따라 계산할 수 있게)</span></div>
      <div class="prbb"><ol>
        <li><b>생산 환산 (S)</b> = Σ 수량 × (케이스 분 + 쿨러 분) ÷ 30<ul>${rows}</ul><div>→ 합계 <b>S = ${n(R.S)}</b></div></li>
        <li><b>기타시간 환산 (O)</b> = 기타시간 분 합 ÷ 30<ul>${oth}</ul><div>→ ${R.H}분 ÷ 30 = <b>O = ${n(R.O)}</b></div></li>
        <li><b>총 환산 (T)</b> = S + O = ${n(R.S)} + ${n(R.O)} = <b>${n(R.T)}</b></li>
        <li><b>인정분 합 (M)</b> = 참여자 각자의 인정분(정상 480 · 반차 240 · 지원자는 실제 참여분 + 야근 참여분)을 모두 더함 → 참여 ${inc.length}명, <b>M = ${R.M}분</b></li>
        <li><b>개인 실적</b> = T × (본인 인정분 ÷ M)${ex ? `<div>예) ${esc(ex.name)} : ${n(R.T)} × (${ex.m} ÷ ${R.M}) = ${n(R.T)} × ${pct(ex.m / R.M)} = <b>${n(ex.p)}</b> (생산 ${n(ex.s)} + 기타 ${n(ex.o)})</div>` : ''}</li>
      </ol>
      <div class="note">${prCfgLine()}<br>※ 식사·휴식 시간은 참고용이며 계산에는 쓰이지 않습니다. 계산은 인정분(정상 480분 · 반차 240분)을 기준으로 합니다. 기본 청소 15분은 기타시간에 넣지 않습니다. 확정하면 이 개인 실적이 참여자의 업무데이터에 반영됩니다.</div></div></div>`;
  }
  function prHelp(P) {
    const ym = (P.period && P.period.ym) || ymOfDate(P.date), M = C.minsMap(minsYm(ym));
    const cs = [M.K, M.L, M.M, M.N, M.O, M.P], cl = [M.Q, M.R, M.S, M.T, M.U, M.V];
    modal(`<h3>생산업무 계산 방법</h3>
      <div class="note">라인에서 함께 만든 생산을 <b>환산 점수</b>로 바꾼 뒤, 그날 라인에 참여한 시간 비율로 나눠서 개인 실적에 넣습니다.</div>
      <ol class="prhelp">
        <li><b>생산 환산 (S)</b> : 제조번호마다 <code>수량 × (케이스 분 + 쿨러 분) ÷ 30</code> 을 구해 모두 더합니다. 케이스와 쿨러의 난이도(A~F)에 따라 분이 정해집니다.</li>
        <li><b>기타시간 환산 (O)</b> : 지원 · 정리 · 불량처리 등 생산 외 시간(분)을 모두 더해 <code>÷ 30</code> 합니다. 사유가 반드시 필요하고, 기본 청소 15분은 넣지 않습니다.</li>
        <li><b>총 환산 (T)</b> : <code>S + O</code></li>
        <li><b>인정분</b> : 참여자마다 정상 480분, 반차 240분, 지원자는 실제 참여분을 씁니다. 공식 야근에 참여했다면 그 분(야근분)을 더합니다. 인정분을 모두 더한 값이 M 입니다.</li>
        <li><b>개인 실적</b> : <code>T × (본인 인정분 ÷ M)</code> — 생산(S분)과 기타(O분)로 나눠 표시합니다.</li>
        <li><b>확정</b> : 입력 담당자가 [실적 확정]을 누르면 참여자의 업무데이터에 반영됩니다. 확정 뒤 고치면 "재확정 필요"로 바뀝니다.</li>
      </ol>
      <h4 style="margin:10px 0 4px">난이도별 분 (${esc(ymLabel(ym))} 기준 · 보기만)</h4>
      <table class="list prt"><thead><tr><th></th>${PRL.map(x => `<th>${x}</th>`).join('')}<th>없음</th></tr></thead><tbody>
        <tr><td><b>케이스</b></td>${cs.map(v => `<td>${v}</td>`).join('')}<td>-</td></tr><tr><td><b>CPU 쿨러</b></td>${cl.map(v => `<td>${v}</td>`).join('')}<td>0</td></tr></tbody></table>
      <div class="note" style="margin-top:8px">예) 케이스 C(${M.M}분) + 쿨러 B(${M.R}분)인 PC 2대 → 2 × (${M.M} + ${M.R}) ÷ 30 = ${f2(2 * (M.M + M.R) / 30)}</div>
      <div class="acts"><button data-c>닫기</button></div>`, (bg, close) => { $('[data-c]', bg).onclick = close; });
  }
  async function prSettings(P) {
    let R; try { R = await api('prSettings'); S.prCfg = R; } catch (e) { return toast(e.message, true); }
    const c = R.cfg || {}, adm = !!R.admin && !S.pv, dis = adm ? '' : 'disabled';
    modal(`<h3>생산업무 설정</h3>
      <h4 style="margin:4px 0">계산 기준 (보기만)</h4>
      <table class="list prt"><tbody><tr><td>하루 인정분 (정상)</td><td><b>480분</b></td></tr><tr><td>반차 인정분</td><td><b>240분</b></td></tr><tr><td>환산 기준</td><td><b>30분 = 1</b></td></tr><tr><td>기본 청소 15분</td><td>기타시간에 넣지 않음</td></tr><tr><td>케이스 · 쿨러 난이도 분</td><td>[📖 계산 방법]에서 확인</td></tr></tbody></table>
      <h4 style="margin:12px 0 4px">근무 구성 (참고용 · 계산에는 쓰이지 않음)</h4>
      <div class="fld"><label>출근 시각</label><input id="ps_s" type="time" value="${esc(c.start || '')}" ${dis}></div>
      <div class="fld"><label>퇴근 시각</label><input id="ps_e" type="time" value="${esc(c.end || '')}" ${dis}></div>
      <div class="fld"><label>식사 (분)</label><input id="ps_m" type="number" min="0" max="600" value="${+c.meal || 0}" ${dis}></div>
      <div class="fld"><label>휴식 (분)</label><input id="ps_r" type="number" min="0" max="600" value="${+c.rest || 0}" ${dis}></div>
      <div class="fld"><label>메모</label><input id="ps_n" maxlength="100" value="${esc(c.note || '')}" placeholder="예: 점심 12:00~13:00, 오전·오후 휴식 각 15분" ${dis}></div>
      <h4 style="margin:12px 0 4px">재고 적재구역 (공동작업 표 [구역] 칸)</h4>
      <div class="muted" style="font-size:12px">운영 설정 → 제품코드 목록 → <b>본체 목록 붙여넣기</b>에서 함께 저장됩니다 · 현재 ${Object.keys(R.zones || {}).length}건</div>
      ${adm ? '' : '<div class="muted">수정은 관리자만 할 수 있습니다</div>'}${R.by ? `<div class="muted" style="margin-top:6px">마지막 수정 ${esc(R.by)} ${esc((R.at || '').slice(5, 16))}</div>` : ''}
      <div class="acts"><button data-c>${adm ? '취소' : '닫기'}</button>${adm ? '<button class="primary" data-s>저장</button>' : ''}</div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      if ($('[data-s]', bg)) $('[data-s]', bg).onclick = async () => {
        try { const r = await api('prSettings', { mode: 'set', cfg: { start: $('#ps_s', bg).value, end: $('#ps_e', bg).value, meal: +$('#ps_m', bg).value || 0, rest: +$('#ps_r', bg).value || 0, note: $('#ps_n', bg).value.trim() } }); S.prCfg = r; toast('저장했습니다'); close(); drawProdBody(); }
        catch (e) { toast(e.message, true); }
      };
    });
  }
  async function prWho() { try { const rights=await loCall('can');S.loCan=!!rights.can;S.loStatsCan=rights.canStats??S.loCan;S.loMgr=!!rights.manage; } catch(e) { S.loCan=false;S.loStatsCan=false; } if (S.me.role === '관리자' || S.me.role === '매니저') return; try { S.prEd = !!(await api('prWho')).editor; } catch (e) { S.prEd = false; } }
  // ---------- PC 화면
  async function renderProd(opt) {
    S.prv = S.prv || { d: S.today }; if (opt && opt.date) S.prv.d = opt.date;
    if (S.prv.range) return renderProdRange();
    const main = $('#main'); main.innerHTML = pageHead('라인생산') + '<div class="pgb"><div class="muted" style="padding:20px">불러오는 중…</div></div>';
    api('prSettings').then(r => { S.prCfg = r; if (r && r.zones && S.prP && $('#prbody')) drawProdBody(); }).catch(() => { });   // v33.67 : 구역 목록이 늦게 오면 표 다시 그림
    let P; try { P = await api('prGet', { date: S.prv.d }); } catch (e) { main.innerHTML = pageHead('라인생산') + `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
    if (S.view !== 'prod') return;
    if (!P.draft || !P.draft.people) P.draft = Object.assign({ items: [], oth: [], mobEx: [], mobEdit: {} }, P.draft || {}, { people: prAutoPeople(P) });
    P.draft.items = P.draft.items || []; P.draft.oth = P.draft.oth || []; P.draft.mobEx = P.draft.mobEx || []; P.draft.mobEdit = P.draft.mobEdit || {};
    S.prP = P; S.prSt = P.ver ? { k: 'ok', t: (P.at || '').slice(11, 16) } : { k: 'new' }; drawProd();
  }
  // v29.76 read-only period query (PC line-production view only). Reuses existing prGet and prCalc: no new SQL/RPC.
  async function renderProdRange() {
    S.prv = S.prv || { d: S.today };
    S.prv.range = true;
    S.prv.rfrom = S.prv.rfrom || C.addDays(S.today, -6);
    S.prv.rto = S.prv.rto || S.today;
    const main = $('#main');
    main.innerHTML = pageHead('라인생산', '<span class="prst">기간별 생산현황 · 조회 전용</span>', '<button id="prRangeBack">‹ 일일 생산으로</button>'+loPageLinks('prod')) + `<div class="pgb prpg pr-range">
      <div class="card pr-range-controls"><div class="mgch"><b>기간별 생산현황</b><span class="muted">저장 · 수정 없이 실제 입력과 확정 실적을 조회합니다</span></div>
      <div class="pr-range-tools"><label>시작일 <input id="prRangeFrom" type="date" value="${esc(S.prv.rfrom)}"></label><label>종료일 <input id="prRangeTo" type="date" value="${esc(S.prv.rto)}"></label><button class="primary" id="prRangeGo">조회</button></div>
      <div class="note">하루 단위 조회 · 최대 62일 · 확정된 날짜는 확정 당시 기록, 미확정 날짜는 현재 입력 기준입니다. 일평균은 입력이 있는 날 기준입니다.</div>
      </div><div id="prRangeResult" aria-live="polite" class="pr-range-result"><div class="muted">[조회]를 누르면 기간별 생산 수량과 환산이 표시됩니다.</div></div></div>`;
    $('#prRangeBack').onclick = () => { S.prRangeSeq = (S.prRangeSeq || 0) + 1; S.prv.range = false; renderProd(); };
    $('#prRangeGo').onclick = () => prRangeLoad();
  }
  async function prRangeLoad() {
    const from = $('#prRangeFrom') && $('#prRangeFrom').value, to = $('#prRangeTo') && $('#prRangeTo').value;
    if (!from || !to || from > to) return toast('조회 시작일과 종료일을 확인하세요', true);
    const ds = []; for (let d = from; d <= to && ds.length < 63; d = C.addDays(d, 1)) ds.push(d);
    if (ds.length > 62 || ds[ds.length - 1] !== to) return toast('한 번에 최대 62일까지만 조회할 수 있습니다', true);
    S.prv.rfrom = from; S.prv.rto = to;
    const seq = S.prRangeSeq = (S.prRangeSeq || 0) + 1;
    const target = $('#prRangeResult');
    if (!target) return;
    target.innerHTML = '<div class="card muted">기간별 실적을 읽는 중… <b id="prRangeProgress">0 / ' + ds.length + '</b></div>';
    const data = new Array(ds.length), errors = [];
    let next = 0, finished = 0;
    const worker = async () => {
      while (next < ds.length && S.prRangeSeq === seq && S.view === 'prod' && S.prv.range) {
        const i = next++, d = ds[i];
        try {
          const P = await api('prGet', { date: d });
          // Only confirmed snapshots are finalized; don't recalculate using subsequently edited mobile rows.
          const confirmed = P.status === 'confirmed' && P.conf && P.conf.tot;
          if (!confirmed) {
            P.draft = P.draft || {};
            if (!P.draft.people) P.draft.people = prAutoPeople(P);
            P.draft.items = P.draft.items || []; P.draft.oth = P.draft.oth || [];
            P.draft.mobEx = P.draft.mobEx || []; P.draft.mobEdit = P.draft.mobEdit || {};
          }
          const V = confirmed ? P.conf.tot : prCalc(P);
          const has = !!(confirmed || (P.draft && ((P.draft.items || []).length || (P.draft.oth || []).length)) || (P.mobile || []).length);
          data[i] = { d, has, status: confirmed ? '확정' : P.status === 'changed' ? '재확정 필요' : has ? '미확정' : '입력 없음',
            qty: +V.qty || 0, S: +V.S || 0, O: +V.O || 0, T: +V.T || 0,
            ppl: confirmed ? (P.conf.alloc || []).length : (V.ppl || []).length };
        } catch (e) { errors.push({ d, msg: (e && e.message) || String(e) }); }
        finished++;
        if (S.prRangeSeq === seq && $('#prRangeProgress')) $('#prRangeProgress').textContent = finished + ' / ' + ds.length;
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, ds.length) }, worker));
    if (S.prRangeSeq !== seq || S.view !== 'prod' || !S.prv.range || !$('#prRangeResult')) return;
    if (errors.length) {
      $('#prRangeResult').innerHTML = `<div class="warn">조회에 실패한 날짜 ${errors.length}일이 있어 합계를 표시하지 않습니다. ${errors.map(e => esc(e.d)).join(', ')}<br>잠시 후 [조회]를 다시 눌러 주세요.</div>`;
      return;
    }
    const used = data.filter(x => x.has), sums = used.reduce((a, r) => {
      ['qty', 'S', 'O', 'T'].forEach(k => a[k] += r[k]); return a;
    }, { qty: 0, S: 0, O: 0, T: 0 });
    const n = used.length, num2 = x => f2(x), numQ = x => Number.isInteger(x) ? x.toLocaleString('ko-KR') : f2(x);
    const td = (r, k) => r.has ? (k === 'qty' || k === 'ppl' ? numQ(r[k]) : num2(r[k])) : '—';
    const rows = data.map(r => `<tr class="${r.status === '재확정 필요' ? 'pr-range-changed' : ''}"><td>${esc(dLabel(r.d))}</td><td><span class="pr-range-status ${r.status === '확정' ? 'ok' : ''}">${esc(r.status)}</span></td><td class="num">${td(r, 'qty')}</td><td class="num">${td(r, 'S')}</td><td class="num">${td(r, 'O')}</td><td class="num"><b>${td(r, 'T')}</b></td><td class="num">${td(r, 'ppl')}</td></tr>`).join('');
    const stats = `<div class="prsum"><div><small>조회 기간</small><b>${ds.length}<em>일</em></b></div><div><small>실적 입력일</small><b>${n}<em>일</em></b></div><div><small>생산 총수량</small><b>${numQ(sums.qty)}<em>대</em></b></div><div><small>총 환산</small><b class="c2">${num2(sums.T)}</b></div></div>`;
    $('#prRangeResult').innerHTML = `${stats}<div class="card prc pr-range-table"><div class="mgch"><b>날짜별 생산현황</b><span class="muted">${esc(dLabel(from))} ~ ${esc(dLabel(to))} · 미확정 포함</span></div>
      <div class="pr-range-scroll"><table class="list prt"><thead><tr><th>일자</th><th>확정 상태</th><th>생산수량(대)</th><th>생산환산(S)</th><th>기타환산(O)</th><th>총환산(T)</th><th>작업인원(명)</th></tr></thead>
      <tbody>${rows}<tr class="pr-range-total"><th colspan="2">기간 합계</th><th>${numQ(sums.qty)}</th><th>${num2(sums.S)}</th><th>${num2(sums.O)}</th><th>${num2(sums.T)}</th><th>—</th></tr>
      <tr class="pr-range-avg"><th colspan="2">일평균 (입력 ${n}일)</th><th>${n ? num2(sums.qty / n) : '—'}</th><th>${n ? num2(sums.S / n) : '—'}</th><th>${n ? num2(sums.O / n) : '—'}</th><th>${n ? num2(sums.T / n) : '—'}</th><th>—</th></tr>
      </tbody></table></div><div class="note">작업인원은 날짜별 인원입니다. 중복 참여 가능성이 있어 기간 합계/일평균에서는 합산하지 않습니다. 미확정·재확정 필요일은 확정 실적과 다를 수 있습니다.</div></div>`;
  }

  function prAutoPeople(P) {
    const off = {}; (P.off || []).forEach(([n, k]) => { const x = normName(n); if (!off[x] || k !== '반차') off[x] = k; });
    const U = {}; (P.users || []).forEach(u => (U[normName(u.name)] = u));
    const names = [...new Set((P.roster || []).filter(r => !['퇴사', '육아', '병가'].includes(r.status)).map(r => normName(r.name)).concat((P.users || []).filter(u => u.group === '라인').map(u => normName(u.name))))];
    const SW = Array.isArray(P.satWork) ? new Set(P.satWork.map(normName)) : null;   // v35.24 : 토요일은 토요근무 배정 + 수당근무 명단만 출근
    return names.map(n => { const u = U[n], o = off[n] || (SW && !SW.has(n) ? '토요 미출근' : ''); return { name: u ? u.name : n, userId: u ? u.id : '', group: '라인', st: o || '출근', inc: !o || o === '반차', half: o === '반차', base: o === '반차' ? 240 : 480, ot: 0, line: true }; })
      .sort((a, b) => (b.inc - a.inc) || a.name.localeCompare(b.name));
  }
  let prTimer = null;
  function prDirty() { S.prSt = { k: 'wait' }; prStatus(); clearTimeout(prTimer); prTimer = setTimeout(prSave, 900); setTimeout(drawProdBody, 0); }
  async function prSave() {
    const P = S.prP; if (!P || !P.edit || S.pv) return; S.prSt = { k: 'saving' }; prStatus();
    try { const r = await api('prSave', { date: P.date, ver: P.ver, draft: P.draft }); P.ver = r.ver; P.status = r.status; S.prSt = { k: 'ok', t: r.at.slice(11, 16) }; }
    catch (e) { S.prSt = /충돌/.test(e.message) ? { k: 'conflict', m: e.message } : { k: 'fail', m: e.message }; }
    prStatus(); prConfBar();
  }
  function prStatus() {
    const el = $('#prst'); if (!el) return; const s = S.prSt || {};
    el.className = 'prst ' + s.k; el.innerHTML = s.k === 'saving' ? '저장 중…' : s.k === 'wait' ? '입력 중…' : s.k === 'ok' ? '✓ 임시저장 ' + (s.t || '') : s.k === 'fail' ? '⚠ 저장 실패 · <button class="sm" id="prre">다시 저장</button>' : s.k === 'conflict' ? '⚠ 충돌 : ' + esc(s.m) + ' <button class="sm" id="prld">새로 불러오기</button>' : '새 입력';
    if ($('#prre')) $('#prre').onclick = prSave; if ($('#prld')) $('#prld').onclick = () => renderProd();
  }
  function prConfBar() {
    const el = $('#prcf'), P = S.prP; if (!el || !P) return;
    el.innerHTML = P.status === 'confirmed' ? `<span class="mgst done">확정됨 · ${esc(P.confBy)} ${esc((P.confAt || '').slice(5, 16))}</span>` : P.status === 'changed' ? `<span class="mgst late">확정 후 수정됨 → 재확정 필요</span>` : '<span class="mgst wait">미확정 (개인 실적에 아직 반영 안 됨)</span>';
  }
  function drawProd() {
    const P = S.prP, main = $('#main');
    main.innerHTML = pageHead('라인생산', `<div class="row" style="gap:6px;margin-left:12px"><button id="prpv">‹</button><input type="date" id="prd" value="${P.date}"><button id="prnx">›</button><button id="prtd">오늘</button></div><span id="prst" class="prst"></span><span id="prcf"></span>`,
      `${prShowHelp(P) ? '<button id="prset" class="lo-nav-settings">⚙ 설정</button>' : ''}<button id="prRangeOpen" class="lo-nav-range">▦ 기간별 생산현황</button>${loPageLinks('prod')}${prShowHelp(P) ? '<button id="prhelp">📖 계산 방법</button>' : ''}${P.admin ? '<button id="pred">👤 입력 담당자</button>' : ''}${P.edit ? `<button class="primary" id="prok">✔ 실적 확정</button>` : '<span class="chip none">보기 전용</span>'}`) + `<div class="pgb prpg" id="prbody"></div>`;
    const mv = k => { S.prv.d = C.addDays(P.date, k); renderProd(); };
    $('#prpv').onclick = () => mv(-1); $('#prnx').onclick = () => mv(1); $('#prtd').onclick = () => { S.prv.d = S.today; renderProd(); }; $('#prd').onchange = e => { S.prv.d = e.target.value || S.today; renderProd(); };
    if ($('#prhelp')) $('#prhelp').onclick = () => prHelp(P); if ($('#prset')) $('#prset').onclick = () => prSettings(P);
    if ($('#prRangeOpen')) $('#prRangeOpen').onclick = () => { S.prv.range = true; renderProdRange(); };
    if ($('#prok')) $('#prok').onclick = prConfirm; if ($('#pred')) $('#pred').onclick = prEditors;
    prStatus(); prConfBar(); drawProdBody();
  }
  // v29.86: presentation only. Reparent existing inputs; do not mutate the draft.
  function prWorkerMount(P,R,box){
    const itemCard=box.querySelector('.pr-items'),peopleCard=box.querySelector('.pr-people'),otherCard=box.querySelector('.pr-other');
    if(!itemCard||!peopleCard||!otherCard)return;
    S.prv=S.prv||{d:P.date};
    if(!S.prv.workerUI||S.prv.workerUI.date!==P.date)S.prv.workerUI={date:P.date,open:{},owners:{}};
    const ui=S.prv.workerUI,previous=ui.owners,nextOwners={};
    const people=P.draft.people||[],users=P.users||[],groups=new Map();
    const personKey=p=>p.userId||'x:'+p.name;
    people.forEach(p=>{const key=personKey(p);if(!groups.has(key))groups.set(key,{key,name:p.name,person:p,items:[],other:[],participation:[]});});
    const groupFor=key=>{
      if(!groups.has(key))groups.set(key,{key,name:key==='__unassigned'?'수행자 미지정':(users.find(u=>u.id===key)?.name||String(key).replace(/^x:/,'')),items:[],other:[],participation:[]});
      return groups.get(key);
    };
    const common={key:'__common',items:[],other:[],participation:[]};
    const changedOwner=(id,key)=>{nextOwners[id]=key;if(previous[id]!==undefined&&previous[id]!==key)ui.open[key]=true;else if(ui.ready&&previous[id]===undefined)ui.open[key]=true;};
    const itemRows=new Map([...itemCard.querySelectorAll('tr[data-it]')].map(tr=>[tr.dataset.it,tr]));
    R.items.forEach(x=>{const key=x.src==='개별'?(x.who||'__unassigned'):'__common',tr=itemRows.get(String(x.id));if(tr)(key==='__common'?common:groupFor(key)).items.push({row:tr,value:x});changedOwner('i:'+x.id,key);});
    const otherRows=new Map([...otherCard.querySelectorAll('tr[data-ot]')].map(tr=>[tr.dataset.ot,tr]));
    R.oth.forEach(x=>{const key=x.who||'__unassigned',tr=otherRows.get(String(x.id));if(tr)groupFor(key).other.push({row:tr,value:x});changedOwner('o:'+x.id,key);});
    peopleCard.querySelectorAll('tr[data-pp]').forEach(tr=>{const p=people[+tr.dataset.pp];if(p)groupFor(personKey(p)).participation.push(tr);});
    const itemTable=itemCard.querySelector('table'),otherTable=otherCard.querySelector('table'),peopleTable=peopleCard.querySelector('table');
    const tableFor=(template,rows)=>{
      const wrap=document.createElement('div');wrap.className='prw-table-scroll';
      const t=document.createElement('table');t.className=template.className;t.setAttribute('aria-label',template===itemTable?'생산 작업 내역':template===otherTable?'기타시간 내역':'참여시간·배분');
      const cols=template.querySelector('colgroup'),head=template.querySelector('thead');if(cols)t.append(cols.cloneNode(true));if(head)t.append(head.cloneNode(true));
      const body=document.createElement('tbody');rows.forEach(row=>body.append(row));t.append(body);wrap.append(t);return wrap;
    };
    const block=(title,template,rows)=>{const sec=document.createElement('section');sec.className='prw-detail-block';const h=document.createElement('h4');h.textContent=title;sec.append(h,tableFor(template,rows));return sec;};
    const root=document.createElement('div');root.className='card prc prw-workers';
    const bar=document.createElement('div');bar.className='mgch prw-toolbar';bar.innerHTML='<b>작업자별 내역</b><span class="prw-grow"></span>';
    ['prpaste','pradd','proadd','prpadd','prpre'].forEach(id=>{const b=box.querySelector('#'+id);if(b)bar.append(b);});root.append(bar);
    const heading=document.createElement('div');heading.className='prw-columns';heading.innerHTML=prWorkerColumns();root.append(heading);
    // Line-production layout only: common work is always visible at the top.
    // Employees without individual items or other-time entries do not occupy rows.
    const addGroup=(g,label,shared=false)=>{
      const details=document.createElement(shared?'section':'details');
      details.className='prw-worker'+(shared?' prw-common':'');
      details.dataset.worker=g.key;
      if(!shared)details.open=!!ui.open[g.key];
      const summary=document.createElement(shared?'div':'summary');
      summary.className='prw-summary';
      summary.innerHTML=prWorkerSummary(P,R,g,label,shared);
      details.append(summary);
      if(!shared)details.addEventListener('toggle',()=>{ui.open[g.key]=details.open;});
      const body=document.createElement('div');body.className='prw-detail';
      if(g.items.length)body.append(block(shared?'공동 생산 작업':'개별 생산 작업',itemTable,g.items.map(x=>x.row)));
      if(g.other.length)body.append(block('기타시간',otherTable,g.other.map(x=>x.row)));
      if(g.participation.length)body.append(block('참여시간·기존 배분',peopleTable,g.participation));
      if(!body.children.length){const empty=document.createElement('p');empty.className='prw-empty';empty.textContent='등록된 작업 내역이 없습니다.';body.append(empty);}
      details.append(body);root.append(details);
    };
    // Shared production is not owned by any individual and must never be repeated.
    addGroup(common,'공동 작업',true);
    const active=[...groups.values()].filter(g=>g.items.length||g.other.length);
    active.forEach(g=>addGroup(g,g.name));
    // Preserve the editable participation/allocated-time rows for people who have
    // no individual input without cluttering the worker production summary.
    const idleRows=[...groups.values()].filter(g=>!g.items.length&&!g.other.length).flatMap(g=>g.participation);
    if(idleRows.length){
      const d=document.createElement('details');d.className='prw-idle-settings';
      d.open=!!ui.open.__idle_settings;
      const sm=document.createElement('summary');sm.textContent='개별 입력 없는 참여 인원 · 배분 설정 ('+idleRows.length+'명)';
      d.append(sm,tableFor(peopleTable,idleRows));
      d.addEventListener('toggle',()=>{ui.open.__idle_settings=d.open;});
      root.append(d);
    }
    if(!active.length&&!common.items.length){const empty=document.createElement('p');empty.className='prw-empty';empty.textContent='등록된 공동·개별 생산 또는 기타시간 입력 내역이 없습니다.';root.insertBefore(empty,idleRows.length?root.lastElementChild:null);}
    // A shared item is rendered once, never duplicated into each person's detail.
    const note=itemCard.querySelector('.note');if(note)root.append(note);
    itemCard.before(root);itemCard.remove();peopleCard.remove();otherCard.remove();
    const basis=box.querySelector('.prb');if(basis){const d=document.createElement('details');d.className='prw-basis';d.innerHTML='<summary>계산 근거</summary>';basis.before(d);d.append(basis);}
    ui.owners=nextOwners;ui.ready=true;
  }
  function prWorkerColumns(){return '<span>작업자</span><span>조립수량 · 작업환산</span><span>기타시간 (분)</span><span>총 배분환산</span>';}
  function prWorkerSummary(P,R,g,label,shared){
    const v=R.ppl.find(p=>(p.userId||'x:'+p.name)===g.key);
    // Reuse the existing calculator on a view-only subset, with mobile records
    // already present in R.items/R.oth. Never include P.mobile a second time.
    const sub=prCalc(Object.assign({},P,{mobile:[],draft:Object.assign({},P.draft,{items:g.items.map(x=>x.value),oth:g.other.map(x=>x.value)})}));
    const incomplete=g.items.some(x=>x.value.conv==null);
    return `<span class="prw-name"><i aria-hidden="true">›</i><b>${esc(label)}</b></span><span class="prw-quantity" data-label=" 조립수량 · 작업환산"><span class="prw-qty"><b>${sub.qty}대</b> <small>(${incomplete?'확인 필요':f2(sub.S)})</small></span></span><span class="prw-other" data-label="기타시간"><span>${sub.H}분</span></span><span class="prw-total" data-label="총 배분환산" title="공동·개별 작업을 합친 기존 인정시간 비율 배분 결과"><b>${v?f2(v.p):'—'}</b>${v?`<small>생산 ${f2(v.s)} · 기타 ${f2(v.o)}</small>`:shared?'<small>참여시간 비율로 배분</small>':''}</span>`;
  }

  // v37.93 : 잘린 모델명 · 부품 칸에 마우스를 올리면 전체 이름
  document.addEventListener('mouseover', e => { const td = S.view === 'prod' && e.target.closest && e.target.closest('.prpg table.prt td'); if (!td || !$('.czn')) return; const i = $('.i-model,.i-case,.i-cooler,.i-psu', td); if (i) td.title = i.scrollWidth > i.clientWidth ? i.value : ''; });
  function drawProdBody() {
    const P = S.prP, box = $('#prbody'); if (!box) return; const R = prCalc(P), ed = P.edit && !S.pv, dis = ed ? '' : 'disabled', dr = P.draft;
    const U = P.users || [], uname = id => (U.find(u => u.id === id) || {}).name || '', opt = (arr, v) => arr.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
    const ppl = dr.people || [], who = (v, cls) => `<select class="${cls}" ${dis}><option value="">수행자</option>${ppl.map(p => { const k = p.userId || 'x:' + p.name; return `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(p.name)}</option>`; }).join('')}${v && !ppl.some(p => (p.userId || 'x:' + p.name) === v) ? `<option value="${esc(v)}" selected>${esc(uname(v) || String(v).replace(/^x:/, ''))}</option>` : ''}</select>`;
    const same = (P.same || []).length ? `<div class="note">다른 날 같은 제조번호 : ${(P.same || []).map(s => `${esc(s.no)} (${dLabel(s.d)} ${s.q}대)`).join(' · ')} — 분할 생산이면 그대로 두세요</div>` : '';
    const byP = {}; R.ppl.forEach(p => (byP[p.userId || p.name] = p));
    box.innerHTML = `<div class="prsum"><div><small>총 생산수량</small><b>${R.qty}<em> 대</em></b></div><div><small>생산 환산 (S)</small><b class="c1">${f2(R.S)}</b></div><div><small>기타시간</small><b>${R.H}<em> 분 → ${f2(R.O)}</em></b></div><div><small>총 환산 (T)</small><b class="c2">${f2(R.T)}</b></div><div><small>작업 인원</small><b>${R.ppl.length}<em> 명 · ${R.M}분</em></b></div></div>
      ${R.iss.length ? `<div class="warn" style="margin-bottom:10px"><b>확정 전에 고칠 것 ${R.iss.length}건</b> · ${R.iss.map(esc).join(' · ')}</div>` : '<div class="note" style="margin-bottom:10px">✓ 확정할 수 있습니다</div>'}
      <div class="card prc pr-items"><div class="mgch"><b>① 생산 목록</b><span class="muted">공동생산 + 개별 조립 · 사양표는 한 번에 여러 건 붙여넣기 가능</span><span style="flex:1"></span>${ed ? '<button id="prpaste" class="primary sm">📋 사양표 붙여넣기</button><button id="pradd" class="sm">＋ 직접 추가</button>' : ''}</div>
        <div style="overflow:auto"><table class="list prt"><colgroup><col style="width:6%"><col style="width:9%"><col style="width:5%"><col style="width:18%"><col style="width:14%"><col style="width:5%"><col style="width:14%"><col style="width:5%"><col style="width:10%"><col style="width:4%"><col style="width:5%"><col style="width:6%"><col style="width:3%"></colgroup><thead><tr><th class="l">구분</th><th>제조번호</th><th title="재고 적재구역 (제품코드 목록 → 본체 목록 붙여넣기)">구역</th><th>모델명</th><th>케이스</th><th>난이도</th><th>CPU쿨러</th><th>난이도</th><th>파워</th><th>수량</th><th>환산</th><th>등록</th><th></th></tr></thead><tbody>
        ${R.items.map(x => { const mob = !!x.mob; return `<tr data-it="${x.id}" class="${x.conv == null ? 'prbad' : ''}"><td class="pr-source-cell">${mob ? `<div class="pr-mobile-source" title="폰 입력 · ${esc(x.src)}${x.src === '개별' ? ' · ' + esc(x.whoName || uname(x.who)) : ''}"><div class="pr-mobile-source-kind"><span class="rtag pmt">폰</span><span class="pr-source-label">${esc(x.src)}</span></div>${x.src === '개별' ? `<span class="pr-mobile-person">${esc(x.whoName || uname(x.who))}</span>` : ''}</div>` : `<select class="i-src" ${dis}>${opt(['공동', '개별'], x.src)}</select>${x.src === '개별' ? who(x.who, 'i-who') : ''}`}</td>
          <td><input class="i-no" value="${esc(x.no || '')}" ${dis || (mob ? 'disabled' : '')} style="width:110px">${x.carry && x.carry.from ? `<div class="pr-carry" title="상황판 미완료 작업 자동 이월">↩ ${esc(String(x.carry.from).slice(5).replace('-', '/'))} 이월</div>` : ''}${x.carriedOut ? `<div class="pr-carry o" title="남은 수량은 다음 날 목록으로 자동 이월">→ ${+x.carriedOut}대 이월됨</div>` : ''}${(P.loActive || {})[x.id] ? `<div class="pr-carry l" title="라인 상황판에서 진행 중">▶ 상황판 진행 ${+P.loActive[x.id]}대</div>` : ''}</td><td>${(z => z ? `<span class="pr-zone">${esc(z)}</span>` : '<span class="muted">—</span>')(prZoneOf(x))}</td><td><input class="i-model" value="${esc(x.model || '')}" placeholder="확인 필요" ${dis} style="width:170px"></td>
          <td><input class="i-case" value="${esc(x.case || '')}" placeholder="확인 필요" ${dis} style="width:130px"></td><td><select class="i-cs ${x.cs ? '' : 'need'}" ${dis}><option value="">-</option>${opt(PR_CS, x.cs)}</select></td>
          <td><input class="i-cooler" value="${esc(x.cooler || '')}" placeholder="확인 필요" ${dis} style="width:130px"></td><td><select class="i-cl ${x.cl ? '' : 'need'}" ${dis}><option value="">-</option>${opt(PR_CL, x.cl)}</select></td>
          <td><input class="i-psu" value="${esc(x.psu || '')}" placeholder="확인 필요" ${dis} style="width:110px"></td><td><input class="i-q" type="number" min="1" value="${esc(x.q || '')}" ${dis} style="width:56px"></td>
          <td><b>${x.conv == null ? '-' : f2(x.conv)}</b>${x.unit != null && +x.q > 1 ? `<div class="muted">대당 ${f2(x.unit)}</div>` : ''}</td><td class="pr-at">${x.at ? esc(x.at) : '<span class="muted">—</span>'}</td><td>${ed ? `<button class="sm i-del" title="${mob ? '이 폰 입력 빼기' : '삭제'}">✕</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="13" class="muted" style="padding:18px">[📋 사양표 붙여넣기]로 생산 목록을 넣으세요</td></tr>'}
        </tbody></table></div>${same}</div>
    <div class="card prc pr-people"><div class="mgch"><b>② 참여 인원 · 배분</b><span class="muted">정상 480 · 반차 240 · 공식 야근 ${P.asmOt || 0}분</span><span style="flex:1"></span>${ed ? `<button id="prpadd" class="sm">＋ 타 그룹 지원자</button><button id="prpre" class="sm" title="출근 · 연차 다시 불러오기">↻</button>` : ''}</div>
        <div class="tbs"><table class="list prt"><thead><tr><th>참여</th><th>이름</th><th>상태</th><th>인정분</th><th>야근분</th><th>비율</th><th>생산</th><th>기타</th><th>합계</th></tr></thead><tbody>
        ${ppl.map((p, i) => { const r = byP[p.userId || p.name]; const on = r && p.inc; return `<tr data-pp="${i}" class="${p.inc ? '' : 'prout'}"><td><input type="checkbox" class="p-inc" ${p.inc ? 'checked' : ''} ${dis}></td><td><b>${esc(p.name)}</b>${!p.userId ? ' <span class="rtag pendt" title="계정이 없어 배분만 계산하고 개인 실적에는 반영되지 않습니다">개인반영 없음</span>' : ''}${p.line || !p.userId && !p.ext ? '' : ` <span class="rtag">${esc(p.group || '지원')}</span>`}</td>
          <td>${p.st && p.st !== '출근' ? `<span class="mgst ${p.st === '반차' ? 'ing' : 'wait'}">${esc(p.st)}</span>` : '출근'}</td><td><input class="p-base" type="number" min="0" max="720" value="${p.base}" ${dis} style="width:56px"></td><td><input class="p-ot" type="number" min="0" max="${P.asmOt || 0}" value="${p.ot || 0}" ${dis || (!(P.asmOt > 0) || !p.userId ? 'disabled' : '')} style="width:48px"></td>
          <td>${on ? pct(R.M ? r.m / R.M : 0) : '-'}</td><td>${on ? f2(r.s) : '-'}</td><td>${on ? f2(r.o) : '-'}</td><td><b>${on ? f2(r.p) : '-'}</b></td></tr>`; }).join('')}
        </tbody></table></div>
      </div>
    <div class="card prc pr-other"><div class="mgch"><b>③ 기타시간 (지원 · 정리 등)</b><span class="muted">실제 한 사람 · 항목 · 분 · 사유 → 전체 실적에 합산 후 참여시간 비율로 나눔 · 기본 청소 15분은 넣지 않음</span><span style="flex:1"></span>${ed ? '<button id="proadd" class="sm">＋ 추가</button>' : ''}</div>
        <div class="pr-other-scroll"><table class="list prt"><colgroup><col style="width:140px"><col style="width:140px"><col style="width:90px"><col><col style="width:48px"></colgroup><thead><tr><th>수행자</th><th>항목</th><th>분</th><th>사유</th><th></th></tr></thead><tbody>
        ${R.oth.map(x => { const mob = !!x.mob; return `<tr data-ot="${x.id}"><td>${mob ? '<span class="rtag pmt">폰</span> ' + esc(x.whoName || uname(x.who)) : who(x.who, 'o-who')}</td><td><select class="o-cat" ${dis || (mob ? 'disabled' : '')}>${opt(PR_OTH, x.cat)}</select></td><td><input class="o-min" type="number" min="1" value="${esc(x.mins || '')}" ${dis || (mob ? 'disabled' : '')} style="width:70px"></td><td><input class="o-rs" value="${esc(x.reason || '')}" ${dis || (mob ? 'disabled' : '')} placeholder="예: 2층 정리" style="width:100%"></td><td>${ed ? '<button class="sm o-del">✕</button>' : ''}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted" style="padding:12px">없음 (모두 라인 작업)</td></tr>'}
        </tbody></table></div></div>
    ${prShowHelp(P) ? prBasis(P, R) : ''}`;
    prWorkerMount(P,R,box);
    if (!ed) return;
    const itemOf = tr => { const id = tr.dataset.it; if (id[0] === 'm' && !dr.items.find(x => x.id === id)) { const mid = id.slice(1); dr.mobEdit[mid] = dr.mobEdit[mid] || {}; return dr.mobEdit[mid]; } return dr.items.find(x => x.id === id); };
    // v35.60 : 라인 상황판에서 진행 중인 줄은 지우거나 제조번호·모델·수량을 바꾸기 전에 경고 (기본 = 취소)
    const prLiveOk = async (it, what) => { const n = +((P.loActive || {})[it && it.id] || 0); if (!n) return true; return await confirmBox(`<b>라인 상황판에서 진행 중인 작업입니다</b> (남은 ${n}대)<br>${what}하면 실적이 맞지 않을 수 있습니다.<br><span class="muted">끝나지 않은 작업은 다음 날 목록으로 <b>자동 이월</b>됩니다 · 지우고 다시 등록하지 마세요</span>`, `그래도 ${what}`); };
    const bindF = (sel, key, num) => $$(sel, box).forEach(el => (el.onchange = async () => { const it = itemOf(el.closest('tr')); if (!it) return; if (['no', 'model', 'q'].includes(key) && !(await prLiveOk(it, '수정'))) { el.value = it[key] == null ? '' : it[key]; return; } it[key] = num ? +el.value : el.value; prDirty(); }));
    bindF('.i-src', 'src'); bindF('.i-who', 'who'); bindF('.i-no', 'no'); bindF('.i-model', 'model'); bindF('.i-case', 'case'); bindF('.i-cs', 'cs'); bindF('.i-cooler', 'cooler'); bindF('.i-cl', 'cl'); bindF('.i-psu', 'psu'); bindF('.i-q', 'q', 1);
    $$('.i-del', box).forEach(b => (b.onclick = async () => { const id = b.closest('tr').dataset.it; if (id[0] === 'm' && !dr.items.find(x => x.id === id)) { if (!(await confirmBox('이 폰 입력을 생산 목록에서 뺄까요?<br><span class="muted">작업자 입력 기록은 남습니다</span>', '빼기'))) return; dr.mobEx.push(id.slice(1)); } else { if (!(await prLiveOk(dr.items.find(x => x.id === id), '삭제'))) return; dr.items = dr.items.filter(x => x.id !== id); } prDirty(); }));
    const othOf = tr => dr.oth.find(x => x.id === tr.dataset.ot);
    const bindO = (sel, key, num) => $$(sel, box).forEach(el => (el.onchange = () => { const o = othOf(el.closest('tr')); if (!o) return; o[key] = num ? +el.value : el.value; prDirty(); }));
    bindO('.o-who', 'who'); bindO('.o-cat', 'cat'); bindO('.o-min', 'mins', 1); bindO('.o-rs', 'reason');
    $$('.o-del', box).forEach(b => (b.onclick = () => { const id = b.closest('tr').dataset.ot; if (id[0] === 'm' && !dr.oth.find(x => x.id === id)) dr.mobEx.push(id.slice(1)); else dr.oth = dr.oth.filter(x => x.id !== id); prDirty(); }));
    const ppOf = el => dr.people[+el.closest('tr').dataset.pp];
    $$('.p-inc', box).forEach(el => (el.onchange = () => { ppOf(el).inc = el.checked; prDirty(); }));
    $$('.p-base', box).forEach(el => (el.onchange = () => { ppOf(el).base = Math.max(0, +el.value || 0); prDirty(); }));
    $$('.p-ot', box).forEach(el => (el.onchange = () => { ppOf(el).ot = Math.max(0, +el.value || 0); prDirty(); }));
    $('#proadd').onclick = () => { dr.oth.push({ id: prUid(), who: '', cat: '정리지원', mins: '', reason: '' }); prDirty(); };
    $('#pradd').onclick = () => { dr.items.push({ id: prUid(), at: prAtNow(), src: '공동', no: '', q: 1, model: '', case: '', cooler: '', psu: '', cs: '', cl: '' }); prDirty(); };
    $('#prpaste').onclick = prPaste;
    $('#prpre').onclick = async () => { if (!(await confirmBox('출근 · 연차를 다시 불러와 참여 인원을 새로 만들까요?<br><span class="muted">직접 고친 인정분 · 야근분 · 추가한 지원자는 초기화됩니다</span>', '다시 불러오기'))) return; dr.people = prAutoPeople(P); prDirty(); };
    $('#prpadd').onclick = () => {
      const have = new Set(dr.people.map(p => p.userId).filter(Boolean));
      modal(`<h3>타 그룹 · 계약직 · 일용직 추가</h3><div class="seg" style="margin:6px 0"><button class="on" data-pm="acct">계정 있는 사람</button><button data-pm="ext">계정 없는 사람 (이름 입력)</button></div>
        <div class="fld" id="pbA"><label>사람</label><select id="pau">${U.filter(u => !have.has(u.id) && u.group !== '팀장').map(u => `<option value="${u.id}">${esc(u.name)} · ${esc(u.group)}</option>`).join('')}</select></div>
        <div class="fld hide" id="pbE"><label>이름</label><input id="pan" maxlength="20" placeholder="예: 홍길동"><label style="margin-top:6px">구분</label><select id="pag"><option>계약직</option><option>일용직</option><option>타 부서</option><option>기타</option></select><div class="note" style="margin-top:6px">계정이 없으면 <b>배분 계산에는 포함</b>되지만 <b>개인 실적에는 반영되지 않습니다</b> (화면에만 기록).</div></div>
        <div class="fld"><label>실제 라인 참여 시간 (분)</label><input id="pam" type="number" min="1" max="720" value="120"></div><div class="acts"><button data-c>취소</button><button class="primary" data-s>추가</button></div>`, (bg, close) => {
        let md = 'acct'; $$('[data-pm]', bg).forEach(b => (b.onclick = () => { md = b.dataset.pm; $$('[data-pm]', bg).forEach(x => x.classList.toggle('on', x === b)); $('#pbA', bg).classList.toggle('hide', md !== 'acct'); $('#pbE', bg).classList.toggle('hide', md !== 'ext'); }));
        $('[data-c]', bg).onclick = close; $('[data-s]', bg).onclick = () => {
          const m = +$('#pam', bg).value; if (!(m > 0)) return toast('시간을 넣으세요', true);
          if (md === 'acct') { const u = U.find(x => x.id === $('#pau', bg).value); if (!u) return toast('사람을 고르세요', true); dr.people.push({ name: u.name, userId: u.id, group: u.group, st: '지원', inc: true, half: false, base: m, ot: 0, line: false }); }
          else { const n = $('#pan', bg).value.trim(); if (n.length < 2) return toast('이름을 넣으세요', true); if (dr.people.some(p => p.name === n)) return toast('이미 있는 이름입니다', true); dr.people.push({ name: n, userId: '', ext: true, group: $('#pag', bg).value, st: '지원', inc: true, half: false, base: m, ot: 0, line: false }); }
          close(); prDirty();
        };
      });
    };
  }
  function prPaste() {
    const P = S.prP, dr = P.draft;
    modal(`<h3>📋 사양표 붙여넣기</h3><div class="note">관리툴의 <b>주문서 정보 창</b>을 복사해 붙여 넣으세요. 제조번호·모델·수량·부품과 전산 시리얼을 확인한 뒤 목록에 넣으세요.</div>
      <textarea id="ppt" style="width:100%;min-height:100px;font-size:12px" placeholder="관리툴의 주문서 정보 창을 복사해 붙여 넣으세요."></textarea>
      <div class="row" style="gap:8px;margin-top:6px"><label class="row" style="gap:4px">구분 <select id="pps"><option>공동</option><option>개별</option></select></label><span id="ppw" class="muted"></span></div>
      <div id="ppv" style="max-height:min(45vh,420px);overflow:auto;margin-top:6px"></div>
      <div class="acts"><button data-c>취소</button><button class="primary" data-s>목록에 넣기</button></div>`, (bg, close) => {
      let L = [];
      const input = $('#ppt', bg);
      const show = () => {
        L = prParse(input.value);
        $('#ppv', bg).innerHTML = L.map(x => {
          const parts = x.ops.specs;
          const serials = x.ops.serials || [];
          const serialWarning = serials.length && (serials.length !== x.q || new Set(serials).size !== serials.length);
          return `<details open style="margin:6px 0;border:1px solid var(--brd);border-radius:8px;padding:8px">
            <summary style="cursor:pointer"><b>${esc(x.no || '제조번호 확인 필요')} · ${esc(x.model || '모델명 확인 필요')}</b>
              <span class="muted"> · ${x.q ? x.q+'대' : '수량 확인 필요'} · 모델 제품코드 ${esc(x.ops.code || '미확인')} · 부품 ${parts.length}개</span></summary>
            ${parts.length ? `<table class="list" style="margin-top:6px"><thead><tr><th>부품 분류</th><th>제품명 · 사양</th><th>제품코드</th><th>수량</th></tr></thead>
              <tbody>${parts.map(part => `<tr><td>${esc(part.kind)}</td><td>${esc(part.name)}</td><td>${esc(part.code || '—')}</td><td>${esc(part.q || '—')}</td></tr>`).join('')}</tbody></table>`
              : '<p class="muted">읽은 부품 사양이 없습니다. 부품명과 제품코드가 보이는 주문서 정보 창을 복사하세요.</p>'}
            ${serials.length ? `<details style="margin-top:8px"><summary>전산 시리얼 ${serials.length}개${serialWarning ? ' · 제조 수량 또는 중복 확인 필요' : ''}</summary>
              <div class="muted" style="padding:6px 0;overflow-wrap:anywhere">${serials.map(esc).join(' · ')}</div></details>` : ''}
          </details>`;
        }).join('');
        $('#ppw', bg).textContent = L.length ? L.length + '건 인식' : '';
      };
      input.oninput = show;
      input.onpaste = loPasteSpecClipboard;
      $('[data-c]', bg).onclick = close;
      input.focus();
      $('[data-s]', bg).onclick = async () => {
        if (!L.length) return toast('인식된 사양표가 없습니다', true);
        const dup = L.filter(x => x.no && dr.items.some(y => String(y.no) === String(x.no)));
        if (dup.length && !(await confirmBox(`같은 날 이미 있는 제조번호 : <b>${dup.map(x => esc(x.no)).join(', ')}</b><br>새 줄로 <b>추가</b>할까요? (기존 줄을 고치려면 취소 후 목록에서 수정)`, '새로 추가'))) return;
        const src = $('#pps', bg).value; L.forEach(x => dr.items.push({ id: prUid(), at: prAtNow(), src, who: '', no: x.no, q: x.q || 1, model: x.model, case: x.case, cooler: x.cooler, psu: x.psu, ops: x.ops, cs: '', cl: x.cooler === '기본 쿨러 (CPU 동봉)' ? '' : '' }));
        close(); toast(L.length + '건을 넣었습니다 · 케이스 · 쿨러 난이도를 고르세요'); prDirty();
      };
    }, 'wide');
  }
  async function prConfirm() {
    const P = S.prP; clearTimeout(prTimer); if (S.prSt && S.prSt.k !== 'ok') await prSave();
    if (!S.prSt || S.prSt.k !== 'ok') return toast('임시저장이 끝나지 않았습니다', true);
    const R = prCalc(P); if (R.iss.length) return toast('확정 전에 고칠 것 ' + R.iss.length + '건 (④ 계산 결과 아래)', true);
    if (P.period && P.period.status === '마감' && !P.admin) return toast('마감된 달은 관리자만 재확정할 수 있습니다', true);
    const prev = {}; ((P.conf && P.conf.alloc) || []).forEach(a => (prev[a.userId] = a.p));
    const rows = R.ppl.map(p => ({ p, old: prev[p.userId] })); Object.keys(prev).filter(id => !R.ppl.some(p => p.userId === id)).forEach(id => rows.push({ p: { name: (P.users.find(u => u.id === id) || {}).name || id, userId: id, p: 0, gone: true }, old: prev[id] }));
    modal(`<h3>✔ 실적 ${P.conf ? '재확정' : '확정'} · ${dLabel(P.date)}</h3><div class="note">총환산 <b>${f2(R.T)}</b> (생산 ${f2(R.S)} + 기타 ${f2(R.O)}) · 참여 ${R.ppl.length}명 ${R.M}분 → 각자 일일 업무데이터에 <b>'생산업무 배분'</b>으로 들어갑니다. 개인이 직접 입력한 내용은 그대로입니다.${P.conf ? '<br>재확정 : 이전 자동 배분만 바뀝니다 (더해지지 않음).' : ''}</div>
      <table class="list"><thead><tr><th>이름</th>${P.conf ? '<th>이전</th>' : ''}<th>${P.conf ? '변경 후' : '배분'}</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.p.name)}</td>${P.conf ? `<td>${r.old == null ? '-' : f2(r.old)}</td>` : ''}<td><b class="${r.p.gone ? 't-lo' : ''}">${r.p.gone ? '빠짐 (0)' : f2(r.p.p)}</b></td></tr>`).join('')}</tbody></table>
      <div class="acts"><button data-c>취소</button><button class="primary" data-s>${P.conf ? '재확정' : '확정'}</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $('[data-s]', bg).onclick = async () => {
        const b = $('[data-s]', bg); b.disabled = true;
        const alloc = R.ppl.map(p => ({ userId: p.userId, name: p.name, m: p.m, s: p.s, o: p.o, p: p.p, ot: +p.ot || 0, half: !!p.half, line: !!p.line, ext: !p.userId }));
        try { const r = await api('prConfirm', { date: P.date, ver: P.ver, alloc, tot: { S: R.S, H: R.H, O: R.O, T: R.T, M: R.M, qty: R.qty, ym: P.period && P.period.ym }, mobileIds: (P.mobile || []).map(m => m.id) });
          close(); toast(r.same ? '이미 같은 내용으로 확정돼 있습니다' : r.n + '명 개인 실적에 반영했습니다'); S._mcache = {}; attReset && attReset(); renderProd(); }
        catch (e) { toast(e.message, true); b.disabled = false; }
      };
    }, 'wide');
  }
  async function prEditors() {
    const P = S.prP, cur = new Set(P.editors || []), U = (P.users || []).filter(u => cur.has(u.id));
    modal(`<h3>👤 생산업무 입력 담당자</h3><div class="note">입력 · 실적 확정을 할 수 있는 사람입니다 (관리자는 항상 가능).<br>추가 · 빼기는 <b>관리자 설정 › 인원 현황/관리 › 이름 클릭 › 계정 탭 › [생산업무 입력·확정 권한]</b>에서 합니다 (사고 · 교육 권한과 같은 방식).</div>
      <div style="padding:8px 2px;line-height:1.9">${U.length ? U.map(u => `<b>${esc(u.name)}</b> <small class="muted">${esc(u.group)} · ${esc(u.role)}</small>`).join('<br>') : '<span class="muted">지정된 사람 없음</span>'}</div>
      <div class="acts"><button data-c>닫기</button>${P.admin ? '<button class="primary" data-g>인원 현황/관리 열기</button>' : ''}</div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close; if ($('[data-g]', bg)) $('[data-g]', bg).onclick = () => { close(); S.pTab = 'list'; go('people', { tab: 'list' }); };
    });
  }
  // ---------- 모바일 간편 입력 (라인 인원 · 오늘 · 본인) → 그날 생산업무 초안 → 담당자 확정
  async function renderPmob() {
    const main = $('#main'); S.pmv = S.pmv || { k: 'asm' };
    let R; try { R = await api('prMob', { op: 'list' }); } catch (e) { main.innerHTML = `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
    if (S.view !== 'pmob') return;
    // Edit state is local to today's own records. Discard invalid/stale edit requests.
    if (S.pmv.edit && (S.pmv.edit.day !== R.today || !R.rows.some(x => String(x.id) === String(S.pmv.edit.id) && x.kind === 'asm'))) S.pmv.edit = null;
    const edit = S.pmv.edit || null;
    const k = edit ? 'asm' : S.pmv.k, cf = R.conf, mine = cf && cf.mine;
    const rowTxt = r => r.kind === 'asm' ? `${esc(r.data.no)}${r.data.model ? ' · ' + esc(r.data.model) : ''} · ${r.data.q}대 · 케이스 ${esc(r.data.cs)} / 쿨러 ${esc(r.data.cl)}` : `${esc(r.data.cat)} ${r.data.mins}분 · ${esc(r.data.reason)}`;
    const btns = (arr, id, cls) => `<div class="px${cls}" id="${id}">${arr.map(x => `<button type="button" class="pxc" data-v="${x}">${x}</button>`).join('')}</div>`;
    main.innerHTML = `<div class="pmx"><div class="pxhd"><div class="pxkr"><span class="pxk">PC ASSEMBLY WORK</span><span class="pxlk"><button id="pmpc">‹ 메뉴</button><button id="pmlo">로그아웃</button></span></div>
      <div class="pxr"><div><h1>라인생산 업무</h1><div class="pxmeta">${dLabel(R.today)} · ${esc(S.me.name)}</div></div><div class="pxcn"><b>${R.rows.length}</b><small>오늘 입력</small></div></div></div>
      <div class="pxbd">
      ${mine ? `<div class="pxcf">오늘 확정된 내 생산업무 배분 <b>${f2(mine.p)}</b> <small>(${mine.m}분 참여)</small></div>` : cf ? `<div class="pxcf wait">${cf.status === 'confirmed' ? '오늘 실적 확정됨' : '담당자가 아직 확정 전입니다'}</div>` : ''}
      ${edit ? `<div class="pxedit-banner"><b>✎ 기존 제조 기록 수정 중</b><span>제조번호 ${esc(edit.data.no)} · 신규 등록이 아닌 기존 기록 수정</span></div>` : ''}
      <div class="pxseg"><button type="button" data-pk="asm" class="${k === 'asm' ? 'on' : ''}">개별 조립</button><button type="button" data-pk="oth" class="${k === 'oth' ? 'on' : ''}">기타업무</button></div>
      ${k === 'asm' ? `<div class="pxcard"><div class="pxlb">제조번호 · 수량</div><div class="pxord"><input class="pxin" id="pmno" ${edit ? 'readonly title="수정 중 제조번호는 변경할 수 없습니다"' : ''} inputmode="text" enterkeyhint="next" maxlength="40" placeholder="151886306" autocomplete="off" spellcheck="false"><div class="pxqty"><button type="button" data-q="-1">−</button><input id="pmq" type="number" value="1" min="1"><button type="button" data-q="1">+</button></div></div>
        <div class="pxgap"></div><div class="pxlb">모델명</div><input class="pxtxt" id="pmmodel" inputmode="text" enterkeyhint="next" maxlength="60" placeholder="예: R-5193 (웍스는 X-0291)" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>
        <div class="pxcard"><div class="pxlb">케이스 난이도</div>${btns(PR_CS, 'pmcs', 'g6')}<div class="pxgap"></div><div class="pxlb">CPU쿨러 난이도</div>${btns(PR_CL, 'pmcl', 'g7').replace('data-v="없음">', 'data-v="없음" style="font-size:12px">')}</div>`
        : `<div class="pxcard"><div class="pxlb">항목</div>${btns(PR_OTH, 'pmcat', 'g3')}</div>
        <div class="pxcard"><div class="pxlb">시간 (분)</div>${btns([10, 20, 30, 40, 60, 90, 120], 'pmmin', 'g7')}<div class="pxgap" style="height:10px"></div><input class="pxtxt" id="pmmins" type="number" inputmode="numeric" min="1" max="720" placeholder="직접 입력 (분)"></div>
        <div class="pxcard"><div class="pxlb">사유</div><input class="pxtxt" id="pmrs" maxlength="200" placeholder="예: 2층 앵글 정리"></div>`}
      <div class="pxcard" style="padding:10px 12px"><div class="pxlast"><span>오늘 입력 <b>${R.rows.length}</b>건</span><button type="button" id="pmall">전체 보기 ›</button></div></div>
      <div class="muted" style="font-size:12px;text-align:center;color:#64748b">폰 입력은 담당자(박동건 · 양주성)가 확인하고 [실적 확정]하면 반영됩니다.</div>
      </div><div class="pxbar ${edit ? 'pxbar-edit' : ''}">${edit ? '<button type="button" class="pxcancel" id="pmcancel">수정 취소</button>' : ''}<button type="button" class="pxs" id="pmsave">${edit ? '수정 저장' : '저장'}</button></div></div>`;
    $$('[data-pk]').forEach(b => (b.onclick = () => { if (S.pmv.edit) return toast('수정 취소 후 다른 업무로 이동하세요', true); S.pmv.k = b.dataset.pk; renderPmob(); }));
    if (edit) {
      $('#pmno').value = edit.data.no || '';
      $('#pmq').value = edit.data.q || 1;
      $('#pmmodel').value = edit.data.model || '';
      // This workflow changes quantity only; preserve existing model, difficulty and memo.
      $('#pmmodel').readOnly = true;
      ['pmcs', 'pmcl'].forEach(id => $$('#' + id + ' button').forEach(b => { b.classList.toggle('on', b.dataset.v === (id === 'pmcs' ? edit.data.cs : edit.data.cl)); b.disabled = true; }));
      $('#pmcancel').onclick = () => { S.pmv.edit = null; renderPmob(); };
    }
    $('#pmpc').onclick = () => go('mhome'); $('#pmlo').onclick = () => logout();
    const pick = id => $$('#' + id + ' button').forEach(b => (b.onclick = () => { $$('#' + id + ' button').forEach(x => x.classList.remove('on')); b.classList.add('on'); if (id === 'pmmin') $('#pmmins').value = b.dataset.v; }));
    ['pmcs', 'pmcl', 'pmcat', 'pmmin'].forEach(id => $('#' + id) && pick(id));
    $$('[data-q]').forEach(b => (b.onclick = () => { const i = $('#pmq'); i.value = Math.max(1, (+i.value || 1) + +b.dataset.q); }));
    const val = id => { const b = $('#' + id + ' button.on'); return b ? b.dataset.v : ''; };
    $('#pmall').onclick = () => modal(`<h3>오늘 입력 ${R.rows.length}건</h3><div class="pmlist">${R.rows.map(r => `<div class="pxrow"><span>${rowTxt(r)}</span>${r.kind === 'asm' ? `<button class="sm pxedit-btn" data-edit="${r.id}" ${cf && cf.status === 'confirmed' ? 'disabled title="확정된 실적은 담당자에게 수정 요청"' : ''}>✎ 수정</button>` : ''}<button class="sm" data-del="${r.id}">✕</button></div>`).join('') || '<div class="muted">아직 없음</div>'}</div><div class="acts"><button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $$('[data-edit]', bg).forEach(b => (b.onclick = () => {
        if (cf && cf.status === 'confirmed') return toast('이미 확정된 실적입니다. 담당자에게 재확정 포함 수정을 요청하세요', true);
        const row = R.rows.find(x => String(x.id) === String(b.dataset.edit) && x.kind === 'asm');
        if (!row) return toast('제조 입력 기록을 찾을 수 없습니다', true);
        S.pmv.edit = { id: row.id, day: R.today, at: row.at, kind: row.kind, data: { ...row.data } };
        S.pmv.k = 'asm'; close(); renderPmob(); window.scrollTo({ top: 0, behavior: 'smooth' });
      }));
      $$('[data-del]', bg).forEach(b => (b.onclick = async () => { if (!(await confirmBox('지울까요?', '지우기'))) return; try { await api('prMob', { op: 'del', id: b.dataset.del }); close(); renderPmob(); } catch (e) { toast(e.message, true); } }));
    });
    $('#pmsave').onclick = async () => {
      const data = k === 'asm' ? { no: $('#pmno').value.trim(), model: $('#pmmodel').value.trim(), q: +$('#pmq').value, cs: val('pmcs'), cl: val('pmcl') } : { cat: val('pmcat') || '기타시간', mins: +$('#pmmins').value, reason: $('#pmrs').value.trim() };
      if (k === 'asm' && (!data.no || !data.model || !data.cs || !data.cl)) return toast('제조번호 · 모델명 · 케이스 · 쿨러 난이도를 모두 넣으세요', true);
      if (k === 'asm' && (!Number.isInteger(data.q) || data.q < 1 || data.q > 999)) return toast('수량은 1~999대로 입력하세요', true);
      if (k === 'oth' && (!(data.mins > 0) || data.reason.length < 2)) return toast('시간 · 사유를 넣으세요', true);
      const btn = $('#pmsave'); btn.disabled = true;
      try {
        if (edit) {
          // Never discard existing metadata while editing the count.
          data.model = edit.data.model; data.cs = edit.data.cs; data.cl = edit.data.cl; data.memo = edit.data.memo || '';
          if (data.no !== edit.data.no) throw new Error('제조번호는 수정할 수 없습니다');
          // Re-read before an update: never silently overwrite an intervening edit or confirmed allocation.
          const fresh = await api('prMob', { op: 'list' });
          if (fresh.today !== edit.day || (fresh.conf && fresh.conf.status === 'confirmed')) throw new Error('실적이 이미 확정됐거나 날짜가 바뀌었습니다. 담당자에게 문의하세요');
          const current = fresh.rows.find(x => String(x.id) === String(edit.id) && x.kind === 'asm');
          if (!current || (edit.at && current.at !== edit.at)) throw new Error('다른 곳에서 해당 입력이 변경됐습니다. 전체 보기를 다시 열어 확인하세요');
          await api('prMob', { op: 'edit', id: edit.id, kind: 'asm', data });
          S.pmv.edit = null;
          toast('기존 제조 기록을 수정했습니다 (신규 등록 없음)');
        } else {
          await api('prMob', { op: 'add', kind: k, data });
          toast('저장했습니다');
        }
        renderPmob();
      } catch (e) { toast(e.message, true); btn.disabled = false; }
    };
  }
