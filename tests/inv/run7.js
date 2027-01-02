const h = require('./h.js'); const { page, sleep, $, say, root } = h;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  h.SS = { pcabInv: JSON.stringify({ areas: 'B,C,D,K,P,Z', areasTab: 'parts', tab: 'parts' }) };
  let pg = page('list'), w = pg.w;
  $(w, '[data-voice]').click(); await sleep(30);
  const d = new Date(), hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  await say(w, 'K25 5개');
  const t = [...root(w).querySelectorAll('.vtm')].map(x => x.textContent);
  ok(t.length === 2 && t.every(x => /^\d\d:\d\d$/.test(x)), '말한 줄·답한 줄에 시각 : ' + t.join(', '));
  ok(/마지막 \d\d:\d\d/.test($(w, '.vcd').textContent), '구역 카드에 마지막 센 시각 : ' + $(w, '.vbr').textContent);
  pg.keep(); const p2 = page('list'); await sleep(50);
  ok(p2.w.document.getElementById('pcab-inv').shadowRoot.querySelectorAll('.vtm').length >= 2, '새로고침 뒤에도 시각 남음');
  console.log(fails ? 'FAILS ' + fails : 'ALL PASS'); process.exit(0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
