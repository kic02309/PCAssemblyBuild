  // ───────── v30.90 : 조립 검수 (휴대폰) — 주문서 사진은 글자 읽는 데만 쓰고 저장하지 않음 ─────────
  const canQc = () => !!(S.me && ((!isRO() && (S.me.role === '매니저' || S.me.role === '관리자')) || S.mpv === 'qc'));   // v33.18 : 2차 검수 = 매니저 이상
  const QC_ROWS = [['cpu', 'CPU'], ['mb', '메인보드'], ['mem', '메모리'], ['ssd', '저장장치']];
  function qcTess() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = (window.__TESS && window.__TESS.js) || 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js'; sc.onload = ok; sc.onerror = () => no(new Error('글자 인식 도구를 불러오지 못했습니다 (인터넷 연결 확인)')); document.head.appendChild(sc); });
  }
  async function qcPrep(file) {            // 흑백 · 확대 · 대비 → 글자가 잘 읽히게
    const img = await createImageBitmap(file), sc = Math.min(2, 2600 / img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const v = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) > 140 ? 255 : 0; p[i] = p[i + 1] = p[i + 2] = v; }
    g.putImageData(d, 0, 0); return c;
  }
  // v30.98 : 제조사 이름 맞추기 — 글자가 조금 틀려도 가장 가까운 제조사로 (예: MIE → MSI)
  const QC_BRANDS = ['AMD', 'Intel', 'ASUS', 'ASRock', 'MSI', 'GIGABYTE', 'BIOSTAR', 'NZXT', 'Samsung', 'SK hynix', 'Micron', 'Crucial', 'PATRIOT', 'TeamGroup', 'G.SKILL', 'Kingston', 'ADATA', 'XPG', 'Corsair', 'KLEVV', 'ESSENCORE', 'TWINMOS', 'GeIL', 'Netac', 'KIOXIA', 'WD', 'Western Digital', 'SanDisk', 'Seagate', 'Lexar', 'Solidigm', 'Hanmi', 'Hikvision', 'Transcend', 'PNY', 'ZOTAC', 'GALAX', 'PALIT', 'INNO3D', 'EMTEK', 'MANLI', 'Sapphire', 'PowerColor', 'XFX', 'ASL', 'Seasonic', 'Antec', 'Thermaltake', 'Cooler Master', 'DeepCool', 'Lian Li', 'Fractal', 'be quiet!', 'Arctic', 'Noctua', '3RSYS', 'DAVEN', 'ABKO', 'Micronics', 'SuperFlower'];
  const qcLev = (a, b) => { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
  function qcBrand(x) {
    const k = String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (k.length < 2) return '';
    let best = '', bd = 99;
    QC_BRANDS.forEach(b => { const kb = b.toUpperCase().replace(/[^A-Z0-9]/g, ''), dd = qcLev(k, kb); if (dd < bd) { bd = dd; best = b; } });
    const lim = k.length <= 3 ? 2 : Math.ceil(k.length / 3);
    return bd === 0 || (bd <= lim && best[0].toUpperCase() === k[0]) ? best : '';
  }
  const QC_MBW = /^(PRO(-[A-Z0-9]+)?|PRIME|TUF|GAMING|WIFI\d?|WiFi\d?|PLUS|AORUS|ELITE|EDGE|TOMAHAWK|MORTAR|STEEL|LEGEND|LIGHTNING|RIPTIDE|ROG|STRIX|MAX|AX|DS3H|UD|EAGLE|ICE|AERO|MASTER|STEALTH|CARBON|HERO|APEX|DARK|TOMAHAWK)$/;
  // v31.16 : 실제 주문서 맞춤 — 한글 제조사 이름 · 제품명으로 제조사 추정 · 숫자 사이 o→0 · 줄 넘어간 용량(1T / B]) · 앞 군더더기(5.)
  const QC_KO = [[/에센코어|에센 코어/g, 'ESSENCORE'], [/키오시아/g, 'KIOXIA'], [/대원씨티에스/g, ''], [/삼성전자|삼성/g, 'Samsung'], [/마이크론/g, 'Micron'], [/크루셜/g, 'Crucial'], [/팀그룹/g, 'TeamGroup'], [/지스킬|지.스킬/g, 'G.SKILL'], [/킹스톤/g, 'Kingston'], [/웨스턴\s?디지털/g, 'WD'], [/씨게이트/g, 'Seagate'], [/샌디스크/g, 'SanDisk'], [/렉사/g, 'Lexar'], [/솔리다임/g, 'Solidigm'], [/하이닉스|SK\s?하이닉스/g, 'SK hynix'], [/패트리어트|패트리엇/g, 'PATRIOT'], [/커세어/g, 'Corsair'], [/트윈모스/g, 'TWINMOS'], [/게일/g, 'GeIL'], [/넷악|넷탁/g, 'Netac'], [/인텔/g, 'Intel'], [/에이엠디/g, 'AMD'], [/기가바이트/g, 'GIGABYTE'], [/애즈락|에즈락/g, 'ASRock'], [/에이수스|아수스/g, 'ASUS'], [/바이오스타/g, 'BIOSTAR'], [/앱코/g, 'ABKO'], [/마이크로닉스/g, 'Micronics'], [/다크플래쉬/g, 'darkFlash'], [/한미마이크로닉스/g, 'Micronics']];
  const QC_BYNAME = [[/\bKC\d{4}|\bNV[123]\b|FURY|\bA2000|RENEGADE/i, 'Kingston'], [/KLEVV|CRAS\b|\bGENUINE\b/i, 'ESSENCORE'], [/\bSN\d{3,4}|WD_?BLACK|WD\s?BLUE|WD\s?GREEN/i, 'WD'], [/\b9[0-9]0\s?(PRO|EVO)|\b9100\b|\bPM9|MAGICIAN/i, 'Samsung'], [/\bP3\s?PLUS|\bP3\b|\bP5\b|\bT500|\bT700|\bT705/i, 'Crucial'], [/OPTIMUS|ULTRA\s?PLUS|SANDISK/i, 'SanDisk'], [/\bMP600|\bMP700|VENGEANCE|DOMINATOR/i, 'Corsair'], [/TRIDENT|RIPJAWS|FLARE\s?X/i, 'G.SKILL'], [/T-?FORCE|\bDELTA\b|XTREEM|\bMP44|\bG70|\bG50/i, 'TeamGroup'], [/\bVIPER|\bSIGNATURE|\bP300|\bP400/i, 'PATRIOT'], [/\bROG\b|\bTUF\b|\bPRIME\b|\bPROART/i, 'ASUS'], [/\bMAG\b|\bMPG\b|\bMEG\b|TOMAHAWK|박격포|MORTAR|\bPRO\s?[ABZ]\d{3}/i, 'MSI'], [/AORUS|\bEAGLE\b|GAMING\s?X\b|\bAERO\b/i, 'GIGABYTE'], [/STEEL\s?LEGEND|PHANTOM|\bPRO\s?RS|RIPTIDE|\bLIVEMIXER/i, 'ASRock'], [/RYZEN|라이젠|\bX3D\b|\d{4}X3D|\bTHREADRIPPER/i, 'AMD'], [/\bCORE\s?(I\d|ULTRA)|\bI[3579]-\d{4,5}|ULTRA\s?[3579]\s?\d{3}|코어\s?(i|울트라)/i, 'Intel']];
  const qcFixTok = w => /\d/.test(w) && /^[A-Za-z0-9oO.+\-]{3,}$/.test(w) ? w.replace(/(?<=\d)[oO]|[oO](?=\d)/g, '0').replace(/[oO](?=0)|(?<=0)[oO]/g, '0').toUpperCase().replace(/NVME/, 'NVMe').replace(/^I([3579]-)/, 'i$1') : w;
  function qcGuess(o, t) { if (!o || o.brand) return; for (const [re, b] of QC_BYNAME) if (re.test(t)) { o.brand = b; return; } }
  // ───────── v31.36 : 제품코드 목록 (CPU · 메모리 · SSD) — 주문서 줄 끝 7자리 코드로 정확한 이름 ─────────
  let QCP = null, QCP6 = null, QCPF = null, QCPP = null, QCX = new Map();   // v33.60 : QCX = 메인보드 · 그래픽카드 (부품 읽기 표 QCP 와 따로 — 기존 읽기 규칙에 영향 없음)
  function qcpSet(rows) { QCP = new Map(); QCP6 = new Map(); QCPF = new Map(); QCX = new Map(); (rows || []).forEach(r => { if (r.k === 'mb' || r.k === 'vga') { QCX.set(r.c, r); return; } QCP.set(r.c, r); const s = r.c.slice(-6); QCP6.set(s, QCP6.has(s) ? null : r); const f = r.c.slice(0, 6); QCPF.set(f, QCPF.has(f) ? null : r); }); }
  const qcp6 = x => { const a = QCP6 && QCP6.get(x), b = QCPF && QCPF.get(x); return a && b && a !== b ? null : a || b || null; };   // v32.09 : 6자리 = 앞 1 빠짐 또는 끝자리 빠짐 · 둘 다 다른 코드면 버림
  // v32.21 : 본체 모델 목록 (추천 · 웍스 · 프리미엄) — 세트 코드 → 모델명 (참고 표시용)
  let QSET = null, QSET6 = null;
  function qsetSet(rows) { QSET = new Map(); QSET6 = new Map(); (rows || []).forEach(([c, k, m]) => { const o = { c, k, m }; QSET.set(c, o); const t = c.slice(-6); QSET6.set(t, QSET6.has(t) ? null : o); }); }
  function qsetLoad() {
    if (!QSET) { try { const c = JSON.parse(localStorage.getItem('qcSets') || 'null'); if (c) qsetSet(c); } catch (e) { } }
    return api('qc', { op: 'sets' }).then(r => { qsetSet(r.rows || []); try { localStorage.setItem('qcSets', JSON.stringify(r.rows || [])); } catch (e) { } return r; }).catch(() => null);
  }
  function qsetAll(txt) { const out = []; if (!QSET || !QSET.size) return out; for (const x of (String(txt || '').match(/(?<!\d)\d{6,7}(?!\d)/g) || [])) { const o = x.length === 7 ? QSET.get(x) : QSET6.get(x); if (o && !out.includes(o)) out.push(o); } return out; }   // v33.47 : 주문서에 보이는 본체(세트) 모두
  function qsetFind(txt) { if (!QSET || !QSET.size) return null; for (const x of (String(txt || '').match(/(?<!\d)\d{6,7}(?!\d)/g) || [])) { const o = x.length === 7 ? QSET.get(x) : QSET6.get(x); if (o) return o; } return null; }
  const qsetShort = o => { const m = String(o.m || ''), p = m.match(/\((.*)\)/), a = m.match(/PC_([A-Za-z]?\d+\w*)/) || m.match(/(아이웍스\s?[\dA-Z]-\d+)/); return a ? a[1] + (p ? ' (' + p[1] + ')' : '') : m.replace(/^(게이밍|사무용)\s*/, ''); };
  const qsetCpu = o => { const m = String(o.m || '').match(/\(([^/)]+)\//); return m ? m[1].trim() : ''; };
  function qcpLoad(force) {
    if (!QSET || force) qsetLoad();
    if (QCPP && !force) return QCPP;
    if (!QCP) { try { const c = JSON.parse(localStorage.getItem('qcParts') || 'null'); if (c && c.rows) qcpSet(c.rows); } catch (e) { } }
    let ver = ''; try { ver = (JSON.parse(localStorage.getItem('qcParts') || 'null') || {}).ver || ''; } catch (e) { }
    QCPP = api('qc', { op: 'parts', ver: QCP ? ver : '' }).then(r => { if (r.same) return QCP; qcpSet(r.rows || []); try { localStorage.setItem('qcParts', JSON.stringify({ ver: r.ver, rows: r.rows || [] })); } catch (e) { } return QCP; }).catch(() => QCP);
    return QCPP;
  }
  const QCP_KW = { cpu: /\[\s*CPU\s*\]|라이젠|ryzen|코어\s?i\d|core\s?i\d|ultra\s?\d|애슬론|EPYC|\[(AMD|INTEL)\]/i, mem: /메모리|DDR\s?[345]|PC[345]\s?-|\[RAM\]/i, ssd: /\[\s*SSD\s*\]|NVMe|NYMe|M\.2|SSD/i, hdd: /HDD|하드|\[\s*HDD\s*\]|7200\s?RPM|5400\s?RPM|IRONWOLF|BarraCuda|WD\s?(BLUE|PURPLE|RED)/i };
  function qcpFind(t) {   // 줄 안의 6~8자리 숫자 → 목록 코드 · 그대로 맞으면 바로 · 잘림/숫자 1개 틀림은 줄 안에 그 분류 글자가 있을 때만 (v31.43)
    if (!QCP || !QCP.size) return null;
    const s = String(t || ''), T = s.match(/(?<!\d)\d{6,8}(?!\d)/g) || [], ok = r => r && QCP_KW[r.k] && QCP_KW[r.k].test(s) ? r : null;
    for (const x of T) { if (QCP.has(x)) return QCP.get(x); }
    for (const x of T) {
      if (x.length === 8) { for (const y of [x.slice(0, 7), x.slice(1)]) if (ok(QCP.get(y))) return QCP.get(y); }
      if (x.length === 6 && ok(qcp6(x))) return qcp6(x);
      if (x.length === 7) { let hit = null, n = 0; QCP.forEach((r, c) => { if (c.length !== 7) return; let d = 0; for (let i = 0; i < 7 && d < 2; i++) if (c[i] !== x[i]) d++; if (d === 1 && ok(r)) { hit = r; n++; } }); if (n === 1) return hit; }
    }
    return null;
  }
  const qcpCap = r => {   // 목록 이름 안 [16GB] · [1TB] · 2개 세트 [32GB (16GB*2)]
    const s = String(r.n || ''), u = x => x.toUpperCase().replace(/^([GT])$/, '$1B');
    const k = s.match(/(\d{1,4})\s?(GB?|TB?)\s*\(\s*(\d{1,3})\s?(GB?)\s*[*xX×]\s*(\d)\s*\)/i); if (k) return `${k[1]}${u(k[2])} (${k[3]}GB×${k[5]})`;
    const m = s.match(/\[\s*(\d{1,4})\s?(GB?|TB?)\s*\]/i) || s.match(/(?:^|[\s\[])(\d{1,4})\s?(GB|TB)(?=[\s\]\)]|$)/i); return m ? m[1] + u(m[2]) : ''; };
  const qcpBr = r => { const m = String(r.n || '').match(/^\s*\[([^\]]{1,20})\]/); return m && !/병행|정품|벌크/.test(m[1]) ? m[1].trim() : ''; };
  const QCP_BRN = { INTEL: 'Intel', 'WESTERN DIGITAL': 'WD', 'SK HYNIX': 'SK하이닉스', 'TEAM GROUP': 'TeamGroup', 'SAMSUNG': '삼성전자' };
  function qcpBrand(r) {   // v31.42 : 제조사 = 목록 이름 맨 앞 [ ] (없으면 이름 첫 한글 · CPU는 AMD/Intel)
    let b = qcpBr(r); if (b) b = QCP_BRN[b.toUpperCase()] || b;
    if (!b && r.k === 'cpu') b = /라이젠|애슬론|EPYC|ryzen/i.test(r.n) ? 'AMD' : /코어|인텔|core|ultra/i.test(r.n) ? 'Intel' : '';
    if (!b) { const w = String(r.n || '').replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/)[0] || ''; if (/^[가-힣A-Za-z]{2,}$/.test(w) && /[가-힣]/.test(w) && !/노트북/.test(w)) b = w; }
    return b;
  }
  function qcpShort(r) {   // 목록 이름 → 짧은 모델명 (제조사 빼고)
    const nm = String(r.n || '').split('|')[0].replace(/★[^★]*★/g, ' ').replace(/\[[^\]]*\]/g, ' ').replace(/▶[^◀]*◀/g, ' ').split('(')[0].replace(/\s+/g, ' ').trim(), b = (qcpBrand(r) || '').toUpperCase();
    const W = nm.split(' ').filter((w, i) => !(i === 0 && /[가-힣]/.test(w) && !/\d/.test(w)) && w.toUpperCase() !== b);   // 앞 한글 제조사 (삼성 · 에센코어 …) 빼기
    if (r.k === 'cpu') { const out = []; W.forEach((w, i) => { if (/[가-힣]/.test(w)) return; if (/^\d$/.test(w) && W[i - 1] !== 'Ultra') return; out.push(w); }); return out.slice(0, 4).join(' ') || nm; }
    if (r.k === 'mem') { const ddr = (nm.match(/DDR\d/i) || [''])[0].toUpperCase(), pc = nm.match(/PC\d-(\d{5})|DDR\d-(\d{5})/i), sp = pc ? Math.round(+(pc[1] || pc[2]) / 8) : ''; const key = W.find(w => /^[A-Z][A-Za-z\-]{2,}$/.test(w) && !/^(DDR\d|PC\d|CL\d+)$/i.test(w) && w.toUpperCase() !== b) || ''; return [key, ddr + (sp ? '-' + sp : '')].filter(Boolean).join(' '); }
    const i = W.findIndex(w => /^M\.2$|^NVMe$|^SATA/i.test(w)); return (i > 0 ? W.slice(0, i) : W.slice(0, 3)).filter(w => !/[가-힣]/.test(w) && !/^HDD$|^\d+(GB|TB)$/i.test(w)).join(' ');
  }
  function qcpObj(r, t, br) {
    const cp = (() => { const s = String(t || '').replace(/(\d)\s*([GT])\s+B\b/gi, '$1$2B'); const m = s.match(/(?:^|[^\d])(\d{1,4})\s?(GB|TB)/i); return m ? (m[1] + m[2]).toUpperCase() : ''; })();
    const n = String(r.n || ''), tag = r.k === 'cpu' ? (/정품\s*박스|\[박스\]|박스\s*\(/.test(n) ? '정품박스' : /정품\s*벌크/.test(n) ? '정품벌크' : /멀티팩/.test(n) ? '멀티팩' : /벌크/.test(n) ? (/병행/.test(n) ? '병행 벌크' : '벌크') : /병행/.test(n) ? '병행' : /대리점\s*정품|정품/.test(n) ? '정품' : '') : (r.k === 'ssd' || r.k === 'hdd') && /방열판/.test(n) ? '방열판' : '';   // v31.57 : CPU 포장 · SSD 방열판
    return { brand: qcpBrand(r) || br || '', name: qcpShort(r), cap: r.k === 'cpu' ? '' : (qcpCap(r) || cp), n: 1, code: r.c, byCode: true, tag };
  }
  // v31.55 : OS · 안정화 표시 (코드 먼저 · 안 읽히면 글자)
  const QC_TAG = { os: ['844013', '1186025', '843186', '209219'], st: ['1222544', '1348051'] };
  function qcTags(text) {
    const s = String(text || ''), has = L => L.some(c => new RegExp('(?<!\\d)' + c + '(?!\\d)').test(s));
    const del = /(?:O\s?\/?\s?S|운영체제|윈도우)\s*삭제/i.test(s);   // v32.42 : 안정화 + O/S 삭제 (코드는 월요일 추가)
    return { os: !del && (has(QC_TAG.os) || /운영체제|Windows\s?1[01]|윈도우|★\s?OS\b/i.test(s)), st: del || has(QC_TAG.st) || /안정화/.test(s), osdel: del };
  }
  // v31.54 : 주문서 오른쪽 코드 칸만 읽기 — 코드 순서 · 반복 횟수로 부품 · 수량 · 변경 (전체 글자 읽기보다 2~3배 빠름)
  function qcStripParse(text) {
    if (!QCP || !QCP.size) return null; text = q1OcrNum(text);
    const occ = [];   // 위에서 아래 순서
    const LL = String(text || '').split('\n');
    LL.forEach((ln, i) => { if (/[\[【(]\s*\d{6,7}/.test(ln) && !/\d{6,7}\s*$/.test(ln.replace(/[\]】)\s]+$/, ''))) return; for (const x of (ln.match(/(?<!\d)\d{6,7}(?!\d)/g) || [])) { if (new RegExp('[\\[【(]\\s*' + x).test(ln)) continue; const r = QCP.get(x) || (x.length === 6 && QCP_KW.ssd.test(LL.slice(Math.max(0, i - 2), i + 2).join(' ')) + QCP_KW.mem.test(LL.slice(Math.max(0, i - 2), i + 2).join(' ')) + QCP_KW.hdd.test(LL.slice(Math.max(0, i - 2), i + 2).join(' ')) + QCP_KW.cpu.test(LL.slice(Math.max(0, i - 2), i + 2).join(' ')) > 0 ? qcp6(x) : null); if (r) occ.push(Object.assign({ ex: /추가\s*장착|장착\s*◀/.test(LL.slice(Math.max(0, i - 2), i + 3).join(' ')) }, r)); } });   // v31.58 : 근처에 '추가 장착'
    const out = { tags: qcTags(text) };
    ['cpu', 'mem', 'ssd', 'hdd'].forEach(k => {
      const O = occ.filter(r => r.k === k); if (!O.length) return;
      if (k === 'cpu') { out.cpu = qcpObj(O[0], ''); return; }
      const U = [...new Set(O.map(r => r.c))], cnt = c => O.filter(r => r.c === c).length;
      const top = U.length > 1 ? O[O.length - 1] : O[0], n = cnt(top.c), o = qcpObj(top, ''); o.n = n;
      if (U.length > 1) { const gone = U.filter(c => c !== top.c).map(c => { const r = QCP.get(c); return [qcpBrand(r), qcpShort(r), qcpCap(r)].filter(Boolean).join(' '); }); o.chg = '변경된 부품 · 빠짐 ' + gone.join(', '); o.n = Math.max(1, n); }
      else if (n > 1) o.chg = `추가 +${n - 1} (총 ${n}개)`;
      else if (k === 'hdd') o.chg = '추가 장착 (새 부품)';   // v31.58 : 조립 PC 기본 구성에 HDD는 거의 없음 → HDD가 보이면 추가 장착
      out[k] = o;
    });
    return out;
  }
  async function qcStripRead(src) {   // 사진 오른쪽 45%만 잘라 읽기
    let img = src; if (src instanceof Blob) img = await createImageBitmap(src);
    const W = img.width, H = img.height, fx = 0.55, sc = Math.min(1, 2400 / H), c = document.createElement('canvas');
    c.width = Math.round(W * (1 - fx) * sc); c.height = Math.round(H * sc); c.getContext('2d').drawImage(img, W * fx, 0, W * (1 - fx), H, 0, 0, c.width, c.height);
    return qcPaddle(c);
  }
  const qcNewLn = l => /^\s*(?:\d{1,2}\s*[.,]\s*)?(?:\S{1,2}\s*)?-?\s*\d{1,2}\s*(?:개|7H|7ㅐ)\s*[\[【(]/.test(String(l || '')) || /^\s*C\s+-?\d+\s*개|표준거래|운송료/.test(String(l || ''));   // v36.26 : 새 부품 줄 시작 (N. ⓟ 1개 [ · 1개 [ · C 1개)
  function qcCodeAdjust(L, PKG, out) {   // 메모리 · SSD · HDD : 같은 코드가 몇 번 · 어느 줄이 ⓟ(세트 코드 · [0] · 추가 장착)인지 보고 수량 · 변경을 다시 계산
    const occ = new Map();   // code → { r, base, add, rem, ctx }
    let bodyN = 1; for (let i = 0; i < Math.min(L.length, 14); i++) { const bm = String(L[i]).match(/품\s*([1-9]\d?)\s*(?:개|7H|7ㅐ)/); if (bm) { bodyN = +bm[1]; break; } }   // v32.85 : 본체 여러 대 — 품 3개
    PKG = new Set(PKG); L.forEach(ln => { if (/조립\s?PC|PC_[A-Za-z]?\d|_[RIi]\d{3}|아이웍스|추천|품\s?1\s?개/i.test(ln)) (ln.match(/(?<!\d)\d{6,7}(?!\d)/g) || []).forEach(c => { if (!QCP.has(c)) PKG.add(c.slice(-6)); }); });   // 세트(PC) 코드 = 묶음 줄의 코드
    L.forEach((ln, i) => { (ln.match(/[\[【(]\s*\d{7,8}/g) || []).forEach(m => { const c = m.replace(/\D/g, '').slice(0, 7); if (!QCP.has(c)) PKG.add(c.slice(-6)); }); if (i < 8 && /^\s*1\s*[.,]/.test(ln)) (ln.match(/(?<!\d)\d{7}(?!\d)/g) || []).forEach(c => { if (!QCP.has(c)) PKG.add(c.slice(-6)); }); });   // v31.50 : [1380862] 괄호 속 세트 코드 · 1번 줄 코드
    L.forEach((ln, i) => {
      for (let x of (ln.match(/(?<!\d)\d{6,7}(?!\d)/g) || [])) {
        let r = QCP.get(x);
        if (!r && x.length === 7) { let h = null, n = 0; QCP.forEach((q, c) => { if (c.length !== 7 || q.k === 'cpu' || !QCP_KW[q.k].test(ln)) return; let d = 0; for (let j = 0; j < 7 && d < 2; j++) if (c[j] !== x[j]) d++; if (d === 1) { h = q; n++; } }); if (n === 1) r = h; }   // 숫자 1개 틀림 (그 줄에 분류 글자가 있을 때만)
        if (!r || r.k === 'cpu') continue; x = r.c;
        if (new RegExp('[\\[【(]\\s*' + x).test(ln)) continue;   // [1338353] 처럼 괄호 안 = 안내 문구 속 코드
        const ctx = [qcNewLn(ln) ? '' : (L[i - 1] || ''), ln, qcNewLn(L[i + 1] || '') ? '' : (L[i + 1] || '')].join(' ');   // v36.26 : 앞 · 뒤 줄은 같은 부품 줄일 때만 (다음 ⓟ 운영체제 줄의 세트 코드 · 추가 장착이 위 SSD에 붙던 것)
        const isRef = /[\[【(]\s*0\s*[\]】)]/.test(ctx) || /추가\s*장착/.test(ctx) || [...PKG].some(c => c && ctx.replace(x, ' ').includes(c));
        const pl = (L[i - 1] || '') + ' ' + ln, nm = pl.match(/(?:^|[^\d\w])[-−–~—]\s*([1-9]\d?)\s*[개7]/), neg = !!nm;   // v32.86 : -6개 도 빠지는 줄
        const qm = ln.match(/(?:^|[^\d-])([1-9]\d?)\s*(?:개|7H|7ㅐ)/) || (L[i - 1] || '').match(/(?:^|[^\d-])([1-9]\d?)\s*(?:개|7H|7ㅐ)\s*$/), qh = qm ? +qm[1] : 0;   // 이 줄 수량 (ⓟ 줄 = 본체 전체 합계)
        const o = occ.get(x) || { r, base: 0, add: 0, rem: 0, ctx: ln + ' ' + (L[i + 1] || '') }; occ.set(x, o);
        if (isRef) { if (neg) { o.rem++; o.remQty = (o.remQty || 0) + +nm[1]; } else { o.add++; if (qh) o.addQty = (o.addQty || 0) + qh; } if (/추가\s*장착/.test(ctx)) o.extra = 1; } else { o.base++; if (!o.baseQty && qh && qh < 10) o.baseQty = qh; }
      }
    });
    ['mem', 'ssd', 'hdd'].forEach(k => {
      const C = [...occ.values()].filter(o => o.r.k === k); if (!C.some(o => o.add || o.rem)) return;
      if (C.some(o => o.add && !o.base)) C.forEach(o => { if (o.base && o.add) { o.rem += o.add; o.remQty = (o.remQty || 0) + (o.addQty || 0); o.add = 0; o.addQty = 0; } });
      let bN = bodyN; if (bN <= 1) { const z = C.find(z => z.base && z.baseQty && z.remQty && z.remQty % z.baseQty === 0 && z.remQty / z.baseQty > 1); if (z) bN = z.remQty / z.baseQty; }   // 품 N개를 못 읽으면 : 빠지는 수량 ÷ 원래 1대당 수량
      const per = q => !q ? 0 : bN > 1 && q % bN === 0 ? q / bN : bN > 1 ? 0 : q;   // 본체 전체 합계 → 1대당   // v31.50 : 새 부품이 ⓟ로 들어오면, 원래 부품의 ⓟ 줄은 빠지는 줄(-1 취소선이 안 읽혀도)
      const net = o => Math.max(0, Math.max(o.base, 1) * (o.base ? 1 : 0) + o.add - o.rem);
      const live = C.filter(o => net(o) > 0).sort((a, b) => (b.add - a.add) || (net(b) - net(a))); if (!live.length) return;
      const top = live[0], n = net(top), cur = out[k], q = +((top.ctx.match(/(?:^|[^\d-])([1-9])\s*개/) || [])[1] || 1);
      const o = qcpObj(top.r, top.ctx); o.n = top.base && top.add ? n : Math.max(n, q > 1 ? q : 1);
      const rmP = top.add && !top.base ? C.find(z => z !== top && z.rem && z.baseQty > 0) : null, chgN = rmP && rmP.remQty && rmP.remQty % rmP.baseQty === 0 ? rmP.remQty / rmP.baseQty : 0;
      if (bodyN > 1 && chgN && chgN < bodyN) {   // v32.87 : 본체 일부만 변경 (예: 3대 중 1대) → 변경 사양 + 기본 사양 둘 다
        o.n = top.addQty && top.addQty % chgN === 0 ? top.addQty / chgN : rmP.baseQty;
        const a = qcpObj(rmP.r, rmP.ctx); a.n = rmP.baseQty; o.alt = a; o.part = { chg: chgN, base: bodyN - chgN };
      } else if (top.add && !top.base) {   // v32.85~86 : ⓟ 줄 수량은 본체 전체 합계(예: 6개 ÷ 3대 = 1대당 2개). 안 읽히면 빠지는 부품의 원래 1대당 수량
        let pb = per(top.addQty);
        if (!pb) { const rm = C.find(z => z !== top && z.rem && z.baseQty > 0); if (rm) pb = rm.baseQty; }
        if (pb > 0) o.n = pb;
      } else if (top.base && top.add && top.baseQty) { const pa = per(top.addQty) || top.add; o.n = top.baseQty + pa; }   // v32.86 : 같은 부품 추가 = 원래 1대당 수량 + 추가 1대당 수량
      const gone = C.filter(z => z !== top && z.rem && !net(z)).map(z => [qcpBrand(z.r), qcpShort(z.r), qcpCap(z.r)].filter(Boolean).join(' '));
      if (top.base && top.add) o.chg = `추가 +${o.n - (top.baseQty || top.base)} (총 ${o.n}개)`;
      else if (top.add) o.chg = (top.extra && !gone.length) || (k === 'hdd' && !C.some(z => z !== top && z.base)) ? '추가 장착 (새 부품)' : ['변경된 부품', gone.length ? '빠짐 ' + gone.join(', ') : ''].filter(Boolean).join(' · ');   // v36.26 : '추가 장착' 글자가 있어도 빠지는 부품이 있으면 교체   // v31.56 : 메모리 · SSD에 새 코드가 ⓟ로 오면 변경 (주문서에 '추가 장착'이 적힌 경우만 추가)   // v31.50 : 원래 없던 분류(HDD 등)에 새로 들어오면 추가
      if (!cur || !cur.byCode || cur.code !== o.code || (cur.n || 1) !== o.n || !!cur.chg !== !!o.chg || o.alt) out[k] = o;
      if (live.length > 1) out[k].extra = live.slice(1).map(z => qcpShort(z.r) + (net(z) > 1 ? ' ×' + net(z) : ''));
    });
  }
  const q1OcrNum = t => String(t || '').replace(/(?<![A-Za-z0-9가-힣])[0-9OoDIlBSZ]{6,9}(?![A-Za-z0-9가-힣])/g, m => { const d = m.replace(/\D/g, '').length; return d >= 5 && d < m.length ? m.replace(/[OoD]/g, '0').replace(/[Il]/g, '1').replace(/B/g, '8').replace(/S/g, '5').replace(/Z/g, '2') : m; });   // v36.77 : 코드 · 주문번호 속 글자 오인식 (O→0 · I/l→1 · B→8 · S→5 · Z→2) — 숫자 5개 이상인 6~9자리만
  function qcParse(text, noCode) {
    text = q1OcrNum(text);
    text = text.replace(/[【［〔]/g, '[').replace(/[】］〕]/g, ']').replace(/（/g, '(').replace(/）/g, ')').replace(/：/g, ':');   // v31.24 : 전각 괄호
    QC_KO.forEach(([re, en]) => { text = text.replace(re, en); });
    const raw0 = text;
    text = text.replace(/(\d)\s*([GT])\s*\]?\s*(\d{6,7})?\s*\n\s*(?:\d+\s*개\s*)?\[?\s*B\b/gi, '$1$2B $3');   // [1T ↵ B] → 1TB (줄 끝 코드는 남김)
    const L = text.split('\n').map(x => x.trim()).filter(Boolean), blocks = []; let cur = null;
    const START = /[\[(]?[^\])\[(\s]{1,14}[\])]+\s*[\[(][^\])\[(]{1,14}[\])]/, CONT = /^[^\[(]*[\[(]?\s*\d+\s?(W|GB|TB)\s*[\])]/i;
    const START2 = /\[(AMD|INTEL)\]|(?:CPU|메인보드|메모리|SSD|그래픽카드|쿨러|케이스|파워|조립비|운영체제|조립PC)\s*[\])]/i;   // v31.19 : 괄호가 깨져도 새 줄로
    for (const ln of L) { if (/표준거래|운송료|택배무료|적립금/.test(ln) || ((START.test(ln) || START2.test(ln)) && !CONT.test(ln))) { cur = [ln]; blocks.push(cur); } else if (cur && cur.length < 3) cur.push(ln); }   // v36.26 : 운송료 · 할인 줄은 따로 (마지막 ⓟ 줄에 붙어 통째로 빠지던 것)
    const isPkg = t => /조립\s?PC|PC_[A-Z]?\d|PICK|_R\d{3}/i.test(t);
    const PKG = new Set(); blocks.forEach(bl => { const t = bl.join(' '); if (isPkg(t)) { const c = (bl[0].match(/\d{6,7}/) || t.match(/\d{6,7}/) || [])[0]; if (c) PKG.add(c.slice(-6)); } });   // v31.22 : 세트 줄 자기 코드 1개만   // 세트(PC) 상품코드 (앞자리가 잘려도 뒤 6자리)
    const brandOf = t => { const L = (t.match(/[\[(]([A-Za-z][A-Za-z0-9 .&-]{1,14})[\])]/g) || []).map(x => x.slice(1, -1).trim()).filter(x => /^[A-Za-z]{2}/.test(x) && !/^(CPU|SSD|HDD)$/i.test(x) && !/GB|TB|\dW$/i.test(x)); for (const x of L) { const b = qcBrand(x); if (b) return b; } return ''; };
    const cap = t => { t = t.replace(/(\d)\s*([GT])\s+B\b/gi, '$1$2B'); { const h = t.match(/\[\s*(\d{1,4})\s*([GT])(?!B)/i); if (h && /\bB\s*\]/.test(t) && !/\d\s?[GT]B/i.test(t)) return (h[1] + h[2] + 'B').toUpperCase(); } const m = t.match(/(?:^|[^\d])(\d{1,4})\s?(GB|TB)/i); return m ? (m[1] + m[2]).toUpperCase() : ''; };
    const out = { order: (text.match(/\b2\d{7}\b/) || [''])[0] };
    // v31.17 : 사양변경 — ⓟ 줄 = 끝에 [세트 상품코드]가 붙은 줄 · -1개 = 빠짐 · 1개 = 추가/교체
    const items = [];
    for (const bl of blocks) {
      const t0 = bl.join(' ').replace(/\s+/g, ' ');
      if (isPkg(t0) || /표준거래|운송료|택배무료|적립금/.test(t0) || (/할인/.test(t0) && !/\[\s*(CPU|메모리|SSD|HDD|메인보드|그래픽카드)\s*\]|NVMe|DDR\s?[45]|HDD|라이젠|코어|Ultra/i.test(t0))) continue;   // v36.26 : '★8% 할인★' 같은 부품 이름은 살림
      const refm = t0.match(/\[\s*(\d[\d ]{5,9}\d)\s*\]/); let ref = refm && /^\d{6,7}$/.test(refm[1].replace(/\D/g, '')) ? refm[1].replace(/\D/g, '') : '';
      if (ref && !noCode && QCP && QCP.has(ref)) ref = '';   // v31.47 : [1347330]처럼 괄호 안에 읽힌 게 부품 자기 코드면 ⓟ(세트 코드) 아님
      let t = ref ? t0.replace(refm[0], ' ') : t0; if (!ref) for (const c of PKG) if (t0.includes(c)) { ref = c; t = t.split(c).join(' '); break; }   // ⓟ 줄 = 세트 상품코드가 같이 적힌 줄 (괄호가 깨져도)
      const neg = /(?:^|[^\d\w])[-−–~—]\s*1\s*[개7]/.test(t0);
      const qn = +((t0.match(/(?:^|[^\d-])([1-9])\s*개/) || [])[1] || 1);   // v31.22 : 2개 = 수량 2
      let code = (t.match(/(?:^|\s)\d{6,7}(?=\s|$)/g) || []).map(x => x.trim()).pop() || '';
      let k = '', o = null;
      const pc = noCode ? null : qcpFind(t);   // v31.36 : 제품코드 목록에 있는 코드면 분류 · 이름은 목록 그대로
      const br = brandOf(t), W = t.split(' ');
      const memX = /\bPC[45]\s?-+\s?\d{5}(?!\d)|(?<!\d)(17000|19200|21300|25600|28800|38400|41600|44800|48000|51200|54400)(?!\d)|CL\s?\d{2}(?!\d)|\[메모리\]|KLEVV|파인인포/i.test(t) && /\d{1,3}\s?GB/i.test(t);   // v31.24 : DDR 글자를 못 읽어도 메모리
      if (pc) { k = pc.k; o = qcpObj(pc, t, brandOf(t)); code = pc.c; }
      else if ((/DDR\s?[45]/i.test(t) || memX) && !/NVMe|M\.2\b|\[SS[DP]\]|RTX|GTX|RX\s?\d/i.test(t) && !(/\b[ABZHXW]\d{3}[ME]?\b/.test(t) && !/PC[45]-|\d\s?GB/i.test(t))) {
        const pc = t.match(/(?<!\d)()(17000|19200|21300|25600|28800|38400|41600|44800|48000|51200|54400)(?!\d)/) || t.match(/PC([45])\s?-+\s?(\d{5})(?!\d)/i), sp = pc ? Math.round(+pc[2] / 8) : ((t.match(/\((\d{4})\)?/) || [])[1] || '');
        const ddr = ((t.match(/DDR\s?[45]/i) || [''])[0].replace(/\s/g, '').toUpperCase()) || (pc && pc[1] ? 'DDR' + pc[1] : sp ? (+sp >= 4800 ? 'DDR5' : 'DDR4') : 'DDR');
        k = 'mem'; o = { brand: br, name: [ddr + (sp ? '-' + sp : ''), cap(t)].filter(Boolean).join(' '), cap: cap(t), n: 1 }; qcGuess(o, t);
      } else if (/NVMe|M\.2\b|\[SS[DP]\]|SATA/i.test(t)) {
        const i = W.findIndex(w => w.includes(br) && br), j = W.findIndex(w => /NVMe|SATA/i.test(w));
        k = 'ssd'; o = { brand: br, name: [W.slice(i + 1, j >= 0 ? j + 1 : i + 5).filter(w => /^[A-Za-z0-9.+\-]{2,}$/.test(w) && !/^\d+\.$|^\d{6,}$/.test(w)).map(qcFixTok).join(' '), cap(t)].filter(Boolean).join(' '), cap: cap(t), n: 1 }; qcGuess(o, t);
      } else if ((/\[c?pu\]|ryzen|라이젠|core\s?i\d|코어\s?i|ultra\s?\d|울트라/i.test(t) || /\[(AMD|Intel)\]/i.test(t) && /\b\d{4,5}(X3D|[A-Z]{0,2})\b/.test(t)) && !/RTX|DDR|CV-\d|^\S*\s*\[?쿨러|\/\s?\d{4}\s?Ti|PC\]/i.test(t)) {
        const m = t.match(/\bi[3579]-\d{4,5}[A-Z]{0,2}\b|Ultra\s?[3579]\s?\d{3}[A-Z]{0,2}|\b\d{4,5}X3D\b|\b\d{4,5}[A-Z]{0,2}\b(?!\s*[\d,])/i);
        k = 'cpu'; o = { brand: br, name: m ? qcFixTok(m[0]) : '' }; qcGuess(o, t);
      } else if (/\b[ABZHXW]\d{3}[ME]?\b/.test(t) && !/RTX|NVMe|PC[45]-|\d\s?GB/i.test(t)) {
        const i = W.findIndex(w => /^[ABZHXW]\d{3}[ME]?(-[A-Z0-9]{1,4})?$/.test(w)), name = [W[i]];
        for (let k = i + 1; k < W.length && name.length < 4; k++) { let w = W[k].replace(/^Gen[b5S]*5?$/, 'Gen5'); if (/^[A-Z0-9][A-Za-z0-9+\-]{1,11}$/.test(w) && (/\d|-/.test(w) || QC_MBW.test(w))) name.push(w); else break; }
        k = 'mb'; o = { brand: br, name: name.join(' ') }; qcGuess(o, t);
      }
      if (k) { if ((k === 'mem' || k === 'ssd' || k === 'hdd') && qn > 1 && !neg) o.n = qn; items.push({ k, o, ref, neg, code }); }
    }
    const lab = o => [o.brand, o.name].filter(Boolean).join(' ');
    ['cpu', 'mb', 'mem', 'ssd', 'hdd'].forEach(k => {
      const L = [], notes = [];
      items.filter(x => x.k === k && !x.ref).forEach(x => { if (x.o && x.o.byCode && L.some(z => z.code === x.code)) { x.ref = 'skip'; return; }   // v31.47 : 같은 제품코드가 두 번 읽힘 = 같은 줄 (변경 아님)
        if (k !== 'mem' && L.some(z => lab(z.o) === lab(x.o))) { x.ref = 'dup'; x.neg = true; return; } const y = L.find(z => x.code && z.code === x.code); if (y) y.o.n = (y.o.n || 1) + 1; else L.push({ code: x.code, o: x.o }); });
      const pr = items.filter(x => x.k === k && x.ref && x.ref !== 'skip' && !x.neg);   // -1개를 못 읽었어도 : 원래 부품과 같은 이름 + 다른 변경 부품이 있으면 = 빠지는 줄
      pr.forEach(x => { if (L.some(z => lab(z.o) === lab(x.o)) && pr.some(y => y !== x && lab(y.o) !== lab(x.o))) x.neg = true; });
      items.filter(x => x.k === k && x.ref && x.ref !== 'skip').forEach(x => {
        if (x.neg) { let j = L.findIndex(z => x.code && z.code === x.code); if (j < 0) j = L.findIndex(z => !z.o.chg); if (j >= 0) { const z = L[j]; notes.push('빠짐 ' + lab(z.o)); if ((z.o.n || 1) > 1) z.o.n--; else L.splice(j, 1); } }
        else { const y = L.find(z => x.code && z.code === x.code); if (y) { y.o.n = (y.o.n || 1) + 1; y.o.chg = '추가 +1 (총 ' + y.o.n + '개)'; } else { x.o.chg = k === 'hdd' ? '추가 장착 (새 부품)' : '변경된 부품'; L.unshift({ code: x.code, o: x.o }); } }
      });
      if (!L.length) { if (notes.length) (out.gone = out.gone || {})[k] = notes.join(' · ').replace(/^빠짐\s*/, ''); return; }   // v32.02 : 통째로 빠짐 (HDD 등)
      out[k] = L[0].o; if (notes.length) out[k].chg = [out[k].chg, notes.join(' · ')].filter(Boolean).join(' · ');
      if (L.length > 1) { out[k].extra = L.slice(1).map(z => lab(z.o) + ((z.o.n || 1) > 1 ? ' ×' + z.o.n : '')); out[k].extraO = L.slice(1).map(z => Object.assign({ code: z.code }, z.o)); }

    });
    if (!noCode && QCP) qcCodeAdjust(L, PKG, out);   // v31.48 : ⓟ 추가 · 변경 줄을 코드 기준으로 한 번 더 셈
    // v31.36 : 줄로 못 묶였어도 글자 안에 목록 코드가 있으면 (그 줄 + 다음 줄에서 용량 · 수량)
    ['cpu', 'mem', 'ssd', 'hdd'].forEach(k => { if (out[k] || !QCP || noCode) return; for (let i = 0; i < L.length; i++) { const pc = qcpFind(L[i]); if (!pc || pc.k !== k) continue; const t2 = L[i] + ' ' + (L[i + 1] || ''); out[k] = qcpObj(pc, t2); const q = +((L[i].match(/(?:^|[^\d-])([1-9])\s*개/) || [])[1] || 1); if (k !== 'cpu' && q > 1) out[k].n = q; break; } });
    if (!noCode && QCP && ['cpu', 'mem', 'ssd'].some(k => out[k] && out[k].byCode)) {   // 코드로 찾은 부품 : 수량 · 용량은 글자로 읽은 값도 같이 봄
      const P0 = qcParse(raw0, true);
      ['mem', 'ssd', 'hdd'].forEach(k => { const a = out[k], b = P0[k]; if (!a || !a.byCode || !b) return; if (!a.cap && b.cap) a.cap = b.cap; if ((a.n || 1) === 1 && !a.chg && (b.n > 1 || b.n === 0) && (!b.cap || b.cap === a.cap)) a.n = b.n; });
    }
    out.tags = qcTags(raw0);
    // v31.24 : 줄 구분이 깨져도 전체 글자에서 한 번 더 (CPU 모델 · 메모리 용량/속도) — 수량은 모르면 ?
    const all = text.replace(/\s+/g, ' ');
    if (!out.cpu) { const m = all.match(/(?:라이젠|Ryzen|AMD)[^\[\]]{0,30}?\b(\d{4,5}X3D|\d{4,5}[A-Z]{0,2})\b/i) || all.match(/\b(i[3579]-\d{4,5}[A-Z]{0,2})\b/i) || all.match(/\((\d{4,5}X3D|\d{4,5}[A-Z]?|i[3579]-?\d{4,5}[A-Z]?)\s*\/\s*\d{4}/i); if (m) out.cpu = { brand: /^i\d/i.test(m[1]) || /intel|인텔/i.test(all) && !/AMD|라이젠/i.test(all) ? 'Intel' : 'AMD', name: qcFixTok(m[1]) }; }
    if (!out.mem) { const m = all.match(/\[?\s*(\d{1,3})\s?GB\s*\]?\s*\(\s*(2133|2400|2666|3200|3600|4800|5200|5600|6000|6400|6800|7200)\s*\)?/i); if (m) { const sp = +m[2]; const pre = all.slice(Math.max(0, m.index - 60), m.index), qm = pre.match(/(?:^|\s)([1-4])\s*(?:개|7H|7I|7\b)?\s+(?:\d{4,7}\s*)?(?:17000|19200|21300|25600|28800|38400|41600|44800|48000|51200|54400)/); out.mem = { brand: '', name: (sp >= 4800 ? 'DDR5-' : 'DDR4-') + sp + ' ' + m[1] + 'GB', cap: m[1] + 'GB', n: qm ? +qm[1] : 0 }; } }
    return out;
  }
  // v30.98 : 한 부품 줄만 가까이 찍은 사진 → 그 부품 값
  function qcParseOne(text, k) {
    const t = String(text || '').replace(/\s+/g, ' ').trim(); if (!t) return null;
    const tag = { cpu: '[CPU]', mb: '[MB]', mem: '[RAM]', ssd: '[SSD]' }[k];
    let br = ''; for (const w of (t.match(/[\[(]?[A-Za-z][A-Za-z0-9 .&!-]{1,14}[\])]?/g) || [])) { const b = qcBrand(w.replace(/[\[\]()]/g, '').trim()); if (b) { br = b; break; } }
    const P = qcParse(`${tag} [${br || 'X'}] ${t}`), x = P[k];
    const cap = (t.match(/(?:^|[^\d])(\d{1,4})\s?(GB|TB)/i) || [])[0];
    const cp = cap ? cap.replace(/[^\dGBTgbt]/g, '').toUpperCase() : '';
    if (x) return { brand: br || (x.brand !== 'X' ? x.brand : ''), name: String(x.name || '').replace(/^(?:[a-z]{1,2}\s+)+/, ''), cap: x.cap || cp };
    return { brand: br, name: '', cap: cp };
  }
  async function renderQc() {
    const main = $('#main'), V = S.qcv = S.qcv || { step: 'start', hist: null };
    const today = S.today;
    qcpLoad();
    if (!V.hist) { try { const [h, m] = await Promise.all([api('qc', { op: 'list', date: today }), api('qc', { op: 'mine' }).catch(() => ({}))]); V.hist = h.rows || []; V.got = m.got || 0; } catch (e) { V.hist = []; } if (S.view !== 'qc') return; }
    const head = `<div class="pxhd qch"><button id="qcback" class="bk" aria-label="메뉴">‹</button><div class="tt"><h1>2차 검수</h1><div class="pxmeta">${dLabel(today)} · 검수자 ${esc(S.me.name)}</div></div><button type="button" class="pxcn" id="qccnt"><b>${V.hist.length}</b><small>검수 수량 ›</small></button><button id="qclo" class="lo">로그아웃</button></div>`;
    const hl = L => L.map(h => `<div><span><b>${esc(h.order)}</b> · ${esc(h.who)}${h.date && h.date !== today ? ' <small class="muted">' + esc(dLabel(h.date)) + '</small>' : ''}</span><span class="ok-t">✓ ${esc(h.by || '')}</span></div>`).join('');
    const hist = `<div class="pxcard"><div class="qc-lb">검수 기록 <small>오늘 내가 한 검수 · 주문번호로 찾기</small></div><input class="qc-in sm" id="qcq" inputmode="numeric" placeholder="주문번호 검색" value="${esc(V.q || '')}" autocomplete="off"><div class="qc-hist">${V.qr ? (hl(V.qr) || '<div class="muted">검수 기록 없음</div>') : (hl(V.hist) || '<div class="muted">아직 없음</div>')}</div></div>`;
    // v31.20 : 사진 대신 카메라로 바코드 자동 인식 + 부품 숫자만 참고로 읽기 · 체크 3줄(CPU·메모리·저장장치) + 사양변경
    if (V.step === 'start' || V.step === 'ocr') {
      main.innerHTML = `<div class="pmx">${head}<div class="pxbd">
        <div class="pxcard"><div class="qc-go"><input class="qc-in" id="qcmo" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="주문번호 입력"><button type="button" class="fd" id="qcmg">찾기</button><button type="button" class="shoot" id="qcopen" aria-label="주문서 찍기">📷</button></div>
        <div class="qc-note">사진은 저장하지 않고 주문번호 · 부품 숫자만 읽습니다</div></div>${hist}</div></div>`;
      bindQc(); return;
    } else if (V.step === 'done') {
      main.innerHTML = `<div class="pmx">${head}<div class="pxbd"><div class="pxcard qc-done"><div class="big">✅</div><b>2차 검수 완료</b><div class="muted">${esc(V.order)}<br>검수자 ${esc(S.me.name)}</div></div>${hist}</div><div class="pxbar"><button class="pxs pxsv" id="qcnext"><b>다음 검수</b></button></div></div>`;
    } else {
      const R = V.res = V.res || {}, P = V.P || {}, Q = qcRowsOf(V), NQ = Q.length, ok = Q.filter(([k]) => R[k]).length;
      const ref = k => { if (V.ref === 'busy' || V.busyK === k) return '<span class="rf busy" data-qcbusy>읽는 중…</span>'; if ((V.busyS || []).includes(k) && !P[k]) return '<span class="rf busy">더 자세히 읽는 중…</span>'; if (!V.ref) return '<span class="rf"></span>'; const x = P[k]; let t = '';   // v31.30 : 모델명 간단히 · 수량은 따로
        let bh = ''; if (x && x.brand) { bh = `<b class="brn">${esc(x.brand)}</b>`; }   // v31.42 : 제조사 : 모델명
        if (x && x.byCode) t = k === 'cpu' ? x.name : x.name + (x.cap ? ' ' + x.cap : ' · 용량 ?');
        else if (x) { if (k === 'cpu') t = x.name || ''; else if (k === 'mem') t = [(String(x.name || '').match(/DDR\d(-\d{4})?/i) || [''])[0], x.cap].filter(Boolean).join(' '); else t = x.cap || ''; }
        const th = t ? (x && x.cap && k !== 'cpu' ? esc(t.slice(0, t.lastIndexOf(x.cap))) + '<b class="cap">' + esc(x.cap) + '</b>' : esc(t)) : '?';   // v31.32 : 용량 강조
        return `<span class="rf${x && x.chg ? ' cg' : ''}">${x && x.chg ? (/^추가/.test(x.chg) ? '<em class="add">추가</em>' : '<em>변경</em>') : ''}${bh}${th}${x && x.tag ? `<i class="tg">${esc(x.tag)}</i>` : ''}${x && x.byCode ? '<i class="cd" title="제품코드">' + esc(x.code) + '</i>' : ''}</span>`; };
      const qty = k => { if (k === 'cpu') return '<span class="qn x"></span>'; if (V.ref !== 'ok' || V.busyK === k || !P[k] || ((V.busyS || []).includes(k) && P[k].n === 0)) return '<span class="qn u">–</span>'; const x = P[k]; const n = x.n === 0 ? 0 : (x.n || 1); return `<span class="qn${n > 1 ? ' m' : !n ? ' u' : ''}${V.qpend ? ' pend' : ''}">${n ? n : '?'}개</span>`; };
      const whoV = V.who ? `<div class="qc-wbox"><b>${esc(V.who.name)}</b><span class="g">${esc(V.who.group || '')}</span>${(V.cands || []).length > 1 || !V.who.auto ? '<button type="button" class="qc-chg" id="qcwho">바꾸기</button>' : ''}</div>` : '<div class="qc-wbox none">아래에서 고르세요</div>';
      const whoBox = V.who ? ''
        : V.ship ? '<div class="pxmsg info qc-ship"><b>제조 출고 주문건입니다.</b></div>'
        : V.other ? `<div class="pxmsg info"><b>${esc(V.other.group)} 입력 주문입니다.</b> <small>(${esc(V.other.name)} · ${esc(dLabel(V.other.date))})</small></div>`
        : `${(V.near || []).length ? `<div class="qc-near"><small>혹시 이 주문인가요?</small>${V.near.map(x => `<button type="button" data-qn="${esc(x.order)}"><b>${esc(x.order)}</b> · ${esc(x.name)} <span>${esc(x.group)}</span></button>`).join('')}</div>` : ''}<div class="qc-ppl">${(V.ppl || []).map(x => `<button type="button" data-pu2="${esc(x.id)}">${esc(x.name)}</button>`).join('') || '<span class="muted">고를 인원이 없습니다</span>'}</div>`;
      const block = V.self ? '<div class="pxmsg bad">본인이 조립한 주문은 검수할 수 없습니다</div>' : V.done ? `<div class="pxmsg info">이미 검수된 주문입니다 (${esc(V.done.by)} · ${esc(String(V.done.at).slice(5, 16))}) — 저장하면 새로 덮어씁니다</div>` : '';
      main.innerHTML = `<div class="pmx">${head}<div class="pxbd">
        <div class="pxcard qc-oc"><div class="qc-ord"><span class="k">주문번호</span><input class="qc-in" id="qco" value="${esc(V.order || '')}" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="번호 입력"><button type="button" id="qcre">↺ 초기화</button></div>${P.tags && (P.tags.os || P.tags.st) ? `<div class="qc-tags">${P.tags.os ? '<span class="os">OS 설치</span>' : ''}${P.tags.st ? '<span class="st">안정화</span>' : ''}</div>` : ''}${block}</div>
        <div class="pxcard qc-st"><div class="qc-sh"><span class="n${ok === NQ ? ' d' : ''}">1</span>제품 확인 <small>주문서 ↔ CMOS · 수량</small><span class="r">${ok}/${NQ}</span></div>${V.rt ? `<div class="qc-rt">${V.rt.more ? `부품 ${V.rt.s}초 · 수량 확인 중…` : V.rt.all ? `부품 ${V.rt.s}초 · 수량 ${V.rt.all}초` : `읽기 ${V.rt.s}초`}</div>` : ''}
        ${Q.map(([k, t]) => `<div class="qc-ck3 v2${R[k] ? ' on' : ''}"><span class="hd"><span class="c">${t}</span>${ref(k)}</span><span class="ln">${qty(k)}<button type="button" class="qc-cam1" data-qcam="${k}" aria-label="${t} 다시 찍기">📷</button><button type="button" class="qc-ok3${R[k] ? ' on' : ''}" data-qk3="${k}">${R[k] ? '확인 ✓' : '확인'}</button></span></div>`).join('')}
</div>
        <div class="pxcard qc-st1 s2"><span class="n${V.s2 ? ' d' : ''}">2</span><span class="tx"><b>요청사항 확인</b><small>고객요청 · 특이사항 · 운송방법</small></span><button type="button" class="qc-ok3${V.s2 ? ' on' : ''}" data-qs="s2">${V.s2 ? '확인 ✓' : '확인'}</button></div>
        <div class="pxcard qc-st1 s3"><span class="n${V.s3 ? ' d' : ''}">3</span><span class="tx"><b>조립상태 확인</b><small>내부 선정리 · 나사 · 케이스 외관</small></span><button type="button" class="qc-ok3${V.s3 ? ' on' : ''}" data-qs="s3">${V.s3 ? '확인 ✓' : '확인'}</button></div>
        </div><div class="pxbar"><button class="pxs pxsv" id="qcs" ${ok < NQ || !V.s2 || !V.s3 || V.self || !/^\d{8,9}$/.test(V.order || '') ? 'disabled' : ''}><small>제품 ${ok}/${NQ} · 요청 ${V.s2 ? '✓' : '–'} · 조립 ${V.s3 ? '✓' : '–'}${S.mpv || S.pv ? ' · 미리보기 (저장 안 됨)' : ''}</small><b>검수 완료</b></button></div></div>`;
    }
    bindQc();
  }
  async function qcFindWho(V) {
    V.who = null; V.self = false; V.done = null; V.other = null; V.ship = false; V.near = []; V.cands = []; V.ppl = []; V.focused = 0; if (!/^\d{8,9}$/.test(V.order || '')) return;
    try { const r = await api('qc', { op: 'find', order: V.order }); V.cands = (r.rows || []).filter(x => x.id !== S.me.id || (r.rows || []).length === 1); V.done = r.done || null; V.other = r.other || null; V.ship = !!r.ship; if (!V.cands.length && !V.ship) { try { V.near = (await api('qc', { op: 'near', order: V.order })).rows || []; } catch (e) { } } if (V.cands.length) V.who = Object.assign({ auto: true }, V.cands[0]);  V.self = !!(V.who && V.who.id === S.me.id); } catch (e) { }
  }
  async function qcPickWho(V) {
    let A = V.cands && V.cands.length > 1 ? V.cands.map(x => ({ id: x.id, name: x.name, group: x.group })) : null;
    if (!A) { try { A = (await api('qc', { op: 'people' })).rows || []; } catch (e) { return toast(e.message, true); } }
    const G = [...new Set(A.map(x => x.group || '미지정'))].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
    modal(`<h3>조립자 고르기</h3><div class="qc-pick">${G.map(g => `<div><b>${esc(g)}</b><span>${A.filter(x => (x.group || '미지정') === g).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map(x => `<button type="button" data-pu="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</span></div>`).join('')}</div><div class="acts"><button data-c>닫기</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $$('[data-pu]', bg).forEach(b => b.onclick = () => { const x = A.find(y => y.id === b.dataset.pu); V.who = Object.assign({ auto: false }, x); V.self = x.id === S.me.id; close(); renderQc(); });
    });
  }
  const QC3 = [['cpu', 'CPU'], ['mem', '메모리'], ['ssd', '저장장치']];
  const qcRowsOf = V => V && V.P && V.P.hdd ? QC3.concat([['hdd', 'HDD']]) : QC3;   // v31.40 : 주문서에 HDD가 있을 때만 HDD 줄
  const qcChgNames = V => qcRowsOf(V).filter(([k]) => V.P && V.P[k] && V.P[k].chg).map(([k, t]) => t + (/^추가/.test(V.P[k].chg) ? ' 추가' : ' 변경')).join(' · ');   // v31.49 : 추가 / 변경 구분
  function qcChgAuto(V) { }   // v31.33 : 사양변경 버튼 없앰 — 읽힌 ⓟ(변경) 부품이 자동 기록
  const QCC = { st: null, tm: 0, bar: '' };
  function qcCamStop() { clearTimeout(QCC.tm); QCC.tm = 0; if (QCC.st) { QCC.st.getTracks().forEach(t => t.stop()); QCC.st = null; } }
  function qcBarText(R) { for (const r of R || []) { const t = String(r.text || '').replace(/\D/g, ''), m = t.match(/^1(2\d{7})\d{4}$/) || t.match(/^2(1\d{8})\d{3}$/) || t.match(/^(2\d{7})$/) || t.match(/^(1\d{8})$/); if (m) return m[1]; } return ''; }
  async function qcCamStart() {
    const v = $('#qcvid'), lab = () => $('#qccs'); if (!v) return; qcCamStop(); QCC.bar = '';
    const say = t => { const l = lab(); if (l) l.textContent = t; };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return say('카메라를 쓸 수 없습니다 · 번호를 입력하세요');
    let st; try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); } catch (e) { return say('카메라 권한을 허용해 주세요 · 또는 번호 입력'); }
    if (S.view !== 'qc' || !document.body.contains(v)) { st.getTracks().forEach(t => t.stop()); return; }   // 닫기를 먼저 눌렀으면 끔
    QCC.st = st; v.srcObject = st; try { await v.play(); } catch (e) { }
    try { const tr = st.getVideoTracks()[0], cp = tr.getCapabilities ? tr.getCapabilities() : {}; if (cp.focusMode && cp.focusMode.includes('continuous')) await tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) { }
    say(QCC.part ? QC_TIP[QCC.part] : '주문서 전체가 들어오게'); if (QCC.part) return;   // 부품 다시 찍기는 바코드 안 봄
    try { await qcZx(); if (window.__ZX && window.__ZX.wasm && !qcBar.ov) { qcBar.ov = 1; ZXingWASM.setZXingModuleOverrides({ locateFile: (p, pre) => p.endsWith('.wasm') ? window.__ZX.wasm : pre + p }); } } catch (e) { return say('바코드 도구를 못 불러왔습니다 · 번호를 입력하세요'); }
    if (!window.__qcWarm) { window.__qcWarm = 1; setTimeout(async () => { try { const c = document.createElement('canvas'); c.width = c.height = 64; await qcPaddle(c); } catch (e) { } }, 1500); }   // 부품 숫자 읽기 도구 미리 준비
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    const tick = async () => {
      if (!QCC.st || S.view !== 'qc' || !document.body.contains(v)) { qcCamStop(); return; }
      if (v.videoWidth) {
        const sc = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * sc); c.height = Math.round(v.videoHeight * sc); g.drawImage(v, 0, 0, c.width, c.height);
        try { const o = qcBarText(await ZXingWASM.readBarcodes(g.getImageData(0, 0, c.width, c.height), { formats: ['EAN-13', 'Code128', 'ITF', 'UPC-A'], tryHarder: true, maxNumberOfSymbols: 2 })); if (o && QCC.bar !== o) { QCC.bar = o; const bs = $('#qcbs'); if (bs) { bs.textContent = '주문번호 ' + o + ' ✓'; bs.classList.add('on'); } try { navigator.vibrate && navigator.vibrate(40); } catch (e) { } } } catch (e) { }
      }
      QCC.tm = setTimeout(tick, QCC.bar ? 600 : 200);
    };
    tick();
  }
  const QC_TIP = { cpu: 'CPU 줄만 크게 찍으세요', mem: '메모리 줄만 크게 · 앞의 ○개까지 보이게', ssd: '저장장치 줄만 크게 찍으세요', hdd: 'HDD 줄만 크게 찍으세요' };
  function qcCamOpen(part) {   // v31.26 : 찍기 버튼 → 전체 화면 카메라 · v31.28 : part = 그 부품 줄만 다시 찍기
    qcCamClose(); QCC.part = typeof part === 'string' ? part : ''; const d = document.createElement('div'); d.className = 'qc-ov' + (QCC.part ? ' pt' : ''); d.id = 'qcov';
    d.innerHTML = '<video id="qcvid" playsinline muted autoplay></video><span class="live" id="qccs">카메라 켜는 중…</span><button type="button" class="x" id="qcx">✕ 닫기</button><span class="bar" id="qcbs"></span><button type="button" class="shut" id="qcshot" aria-label="찍기"><i></i></button>';
    document.body.appendChild(d); $('#qcx').onclick = qcCamClose; $('#qcshot').onclick = qcShoot; qcCamStart();
    if (QCC.part) setTimeout(() => { const l = $('#qccs'); if (l) l.textContent = QC_TIP[QCC.part]; }, 50);
  }
  function qcCamClose() { qcCamStop(); const d = $('#qcov'); if (d) d.remove(); }
  async function qcShoot() {   // v31.23 : 주문서 전체를 찍고 → 주문번호 · 부품 숫자만 읽고 사진은 버림
    const v = $('#qcvid'); if (!v || !QCC.st || !v.videoWidth) return toast('카메라가 아직 준비되지 않았습니다', true);
    const b = $('#qcshot'); if (b) b.disabled = true;
    if (QCC.part) return qcPartShot(QCC.part, v);
    let o = QCC.bar; if (o) return qcCamHit(o, v);
    let shot = null; try { if (window.ImageCapture) shot = await new ImageCapture(QCC.st.getVideoTracks()[0]).takePhoto(); } catch (e) { }
    if (!o && shot) { try { o = await qcBar(shot); } catch (e) { } }
    return qcCamHit(o || '', v, shot);
  }
  async function qcCamHit(o, v, pre) {
    let shot = pre || null; try { if (window.ImageCapture && QCC.st) shot = await new ImageCapture(QCC.st.getVideoTracks()[0]).takePhoto(); } catch (e) { }   // 고화질 한 장 (메모리에서만 · 저장 안 함)
    let fc = null; if (!shot) { fc = document.createElement('canvas'); fc.width = v.videoWidth; fc.height = v.videoHeight; fc.getContext('2d').drawImage(v, 0, 0); }
    qcCamClose(); try { navigator.vibrate && navigator.vibrate(80); } catch (e) { }
    const V = S.qcv; Object.assign(V, { order: o, src: o ? 'bar' : '', res: {}, P: {}, chg: false, chgTouched: false, s2: false, s3: false, ref: 'busy', edit: '', rt: null, rt0: 0 });
    V.step = 'check'; if (S.view === 'qc') renderQc();   // v31.54 : 화면 먼저 · 읽기와 주문 확인은 동시에
    qcRefRead(shot || fc, o); if (!o) setTimeout(() => { const x = $('#qco'); if (x) x.focus(); }, 80);
    await qcFindWho(V); if (S.view === 'qc' && S.qcv === V && V.step === 'check') renderQc();
  }
  async function qcPartShot(k, v) {   // v31.28 : 한 부품 줄만 크게 찍어 다시 읽기 (사진은 저장 안 함)
    let shot = null; try { if (window.ImageCapture && QCC.st) shot = await new ImageCapture(QCC.st.getVideoTracks()[0]).takePhoto(); } catch (e) { }
    let fc = null; if (!shot) { fc = document.createElement('canvas'); fc.width = v.videoWidth; fc.height = v.videoHeight; fc.getContext('2d').drawImage(v, 0, 0); }
    qcCamClose(); try { navigator.vibrate && navigator.vibrate(80); } catch (e) { }
    const V = S.qcv, ord = V.order; V.busyK = k; renderQc();
    let x = null;
    try {
      let cv = shot || fc; if (shot) { const img = await createImageBitmap(shot), sc = Math.min(1, 2400 / Math.max(img.width, img.height)); cv = document.createElement('canvas'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); }
      const P = qcParse(await qcPaddle(cv)) || {}; x = P[k] || null;
    } catch (e) { console.warn('qc part', e); }
    if (S.qcv !== V || V.order !== ord) return;
    V.busyK = ''; if (x) { V.P = Object.assign({}, V.P || {}, { [k]: x }); if (V.ref !== 'ok') V.ref = 'ok'; qcChgAuto(V); } else toast('못 읽었습니다 · 더 가까이 · 흔들리지 않게 다시 찍어 보세요', true);
    if (S.view === 'qc' && V.step === 'check') renderQc();
  }
  async function qcRefRead(src, ord) {   // 부품 숫자만 참고로 (CPU 모델 · 메모리 용량×수량 · 저장장치 용량 · ⓟ)
    const V = S.qcv; let P = null;
    try { await Promise.race([qcpLoad(), new Promise(r => setTimeout(r, 4000))]); } catch (e) { }
    const t0 = V.rt0 = performance.now();
    try {   // v31.54 : 1) 오른쪽 코드 칸만 먼저 — CPU · 메모리 · 저장장치가 다 나오면 여기서 끝
      const S1 = qcStripParse(await qcStripRead(src));
      if (!S.qcv || (ord && S.qcv.order !== ord)) return;
      if (S1 && (S1.cpu || S1.mem || S1.ssd)) {   // 먼저 보여 주고 · 수량은 전체 읽기로 한 번 더
        V.S1 = S1; V.P = Object.assign({}, S1); V.ref = 'ok'; V.qpend = 1; V.rt = { s: ((performance.now() - t0) / 1000).toFixed(1), more: 1 }; if (S.view === 'qc' && V.step === 'check') renderQc();
      }
    } catch (e) { console.warn('qc strip', e); }
    try {
      let cv = src; if (src instanceof Blob) { const img = await createImageBitmap(src), sc = Math.min(1, 2400 / Math.max(img.width, img.height)); cv = document.createElement('canvas'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); }
      P = qcParse(await qcPaddle(cv));
    } catch (e) { console.warn('qc ref', e); }
    if (!S.qcv || (ord && S.qcv.order !== ord)) return;
    const s1 = V.S1, rt1 = V.rt;
    if (P && s1) ['cpu', 'mem', 'ssd', 'hdd'].forEach(k => {   // 2) 코드 칸(이름 · 변경) + 전체 읽기(줄 앞 수량 · ⓟ) 합치기
      const a = s1[k], b = P[k]; if (!a) return;
      if (!b || !b.byCode) { P[k] = a; return; }
      if (b.code === a.code) { const o = Object.assign({}, a); if ((b.n || 1) > (o.n || 1)) { o.n = b.n; if (b.chg) o.chg = b.chg; } if (b.chg && !o.chg) o.chg = b.chg; if (b.alt) { o.alt = b.alt; o.part = b.part; o.n = b.n; } P[k] = o; return; }   // v31.56 : 전체 읽기에서 찾은 변경 · 추가도 살림
      if (a.chg && /^변경/.test(a.chg)) P[k] = a;   // 코드 칸에서 새 부품을 봤으면 그쪽
    });
    if (!P && s1) P = s1;
    if (P && s1 && s1.tags) P.tags = { os: !!(s1.tags.os || (P.tags && P.tags.os)), st: !!(s1.tags.st || (P.tags && P.tags.st)) };
    V.S1 = null; V.qpend = 0;
    V.P = P || {}; V.ref = P ? 'ok' : 'fail'; V.rt = rt1 && s1 ? { s: rt1.s, all: ((performance.now() - t0) / 1000).toFixed(1) } : { s: ((performance.now() - t0) / 1000).toFixed(1) };   // v31.54 : 읽기 시간
    const miss = [];   // v31.34 : 3조각 다시 읽기는 오히려 인식률이 떨어져서 끔 (못 읽으면 부품 줄 📷로 다시 찍기)
    if (miss.length) V.busyS = miss;
    if (S.view === 'qc' && V.step === 'check') renderQc();
    if (!miss.length) return;
    let T = null; try { T = qcParse(await qcTiles(src)); } catch (e) { console.warn('qc tiles', e); }   // v31.33 : 못 읽은 부품만 → 고화질 3조각으로 다시
    if (S.qcv !== V || (ord && V.order !== ord)) return;
    V.busyS = []; if (T) { const N = Object.assign({}, V.P); miss.forEach(k => { if (T[k] && !(k !== 'cpu' && T[k].n === 0 && N[k])) N[k] = T[k]; }); V.P = N; if (V.ref !== 'ok') V.ref = 'ok'; }
    if (S.view === 'qc' && V.step === 'check') renderQc();
  }
  async function qcTiles(src) {   // 주문서 사진을 위 · 가운데 · 아래로 겹쳐 잘라 원래 화질로 읽고, 겹친 줄은 한 번만
    let img = src; if (src instanceof Blob) img = await createImageBitmap(src);
    const W = img.width, H = img.height, sc = Math.min(1, 3200 / W), w = Math.round(W * sc), h = Math.round(H * sc);
    const n = h > w * 1.1 ? 3 : 2, step = h / n, ov = Math.round(step * .22), out = [];
    await qcPaddle(Object.assign(document.createElement('canvas'), { width: 32, height: 32 }));   // 준비만
    for (let i = 0; i < n; i++) {
      const y0 = Math.max(0, Math.round(i * step - ov)), y1 = Math.min(h, Math.round((i + 1) * step + ov)), own0 = i ? i * step : -1, own1 = i < n - 1 ? (i + 1) * step : h + 1;
      const c = document.createElement('canvas'); c.width = w; c.height = y1 - y0; c.getContext('2d').drawImage(img, 0, y0 / sc, W, (y1 - y0) / sc, 0, 0, w, y1 - y0);
      const r = await window.__ppSvc.recognize(c), L = (r && r.lines) || [];
      if (!L.length) { out.push(String((r && r.text) || '')); continue; }
      L.forEach(row => { const its = (Array.isArray(row) ? row : [row]).filter(x => x && x.box); if (!its.length) return; const cy = y0 + its.reduce((s, x) => s + x.box.y + x.box.height / 2, 0) / its.length; if (cy >= own0 && cy < own1) out.push(its.sort((a, b) => a.box.x - b.box.x).map(x => x.text).join(' ')); });
    }
    return out.join('\n');
  }
  setInterval(() => { const V = S.qcv; if (!V || S.view !== 'qc') return; document.querySelectorAll('[data-qcbusy]').forEach(el => { if (V.rt0) el.textContent = `읽는 중… ${Math.round((performance.now() - V.rt0) / 1000)}초`; }); }, 1000);
  function bindQc() {
    const V = S.qcv, b = $('#qcback'); if (b) b.onclick = () => { qcCamClose(); S.qcv = null; go('mhome'); };
    if ($('#qclo')) $('#qclo').onclick = () => { qcCamClose(); logout(); };
    if ($('#qcopen')) $('#qcopen').onclick = qcCamOpen;
    $$('[data-qcam]').forEach(x => x.onclick = () => { if (V.busyK || V.ref === 'busy') return toast('읽는 중입니다 · 잠시만요', true); qcCamOpen(x.dataset.qcam); });
    $$('[data-qs]').forEach(x => x.onclick = () => { const k = x.dataset.qs; V[k] = !V[k]; renderQc(); });
    const manual = async () => { const x = $('#qcmo'); const o = C.normOrder(x ? x.value : ''); if (!/^\d{8,9}$/.test(o)) return toast('주문번호 8~9자리를 입력하세요', true); qcCamStop(); Object.assign(V, { order: o, src: '', res: {}, P: {}, chg: false, chgTouched: false, s2: false, s3: false, ref: '', rt: null, rt0: 0 }); await qcFindWho(V); V.step = 'check'; renderQc(); };
    if ($('#qcmg')) $('#qcmg').onclick = manual;
    if ($('#qcmo')) $('#qcmo').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); manual(); } };
    if ($('#qcnext')) $('#qcnext').onclick = () => { S.qcv = { step: 'start', hist: V.hist }; renderQc(); };
    if ($('#qcre')) $('#qcre').onclick = async () => {   // v31.34 : 초기화 = 첫 화면으로 (카메라 안 켬)
      if ((QC3.some(([k]) => (V.res || {})[k]) || V.s2 || V.s3) && !(await confirmBox('체크한 내용을 지우고 처음으로 돌아갈까요?', '초기화'))) return;
      qcCamClose(); S.qcv = { step: 'start', hist: V.hist }; renderQc(); };
    const q = $('#qcq'); if (q) { let tm = 0; q.oninput = () => { clearTimeout(tm); tm = setTimeout(async () => { V.q = q.value.replace(/\D/g, ''); if (V.q.length < 4) { V.qr = null; } else { try { V.qr = (await api('qc', { op: 'list', order: V.q })).rows || []; } catch (e) { V.qr = []; } } const box = $('.qc-hist'); if (box) { const hl = L => L.map(h => `<div><span><b>${esc(h.order)}</b> · ${esc(h.who)}</span><span class="ok-t">✓ ${esc(h.by || '')}</span></div>`).join(''); box.innerHTML = V.qr ? (hl(V.qr) || '<div class="muted">검수 기록 없음</div>') : (hl(V.hist) || '<div class="muted">아직 없음</div>'); } }, 400); }; }
    $$('[data-qk3]').forEach(x => x.onclick = () => { const k = x.dataset.qk3; V.res[k] = V.res[k] ? undefined : 'ok'; renderQc(); });
    if ($('#qccnt')) $('#qccnt').onclick = async () => {   // v31.29 : 검수 수량 → 첫 화면(검수 기록)
      if (V.step === 'check' && (QC3.some(([k]) => (V.res || {})[k]) || V.s2 || V.s3) && !(await confirmBox('체크 중인 내용이 사라집니다. 검수 기록으로 갈까요?', '이동'))) return;
      qcCamClose(); S.qcv = { step: 'start', hist: V.hist }; renderQc(); };
    const o = $('#qco'); if (o) o.onchange = async () => { V.order = C.normOrder(o.value); V.src = ''; V.ref = ''; V.P = {}; await qcFindWho(V); renderQc(); };
    if ($('#qcwho')) $('#qcwho').onclick = () => qcPickWho(V);
    $$('[data-qn]').forEach(x => x.onclick = async () => { V.order = x.dataset.qn; V.src = 'fix'; await qcFindWho(V); renderQc(); });
    $$('[data-pu2]').forEach(x => x.onclick = () => { const p = (V.ppl || []).find(y => y.id === x.dataset.pu2); if (!p) return; V.who = Object.assign({ auto: false }, p); V.self = p.id === S.me.id; renderQc(); });
    if ($('#qcs')) $('#qcs').onclick = async () => {
      if (S.mpv || S.pv) return toast('미리보기에서는 저장되지 않습니다', true);
      const P = V.P || {}, rt = k => { const x = P[k]; if (!x || V.ref !== 'ok') return ''; return [x.brand, x.name].filter(Boolean).join(' ') + (k !== 'cpu' ? ' × ' + (x.n || 1) : ''); };
      const items = qcRowsOf(V).map(([k, t]) => ({ k, t, v: '확인' + (rt(k) ? ' (참고: ' + rt(k) + ')' : '') })).concat([{ k: 'chg', t: '사양변경', v: qcChgNames(V) ? '있음 (' + qcChgNames(V) + ')' : '없음' }, { k: 'tag', t: 'OS · 안정화', v: [V.P && V.P.tags && V.P.tags.os ? 'OS' : '', V.P && V.P.tags && V.P.tags.st ? '안정화' : ''].filter(Boolean).join(' · ') || '없음' }, { k: 'req', t: '요청사항', v: '확인' }, { k: 'asm', t: '조립상태', v: '확인' }]);
      const btn = $('#qcs'); btn.disabled = true;
      try { await api('qc', { op: 'save', order: V.order, assembler: V.who ? V.who.id : '', items }); V.hist = [{ order: V.order, who: V.who ? V.who.name : '', by: S.me.name, date: S.today }].concat(V.hist.filter(h => h.order !== V.order)); V.step = 'done'; renderQc(); } catch (e) { btn.disabled = false; toast(e.message, true); }
    };
  }
  // ───────── v31.36 : 제품코드 목록 (관리자) — CPU · 메모리 · SSD 코드 : 제품명 · 파일 / 붙여넣기로 추가 ─────────
  const QCP_K = [['cpu', 'CPU'], ['mem', '메모리'], ['ssd', 'SSD'], ['hdd', 'HDD'], ['mb', '메인보드'], ['vga', '그래픽카드']];
  const qcpCat = s => { s = String(s || '').replace(/\s/g, '').toUpperCase(); return s === 'CPU' ? 'cpu' : /메인보드|마더보드|MAINBOARD|MOTHERBOARD/.test(s) ? 'mb' : /그래픽|VGA|GPU/.test(s) ? 'vga' : /메모리|RAM|MEM/.test(s) ? 'mem' : /HDD|하드/.test(s) ? 'hdd' : /SSD|저장|NVME/.test(s) ? 'ssd' : ''; };
  function qcpRowsFrom(AOA, src, defK) {   // 표(행 배열) → [{c,k,n,s}] · 머리줄(제품코드 · 상품명/제품명 · 분류/카테고리)이 있으면 그 칸 · 카테고리 칸이 비면 위 줄 이어받기
    const out = []; let cat = '', H = null;
    AOA.forEach(r => {
      const cells = (r || []).map(x => String(x == null ? '' : x).trim()); if (!cells.some(Boolean)) return;
      const hc = cells.findIndex(x => /^제품\s?코드$|^상품\s?코드$|^코드$/.test(x));
      if (hc >= 0) { H = { c: hc, n: cells.findIndex(x => /^(상품명|제품명|품명)$/.test(x)), k: cells.findIndex(x => /^(분류|카테고리|구분)$/.test(x)) }; if (H.n < 0) H.n = hc + 1; return; }
      let ci, ni, kv;
      if (H) { ci = H.c; ni = H.n; kv = H.k >= 0 ? cells[H.k] : ''; if (!/^\d{6,8}(\.0+)?$/.test(cells[ci] || '')) return; }
      else { ci = cells.findIndex(x => /^\d{6,8}(\.0+)?$/.test(x)); if (ci < 0) { const k0 = qcpCat(cells[0]); if (k0) cat = k0; else if (cells[0] && cells[0].length < 12) cat = 'x'; return; } ni = ci + 1; kv = ci > 0 ? cells[0] : (cells.slice(ni + 1).find(x => x && x.length <= 12 && qcpCat(x)) || ''); }
      if (kv) { const k0 = kv.length <= 12 ? qcpCat(kv) : ''; cat = k0 || 'x'; }
      const k = kv || (H && H.k >= 0) || ci > 0 ? cat : (defK || cat), n = cells[ni] || '';
      if (!['cpu', 'mem', 'ssd', 'hdd', 'mb', 'vga'].includes(k) || !n) return;
      out.push({ c: cells[ci].replace(/\.0+$/, ''), k, n, s: src });
    });
    return out;
  }
  async function renderQcp() {   // v31.41 : 분류별 개수만 · 파일/붙여넣기로 없는 코드만 추가 (목록은 안 보임)
    const main = $('#main');
    main.innerHTML = admHead('제품코드 목록', 'qcp') + '<div class="pgb"><div class="card muted" style="padding:30px">불러오는 중…</div></div>';
    let rows = [], last = null; try { const r = await api('qc', { op: 'parts' }); rows = r.rows || []; last = r.last || null; qcpSet(rows); } catch (e) { main.innerHTML = admHead('제품코드 목록', 'qcp') + `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
    if (S.view !== 'qcp') return;
    const cnt = k => rows.filter(r => r.k === k).length;
    main.innerHTML = admHead('제품코드 목록', 'qcp', `<span class="muted">검수 앱에서 주문서 제품코드로 부품 이름을 찾습니다</span>`, `<input type="file" id="qcpF" accept=".xls,.xlsx,.csv" multiple hidden><button id="qcpFile" class="primary">📄 파일로 추가</button><button id="qcpPaste">📋 붙여넣기</button>`) +
      `<div class="pgb"><div class="qcp-kpi">${QCP_K.map(([k, tt]) => `<div class="card"><small>${tt}</small><b>${cnt(k).toLocaleString()}</b><span>개</span></div>`).join('')}<div class="card tot"><small>합계</small><b>${rows.length.toLocaleString()}</b><span>개</span></div></div>
      <div class="card qcp-note"><div class="qcp-act"></div>${last ? `마지막 등록 <b>${esc(last.at)}</b> · ${esc(last.by)}` : rows.length ? '' : '아직 등록된 코드가 없습니다'}<br><span class="muted">새 엑셀을 올리면 <b>목록에 없는 코드만</b> 추가합니다 (이미 있는 코드는 그대로) · 분류 칸이 CPU · 메모리 · SSD · HDD · 메인보드 · 그래픽카드인 줄만 씁니다</span></div><div class="card qcp-note" id="qsetBox">본체 모델 불러오는 중…</div></div>`;
    slimTake($('.qcp-act'), '#qcpF,#qcpFile,#qcpPaste');
    const preview = add => {   // 없는 코드만 → 등록
      const M = new Map(); add.forEach(r => { if (!M.has(r.c)) M.set(r.c, r); }); const old = new Set(rows.map(r => r.c));
      const L = [...M.values()], nw = L.filter(r => !old.has(r.c)), c = k => nw.filter(r => r.k === k).length;
      if (!L.length) return toast('CPU · 메모리 · SSD · HDD · 메인보드 · 그래픽카드 줄을 찾지 못했습니다 (제품코드 · 상품명 · 분류 칸 확인)', true);
      modal(`<h3>제품코드 추가</h3><p>읽은 코드 <b>${L.length.toLocaleString()}</b>개 중 이미 있는 코드 ${(L.length - nw.length).toLocaleString()}개는 건너뜁니다.</p>
        <div class="qcp-kpi sm">${QCP_K.map(([k, tt]) => `<div class="card"><small>${tt}</small><b style="color:${c(k) ? '#16a34a' : 'inherit'}">+${c(k)}</b></div>`).join('')}</div>
        <div class="acts"><button data-c>취소</button><button class="primary" data-s ${nw.length ? '' : 'disabled'}>${nw.length ? `새 코드 ${nw.length.toLocaleString()}개 추가` : '추가할 코드 없음'}</button></div>`, (bg, close) => {
        $('[data-c]', bg).onclick = close;
        $('[data-s]', bg).onclick = async () => { const b = $('[data-s]', bg); b.disabled = true; b.textContent = '추가 중…'; try { const r = await api('qc', { op: 'partsSave', rows: nw }); close(); toast(`새 코드 ${r.new}개를 추가했습니다`); try { localStorage.removeItem('qcParts'); } catch (e) { } QCPP = null; renderQcp(); } catch (e) { b.disabled = false; b.textContent = '다시 시도'; toast(e.message, true); } };
      });
    };
    $('#qcpFile').onclick = () => $('#qcpF').click();
    $('#qcpF').onchange = async e => {
      const F = [...e.target.files]; e.target.value = ''; if (!F.length) return;
      try { if (!window.XLSX) await loadLib('XLSX', 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'); } catch (x) { return toast('엑셀 도구를 못 불러왔습니다', true); }
      let add = []; for (const f of F) { try { const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); wb.SheetNames.forEach(sn => { add = add.concat(qcpRowsFrom(XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: '' }), f.name.replace(/\.[^.]+$/, '').slice(0, 30))); }); } catch (x) { toast(f.name + ' : 읽기 실패', true); } }
      preview(add);
    };
    $('#qcpPaste').onclick = () => modal(`<h3>📋 붙여넣기로 추가</h3><p class="muted">엑셀에서 줄을 복사해 붙여넣으세요. <b>제품코드 · 상품명 · 분류</b>가 있으면 자동 분류, <b>제품코드 · 상품명</b>만 있으면 아래에서 분류를 고르세요.</p>
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><span>분류 (분류 칸이 없을 때)</span><select id="qpK">${QCP_K.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
      <textarea id="qpT" style="width:100%;min-height:200px;font-family:monospace" placeholder="1013843&#9;[AMD] 라이젠7 라파엘 7800X3D ...&#9;CPU"></textarea>
      <div class="acts"><button data-c>취소</button><button class="primary" data-s>확인</button></div>`, (bg, close) => {
      $('[data-c]', bg).onclick = close;
      $('[data-s]', bg).onclick = () => { const A = $('#qpT', bg).value.split(/\r?\n/).map(l => l.split(/\t|\s{2,}|,(?=\s*\d{6,8}\b)/)); const add = qcpRowsFrom(A, '붙여넣기', $('#qpK', bg).value); close(); preview(add); };
    }, 'wide');
    // v32.21 : 본체 모델 (추천 · 웍스 · 프리미엄) — 재고조사 화면 복사 · 붙여넣기 · 구분별로 통째 교체 · 개수만 표시
    const qsetBox = async () => { const b = $('#qsetBox'); if (!b) return; const r = await qsetLoad(), st = (r && r.stat) || {};
      b.innerHTML = `<b>본체 모델 목록</b> <span class="muted">1차 검수에서 세트 코드로 모델명을 참고 표시합니다 · 주 1회 갱신</span>
        <div class="qcp-kpi sm" style="margin:8px 0">${['추천', '웍스', '프리미엄'].map(k => `<div class="card"><small>${k}</small><b>${st[k] ? st[k].n : 0}</b><span>${st[k] ? esc(String(st[k].at).slice(0, 10)) + (st[k].z != null ? ' · 구역 ' + st[k].z : '') : '없음'}</span></div>`).join('')}</div>
        <button class="btn" id="qsetPaste">📋 본체 목록 붙여넣기</button>`;
      $('#qsetPaste').onclick = () => modal(`<h3>📋 본체 목록 붙여넣기</h3><p class="muted">재고조사 화면(추천 · 웍스 · 프리미엄)을 그대로 복사해 붙여넣으세요. 붙여넣은 구분은 <b>목록 전체가 새것으로 바뀝니다</b>.</p>
        <textarea id="qsT" style="width:100%;min-height:220px;font-family:monospace" placeholder="추천&#9;게이밍 추천 조립PC_R52185 (7500F/5060)&#10;D-1&#9;1388733&#9;9&#9;9&#9;0&#9;홍길동"></textarea>
        <div class="acts"><button data-c>취소</button><button class="primary" data-s>확인</button></div>`, (bg, close) => {
        $('[data-c]', bg).onclick = close;
        $('[data-s]', bg).onclick = async () => {
          const L = $('#qsT', bg).value.split(/\r?\n/), G = {};
          L.forEach((l, i) => { const m = l.match(/^\s*(추천|웍스|프리미엄)\s*\t\s*(.+?)\s*$/), n = (L[i + 1] || '').match(/^\s*(\S+)\s*\t\s*(\d{6,8})\s*\t/); if (m && n) (G[m[1]] = G[m[1]] || []).push([n[2], m[2], /^[A-Za-z]{1,2}-\d{1,3}$/.test(n[1]) ? n[1].toUpperCase() : '']); });
          const ks = Object.keys(G); if (!ks.length) return toast('모델 줄을 찾지 못했습니다 (구분 · 모델명 / 구역 · 상품코드 두 줄 형식)', true);
          if (!confirm(ks.map(k => k + ' ' + G[k].length + '건').join(' · ') + ' — 이 구분은 목록을 통째로 바꿉니다. 진행할까요?')) return;
          try { for (const k of ks) await api('qc', { op: 'setsSave', kind: k, rows: G[k] }); close(); toast(ks.map(k => k + ' ' + G[k].length + '건').join(' · ') + ' 등록'); qsetBox(); } catch (e) { toast(e.message || e, true); }
        };
      }, 'wide');
    };
    qsetBox();
  }
