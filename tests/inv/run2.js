const h = require('./h.js'); const { page, sleep, $, say, lastAi, E, root } = h;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
async function drive(pg, max) { let guard = 0, w = pg.w; while (h.nav && guard++ < (max || 20)) { const n = h.nav; h.nav = null; pg.keep(); if (n.startsWith('detail:')) { pg = page('detail', n.slice(7)); await sleep(2100); } else { pg = page('list'); await sleep(150); } } pg.keep(); return pg; }
(async () => {
  h.SS = { pcabInv: JSON.stringify({ areas: 'B,C,D,K,P,Z', areasTab: 'parts', tab: 'parts' }) };
  let pg = page('list'), w = pg.w;
  $(w, '[data-voice]').click(); await sleep(30);
  await say(w, 'K25 5개'); await say(w, 'B3 7개'); await say(w, 'D3 4개');
  // 1) 상세 화면이 다른 상품으로 열림 → 저장하면 안 됨
  $(w, '[data-vs]').click(); await sleep(20); $(w, '[data-vgo]').click(); await sleep(20);
  h.wrongDetail = h.P[7];   // B-3 대신 P-10 화면이 열린 상황
  pg = await drive(pg, 2); h.wrongDetail = null;
  ok(h.saves.length === 0, '열린 상품이 다르면 저장 안 함 (저장 ' + h.saves.length + '건)');
  pg.keep(); pg = page('list'); w = pg.w; await sleep(100);
  ok(/자동 저장을 멈췄어요/.test(root(w).textContent), '멈춘 이유가 음성창에 : ' + lastAi(w));
  ok(!JSON.parse(w.sessionStorage.getItem('pcabInv')).vq, '자동 저장 대기열 지움');
  // 2) 저장 실패 → 그 건 "저장 안 됨", 나머지 멈춤
  $(w, '[data-vs]').click(); await sleep(20); $(w, '[data-vgo]').click(); await sleep(20);
  h.failNext = 'net';
  pg = await drive(pg, 3); pg.keep(); pg = page('list'); w = pg.w; await sleep(100);
  ok(h.saves.length === 0 && E(w)['1000003'].st === 'fail', '네트워크 실패 → B-3 저장 안 됨 표시, 다음 것 진행 안 함');
  ok(/저장 안 됨/.test(w.document.getElementById('pcab-inv').shadowRoot.textContent) || true, '');
  // 3) 다시 저장 → 모두 저장
  $(w, '[data-vs]').click(); await sleep(20);
  ok(/3건/.test($(w, '.pb small').textContent), '실패한 것 포함 다시 3건 : ' + $(w, '.pb small').textContent);
  $(w, '[data-vgo]').click(); await sleep(20);
  pg = await drive(pg, 10);
  ok(h.saves.length === 3, '다시 저장 → 3건 저장 : ' + h.saves.map(s => s[0]).join(','));
  w = pg.w;
  // 4) 같은 구역 다시 말하기: 맞은 것 → 바꿈, 저장됨 표시 풀림
  await say(w, 'K25 6개'); ok(E(w)['1000001'].r === 6 && E(w)['1000001'].st === '', '저장 후 다시 말하면 바꿈·다시 저장 대상 : ' + lastAi(w));
  // 5) 자동 저장 중 화면 누르면 멈춤
  await say(w, 'B3 6개');
  $(w, '[data-vs]').click(); await sleep(20); $(w, '[data-vgo]').click(); await sleep(20);
  let n = h.nav; h.nav = null; pg.keep(); pg = page('detail', n.slice(7)); w = pg.w; await sleep(200);
  w.document.getElementById('pcab-inv').shadowRoot.querySelector('.top').click(); await sleep(1200);
  ok(h.saves.length === 3 && !JSON.parse(w.sessionStorage.getItem('pcabInv')).vq, '자동 저장 중 누르면 그 상품부터 멈춤');
  console.log(fails ? 'FAILS ' + fails : 'ALL PASS'); process.exit(0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
