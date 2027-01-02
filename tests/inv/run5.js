const h = require('./h.js'); const { page, sleep } = h;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  h.SS = { pcabInv: JSON.stringify({ areas: 'B,C,D,K,P,Z', areasTab: 'parts', tab: 'parts', code: '1000003', area: 'B-3' }) };
  let pg = page('detail', '1000003'), w = pg.w; await sleep(1500);
  const R = w.document.getElementById('pcab-inv').shadowRoot;
  ok(h.saves.length === 0, '음성 저장 중이 아니면 상세 화면이 혼자 저장 안 함');
  ok(/B-3 저장/.test(R.querySelector('[data-s]').textContent), '기존 입력 화면 그대로 (저장 버튼 : ' + R.querySelector('[data-s]').textContent + ')');
  R.querySelector('[data-f="ea_RealStock"]').click(); R.querySelector('[data-k="7"]').click(); R.querySelector('[data-s]').click(); await sleep(300);
  ok(h.saves.length === 1 && h.saves[0][1].ea_RealStock === 7, '손으로 7 넣고 저장 → 저장됨');
  console.log(fails ? 'FAILS ' + fails : 'ALL PASS'); process.exit(0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
