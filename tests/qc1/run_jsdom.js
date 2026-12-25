// 조립QC 시험 묶음 (브라우저 없이) — node tests/qc1/run_jsdom.js   · jsdom 필요: npm i jsdom@24 (NODE_PATH 로 위치 지정 가능)
const { JSDOM, VirtualConsole } = require('jsdom'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..'); const D = path.join(ROOT, 'tests/qc1');
const cases = JSON.parse(fs.readFileSync(path.join(D, 'cases.json'), 'utf8')), parts = JSON.parse(fs.readFileSync(path.join(D, 'parts.json'), 'utf8'));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<script[^>]*src=[^>]*><\/script>/g, '');
const vc = new VirtualConsole(); const errs = []; vc.on('jsdomError', e => errs.push(String(e.message || e).slice(0, 200)));
const dom = new JSDOM(html, { url: 'https://example.test/index.html?qtest=1', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) { w.fetch = () => Promise.reject(new Error('offline')); w.matchMedia = () => ({ matches: false, addListener() {}, addEventListener() {}, removeEventListener() {} }); w.HTMLCanvasElement.prototype.getContext = () => null; w.scrollTo = () => {}; w.IntersectionObserver = class { observe() {} disconnect() {} }; w.ResizeObserver = class { observe() {} disconnect() {} }; } });
setTimeout(() => {
  const w = dom.window, T = w.__q1t; if (!T) { console.log('no __q1t', errs.slice(0, 5)); process.exit(2); }
  T.qcpSet(parts);
  const get = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
  let ok = 0, fail = 0;
  for (const c of cases) { let got, err = '';
    try { if (c.fn === 'expect') got = T.q1Expect(c.P); else if (c.fn === 'expect2') got = T.q1Expect2(c.P); else if (c.fn === 'match') got = T.c1Match(c.text, c.E || T.q1Expect(c.P), c.E2 || (c.P ? T.q1Expect2(c.P) : null)); else if (c.fn === 'doclike') got = { v: !!T.q1DocLike(c.Q || { order: c.order || '' }, c.text) }; else if (c.fn === 'mbvga') { const Q = T.q1MbVga({}, c.text); got = { mb: Q.mb ? Q.mb.br : null, vga: Q.vga ? Q.vga.fam : null }; } else if (c.fn === 'mbv') got = { v: T.mbv(c.text).join(',') }; else if (c.fn === 'vendor') got = { v: T.vendor(c.text) }; else if (c.fn === 'vgashort') got = { v: T.vgaShort(c.text) }; else if (c.fn === 'parse') got = T.qcParse(c.text); } catch (e) { err = String(e && e.message || e); }
    const bad = []; if (err) bad.push('err ' + err); else for (const [p, v] of Object.entries(c.expect || {})) { const g = get(got, p); if (JSON.stringify(g === undefined ? null : g) !== JSON.stringify(v)) bad.push(p + '=' + JSON.stringify(g) + ' want ' + JSON.stringify(v)); }
    if (bad.length) { fail++; console.log('FAIL', c.id, bad.join(' / ')); } else ok++; }
  console.log(`\n${ok}/${ok + fail} pass` + (errs.length ? ' · page errors ' + JSON.stringify(errs.slice(0, 3)) : '')); process.exit(fail ? 1 : 0);
}, 2500);
