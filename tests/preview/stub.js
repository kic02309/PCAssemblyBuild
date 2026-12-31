(function(w){
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const today = '2026-12-30';
const periods = [['2026-10','2026-09-21','2026-10-20'],['2026-11','2026-10-21','2026-11-20'],['2026-12','2026-11-21','2026-12-20'],['2027-01','2026-12-21','']].map(([ym,start,end]) => ({ ym, start, end, status: end ? '마감' : '진행' }));
const G = { '1그룹':5,'2그룹':5,'3그룹':5,'4그룹':4,'라인':4,'제조':4,'안정화':3,'지원':3,'출력':2 }, F = '가나다라마바사아자차카타파하', users = [];
let ix = 0; for (const g in G) for (let i = 0; i < G[g]; i++) { users.push({ id: 'u' + ix, name: '홍길동' + (ix + 1), grp: g, title: i ? '사원' : '파트장', role: '일반' }); ix++; }
const COLS = ['C','D','D2','E','E2','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','Y','Z','AA','AB','AC','AD','AE','AF','AG','AH','AI','AJ','AK','AL','AM','AN','AO','AQ','AR','AS','AT'], OTH = ['K7','M7','O7','Q7','S7','U7'], TYS = ['C','D','D2','E','E2','F','G'];
const skill = {}; users.forEach(u => (skill[u.id] = 0.72 + rnd() * 0.5));
function agg(from) { const ym = { '2026-10-01':'2026-10','2026-11-01':'2026-11','2026-12-01':'2026-12' }[from]; if (!ym) return [];
  const live = false; return users.flatMap(u => ['w','s'].map(dw => { const n = dw === 's' ? 2 : ri(18, 21), k = skill[u.id] * (0.93 + rnd() * 0.14) * n;
    const q = u.grp === '제조' ? 1 : u.grp === '지원' ? 2 : u.grp === '출력' ? 3 : 9;
    const T = [5,1,.6,1.6,.8,.7,.2].map(x => Math.round(x * k * q / 9)), ra = COLS.map((c, i) => i < 7 ? T[i] : Math.round(k * q / 9 * ({ K:2,L:2.6,M:1.8,N:1,O:.7,P:.3,Q:2,R:2.2,S:1,T:1.4,U:.6,V:.3,W:.9,Y:.5,Z:.4,AA:4.6,AB:.4,AC:.2,AD:2.4,AE:.7,AF:1.6,AG:4,AH:4,AI:1.2,AJ:1.3,AK:.4,AL:.5,AM:1.1,AN:.9,AO:.9,AQ:.5,AR:.4,AS:.3,AT:.8,H:.5,I:.7,J:1.1 }[c] || 0)));
    const oa = [40,25,30,20,15,35].map(x => Math.round(x * n * (q < 9 ? 4 : .5) / 5)), mq = u.grp === '제조' ? Math.round(k * 7) : 0;
    return [u.id, ym, null, dw, n, ra, ra.map(() => 0), oa, dw === 'w' ? ri(2, 9) * 60 : 0, 0, 0, 0, 0, 0, 0, 0, mq, 0, 0, 0, T]; })); }
const KN = ['오조립','파손','오발송','미발송','품질지적','지시불이행'], TX = { 오조립:['메모리 1개 누락','CPU 쿨러 방향 반대 장착','SSD 용량 다르게 장착'], 파손:['케이스 유리 파손','메인보드 핀 휨'], 오발송:['송장 서로 바뀜','다른 고객 박스로 출고'], 미발송:['퀵 주문 미출고'], 품질지적:['선정리 미흡','케이스 스크래치'], 지시불이행:['요청 바이오스 업데이트 안 함'] }, ACT = ['재조립 후 재발송','부품 교체','교환 출고','사과 및 재안내'];
const acc = []; ['2026-05','2026-06','2026-07','2026-08','2026-09','2026-10','2026-11','2026-12'].forEach((ym, mi) => users.forEach((u, i) => { const L = []; const n = rnd() < .34 ? ri(1, 2) + (i % 11 === 0 ? 1 : 0) : 0; for (let j = 0; j < n; j++) { const k = KN[[0,0,0,1,1,2,2,3,4,5][ri(0, 9)]], t = TX[k]; L.push([ym + '-' + String(ri(1, 20)).padStart(2, '0'), '1000' + ri(1000, 9999), k, t[ri(0, t.length - 1)], ACT[ri(0, 3)]]); }
  if (L.length) { const row = { 내역: L }; KN.forEach(k => (row[k] = L.filter(x => x[2] === k).length)); acc.push([ym, u.name, row]); } }));
const hrm = []; ['2026-01','2026-02','2026-03','2026-04','2026-05','2026-06','2026-07','2026-08','2026-09'].forEach(ym => users.forEach(u => { const f = 14 * skill[u.id] * (.94 + rnd() * .12), t = 14; hrm.push([ym, u.name, u.grp, Math.round(f * 20 * (['제조','지원','출력'].includes(u.grp) ? .15 : .55)), f, t, f / t, 20, '사원', null]); }));
const targets = ['2026-10','2026-11','2026-12'].flatMap(ym => users.map(u => [u.id, ym, u.grp === '제조' || u.grp === '지원' ? 9 : 14]));
const dates = []; for (let d = new Date('2026-10-01T00:00Z'); d <= new Date('2026-12-20T00:00Z'); d = new Date(+d + 864e5)) if (d.getUTCDay()) dates.push(d.toISOString().slice(0, 10));
const me = { id: 'a0', name: '관리자', group: '팀장', grp: '팀장', role: '관리자', perms: ['stats'], period: true };
const RTg = (grp, kind, a) => ({ grp, kind, people: ri(3, 6), used: ri(60, 300), avgu: a, avg: a * 1.1, medu: a * .94 });
const rt = () => ({ yms: ['2026-12','2026-11'], from: '2026-11-21', to: '2026-12-20', pfrom: '2026-11-21', pto: '2026-12-20', min: 10, gap: 60, since: '2026-08-01', grps: Object.keys(G),
  groups: [RTg('전체','o',26),RTg('전체','m',18),RTg('1그룹','o',24),RTg('2그룹','o',21),RTg('3그룹','o',32),RTg('4그룹','o',26.4),RTg('제조','m',18)],
  users: users.slice(0, 14).map((u, i) => ({ uid: u.id, grp: u.grp, name: u.name, kind: 'o', n: 120 - i * 3, used: 90 - i * 2, skip: 5, short: 3, avgu: 19 + (i * 5) % 16, avg: 24, medu: 22, days: [['2026-12-18', 6, 0, 0, 24.1]] })),
  types: ['일반','특수','프리','추천','웍스','출고','반조'].map((t, i) => ({ ty: t, kind: 'o', used: 200 - i * 20, units: 260 - i * 22, avgu: 20 + i * 2.4, avg: 25 + i })),
  gt: ['전체'].concat(Object.keys(G).slice(0, 5)).flatMap((g, a) => ['일반','특수','프리','추천','웍스','출고'].map((t, i) => ({ grp: g, ty: t, avgu: 20 + i * 2.4 + (a ? ((a * 7 + i * 5) % 13) - 6 : 0), used: (a * i) % 7 === 3 ? 3 : 40 }))),
  ut: users.slice(0, 10).flatMap((u, a) => ['일반','특수','추천'].map((t, i) => ({ uid: u.id, name: u.name, grp: u.grp, ty: t, avgu: 20 + i * 3 + ((a * 7 + i) % 13) - 6, used: 20 }))), rows: [] });
function srv(r) { const a = r.action, ok = o => Object.assign({ ok: true }, o);
  if (a === 'me') return ok({ me, periods, today, rates: [] });
  if (a === 'stats') { if (r.part === 'agg') { const A = agg(r.from); return ok({ cols: COLS, oth: OTH, tys: TYS, agg: A, dates: dates.filter(d => r.from <= d && d <= r.to).map(d => [d]), targets: A.length ? targets.filter(t => t[1] === A[0][1]) : [] }); }
    return ok({ users, roster: users.map(u => [u.name, u.grp, u.title]).slice(0, -1), periods, leaves: [], att: [[users[2].name, '2026-12-02', '지각']], holidays: [], hrm, acc, from: r.from, to: r.to, today, tys: TYS }); }
  if (a === 'goalCfg') return ok({ goals: [{ ym: '2026-01', team: 14, ok: 90, warn: 80 }], hw: [] });
  if (a === 'rt') return ok(r.uid ? { rows: [['10:12','o','10001234',1,'일반',24,1],['10:36','o','10001235',2,'추천',41,1],['11:17','o','10001236',1,'일반',72,1],['12:29','m','n:9001',4,'제조',6,1],['12:35','o','10001237',1,'특수',null,1]], gap: 60, min: 10 } : rt());
  return { ok: false, msg: '시험' }; }

w.fetch = async (u, o) => { const b = JSON.parse((o && o.body) || '{}').req || {}; const t = JSON.stringify(srv(b)); return { ok: true, status: 200, text: async () => t, json: async () => JSON.parse(t) }; };
const RD = w.Date, T0 = +new RD(today + 'T14:00:00'); w.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(T0); } static now() { return T0; } };
const mem = new Map([['tk','x'],['lastView','dash']]), fake = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); }, clear() { mem.clear(); }, key: i => [...mem.keys()][i] || null, get length() { return mem.size; } };
for (const n of ['localStorage','sessionStorage']) Object.defineProperty(w, n, { configurable: true, value: fake });
})(window);
