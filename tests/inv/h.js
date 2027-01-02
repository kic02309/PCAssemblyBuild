// 가짜 컴퓨존 목록/상세 화면으로 cz_inv.js 음성 재고조사 흐름 시험 (실제 컴퓨존에 저장 안 함)
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const SRC = fs.readFileSync(process.argv[2] || require('path').join(__dirname, '..', '..', 'cz_inv.js'), 'utf8');
const ORG = 'https://m.test.local/s_manager/';
const P = [ // code, area, stock, name
  ['1000001','K-25',5,'테스트 메모리 DDR5 16G'], ['1000002','K-2',3,'테스트 SSD 500G'], ['1000003','B-3',7,'테스트 파워 600W'],
  ['1000004','D-3',4,'테스트 쿨러 A'], ['1000005','C-17',3,'아이웍스3-3181 (14400/5060)'], ['1000006','C-17',7,'i51716M (14400/4060)'],
  ['1000007','Z-1',10,'테스트 케이스 B'], ['1000008','P-10',0,'테스트 팬 C']];
const TAB = process.env.TAB || 'parts', IDS = TAB === 'parts' ? ['ea_defect','ea_UnCollected','ea_Collected','ea_RealStock'] : ['ea_complete','ea_parts','ea_defect'];
let DB = {}; P.forEach(p => { DB[p[0]] = {}; IDS.forEach(k => DB[p[0]][k] = 0); });
let LS = {}, SS = {}, nav = null, saves = [], failNext = '', wrongDetail = null;
function page(kind, code) {
  const vc = new VirtualConsole(); vc.on('jsdomError', e => { if (/navigation/i.test(e.message)) nav = nav || 'list'; else console.log('JSDOMERR', e.message.slice(0, 200)); });
  vc.on('error', e => console.log('PAGEERR', e)); 
  let html;
  if (kind === 'list') {
    const rows = P.map(p => { const d = DB[p[0]], real = d.ea_RealStock + d.ea_defect + d.ea_UnCollected; return `<tr><td>${p[1]}</td><td>${p[0]}</td><td>${p[3]}</td><td>${p[2]}</td><td>${real}</td><td>${real ? real - p[2] : 0}</td><td><a href="javascript:exec_stock('${p[0]}','${p[0].slice(-2)}')">입력</a></td></tr>`; }).join('');
    html = `<form name="Product_form"><input type="hidden" name="onTab" value="tab_${TAB}"><input type="hidden" name="OriginCustomerNo" value="34097"></form><table><tr><th>구역</th><th>상품코드</th><th>상품명</th><th>재고</th><th>실사</th><th>차이</th><th>입력</th></tr>${rows}</table>`;
  } else {
    const p = P.find(x => x[0] === code), d = DB[code], shown = wrongDetail || p;
    html = `<table><tr><td>상품코드</td><td>${shown[0]}</td></tr><tr><td>상품명</td><td>${shown[3]}</td></tr><tr><td>구역</td><td>${shown[1]}</td></tr><tr><td>재고수량</td><td>${shown[2]}</td></tr></table><form name="Product_form"><input type="hidden" name="ProductNo" value="${shown[0]}">` +
      IDS.map(k => `<input type="text" id="${k}" value="${d[k]}">`).join('') + `</form><button onclick="saveAssemble(${shown[0]})">저장</button>`;
  }
  const url = ORG + (kind === 'list' ? 'assemble_inventory_list.htm?onTab=tab_parts' : 'assemble_inventory_detail.htm?p=' + code);
  const dom = new JSDOM('<!doctype html><html><body>' + html + '</body></html>', { url, runScripts: 'outside-only', virtualConsole: vc, pretendToBeVisual: true });
  const w = dom.window;
  for (const k in LS) w.localStorage.setItem(k, LS[k]); for (const k in SS) w.sessionStorage.setItem(k, SS[k]);
  const F0 = w.document.forms[0]; Object.defineProperty(w.document, 'Product_form', { value: F0, configurable: true });
  [...F0.elements].forEach(el => { if (el.name && !(el.name in F0)) Object.defineProperty(F0, el.name, { value: el }); });
  w.exec_stock = (c, n) => { nav = 'detail:' + c; };
  w.resultSum = () => {}; w.Element.prototype.scrollIntoView = function () {};
  const H = [];
  w.jQuery = (x) => ({ ajaxComplete: fn => H.push(fn) });
  w.saveAssemble = () => {};
  if (kind === 'detail') w.document.querySelector('button').addEventListener('click', () => {
    setTimeout(() => {
      const vals = {}; IDS.forEach(k => vals[k] = +w.document.getElementById(k).value);
      if (failNext) { const f = failNext; failNext = ''; H.forEach(fn => fn({}, { status: f === 'net' ? 0 : 200, responseText: 'fail' }, { url: 'assemble_function.php' })); return; }
      DB[w.document.Product_form.ProductNo.value] = vals; saves.push([w.document.Product_form.ProductNo.value, vals]);
      H.forEach(fn => fn({}, { status: 200, responseText: 'success' }, { url: 'assemble_function.php' }));
    }, 50);
  });
  w.__pcabInvApp = 1;
  if (TAB === 'parts') w.__pcabInvSrv = { d: '2027-01-02', rows: [['1000007', 'Z-1', 2]], bad: { d: '2027-01-02', rows: [['1000002', 'K-2', 1]] } };
  w.AudioContext = function () { return { state: 'running', currentTime: 0, resume() {}, createOscillator() { return { frequency: {}, connect() {}, start() {}, stop() {} }; }, createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }, destination: {} }; };
  w.eval(SRC);
  return { w, keep() { LS = {}; SS = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); LS[k] = w.localStorage.getItem(k); } for (let i = 0; i < w.sessionStorage.length; i++) { const k = w.sessionStorage.key(i); SS[k] = w.sessionStorage.getItem(k); } } };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const root = w => w.document.getElementById('pcab-inv').shadowRoot;
const $ = (w, s) => root(w).querySelector(s);
async function say(w, t, how) { const i = $(w, '.vin'); if (how === 'comp') { i.dispatchEvent(new w.Event('compositionstart')); i.value = t.slice(0, 3); i.dispatchEvent(new w.Event('input')); await sleep(100); i.value = t; i.dispatchEvent(new w.Event('input')); await sleep(300); i.dispatchEvent(new w.Event('compositionend')); await sleep(1400); } else { i.value = t; i.dispatchEvent(new w.Event('input')); await sleep(1300); } }
function lastAi(w) { const m = root(w).querySelectorAll('.vm.a'); return m.length ? m[m.length - 1].textContent : ''; }
function E(w) { return JSON.parse(w.localStorage.getItem('pcabInvVoice') || '{}')[TAB]?.E || {}; }
module.exports = { page, sleep, root, $, say, lastAi, E, get nav() { return nav; }, set nav(v) { nav = v; }, get DB() { return DB; }, get saves() { return saves; }, set failNext(v) { failNext = v; }, set wrongDetail(v) { wrongDetail = v; }, get LS() { return LS; }, set SS(v) { SS = v; }, P };
