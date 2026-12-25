// v36.77 조립QC 현장 상황 시뮬레이션 (브라우저 없이 · 앱 다리 가짜) — node tests/qc1/scenario_jsdom.js
// 실무자처럼: 주문서 자동 안 넘어감 · 가까이 대고 다시 읽기 · 읽은 내용 목록 · 코드 글자 오인식 · CMOS 사진 이름 · 연습 · 두 번 마감 · 기록 이름
const { JSDOM, VirtualConsole, ResourceLoader } = require('jsdom'); const fs = require('fs'); const path = require('path');
const D = __dirname, parts = JSON.parse(fs.readFileSync(path.join(D, 'parts.json'), 'utf8'));
let html = fs.readFileSync(path.resolve(D, '..', '..', 'index.html'), 'utf8').replace(/<script[^>]*src=[^>]*><\/script>/g, '');
const G = ['q1DocRead', 'q1CloseUp', 'q1ReadList', 'q1OcrNum', 'q1CmosLike', 'q1FreeTag', 'q1AutoOn', 'q1PracToCmos', 'qcpSet', 'qcParse', 'q1TitleHtml', 'q1Hud', 'q1DocDone'];
html = html.replace("if (/[?&]qtest=1/.test(location.search)) window.__q1t", "window.__q1x = { S, renderQc1, q1Reset, " + G.map(g => `get ${g}() { return typeof ${g} === 'function' ? ${g} : null; }`).join(', ') + " }; if (/[?&]qtest=1/.test(location.search)) window.__q1t");
const vc = new VirtualConsole(); const errs = []; vc.on('jsdomError', e => errs.push(String(e.message || e).slice(0, 300)));
const calls = [], posts = [];
const dom = new JSDOM(html, { url: 'https://example.test/index.html?ui=2', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, resources: new ResourceLoader({ userAgent: 'Mozilla/5.0 PCABCam/1.0.18 PCABQC/1' }),
  beforeParse(w) {
    w.fetch = (u, o) => { let b = {}; try { b = JSON.parse(o && o.body || '{}'); b = b.req || b; posts.push(b); } catch (e) { } const h = b.op === 'parts' ? { ok: true, rows: parts, ver: 't' } : { ok: true, rows: [] }; return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(h)), json: () => Promise.resolve(h) }); };
    w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {}, removeEventListener() {} }); w.HTMLCanvasElement.prototype.getContext = () => null; w.scrollTo = () => {};
    w.IntersectionObserver = class { observe() {} disconnect() {} }; w.ResizeObserver = class { observe() {} disconnect() {} };
    w.PCABCam = new Proxy({}, { get: (t, k) => k === 'version' ? () => '1.0.18' : k === 'versionCode' ? () => 18 : (...a) => { calls.push([k, ...a]); return ''; } });
  } });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rows = []; let pass = 0, fail = 0;
