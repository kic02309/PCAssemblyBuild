#!/usr/bin/env node
/* 웹업무데이터 조각 도구 — src/ 의 조각을 이어 붙여 index.html 한 파일을 만든다.
 *   node tools/pieces.js join          조각 → index.html 만들기 (배포 전에 실행)
 *   node tools/pieces.js check         index.html 이 조각을 합친 것과 한 글자도 안 다른지 · 조각마다 문법이 맞는지 확인
 *   node tools/pieces.js pull <파일>   index.html 만 고친 새 버전(<파일>)을 조각에 나눠 담기 (다른 방에서 고친 내용 합치기)
 *   node tools/pieces.js list          조각 목록과 줄 수
 * 규칙: 고칠 때는 src/ 조각만 고친다. index.html 은 직접 고치지 않는다. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..'), SRC = path.join(ROOT, 'src'), OUT = path.join(ROOT, 'index.html'), MAIN = '_main.part';
const RX = /@@([\w./-]+)@@/g;
const rd = f => fs.readFileSync(f, 'utf8'), die = m => { console.error('✗ ' + m); process.exit(1); };

// 본체(_main.part)를 [본체 글자, 조각, 본체 글자, 조각 …] 순서로 펼침
function load() {
  const main = rd(path.join(SRC, MAIN)), seg = []; let at = 0, m; RX.lastIndex = 0;
  while ((m = RX.exec(main))) { seg.push({ f: null, t: main.slice(at, m.index) }); seg.push({ f: m[1], t: rd(path.join(SRC, m[1])) }); at = m.index + m[0].length; }
  seg.push({ f: null, t: main.slice(at) }); return seg;
}
const join = seg => seg.map(s => s.t).join('');

function save(seg) {   // 조각과 본체를 다시 씀
  const main = seg.map(s => s.f ? '@@' + s.f + '@@' : s.t).join('');
  for (const s of seg) if (s.f) { const p = path.join(SRC, s.f); fs.mkdirSync(path.dirname(p), { recursive: true }); if (!fs.existsSync(p) || rd(p) !== s.t) fs.writeFileSync(p, s.t); }
  fs.writeFileSync(path.join(SRC, MAIN), main);
}

function syntax(seg) {   // .js 조각은 하나씩 따로 읽어 봄 (괄호가 다른 조각으로 넘어가지 않았는지)
  const vm = require('vm'); let bad = 0, n = 0;
  for (const s of seg) if (s.f && s.f.endsWith('.js')) { n++; try { new vm.Script('(async function(){' + s.t + '\n})', { filename: s.f }); } catch (e) { bad++; console.error('✗ 문법 ' + s.f + ' : ' + e.message + ' ' + String(e.stack).split('\n')[0]); } }
  return { n, bad };
}

function hunks(a, b) {   // 줄 단위로 달라진 곳 [옛 시작, 옛 줄 수, 새 시작, 새 줄 수] (0부터)
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pcs-')), A = path.join(d, 'a'), B = path.join(d, 'b'); fs.writeFileSync(A, a); fs.writeFileSync(B, b);
  const r = cp.spawnSync('git', ['diff', '--no-index', '--no-color', '-U0', '--no-ext-diff', '--text', A, B], { encoding: 'utf8', maxBuffer: 1 << 28 }); fs.rmSync(d, { recursive: true });
  if (r.status > 1) die('비교 실패 ' + r.stderr);
  return [...r.stdout.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map(m => { const oc = m[2] === undefined ? 1 : +m[2], nc = m[4] === undefined ? 1 : +m[4]; return [oc ? +m[1] - 1 : +m[1], oc, nc ? +m[3] - 1 : +m[3], nc]; });
}

function pull(file) {
  const seg = load(), O = join(seg), N = rd(file); if (O === N) return console.log('✓ 이미 같음');
  const H = hunks(O, N), ls = t => { const a = [0]; for (let i = t.indexOf('\n'); i >= 0; i = t.indexOf('\n', i + 1)) a.push(i + 1); return a; }, ol = ls(O), nl = ls(N), nlines = N.split('\n');
  const map = (off, who) => {   // 옛 위치 → 새 위치
    let lo = 0, hi = ol.length - 1; while (lo < hi) { const k = (lo + hi + 1) >> 1; if (ol[k] <= off) lo = k; else hi = k - 1; }
    const l = lo, c = off - ol[l]; let shift = 0;
    for (const [os_, oc, ns, nc] of H) {
      if (os_ + oc < l || (os_ + oc === l && !(c === 0 && oc === 0 && os_ === l))) { shift = ns + nc - (os_ + oc); if (os_ + oc === l && c === 0) return nl[ns + nc]; continue; }
      if (oc === 0 && os_ === l) { shift = ns + nc - os_; continue; }          // 경계 앞에 줄이 새로 들어옴 → 앞 조각에 담음
      if (os_ > l) break;
      if (c === 0 && os_ === l) return nl[ns];                                // 경계 줄부터 바뀜 → 뒤 조각의 변경
      const pre = O.slice(ol[l], off), hit = []; for (let k = ns; k < ns + nc; k++) if (nlines[k].startsWith(pre)) hit.push(k);   // <script> 뒤에서 시작하는 조각
      if (c > 0 && hit.length === 1) return nl[hit[0]] + c;
      if (c > 0 && O.startsWith('</script>', off)) { const h2 = []; for (let k = ns; k < ns + nc; k++) if (nlines[k].endsWith('</script>')) h2.push(k); if (h2.length === 1) return nl[h2[0]] + nlines[h2[0]].length - 9; }
      die(`조각 경계가 같이 바뀌어 자동으로 못 나눔 — ${who} (옛 ${l + 1}번째 줄). 이 부분은 손으로 옮겨야 함`);
    }
    return nl[l + shift] + c;
  };
  let off = 0; const cut = [0]; seg.forEach((s, i) => { off += s.t.length; if (i < seg.length - 1) cut.push(map(off, s.f || (seg[i + 1] && seg[i + 1].f) || '본체')); }); cut.push(N.length);
  const ch = []; seg.forEach((s, i) => { if (cut[i + 1] < cut[i]) die('경계 순서가 뒤집힘 ' + s.f); const t = N.slice(cut[i], cut[i + 1]); if (t !== s.t) ch.push(s.f || MAIN); s.t = t; });
  if (join(seg) !== N) die('합친 결과가 새 버전과 다름');
  const bad = syntax(seg).bad; if (bad) die('조각 문법 오류 — 저장하지 않음');
  save(seg); fs.writeFileSync(OUT, N); console.log('✓ 담음 · 바뀐 조각: ' + [...new Set(ch)].join(', '));
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'join') { const seg = load(), { n, bad } = syntax(seg); if (bad) process.exit(1); fs.writeFileSync(OUT, join(seg)); console.log(`✓ index.html 만듦 · 조각 문법 ${n}개 확인`); }
else if (cmd === 'check') { const seg = load(), { n, bad } = syntax(seg), same = join(seg) === rd(OUT); console.log((same ? '✓ index.html = 조각 합친 것' : '✗ index.html 이 조각과 다름 — src/ 를 고쳤으면 join, index.html 을 고쳤으면 pull') + ` · 조각 문법 ${n - bad}/${n}`); process.exit(same && !bad ? 0 : 1); }
else if (cmd === 'pull' && arg) pull(arg);
else if (cmd === 'list') { for (const s of load()) if (s.f) console.log(String(s.t.split('\n').length).padStart(6) + '줄  ' + s.f); console.log(String(rd(path.join(SRC, MAIN)).split('\n').length).padStart(6) + '줄  ' + MAIN + ' (아직 안 옮긴 부분 + 뼈대)'); }
else { console.log('join | check | pull <파일> | list'); process.exit(1); }
module.exports = { load, join, save };
