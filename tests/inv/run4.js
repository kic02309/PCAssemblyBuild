const h = require('./h.js'); const { page, sleep, $, say, lastAi, E, root } = h;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  h.SS = { pcabInv: JSON.stringify({ areas: 'B,C,D,K,P,Z', areasTab: 'iworks', tab: 'iworks' }) };
  let pg = page('list'), w = pg.w;
  $(w, '[data-voice]').click(); await sleep(30);
  ok(/아이웍스/.test($(w, '.top').textContent), '아이웍스 음성창');
  await say(w, 'C17 첫째 2개 부품 1개'); ok(E(w)['1000005'].r === 2 && E(w)['1000005'].p === 1 && /맞음/.test(lastAi(w)), '완료 2 + 부품 1 = 3 맞음 : ' + lastAi(w));
  await say(w, 'K25 3개'); await say(w, 'K25 불량 1개'); ok(/부족/.test(lastAi(w)) && E(w)['1000001'].d === 1, 'K25 완료3 불량1 = 4, 1개 부족 : ' + lastAi(w));
  await say(w, 'K25 미회수 2'); ok(E(w)['1000001'].u == null, '본체는 미회수 칸 없음 → 무시');
  $(w, '[data-vs]').click(); await sleep(20); $(w, '[data-vgo]').click(); await sleep(20);
  let g = 0; while (h.nav && g++ < 10) { const n = h.nav; h.nav = null; pg.keep(); if (n.startsWith('detail:')) { pg = page('detail', n.slice(7)); await sleep(2100); } else { pg = page('list'); await sleep(150); } } pg.keep();
  ok(h.DB['1000005'].ea_complete === 2 && h.DB['1000005'].ea_parts === 1, '저장 C-17 완료 2 · 부품 1');
  ok(h.DB['1000001'].ea_complete === 3 && h.DB['1000001'].ea_defect === 1, '저장 K-25 완료 3 · 불량 1');
  const A = JSON.parse(h.LS.pcabInvAdd || '{}'); ok(A['1000001'] === 'ea_complete' && !A['1000005'], '부족한 K-25는 실사(완료) ＋더하기 상태');
  console.log(fails ? 'FAILS ' + fails : 'ALL PASS'); process.exit(0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
