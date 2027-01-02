const h = require('./h.js'); const { page, sleep, $, say, root, E } = h;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  h.SS = { pcabInv: JSON.stringify({ areas: 'B,C,D,K,P,Z', areasTab: 'parts', tab: 'parts' }) };
  let pg = page('list'), w = pg.w;
  $(w, '[data-voice]').click(); await sleep(30);
  await say(w, 'K25 3개');   // 앞서 말한 값 → 최종값이 바꿔야 함 (더하지 않음)
  $(w, '[data-vf]').click(); await sleep(30);
  const ta = $(w, '.vft');
  ta.value = ['부품 K-25 5', 'K-2 3 불량 1', '부품 C-17 4', '부품 C-17 1000006 7', '웍스 J-21 3', 'X-9 2', '1000007 8 미회수 2', '아무말 대잔치', 'k25 5개'].join('\n');
  $(w, '[data-fr]').click(); await sleep(30);
  const rows = [...root(w).querySelectorAll('.vfl')].map(r => r.className.replace('vr vfl ', '') + ' ' + r.querySelector('.vfs').textContent);
  rows.forEach(r => console.log('   ', r));
  ok(/4건 넣음/.test($(w, '.vfh').textContent) && /못 넣는 4줄/.test($(w, '.vfh').textContent) && /다른 분류 1줄/.test($(w, '.vfh').textContent), '미리보기 요약 : ' + $(w, '.vfh').textContent);
  ok(/말한 3 → 5/.test(rows[0]), '앞서 말한 3 → 최종 5로 바꾼다고 표시');
  ok(/상품코드를 같이/.test(rows[2]) && /k-err/.test(rows[2]), 'C-17 (상품 2개) → 코드 없으면 안 넣음');
  ok(/없어요/.test(rows[5]) && /읽을 수 없는/.test(rows[7]) && /같은 상품이 두 줄/.test(rows[8]), '못 찾은 구역 · 엉뚱한 줄 · 중복 줄 안 넣음');
  ok(/넣고 저장 4건/.test($(w, '[data-fr]').textContent), '버튼 = 넣고 저장 4건');
  $(w, '[data-fr]').click(); await sleep(30);
  let g = 0; while (h.nav && g++ < 12) { const n = h.nav; h.nav = null; pg.keep(); if (n.startsWith('detail:')) { pg = page('detail', n.slice(7)); await sleep(2100); } else { pg = page('list'); await sleep(150); } } pg.keep();
  const D = h.DB;
  ok(D['1000001'].ea_RealStock === 5, '저장 K-25 실사 5 (3+5 아님)');
  ok(D['1000002'].ea_RealStock === 3 && D['1000002'].ea_defect === 1, '저장 K-2 실사 3 · 불량 1');
  ok(D['1000006'].ea_RealStock === 7 && D['1000005'].ea_RealStock === 0, '저장 C-17 둘째(코드) 7 · 첫째는 안 건드림');
  ok(D['1000007'].ea_RealStock === 8 && D['1000007'].ea_UnCollected === 2, '저장 Z-1 실사 8 · 미회수 2');
  ok(h.saves.length === 4, '저장 4건만 : ' + h.saves.map(s => s[0]).join(','));
  // 다른 분류 목록에서 다시 열면 붙여넣은 글이 남아 있음
  ok((w = pg.w, JSON.parse(pg.w.localStorage.getItem('pcabInvVoice')) && pg.w.localStorage.getItem('pcabInvFinal').includes('웍스 J-21 3')), '붙여넣은 목록이 폰에 남아 다른 분류에서 다시 씀');
  console.log(fails ? 'FAILS ' + fails : 'ALL PASS'); process.exit(0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
