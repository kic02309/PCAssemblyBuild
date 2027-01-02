const h = require('./h.js'); const { page, sleep, $, root, E } = h;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
async function type(w, t, gap) { const i = $(w, '.vin'); for (const ch of t) { i.value += ch; i.dispatchEvent(new w.Event('input')); await sleep(gap || 120); } }
(async () => {
  h.SS = { pcabInv: JSON.stringify({ areas: 'B,C,D,K,P,Z', areasTab: 'parts', tab: 'parts' }) };
  let pg = page('list'), w = pg.w;
  $(w, '[data-voice]').click(); await sleep(30);
  const i = $(w, '.vin');
  ok(i.tagName === 'TEXTAREA' && !['autocomplete', 'autocorrect', 'spellcheck', 'autocapitalize', 'enterkeyhint'].some(a => i.hasAttribute(a)), '입력칸 = 기본 글칸 (키보드에 "추천 없음" 안 보냄)');
  await type(w, 'k25 2'); await sleep(3500);
  ok(!E(w)['1000001'] && i.value === 'k25 2', '손으로 "k25 2" 치고 멈춰도 안 넣음 (숫자로 끝남)');
  await type(w, '개'); await sleep(3400);
  ok(E(w)['1000001']?.r === 2 && i.value === '', '"개"까지 치고 3초 → 넣음 (K25 2)');
  await type(w, 'k2 1'); await sleep(1500); await type(w, '0');
  i.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter' })); await sleep(100);
  ok(E(w)['1000002']?.r === 10, '손으로 "k2 1" 잠깐 멈췄다 "0" + 엔터 → 10 (중간에 안 끊김)');
  await type(w, 'b3 7');
  root(w).querySelector('[data-vg]').click(); await sleep(100);
  ok(E(w)['1000003']?.r === 7, '[넣기] 누르면 바로 넣음');
  await type(w, 'd3 4\n'); await sleep(100);
  ok(E(w)['1000004']?.r === 4, '키보드 엔터(줄바꿈)로 바로 넣음');
  i.value = 'Z1 8개'; i.dispatchEvent(new w.Event('input')); await sleep(1300);
  ok(E(w)['1000007']?.r === 8, '음성처럼 한 번에 들어온 말은 1초 뒤 자동으로 넣음');
  const n = root(w).querySelectorAll('.vm').length; i.value = '개'; i.dispatchEvent(new w.Event('input')); await sleep(1300);
  ok(root(w).querySelectorAll('.vm').length === n, '따로 온 "개"는 조용히 버림 (못 알아들었어요 안 뜸)');
  // 입력 신호 없이 글자만 들어오는 키보드 (0.6초 확인)
  i.dispatchEvent(new w.Event('focus')); i.value = 'C17 둘째 7개'; await sleep(2200);
  ok(E(w)['1000006']?.r === 7, 'input 신호를 안 보내는 키보드도 글자 바뀌면 알아챔');
  console.log(fails ? 'FAILS ' + fails : 'ALL PASS'); process.exit(0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
