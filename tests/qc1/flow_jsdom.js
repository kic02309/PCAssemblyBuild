// v36.66 조립QC 사양 검수 흐름 시험 (브라우저 없이, 앱 다리는 가짜) — node tests/qc1/flow_jsdom.js · 약 15초
// 사진 대조 · 확인 창 · 달라요 → 주문서부터 · 저장 거절/로그인 풀림/인터넷 끊김 보관 · 중복 저장 막기 · 여러 대 주문 · 셔터 살리기
const { JSDOM, VirtualConsole, ResourceLoader } = require('jsdom'); const fs = require('fs');
let html = fs.readFileSync(require('path').resolve(__dirname, '..', '..', 'index.html'), 'utf8').replace(/<script[^>]*src=[^>]*><\/script>/g, '');
html = html.replace("if (/[?&]qtest=1/.test(location.search)) window.__q1t", "window.__q1x = { S, renderQc1, q1Reset, get q1DocEnd() { return q1DocEnd; }, get q1Flush() { return q1Flush; }, get q1Q() { return q1Q; }, get q1MixAsk() { return q1MixAsk; } }; if (/[?&]qtest=1/.test(location.search)) window.__q1t");
const vc = new VirtualConsole(); const errs = []; vc.on('jsdomError', e => errs.push(String(e.message || e).slice(0, 300)));
const calls = [], posts = []; let SRV = b => ({ ok: true, rows: [] }); const setSrv = f => { SRV = f; };
const dom = new JSDOM(html, { url: 'https://example.test/index.html?ui=2', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, resources: new ResourceLoader({ userAgent: 'Mozilla/5.0 PCABCam/1.0.18 PCABQC/1' }),
  beforeParse(w) {
    w.fetch = (u, o) => { let b = {}; try { b = JSON.parse(o && o.body || '{}'); b = b.req || b; posts.push(b); } catch (e) { } const h = SRV(b); if (h === 'net') return Promise.reject(new TypeError('Failed to fetch')); return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(JSON.stringify(h)), json: () => Promise.resolve(h) }); };
    w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {}, removeEventListener() {} }); w.HTMLCanvasElement.prototype.getContext = () => null; w.scrollTo = () => {};
    w.IntersectionObserver = class { observe() {} disconnect() {} }; w.ResizeObserver = class { observe() {} disconnect() {} };
    w.PCABCam = new Proxy({}, { get: (t, k) => k === 'version' ? () => '1.0.18' : k === 'versionCode' ? () => 18 : (...a) => { calls.push([k, ...a]); return ''; } });
  } });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await sleep(2500); const w = dom.window, X = w.__q1x; if (!X) { console.log('no __q1x', errs.slice(0, 3)); process.exit(2); }
  const S = X.S; S.me = { id: 'u1', name: '테스터', role: '일반' }; S.token = 'x'; S.view = 'qc1';
  if (!w.document.querySelector('#main')) { const m = w.document.createElement('div'); m.id = 'main'; w.document.body.appendChild(m); }
  const setup = () => { X.q1Reset(); const Q = S.q1; Object.assign(Q, { step: 'cmos', ph: 'fit', order: '29281269', E: { cpu: '14400F', mem: 32, ssd: ['512GB'] }, E2: {}, items: { cpu: { it: { code: '1', name: 'i5-14400F' } } }, t0: Date.now() }); X.renderQc1(); return Q; };
  const L = (arr) => arr.map((t, i) => [t, 0.05, 0.1 + i * 0.05, 0.9, 0.13 + i * 0.05]);
  const cam = o => w.__cam(o);
  const ask = () => w.document.querySelector('.q1ask');
  let pass = 0, fail = 0; const chk = (n, c, info) => { if (c) pass++; else { fail++; console.log('FAIL', n, info || ''); } };
  // 1) live frame does nothing (no matching)
  let Q = setup(); calls.length = 0;
  cam({ k: 'live', lines: L(['CPU: Intel Core i5-14400F', 'Memory: 32768 MB', 'M.2_1: Samsung 476.9GB']), w: 100, h: 100 });
  chk('live no match', !Object.keys(Q.cm).length, JSON.stringify(Q.cm));
  // 2) shutter takes photo
  const sh = w.document.querySelector('#q1sh'); sh && sh.click();
  chk('shutter shot', calls.some(c => c[0] === 'shot' && /^CMOS_/.test(c[2])), JSON.stringify(calls.filter(c=>c[0]==='shot')));
  // 3) photo all ok (476.9GB = 512GB) -> finish, no popup
  cam({ k: 'shot', tag: 'CMOS_29281269|29281269_CMOS-1', saved: true, uri: 'u1', lines: L(['CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB', 'M.2_1: Samsung SSD 476.9GB']) });
  await sleep(200); chk('all ok -> free', S.q1.step === 'free' && S.q1.result === 'ok' && !ask(), S.q1.step + ' ' + S.q1.result + ' ask=' + !!ask());
  // 4) mismatch -> popup -> 맞아요
  Q = setup(); posts.length = 0;
  cam({ k: 'shot', tag: 'CMOS_29281269|29281269_CMOS-1', saved: true, uri: 'u2', lines: L(['CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB', 'M.2_1: Samsung SSD 931.5GB']) });
  await sleep(100); let a = ask(); chk('popup shown', a && /사양이 달라요/.test(a.textContent) && /1 TB/.test(a.textContent), a && a.textContent.slice(0, 200));
  chk('buttons', a && a.querySelector('[data-x]').textContent === '달라요' && a.querySelector('[data-y]').textContent === '맞아요');
  chk('vibrate', calls.filter(c => c[0] === 'vibrate').length >= 1);
  a.querySelector('[data-y]').click(); await sleep(300);
  chk('맞아요 -> free skip', S.q1.step === 'free' && S.q1.result === 'skip', S.q1.step + ' ' + S.q1.result);
  await sleep(300); const sv = posts.find(p => p.op === 'save1'); chk('save1 result skip + conf', sv && sv.result === 'skip' && sv.seen.meta.conf && /bad:1TB/.test(JSON.stringify(sv.seen.meta.conf)), JSON.stringify(sv && sv.seen && sv.seen.meta));
  // 5) unreadable -> popup -> 달라요 -> notice -> reset
  Q = setup(); posts.length = 0;
  cam({ k: 'shot', tag: 'CMOS_29281269|29281269_CMOS-1', saved: true, uri: 'u3', lines: L(['UEFI BIOS Utility EZ Mode', 'CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB', 'Boot Priority Windows Boot Manager']) });
  await sleep(100); a = ask(); chk('unread popup', a && /잘 안 보여요/.test(a.textContent) && /맞나요/.test(a.textContent), a && a.textContent.slice(0, 200));
  a.querySelector('[data-x]').click(); await sleep(100); a = ask();
  chk('notice', a && /주문서부터 다시 검수해 주세요/.test(a.textContent) && a.querySelector('[data-y]').textContent === '주문서부터 다시', a && a.textContent.slice(0, 200));
  a.querySelector('[data-y]').click(); await sleep(300);
  chk('reset to doc', S.q1.step === 'doc' && !S.q1.order, S.q1.step + ' ' + S.q1.order);
  await sleep(200); const lg = posts.filter(p => p.op === 'log1').flatMap(p => p.items || []); chk('diff-redo logged', lg.some(i => i.k === 'diff-redo' && /#1 ssd:512GB\/못찾음/.test(i.m)), JSON.stringify(lg));
  chk('no save1 on 달라요', !posts.some(p => p.op === 'save1'));
  // 6) old app: no lines -> ask all
  Q = setup(); cam({ k: 'shot', tag: 'CMOS_29281269|29281269_CMOS-1', saved: true, uri: 'u4' }); await sleep(100); a = ask();
  chk('no text -> retake first', S.q1.step === 'cmos' && !a, a && a.textContent.slice(0, 120));
  // 7) blank photo -> toast, stay
  Q = setup(); cam({ k: 'shot', tag: 'CMOS_29281269|29281269_CMOS-1', saved: true, uri: 'u5', lines: L(['abc']) }); await sleep(100);
  chk('blank stays', S.q1.step === 'cmos' && !ask(), S.q1.step);
  // second photo merges: first CPU+mem, then storage
  cam({ k: 'shot', tag: 'CMOS_29281269|29281269_CMOS-2', saved: true, uri: 'u6', lines: L(['CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB']) }); await sleep(100); a = ask();
  chk('partial popup storage only', a && /저장장치/.test(a.textContent) && a.querySelectorAll('.r.ok').length === 2, a && a.textContent.slice(0, 160));

  const job = () => JSON.parse(w.localStorage.getItem('q1queue') || '[]');
  const rej = () => JSON.parse(w.localStorage.getItem('q1rej') || '[]');
  const okShot = (u) => cam({ k: 'shot', tag: 'CMOS_29281269|29281269_CMOS-1', saved: true, uri: u, lines: L(['CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB', 'M.2_1: Samsung SSD 476.9GB']) });
  await sleep(300); w.localStorage.removeItem('q1queue'); w.localStorage.removeItem('q1rej');
  // 8) login expired on save -> kept in queue
  setSrv(b => b.op === 'save1' ? { ok: false, msg: '다시 로그인해 주세요' } : { ok: true, rows: [] });

  Q = setup(); okShot('u7'); await sleep(400);
  chk('login -> queued', job().length === 1 && S.q1.saved === 'login', JSON.stringify({ q: job().length, s: S.q1.saved }));
  // 9) server rejects content -> moved to rejected store + log, not silently ok
  w.localStorage.removeItem('q1queue'); posts.length = 0;
  setSrv(b => b.op === 'save1' ? { ok: false, msg: '주문번호를 확인하세요' } : { ok: true, rows: [] });
  Q = setup(); okShot('u8'); await sleep(400);
  chk('reject -> rej store', job().length === 0 && rej().length === 1 && S.q1.saved === 'rej' && /거절/.test(S.q1.msg || ''), JSON.stringify({ q: job().length, r: rej().length, s: S.q1.saved, m: S.q1.msg }));
  await sleep(300); chk('reject logged', posts.some(p => p.op === 'log1' && (p.items || []).some(i => i.k === 'save-rej')));
  // 10) network down -> queued; later flush sends once; dedupe if server already has it
  w.localStorage.removeItem('q1queue'); setSrv(b => b.op === 'save1' || b.op === 'find' ? 'net' : { ok: true, rows: [] });
  Q = setup(); okShot('u9'); await sleep(400);
  chk('net -> queued', job().length === 1 && S.q1.saved === 'queued', JSON.stringify({ q: job().length, s: S.q1.saved }));
  const jt = job()[0].seen.meta.jt; posts.length = 0;
  setSrv(b => b.op === 'get1' ? { ok: true, rows: [{ result: 'ok', seen: { meta: { jt } } }] } : { ok: true, rows: [] });
  S.token = 'x'; await X.q1Flush(); await sleep(100);
  chk('dedupe: no second save1', job().length === 0 && !posts.some(p => p.op === 'save1'), JSON.stringify(posts.map(p => p.op)));
  // 11) flush while first send in flight -> no double send
  w.localStorage.removeItem('q1queue'); posts.length = 0; let release; const gate = new Promise(r => release = r);
  setSrv(b => ({ ok: true, rows: [] })); const f0 = w.fetch; w.fetch = (u, o) => { const b = JSON.parse(o.body).req; posts.push(b); if (b.op === 'save1') return gate.then(() => ({ ok: true, status: 200, text: () => Promise.resolve('{"ok":true}') })); return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve('{"ok":true,"rows":[]}') }); };
  Q = setup(); okShot('u10'); await sleep(100); await X.q1Flush(); release(); await sleep(300); w.fetch = f0;
  chk('no double send', posts.filter(p => p.op === 'save1').length === 1 && job().length === 0, posts.filter(p => p.op === 'save1').length + ' q=' + job().length);
  // 12) end gate fallback without end marker
  Q = setup(); Object.assign(S.q1, { step: 'doc', ph: 'read', endN: 0, tShownAt: Date.now() - 7000, lastNew: Date.now() - 5000 });
  chk('no end marker -> advance after quiet', X.q1DocEnd(S.q1) === true);
  Object.assign(S.q1, { tShownAt: Date.now() - 2000, lastNew: Date.now() - 1000 }); chk('not yet', X.q1DocEnd(S.q1) === false);
  Object.assign(S.q1, { endN: 1, lastNew: Date.now() - 2500 }); chk('end marker + 2s', X.q1DocEnd(S.q1) === true);
  // 13) multi-body: 달라요 on body 2 -> after re-reading same order, continue at body 2
  setSrv(b => ({ ok: true, rows: [] }));
  Q = setup(); Object.assign(S.q1, { bodyN: 2, bodyI: 2 });
  cam({ k: 'shot', tag: 'CMOS_29281269|29281269_CMOS-1', saved: true, uri: 'u11', lines: L(['CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB', 'M.2_1: Samsung SSD 931.5GB']) });
  await sleep(100); ask().querySelector('[data-x]').click(); await sleep(50); ask().querySelector('[data-y]').click(); await sleep(200);
  chk('redo kept', S.q1.redo && S.q1.redo.bodyI === 2, JSON.stringify(S.q1.redo));
  Object.assign(S.q1, { step: 'doc', ph: 'read', order: '29281269', bodyN: 2, chgOk: 'ok', items: { cpu: { it: { code: '1', name: '인텔 코어 i5-14400F', cap: '' } }, ssd: { it: { code: '2', name: 'SSD 512GB', cap: '512GB' } } } });
  cam({ k: 'shot', tag: '전표_29281269|29281269-1', saved: false, lines: [] }); await sleep(100);
  chk('continue at body 2', S.q1.step === 'free' && S.q1.bodyI === 2 && !S.q1.redo, S.q1.step + ' ' + S.q1.bodyI);
  // 14) 달라요 history goes into the later save
  posts.length = 0; Object.assign(S.q1, { ph: 'fit', E: { cpu: '14400F', mem: 32, ssd: ['512GB'] } }); okShot('u12'); await sleep(400);
  const sv2 = posts.find(p => p.op === 'save1'); chk('redo history in save', sv2 && sv2.seen.meta.redo && sv2.seen.meta.redo.length === 1 && sv2.seen.meta.try === 2, JSON.stringify(sv2 && sv2.seen.meta));
  // 15) no text in photo twice -> second time asks directly
  Q = setup(); cam({ k: 'shot', tag: 'CMOS_x|x-1', saved: true, uri: 'u13', msg: 'decode fail' }); await sleep(80);
  chk('no text 1st -> retake', S.q1.step === 'cmos' && !ask());
  cam({ k: 'shot', tag: 'CMOS_x|x-2', saved: true, uri: 'u14', lines: [] }); await sleep(80); a = ask();
  chk('no text 2nd -> ask', a && /못 읽었어요/.test(a.textContent), a && a.textContent.slice(0, 80)); a && a.querySelector('[data-y]').click(); await sleep(200);
  // 16) Windows screen, not CMOS -> warn once
  Q = setup(); cam({ k: 'shot', tag: 'CMOS_x|x-1', saved: true, uri: 'u15', lines: L(['휴지통 바탕화면 문서 다운로드 사진 음악 동영상', 'Microsoft Edge 파일 탐색기 설정 시작']) }); await sleep(80);
  chk('non-CMOS warn', S.q1.step === 'cmos' && !ask());
  // 17) double tap shutter -> one shot
  Q = setup(); calls.length = 0; const sh2 = w.document.querySelector('#q1sh'); sh2.click(); sh2.click();
  chk('double tap one shot', calls.filter(c => c[0] === 'shot').length === 1, calls.filter(c => c[0] === 'shot').length);
  // 18) back from CMOS then forward clears per-attempt state
  Q = setup(); Object.assign(S.q1, { conf: { ssd: 'unread' }, cmBlank: 1, step: 'doc', ph: 'read', chgOk: 'ok', items: { cpu: { it: { code: '1', name: '인텔 코어 i5-14400F' } } } });
  cam({ k: 'shot', tag: '전표_29281269|29281269-1', saved: false, lines: [] }); await sleep(100);
  chk('state cleared on re-entry', S.q1.step === 'free' && !S.q1.conf && !S.q1.cmBlank, JSON.stringify({ s: S.q1.step, c: S.q1.conf, b: S.q1.cmBlank }));

  // 19) shot never comes back (app backgrounded) -> shutter revived after 10s
  Q = setup(); calls.length = 0; w.document.querySelector('#q1sh').click(); chk('busy after tap', S.q1.busyShot === true);
  await sleep(10300); chk('shutter revived', S.q1.busyShot === false && S.q1.step === 'cmos');
  w.document.querySelector('#q1sh').click(); chk('can shoot again', calls.filter(c => c[0] === 'shot').length === 2, calls.filter(c => c[0] === 'shot').length);
  // 20) real login-expired message (app logs out) -> job still kept
  w.localStorage.removeItem('q1queue'); S.token = 'x'; S.view = 'qc1';
  setSrv(b => b.op === 'save1' ? { ok: false, msg: '로그인이 만료되었습니다' } : { ok: true, rows: [] });
  Q = setup(); okShot('u16'); await sleep(500);
  chk('expired -> kept in queue', job().length === 1, job().length);

  // v36.76 : 모드 하나 — 주문서 다음 바로 사진 단계 · CMOS 사진이면 조용히 대조 · CMOS 없이 마감하면 한 번 묻기 · 혼합 주문은 사진만
  w.localStorage.removeItem('q1queue'); S.token = 'x'; S.view = 'qc1'; setSrv(b => ({ ok: true, rows: [] }));
  const one = () => { X.q1Reset(); Object.assign(S.q1, { step: 'doc', ph: 'read', order: '29281270', chgOk: 'ok', items: { cpu: { it: { code: '1', name: '인텔 코어 i5-14400F' } } }, t0: Date.now() }); X.renderQc1(); cam({ k: 'shot', tag: '전표_29281270|29281270-1', saved: false, lines: [] }); return S.q1; };
  Q = one(); await sleep(150);
  chk('one: doc -> photo step', S.q1.step === 'free' && S.q1.E && !S.q1.cmDone && !S.q1.result, S.q1.step + ' ' + JSON.stringify(S.q1.E));
  chk('one: no mode picker', !w.document.querySelector('[data-q1="mode"]') && /주문 29281270|사진/.test(w.document.querySelector('#q1sbt').textContent), w.document.querySelector('#q1sbt').textContent);
  posts.length = 0; cam({ k: 'shot', tag: '본체_29281270|29281270-2', saved: true, uri: 'b1', sharp: 90, lines: L(['CPU_FAN1', 'ASUS', 'TUF GAMING']) }); await sleep(120);
  chk('one: body photo -> no compare', S.q1.shots === 1 && !S.q1.cmDone && !ask() && !posts.some(p => p.op === 'save1'), JSON.stringify({ n: S.q1.shots, c: S.q1.cmDone }));
  cam({ k: 'shot', tag: '본체_29281270|29281270-3', saved: true, uri: 'b2', sharp: 5, lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB']) }); await sleep(400);
  const so = posts.find(p => p.op === 'save1');
  chk('one: CMOS photo -> silent ok save', S.q1.step === 'free' && S.q1.cmDone && S.q1.result === 'ok' && !ask() && so && so.result === 'ok' && so.seen.meta.one === 1 && S.q1.shots === 2, JSON.stringify({ r: S.q1.result, n: S.q1.shots, m: so && so.seen.meta }));
  chk('one: CMOS photo not blur-deleted', !calls.some(c => c[0] === 'photoDelete' && c[1] === 'b2'));
  posts.length = 0; cam({ k: 'shot', tag: '본체_29281270|29281270-4', saved: true, uri: 'b3', sharp: 90, lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F']) }); await sleep(150);
  chk('one: 2nd CMOS after done = just a photo', S.q1.shots === 3 && !ask() && !posts.some(p => p.op === 'save1'));
  w.document.querySelector('[data-q1="close"]').click(); await sleep(200);
  chk('one: close after CMOS -> no prompt, reset', S.q1.step !== 'free' && !ask(), S.q1.step);
  // no CMOS photo -> prompt once
  Q = one(); await sleep(150); posts.length = 0;
  w.document.querySelector('[data-q1="close"]').click(); await sleep(150); a = ask();
  chk('nocm: prompt', a && /CMOS 사진이 없어요/.test(a.textContent) && a.querySelector('[data-y]').textContent === 'CMOS 찍기' && a.querySelector('[data-x]').textContent === '그냥 마감', a && a.textContent.slice(0, 120));
  a.querySelector('[data-y]').click(); await sleep(100);
  chk('nocm: CMOS 찍기 -> stay', S.q1.step === 'free' && S.q1.order === '29281270' && !ask());
  w.document.querySelector('[data-q1="close"]').click(); await sleep(150); ask().querySelector('[data-x]').click(); await sleep(400);
  const sn = posts.find(p => p.op === 'save1');
  chk('nocm: 그냥 마감 -> skip + nocm saved, reset', sn && sn.result === 'skip' && sn.seen.meta.nocm === 1 && S.q1.step !== 'free', JSON.stringify(sn && sn.seen.meta) + ' ' + S.q1.step);
  // mismatch in photo step -> popup -> 맞아요 -> skip, stays in photo step
  Q = one(); await sleep(150); posts.length = 0;
  cam({ k: 'shot', tag: '본체_29281270|29281270-2', saved: true, uri: 'b4', lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14600K', 'Total Memory: 32768 MB']) }); await sleep(120); a = ask();
  chk('one: mismatch popup', a && a.querySelector('[data-x]') && a.querySelector('[data-x]').textContent === '달라요', a && a.textContent.slice(0, 120));
  a && a.querySelector('[data-y]').click(); await sleep(400);
  chk('one: 맞아요 -> skip, photo step', S.q1.step === 'free' && S.q1.result === 'skip' && posts.some(p => p.op === 'save1' && p.result === 'skip'), S.q1.step + ' ' + S.q1.result);
  // mixed order -> photos only, record saved
  X.q1Reset(); Object.assign(S.q1, { step: 'doc', ph: 'read', order: '29281271', items: {}, t0: Date.now() }); X.renderQc1(); posts.length = 0;
  X.q1MixAsk(S.q1, [{ o: { c: '1', k: 'A' }, n: 2 }, { o: { c: '2', k: 'B' }, n: 2 }], []); await sleep(100); a = ask();
  chk('mixed: popup', a && /섞인 주문/.test(a.textContent) && a.querySelector('[data-y]').textContent === '사진만 찍기', a && a.textContent.slice(0, 120));
  a && a.querySelector('[data-y]').click(); await sleep(150);
  chk('mixed: photo step', S.q1.step === 'free' && S.q1.gen && S.q1.mixed && S.q1.order === '29281271', S.q1.step + ' ' + S.q1.gen + ' ' + S.q1.mixed);
  cam({ k: 'shot', tag: '본체_29281271|29281271-1', saved: true, uri: 'm1', sharp: 90, lines: L(['x']) }); await sleep(80);
  w.document.querySelector('[data-q1="close"]').click(); await sleep(400);
  const sm = posts.find(p => p.op === 'save1');
  chk('mixed: close -> skip + mixed saved, next order normal', sm && sm.result === 'skip' && sm.seen.meta.mixed === 1 && sm.seen.meta.shots === 1 && !S.q1.gen && !S.q1.mixed, JSON.stringify(sm && sm.seen.meta));

  // v36.77 : 중간 방법 (주문번호 + 5초 → [다음]) · 못 읽은 부품은 CMOS에서 물음 · 사진 단계 다시 읽기 · 처리 중 마감 막기
  const part = (items, ago) => { X.q1Reset(); Object.assign(S.q1, { step: 'doc', ph: 'read', order: '29281272', ordAt: Date.now() - ago, chgOk: 'ok', items, t0: Date.now() }); X.renderQc1(); return S.q1; };
  Q = part({ cpu: { it: { code: '1', name: '인텔 코어 i5-14400F' } } }, 1000); w.document.querySelector('#q1sh').click(); await sleep(80);
  chk('part: before 5s blocked', S.q1.step === 'doc' && S.q1.ph === 'read' && !S.q1.miss, S.q1.ph + ' ' + JSON.stringify(S.q1.miss));
  Q = part({ cpu: { it: { code: '1', name: '인텔 코어 i5-14400F' } } }, 6000); X.renderQc1(); await sleep(50);
  chk('part: tip says missing', /메모리 · 저장장치 못 읽음/.test(S.q1._tip || ''), S.q1._tip);
  w.document.querySelector('#q1sh').click(); await sleep(80);
  chk('part: after 5s next opens, miss set', JSON.stringify(S.q1.miss) === '["mem","ssd"]', JSON.stringify(S.q1.miss) + ' ' + S.q1.ph);
  S.q1.ph = 'fit'; cam({ k: 'shot', tag: '전표_29281272|29281272-1', saved: false, lines: [] }); await sleep(150);
  chk('part: photo step with E cpu', S.q1.step === 'free' && S.q1.E && S.q1.E.cpu && JSON.stringify(S.q1.miss) === '["mem","ssd"]', S.q1.step + ' ' + JSON.stringify(S.q1.E));
  posts.length = 0; cam({ k: 'shot', tag: '본체_29281272|29281272-2', saved: true, uri: 'p1', lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB', 'M.2_1: Samsung SSD 476.9GB']) }); await sleep(150); a = ask();
  chk('part: CMOS asks missing', a && /주문서에서 못 읽은 사양/.test(a.textContent) && /32768 MB/.test(a.textContent) && /476\.9GB/.test(a.textContent), a && a.textContent.slice(0, 200));
  a && a.querySelector('[data-y]').click(); await sleep(400);
  const sp = posts.find(p => p.op === 'save1');
  chk('part: 맞아요 -> skip + miss + nodoc', sp && sp.result === 'skip' && JSON.stringify(sp.seen.meta.miss) === '["mem","ssd"]' && sp.seen.meta.conf && sp.seen.meta.conf.mem === 'nodoc', JSON.stringify(sp && sp.seen.meta));
  // only order read -> empty E still goes on and asks all
  Q = part({}, 6000); w.document.querySelector('#q1sh').click(); await sleep(50); S.q1.ph = 'fit'; cam({ k: 'shot', tag: '전표_29281272|29281272-1', saved: false, lines: [] }); await sleep(150);
  chk('part0: photo step', S.q1.step === 'free' && (S.q1.miss || []).length === 3, S.q1.step + ' ' + JSON.stringify(S.q1.miss) + ' ' + S.q1.msg);
  cam({ k: 'shot', tag: '본체_29281272|29281272-2', saved: true, uri: 'p2', lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB']) }); await sleep(150); a = ask();
  chk('part0: asks', a && /주문서에서 못 읽은/.test(a.textContent), a && a.textContent.slice(0, 120));
  a && a.querySelector('[data-x]').click(); await sleep(100); a = ask(); a && a.querySelector('[data-y]').click(); await sleep(200);
  chk('part0: 달라요 -> doc', S.q1.step === 'doc' && !S.q1.order, S.q1.step);
  // 다시 읽기 in photo step
  Q = one(); await sleep(150); posts.length = 0;
  let ra = w.document.querySelector('[data-q1="docagain"]'); chk('again: button shown before CMOS', !!ra);
  ra.click(); await sleep(150); chk('again: no photos -> straight back, no save', S.q1.step === 'doc' && !S.q1.order && !posts.some(p => p.op === 'save1'), S.q1.step);
  Q = one(); await sleep(150); cam({ k: 'shot', tag: '본체_29281270|29281270-2', saved: true, uri: 'g1', sharp: 90, lines: L(['x']) }); await sleep(80);
  chk('again: back key asks', w.__appBack() === 'stay'); await sleep(80); a = ask();
  chk('again: confirm', a && /주문서부터 다시 읽을까요/.test(a.textContent), a && a.textContent.slice(0, 80));
  a && a.querySelector('[data-x]').click(); await sleep(80); chk('again: 취소 stays', S.q1.step === 'free' && S.q1.order === '29281270');
  // pending shot blocks close
  posts.length = 0; w.document.querySelector('#q1sh').click(); w.document.querySelector('[data-q1="close"]').click(); await sleep(100);
  chk('pend: close blocked while photo pending', !ask() && S.q1.step === 'free', ask() && ask().textContent.slice(0, 60));
  cam({ k: 'shot', tag: '본체_29281270|29281270-3', saved: true, uri: 'g2', lines: L(['UEFI BIOS Utility - EZ Mode', 'CPU: Intel Core i5-14400F', 'Total Memory: 32768 MB']) }); await sleep(400);
  w.document.querySelector('[data-q1="close"]').click(); await sleep(300);
  chk('pend: one record only', posts.filter(p => p.op === 'save1').length === 1 && S.q1.step !== 'free', posts.filter(p => p.op === 'save1').length + ' ' + S.q1.step);
  console.log(`\nflow ${pass}/${pass + fail}` + (errs.length ? ' errs ' + JSON.stringify(errs.slice(0, 3)) : '')); process.exit(fail ? 1 : 0);
})();
