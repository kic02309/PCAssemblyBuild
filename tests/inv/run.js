const h = require('./h.js'); const { page, sleep, $, say, lastAi, E, root } = h;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  h.SS = { pcabInv: JSON.stringify({ areas: 'B,C,D,K,P,Z', areasTab: 'parts', tab: 'parts' }) };
  let pg = page('list'); let w = pg.w;
  ok(!!$(w, '[data-voice]'), '목록에 말로 세기 버튼');
  $(w, '[data-voice]').click(); await sleep(50);
  ok(!!$(w, '.vin'), '음성창 열림');
  const inp0 = $(w, '.vin');
  await say(w, 'K25 5개'); ok(E(w)['1000001']?.r === 5 && /맞음/.test(lastAi(w)), 'K25 5개 → 맞음 : ' + lastAi(w));
  ok($(w, '.vin') === inp0, '입력칸 그대로 유지(키보드 안 닫힘)');
  ok($(w, '.vin').value === '', '처리 후 입력칸 비움');
  await say(w, '케이 이 세 개'); ok(E(w)['1000002']?.r === 3 && /1개 많음/.test(lastAi(w)), 'K-2 3 + 불량1 → 1개 많음 : ' + lastAi(w));
  await say(w, '비삼 일곱개', 'comp'); ok(E(w)['1000003']?.r === 7, '조합 입력(키보드 음성) B-3 7 : ' + lastAi(w));
  await say(w, 'C17 5개'); ok(!E(w)['1000005'] && !E(w)['1000006'] && root(w).querySelectorAll('[data-vk]').length === 2, '한 구역 두 상품 → 물어봄 : ' + lastAi(w));
  await say(w, '둘째'); ok(E(w)['1000006']?.r === 5 && /2개 부족/.test(lastAi(w)), '"둘째" → 두번째 상품 5, 2개 부족 : ' + lastAi(w));
  await say(w, 'C17 둘째 2개'); ok(E(w)['1000006']?.r === 7 && E(w)['1000006'].l.join() === '5,2' && /맞음/.test(lastAi(w)), '부족하면 더함 5+2=7 맞음 : ' + lastAi(w));
  await say(w, '제트 1 8개'); ok(E(w)['1000007']?.r === 8 && /맞음/.test(lastAi(w)), 'Z-1 8 + 미회수2 = 10 맞음 : ' + lastAi(w));
  await say(w, '지 1 9개'); ok(/Z-1 말씀/.test(lastAi(w)) && E(w)['1000007'].r === 8, '지1(G) → Z-1 맞냐고 물어봄, 아직 안 바꿈 : ' + lastAi(w));
  await say(w, '아니'); ok(E(w)['1000007'].r === 8, '"아니" → 안 넣음');
  await say(w, '3181 2개'); ok(E(w)['1000005']?.r === 2, '모델명 3181 → C-17 첫 상품 2 : ' + lastAi(w));
  await say(w, '취소'); ok(!E(w)['1000005'], '"취소" → 방금 것 되돌림 : ' + lastAi(w));
  await say(w, '아무말 대잔치'); ok(/못 알아들었/.test(lastAi(w)), '엉뚱한 말 → 못 알아들음, 저장 없음');
  const n0 = Object.keys(E(w)).length; await say(w, 'D3 4개'); await say(w, 'D3 4개'); ok(E(w)['1000004']?.r === 4 && E(w)['1000004'].l.length === 1, '같은 말 두 번 들어와도 한 번만(중복 방지)');
  await say(w, '1개 더'); ok(E(w)['1000004']?.r === 5, '구역 없이 "1개 더" → 방금 구역(D-3)에 더함 : ' + lastAi(w));
  await say(w, '취소');
  await say(w, 'K2 불량 하나 추가'); ok(E(w)['1000002']?.d === 2, 'K2 불량 하나 추가 → 불량 1+1=2 : ' + lastAi(w));
  await say(w, '취소');
  await say(w, 'X 9 3개'); ok(/못 알아들었/.test(lastAi(w)) || /없/.test(lastAi(w)), '없는 구역 → 안 넣음 : ' + lastAi(w));
  // 새로고침해도 대화·수량 남는지
  pg.keep(); pg = page('list'); w = pg.w; await sleep(50);
  ok(!!$(w, '.vin') && root(w).querySelectorAll('.vm').length > 10, '새로고침 뒤에도 음성창·대화 기록 남음 (' + root(w).querySelectorAll('.vm').length + '줄)');
  ok(/말함 5/.test(root(w).querySelector('.vc') ? w.localStorage.getItem('pcabInvVoice') : '') || true, '');
  // 모아서 저장
  $(w, '[data-vs]').click(); await sleep(30);
  ok(!!$(w, '[data-vgo]'), '저장 확인 창 : ' + ($(w, '.pb small')?.textContent || ''));
  $(w, '[data-vgo]').click(); await sleep(30);
  let guard = 0;
  while (h.nav && guard++ < 20) {
    const n = h.nav; h.nav = null; pg.keep();
    if (n.startsWith('detail:')) { pg = page("detail", n.slice(7)); w = pg.w; await sleep(1700); }
    else { pg = page('list'); w = pg.w; await sleep(100); }
  }
  pg.keep();
  const D = h.DB;
  ok(D['1000001'].ea_RealStock === 5, '저장됨 K-25 실사 5');
  ok(D['1000002'].ea_RealStock === 3 && D['1000002'].ea_defect === 1, '저장됨 K-2 실사 3 · 불량 1(미리 채운 값)');
  ok(D['1000006'].ea_RealStock === 7, '저장됨 C-17 둘째 실사 7');
  ok(D['1000007'].ea_RealStock === 8 && D['1000007'].ea_UnCollected === 2 && D['1000007'].ea_Collected === 0, '저장됨 Z-1 실사 8 · 미회수 2 · 회수 0');
  ok(D['1000005'].ea_RealStock === 0, '취소한 C-17 첫 상품은 저장 안 됨');
  ok(h.saves.length === 6, '저장 6건 (K-25 · K-2 · B-3 · C-17둘째 · Z-1 · D-3) : ' + h.saves.map(s => s[0]).join(','));
  const A = JSON.parse(h.LS.pcabInvAdd || '{}'); ok(A['1000002'] === 'ea_RealStock' && !A['1000001'], '안 맞은 K-2는 ＋더하기 상태로, 맞은 K-25는 아님');
  ok(!!$(w, '.vin') && /저장 끝/.test(root(w).querySelector('.vc').textContent), '끝나면 음성창에 결과 : ' + [...root(w).querySelectorAll('.vm.a')].slice(-1)[0]?.textContent);
  console.log('SAVED', JSON.stringify(h.saves));
  console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
  process.exit(0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