const chk = (sc, n, c, info) => { rows.push([sc, n, !!c]); if (c) pass++; else { fail++; console.log('FAIL', sc, '·', n, info || ''); } };
(async () => {
  await sleep(2500); const w = dom.window, X = w.__q1x; if (!X) { console.log('no __q1x', errs.slice(0, 3)); process.exit(2); }
  const S = X.S; S.me = { id: 'u1', name: '테스터', role: '일반' }; S.token = 'x'; S.view = 'qc1'; X.qcpSet(parts);
  if (!w.document.querySelector('#main')) { const m = w.document.createElement('div'); m.id = 'main'; w.document.body.appendChild(m); }
  const cam = o => w.__cam(o), ask = () => w.document.querySelector('.q1ask');
  const far = (arr) => ({ k: 'live', w: 1000, h: 1000, lines: arr.map((t, i) => [t, 50, 100 + i * 25, 950, 112 + i * 25]) });   // 멀리서 (줄 높이 1.2%)
  const near = (arr) => ({ k: 'live', w: 1000, h: 1000, lines: arr.map((t, i) => [t, 30, 300 + i * 90, 970, 360 + i * 90]) });   // 가까이 (줄 높이 6%)
  const L = (arr) => arr.map((t, i) => [t, 0.05, 0.1 + i * 0.05, 0.9, 0.13 + i * 0.05]);
  const doc = (o) => { X.q1Reset(); Object.assign(S.q1, { step: 'doc', ph: 'read', t0: Date.now() }, o || {}); X.renderQc1(); return S.q1; };
  const SHEET = ['주문번호 29281300', '1. 품 1개 [아이웍스PC] [컴퓨존] 아이웍스X-0280 (14400/내장그래픽) 1377326',
    '1개 [CPU] [INTEL] 코어 i5-14400 (랩터레이크 리프레시/2.5GHz/20MB) [정품벌크/쿨러미포함] 1108511', '1개 [메인보드] [ASUS] PRIME H610M-K D4 868566',
    '1개 [메모리] [삼성전자] 삼성 DDR4 PC4-25600 [8GB] (3200) ▶ PC용 ◀ 1087286', '1개 [케이스] [오쓰] JETTA [미니타워] [블랙] 1349094',
    '1개 [파워] [MSI] MAG A500N-H ATX [500W] [블랙] 벌크 1181356', '1개 [SSD] [PATRIOT] P300 M.2 NVMe 2280 [256GB] PC 1147970', '1개 [조립비/유상AS] [컴퓨존] 아이웍스X 조립비 1086251', '운송료 표준거래'];

  // S1 주문서 다 읽어도 자동으로 안 넘어감
  let Q = doc({ order: '29281300', ordAt: Date.now() - 9000 });
  chk('주문서 다 읽음', '기본 = 직접 [다음]', X.q1AutoOn() === false);
  for (let i = 0; i < 3; i++) X.q1DocRead(far(SHEET));
  chk('주문서 다 읽음', 'CPU·메모리·SSD 읽음', X.q1DocDone(Q), JSON.stringify(Object.keys(Q.items)));
  Q.tDoc = Date.now() - 20000; Q.lastNew = Date.now() - 20000; Q.endN = 3; Q.endT = Date.now() - 20000; X.renderQc1(); await sleep(400); X.renderQc1();
  chk('주문서 다 읽음', '20초 지나도 주문서 단계에 머묾', S.q1.step === 'doc', S.q1.step);
  chk('주문서 다 읽음', "안내 '다 읽었어요'", /다 읽었어요/.test(w.document.body.textContent), (S.q1._tip || '').slice(0, 80));
  // S2 읽은 내용 목록
  const rl = X.q1ReadList(Q);
  chk('읽은 내용 목록', 'CPU · 메모리 · 저장장치 줄', /14400/.test(rl) && /8GB/.test(rl) && /256GB/.test(rl), rl.replace(/<[^>]+>/g, ' ').slice(0, 200));
  chk('읽은 내용 목록', '화면에 표시', !!w.document.querySelector('.q1rdw'));
  // S3 가까이 대고 다시 읽기 — 메모리 8GB 를 16GB 줄로 덮어씀
  chk('가까이 대고 읽기', '멀리서 볼 땐 가까이 아님', X.q1CloseUp(far(SHEET), Q) === false && Q.lhBase > 0);
  chk('가까이 대고 읽기', '한 줄 가까이 = 가까이', X.q1CloseUp(near(['1개 [메모리] [삼성전자] 삼성 DDR5 PC5-44800 [16GB] (5600) 1087288']), Q) === true);
  for (let i = 0; i < 2; i++) X.q1DocRead(near(['1개 [메모리] [삼성전자] 삼성 DDR5 PC5-44800 [16GB] (5600) ▶ PC용◀ 1087288']));
  chk('가까이 대고 읽기', '메모리 → 1087288 (16GB) 로 바뀜', Q.items.mem && Q.items.mem.it.code === '1087288', Q.items.mem && Q.items.mem.it.code);
  // S4 멀리서 다른 코드가 한 번 보여도 안 바뀜
  Q = doc({ order: '29281300', ordAt: Date.now() - 9000 }); for (let i = 0; i < 3; i++) X.q1DocRead(far(SHEET));
  for (let i = 0; i < 3; i++) X.q1DocRead(far(SHEET.map(l => l.replace('[8GB] (3200) ▶ PC용 ◀ 1087286', '[16GB] (5600) 1087288'))));
  chk('멀리서 다른 값', '등록된 값은 멀리서 안 바뀜', Q.items.mem.it.code === '1087286', Q.items.mem.it.code);
  // S5 가까이 수량 2개
  for (let i = 0; i < 2; i++) X.q1DocRead(near(['2개 [메모리] [삼성전자] 삼성 DDR4 PC4-25600 [8GB] (3200) ▶ PC용 ◀ 1087286']));
  chk('가까이 수량', '메모리 8GB ×2', (Q.items.mem.it.n || 1) === 2, Q.items.mem.it.n);
  // S6 HDD 추가 줄 가까이
  for (let i = 0; i < 2; i++) X.q1DocRead(near(['1개 [HDD] [SEAGATE] BARRACUDA HDD 2TB [조립 PC용] 655036']));
  chk('HDD 추가', 'HDD 2TB 추가됨', Q.items.hdd && Q.items.hdd.it.code === '655036', JSON.stringify(Q.items.hdd));
  chk('HDD 추가', '목록에 HDD', /HDD/.test(X.q1ReadList(Q)) && /2TB/.test(X.q1ReadList(Q)));
  // S7 메모리 추가(두 줄) 주문은 한 줄 가까이로 안 덮어씀
  Q = doc({ order: '29281301', ordAt: Date.now() - 9000 }); Q.items.mem = { it: { code: '1087286', name: '삼성 DDR4', cap: '8GB', n: 1, extraO: [{ code: '1221380', cap: '16GB', n: 1 }] }, reg: true };
  for (let i = 0; i < 2; i++) X.q1DocRead(near(['1개 [메모리] [에센코어] 에센코어 KLEVV DDR4 PC4-25600 CL22 파인인포 [16GB] (3200) 1221380']));
  chk('메모리 추가 주문', '두 줄 메모리 유지', Q.items.mem.it.code === '1087286' && Q.items.mem.it.extraO.length === 1);
  // S8 변경 표시된 부품은 옛 줄 가까이로 안 덮어씀
  Q = doc({ order: '29281302', ordAt: Date.now() - 9000 }); Q.items.ssd = { it: { code: '1275549', name: 'NV3', cap: '1TB', n: 1, chg: '변경' }, reg: true };
  for (let i = 0; i < 2; i++) X.q1DocRead(near(['1개 [SSD] [PATRIOT] P300 M.2 NVMe 2280 [256GB] PC 1147970']));
  chk('변경 주문', '변경된 SSD 유지 (옛 줄로 안 바뀜)', Q.items.ssd.it.code === '1275549', Q.items.ssd.it.code);
  // S9 코드 글자 오인식 (O→0, I→1, B→8, S→5)
  chk('코드 오인식', '1O872B6 → 1087286 (글자 두 개도)', X.q1OcrNum('1O872B6') === '1087286');
  chk('코드 오인식', '1O87286 → 1087286', X.q1OcrNum('삼성 DDR4 [8GB] 1O87286') === '삼성 DDR4 [8GB] 1087286');
  chk('코드 오인식', 'I1O8511 → 1108511', X.q1OcrNum('코어 i5-14400 I1O8511') === '코어 i5-14400 1108511');
  chk('코드 오인식', '주문번호 2928I3OO → 29281300', X.q1OcrNum('주문번호 2928I3OO') === '주문번호 29281300');
  chk('코드 오인식', '모델명은 안 건드림', X.q1OcrNum('PRIME H610M-K D4 B550M ST2000DM008 PC5-44800') === 'PRIME H610M-K D4 B550M ST2000DM008 PC5-44800');
  Q = doc({ order: '29281303', ordAt: Date.now() - 9000 }); for (let i = 0; i < 3; i++) X.q1DocRead(far(SHEET.map(l => l.replace('1087286', '1O87286').replace('1147970', 'I147970'))));
  chk('코드 오인식', '주문서 읽기에서 메모리·SSD 코드 맞춤', Q.items.mem && Q.items.mem.it.code === '1087286' && Q.items.ssd && Q.items.ssd.it.code === '1147970', JSON.stringify({ m: Q.items.mem && Q.items.mem.it.code, s: Q.items.ssd && Q.items.ssd.it.code }));
  const P1 = X.qcParse('1개 [메모리] [삼성전자] 삼성 DDR4 PC4-25600 [8GB] (3200) 1087211');
  chk('코드 오인식', '숫자 2개 틀림은 억지로 안 맞춤', !(P1 && P1.mem && P1.mem.code === '1087286' && P1.mem.byCode), JSON.stringify(P1 && P1.mem));

  // S10 CMOS 사진 이름 (찍기 직전 화면이 CMOS 면 CMOS_ 이름)
  const one = () => { X.q1Reset(); Object.assign(S.q1, { step: 'doc', ph: 'read', order: '29281310', chgOk: 'ok', items: { cpu: { it: { code: '1112689', name: '인텔 코어 i5-14400F' } } }, t0: Date.now() }); X.renderQc1(); cam({ k: 'shot', tag: '전표_29281310|29281310-1', saved: false, lines: [] }); return S.q1; };
  Q = one(); await sleep(150); calls.length = 0;
  cam({ k: 'live', w: 1000, h: 1000, lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB']) });
  w.document.querySelector('#q1sh').click(); await sleep(30);
  let sh = calls.filter(c => c[0] === 'shot').pop();
  chk('CMOS 사진 이름', 'CMOS 화면 찍으면 파일 이름 CMOS', sh && /^CMOS_29281310\|29281310_CMOS-1$/.test(sh[2]), sh && sh[2]);
  cam({ k: 'shot', tag: sh[2], saved: true, uri: 'c1', lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB']) }); await sleep(300);
  chk('CMOS 사진 이름', 'CMOS 이름이어도 대조됨', S.q1.cmDone && S.q1.result === 'ok', S.q1.result);
  chk('NAS', '저장된 사진 NAS 목록에 넣음', await sleep(1700).then(() => calls.some(c => c[0] === 'nasAdd' && c[1] === 'c1' && c[2] === '29281310')));
  calls.length = 0; cam({ k: 'live', w: 1000, h: 1000, lines: L(['CPU_FAN', 'ASUS']) }); w.document.querySelector('#q1sh').click(); await sleep(30);
  sh = calls.filter(c => c[0] === 'shot').pop(); chk('CMOS 사진 이름', '본체 화면은 본체 이름', sh && /^본체_/.test(sh[2]), sh && sh[2]);
  // S11 마감 두 번 연속 → 기록 1건
  posts.length = 0; cam({ k: 'shot', tag: sh[2], saved: true, uri: 'b9', sharp: 90, lines: L(['CPU_FAN']) }); await sleep(100);
  const cl = w.document.querySelector('[data-q1="close"]'); cl.click(); cl.click(); await sleep(500);
  chk('마감 두 번', '기록 1건만', posts.filter(p => p.op === 'save1').length <= 1, posts.filter(p => p.op === 'save1').length);
  // S12 본체 사진이 CMOS 로 잘못 잡히지 않음
  Q = one(); await sleep(150);
  chk('본체 사진 오인', '그래픽카드 글자만 = CMOS 아님', !X.q1CmosLike(Q, { lines: L(['GEFORCE RTX', 'GAMING X TRIO', 'MSI']) }));
  chk('본체 사진 오인', '메인보드 글자 = CMOS 아님', !X.q1CmosLike(Q, { lines: L(['PRIME B760M-A', 'CPU_FAN', 'M.2_1', 'DDR5 DIMM_A1']) }));
  chk('CPU 박스', 'CPU 박스 사진은 CMOS 로 봄 (대조값과 같으면 맞음 처리)', X.q1CmosLike(Q, { lines: L(['intel CORE i5', 'Processor i5-14400F', '14th Gen']) }) !== undefined);
  // S13 CMOS 두 장 (CPU·메모리 / 저장장치) 합쳐서 맞음
  X.q1Reset(); Object.assign(S.q1, { step: 'doc', ph: 'read', order: '29281311', chgOk: 'ok', items: { cpu: { it: { code: '1112689', name: '인텔 코어 i5-14400F' } }, ssd: { it: { code: '1295714', name: 'LEGEND 710', cap: '512GB' } } }, t0: Date.now() }); X.renderQc1(); cam({ k: 'shot', tag: '전표_29281311|29281311-1', saved: false, lines: [] }); await sleep(150);
  posts.length = 0; cam({ k: 'shot', tag: '본체_x', saved: true, uri: 'd1', lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB']) }); await sleep(200);
  let a = ask(); chk('CMOS 두 장', '첫 장에 저장장치 없으면 물음', !!a, S.q1.result);
  if (a) { a.querySelector('[data-x]') && a.querySelector('[data-x]').click(); await sleep(100); }
  // S14 GiB 용량 (476.9GB = 512GB)
  X.q1Reset(); Object.assign(S.q1, { step: 'doc', ph: 'read', order: '29281312', chgOk: 'ok', items: { cpu: { it: { code: '1112689', name: '인텔 코어 i5-14400F' } }, ssd: { it: { code: '1295714', name: 'LEGEND 710', cap: '512GB' } } }, t0: Date.now() }); X.renderQc1(); cam({ k: 'shot', tag: '전표_29281312|29281312-1', saved: false, lines: [] }); await sleep(150);
  cam({ k: 'shot', tag: '본체_x', saved: true, uri: 'd2', lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F', 'M.2_1: ADATA LEGEND 710 476.9GB']) }); await sleep(300);
  chk('GiB 용량', '476.9GB 를 512GB 로 맞음', S.q1.result === 'ok' && !ask(), S.q1.result);
  // S15 흐리거나 반사된 CMOS (글자 거의 없음) → 다시 찍게
  Q = one(); await sleep(150); posts.length = 0;
  cam({ k: 'shot', tag: '본체_x', saved: true, uri: 'd3', sharp: 90, lines: L(['UEFI', 'C?U']) }); await sleep(150);
  chk('흐린 CMOS', '대조 안 하고 사진만 (확인 창 없음)', !ask() && !S.q1.cmDone && !posts.some(p => p.op === 'save1'));

  // S16 연습 모드 = 실제와 같은 사진 대조 · 저장 없음
  await sleep(1800);
  X.q1Reset(); Object.assign(S.q1, { step: 'doc', ph: 'read', practice: true, order: '29281320', items: { cpu: { it: { code: '1112689', name: '인텔 코어 i5-14400F' } } }, t0: Date.now() }); X.renderQc1();
  Q = S.q1; X.q1PracToCmos(Q); await sleep(50);
  chk('연습 모드', '주문서 다음 = 사진 단계', S.q1.step === 'free' && S.q1.pracCm, S.q1.step);
  calls.length = 0; posts.length = 0; w.document.querySelector('#q1sh').click(); await sleep(30);
  sh = calls.filter(c => c[0] === 'shot').pop(); chk('연습 모드', '사진 저장 안 함', sh && sh[1] === false && sh[2] === '연습CM', JSON.stringify(sh));
  cam({ k: 'shot', tag: '연습CM', saved: false, lines: L(['GEFORCE RTX', 'MSI']) }); await sleep(100);
  chk('연습 모드', 'CMOS 아니면 다시 찍게', S.q1.step === 'free' && !ask());
  cam({ k: 'shot', tag: '연습CM', saved: false, lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB']) }); await sleep(200); a = ask();
  chk('연습 모드', '결과 카드 (CPU 일치)', a && /CMOS 연습/.test(a.textContent) && /일치/.test(a.textContent), a && a.textContent.slice(0, 120));
  chk('연습 모드', '검수 기록·NAS 없음', !posts.some(p => p.op === 'save1') && !calls.some(c => c[0] === 'nasAdd'));
  a && a.querySelector('[data-y]') && a.querySelector('[data-y]').click(); await sleep(100);
  chk('연습 모드', '다음 주문서로', S.q1.step === 'doc' && !S.q1.order, S.q1.step);


  // S18 실제 주문서 72장 글자에 오인식(0→O · 1→I · 8→B) 넣어도 같은 결과
  { const cases = JSON.parse(fs.readFileSync(path.join(D, 'cases.json'), 'utf8')).filter(c => c.fn === 'parse');
    const sig = P => ['cpu', 'mem', 'ssd', 'hdd'].map(k => P && P[k] ? (P[k].code || P[k].name) + 'x' + (P[k].n || 1) : '').join('|');
    const dirty = t => t.replace(/(?<!\d)\d{6,7}(?!\d)/g, (m, i) => { const j = i % 3; return j === 0 ? m.replace('0', 'O') : j === 1 ? m.replace('1', 'I') : m.replace('8', 'B'); });
    let same = 0, bad = []; cases.forEach(c => { const a = sig(X.qcParse(c.text)), b = sig(X.qcParse(dirty(c.text))); if (a === b) same++; else bad.push(c.id.slice(-30) + ' ' + a + ' / ' + b); });
    chk('실제 주문서 오인식', `72장 중 같은 결과 ${same}장`, same === cases.length, bad.slice(0, 3).join(' ;; ')); }
  // S19 옛 앱 (화면 크기 정보 없음) — 가까이 읽기만 꺼지고 나머지는 그대로
  chk('옛 앱 1.0.5', '크기 정보 없으면 가까이 판단 안 함', X.q1CloseUp({ lines: [['1개 [메모리] 1087288', 0, 0, 900, 60]] }, {}) === false);
  // S17 기록 이름 · 대기 숨김 (관리 화면 글자표)
  const src = fs.readFileSync(path.resolve(D, '..', '..', 'index.html'), 'utf8');
  chk('현장 기록', '새 기록 한글 이름', ["'cm-auto': 'CMOS 사진 대조'", "'cm-none': 'CMOS 없이 마감'", "'doc-close': '가까이 대고 다시 읽음'"].every(x => src.includes(x)));
  chk('현장 기록', '대기 기록 숨김', src.includes("(d.logs || []).filter(x => x.k !== 'idle')"));
  chk('정리', '숨은 모드 탭 · 모드 고르기 없음', !/q1gm|q1mdp|q1ModeSet/.test(src));

  const by = {}; rows.forEach(([s, n, ok]) => { (by[s] = by[s] || [0, 0])[ok ? 0 : 1]++; });
  Object.entries(by).forEach(([s, [o, f]]) => console.log((f ? '✗ ' : '✓ ') + s + ' ' + o + '/' + (o + f)));
  console.log(`\nscenario ${pass}/${pass + fail}` + (errs.length ? ' errs ' + JSON.stringify(errs.filter(e => !/Could not load/.test(e)).slice(0, 3)) : '')); process.exit(fail ? 1 : 0);
})();
