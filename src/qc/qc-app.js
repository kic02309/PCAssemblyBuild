  // ───────── v30.92 : 검수 현황 (매니저 · 팀장 · 관리자) — 처리 = 각자 입력한 주문번호(조립한 날 기준) · 검수 = 그중 검수된 주문 ─────────
  // ───────── v31.74 : 1차 검수 (검수 카메라 앱 전용) ─────────
  // 앱(PCABCam)이 카메라 + 휴대폰 내장 글자/바코드 인식을 맡고, 판정 · 화면은 여기서 한다.
  const APPCAM = /PCABCam\//.test(navigator.userAgent) || !!window.PCABCam;
  // v33.43 : 조립QC (2번째 검수 앱) — 앱이 ?ui=2 로 열면 켜짐 · 앱마다 저장소가 따로라 기존 앱에는 영향 없음
  const Q1V2 = APPCAM && IS_QC;   // v33.52 : 앱 자체 표시(PCABQC) 우선 — 주소 · 저장소 표시는 예전 설치본 대비
  if (Q1V2) document.documentElement.classList.add('q1v2');
  const q1PK = k => Q1V2 && S.me ? k + ':' + (S.me.id || S.me.name || '') : k;   // 조립QC 는 설정을 사람별로 저장
  const q1BadMode = () => 'go';   // v35.66 : '진행 불가' 설정 없앰 — 다름은 확인 후 진행(매니저 알림) · 못 읽음은 미확인 진행 (하나로 통일)   // 불일치 : stop = 진행 불가 · go = 오류 보내고 계속
  if (APPCAM) document.documentElement.classList.add('appcamhtml');
  const canQc1 = () => !!(S.me && !S.pv && !S.mpv);   // v32.53 : 베타 — 전체 직원
  const Q1_CAT = { cpu: 'CPU', mem: '메모리', ssd: '저장장치', hdd: 'HDD', hddX: 'HDD 빠짐' };
  function q1Text(lines, minX) {   // 인식 줄 → 위에서 아래 · 왼쪽에서 오른쪽 순서 글자 (줄마다 한 줄)
    const L = (lines || []).filter(l => l && l[0] && (minX == null || l[1] >= minX)).map(l => ({ t: String(l[0]), x: +l[1], y: (+l[2] + +l[4]) / 2, h: Math.max(1, +l[4] - +l[2]) }));
    L.sort((a, b) => a.y - b.y);
    const rows = [];
    for (const l of L) { const r = rows.find(r => Math.abs(r.y - l.y) < Math.min(r.h, l.h) * 0.6); if (r) { r.items.push(l); r.y = (r.y * (r.items.length - 1) + l.y) / r.items.length; } else rows.push({ y: l.y, h: l.h, items: [l] }); }
    rows.sort((a, b) => a.y - b.y);
    return rows.map(r => r.items.sort((a, b) => a.x - b.x).map(i => i.t).join('\n')).join('\n');
  }
  function q1Merge(P, s1) {   // 전체 글자 + 오른쪽 코드 칸 합치기 (2차 검수 qcRefRead 규칙과 같음)
    if (!P && !s1) return null; if (!P) return s1; if (!s1) return P;
    ['cpu', 'mem', 'ssd', 'hdd'].forEach(k => {
      const a = s1[k], b = P[k]; if (!a) return;
      if (!b || !b.byCode) { P[k] = a; return; }
      if (b.code === a.code) { const o = Object.assign({}, a); if ((b.n || 1) > (o.n || 1)) { o.n = b.n; if (b.chg) o.chg = b.chg; } if (b.chg && !o.chg) o.chg = b.chg; if (b.alt) { o.alt = b.alt; o.part = b.part; o.n = b.n; } P[k] = o; return; }
      if (a.chg && /^변경/.test(a.chg)) P[k] = a;
    });
    if (s1.tags) P.tags = { os: !!(s1.tags.os || (P.tags && P.tags.os)), st: !!(s1.tags.st || (P.tags && P.tags.st)) };
    return P;
  }
  function q1Order(o, txt) {
    for (const c of (o.codes || [])) { const v = String(c[0] || '').replace(/\D/g, ''); if (/^\d{8,9}$/.test(v)) return v; }
    const t = String(txt || '');   // v32.18 : 2로 시작 8자리 = 인터넷 · 1로 시작 9자리 = 매장 · 오픈마켓 주문번호 · '문빈호' 같은 깨진 글자도
    const m = t.match(/(?:주문|문)\s*[번빈변반]\s*호\D{0,8}(\d{8,9})(?!\d)/) || t.match(/(?<![\d-])(2\d{7})(?![\d-])/) || t.split('\n').slice(0, 4).join('\n').match(/(?<![\d-])(1\d{8})(?![\d-])/);   // 위 4줄 안에서만 (아래 품목 줄 숫자 오인 방지)   // 1로 시작 9자리 = 매장 · 오픈마켓 주문
    return m ? m[1] : '';
  }
  const Q1_MARK = /\[\s*1\d{6}\s*\]|\bZ\s?-\s?\d{1,3}\b/;   // v32.02 : 전표 변경 흔적 (음영 줄)
  function q1ParseDoc(o) {   // 전표 한 장(실시간 한 번 또는 고화질 사진) → {order, P}
    const txt = q1OcrNum(q1Text(o.lines)), strip = q1OcrNum(q1Text(o.lines, (o.w || 0) * 0.55));
    let P = null, s1 = null;
    try { P = qcParse(txt); } catch (e) { console.warn('q1 parse', e); }
    try { s1 = qcStripParse(strip); } catch (e) { }
    const M = q1Merge(P, s1) || {};
    try { const L = txt.split('\n'); L.forEach((ln, i) => { if (!/\bZ\s?-\s?\d{1,3}\b/.test(ln)) return;   // v32.09 : 'Z-18' 변경 표시 → 바로 위 3줄 안 부품을 변경으로
      for (let j = i; j >= Math.max(0, i - 3); j--) { const r = qcpFind(L.slice(Math.max(0, j - 1), j + 1).join(' ')); if (!r || !Q1K.includes(r.k)) continue; const it = M[r.k];
        if (it && it.code === r.c) { if (!it.chg) it.chg = '변경 (주문서 Z 표시)'; } else if (!it || !it.code || !q1Reg(it)) M[r.k] = Object.assign(qcpObj(r, ''), { n: 1, chg: '변경 (주문서 Z 표시)' }); break; } }); } catch (e) { }
    try { q1QtyFix(o.lines || [], M); } catch (e) { }
    const bm = (() => { const L8 = String(txt || '').split('\n').slice(0, 8); for (const ln of L8) { const m = ln.match(/^[^가-힣A-Za-z]{0,8}품\s*([1-9]\d?)\s*(?:개|7H|7ㅐ)/); if (m) return m; } return null; })();   // v32.87 : 본체 수 · v33.36 : 위쪽 줄 맨 앞 '품 N개'만 (모델명 숫자 · 둘째 장 글자 제외)
    return { order: q1Order(o, txt), P: M, txt, gone: P && P.gone, mark: Q1_MARK.test(txt), set: qsetFind(txt), body: bm ? +bm[1] : 0 };
  }
  const q1Sig = P => ['cpu', 'mem', 'ssd', 'hdd'].map(k => P && P[k] ? (P[k].code || P[k].name || '?') + 'x' + (P[k].n || 1) + (P[k].chg ? '*' : '') : '').join('|');
  const q1Full = it => (it && it.code && QCP && QCP.get(it.code) && QCP.get(it.code).n) || [it && it.brand ? '[' + it.brand + ']' : '', it && it.name || '', it && it.cap || ''].filter(Boolean).join(' ');

  // ── CMOS 대조 (11/20 실사진 시험: 66칸 중 61 일치 · 오판정 0) ──
  const C1_CF = { '0': '0OoQDU', '1': '1IlL|i', '2': '2Z', '5': '5Ss', '6': '6GbcC', '8': '8BSs&', '9': '9gq' };
  function c1Conf(a, b) { if (a === b) return 0; const A = a.toUpperCase(), B = b.toUpperCase(); if (A === B) return 0; for (const k in C1_CF) { const g = C1_CF[k]; if ((g.includes(a) || g.toUpperCase().includes(A)) && (g.includes(b) || g.toUpperCase().includes(B))) return 1; } return 2; }
  function c1Find(text, tok, lim) {
    const s = text.replace(/\s+/g, ''), t = tok.replace(/\s+/g, ''), n = t.length; let best = null; lim = lim == null ? Math.floor(n / 2) : lim;
    for (let i = 0; i + n <= s.length; i++) { let c = 0, bad = false; for (let j = 0; j < n; j++) { const v = c1Conf(s[i + j], t[j]); if (v === 2) { bad = true; break; } c += v; }
      if (!bad && c <= lim) { const nx = s[i + n] || ''; if (/[0-9]/.test(nx) || (/[FKXGTS]/.test(nx) && !/[A-Z]$/i.test(t)) || (/^[A-Z]$/.test(nx) && /[0-9]$/.test(t) && /[FKXGT]/.test(nx))) continue; if (!best || c < best.c) best = { c, at: i }; if (c === 0) break; } }
    return best;
  }
  function c1CpuFind(text, tok) { const s = text.replace(/\s+/g, ''), re = /Ryzen|Core|Ultra|CPU|Intel|AMD/gi, t = tok.replace(/\s*PLUS/i, ''); let m, best = null;
    while ((m = re.exec(s))) { const w = s.slice(m.index + m[0].length, m.index + m[0].length + 28), f = c1Find(w, t, Math.floor(t.length * 0.6)); if (f && (!best || f.c < best.c)) best = f; } return best; }
  function c1Cpu(t) { const s = String(t || '').replace(/\s*[\r\n]+\s*/g, '|').replace(/\s+/g, '');   /* v36.78 : 줄바꿈은 '|' 로 남김 — '14400' 다음 줄 'Total…' 의 T 를 14400T 로 붙여 읽던 것 막음 */ let m = s.match(/Ryzen(?:Threadripper)?[^0-9]{0,4}?([3579])(?:PRO)?([0-9]{4})(X3D|GT|GE|G|XT|X|F)?/i); if (m) return (m[2] + (m[3] || '')).toUpperCase();
    m = s.match(/Ultra[^0-9]{0,2}([3579S])([0-9]{3})(KF|K|F|H)?(Plus)?/i); if (m) return (m[2] + (m[3] || '')).toUpperCase();
    m = s.replace(/(i[3579]-?[0-9]{3,4})[OoQ]/, '$10').match(/i([3579])-?([0-9]{4,5})(KF|K|F|T)?/); if (m) return (m[2] + (m[3] || '')).toUpperCase(); return null; }
  const C1_MEMS = [4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256];
  function c1Mem(t) { const s = c1MemTot(t), f = t.replace(/\n/g, ' ');   // v32.00 : 총용량 줄이 있어도 슬롯 개수는 같이 셈
    let n = 0, tot = 0; const re = /(?:DDR[45S]_?[AB][12]|DIMM_?[AB][12]?|\b[AB][12])\s*[:：]?\s*([A-Za-z\.]+)\s*([0-9]{1,5})\s*(GB|MB)/g; let r;
    while ((r = re.exec(f))) { const v = r[3].toUpperCase() === 'MB' ? +r[2] / 1024 : +r[2]; if (v >= 2 && v <= 128) { tot += v; n++; } }
    if (s && !s.slots && n && Math.round(tot) === s.v) return { v: s.v, slots: true, n, tot: true }; return s; }
  function c1MemTot(t) { const f = t.replace(/\n/g, ' '); let m = f.match(/Mem\w{0,6}\s*(?:Size|Info)?\s*[:：]?\s*([0-9]{4,6})\s*MB/i); if (m) return { v: Math.round(+m[1] / 1024) };
    m = f.match(/(?:Total\s*)?Mem(?:ory)?\s*(?:Size|Information)?\s*[:：]?\s*([0-9]{1,3})\s*GB(?![0-9])/i); if (m && C1_MEMS.includes(+m[1])) return { v: +m[1] };   // v31.97 : ASRock 'Total Memory 16GB' 등
    m = f.match(/RAM\s*[:：]?\s*([0-9]{1,3})(?:\.[0-9])?\s*(?:GB|\()/i); if (m && C1_MEMS.includes(+m[1])) return { v: +m[1] };
    m = f.match(/RA[MN][A-Z]?\s*[:：]?[^G]{0,40}?(?<![0-9.])([0-9]{1,3})\s*GB(?![0-9])/i); if (m && C1_MEMS.includes(+m[1])) return { v: +m[1] };
    let tot = 0, n = 0; const re = /(?:DDR[45S]_?[AB][12]|DIMM_?[AB][12]?|\b[AB][12])\s*[:：]?\s*([A-Za-z\.]+)\s*([0-9]{1,5})\s*(GB|MB)/g; let r;
    while ((r = re.exec(f))) { const v = r[3].toUpperCase() === 'MB' ? +r[2] / 1024 : +r[2]; if (v >= 2 && v <= 128) { tot += v; n++; } }
    return n ? { v: Math.round(tot), slots: true, n } : null; }
  function c1Cap(gb) { if (gb >= 1800) return Math.round(gb / 1000) + 'TB'; if (gb >= 880) return '1TB'; let b = null, bd = 1e9; for (const x of [128, 240, 250, 256, 480, 500, 512]) { const d1 = Math.abs(gb - x), d2 = Math.abs(gb - x * 0.93132); if (d1 <= 8 && d1 < bd) { b = x; bd = d1; } if (d2 <= 4 && d2 < bd) { b = x; bd = d2; } } return (b || Math.round(gb)) + 'GB'; }   // v36.66 : BIOS 가 GiB 로 보여주는 용량도 (476.9 → 512GB · 465.7 → 500GB · 238.5 → 256GB)
  function c1CapOf(L) { let m;
    if ((m = L.match(/ST([0-9]{3,5})\s*D?M/i))) { const d = m[1].length === 5 ? m[1].slice(0, 4) : m[1]; return { cap: c1Cap(+d), hdd: true }; }
    if ((m = L.match(/\(?([0-9]{3,4})\.[0-9]\s*G/i))) return { cap: c1Cap(+m[1]) };
    if ((m = L.match(/(?<![0-9.])([1-8])\s*TB/i))) return { cap: m[1] + 'TB' };
    if ((m = L.match(/SKC[0-9]{4}[A-Z]?([0-9]{3,4})G/i))) return { cap: c1Cap(+m[1]) };
    if ((m = L.match(/CT([0-9oO]{3,4})[A-Z]/i))) return { cap: c1Cap(+m[1].replace(/o/gi, '0')) };
    if ((m = L.match(/(?<![0-9.])(128|240|250|256|480|500|512|960|1000|2000)\s*G(?:B|8)?\b/i))) return { cap: c1Cap(+m[1]) };
    return null; }
  function c1Disks(t) { const L = t.split('\n'), out = []; let none = false;
    for (let i = 0; i < L.length; i++) { const l = L[i];
      if (/BootManager|Partition|UEFI:|Boot\s*Priority|Boot\s*Sequence/i.test(l)) continue;
      if (!/M\.?2[_A-Z:]|M2_|SATA\w*\s*\d|SATA6G|NVMe|SSD|ST[0-9]{3,5}D?M|[0-9]{3,4}\.[0-9]\s*G/i.test(l)) continue;
      if (/M\.?2_?1?\s*Not\s*Present/i.test(l)) none = true;
      if (/Not\s*Present/i.test(l) && !/[0-9]\s*(G|TB)/i.test(l)) continue;
      let c = c1CapOf(l); if (!c && /[A-Za-z]{3,}/.test(l.replace(/M\.?2|SATA|Port|NotPresent/gi, ''))) { for (let j = 1; j <= 2 && !c && L[i + j]; j++) { const mm = L[i + j].match(/^\W*(?:Help\s*)?([0-9]{3,4}\.[0-9])\s*GB/i); if (mm) c = { cap: c1Cap(+mm[1]) }; } }
      if (c) out.push(Object.assign({ hdd: /ST[0-9]{3,5}D?M|HDD|WD[0-9]{2,3}[A-Z]{2}[A-Z]/i.test(l), line: l }, c));
    }
    if (/Windows\s*1[01]/i.test(t)) { const m = t.match(/([0-9]{3,4})\s*GB\S{0,3}([0-9]{2,4})\s*GB/); if (m) out.push({ cap: c1Cap(+m[1]), hdd: false }); }
    return { list: out, none: none && !out.some(d => !d.hdd) }; }
  // v31.97 : 메인보드 제조사별 CMOS 첫 화면(EZ 모드) — 화면 글자로 제조사를 알아내고, 못 찾은 항목이 어디 있는지 안내
  // (위치는 BIOS 버전 · 해상도마다 달라서 판정은 글자 기준, 위치는 안내용)
  const C1_VENDOR = [   // 순서 중요 : 'EZ Mode' 글자는 여러 회사가 써서 ASUS 는 맨 뒤
    { id: 'ASRock', re: /ASRock|Phantom\s*Gaming|Steel\s*Legend|Storage\s*Configuration|Memory\s*Information/i,
      mem: 'Memory Information', ssd: 'Storage Information / Storage Configuration', cpu: 'System Information' },
    { id: 'MSI', re: /CLICK\s*BIOS|\bMSI\b|M-FLASH|GAME\s*BOOST|Memory\s*Size|BIOS\s*Build\s*Date/i,
      mem: '위쪽 Memory Size', ssd: '왼쪽 [Storage] 탭을 누르면 나옵니다', cpu: '위쪽 CPU' },
    { id: 'GIGABYTE', re: /GIGABYTE|AORUS|AORIS|Ea[sS][yY]\s*Mode|EASYMO|Q-Flash|Smart\s*Fan\s*[56]/i,
      mem: 'Memory 항목', ssd: 'Storage 부분 (SATA · M.2)', cpu: 'CPU 항목' },
    { id: 'BIOSTAR', re: /BIOSTAR|RACING/i, mem: 'Memory 항목', ssd: 'Storage 항목', cpu: 'CPU 항목' },
    // v31.98 : 컴퓨존 메인보드 제조사 목록 추가분 (Colorful · MAXSUN · ECS · NZXT · Supermicro · 산업용) — 대부분 AMI Aptio 화면
    { id: 'Colorful', re: /COLORFUL|iGame|BATTLE[-\s]?AX/i, mem: 'Memory 항목', ssd: 'Storage 항목 (SATA · NVMe)', cpu: 'CPU 항목' },
    { id: 'MAXSUN', re: /MAXSUN|Terminator|iCraft/i, mem: 'Memory 항목', ssd: 'Storage 항목 (SATA · NVMe)', cpu: 'CPU 항목' },
    { id: 'ECS', re: /\bECS\b|Elitegroup|LIVA/i, mem: 'Main 화면 Total Memory', ssd: 'Advanced → Storage', cpu: 'Main 화면 CPU' },
    { id: 'NZXT', re: /NZXT/i, mem: 'Memory Information', ssd: 'Storage Information', cpu: 'System Information' },
    { id: 'Supermicro', re: /Super\s*micro|SMCI|\bX1[1-3][A-Z]{2,4}\b/i, mem: 'Main 화면 Total Memory', ssd: 'Advanced → SATA / NVMe Configuration', cpu: 'Main 화면 CPU' },
    { id: '산업용', re: /Advantech|\bAXLE\b|Khadas/i, mem: 'Main 화면 Total Memory', ssd: 'Advanced → Storage', cpu: 'Main 화면 CPU' },
    { id: 'ASUS', re: /UEFI\s*BIOS\s*Ut[il1]{1,4}ty|EZ\s*Mode|\bASUS\b|\bROG\b|\bTUF\b|\bPRIME\b|Q-Fan|DRAM\s*Statu/i,
      mem: 'Information의 Total Memory · DRAM Status', ssd: 'Storage Information (SATA · M.2/NVMe)', cpu: '맨 위 Information의 CPU' },
    { id: 'AMI', re: /Aptio\s*Setup|American\s*Megatrends/i, mem: 'Main 화면 Total Memory', ssd: 'Advanced → Storage / NVMe', cpu: 'Main 화면 CPU' }];   // 제조사 표시 없는 일반 AMI 화면
  const c1Vendor = t => C1_VENDOR.find(v => v.re.test(t)) || null;
  // v31.84 : 저장장치 제조사 (전표 풀네임 ↔ CMOS 저장장치 줄) · 메모리 개수 (CMOS가 슬롯별로 보여줄 때)
  const Q1_BR = [['Samsung', /samsung|삼성/i], ['WD', /\bWD|western\s*digital|WDS\d|\bSN\d{3}/i], ['SanDisk', /sandisk|샌디스크|optimus|\bSDS/i], ['Crucial', /crucial|마이크론\s*crucial|\bCT\d{3,4}[A-Z]/i],
    ['SK hynix', /hynix|하이닉스|\bHFS\d|platinum\s*P4|gold\s*P3/i], ['Kingston', /kingston|킹스톤|\bSKC\d|\bSNV\d|\bSA400|\bSFYR/i], ['Micron', /micron|\bMTFD/i], ['Seagate', /seagate|씨게이트|\bST\d{3,5}D?M|barracuda|ironwolf|firecuda/i],
    ['Toshiba', /toshiba|도시바|kioxia|키오시아/i], ['Hikvision', /hikvision|하이크비전|\bHS-SSD/i], ['TeamGroup', /team\s*group|팀그룹|t-?force|\bTM8/i], ['Lexar', /lexar|렉사/i], ['ADATA', /adata|\bXPG|\bSX\d{4}/i],
    ['Solidigm', /solidigm|솔리다임|\bSSDPF/i], ['Silicon Power', /silicon\s*power|실리콘파워|\bSPCC/i], ['Netac', /netac|넷악/i], ['Patriot', /patriot|패트리어트/i], ['Transcend', /transcend|트랜센드/i],
    ['Gigabyte', /gigabyte|기가바이트|aorus/i], ['MSI', /\bMSI\b|spatium/i]];
  const q1BrandOf = s => { s = String(s || ''); for (const [n, re] of Q1_BR) if (re.test(s)) return n; return null; };
  function c1Match(t, exp, x) {   // 화면 글자 t 에서 전표 값 exp 찾기 → 항목별 {st: ok|bad|wait, seen, w: 부가 확인}
    x = x || {};
    const res = {}, cpu = c1Cpu(t), mem = c1Mem(t), dk = c1Disks(t);
    if (exp.cpu) { const f = c1CpuFind(t, exp.cpu), d = x => x.replace(/ ?PLUS/i, '').replace(/[A-Z]+$/, ''), sx = x => (x.replace(/ ?PLUS/i, '').match(/[A-Z0-9]*?([A-Z]*)$/) || [])[1] || '';
      if (f) res.cpu = { st: 'ok' }; else if (!cpu) res.cpu = { st: 'wait' }; else { const b = exp.cpu.toUpperCase(); res.cpu = d(cpu) === d(b) ? (sx(cpu) === sx(b) ? { st: 'ok' } : !sx(cpu) ? { st: 'wait' } : { st: 'bad', seen: cpu }) : { st: 'bad', seen: cpu }; } }
    if (exp.mem) { res.mem = !mem ? { st: 'wait' } : mem.v === exp.mem ? { st: 'ok' } : (mem.slots && !mem.tot && mem.v < exp.mem) ? { st: 'wait' } : { st: 'bad', seen: mem.v + 'GB' };
      if (res.mem.st === 'ok' && mem.slots && x.memN) res.mem.w = mem.n === x.memN ? { st: 'ok' } : { st: 'diff', seen: mem.n + '개' }; }
    if (exp.hddX) { const h = dk.list.filter(d => d.hdd); res.hddX = h.length ? { st: 'bad', seen: h.map(d => d.cap).join('+') + ' 있음' } : { st: 'ok' }; }
    for (const k of ['ssd', 'hdd']) if (exp[k] && exp[k].length) { const have = dk.list.filter(d => k === 'hdd' ? d.hdd : !d.hdd).map(d => d.cap);
      const miss = exp[k].filter(c => { const i = have.indexOf(c); if (i >= 0) { have.splice(i, 1); return false; } return true; });
      res[k] = !miss.length ? { st: 'ok' } : (k === 'ssd' && dk.none) ? { st: 'bad', seen: '저장장치 없음' } : have.length ? { st: 'bad', seen: have.join('+') } : { st: 'wait' };
      const eb = (x[k + 'Br'] || []).filter(Boolean);
      if (res[k].st === 'ok' && eb.length) { const sb = [...new Set(dk.list.filter(d => k === 'hdd' ? d.hdd : !d.hdd).map(d => q1BrandOf(d.line)).filter(Boolean))];
        res[k].w = eb.every(b => sb.includes(b)) ? { st: 'ok' } : sb.length ? { st: 'diff', seen: sb.join('+') } : null; } }
    return res;
  }
  const q1GB = s => { const m = String(s || '').match(/(\d+(?:\.\d+)?)\s*(TB|GB)/i); return m ? +m[1] * (/T/i.test(m[2]) ? 1000 : 1) : 0; };
  function q1Expect(P) {   // 확인한 전표 → CMOS에서 찾을 값
    const E = {}, full = it => q1Full(it);
    if (P.cpu) { const n = full(P.cpu) + ' ' + (P.cpu.name || ''); let m;
      if (/울트라|ultra/i.test(n)) { const L = n.match(/(?<![\dA-Z])(\d{3}(?:KF|K|F|H)?)(?![\dA-Z])/gi); if (L) E.cpu = L[L.length - 1].toUpperCase(); }
      if (!E.cpu) { const cd = String(P.cpu.code || ''), L = [...n.matchAll(/(?<![\dA-Z])(\d{4,5}X3D|\d{4,5}(?:GT|GE|XT|KF|K|F|G|X|T)?)(?![\dA-Z])/gi)].map(x => x[1].toUpperCase());
        const ok = L.filter(v => !(/^\d+$/.test(v) && (v.length === 5 && !/^1[0-4]\d{3}$/.test(v) || (cd && cd.endsWith(v)))));   // v33.61 : 제품코드 조각(1290954 → 90954)을 CPU 모델로 잡던 문제
        if (ok.length) E.cpu = ok[0]; else if (L.length) { q1Log('cpu-exp', 'CPU 모델 못 찾음: ' + n.slice(0, 120)); } } }
    const parts = k => [P[k]].concat(P[k].extraO || []);
    if (P.mem) { let tot = 0; parts('mem').forEach(o => { const g = q1GB(o.cap || full(o)); if (g) tot += g * Math.max(1, o.n || 1); }); if (tot) E.mem = Math.round(tot); }
    if (P.gone && P.gone.hdd && !P.hdd) E.hddX = 1;   // v32.02 : HDD 빠짐 = 화면에 HDD가 있으면 불일치
    for (const k of ['ssd', 'hdd']) if (P[k]) { const L = []; parts(k).forEach(o => { const g = q1GB(o.cap || full(o)); if (g) for (let i = 0; i < Math.max(1, o.n || 1); i++) L.push(c1Cap(g)); }); if (L.length) E[k] = L; }
    return E;
  }
  function q1Expect2(P) {   // 부가 확인 값 : 메모리 개수 · 저장장치 제조사
    const X = {}, full = it => q1Full(it) + ' ' + (it.brand || '');
    if (P.mem) { const L = [P.mem].concat(P.mem.extraO || []), G = L.filter(o => q1GB(o.cap || q1Full(o)) > 0);   // v33.65 : 용량을 못 읽는 줄(빠진 부품 · 다른 부품)은 개수에서 뺌 — 용량 합계와 같은 줄만 셈
      X.memN = (G.length ? G : L.slice(0, 1)).reduce((a, o) => a + Math.max(1, o.n || 1), 0);
      { const tot = (G.length ? G : L).reduce((a, o) => a + q1GB(o.cap || q1Full(o)) * Math.max(1, o.n || 1), 0), per = X.memN ? tot / X.memN : 0;   // v33.66 : 이상한 값 확인 — 한 개 용량이 말이 안 되면 개수 확인을 빼고 기록
        if (tot && (X.memN > 8 || ![2, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128].includes(per))) { try { q1Log('sanity', '메모리 개수 확인 필요: 합계 ' + tot + 'GB / ' + X.memN + '개 → 개수 확인 안 함 | ' + L.map(o => (o.code || '?') + 'x' + (o.n || 1)).join(', ')); } catch (e) { } delete X.memN; } }
      if (G.length < L.length) try { q1Log('mem-extra', 'GB 없는 메모리 줄 제외: ' + L.filter(o => !G.includes(o)).map(o => (o.code || '?') + ' ' + String(q1Full(o) || '').slice(0, 50)).join(' / ')); } catch (e) { } }   // v32.00 : 섞인 메모리도 총 개수
    for (const k of ['ssd', 'hdd']) if (P[k]) X[k + 'Br'] = [P[k]].concat(P[k].extraO || []).map(o => q1BrandOf(full(o)));
    return X;
  }
  const q1MakerOf = it => { if (!it) return ''; const f = String(q1Full(it) || ''), m = f.match(/^\s*\[([^\]]{1,14})\]/); return (m && m[1]) || (it.brand ? String(it.brand).slice(0, 14) : ''); };   // v33.3 : 제조사 (사양 요약표)
  const q1ExpLabel = (k, E) => k === 'hddX' ? '없어야 함' : k === 'cpu' ? E.cpu : k === 'mem' ? E.mem + 'GB' : (E[k] || []).join(' + ');

  // ── 화면 (v31.80 : 단계별 전체 화면 카메라 · 가까이 읽기 → 틀 맞춰 찍기) ──
  // 흐름 : 시작 → ① 전표 (가까이 읽기 → 틀 맞춰 찍기) → ② CMOS (가까이 읽기 → 틀 맞춰 찍기, 1~2장) → 비교·확정 → ③ 본체 자유 촬영 → 마감
  const Q1K = ['cpu', 'mem', 'ssd', 'hdd'];
  if (/[?&]qtest=1/.test(location.search)) window.__q1t = { qcpSet: r => qcpSet(r), qcParse: t => qcParse(t), q1Expect: P => q1Expect(P), q1Expect2: P => q1Expect2(P), c1Match: (t, e, x) => c1Match(t, e, x), q1DocLike: (Q, t) => q1DocLike(Q, t), q1MbVga: (Q, t) => (q1MbVga(Q, t), Q), mbv: t => Q1_MBV.filter(v => v[1].test(t)).map(v => v[0]), vgaShort: n => qxVgaShort(n), vendor: t => (c1Vendor(String(t || '').replace(/[\[【][^\]】\n]{0,24}[\]】]/g, ' ')) || {}).id || '' };   // v33.66 : 시험 묶음 (tests/qc1) — 주소에 ?qtest=1 일 때만
  function q1Reset() { S.q1 = { step: 'start', ph: 'read', order: '', ordC: null, items: {}, cand: {}, E: null, E2: {}, cm: {}, bad: {}, w: {}, cov: {}, fitC: null, shots: 0, cshots: 0, msg: '', last: S.q1 && S.q1.last, czLast: S.q1 && S.q1.czLast }; }
  const q1B = () => window.PCABCam || null;
  function q1Call(fn, ...a) { try { const b = q1B(); if (b && typeof b[fn] === 'function') return b[fn](...a); } catch (e) { console.warn('PCABCam.' + fn, e); } }
  const q1Frame = s => q1Call('frame', s);
  function q1CamRestart(Q) {   // v33.57 : 카메라 다시 켜기 — 1분에 3번까지
    const now = Date.now(); Q.camRs = (Q.camRs || []).filter(t => now - t < 60000); if (Q.camRs.length >= 3) return false; Q.camRs.push(now);
    const m = Q.camMode || 'doc'; try { q1Call('stop'); } catch (e) { } setTimeout(() => { if (S.q1 === Q && S.view === 'qc1') { q1Cam(true, m); Q.camMode = m; } }, 350); return true; }
  document.addEventListener('visibilitychange', () => { const Q = S.q1; if (document.hidden || !APPCAM || S.view !== 'qc1' || !Q || !Q.camMode) return; setTimeout(() => { if (!document.hidden && S.q1 === Q && Q.camMode) { q1Cam(true, Q.camMode); if (Q.asking || Q.busyShot) q1Call('pause', true); } }, 300); });   // v33.57 : 앱으로 돌아오면 카메라 다시 연결
  const Q1_RT = { '34': '3:4', '916': '9:16', full: 'Full' };   // v35.84 : 사진 비율 (삼성 카메라처럼 · 앱 setRatio 필요)
  const q1RtOk = () => Q1V2 && typeof (q1B() || {}).setRatio === 'function';
  const q1Rt = () => { let v = ''; try { v = localStorage.getItem(q1PK('q1ratio')) || ''; } catch (e) { } return Q1_RT[v] ? v : '916'; };
  function q1RtSet(Q, v) { if (!Q1_RT[v]) return; try { localStorage.setItem(q1PK('q1ratio'), v); } catch (e) { } q1Call('setRatio', v); q1FBApply(); Q.torch = false; q1Snd('pop');
    $$('.q1rt').forEach(x => x.textContent = Q1_RT[v]); const p = $('.q1rtp'); if (p) p.remove(); const pf = $('#q1pf'); if (pf) pf._k = '';
    setTimeout(() => { if (S.q1 !== Q) return; q1Call('exposure', Q.step === 'cmos' ? -0.7 : 0); q1ZoomRe(Q); const t = $('.q1tor'); if (t) t.classList.remove('on'); const f = $('#q1pf'); if (f) f._k = ''; q1Paint(); }, 600); }
  // v35.84 : 절전 대기 — 주문서 읽기 단계에서 90초 동안 주문번호가 안 보이면 인식 멈추고 검은 화면 (OLED 전력↓) · 누르면 바로 복귀 (카메라는 켜진 채)
  const Q1_IDLE_MS = 90000;
  const q1IdleCan = Q => APPCAM && Q1V2 && S.view === 'qc1' && S.q1 === Q && Q.step === 'doc' && Q.ph === 'read' && !Q.order && !Q.asking && !Q.chgAsk && !Q.busyShot && !Q.practice && !document.hidden && !$('.q1ask,.q1-menu,.q1vs,.q1rtp');
  function q1IdleWake(Q) { const el = $('.q1idle'); if (el) el.remove(); if (!Q) return; Q.idleAt = Date.now(); if (Q.idle) { Q.idle = 0; if (S.q1 === Q && S.view === 'qc1' && Q.camMode) q1Call('pause', false); } }
  function q1IdleTick() { const Q = S.q1; if (!Q) { q1IdleWake(null); return; }
    const sig = Q.step + '|' + Q.ph + '|' + (Q.order || ''); if (Q.idleSig !== sig) { Q.idleSig = sig; Q.idleAt = Date.now(); }
    if (Q.idle) { if (!q1IdleCan(Q) && !document.hidden) return q1IdleWake(Q); q1Call('pause', true); return; }
    if (!q1IdleCan(Q)) { Q.idleAt = Date.now(); return; }
    if (Date.now() - (Q.idleAt || Date.now()) < Q1_IDLE_MS) return;
    Q.idle = 1; q1Call('pause', true); q1Call('torch', false); Q.torch = false; const L = Q.last;
    const d = document.createElement('div'); d.className = 'q1idle'; d.innerHTML = `<div class="m">☾</div><div class="a">절전 대기 중</div><div class="b">화면 아무 곳이나 누르면<br>바로 주문서를 읽어요</div>${L && L.order ? `<div class="c">방금 검수 ${esc(L.order)}</div>` : ''}`;
    d.onclick = e => { e.preventDefault(); e.stopPropagation(); q1IdleWake(Q); const t = $('.q1tor'); if (t) t.classList.remove('on'); q1Paint(); }; document.body.appendChild(d); q1Log('idle', '90s'); }
  if (APPCAM && Q1V2) { setInterval(q1IdleTick, 3000); document.addEventListener('pointerdown', () => { const Q = S.q1; if (Q && !Q.idle) Q.idleAt = Date.now(); }, true); }
  const q1FB = () => Q1V2 && q1RtOk() && q1Rt() === '916';   // v36.68 : 9:16 = 카메라 화면 꽉 채움 (사진 · 글자 읽기는 그대로) · 3:4 는 예전처럼 맞춤
  function q1FBApply() { const on = q1FB(); document.documentElement.classList.toggle('q1fb', on); if (Q1V2) q1Call('setFit', !on); }
  function q1Cam(on, mode) { if (on) { if (Q1V2) { q1FBApply(); const b = q1B(); if (b && typeof b.czSkinSet === 'function' && (q1Call('czSkinGet') || 'A') !== 'A') q1Call('czSkinSet', 'A'); }   /* v36.74 : 사진 업로드 화면 A 고정 */ if (q1RtOk()) q1Call('setRatio', q1Rt()); q1Call('start', 100, mode); } else q1Call('stop'); q1Immersive(on); }   // v35.59 : 조립QC = 보이는 화면 = 찍히는 사진 (앱 1.0.6~)
  // v32.07 : 카메라 화면은 상태바까지 꽉 차게 · 상태바/아래 막대 높이만큼 버튼을 띄움
  function q1Immersive(on) { q1Call('immersive', !!on); setTimeout(() => { let I = { t: 24, b: 24 }; try { I = JSON.parse(q1Call('insets') || '{}'); } catch (e) { } const R = document.documentElement.style; R.setProperty('--sat', (on ? Math.round(+I.t || 24) : 0) + 'px'); R.setProperty('--sab', (on ? Math.round(+I.b || 0) : 0) + 'px'); const Q = S.q1; if (Q) { Q.bandSig = ''; q1Band(); } }, 250); }
  // v32.07 : 사진 파일 이름 = 주문번호-1, -2, -3 … (전표 → CMOS → 본체 순서)
  const q1TagCm = Q => { const n = Q.cmPic = (Q.cmPic || 0) + 1, od = Q.order || '주문없음'; return 'CMOS_' + od + '|' + od + '_CMOS-' + n; };   // v33.13 : 파일 이름 = 주문번호_CMOS
  const q1FreeTag = Q => { const L = Q.liveO; return q1CmWait(Q) && L && Date.now() - L.t < 1600 && q1CmosLike(Q, L) ? q1TagCm(Q) : q1Tag('본체', Q); };   // v36.77 : 찍기 직전 화면이 CMOS 면 파일 이름도 CMOS (NAS 포함)
  const q1Tag = (kind, Q) => kind + '_' + (Q.order || '수동') + '|' + (Q.order || '주문없음') + '-' + (Q.picN = (Q.picN || 0) + 1);
  const q1Reg = it => !!(it && it.code && QCP && QCP.has(it.code));
  const q1PAlt = P => { const ks = Object.keys(P).filter(k => P[k] && P[k].alt); if (!ks.length) return null; const A = Object.assign({}, P); ks.forEach(k => { A[k] = P[k].alt; }); return A; };   // v32.87 : 기본 사양(일부 본체만 변경일 때)
  function q1DocLike(Q, txt) {   // v33.56 : 주문서 화면인지 — 주문번호 · [부품] 표시 · 상품 코드(7자리) 여러 개
    const t = String(txt || ''); if (!t) return false;
    if (Q.order && t.includes(Q.order)) return true;
    if ((t.match(/[\[【]\s*(CPU|메모리|SSD|HDD|메인보드|그래픽|파워|케이스|쿨러|운영체제|조립비|추천조립)/gi) || []).length >= 2) return true;
    if ((t.match(/(?<![\d.])1\d{6}(?![\d.])/g) || []).length >= 3) return true;
    return /주문번호|고\s*객\s*명|합계금액|운송방법/.test(t); }
  function q1CmMatch(Q, txt) { const R = c1Match(txt, Q.E, Q.E2); if (Q.EA) { const RA = c1Match(txt, Q.EA, Q.E2A); Object.keys(Q.E).forEach(k => { if (JSON.stringify(Q.E[k]) === JSON.stringify(Q.EA[k])) return; if (RA[k] && RA[k].st === 'ok' && !(R[k] && R[k].st === 'ok')) { R[k] = RA[k]; (Q.altHit = Q.altHit || {})[k] = 1; } else if (R[k] && R[k].st === 'ok' && Q.altHit) delete Q.altHit[k]; }); } return R; }
  const q1P = Q => { const P = {}; Q1K.forEach(k => { const x = Q.items[k]; if (x) P[k] = x.extra && x.extra.length ? Object.assign({}, x.it, { extraO: x.extra }) : x.it; }); if (Q.gone) P.gone = Q.gone; return P; };
  const q1Short = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  // v35.52 : 조립QC 일반 촬영 모드 — 주문번호만 읽고 사양 대조 없이 촬영 (사람별 저장 · 주문번호 읽기 전에만 전환)
  const q1GenOn = () => { if (!Q1V2) return false; try { return localStorage.getItem(q1PK('q1nochk')) === '1'; } catch (e) { return false; } };   // v36.80 : 설정 '검수 끄기' (폰마다 · 기본 꺼짐) — 켜면 주문번호만 읽고 바로 사진 · 사양 · CMOS 대조 · 미구매 질문 없음
  const q1G = Q => !!(Q1V2 && Q && !Q.practice && (Q.order ? Q.gen : q1GenOn()));
  const q1CmWait = Q => !!(Q1V2 && Q && !Q.practice && !Q.gen && Q.step === 'free' && Q.E && (Object.keys(Q.E).length || (Q.miss || []).length) && !Q.cmDone && !Q.result);
  const Q1PART_MS = 5000;   // v36.77 : 주문번호를 읽고 5초가 지나도 못 읽은 부품이 있으면 [다음] 열기 (못 읽은 부품은 CMOS 사진에서 꼭 물음)
  const q1DocMiss = Q => ['cpu', 'mem', 'ssd'].filter(k => !(Q.items && Q.items[k]) && !(Q.nob && Q.nob[k]));
  const q1DocPart = Q => !!(Q1V2 && Q && !Q.practice && !Q.gen && Q.step === 'doc' && Q.order && Q.ordAt && Date.now() - Q.ordAt > Q1PART_MS && q1DocMiss(Q).length);
  const q1SpecStr = Q => Q1K.map(k => Q.items && Q.items[k] ? k + ':' + (Q.items[k].it.code || '?') + 'x' + (Q.items[k].it.n || 1) + (Q.items[k].it.chg ? '*' : '') : '').filter(Boolean).join(' ');   // v36.76 : 사진 단계 · 아직 CMOS 사진으로 대조 안 함
  const Q1CMS = [/BIOS/i, /UEFI/i, /EZ\s*Mode|Advanced\s*Mode/i, /\bCPU\s*(Type|Name|Speed|정보)?\s*[:：]|Processor/i, /Memory\s*(Size|Info\w*|Speed)?\s*[:：]|Total\s*Memory|DRAM\s*(Freq|Status|Info)/i, /Storage\s*(Info|Config)|SATA\s*(Info|Config)/i, /Boot\s*(Priority|Menu|Option)/i, /System\s*(Date|Time|Info)/i, /Temperature|Voltage|°C|℃|\bRPM\b/i];   // v36.76 : CMOS 화면에만 나오는 말
  const Q1CMW = [/NVMe/i, /M\.2_\d/i, /SATA\d?G?_?\d\s*[:：]?/i, /Language|\bEsc\b|\bF[1-9]\b/i];   // 보드 인쇄 · SSD 라벨에도 나올 수 있는 말
  function q1CmosLike(Q, o) {   // v36.76 : 찍은 사진이 CMOS 화면인지 (주문서 · 본체 사진은 아님) — 본체 사진을 CMOS 로 잘못 보면 엉뚱한 확인 창이 뜨므로 깐깐하게
    if (!o || !Array.isArray(o.lines) || !o.lines.length) return false;
    const txt = q1Text(o.lines); if (txt.replace(/\s/g, '').length < 12 || q1DocLike(Q, txt)) return false;
    const st = Q1CMS.filter(r => r.test(txt)).length, wk = Q1CMW.filter(r => r.test(txt)).length;
    if (st >= 2) return true; if (!st && !wk) return false;
    let R = {}; try { R = q1CmMatch(Q, txt) || {}; } catch (e) { }
    const hit = Object.keys(Q.E || {}).filter(k => R[k] && (R[k].st === 'ok' || R[k].st === 'bad')), cm = hit.some(k => k === 'cpu' || k === 'mem');
    return st >= 1 && (wk >= 1 || hit.length >= 1) || wk >= 1 && cm || wk >= 2 && hit.length >= 1; }
  const q1DocDone = Q => !!(Q.order && (q1G(Q) || ['cpu', 'mem', 'ssd'].every(k => Q.items[k] || (Q.nob && Q.nob[k]))));   // v32.22 : 미구매 표시한 부품은 없어도 됨
  const q1NobLab = k => k === 'mem' ? '메모리 미구매 · 테스트 메모리 (대조 안 함)' : (Q1_CAT[k] || k) + ' 미구매 · 고객 부품 (대조 안 함)';

  // ── v31.85 : AR 표시 (카메라에 비친 글자 위에 체크) · 효과음 · 완료 효과 — 깔끔하게, 처음 잡힐 때만 톡 ──
  let Q1AC = null;
  function q1Snd(kind, quiet) {   // 짧고 경쾌한 소리 (휴대폰 안에서 바로 만듦) + 진동 (quiet = 진동 없음)
    if (!quiet) q1Call('vibrate', { pop: 80, done: 140, bad: 260, shot: 220 }[kind] || 20);
    try {
      Q1AC = Q1AC || new (window.AudioContext || window.webkitAudioContext)(); if (Q1AC.state === 'suspended') Q1AC.resume();
      const now = Q1AC.currentTime, N = { pop: [[880, 0, .07], [1320, .06, .09]], bad: [[330, 0, .12], [262, .13, .16]], done: [[784, 0, .09], [988, .08, .09], [1319, .16, .16]], shot: [[2400, 0, .05], [1500, .04, .06], [900, .11, .12], [1800, .24, .05], [1100, .28, .10]] }[kind] || [];
      N.forEach(([f, t0, d]) => { const o = Q1AC.createOscillator(), g = Q1AC.createGain(); o.type = kind === 'bad' ? 'triangle' : 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, now + t0); g.gain.exponentialRampToValueAtTime(kind === 'shot' ? 0.6 : kind === 'done' ? 0.4 : 0.22, now + t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, now + t0 + d);
        o.connect(g); g.connect(Q1AC.destination); o.start(now + t0); o.stop(now + t0 + d + 0.02); });
    } catch (e) { q1Call('beep', kind === 'bad' ? 'bad' : 'ok'); }
  }
  let q1CheerAt = 0;
  function q1Cheer(txt, bad, info) {   // 화면 가운데 큰 체크 한 번 (info = 주황 알림 1.6초) · 겹치면 차례로
    const wait = Math.max(0, q1CheerAt - Date.now()), st = S.q1 && S.q1.step; q1CheerAt = Date.now() + wait + (info ? 1700 : 1000);
    if (wait) return setTimeout(() => { if (S.q1 && S.q1.step === st && !S.q1.chgAsk) q1CheerShow(txt, bad, info); }, wait);   // 단계가 바뀌었거나 확인 카드가 떠 있으면 버림
    q1CheerShow(txt, bad, info);
  }
  function q1CheerShow(txt, bad, info) {
    const host = $('#q1lay') || $('.q1c'); if (!host) return;
    const el = document.createElement('div'); el.className = 'q1cheer' + (bad ? ' bad' : '') + (info ? ' info' : ''); el.innerHTML = `<i>${bad || info ? '!' : '✓'}</i><b>${esc(txt)}</b>`;
    host.appendChild(el); setTimeout(() => el.remove(), info ? 1700 : 1000);
  }
  function q1Flash() { const host = $('.q1c'); if (!host) return; const el = document.createElement('div'); el.className = 'q1flash'; host.appendChild(el); setTimeout(() => el.remove(), 260); q1Snd('shot'); }
  const q1Dig = s => String(s || '').replace(/\s+/g, '').toUpperCase();
  function q1Ar(o) {
    const Q = S.q1, layer = $('#q1ar'); if (!layer) return;
    const M = [], L = o.lines || [], SL = o.sl || [], SC = o.sc || [];
    const box = (i, arr) => arr[i] && arr[i].length === 4 ? arr[i] : null;
    const add = (id, b, kind, label) => { if (b) M.push({ id, b, kind, label, ul: Q.step === 'cmos' ? String(id).slice(1).replace(/X$/, '') : '' }); };
    const findLine = test => { for (let i = 0; i < L.length; i++) if (test(String(L[i][0] || ''))) { const b = box(i, SL); if (b) return b; } return null; };
    if (Q.step === 'doc') {
      if (Q.order && q1V(Q, 'order')) { let b = null; (o.codes || []).forEach((c, i) => { if (!b && String(c[0] || '').replace(/\D/g, '') === Q.order) b = box(i, SC); }); add('order', b || findLine(s => q1Dig(s).includes(Q.order)), 'ok', null); }
      Q1K.forEach(k => { const x = Q.items[k]; if (!x || !x.it.code || !q1V(Q, k)) return; const nw = Q.arNew && Q.arNew[k] && Date.now() - Q.arNew[k] < 1800;
        const cd = String(x.it.code); add('d' + k, findLine(s => q1Dig(s).includes(cd)) || findLine(s => { const d = String(s).replace(/\D/g, ''); return cd.length >= 7 && (d.includes(cd.slice(-6)) || d.includes(cd.slice(0, 6))); }), x.reg ? 'ok' : 'warn', nw ? Q1_CAT[k] + ' ' + q1Short(q1Full(x.it), 18) : (x.reg ? null : '미등록 코드')); });
    } else if (Q.step === 'cmos' && Q.E) {
      Object.keys(Q.E).forEach(k => { const s = Q.cm[k], w = Q.w[k]; if (!s || (s === 'ok' && !q1V(Q, '@' + k))) return;
        const exp = q1ExpLabel(k, Q.E), bad = s === 'bad', seen = bad ? q1Dig(Q.bad[k].seen) : '';
        let b = null;
        if (k === 'cpu') b = bad ? findLine(s2 => seen && q1Dig(s2).includes(seen)) : findLine(s2 => q1Dig(s2).includes(q1Dig(Q.E.cpu).replace(/[A-Z]+$/, '')));
        else if (k === 'mem') b = findLine(s2 => /mem|ram|ddr|dimm/i.test(s2) && /\d\s*(GB|MB)/i.test(s2)) || findLine(s2 => /\d{4,6}\s*MB/i.test(s2));
        else { if (k === 'hddX' && !bad) return; const want = bad ? String(Q.bad[k].seen).replace(/\s*있음$/, '').split('+') : [].concat(Q.E[k] || []), hk = k === 'hdd' || k === 'hddX'; b = findLine(s2 => { const c = c1CapOf(s2); return c && want.includes(c.cap) && hk === !!(c.hdd || /HDD/i.test(s2)); }); }
        if (b) b = b.slice(); add('c' + k, b, bad ? 'bad' : w && w.st === 'diff' ? 'warn' : 'ok', bad ? null : w && w.st === 'diff' ? (k === 'mem' ? '개수 확인' : '제조사 확인') : null); });
    }
    if (Q.step === 'doc') {   // v32.50 : 네비 AR — 읽은 줄 밑에 빛나는 선 + 줄 왼쪽 위에 떠 있는 표지판 (줄 따라 움직임)
      const capOf = it => { const m = String(it.cap || q1Full(it) || '').match(/(\d+(?:\.\d+)?\s*(?:TB|GB))/i); return m ? m[1].replace(/\s/g, '').toUpperCase() : ''; };
      const cpuOf = it => { const m = String(q1Full(it) || '').match(/(?<![\dA-Za-z])(\d{4,5}X3D|\d{4,5}(?:GT|GE|XT|KF|K|F|G|X|T)?)(?![\dA-Za-z])/i) || String(q1Full(it) || '').match(/울트라\s*\d.*?(\d{3}[A-Z]{0,2})(?![\dA-Za-z])/i); return m ? m[1] : ''; };
      M.forEach(m => { m.nv = 1;
        if (m.id === 'order') { m.label = '주문 ' + Q.order + (Q1V2 && (Q.bodyN || 1) > 1 && !Q.set ? ' · 본체 ' + Q.bodyN + '대' : ''); m.cat = 'ord'; return; }
        const k = m.id.slice(1), x = Q.items[k]; if (!x) return; const c = q1Chg(x.it), SHN = { cpu: 'CPU', mem: '메모리', ssd: '저장장치', hdd: 'HDD' }[k] || k;
        const val = k === 'cpu' ? cpuOf(x.it) : k === 'mem' ? q1MemLab(x.it) : capOf(x.it);
        m.cat = k; if (m.kind === 'warn') m.label = SHN + ' 미등록'; else { m.label = SHN + (val ? ' ' + val : ''); if (c) { m.kind = 'chg'; m.chg = c; } } });
      if (Q.set) { const c7 = Q.set.c, b = findLine(s2 => { const d = String(s2).replace(/\D/g, ''); return d.includes(c7) || d.includes(c7.slice(-6)); }); if (b) M.push({ id: 'set', b, kind: 'set', cat: 'set', label: '본체 ' + qsetShort(Q.set).replace(/\s*\(.*$/, '') + (Q1V2 && (Q.bodyN || 1) > 1 ? ' · ' + Q.bodyN + '대' : ''), nv: 1 }); }   // v33.46 : 조립QC — 본체 수량
      const T = Q.tags || {}, hasC = (s2, L2) => L2.some(c => new RegExp('(?<!\\d)' + c + '(?!\\d)').test(s2));
      if (T.os) { const b = findLine(s2 => hasC(s2, QC_TAG.os) || /운영체제|Windows\s?1[01]|윈도우/i.test(s2)); if (b) M.push({ id: 'os', b, kind: 'os', cat: 'os', label: 'O/S 설치', nv: 1 }); }
      if (T.st) { const b = findLine(s2 => hasC(s2, QC_TAG.st) || /안정화/.test(s2)); if (b) M.push({ id: 'st', b, kind: 'st', cat: 'st', label: T.osdel ? '안정화+O/S삭제' : '안정화', nv: 1 }); }
      M.forEach(m => { const [, y0, , y1] = m.b, cy = (y0 + y1) / 2, hh = Math.max(0.01, y1 - y0);   // 같은 줄(높이)의 왼쪽 글자까지 넓혀 줄 전체에 밑줄
        let x0 = m.b[0], x1 = m.b[2]; SL.forEach(b => { if (!b || b.length !== 4) return; const c2 = (b[1] + b[3]) / 2; if (Math.abs(c2 - cy) < hh * 0.9) { x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[2]); } }); m.b = [x0, m.b[1], x1, m.b[3]]; });
      Q.arTags = { os: M.some(m => m.id === 'os'), st: M.some(m => m.id === 'st'), set: M.some(m => m.id === 'set') };
      if (Q.ph === 'read' && !Q1V2 && !layer.querySelector('.q1scan')) {   /* v35.54 : 조립QC 는 위에서 내려오는 스캔 줄 없음 */ const sc = document.createElement('div'); sc.className = 'q1scan'; layer.appendChild(sc); }
    }
    const now = Date.now(); Q.arSeen = Q.arSeen || {};
    M.forEach(m => {
      Q.arSeen[m.id] = now;
      let el = layer.querySelector('[data-m="' + m.id + '"]');
      if (!el) { el = document.createElement('div'); el.dataset.m = m.id; el.innerHTML = '<s></s><i></i><b></b>'; layer.appendChild(el); requestAnimationFrame(() => el.classList.add('in')); }
      el.className = 'q1m ' + m.kind + (m.nv ? ' nv c-' + (m.cat || 'ord') : m.ul ? ' ul c-' + m.ul : m.b[0] > 0.45 ? ' r' : '') + (el.classList.contains('in') ? ' in' : '');   // v32.88 : CMOS = 색 밑줄
      if (m.nv && el._b) { const o2 = el._b, dz = 0.012; if (Math.abs(m.b[1] - o2[1]) < dz && Math.abs(m.b[3] - o2[3]) < dz && Math.abs(m.b[0] - o2[0]) < dz && Math.abs(m.b[2] - o2[2]) < dz) m.b = o2; }   // v32.94 : 조금 흔들리는 건 무시 (칩이 꿈틀거리지 않게)
      el._b = m.b;
      const [x0, y0, x1, y1] = m.b, pad = 0.006;
      if (m.nv) el.style.setProperty('--lx', Math.round((x0 - pad) * layer.clientWidth) + 'px');   // v32.50 : 표지판은 화면 왼쪽 한 줄로
      el.style.left = ((x0 - pad) * 100) + '%'; el.style.top = ((y0 - pad) * 100) + '%'; el.style.width = ((x1 - x0 + pad * 2) * 100) + '%'; el.style.height = ((y1 - y0 + pad * 2) * 100) + '%';
      el.querySelector('i').textContent = m.kind === 'bad' ? '✕' : m.kind === 'warn' ? '!' : '✓';
      const lb = el.querySelector('b'); if (m.nv) lb.innerHTML = esc(m.label || '') + (m.chg ? '<em>' + esc(m.chg) + '</em>' : ''); else lb.textContent = m.label || ''; lb.style.display = m.label ? '' : 'none';
    });
    layer.querySelectorAll('.q1m').forEach(el => { if (now - (Q.arSeen[el.dataset.m] || 0) > 700) el.remove(); });
    if (!(Q.step === 'doc' && Q.ph === 'read')) layer.querySelectorAll('.q1scan').forEach(el => el.remove());
  }

  // v31.94 : 앱 업데이트 알림 · 처음 사용 안내
  const Q1_APK_OLD = 'https://github.com/kic02309/PCAssemblyBuild/releases/download/apk-latest/PCAB-Cam.apk';
  const Q1_APK_QC = 'https://github.com/kic02309/PCAssemblyBuild/releases/download/apk-qc/JoripQC.apk';   // v35.59 : 모바일 웹 '앱 받기' = 조립QC
  const Q1_APK = APPCAM && !IS_QC ? Q1_APK_OLD : Q1_APK_QC;   // 예전 앱 안 업데이트만 예전 링크
  let Q1UPD = '', q1UpdChecked = false;
  // v35.62 : 조립QC 받기 = 버전 붙은 파일(JoripQC_1.0.N.apk) — 릴리스에서 찾고, 없으면 고정 이름
  let q1QcUrl = '';
  async function q1QcDlUrl() {
    if (q1QcUrl) return q1QcUrl;
    try { const r = await fetch('https://api.github.com/repos/kic02309/PCAssemblyBuild/releases/tags/apk-qc', { headers: { Accept: 'application/vnd.github+json' } });
      if (r.ok) { const a = ((await r.json()).assets || []).find(x => /^JoripQC_1\.0\.\d+\.apk$/.test(x.name)); if (a) return (q1QcUrl = a.browser_download_url); } } catch (e) { }
    return Q1_APK_QC; }
  async function q1Dl(e) { if (e) e.preventDefault(); location.href = await q1QcDlUrl(); }
  async function q1UpdCheck() {
    if (q1UpdChecked || !APPCAM) return; q1UpdChecked = true;
    try {
      const mine = +(q1Call('versionCode') || 0) || +(String(q1Call('version') || '').split('.').pop()) || 0;
      const r = await fetch('https://api.github.com/repos/kic02309/PCAssemblyBuild/releases/tags/' + (APPCAM && !IS_QC ? 'apk-latest' : 'apk-qc') + '', { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) return; const j = await r.json(), m = String(j.name || '').match(/1\.0\.(\d+)/); const va = (j.assets || []).find(x => /^JoripQC_1\.0\.\d+\.apk$/.test(x.name)); if (va && IS_QC) q1QcUrl = va.browser_download_url;
      if (m && mine && +m[1] > mine) { Q1UPD = '1.0.' + m[1]; if (S.view === 'qc1' && S.q1 && S.q1.step === 'start') renderQc1(); }
    } catch (e) { }
  }
  // v36.35 : 앱 서명 교체 — 이 번호보다 낮은 앱은 덮어 설치가 안 되므로 '지우고 다시 설치' 안내 (지우기 전 안 보낸 사진 · 검수 확인)
  const Q1_RESIGN = IS_QC ? 18 : 33;
  const q1NeedRe = () => { const v = +(q1Call('versionCode') || 0) || +(String(q1Call('version') || '').split('.').pop()) || 0; return v > 0 && v < Q1_RESIGN; };
  function q1Reinstall() {
    let w = 0; try { w = +(JSON.parse(q1Call('nasState') || '{}').wait || 0); } catch (e) { } const n = q1Q().length, left = w + n, nm = IS_QC ? '조립QC' : '조립 검수';
    modal(`<div class="q1ap"><div class="q1ap-hd">${Q1_ICON}<div><b>${nm} 다시 설치</b><small>이번 한 번만 · 지우고 새로 설치</small></div></div>
      ${left ? `<div class="q1ap-w">아직 지우지 마세요 : ${[w ? 'NAS로 보낼 사진 ' + w + '장' : '', n ? '보관 중인 검수 ' + n + '건' : ''].filter(Boolean).join(' · ')}<br>회사 와이파이에서 전송이 끝난 뒤 다시 눌러 주세요</div>` : ''}
      <div class="q1ap-s">${[['<b>이 앱 지우기</b>', left ? '전송이 끝난 다음' : '보낼 것 없음 · 지워도 됩니다'], ['<b>폰 인터넷</b>으로 업무데이터 접속', '조립QC → 앱 받기'], ['<b>설치 → 로그인</b>', 'NAS 계정도 다시 입력']].map(([t, d], i) => `<div class="q1ap-st"><i>${i + 1}</i><span>${t}<small>${d}</small></span></div>`).join('')}</div>
      <div class="acts">${w ? '<button data-s>지금 보내기</button>' : ''}<button data-x>닫기</button></div></div>`, (bg, close) => { $('[data-x]', bg).onclick = close; const b = $('[data-s]', bg); if (b) b.onclick = () => { q1Call('nasNow'); b.textContent = '보내는 중'; b.disabled = true; }; });
  }
  function q1Intro(force) {
    try { if (!force && localStorage.getItem('q1intro') === '1') return; localStorage.setItem('q1intro', '1'); } catch (e) { }
    const P = [['1', '주문서 읽기', ['주문서에 카메라를 가까이 대세요', '주문번호 · CPU · 메모리 · 저장장치를 하나씩 비추기', '읽힌 곳에 초록 체크가 붙어요', '천천히 아래로 비추세요 · 미구매 부품은 그 칩을 길게 누르세요']],
      ['2', '사진 촬영', ['CMOS 화면 한 장과 본체를 찍으세요', 'CMOS 사진은 주문서와 조용히 맞춰 봐요', '다르거나 안 보이는 사양만 [맞아요] · [달라요]로 물어봐요', '주문번호는 사진에 같이 저장돼요']],
      ['3', '마감', ['[마감]을 누르면 끝', 'CMOS 사진이 없으면 한 번 알려 줘요', '본체가 섞인 주문은 사진만 받아요', '초점: 화면 누르기']]];
    let i = 0; const el = document.createElement('div'); el.className = 'q1intro';
    const draw = () => { el.innerHTML = `<div><div class="hd"><div class="n">${P[i][0]}</div><b>${P[i][1]}</b><small>${i + 1} / ${P.length}</small></div><ul>${P[i][2].map(s => `<li>${esc(s)}</li>`).join('')}</ul><div class="dots">${P.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><div class="q1ask-b"><button type="button" data-x>${i ? '이전' : '건너뛰기'}</button><button type="button" class="primary" data-y>${i < P.length - 1 ? '다음' : '시작하기'}</button></div></div>`;
      el.querySelector('[data-x]').onclick = () => { if (i) { i--; draw(); } else el.remove(); };
      el.querySelector('[data-y]').onclick = () => { if (i < P.length - 1) { i++; draw(); } else el.remove(); }; };
    draw(); document.body.appendChild(el);
  }
  // v31.94 : 관리자 웹 — 1차 검수 현황 (일별 자동 촬영률 · 불일치 진행 · 평균 시간 · 최근 기록 · 현장 오류)
  async function q1Admin() {
    const main = $('#main'), head = typeof admHead === 'function' ? admHead('1차 검수 현황', 'qc1') : '<h2>1차 검수 현황</h2>';
    main.innerHTML = head + '<div class="pgb"><div class="card muted" style="padding:30px">불러오는 중…</div></div>';
    let d; try { d = await api('qc', { op: 'stats1' }); } catch (e) { main.innerHTML = head + `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
    if (S.view !== 'qc1') return;
    const pc = (a, b) => b ? Math.round(a * 100 / b) + '%' : '—';
    const bad = x => Object.keys(x.seen || {}).filter(k => k !== 'meta' && x.seen[k] && x.seen[k].st !== 'ok').map(k => (Q1_CAT[k] || k) + ' ' + (x.seen[k].seen || '못 찾음')).join(' · ');
    const D2 = d.days || [], tN = D2.reduce((a, x) => a + (x.n || 0), 0), tOk = D2.reduce((a, x) => a + (x.ok || 0), 0), tSk = D2.reduce((a, x) => a + (x.skip || 0), 0), tRd = (d.logs || []).filter(x => x.k === 'diff-redo').length;   // v36.66 : 맨 위 큰 숫자 4개
    const kpi = (v, u, l, s2) => `<div><b>${v}<small>${u}</small></b><span>${l}</span><em>${s2}</em></div>`;
    main.innerHTML = head + `<div class="pgb q1adm">
      <div class="card q1kpi">${kpi(tN, '건', '검수', '최근 2주')}${kpi(tN ? Math.round(tOk * 100 / tN) : '—', tN ? '%' : '', '일치율', '사진이 주문서와 맞음 · ' + tOk + '건')}${kpi(tSk, '건', '직접 확인', '맞아요 · 미확인 진행')}${kpi(tRd, '건', '달라요', '최근 현장 기록 80개 중')}</div>
      <div class="card"><h3>최근 2주</h3><p class="muted">직접 확인 = 사진에서 다르거나 못 읽어 검수자가 [맞아요]로 확인한 건 · v36.76부터 CMOS 사진 없이 마감한 건과 혼합 주문(사진만)도 여기에 셈 (v36.65까지는 저장장치 미확인 진행) · 다름 확인 후 진행 = 매니저 알림 간 건 (예전 방식)</p>
      <table class="list"><thead><tr><th>날짜</th><th>검수</th><th>확인됨</th><th>직접 확인</th><th>다름 확인 후 진행</th><th>자동 촬영</th><th>평균 시간</th></tr></thead><tbody>${(d.days || []).map(x => `<tr><td>${esc(x.d)}</td><td>${x.n}</td><td>${x.ok}</td><td>${x.skip || 0}</td><td>${x.bad ? `<b style="color:#b42318">● ${x.bad}</b>` : 0}</td><td>${pc(x.auto, x.n)}</td><td>${x.sec ? x.sec + '초' : '—'}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">아직 기록이 없습니다</td></tr>'}</tbody></table></div>
      ${(d.vend || []).length || (d.insp || []).length ? `<div class="card"><h3>최근 30일 · 보드별 · 검수자별</h3><p class="muted">보드별 직접 확인 비율이 높으면 그 보드는 CMOS 사진에 사양이 잘 안 보이는 것 · 검수자별은 참고용</p><div style="display:flex;gap:18px;flex-wrap:wrap">
        <table class="list" style="flex:1;min-width:260px"><thead><tr><th>보드</th><th>검수</th><th>직접 확인</th><th>비율</th></tr></thead><tbody>${(d.vend || []).map(x => `<tr><td>${esc(x.v || '모름')}</td><td>${x.n}</td><td>${x.skip}</td><td>${pc(x.skip, x.n)}</td></tr>`).join('')}</tbody></table>
        <table class="list" style="flex:1;min-width:260px"><thead><tr><th>검수자</th><th>검수</th><th>직접 확인</th><th>다름 확인</th><th>직접 확인 · 다름 비율</th></tr></thead><tbody>${(d.insp || []).map(x => `<tr><td>${esc(x.by || '')}</td><td>${x.n}</td><td>${x.skip}</td><td>${x.bad}</td><td>${pc(x.skip + x.bad, x.n)}</td></tr>`).join('')}</tbody></table></div></div>` : ''}
      <details class="card q1fold"><summary>최근 검수 50건 · 눌러서 펼치기</summary><p class="muted">다름 확인 후 진행(빨강)을 맨 위에 모아 보여 줍니다</p><table class="list"><thead><tr><th>시간</th><th>주문</th><th>결과</th><th>조립</th><th>검수</th><th>내용</th></tr></thead><tbody>${(d.recent || []).slice().sort((a, b) => (b.result === 'bad') - (a.result === 'bad')).map(x => `<tr><td>${esc(String(x.at || '').replace('T', ' ').slice(5, 16))}</td><td>${esc(x.order)}</td><td>${x.result === 'ok' ? '<b style="color:#15803d">확인됨</b>' : x.result === 'skip' ? '<b style="color:#6b7280">' + (x.seen && x.seen.meta && x.seen.meta.mixed ? '혼합 · 사진만' : x.seen && x.seen.meta && x.seen.meta.nocm ? 'CMOS 없음' : '직접 확인') + '</b>' : '<b style="color:#b42318">● 다름 확인 후 진행</b>'}</td><td>${esc(x.who || '—')}</td><td>${esc(x.by || '')}</td><td class="l">${esc(bad(x))}${(m => m ? [m.redo && m.redo.length ? ' [달라요 ' + m.redo.length + '회 뒤 다시 검수]' : '', m.tags && m.tags.chg && m.tags.chg.length ? ' [변경 ' + m.tags.chg.map(k => Q1_CAT[k] || k).join('·') + ']' : '', m.miss && m.miss.length ? ' [주문서 못 읽음 ' + m.miss.map(k => Q1_CAT[k] || k).join('·') + ']' : '', m.nob && m.nob.length ? ' [미구매 ' + m.nob.map(k => Q1_CAT[k] || k).join('·') + ']' : '', m.tags && m.tags.os ? ' [OS]' : '', m.tags && m.tags.st ? ' [안정화]' : '', m.vendor ? ' · ' + m.vendor : ''].join('') : '')(x.seen && x.seen.meta)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">없음</td></tr>'}</tbody></table></details>
      <details class="card q1fold"><summary>현장 기록 (인식 지연 · 오류 · 달라요) · 눌러서 펼치기</summary><table class="list"><thead><tr><th>시간</th><th>사람</th><th>종류</th><th>내용</th><th>앱</th></tr></thead><tbody>${(d.logs || []).filter(x => x.k !== 'idle').map(x => `<tr><td>${esc(String(x.at || '').replace('T', ' ').slice(5, 16))}</td><td>${esc(x.who || '')}</td><td>${esc({ 'slow-doc': '주문서 지연', 'slow-cmos': 'CMOS 지연', forced: '불일치 진행', unread: '저장장치 미확인', 'diff-go': '다름 확인 진행', 'diff-redo': '달라요 · 다시 검수', 'cm-conf': '맞아요 · 직접 확인', 'save-rej': '저장 거절 (폰 보관)', 'cm-blank': 'CMOS 사진 글자 없음', 'cm-noshot': 'CMOS 사진 안 옴', 'cm-auto': 'CMOS 사진 대조', 'cm-none': 'CMOS 없이 마감', 'doc-part': '주문서 일부 못 읽고 진행', 'doc-fin': '주문서 읽기 끝', 'doc-again': '사진 단계에서 다시 읽기', 'doc-close': '가까이 대고 다시 읽음', nochk: '사양 검수 안 함', 'nochk-set': '사양 검수 설정', 'doc-spec': '주문서 읽은 사양', 'doc-txt': '주문서 글자', 'cm-txt': 'CMOS 글자', blur: '흔들린 사진', 'blur-retry': '흔들림 다시 찍기', 'cmos-report': 'CMOS 오류 보고', report: '오류 보고', 'report-fail': '오류 보고 실패', 'cpu-exp': 'CPU 대조값', docfix: '주문서 고침', 'docfix-ok': '주문서 고침 확인', mbdiff: '메인보드 다름', 'mbdiff-go': '메인보드 다름 진행', vgadiff: '그래픽 다름', 'vgadiff-go': '그래픽 다름 진행', 'vga-ok': '그래픽 확인', 'mem-extra': '메모리 추가', mixed: '본체 섞인 주문', nob: '미구매 표시', 'prac-cmos': '연습 · CMOS', reread: '다시 읽기', sanity: '값 점검', stamp: '사진 도장 실패', idle: '대기', cam: '카메라', js: '화면 오류', save: '저장' }[x.k] || x.k)}</td><td class="l">${esc(x.m || '')}</td><td>${esc(x.v || '')}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">없음</td></tr>'}</tbody></table></details></div>`;
  }

  window.__appBack = () => {
    { const gv = document.querySelector('.q1gl-v'); if (gv) { gv.remove(); return 'stay'; } const gl = document.querySelector('.q1gl'); if (gl) { if (gl._close) gl._close(); else gl.remove(); return 'stay'; } }   // v35.56 : 뒤로가기 = 사진첩부터 닫기
    { const vs = document.getElementById('q1vs'); if (vs) { if (vs._close) vs._close(); else vs.remove(); return 'stay'; } }   // v35.55 : 뒤로가기 = 설정부터 닫기
    if (S.view !== 'qc1' || !S.q1) return 'exit';
    const Q = S.q1;
    if (Q.step === 'start') return 'exit';
    if (Q.step === 'doc') { if (Q.ph === 'fit') { Q.ph = 'read'; Q.fitC = null; } else { q1Reset(); } renderQc1(); return 'stay'; }
    if (Q.step === 'cmos') { Q.step = 'doc'; Q.ph = 'read'; renderQc1(); return 'stay'; }
    if (Q.step === 'cmp') { Q.step = 'cmos'; Q.ph = 'fit'; renderQc1(); return 'stay'; }
    if (Q.step === 'free') { if (q1CmWait(Q)) q1DocAgain(Q, true); else q1Close(); return 'stay'; }   // v36.77 : CMOS 대조 전 뒤로가기 = 주문서부터 다시 (기록 없음)
    return 'exit';
  };
  // v31.89 : 진행 상황을 폰에 저장 → 앱을 껐다 켜도 [이어서 하기] (하루 지나면 버림)
  const Q1SAVE = ['cmDone', 'mixed', 'miss', 'step', 'ph', 'order', 'picN', 'items', 'tags', 'gone', 'chgOk', 'E', 'E2', 'cm', 'bad', 'w', 'cov', 'cshots', 'docShot', 'shots', 'result', 'saved', 'bodyN', 'bodyI', 'set', 'mb', 'vga', 'mbSee', 'vgaSee', 'gen'];
  function q1Save() { try { const Q = S.q1; if (!Q || Q.practice || !Q.order || !['doc', 'cmos', 'cmp'].concat(Q1V2 ? ['free'] : []).includes(Q.step)) return; /* v33.54 : 조립QC 는 본체 촬영 단계도 저장 */ const o = { t: Date.now(), me: S.me && S.me.id }; Q1SAVE.forEach(k => { o[k] = Q[k]; }); if (o.step === 'cmp') o.step = 'cmos'; if (o.step === 'cmos') o.ph = 'fit'; localStorage.setItem('q1prog', JSON.stringify(o)); } catch (e) { } }
  function q1Saved() { try { const o = JSON.parse(localStorage.getItem('q1prog') || 'null'); if (!o || !o.order || Date.now() - o.t > 864e5 || (S.me && o.me && o.me !== S.me.id)) return null; return o; } catch (e) { return null; } }
  const q1Unsave = () => { try { localStorage.removeItem('q1prog'); } catch (e) { } };
  // v36.36 : 2대 이상 주문도 한 번 검수하고 [마감] — '다음 2/2' 진행 방식 끔 (되돌리려면 Q1_SEQ = true)
  const Q1_SEQ = false;
  const q1More = Q => Q1_SEQ && (Q.bodyN || 1) > 1 && (Q.bodyI || 1) < Q.bodyN;
  function q1NextBody(Q) {   // v32.87 : 같은 주문 다음 본체 — 전표는 다시 안 읽음
    Q.bodyI = (Q.bodyI || 1) + 1; Q.cm = {}; Q.bad = {}; Q.w = {}; Q.cov = {}; Q.skipK = null; Q.conf = null; Q.cmBlank = 0; Q.unT0 = 0; Q.badAt = 0; Q.cshots = 0; Q.shotK = {}; Q.pgC = 0; Q.pgSig = ''; Q.shots = 0; Q.result = null; Q.saved = null; Q.ready = false; Q.cheered = 0; Q.forced = false; Q.autoShot = false; Q.partial = null; Q.altHit = {}; Q.busyShot = false; Q.fitC = 0; Q.msg = '';
    if (Q.vis) Object.keys(Q.vis).forEach(k => { if (k[0] === '@') delete Q.vis[k]; });
    Q.step = 'cmos'; Q.ph = 'guide'; Q.tCm = Date.now(); q1Snd('pop'); renderQc1(); }
  async function q1NoCmAsk(Q) {   // v36.76 : CMOS 사진 없이 마감 → 한 번 알림 · 그냥 마감하면 'CMOS 없음'으로 기록
    if (Q.asking) return; Q.asking = true; q1Call('pause', true); q1Snd('bad', true);
    const go = await q1Ask('<div class="q1v2rs"><h4><i>!</i>CMOS 사진이 없어요</h4><div class="bx"><div>주문<b class="o">' + esc(Q.order || '') + '</b></div><div>찍은 사진<b>' + (Q.shots || 0) + '장</b></div></div><small>CMOS 화면을 한 장 찍어 주세요</small></div>', 'CMOS 찍기', false, '그냥 마감', 1);
    Q.asking = false; if (S.q1 !== Q) return; q1Call('pause', false);
    if (go) { q1Cheer('CMOS 화면을 찍어 주세요'); return q1Paint(); }
    if (!q1CmWait(Q)) return q1Close();   // v36.77 : 창이 떠 있는 사이 CMOS 대조가 끝났으면 그 기록으로 마감 (기록 2건 방지)
    Q.nocm = 1; Q.skipK = Object.keys(Q.E || {}); Q.conf = null; q1Log('cm-none', Q.order + ' 사진 ' + (Q.shots || 0) + '장'); q1Finish(); q1Close(); }
  function q1MixSave(Q) {   // v36.76 : 혼합 주문 = 사진만 · 기록은 남김 (직접 확인으로 셈 · 내용에 '혼합 주문 · 사진만')
    try { const codes = {}; Q1K.forEach(k => { if (Q.items && Q.items[k]) codes[k] = { code: Q.items[k].it.code || '', n: Q.items[k].it.n || 1, reg: Q.items[k].reg }; });
      const job = { order: Q.order, result: 'skip', expect: { codes }, seen: { meta: { mixed: 1, one: 1, photo: true, shots: Q.shots || 0, body: '1/1', sec: Q.t0 ? Math.round((Date.now() - Q.t0) / 1000) : 0 } }, appVer: q1Call('version') || '', t: Date.now() };
      job.seen.meta.jt = job.t; q1QAdd(job); q1Send(job); } catch (e) { } }
  async function q1DocAgain(Q, ask) {   // v36.77 : 사진 단계 (CMOS 대조 전) → 주문서부터 다시 · 기록 없음
    if (Q.asking) return;
    if (ask && (Q.shots || 0)) { Q.asking = true; q1Call('pause', true); const y = await q1Ask('<div class="q1v2rs"><h4><i>↺</i>주문서부터 다시 읽을까요?</h4><div class="bx"><div>주문<b class="o">' + esc(Q.order || '') + '</b></div><div>찍은 사진<b>' + (Q.shots || 0) + '장</b></div></div><small>찍은 사진은 폰에 남아요</small></div>', '다시 읽기', false, '취소', 1); Q.asking = false; if (S.q1 !== Q) return; q1Call('pause', false); if (!y) return; }
    q1Log('doc-again', (Q.order || '?') + ' 사진 ' + (Q.shots || 0) + '장'); q1Unsave(); q1Reset(); q1Snd('pop'); renderQc1(); }
  function q1Close() { const Q = S.q1; if (Q.practice && Q.step === 'free') { q1PracReset(Q); renderQc1(); return; }   /* v36.77 : 연습 사진 단계 마감 = 다음 주문서 */ if (Q.step === 'free' && Q.pend > 0 && Date.now() - (Q.pendT || 0) < 8000) { q1Cheer('사진 확인 중 · 잠깐만요', false, true); return; }   /* v36.77 : 사진 처리 중엔 마감 막음 (기록 2건 방지) */ if (q1CmWait(Q) && !Q.nocm) return q1NoCmAsk(Q); if (Q.mixed && Q.gen && Q.step === 'free' && Q.order && !Q.practice) q1MixSave(Q); else if (Q.gen && Q.step === 'free' && Q.order && !Q.practice && !Q.genLogged) { Q.genLogged = 1; q1Log('nochk', Q.order + ' · ' + (Q.shots || 0) + '장'); }   /* v36.80 : 검수 끄기 = 검수 기록 없음 (일치율 안 건드림) · 현장 기록에만 */ if (Q.order && !Q.practice && !(q1More(Q))) S.q1.czLast = Q.order;   /* v35.63 : 마감한 주문 → 카메라 화면에 [조립완료 사진 업로드] */ if (Q.gen && Q.step === 'free') { const od = Q.order, n = Q.shots || 0; q1Unsave(); q1Reset(); renderQc1(); setTimeout(() => q1Cheer('✓ ' + od + ' · ' + n + '장 저장 · 마감'), 150); return; }   /* v35.52 : 일반 촬영 = 마감하면 끝 */ if (q1More(Q)) return q1NextBody(Q); const last = { order: Q.order, result: Q.result, shots: Q.shots }; q1Unsave(); q1Reset(); S.q1.last = last; renderQc1(); }

  // v32.19 : 왼쪽 수량 칸 '2개'를 코드와 같은 높이에서 찾아 수량으로 (기본 사양 메모리 2개 등 — 코드는 한 번만 찍힘)
  function q1QtyFix(lines, M) {
    const cy = l => (l[2] + l[4]) / 2, hh = l => Math.max(8, l[4] - l[2]);
    const Q = lines.map(l => { const m = String(l[0] || '').match(/^[\s|:;.,\-_~']*([1-9])\s*(?:개|7H|7ㅐ|7\]|H)(?:\s|$)/); return m ? { n: +m[1], y: cy(l), h: hh(l), x: l[1] } : null; }).filter(Boolean);
    if (!Q.length) return;
    ['mem', 'ssd', 'hdd'].forEach(k => { const it = M[k]; if (!it || !it.code || it.chg) return; const c6 = it.code.slice(-6);
      const L = lines.filter(l => String(l[0] || '').replace(/\D/g, ' ').split(/\s+/).some(t => t === it.code || t === c6)); if (L.length !== 1) return;
      const y = cy(L[0]), h = hh(L[0]); let best = null; Q.forEach(q => { if (q.x > L[0][1]) return; const d = Math.abs(q.y - y); if (d <= h * 1.6 && (!best || d < best.d)) best = { d, n: q.n }; });
      if (best && best.n > (it.n || 1)) M[k] = Object.assign({}, it, { n: best.n }); });
  }
  // v32.22 : 미구매 — 못 읽은 칩을 길게 누르면 미구매 표시 / 다시 길게 누르면 취소
  (function () { let t = null; const off = () => { clearTimeout(t); t = null; };
    document.addEventListener('pointerdown', e => { const el = e.target.closest && e.target.closest('[data-nb]'); if (!el || !S.q1 || S.q1.step !== 'doc') return; const k = el.dataset.nb;
      t = setTimeout(() => { t = null; const Q = S.q1; Q.nob = Q.nob || {}; Q.nob[k] = !Q.nob[k]; q1Call('vibrate', 60); q1Snd('pop'); q1Log('nob', k + (Q.nob[k] ? ' 미구매' : ' 취소')); q1Paint(); }, 650); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => document.addEventListener(ev, off)); })();
  // 전표 끝(운송료 · 표준거래 · 1/1)까지 읽었는데 CPU · 메모리 · 저장장치 중 없는 게 있으면 → 미구매인지 물어봄
  async function q1NobAsk(Q, go) {
    const miss = ['cpu', 'mem', 'ssd'].filter(k => !Q.items[k] && !(Q.nob && Q.nob[k])); if (!miss.length || Q.chgAsk || Q.asking) return;
    Q.nobAsked = Date.now(); Q.chgAsk = 1; q1Call('pause', true); q1Snd('bad');
    const yes = await q1Ask(`<b class="t">주문서에 ${miss.map(k => Q1_CAT[k]).join(' · ')}가 없습니다</b>`, '맞아요', false, '아니에요');
    q1Call('pause', false); Q.chgAsk = 0; if (S.q1 !== Q) return;
    if (yes) { Q.nob = Q.nob || {}; miss.forEach(k => Q.nob[k] = true); q1Log('nob', miss.join(',') + ' 미구매 (자동 질문)'); q1Snd('pop'); }
    q1Paint(); if (go && yes) setTimeout(() => { if (S.q1 === Q && Q.step === 'doc' && Q.ph === 'read' && !Q.chgAsk) { const b = $('[data-q1="docnext"]') || $('#q1sh'); if (b) b.click(); } }, 150);   // v36.78 : [다음]에서 물었으면 미구매 맞음 = 바로 다음 · 다시 읽기 = 그대로 (다음 [다음]은 못 읽음으로 진행)
  }
  // 전표 : 가까이 읽기 — 항목마다 같은 값이 두 번 연속이면 체크(등록 코드 = 초록, 미등록 = 노랑) · 체크는 유지
  function q1CloseUp(o, Q) {   // v36.77 : 폰을 한 줄에 가까이 댄 화면인지 — 글자 줄 높이가 이번 주문서를 멀리서 볼 때(줄 10개 이상 화면)보다 1.7배 이상 · 기준이 없으면 화면의 4% 이상
    const L = (o && o.lines || []).filter(l => l && String(l[0] || '').trim().length >= 3), H = +(o && o.h) || 0; if (!L.length || !H) return false;
    const hs = L.map(l => Math.abs((+l[4] || 0) - (+l[2] || 0)) / H).sort((a, b) => a - b), md = hs[Math.floor(hs.length / 2)];
    if (Q && L.length >= 10) { Q.lhBase = Q.lhBase ? Math.min(Q.lhBase, md) : md; return false; }
    return Q && Q.lhBase ? md >= Q.lhBase * 1.7 : md >= 0.04; }
  function q1DocRead(o) {
    const Q = S.q1, r = q1ParseDoc(o), cu = Q1V2 && !Q.practice && q1CloseUp(o, Q); if (!Q.order) Q.gen = q1G(Q); if (r.body > 1 && r.body > (Q.bodyN || 1) && !q1DocDone(Q)) Q.bodyN = r.body;   // v33.36 : 첫 장에서 사양을 다 읽은 뒤에는 본체 수 고정 (둘째 장이 바꾸지 못하게)
    if (Q.practice) Q.lastO = { lines: o.lines, w: o.w, h: o.h };
    Q.lastTxt = r.txt; Q.lastLines = (o.lines || []).slice(0, 160);   // v32.48 : 오류 보고용 (실제 검수도)
    let bc = ''; for (const c of (o.codes || [])) { const v = String(c[0] || '').replace(/\D/g, ''); if (/^\d{8,9}$/.test(v)) { bc = v; break; } }
    if (bc) { if (!Q.order) { Q.order = bc; Q.ordAt = Date.now(); (Q.arNew = Q.arNew || {}).order = Date.now(); } else if (bc !== Q.order) { Q.ordX = Q.ordX && Q.ordX.v === bc ? { v: bc, n: Q.ordX.n + 1 } : { v: bc, n: 1 }; if (!Q1V2 || Q.ordX.n >= 2) Q.msg = '다른 주문번호(' + bc + ')가 보입니다 · 같은 주문서인지 확인하세요'; } else { Q.ordX = null; if (/^다른 주문번호/.test(Q.msg || '')) Q.msg = ''; } }   // v36.66 : 조립QC — 잠깐 한 번 잘못 읽힌 번호로는 안내를 띄우지 않음 (두 번 연속일 때만)
    else if (r.order && !Q.order) { if (Q.ordC && Q.ordC.v === r.order) { Q.order = r.order; Q.ordAt = Date.now(); Q.ordC = null; (Q.arNew = Q.arNew || {}).order = Date.now(); } else Q.ordC = { v: r.order }; }
    if (Q.gen) { if (Q.order) Q.tDoc = Q.tDoc || Date.now(); return; }   // v35.52 : 일반 촬영 — 사양 · 혼합 주문 확인 없음
    Q1K.forEach(k => {
      const it = r.P && r.P[k]; if (!it || !(it.code || it.name)) return;
      const key = String(it.code || it.name), keyQ = key + 'x' + (it.n || 1) + (it.chg ? '*' : '');   // v36.77 : 같은 부품(코드)이 2번 연속 보이면 인정 · 수량/변경 표시는 따로 2번 보이면 반영 (예전엔 수량이 1↔2로 흔들리면 부품 자체를 못 잡음)
      const c = Q.cand[k], same = c && c.key === key, qs = same && c.qs ? c.qs : {}; qs[keyQ] = (qs[keyQ] || 0) + 1;
      Q.cand[k] = { key, n: same ? c.n + 1 : 1, qs };
      if (Q.cand[k].n < 2) return;
      const cur = Q.items[k], reg = q1Reg(it);
      if (!cur) { Q.items[k] = { it, reg }; (Q.arNew = Q.arNew || {})[k] = Date.now(); return; }
      const cuOk = cu && !(cur && cur.it.extraO && cur.it.extraO.length) && !(cur && cur.it.chg && !it.chg);   // 메모리 추가(두 줄) · 변경 표시된 부품은 한 줄만 보고 바꾸지 않음
      if (cuOk && reg && cur.it.code !== it.code) { Q.items[k] = { it, reg, cu: 1 }; (Q.arNew = Q.arNew || {})[k] = Date.now(); if (Q.vis) delete Q.vis[k]; try { q1Log('doc-close', (Q.order || '?') + ' ' + k + ' ' + (cur.it.code || '?') + '→' + it.code); } catch (e) { } return; }   // v36.77 : 가까이 대고 읽으면 그 줄로 바꿈
      if (cuOk && cur.it.code && cur.it.code === it.code && qs[keyQ] >= 2 && ((it.n || 1) !== (cur.it.n || 1) || !!it.chg !== !!cur.it.chg)) { cur.it = Object.assign({}, cur.it, { n: it.n || 1, chg: it.chg || cur.it.chg }); cur.cu = 1; return; }   // 가까이 읽은 수량이 맞음 (줄어도 반영)
      if (cur.it.code && cur.it.code === it.code) { if (qs[keyQ] < 2) return; if ((it.n || 1) > (cur.it.n || 1)) cur.it = Object.assign({}, cur.it, { n: it.n }); if (it.chg && !cur.it.chg) cur.it = Object.assign({}, cur.it, { chg: it.chg }); return; }
      if ((reg && !cur.reg) || (it.chg && /^변경/.test(it.chg) && !(cur.it.chg && /^변경/.test(cur.it.chg)))) { Q.items[k] = { it, reg }; (Q.arNew = Q.arNew || {})[k] = Date.now(); }
    });
    if (r.P && r.P.tags) { const dl = !!(r.P.tags.osdel || (Q.tags && Q.tags.osdel)); Q.tags = { osdel: dl, os: !dl && !!(r.P.tags.os || (Q.tags && Q.tags.os)), st: !!(r.P.tags.st || (Q.tags && Q.tags.st)) }; }
    // v32.03 : HDD는 빠지는 주문이 없음 (추가만) → 통째로 빠짐 표시는 쓰지 않음 (오인식으로 막히는 것 방지)
    if (r.mark) Q.markN = (Q.markN || 0) + 1;
    if (r.set && !Q.set) Q.set = r.set;
    if (Q1V2) { q1MixCheck(Q, r); q1MbVga(Q, r.txt); }
    { const DL = Q.docL = Q.docL || []; String(r.txt || '').split('\n').forEach(l => { l = l.trim(); if (l.length > 2 && DL.length < 150 && !DL.includes(l)) DL.push(l); }); }   // v33.66 : 시험 묶음용 — 주문서에서 읽은 글자
    if (/운송료|표준거래|택배비|(?<!\d)1\s*\/\s*1(?!\d)/.test(r.txt)) { Q.endN = (Q.endN || 0) + 1; Q.endT = Q.endT || Date.now(); }
    if (Q.order && (Q.endN || 0) >= 2 && Date.now() - Q.endT > 3000 && !Q.chgAsk && !q1DocDone(Q) && Q1K.some(k => Q.items[k]) && (!Q.nobAsked || Date.now() - Q.nobAsked > 20000)) q1NobAsk(Q);
    { const b = q1BaseOf(r.txt); if (b) { const K = Q.bk = Q.bk || { b: 0, n: 0 }; K[b]++; } }
    q1Notices(Q);
    if (!q1DocDone(Q) && Q.t0 && !Q.slowLogged && Date.now() - Q.t0 > 40000) { Q.slowLogged = 1; q1Log('slow-doc', '40초 넘게 못 읽음: ' + ['order', 'cpu', 'mem', 'ssd'].filter(k => k === 'order' ? !Q.order : !Q.items[k]).join(',')); }
    // v32.10 : 4개 다 읽어도 바로 넘어가지 않음 — 새 코드가 안 보인 지 2.5초 지나야 다음 (아래 변경 줄까지 비출 시간) · 셔터 누르면 바로
    { const sc = Q.seenC = Q.seenC || new Set(); let nw = 0; (r.txt.match(/(?<!\d)\d{6,7}(?!\d)/g) || []).forEach(c => { const g = QCP && (QCP.get(c) || (c.length === 6 && qcp6(c))); if (g && !sc.has(g.c)) { sc.add(g.c); nw = 1; } }); if (nw) Q.lastNew = Date.now(); }   // v32.12 : 등록 부품 코드만 (깨진 숫자는 무시)
    if (q1DocDone(Q) && !Q.tDone) { try { const c = Q.items.cpu && Q.items.cpu.it; if (c && (c.n || 1) > (Q.bodyN || 1)) q1Log('sanity', (Q.order || '?') + ' CPU 수량 ' + c.n + '개 · 본체 ' + (Q.bodyN || 1) + '대'); } catch (e) { } try { q1Log('doc-txt', (Q.order || '?') + '\n' + (Q.docL || []).join('\n').slice(0, 1980)); } catch (e) { } Q.tDone = Date.now(); try { q1Log('doc-spec', Q.order + ((Q.bodyN || 1) > 1 ? ' [본체' + Q.bodyN + '대]' : '') + ' ' + Q1K.map(k => Q.items[k] ? k + ':' + (Q.items[k].it.code || '?') + 'x' + (Q.items[k].it.n || 1) + (Q.items[k].it.chg ? '*' : '') + ((Q.items[k].extra || []).length ? '+' + Q.items[k].extra.map(e => (e.code || '?') + 'x' + (e.n || 1)).join('+') : '') : '').filter(Boolean).join(' ')); } catch (e) { } }
    if (q1DocDone(Q)) Q.tDoc = Q.tDoc || Date.now();   // v32.87 : 자동으로 넘어가지 않음 — 다 보여준 뒤 [다음]   // v32.48 : 전표 다 읽으면 바로 주문번호 비추기 → 자동 촬영 → 확인 카드
  }
  // v32.04 : 전표 읽기 연습 모드 (관리자 본인만) — 결과 카드 → 맞음 / 틀림(항목 선택) → 글자만 서버 저장 · 틀림이면 사진은 폰에만
  // v33.30 : 연습 초기화 · CMOS 연습 (사진 저장 없음 · 결과는 현장 기록에 prac-cmos 로)
  function q1PracReset(Q) {
    Q.chgAsk = 0; Q.order = ''; Q.ordC = null; Q.items = {}; Q.cand = {}; Q.mb = null; Q.vga = null; Q.mbSee = null; Q.vgaSee = null; Q.docL = null; Q.tags = null; Q.gone = null; Q.markN = 0; Q.tDone = 0; Q.bk = null; Q.set = null; Q.nob = null; Q.man = null; Q.endN = 0; Q.endT = 0; Q.nobAsked = 0; Q.seenC = null; Q.lastNew = 0; Q.noted = {}; Q.toFit = null; Q.vis = {}; Q.allCheer = 0; Q.tShownAt = 0; Q.t0 = Date.now(); Q.ph = 'read';
    Q.pracCm = 0; Q.pracEnd = 0; Q.E = null; Q.cm = {}; Q.bad = {}; Q.w = {}; Q.fitHint = ''; if (Q.step === 'cmos' || Q.step === 'free') Q.step = 'doc';
  }
  function q1PracToCmos(Q) {
    const PP = q1P(Q), PA = q1PAlt(PP); Q.E = q1Expect(PP); Q.E2 = q1Expect2(PP); Q.EA = PA ? q1Expect(PA) : null; Q.E2A = PA ? q1Expect2(PA) : null;
    if (!Q.E || !Object.keys(Q.E).length) { Q.msg = '대조할 사양을 만들지 못했습니다'; return false; }
    Q.altHit = {}; Q.bodyI = 1; Q.cm = {}; Q.bad = {}; Q.w = {}; Q.cov = {}; Q.skipK = null; Q.unT0 = 0; Q.badAt = 0; Q.cshots = 0; Q.shotK = {}; Q.pgC = 0; Q.pgSig = ''; Q.ready = false; Q.partial = null; Q.busyShot = false; Q.fitC = 0; Q.cheered = 0; Q.retryN = 0; Q.vendor = ''; Q.slowCm = 0; Q.fitHint = '';
    if (Q.vis) Object.keys(Q.vis).forEach(k => { if (k[0] === '@') delete Q.vis[k]; });
    Q.step = Q1V2 ? 'free' : 'cmos'; Q.ph = 'fit'; Q.pracCm = 1; Q.pracEnd = 0; Q.tCm = Date.now(); q1Call('pause', false); q1Snd('pop'); renderQc1(); return true;   // v36.77 : 조립QC 연습도 실제처럼 CMOS 사진 한 장으로 대조
  }
  function q1PracPhoto(Q, o) {   // v36.77 : 연습 CMOS 사진 — 실제 검수와 같은 판정 (CMOS 화면인지 → 대조) · 저장 안 함
    if (!Q.practice || Q.step !== 'free') { q1Call('pause', false); return q1Paint(); }
    if (!q1CmosLike(Q, o)) { q1Cheer(Array.isArray(o.lines) && o.lines.length ? 'CMOS 화면을 찍어 보세요' : '글자를 못 읽었어요 · 다시 찍어 보세요', false, true); q1Call('pause', false); return q1Paint(); }
    const txt = q1Text(o.lines); Q.lastCmTxt = txt; if (!Q.vendor) { const v = c1Vendor(String(txt).replace(/[\[【][^\]】\n]{0,24}[\]】]/g, ' ')); if (v) Q.vendor = v.id; }
    let R = {}; try { R = q1CmMatch(Q, txt) || {}; } catch (e) { }
    Object.keys(Q.E || {}).forEach(k => { const v = R[k]; if (!v || Q.cm[k] === 'ok') return; if (v.st === 'ok') { Q.cm[k] = 'ok'; delete Q.bad[k]; } else if (v.st === 'bad') { Q.cm[k] = 'bad'; Q.bad[k] = { seen: v.seen, n: 2 }; } });
    return q1PracCmEnd(Q); }
  async function q1PracCmEnd(Q) {
    if (Q.pracBusy) return; Q.pracBusy = 1;
    const sec = Math.round((Date.now() - (Q.tCm || Date.now())) / 1000), ks = Object.keys(Q.E || {}), all = ks.length && ks.every(k => Q.cm[k] === 'ok');
    const st = k => Q.cm[k] === 'ok' ? '일치' : Q.cm[k] === 'bad' ? '다름 (' + ((Q.bad[k] || {}).seen || '') + ')' : '못 찾음';
    q1Log('prac-cmos', (Q.order || '') + (Q.vendor ? ' [' + Q.vendor + ']' : '') + ' ' + sec + '초 ' + ks.map(k => k + '=' + (Q.cm[k] || '?')).join(' ') + (all && sec <= 40 ? '' : ' | 읽은 글자: ' + String(Q.lastCmTxt || '').replace(/\s+/g, ' ').slice(0, 400)));
    q1Call('pause', true); q1Snd(all ? 'done' : 'bad');
    const go = await q1Ask(`<b class="t">CMOS 연습 · ${sec}초${Q.vendor ? ' · ' + esc(Q.vendor) : ''}</b>${ks.map(k => `<p>${esc(Q1_CAT[k] || k)} · ${esc(st(k))}</p>`).join('')}<small>연습 · 저장 안 함</small>`, '다음 주문서', '', '그만');
    Q.pracBusy = 0; if (!go) { q1Reset(); return renderQc1(); } q1PracReset(Q); Q.step = 'doc'; q1Call('pause', false); renderQc1();
  }
  function q1PracCard(Q) {
    if (Q.chgAsk) return; Q.chgAsk = 1; q1Call('pause', true); q1Snd('done');
    const sec = Math.round((Date.now() - (Q.t0 || Date.now())) / 1000), T = Q.tags || {};
    const nm = it => q1Full(it).replace(/\s*▶.*$/, '');   // v32.13 : 카테고리 · 풀네임 · 수량 / 아래 코드
    const rows = [['order', '주문번호', Q.order || '못 읽음']].concat(Q1K.filter(k => Q.items[k] || k !== 'hdd').map(k => { const x = Q.items[k]; if (!x) return [k, Q1_CAT[k], Q.nob && Q.nob[k] ? '미구매' : '못 읽음'];
      const ex = x.extra || x.it.extraO || [], L = [x.it].concat(ex), n = L.reduce((a, o) => a + Math.max(1, o.n || 1), 0);
      return [k, Q1_CAT[k], L.map(nm).join(' + ') + (x.reg ? '' : ' · 미등록'), L.map(o => o.code).filter(Boolean).join(' · '), n + '개']; }));
    const cg = Q1K.filter(k => Q.items[k] && q1Chg(Q.items[k].it)).map(k => q1ChgLab(k, Q.items[k].it));
    rows.push(['chg', '사양 변경', cg.length ? cg.join(' · ') : '없음']);
    rows.push(['tag', 'OS·안정화', [T.os ? 'OS 설치' : '', T.st ? '안정화' : ''].filter(Boolean).join(' · ') || '없음']);
    rows.splice(1, 0, ['set', '본체', Q.set ? Q.set.k + ' · ' + qsetShort(Q.set) : '못 찾음']);
    rows.push(['etc', '기타', '위에 없는 문제']);
    const host = $('#q1lay') || $('.q1c') || document.body, el = document.createElement('div'); el.className = 'q1ask q1prac';
    const icK = k => ({ tag: 'os', chg: 'chg' })[k] || k;   // v32.32 : 실제 검수 카드와 같은 모양 + 아래 '틀린 곳' 칩
    const chips = rows.map(([k, l]) => `<button type="button" class="pk" data-k="${k}">${esc(l)}</button>`).join('');
    el.innerHTML = `<div>${q1SpecCard(Q).replace('<div class="q1g">', `<div class="q1g"><div class="pkt" style="margin:0 2px 4px">연습 결과 · ${sec}초</div>`).replace(/<\/div>$/, `<div class="pkt t"><small>틀린 곳이 있으면 누르세요</small></div><div class="pks">${chips}</div></div>`)}<div class="q1ask-b"><button type="button" class="danger" data-n>틀림 저장</button><button type="button" class="primary" data-y>맞음 ✓</button></div><button type="button" class="q1pcm" data-c>맞음 · 이어서 CMOS 연습 ▶</button></div>`;
    host.appendChild(el); const bad = new Set();
    el.querySelectorAll('.pk[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; bad.has(k) ? bad.delete(k) : bad.add(k); b.classList.toggle('on', bad.has(k)); q1Snd('pop'); });
    const send = (ok, cm) => {
      if (!ok && !bad.size) { q1Snd('bad'); const t = el.querySelector('.t small'); if (t) t.textContent = '틀린 줄을 먼저 누르세요'; return; }
      const photo = ok ? '' : '연습_' + (Q.order || 'x') + '_' + new Date().toTimeString().slice(0, 8).replace(/:/g, '');
      const got = { order: Q.order || '', set: Q.set ? Q.set.c : '', tags: T, base: q1Base(Q), bk: Q.bk || null, items: Object.fromEntries(Q1K.filter(k => Q.items[k]).map(k => { const it = Q.items[k].it; return [k, { code: it.code || '', name: q1Full(it), cap: it.cap || '', n: it.n || 1, chg: it.chg || '', reg: !!Q.items[k].reg, extra: (Q.items[k].extra || []).map(z => q1Full(z)) }]; })) };
      const lines = ((Q.lastO && Q.lastO.lines) || []).map(l => [String(l[0] || ''), ...l.slice(1, 5).map(v => Math.round(+v || 0))]);
      api('qc', { op: 'prac1', ok, wrong: [...bad].join(','), got, txt: Q.lastTxt || '', lines, sec, photo, appVer: q1Call('version') || '' }).then(r => { Q.pracN = r && r.n; }).catch(e => { Q.msg = '연습 기록 저장 실패 · ' + (e.message || e); });
      el.remove(); Q.pracDone = (Q.pracDone || 0) + 1; Q.pracOk = (Q.pracOk || 0) + (ok ? 1 : 0);
      if (photo) { Q.busyShot = true; Q.pracShot = 1; q1Flash(); q1Call('shot', true, photo); }
      else q1Call('pause', false);
      if (cm && ok) { Q.chgAsk = 0; if (q1PracToCmos(Q)) return; }
      q1PracReset(Q);
      Q.msg = ok ? '' : '틀림 저장 · 사진은 폰에만 (' + photo + ')'; q1Snd(ok ? 'pop' : 'done'); renderQc1();
    };
    el.querySelector('[data-y]').onclick = () => send(true); el.querySelector('[data-n]').onclick = () => send(false); el.querySelector('[data-c]').onclick = () => send(true, 1);
  }
  // v32.02 : 사양 변경 확인 카드 — 변경 · 추가 · 빠짐이 있으면 읽은 내용을 보여주고 실무자가 전표와 비교 후 진행
  // v32.14 : 사양 변경 확인 카드 — 기본 사양 · 추가 · 변경 · HDD · OS·안정화 묶음 + 아래 요약 띠
  const Q1IC = { cpu: '<rect x="5" y="5" width="14" height="14" rx="2.5"/><rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" stroke="none"/><path d="M9 2v3M12 2v3M15 2v3M9 19v3M12 19v3M15 19v3M2 9h3M2 12h3M2 15h3M19 9h3M19 12h3M19 15h3"/>', mem: '<path d="M2 7h20v9H2z"/><path d="M4 16v3h7v-2h2v2h7v-3"/><rect x="4.5" y="9.5" width="3" height="4" fill="currentColor" stroke="none"/><rect x="10.5" y="9.5" width="3" height="4" fill="currentColor" stroke="none"/><rect x="16.5" y="9.5" width="3" height="4" fill="currentColor" stroke="none"/>', ssd: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M5 8v8"/><rect x="8" y="10" width="5" height="4" fill="currentColor" stroke="none"/><rect x="15" y="10" width="3" height="4" fill="currentColor" stroke="none"/><circle cx="20" cy="12" r=".9" fill="currentColor"/>', hdd: '<rect x="3" y="2.5" width="18" height="19" rx="2.5"/><circle cx="12" cy="10.5" r="5.2"/><circle cx="12" cy="10.5" r="1.4" fill="currentColor"/><path d="M14 13l3.5 3.5"/><circle cx="6" cy="19" r=".8" fill="currentColor"/><circle cx="18" cy="19" r=".8" fill="currentColor"/>', os: '<rect x="2" y="3" width="20" height="14" rx="2.2" fill="#1a8cff" stroke="#9fd4ff"/><path d="M8 21h8M12 17v4" stroke="#9fd4ff"/><text x="12" y="13.2" text-anchor="middle" font-size="7.4" font-weight="900" font-family="Arial,sans-serif" fill="#fff" stroke="none" letter-spacing="-.2">O/S</text>', st: '<path d="M14 14.8V4.5a2 2 0 1 0-4 0v10.3a3.6 3.6 0 1 0 4 0z"/><path d="M12 8v8"/><path d="M17 5.5h4M17 9h3M17 12.5h4"/>', order: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', set: '<rect x="7" y="3" width="10" height="18" rx="2"/><circle cx="12" cy="17" r="1"/><path d="M10 7h4"/>', chg: '<path d="M4 7h13l-3-3M20 17H7l3 3"/>', etc: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>' };
  const Q1_SH = { cpu: 'CPU', mem: '메모리', ssd: '저장장치', hdd: 'HDD', os: 'O/S', st: '안정화', set: '본체', chg: '변경', tag: 'OS', etc: '기타', order: '주문' };
  // v32.48 : 느린 폰 — 메모리 4GB 이하 또는 코어 4개 이하면 흐림 · 움직임 효과 끔 (모양은 그대로)
  try { const dm = navigator.deviceMemory || 8, hc = navigator.hardwareConcurrency || 8; if (dm <= 4 || hc <= 4 || /[?&]low=1/.test(location.search)) document.documentElement.classList.add('lowfx'); } catch (e) { }
  const q1Ic = k => `<svg viewBox="0 0 24 24">${Q1IC[k] || Q1IC.etc}</svg>`;
  const q1MkHi = h => String(h).replace(/^\s*\[([^\]]{1,14})\]\s*/, '<b class="mk">$1</b> ');   // v32.45 : 제조사 강조
  const q1CapHi = h => String(h).replace(/\[?\s*(\d+(?:\.\d+)?\s?(?:GB|TB))(?![a-z])\s*\]?/gi, ' <b class="cap">$1</b> ');   // v32.25 : 용량 강조
  const q1CpuHi = h => { h = String(h); const re = /(?<![\dA-Za-z])(\d{4,5}X3D|\d{4,5}(?:GT|GE|XT|KF|K|F|G|X|T)?)(?![\dA-Za-z])/i;   // v32.26 : CPU 모델 강조 (7500F · 14400F · 울트라 225F)
    if (re.test(h)) return h.replace(re, '<b class="cap cpu">$1</b>'); return /울트라|ultra/i.test(h) ? h.replace(/(?<![\dA-Za-z.])(\d{3}(?:KF|K|F|H|T)?)(?![\dA-Za-z])/, '<b class="cap cpu">$1</b>') : h; };
  function q1V2Card(Q) {   // v33.44 : 조립QC 사양 확인 — 제조사 + 핵심 사양 · 누르면 전체 이름
    const col = { order: '#facc15', set: '#7c3aed', cpu: '#3b82f6', mem: '#10b981', ssd: '#ec4899', hdd: '#f59e0b', mb: '#a78bfa', vga: '#22c55e', os: '#0ea5e9', st: '#ef4444' };
    const cpuOf = t => { const m = String(t || '').match(/(?<![\dA-Za-z])(\d{4,5}X3D|\d{4,5}(?:GT|GE|XT|KF|K|F|G|X|T)?)(?![\dA-Za-z])/i) || String(t || '').match(/울트라\s*\d.*?(\d{3}[A-Z]{0,2})(?![\dA-Za-z])/i); return m ? m[1].toUpperCase() : ''; };
    const row = (k, lab, mk, sp, q, full, warn) => `<div class="r" onclick="this.classList.toggle('op')"><i style="background:${col[k] || '#888'}"></i><span>${esc(lab)}</span><em>${mk ? '<b>' + esc(mk) + '</b>' : ''}${esc(sp)}${warn ? '<u>' + esc(warn) + '</u>' : ''}</em><small>${esc(q || '')}</small>${full ? '<div class="fn">' + esc(full) + '</div>' : ''}</div>`;
    let h = '';
    if (Q.order) h += row('order', '주문', '', Q.order, '', '', '');
    if (Q.set) h += row('set', '본체', '', qsetShort(Q.set), (Q.bodyN || 1) > 1 ? Q.bodyN + '대' : '', '', '');
    Q1K.forEach(k => { const x = Q.items && Q.items[k]; if (!x) { if (k !== 'hdd') h += Q.nob && Q.nob[k] ? row(k, Q1_CAT[k], '', '미구매', '', k === 'mem' ? '고객 부품 · 테스트 메모리로 CMOS 확인 (대조 안 함)' : '고객 부품 (대조 안 함)', '대조 안 함') : row(k, Q1_CAT[k], '', '못 읽음', '', '', 'CMOS 사진에서 확인'); return; } const it = x.it, full = q1Full(it);   // v36.78 : 미구매 · 못 읽은 부품도 카드에 보임
      const sp = k === 'cpu' ? (cpuOf(full) || q1Short(it.name || full, 16)) : k === 'mem' ? (((String(full).match(/DDR\d/i) || [''])[0].toUpperCase() + ' ' + (q1MemLab(it) || it.cap || '')).trim()) : (it.cap || q1Short(it.name || full, 16));
      const warn = !x.reg ? '미등록' : (q1ChgLab(k, it) || '');
      h += row(k, Q1_CAT[k], it.brand || '', sp, Math.max(1, it.n || 1) + '개', full, warn); });
    if (Q.mb) h += row('mb', '보드', Q.mb.br || '', qxMbShort(Q.mb.n), '', Q.mb.n, Q.mb.c ? '' : '');
    if (Q.vga) h += row('vga', '그래픽', Q.vga.br || '', qxVgaShort(Q.vga.n), '', Q.vga.n, '');
    const T = Q.tags || {};
    if (T.os) h += row('os', 'O/S', '', '설치', '', '', '');
    if (T.st) h += row('st', '안정화', '', T.osdel ? '안정화 + O/S 삭제' : '안정화', '', '', '');
    const bn = (Q.bodyN || 1) > 1 ? `<div class="q1v2bn">본체 <b>${Q.bodyN}대</b> · 1대 기준 사양</div>` : '';
    return `<div class="q1v2c"><h5><b>사양 확인</b>주문서와 같나요?</h5>${bn}${h}<div class="hint">누르면 전체 이름</div></div>`;
  }
  function q1SpecCard(Q) {
    const T = Q.tags || {}, nm0 = it => q1MkHi(q1CapHi(esc(String(q1Full(it) || '').replace(/\s*▶.*$/, '')))), cap = it => { const m = String(it.cap || q1Full(it) || '').match(/(\d+(?:\.\d+)?\s*(?:TB|GB))/i); return m ? m[1].replace(/\s/g, '').toUpperCase() : ''; };
    let ck = 'cpu'; const row = (cat, it, txt, q, cls, hint) => { const ik = /OS/.test(cat) ? 'os' : /안정화/.test(cat) ? 'st' : ck; let st = (cat.match(/(변경|추가|빠짐)$/) || [])[1] || ''; if (/^기본 /.test(q || '')) { q = q.replace(/^기본 /, ''); st = '기본'; }   // v32.29 : 전표처럼 수량 · 제품명 · 제품코드
      return `<div class="it r2 c-${ik} ${cls || ''}"><div class="ik"><div class="ic k-${ik}">${q1Ic(ik)}</div><b>${Q1_SH[ik] || ''}</b></div><div class="qq">${q && q !== '-' && q !== st ? `<b${/^\d+개$/.test(q) && parseInt(q) > 1 ? ' class="many"' : ''}>${q}</b>` : ''}${st ? `<i>${st}</i>` : ''}</div><div class="tx${(l => l > 64 ? ' xs' : l > 44 ? ' sm' : '')(String(txt).replace(/<[^>]*>/g, '').length)}"><div>${txt}</div>${hint ? `<i>${hint}</i>` : ''}</div>${it && it.code ? `<div class="cd">${esc(it.code)}</div>` : ''}</div>`; };
    const G = { base: [], add: [], chg: [], hdd: [], tag: [] }, sum = [];
    Q1K.forEach(k => { ck = k; const x = Q.items[k]; if (!x) return; const nm = k === 'cpu' ? (it => q1CpuHi(nm0(it))) : nm0; const it = x.it, c = q1Chg(it), ch = String(it.chg || ''), n = Math.max(1, it.n || 1), C = Q1_CAT[k];
      const ex = (x.extra || it.extraO || []).filter(e => e && e.code !== it.code), tgt = k === 'hdd' ? G.hdd : null;
      if (k === 'hdd') { (tgt).push(row('HDD 추가', it, nm(it), '+' + n + '개', 'add', 'HDD 사양변경 (추가)')); ex.forEach(e => tgt.push(row('HDD 추가', e, nm(e), '+' + Math.max(1, e.n || 1) + '개', 'add'))); { const L = [it].concat(ex), hn = L.reduce((a, o) => a + Math.max(1, o.n || 1), 0), cs = L.map(o => cap(o)).filter(Boolean); sum.push('HDD ' + (hn > 1 ? '<u>' + hn + '개</u>' + (cs.length ? ' (' + cs.join('+') + ')' : '') : '<u>' + (cs[0] || '1개') + '</u>')); } return; }
      if (c === '변경') { const old = (ch.match(/빠짐\s+(.+)$/) || [])[1]; G.chg.push(row(C + ' 변경', it, nm(it), n + '개', 'new', C + ' 사양변경 (교체)'));   // v32.38 : 빠지는 부품 줄은 안 보임 (취소선 줄은 잘 못 읽음)
        const oc = old ? cap({ cap: old }) : ''; sum.push(Q1_CAT[k] + ' ' + (oc && cap(it) ? oc + ' → <u>' + cap(it) + '</u>' : '<u>' + (cap(it) || '변경') + '</u>')); }
      else if (c === '추가') { const nw = /새 부품/.test(ch), a = +((ch.match(/\+\s*(\d+)/) || [])[1] || 1);
        if (!nw && n - a > 0) G.base.push(row(C, it, nm(it), '기본 ' + (n - a) + '개')); G.add.push(row(C + ' 추가', it, nm(it), '+' + (nw ? n : a) + '개', 'add', C + ' 사양변경 (추가)')); }
      else if (c === '빠짐') { G.chg.push(row(C + ' 변경', it, nm(it), n + '개', 'new', C + ' 사양변경 (감소 ' + (n + 1) + '개 → ' + n + '개)')); }
      else G.base.push(row(C, it, nm(it), n + '개'));
      if (c !== '추가') ex.forEach(e => G.base.push(row(C, e, nm(e), Math.max(1, e.n || 1) + '개')));
      else ex.forEach(e => G.add.push(row(C + ' 추가', e, nm(e), '+' + Math.max(1, e.n || 1) + '개', 'add'))); });
    if (Q.practice) ['cpu', 'mem', 'ssd'].forEach(k => { ck = k; if (!Q.items[k] && !(Q.nob && Q.nob[k])) G.base.push(row(Q1_CAT[k], null, '못 읽음', '', 'old unk')); });
    Object.keys(Q.nob || {}).forEach(k => { ck = k; if (Q.nob[k] && !Q.items[k]) G.base.push(row(Q1_CAT[k], null, k === 'mem' ? '미구매 · 테스트 메모리로 CMOS 확인 (대조 안 함)' : '미구매 · 고객 부품 (대조 안 함)', '-', 'tg')); });
    
    Q1K.forEach(k => { const x = Q.items[k]; if (!x || !x.it.alt || !x.it.part) return; ck = k; G.base.push(row(Q1_CAT[k] + ' (기본)', x.it.alt, nm0(x.it.alt), Math.max(1, x.it.alt.n || 1) + '개', '', '본체 ' + x.it.part.base + '대는 기본 · ' + x.it.part.chg + '대만 변경')); });   // v32.87
    if ((Q.bodyN || 1) > 1) sum.unshift('본체 <u>' + Q.bodyN + '대</u> · 1대 기준');
    if (T.os) G.tag.push(row('OS 설치', null, '윈도우 설치건', '', 'tg')); if (T.st) G.tag.push(row('안정화', null, T.osdel ? '안정화 테스트 + O/S 삭제' : '안정화 테스트', '', 'tg', T.osdel ? 'O/S 설치 → 안정화 → O/S 삭제 후 출고' : ''));
    const mx = Q.items.mem, memN = mx ? [mx.it].concat(mx.extra || mx.it.extraO || []).reduce((a, o) => a + Math.max(1, o.n || 1), 0) : 0;
    if (mx && (memN > 1 || q1Chg(mx.it))) sum.unshift('메모리 <u>' + memN + '개</u>' + (q1MemLab(mx.it) ? ' · ' + q1MemLab(mx.it) : ''));
    Object.keys(Q.nob || {}).forEach(k => { if (Q.nob[k] && !Q.items[k]) sum.push(Q1_CAT[k] + ' <u>미구매</u>'); });
    if (T.os) sum.push('O/S'); if (T.st) sum.push(T.osdel ? '안정화 · <u>O/S 삭제</u> 출고' : '안정화');
    const sec = (t, L) => L.length ? `<div class="sec">${t}</div>` + L.join('') : '';
    const only = sum.length === 1 && mx && /^메모리 <u>\d/.test(sum[0]);
    return `<div class="q1g"><div class="hd"><div><small>주문번호</small><b>${esc(Q.order || '못 읽음')}</b></div>${q1SetNote(Q)}</div>` + G.base.join('') + G.add.join('') + G.chg.join('') + G.hdd.join('') + G.tag.join('')   // v32.34 : 묶음 제목 없앰 (수량 밑 '변경 · 추가 · 빠짐'과 중복)
      + (sum.length ? `<div class="sum"><small><em>※</em>${only ? '메모리 장착 수량' : '꼭 확인'}</small>${sum.join(' · ')}</div>` : '')
      + (Q.practice ? '' : `<button type="button" class="rp" data-rp>⚠ 주문서와 다르게 읽었으면 · 오류 보내기</button><div class="rpx" hidden><div class="pkt">다르게 읽은 곳을 고르세요 (고른 부품은 CMOS에서 직접 확인)</div><div class="pks">${[['order', '주문번호'], ['cpu', 'CPU'], ['mem', '메모리'], ['ssd', '저장장치'], ['hdd', 'HDD'], ['chg', '사양변경'], ['tag', 'O/S·안정화'], ['etc', '기타']].map(([k, l]) => `<button type="button" class="pk" data-rk="${k}">${l}</button>`).join('')}</div><button type="button" class="rps" data-rps>오류 보내고 넘어가기</button></div>`) + '</div>';
  }
  function q1SetNote(Q) {   // 본체 모델 참고 + 모델명 CPU와 다르면 참고 문구 (막지 않음)
    if (!Q.set) return ''; const cp = qsetCpu(Q.set), cx = Q.items.cpu, nmC = cx ? String(q1Full(cx.it)).replace(/\s/g, '').toUpperCase() : '';
    const diff = cp && nmC && !/내장/.test(cp) && !nmC.includes(cp.replace(/\s/g, '').toUpperCase());
    return `<div class="md set"><small>본체 · ${esc(Q.set.k)}</small><i>${esc(qsetShort(Q.set))}</i>${diff ? `<u>참고 : 모델명 CPU ${esc(cp)}</u>` : ''}</div>`;
  }
  const q1NeedSpec = Q => { const T = Q.tags || {}, mx = Q.items.mem, memN = mx ? [mx.it].concat(mx.extra || mx.it.extraO || []).reduce((a, o) => a + Math.max(1, o.n || 1), 0) : 0;
    return !!(q1ChgRows(Q).length || T.os || T.st || memN > 1 || Q.items.hdd || Object.values(Q.nob || {}).some(Boolean)); };
  function q1ChgRows(Q) {
    const rows = [], nm = it => esc(q1Short(String(q1Full(it) || '').replace(/\s*▶.*$/, '').replace(/파인인포\s*/, ''), 34));
    Q1K.forEach(k => { const x = Q.items[k]; if (!x) return; const c = q1Chg(x.it); if (!c) return; const it = x.it, ch = String(it.chg || '');
      if (c === '변경') { const old = (ch.match(/빠짐\s+(.+)$/) || [])[1]; rows.push(`<div class="cr"><em>${Q1_CAT[k]}</em>${old ? `<s>${esc(old.slice(0, 40))}</s> → ` : '새 부품 → '}<b>${nm(it)}${(it.n || 1) > 1 ? ' ×' + it.n : ''}</b></div>`); }
      else if (c === '추가') rows.push(`<div class="cr"><em>${Q1_CAT[k]}</em>${nm(it)}<br><b>${/새 부품/.test(ch) ? '새로 추가' + ((it.n || 1) > 1 ? ' ' + it.n + '개' : '') : (k === 'mem' && q1MemLab(it) ? q1MemLab(it) + ' · ' : '') + '총 ' + Math.max(1, it.n || 1) + '개 (1개 추가)'}</b></div>`);
      else rows.push(`<div class="cr"><em>${Q1_CAT[k]}</em>${nm(it)} · <b>총 ${Math.max(1, it.n || 1)}개 (1개 빠짐)</b></div>`); });
    Object.keys(Q.gone || {}).forEach(k => rows.push(`<div class="cr"><em>${Q1_CAT[k] || k}</em><s>${esc(String(Q.gone[k]).slice(0, 40))}</s> → <b>빠짐</b></div>`));
    return rows;
  }
  // v32.11 : 오른쪽 위 모델 구역 '★ D-4(기본)' — 괄호(기본)가 있으면 변경 없음 · 괄호 없이 '★ D-1'만이면 변경 · OS · 안정화 중 하나는 꼭 있음
  // 폰은 (기본)을 '(기 본)' '( 号)' '(7号)' '(71号)'처럼 읽음 → 구역 뒤 괄호만 보고 판단
  // 다 읽은 뒤 기다림 : 새 부품 코드가 2초 안 보이면 · 길어도 5초면 넘어감
  const q1HoldLeft = Q => !Q.tDone ? 9 : Math.min(2000 - (Date.now() - Math.max(Q.tDone, Q.lastNew || 0)), 5000 - (Date.now() - Q.tDone)) / 1000;
  function q1BaseOf(txt) {
    const L = String(txt || '').split('\n');
    for (const ln of L) { const m = ln.match(/(?:★|\*|☆)\s*([A-W])\s?[-~—]\s?(\d{1,3})(.*)$/) || ln.match(/^\s*()([A-W])\s?[-~—]\s?\d{1,3}(\s*(?:[(（].*)?)$/); if (!m) continue;
      const rest = m[3].trim(); if (/^[(（]/.test(rest)) return 'b'; if (!rest) return 'n'; }
    return '';
  }
  const q1Base = Q => { const K = Q.bk || {}; return K.b >= 2 && K.b > K.n ? 'b' : K.n >= 3 && !K.b ? 'n' : ''; };
  // v32.48 : 확인 카드 [오류 보내기] — 읽은 글자만 서버로 (사진 X) · 고른 부품은 CMOS 자동 대조에서 빼고 넘어감
  document.addEventListener('click', async e => {
    const t = e.target.closest && e.target.closest('[data-rp],[data-rk],[data-rps]'); if (!t || !S.q1) return; const Q = S.q1, box = t.closest('.q1ask'); if (!box) return;
    if (t.dataset.rp !== undefined) { const x = box.querySelector('.rpx'); if (x) x.hidden = !x.hidden; return; }
    if (t.dataset.rk) { t.classList.toggle('on'); return; }
    const ks = [...box.querySelectorAll('[data-rk].on')].map(b => b.dataset.rk); if (!ks.length) { t.textContent = '다르게 읽은 곳을 먼저 고르세요'; return; }
    t.disabled = true; t.textContent = '보내는 중…';
    const got = { order: Q.order || '', set: Q.set ? Q.set.c : '', tags: Q.tags || {}, base: q1Base(Q), nob: Q.nob || null, items: {} };
    Q1K.forEach(k => { const x = Q.items[k]; if (x) got.items[k] = { code: x.it.code || '', n: x.it.n || 1, chg: x.it.chg || '', name: String(q1Full(x.it) || '').slice(0, 80) }; });
    try { await api('qc', { op: 'report1', order: Q.order || '', wrong: ks.join(','), got, txt: String(Q.lastTxt || '').slice(0, 8000), lines: Q.lastLines || null, appVer: q1Call('version') || '' }); } catch (err) { q1Log('report-fail', String(err && err.message || err)); }
    Q.man = {}; ks.filter(k => Q1K.includes(k)).forEach(k => Q.man[k] = 1); Q.chgOk = 'report'; q1Log('report', Q.order + ' ' + ks.join(','));
    const y = box.querySelector('[data-y]'); if (y) y.click();
  });
  // v33.13 : 주문번호 따로 찍기 없음 — [맞음] 뒤 앨범 저장 없이 한 번 읽어 사양 변경 · 추가를 다시 확인하고 바로 CMOS 로 (주문번호는 CMOS 사진에 같이 저장)
  function q1DocSnap(Q) { if (Q.busyShot) return; Q.busyShot = true; Q.msg = ''; q1Call('pause', true); q1Call('shot', false, q1Tag('전표', Q)); }
  const q1CardMode = () => { try { const v = localStorage.getItem(q1PK('q1card')); return v === 'cmos' || v === 'off' ? v : 'doc'; } catch (e) { return 'doc'; } };   // v33.39 : 사양 확인 카드 — doc(주문서 다음) / cmos(CMOS 다음) / off(안 나옴) · 폰마다 저장
  // v33.40 : 연습 모드 = 체험형 사용 매뉴얼 — 샘플 전표 · 샘플 CMOS 화면으로 실제 진행처럼 보여 주고 단계마다 설명 (저장 · 전송 · 알림 없음 · 카메라 안 씀)
  function q1Manual() {
    const row = (t, cc, a, b, st) => `<div class="q1x ${st}" style="--cc:${cc}"><b class="q1x-t">${t}</b><div class="q1x-a"><small>주문서</small><em>${a}</em></div><i class="q1x-dv"></i><div class="q1x-b"><small>CMOS</small><em>${b}</em></div><u class="q1x-k">${st === 'x-ok' ? '✓' : st === 'x-no' ? '✕' : ''}</u></div>`;
    const CS = [['CPU', '#3d8bff', '라이젠5 7500F'], ['메모리', '#2fbf7a', '16GB (2개)'], ['저장장치', '#e8588a', '512GB']];
    const strip = (n, a, o) => `<div class="q1st"><i>${n}</i>${a}${o ? ' <b class="q1st-o">주문 ' + o + '</b>' : ''}</div>`;
    const bios = (ssd) => `<div class="q1mx-bios"><div class="q1mx-bh">Advanced · System Information</div><p>CPU &nbsp; AMD Ryzen 5 7500F 6-Core Processor</p><p>Memory &nbsp; 16384 MB (DDR5-5600)</p><p>NVMe &nbsp; WDC WDS512G3X0C &nbsp; <b>${ssd}</b></p><p class="d">BIOS Version 1.A &nbsp; Build 2025.08</p></div>`;
    const slipLn = (t, k, hi) => `<div class="q1mx-ln ${hi ? 'on' : ''}"><span>${k}</span><b>${t}</b><u>${hi ? '✓' : ''}</u></div>`;
    const host = document.createElement('div'); host.className = 'q1mx'; document.body.appendChild(host);
    let i = 0, tm = [], alive = true;
    const T = (f, ms) => tm.push(setTimeout(() => { if (alive && host.isConnected) f(); }, ms));
    const clr = () => { tm.forEach(clearTimeout); tm = []; };
    const bar = (inner) => `<div class="q1mx-cam">${inner || ''}</div>`;
    const shut = `<button type="button" class="q1sh" tabindex="-1"><i></i></button>`;
    const sm = (t, c) => `<span class="q1sm ${c || ''}"><span class="q1rl">${t}</span></span>`;
    const SC = [
      { t: '① 주문서 사양 확인', d: '주문서 글자를 가까이 비추면 줄이 하나씩 읽힙니다. 읽히는 순서대로 소리와 체크가 나옵니다.',
        run: () => { const L = [['주문번호', '29000000'], ['CPU', '라이젠5 7500F'], ['메모리', '16GB (8GB×2) · 변경'], ['저장장치', 'WD SN580 512GB']], g = (n) => L.map((x, k) => slipLn(x[1], x[0], k < n)).join('');
          const draw = n => { const done = n >= L.length; host.querySelector('.q1mx-bg').innerHTML = `<div class="q1mx-paper"><h5>주문서 (샘플)</h5>${g(n)}</div><div class="q1mx-pill ${done ? 'ok' : ''}">${done ? '✓ 사양 인식 완료 · 아래 [다음]을 누르세요' : '주문서 ' + n + '/4 읽는 중'}</div>`; if (n > 0) q1Snd(done ? 'done' : 'pop'); };
          draw(0); [1, 2, 3, 4].forEach(n => T(() => draw(n), 700 * n)); } },
      { t: '사양 확인 카드 (옵션)', d: '읽은 사양을 한 번 더 보여 줍니다. 주문서와 같은지 확인하고 [맞음]을 누릅니다. 설정에서 보는 시점을 바꾸거나 끌 수 있습니다.',
        run: () => { host.querySelector('.q1mx-bg').innerHTML = `<div class="q1mx-card"><b>👀 사양이 주문서와 같은지 확인하세요</b><div class="r"><span>주문번호</span>29000000</div><div class="r"><span>CPU</span>라이젠5 7500F</div><div class="r chg"><span>메모리</span>DDR5 16GB (8GB×2) <em>변경</em></div><div class="r"><span>저장장치</span>WD SN580 512GB</div><div class="bt"><i>전부 다시 읽기</i><i class="p">맞음</i></div></div>`; q1Snd('pop'); } },
      { t: '② CMOS 화면 확인 · 일치', d: '모니터에 CMOS(BIOS) 화면을 띄우고 비춥니다. 주문서와 같은 줄만 초록으로 바뀌고, 아직 안 읽힌 줄은 회색으로 남습니다.',
        run: () => { const draw = n => { host.querySelector('.q1mx-bg').innerHTML = bios('512 GB') + `<div class="q1cw q1mx-hud">${strip(2, 'CMOS 대조', '29000000')}<div class="q1xl">${CS.map((c, k) => row(c[0], c[1], c[2], k < n ? c[2] : '읽는 중 ···', k < n ? 'x-ok' : 'x-wt')).join('')}</div></div>${n >= 3 ? '<div class="q1mx-pill ok">📸 사양 인식 완료 · 셔터를 눌러 사진을 찍으세요</div>' : ''}`; if (n > 0) q1Snd(n >= 3 ? 'done' : 'pop'); };
          draw(0); [1, 2, 3].forEach(n => T(() => draw(n), 800 * n)); } },
      { t: '② CMOS 화면 확인 · 불일치', d: '주문서와 다르면 빨간 줄과 가운데 안내가 나오고 다음 단계로 진행할 수 없습니다. 부품을 다시 확인하세요. 부품이 맞는데 앱이 잘못 읽은 경우에만 [오류 보내기]를 눌러 진행합니다.',
        run: () => { host.querySelector('.q1mx-bg').innerHTML = bios('256 GB') + `<div class="q1bp"><h4><i>!</i>저장장치 사양 불일치</h4><p>주문서 <b>512GB</b> ≠ CMOS <u>256GB</u></p><p class="s2">사양을 다시 확인해주세요~!</p></div><div class="q1cw q1mx-hud">${strip(2, 'CMOS 대조', '29000000')}<div class="q1xl">${row('CPU', '#3d8bff', '라이젠5 7500F', '라이젠5 7500F', 'x-ok')}${row('메모리', '#2fbf7a', '16GB (2개)', '16GB (2개)', 'x-ok')}${row('저장장치', '#e8588a', '512GB', '256GB', 'x-no')}</div></div>`; q1Snd('bad'); } },
      { t: '③ 본체 촬영', d: '본체 사진을 자유롭게 찍습니다. 사진이 흔들리면 "흔들렸어요 · 다시 찍어 주세요"가 나오니 다시 찍으면 됩니다.',
        run: () => { const draw = n => { host.querySelector('.q1mx-bg').innerHTML = `<div class="q1mx-case"><i></i><b></b><s></s></div>` + (n === 1 ? '<div class="q1mx-toast bad">흔들렸어요 · 다시 찍어 주세요</div>' : n === 2 ? '<div class="q1mx-toast">✓ 사진 저장 · 본체 1장</div>' : ''); if (n === 1) q1Snd('bad'); if (n === 2) q1Snd('done'); };
          draw(0); T(() => draw(1), 900); T(() => draw(2), 2300); } },
      { t: '④ 최종 사양 확인 (옵션)', d: '[마감]을 누르면 사양 변경·추가·빠짐이 있는 주문만 최종 목록을 한 번 보여 줍니다. 장착한 부품과 맞는지 보고 [확인 · 마감]을 누릅니다.',
        run: () => { host.querySelector('.q1mx-bg').innerHTML = `<div class="q1mx-card"><b>최종 사양 확인</b><small>주문 29000000</small><div class="r chg"><span>메모리</span>8GB → 16GB (8GB×2) <em>변경</em></div><div class="r"><span>저장장치</span>WD SN580 512GB <em class="a">추가</em></div><small>변경된 부품이 모두 장착됐는지 확인하세요.</small><div class="bt"><i>돌아가기</i><i class="p">확인 · 마감</i></div></div>`; q1Snd('pop'); } },
      { t: '연습 끝', d: '이제 [검수 시작]으로 실제 검수를 해 보세요. 이 연습은 저장·전송되지 않았습니다. 사용방법은 메인 화면에서 다시 볼 수 있습니다.', run: () => { host.querySelector('.q1mx-bg').innerHTML = `<div class="q1mx-end">🎉<b>연습 완료</b><span>주문서 → CMOS → 본체 → 마감</span></div>`; q1Snd('done'); } },
    ];
    const show = n => { clr(); i = Math.max(0, Math.min(SC.length - 1, n)); const c = SC[i], last = i === SC.length - 1;
      host.innerHTML = `<div class="q1mx-bg"></div><div class="q1mx-tip"><b>${c.t}</b><span>${c.d}</span></div>${i >= 2 && i <= 4 ? bar(i === 2 ? sm('다시<br>읽기') + shut + '<span class="q1sm q1gap"></span>' : i === 3 ? sm('다시<br>읽기') + shut + sm('오류<br>보내기', 'err') : '<span class="q1sm q1gap"></span>' + shut + sm('마감', 'fin')) : ''}<div class="q1mx-ctl"><button type="button" data-p ${i ? '' : 'disabled'}>이전</button><span>${i + 1} / ${SC.length}</span><button type="button" class="p" data-n>${last ? '연습 끝내기' : '다음'}</button></div><button type="button" class="q1mx-x" data-x>✕</button>`;
      host.querySelector('[data-p]').onclick = () => show(i - 1); host.querySelector('[data-n]').onclick = () => last ? end() : show(i + 1); host.querySelector('[data-x]').onclick = end; c.run(); };
    const end = () => { alive = false; clr(); host.remove(); };
    q1Snd('pop'); show(0);
  }
  const q1FinOn = () => { try { return localStorage.getItem(q1PK('q1fin')) !== '0'; } catch (e) { return true; } };   // v33.40 : 마감 때 최종 사양 확인 (기본 켜짐)
  const q1OpVal = () => 88;   // v36.74 : CMOS 사양표 바탕 88% 고정 (설정에서 뺌)
  function q1OpApply() { if (!Q1V2) return; const v = q1OpVal(), h = document.documentElement; h.style.setProperty('--q1a', (v / 100).toFixed(2)); h.classList.toggle('q1dk', v < 40); }   // v33.45 : 표 바탕 진하기 — 40% 아래면 흰 글씨
  const q1AutoOn = () => { if (!Q1V2) return false; try { const v = localStorage.getItem(q1PK('q1auto')); return v === 'auto'; } catch (e) { return false; } };   /* v36.77 : 기본은 직접 [다음] (다 읽어도 자동으로 안 넘어감 · 가까이 대고 더 읽을 시간) */   // v33.48 : 인식 완료 후 2초 뒤 자동 (확인 카드를 끈 사람은 기본 수동)
  async function q1V2AskResume(Q, SV, quick) {   // v33.51 : 조립QC — 끝내지 못한 검수 : 새로 시작 / 이어서 진행
    if (S.q1 !== Q || Q.order || Q.asking) return;
    const mins = Math.max(0, Math.round((Date.now() - (SV.t || Date.now())) / 60000)), ago = mins < 1 ? '방금' : mins < 60 ? mins + '분 전' : Math.round(mins / 60) + '시간 전';
    const stg = SV.step === 'free' ? '③ 본체 촬영' : SV.step === 'cmos' ? '② CMOS 대조' : '① 주문서';
    Q.asking = true; q1Call('pause', true);
    const yes = quick ? true : await q1Ask(`<div class="q1v2rs"><h4><i>↺</i>이어서 할까요?</h4><div class="bx"><div>주문<b class="o">${esc(SV.order)}</b></div><div>멈춘 단계<b>${stg}</b></div><div>시간<b>${ago}</b></div></div><small>처음부터면 멈춘 기록은 지워져요</small></div>`, '이어서', false, '처음부터', 1);   // v36.73 : 설정의 이어서 하기 버튼 대신 열 때 바로 묻기 (같은 크기 두 버튼)
    Q.asking = false; if (S.q1 !== Q) return;
    if (!yes) { q1Unsave(); q1Call('pause', false); return; }
    q1Snd('pop'); Q1SAVE.forEach(k => { if (SV[k] !== undefined) Q[k] = SV[k]; }); if (Q.step === 'doc' && Q.ph === 'fit') Q.ph = 'read';
    Q.items = Q.items || {}; Q.cm = Q.cm || {}; Q.bad = Q.bad || {}; Q.w = Q.w || {}; Q.cov = Q.cov || {}; Q.E2 = Q.E2 || {}; Q.msg = '이어서 합니다 · 주문 ' + Q.order; q1Call('pause', false); renderQc1(); }
  function q1V2Set() {   // v35.55 : 조립QC 설정 — 삼성 설정 화면처럼 (아래 시트 · 한 줄 목록 · 항목 누르면 선택 시트 · ✕ / 뒤로가기 / 바깥 / 아래로 내리기로 닫기) · 항목 · 사람별 저장은 그대로
    const old = $('#q1vs'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'q1vs'; el.className = 'q1vs q1vs2';
    const get = (k, d) => { try { return localStorage.getItem(q1PK(k)) || d; } catch (e) { return d; } };
    const OPT = {
      q1auto: ['주문서 다 읽은 뒤', () => q1AutoOn() ? 'auto' : 'tap', [['auto', '끝까지 읽으면 자동', '주문서 끝(운송료 · 1/1)까지 읽으면 2초 뒤 다음 단계로'], ['tap', '직접 [다음]', '셔터를 눌러야 넘어감']]],
      q1card: ['사양 확인 카드', 'doc', [['doc', '주문서 다음', '주문서를 읽은 직후 한 번 확인'], ['cmos', 'CMOS 다음', 'CMOS 사진 확인이 끝난 뒤 확인'], ['off', '안 보임', '카드 없이 바로 진행']]],
      q1gd: ['CMOS 전 주문번호 안내', 'auto', [['auto', '3초 뒤 자동', '안내를 보여주고 3초 뒤 시작'], ['tap', '직접 시작', '[시작]을 눌러야 CMOS 촬영 시작'], ['skip', '안 보임', '안내 없이 바로 CMOS 촬영']]],
      q1czs: ['사진 업로드 화면', () => q1Call('czSkinGet') || 'A', [['A', 'A · 어두운 톤', '재고조사와 같은 색 · 숫자 칸 3개 + 주문 카드'], ['B', 'B · 흰색', '남은 · 완료 나눠 보기 · 밑줄 구분'], ['C', 'C · 한 건씩', '다음 올릴 주문을 크게 · 등록 후 다음 주문으로'], ['off', '컴퓨존 원래 화면', '덧대지 않고 그대로']]] };   // v36.22 : 컴퓨존 사진 업로드 덧대기 (앱 1.0.17+)
    const czsOk = typeof (q1B() || {}).czSkinSet === 'function';
    const cur = k => { const d = OPT[k][1]; return get(k, typeof d === 'function' ? d() : d); };
    const lab = k => (OPT[k][2].find(o => o[0] === cur(k)) || OPT[k][2][0])[1];
    const ic = { gal: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4 4 3 3-2 4 3"/>', err: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>', res: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/>' };
    const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic[k]}</svg>`;
    let pick = '', adv = false;   // v36.72 : 설정 첫 화면은 NAS 한 줄 · 버튼 3개 · 접힌 고급 · 로그아웃
    const back = () => { pick = pick === 'nas' ? 'nasm' : ''; };   // NAS 계정 → NAS 전송 → 설정
    const close = () => { el.remove(); };
    let nasMsg = '', nasBusy = false;   // v35.61 : NAS 전송
    const nasSt = () => { const r = q1Call('nasState'); if (!r) return null; try { return JSON.parse(r); } catch (e) { return null; } };
    const hmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    const nasHtml = () => { const N = nasSt(); if (!N) return '';
      const acc = N.id && N.has, bat = q1Call('nasBatteryOk');
      const st = !acc ? '<span class="q1s-nv">계정을 넣으면 시작</span>' : `<span class="q1s-nv"><b class="ok">올림 ${N.sent || 0}장</b> · <b class="${N.wait ? 'w' : ''}">대기 ${N.wait || 0}장</b></span>`;
      const sub = !acc ? '' : N.err && (!N.last || N.errT > N.last) ? `<small class="w">${esc(N.err)}</small>` : N.last ? `<small>마지막 전송 ${hmm(N.last)}</small>` : '<small>회사 와이파이에서 자동 전송</small>';
      return `<div class="q1s-gl">NAS 전송</div><div class="q1s-g">
        <button type="button" class="it" data-nason><span>NAS 사진 자동 업로드<small>회사 와이파이에서만 동작 · 앱을 꺼도 전송</small></span><i class="q1s-sw${N.on && acc ? ' on' : ''}"></i></button>
        <button type="button" class="it" data-nasacc><span>NAS 계정</span><em${N.authBad ? ' style="color:#f59e0b"' : ''}>${!acc ? '입력 필요' : N.authBad ? '비밀번호 다시 입력' : esc(N.id) + ' · 연결됨'}</em></button>
        ${acc ? `<div class="it"><span>전송 상태${sub}</span>${st}</div><button type="button" class="it" data-nasnow><span>지금 보내기</span><em>${N.wait ? N.wait + '장' : ''}</em></button>` : ''}
        ${acc && bat === false ? '<button type="button" class="it" data-nasbat><span>백그라운드 전송 허용<small>절전 예외로 두면 앱을 꺼도 제때 올라가요</small></span><em>설정</em></button>' : ''}</div>`; };
    const nasRow = () => { const N = nasSt(); if (!N) return ''; const acc = N.id && N.has;   // v36.72 : NAS 는 한 줄 (상태만) → 누르면 NAS 전송 화면
      const em = !acc ? '<em class="w">계정 입력 필요</em>' : N.authBad ? '<em class="w">비밀번호 다시 입력</em>' : N.on ? `<em>켜짐${N.wait ? ' · 대기 ' + N.wait + '장' : ''}</em>` : '<em class="off">꺼짐</em>';
      const sub = !acc ? '사진을 회사 NAS로 자동으로 올려요' : !N.on ? '눌러서 자동 업로드 켜기' : N.err && (!N.last || N.errT > N.last) ? '<span class="w">' + esc(N.err) + '</span>' : N.last ? '마지막 전송 ' + hmm(N.last) : '회사 와이파이에서 자동 전송';
      return `<div class="q1s-g"><button type="button" class="it" data-nasm><span>NAS 전송<small>${sub}</small></span>${em}</button></div>`; };
    const nasMain = () => `<div class="q1s-pk"><div class="q1s-sh"><div class="q1s-gb"></div><div class="q1s-hd"><div><b>NAS 전송</b><small>이 폰에서 찍은 사진을 회사 NAS로</small></div><button type="button" class="q1s-x" data-px aria-label="닫기">✕</button></div>${nasHtml().replace('<div class="q1s-gl">NAS 전송</div>', '')}<div class="q1s-hint"></div></div></div>`;
    const nasSheet = () => { const N = nasSt() || {};
      return `<div class="q1s-pk"><div class="q1s-sh"><div class="q1s-gb"></div><div class="q1s-hd"><div><b>NAS 계정</b><small>DS file 에서 쓰는 아이디 · 비밀번호</small></div><button type="button" class="q1s-x" data-px aria-label="닫기">✕</button></div>
        <div class="q1s-in"><label>NAS 주소 (고정)</label><div class="ro">${esc(N.host || '')}</div></div>
        <div class="q1s-in"><label>아이디</label><input id="q1nid" autocomplete="username" autocapitalize="off" spellcheck="false" value="${esc(N.id || '')}"></div>
        <div class="q1s-in"><label>비밀번호</label><input id="q1npw" type="password" autocomplete="current-password" placeholder="${N.has ? '바꿀 때만 입력' : ''}"></div>
        <button type="button" class="q1s-go" data-naslogin${nasBusy ? ' disabled' : ''}>${nasBusy ? '연결 확인 중…' : '연결 확인 후 저장'}</button>
        <div class="q1s-nm${nasMsg ? (nasMsg[0] === '✓' ? ' ok' : ' bad') : ''}">${esc(nasMsg || '비밀번호는 이 폰 안에만 암호화해서 저장돼요 · 회사 와이파이에서 확인')}</div>
        ${N.has ? '<button type="button" class="q1s-out" data-naslogout style="margin-bottom:6px">이 폰에서 NAS 계정 지우기</button>' : ''}</div></div>`; };
    window.__q1nas = o => { nasBusy = false; nasMsg = o.ok ? '✓ ' + (o.msg || '연결됨') : (o.msg || '연결하지 못했어요'); if (o.ok) q1Snd('done'); else q1Snd('bad', true); if (el.isConnected) { if (o.ok && pick === 'nas') pick = 'nasm'; draw(); } };
    const draw = () => { const fin = q1FinOn(), SV = q1Saved(), Q = S.q1, GN = Q ? q1G(Q) : q1GenOn();   // v35.76 : 맨 위 지금 모드 · 일반 촬영이면 사양 검수 전용 숨김
      const row = k => `<button type="button" class="it" data-p="${k}"><span>${OPT[k][0]}</span><em>${esc(lab(k))}</em></button>`;
      const main = `<div class="q1s-sh" data-sh><div class="q1s-gb" data-gb></div><div class="q1s-hd"><div><b>QC 설정</b><small>${esc(S.me.name || '')}</small></div><button type="button" class="q1s-x" data-x aria-label="닫기">✕</button></div>
        <button type="button" class="q1s-nochk${q1GenOn() ? ' off' : ''}" data-nochk><span>사양 검수<small>${q1GenOn() ? '사용 안 함 · 주문번호만 읽고 사진만 찍어요' : '사용함 · 주문서 사양을 확인해요'}</small></span><i class="q1s-sw${q1GenOn() ? '' : ' on'}"></i></button>
        ${nasRow()}
        <div class="q1s-hint"></div>
        <button type="button" class="q1s-adv${adv ? ' on' : ''}" data-adv><span>고급 설정<small>${adv ? '바꿀 일이 거의 없는 항목이에요' : (GN ? '자동 넘김' : '자동 넘김 · 확인 카드 · 마감 확인')}</small></span><i>${adv ? '▴' : '▾'}</i></button>
        ${adv ? `<div class="q1s-g q1s-g1">${row('q1auto')}${GN ? '' : row('q1card') + `<button type="button" class="it" data-fin><span>마감 때 최종 사양 확인</span><i class="q1s-sw${fin ? ' on' : ''}"></i></button>`}</div>` : ''}   <!-- v36.74 : 제목 없이 한 묶음 · 지금 모드에 맞는 것만 · 사양표 진하기 88% · 업로드 화면 A 고정 -->
        <button type="button" class="q1s-out" data-i="out">로그아웃</button>
        <div class="q1s-v">조립QC · ${esc(APP_VER)}${q1Call('version') ? ' · 앱 ' + esc(q1Call('version')) : ''} · 흔들림 기준 엄격</div></div>`;
      const pk = pick === 'nas' ? nasSheet() : pick === 'nasm' ? nasMain() : pick ? `<div class="q1s-pk"><div class="q1s-sh"><div class="q1s-gb"></div><div class="q1s-hd"><div><b>${OPT[pick][0]}</b></div><button type="button" class="q1s-x" data-px aria-label="닫기">✕</button></div>${OPT[pick][2].map(([v, t, d]) => `<button type="button" class="q1s-op${cur(pick) === v ? ' on' : ''}" data-k="${pick}" data-v="${v}"><i></i><span>${t}<small>${d}</small></span></button>`).join('')}</div></div>` : '';
      el.innerHTML = main + pk; el.classList.toggle('pk', !!pick); };   // v36.74 : 고르기 · NAS 화면이 뜨면 설정 시트는 숨김 (겹쳐 보이던 문제)
    draw(); document.body.appendChild(el);
    el._close = () => { if (pick) { back(); draw(); } else close(); };   // 뒤로가기 : 선택 시트 → 설정 → 닫기
    el.oninput = e => { const r = e.target.closest('[data-op]'); if (!r) return; try { localStorage.setItem(q1PK('q1op'), r.value); } catch (x) { } q1OpApply(); const b = el.querySelector('#q1vsop'); if (b) b.textContent = r.value + '%'; };
    { let y0 = null, sh = null; el.addEventListener('touchstart', e => { const g = e.target.closest('[data-gb],.q1s-hd'); if (!g) return; sh = g.closest('.q1s-sh'); y0 = e.touches[0].clientY; }, { passive: true });
      el.addEventListener('touchmove', e => { if (y0 == null || !sh) return; const d = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${d}px)`; }, { passive: true });
      el.addEventListener('touchend', e => { if (y0 == null || !sh) return; const d = (e.changedTouches[0] || {}).clientY - y0; const s0 = sh; y0 = null; sh = null; if (d > 80) el._close(); else s0.style.transform = ''; }, { passive: true }); }   // 아래로 내려서 닫기
    el.onclick = e => { const t = e.target.closest('button');
      if (!t) { if (e.target === el) close(); else if (e.target.classList.contains('q1s-pk')) { back(); draw(); } return; }
      if (t.hasAttribute('data-x')) return close();
      if (t.hasAttribute('data-px')) { back(); return draw(); }
      if (t.hasAttribute('data-adv')) { adv = !adv; q1Snd('pop', true); draw(); if (adv) { const g = el.querySelector('[data-adv]'); if (g && g.scrollIntoView) g.scrollIntoView({ block: 'start', behavior: 'smooth' }); } return; }
      if (t.hasAttribute('data-nasm')) { pick = 'nasm'; nasMsg = ''; q1Snd('pop', true); return draw(); }
      if (t.hasAttribute('data-czinv')) { if (!czInvCan()) return; q1Snd('pop', true); q1Call('czInv'); return; }   // v36.01 : 컴퓨존 재고조사 (앱 안 · 덧대는 화면 cz_inv.js)
      if (t.dataset.p) { pick = t.dataset.p; q1Snd('pop', true); return draw(); }
      if (t.dataset.k) { if (t.dataset.k === 'q1czs') q1Call('czSkinSet', t.dataset.v);   /* v36.22 : 사진 업로드 화면은 폰(앱)에 저장 */
        else try { localStorage.setItem(q1PK(t.dataset.k), t.dataset.v); } catch (x) { } q1Snd('pop'); pick = ''; return draw(); }
      if (t.hasAttribute('data-fin')) { try { localStorage.setItem(q1PK('q1fin'), q1FinOn() ? '0' : '1'); } catch (x) { } return draw(); }
      if (t.hasAttribute('data-nochk')) { const on = !q1GenOn(); try { localStorage.setItem(q1PK('q1nochk'), on ? '1' : '0'); } catch (x) { } q1Snd('pop'); q1Log('nochk-set', on ? '사용 안 함' : '사용함');   // v36.80 : 주문번호 읽기 전이면 바로 · 읽은 뒤면 그 주문 마감 뒤부터
        const Q = S.q1; if (Q && !Q.practice && !Q.order && Q.step === 'doc') { Q.gen = on; Q.items = {}; Q.cand = {}; Q.vis = {}; Q.allCheer = 0; Q.tShownAt = 0; renderQc1(); } else if (Q && Q.order && !Q.practice) toast('이 주문을 마감하면 바뀌어요');
        return draw(); }
      if (t.hasAttribute('data-nason')) { const N = nasSt(); if (!N) return; if (!(N.id && N.has)) { pick = 'nas'; nasMsg = ''; return draw(); } q1Call('nasSetOn', !N.on); q1Snd('pop'); return draw(); }
      if (t.hasAttribute('data-nasacc')) { pick = 'nas'; nasMsg = ''; q1Snd('pop', true); return draw(); }
      if (t.hasAttribute('data-nasnow')) { q1Call('nasNow'); q1Snd('pop'); const h = el.querySelector('.q1s-pk .q1s-hint') || el.querySelector('.q1s-hint'); if (h) { h.textContent = '보내는 중이에요 · NAS에 닿으면 순서대로 올라가요'; h.classList.add('on'); clearTimeout(h._t); h._t = setTimeout(() => { h.classList.remove('on'); if (el.isConnected && pick !== 'nas') draw(); }, 2600); } return; }
      if (t.hasAttribute('data-nasbat')) { q1Call('nasBattery'); return; }
      if (t.hasAttribute('data-naslogin')) { if (nasBusy) return; const id = (el.querySelector('#q1nid') || {}).value || '', pw = (el.querySelector('#q1npw') || {}).value || '';
        if (!id.trim() || !pw) { nasMsg = '아이디와 비밀번호를 넣어 주세요'; return draw(); }
        nasBusy = true; nasMsg = ''; draw(); q1Call('nasLogin', id.trim(), pw); return; }
      if (t.hasAttribute('data-naslogout')) { q1Call('nasLogout'); nasMsg = ''; pick = 'nasm'; q1Snd('pop'); return draw(); }
      const i = t.dataset.i; if (!i) return;
      if (t.classList.contains('off')) { const h = el.querySelector('.q1s-hint'); if (h) { h.textContent = i === 'err' ? '오류 보내기는 CMOS 단계에서만 쓸 수 있어요' : '이어서 할 검수가 없어요 · 진행하다 멈춘 검수가 있을 때 눌러요'; h.classList.add('on'); clearTimeout(h._t); h._t = setTimeout(() => h.classList.remove('on'), 2600); } q1Snd('bad', true); return; }   // v35.56 : 흐린 버튼은 이유 안내
      el.remove();
      if (i === 'gal') return q1Gallery();
      if (i === 'err') return window.q1Do('cmerr');
      if (i === 'out') { q1Cam(false); if (S.q1) S.q1.camMode = null; return logout(); }
      if (i === 'res') { const r = $('[data-q1="resume"]'); if (r) return r.click(); const SV = q1Saved(), Q = S.q1; if (!SV || !Q) return; q1Snd('pop'); Q1SAVE.forEach(k => { if (SV[k] !== undefined) Q[k] = SV[k]; }); if (Q.step === 'doc' && Q.ph === 'fit') Q.ph = 'read'; Q.items = Q.items || {}; Q.cm = Q.cm || {}; Q.bad = Q.bad || {}; Q.w = Q.w || {}; Q.cov = Q.cov || {}; Q.E2 = Q.E2 || {}; Q.msg = '이어서 합니다 · 주문 ' + Q.order; return renderQc1(); } };
  }
  function q1Settings() {
    const host = document.createElement('div'); host.className = 'q1n-sv';
    const draw = () => { const cm = q1CardMode(), fin = q1FinOn();
      host.innerHTML = `<div class="q1n-sh"><button type="button" data-b>‹</button><h1>설정</h1></div>
        <div class="q1n-l">사양 확인 카드 (주문서 사양 점검 화면)</div>
        <div class="q1n-g">${[['doc', '주문서 다음', '주문서를 읽은 직후 한 번 확인'], ['cmos', 'CMOS 다음', 'CMOS 사진 확인이 끝난 뒤 확인'], ['off', '안 나옴', '카드 없이 바로 진행']].map(([v, t, d]) => `<button type="button" class="q1n-r" data-c="${v}"><span class="q1n-rd ${cm === v ? 'on' : ''}"></span><b>${t}<small>${d}</small></b></button>`).join('')}</div>
        <div class="q1n-l">마감</div>
        <div class="q1n-g"><button type="button" class="q1n-r" data-f><b>최종 사양 확인 보기<small>변경·추가·빠짐이 있는 주문만 마감 때 한 번 표시</small></b><span class="q1n-sw ${fin ? 'on' : ''}"></span></button></div>
        <p class="q1n-nt">이 설정은 이 폰에만 저장됩니다.</p>`;
      host.querySelector('[data-b]').onclick = () => { host.remove(); if (S.q1 && S.q1.step === 'start') renderQc1(); };
      host.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { try { localStorage.setItem('q1card', b.dataset.c); } catch (e) { } draw(); });
      host.querySelector('[data-f]').onclick = () => { try { localStorage.setItem('q1fin', q1FinOn() ? '0' : '1'); } catch (e) { } draw(); };
    };
    document.body.appendChild(host); draw();
  }
  async function q1GoFit(Q, next) {
    const go = () => { Q.chgAsk = 0; if (next) return next(); q1DocSnap(Q); };
    if (Q.practice) return q1PracCard(Q);
    if (Q.chgOk) return go();
    const base = q1Base(Q), T = Q.tags || {}, rows = q1ChgRows(Q), unread = !rows.length && base !== 'b' && ((Q.markN || 0) >= 2 || (base === 'n' && !T.os && !T.st));
    // v32.87 : 사양 확인 카드는 모든 주문에 (주문번호 찍기 전에 확인)
    if (!unread && q1CardMode() !== 'doc') { Q.chgOk = Q.chgOk || 'ok'; return go(); }   // v33.39 : 카드를 뒤로 미루거나 건너뜀
    Q.chgAsk = 1; Q.card = unread ? '' : 'spec'; q1Paint(); q1Call('pause', true); q1Snd(unread ? 'bad' : 'done');
    const yes = unread
      ? await q1Ask((base === 'n' ? `<b class="t">변경 내용을 못 찾았어요</b>` : `<b class="t">변경 줄을 못 읽었어요</b>`) + `<small>음영 줄을 가까이 비춰 주세요</small>`, '변경 없음', true, '다시 읽기')
      : Q1V2 ? await q1Ask(q1V2Card(Q), '맞아요', false, '다시 읽기', 1)
      : await q1Ask('<div class="q1chk">👀 사양이 주문서와 같은지 확인하세요</div>' + q1SpecCard(Q) + `<div class="q1rr"><small>틀린 항목만 다시 읽기</small>${q1DocKeys(Q).map(k => `<button type="button" data-rr="${k}">${Q1_AB[k] || k}</button>`).join('')}</div>`, '맞음', false, '전부 다시 읽기');
    Q.card = ''; q1Call('pause', false);
    if (S.q1 !== Q) return;
    if (typeof yes === 'string' && yes.indexOf('rr:') === 0) {   // v32.87 : 그 항목만 다시 읽기 (읽은 건 그대로)
      const k = yes.slice(3); if (k === 'order') { Q.order = ''; Q.ordC = null; } else { delete Q.items[k]; if (Q.cand) delete Q.cand[k]; }
      if (Q.vis) delete Q.vis[k]; Q.chgAsk = 0; Q.tDone = 0; Q.allCheer = 0; Q.tShownAt = 0; Q.ph = 'read'; Q.msg = (Q1_AB[k] || k) + ' 줄을 다시 비춰 주세요'; q1Log('reread', k); return renderQc1(); }
    if (yes) { Q.chgOk = Q.chgOk === 'report' ? 'report' : unread ? 'unread' : 'ok'; q1Log(unread ? 'chg-unread' : 'chg-ok', rows.length + '줄'); q1Snd('pop'); return go(); }
    Q.chgAsk = 0; Q.items = {}; Q.cand = {}; Q.mb = null; Q.vga = null; Q.mbSee = null; Q.vgaSee = null; Q.docL = null; Q.gone = null; Q.goneC = null; Q.markN = 0; Q.tDone = 0; Q.bk = null; Q.set = null; Q.nob = null; Q.man = null; Q.endN = 0; Q.endT = 0; Q.nobAsked = 0; Q.seenC = null; Q.lastNew = 0; Q.noted = {}; Q.toFit = null; Q.vis = {}; Q.allCheer = 0; Q.tShownAt = 0; Q.msg = '음영 줄을 가까이 비춰 주세요'; renderQc1();
  }
  // 전표 : 틀 맞춰 찍기 — 틀 안에 주문번호 + 읽은 코드 2개 이상이 두 번 연속 보이면 전체가 들어온 것으로 보고 자동 촬영
  // v32.49 : 전표 사진 — 화면 가운데 '주문번호' 틀 안에 읽어 둔 주문번호가 두 번 연속 보이면 자동 촬영 (부품 코드 · 전표 전체는 안 봄)
  const Q1_OF = { x0: 0.07, x1: 0.93, y0: 0.19, y1: 0.35 };
  // v32.81 : 자동 촬영 전 2초 카운트다운 — 조건이 유지될 때만 (잠깐 끊기면 0.5초까지 봐줌, 더 끊기면 처음부터)
  const Q1_CD = 2000, Q1_NEAR_DOC = 0.30;   // Q1_NEAR_DOC : 주문번호 글자 줄 긴 쪽이 화면의 이만큼 이상일 때만 "가까움"
  function q1CdShow(n) { const host = $('#q1lay') || $('.q1c'); if (!host) return; let el = $('#q1cd'); if (!el) { el = document.createElement('div'); el.id = 'q1cd'; el.className = 'q1cd'; host.appendChild(el); } if (el.dataset.n !== String(n)) { el.dataset.n = n; el.innerHTML = `<b>${n}</b><small>움직이지 마세요</small>`; } }
  function q1CdClear(Q) { if (Q) Q.cdT = 0; const el = $('#q1cd'); if (el) el.remove(); }
  function q1Count(Q, ok, go) {
    const now = Date.now();
    if (!ok) { if (Q.cdT && now - (Q.cdLast || 0) > 500) q1CdClear(Q); return; }
    Q.cdLast = now; if (!Q.cdT) { Q.cdT = now; Q.cdN = 0; }
    const left = Math.ceil((Q1_CD - (now - Q.cdT)) / 1000);
    if (left > 0) { if (left !== Q.cdN) { Q.cdN = left; q1Snd('pop'); } q1CdShow(left); }
    if (now - Q.cdT >= Q1_CD) { q1CdClear(Q); go(); }
  }
  function q1DocFit(o) {
    const Q = S.q1, od = String(Q.order || ''); if (!od) return;
    let hit = false, near = false;
    (o.lines || []).forEach((l, i) => { const d = String(l[0] || '').replace(/\D/g, ''); if (!(d.includes(od) || (od.length >= 8 && d.includes(od.slice(-6))))) return;
      const b = o.sl && o.sl[i]; if (!b) { hit = true; near = true; return; } const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; if (cx > Q1_OF.x0 && cx < Q1_OF.x1 && cy > Q1_OF.y0 && cy < Q1_OF.y1) { hit = true; const lg = Math.max(b[2] - b[0], b[3] - b[1]); Q.nearV = lg; if (lg >= Q1_NEAR_DOC) near = true; } });
    if (hit && !near && Q.tDoc2 && Date.now() - Q.tDoc2 > 20000) near = true;   // 20초 넘게 안 되면 막히지 않게 통과
    if (!Q.tDoc2) Q.tDoc2 = Date.now();
    const was = !!Q.ofOn, wasFar = !!Q.farHint; Q.ofOn = hit && near; Q.farHint = hit && !near; Q.fitC = Q.ofOn ? (Q.fitC || 0) + 1 : 0;
    if (was !== Q.ofOn || wasFar !== Q.farHint) q1Paint();
    const rdy = !!(Q.ofOn && Q.fitC >= 2 && !Q.busyShot);   // v32.82 : 자동 촬영 없음 — 틀의 숫자 크기에 맞으면 셔터 깜빡 + "찍으세요"
    if (rdy !== !!Q.docReady) { Q.docReady = rdy; if (rdy) q1Snd('done'); q1ShutPaint(); q1Paint(); }
  }

  // CMOS : 읽은 값 반영 (일치 = 바로 고정, 불일치 = 같은 값 두 번 연속일 때)
  function q1CmApply(R) {
    const Q = S.q1;
    Object.keys(Q.E).forEach(k => {
      const v = R[k]; if (!v) return;
      if (v.w) { const w = Q.w[k]; if (v.w.st === 'ok') Q.w[k] = { st: 'ok' }; else if (!w || w.st !== 'ok') { const c = w && w.seen === v.w.seen ? (w.c || 1) + 1 : 1; Q.w[k] = { st: c >= 2 ? 'diff' : (w && w.st) || '', seen: v.w.seen, c }; } }
      if (Q.cm[k] === 'ok') return;
      if (v.st === 'ok') { Q.cm[k] = 'ok'; delete Q.bad[k]; return; }   // v32.87 : 소리 · 진동 · 체크는 q1VisTick 이 하나씩
      if (v.st === 'bad') { const b = Q.bad[k]; Q.bad[k] = b && b.seen === v.seen ? { seen: v.seen, n: b.n + 1 } : { seen: v.seen, n: (b && b.n >= 2 && Q.cm[k] === 'bad') ? b.n : 1 }; if (Q.bad[k].n >= 2 && Q.cm[k] !== 'bad') { Q.cm[k] = 'bad'; q1Snd('bad'); } }
    });
  }
  const q1CmDecided = Q => Object.keys(Q.E).every(k => Q.cm[k] === 'ok' || Q.cm[k] === 'bad');
  function q1CmRead(o) {
    const Q = S.q1; q1CmApply(q1CmMatch(Q, q1Text(o.lines)));
    if (q1CmDecided(Q) && !Q.toFit) { const okA = Object.keys(Q.E).every(k => Q.cm[k] === 'ok'); q1Snd(okA ? 'done' : 'bad'); q1Cheer(okA ? '사양 일치' : '불일치 항목 있음', !okA); Q.toFit = setTimeout(() => { Q.toFit = null; if (S.q1 === Q && Q.step === 'cmos' && Q.ph === 'read') { Q.ph = 'fit'; Q.fitC = null; renderQc1(); } }, 700); }
  }
  // v31.93 : CMOS 는 처음부터 틀 — 틀 안 화면을 전표와 대조 · 전부 일치하면 자동 촬영 · 아니면 [불일치로 진행]
  const q1AllOk = Q => { const ks = Object.keys(Q.E || {}); return ks.length > 0 && ks.every(k => Q.cm[k] === 'ok'); };
  const Q1EFIX = new WeakSet();
  function q1CmFit(o) {
    const txt = q1Text(o.lines), Q = S.q1;
    if (Q.E && Q.items && !Q1EFIX.has(Q.E)) { Q1EFIX.add(Q.E); try { const e2 = q1Expect(q1P(Q)); if (e2.cpu && Q.E.cpu !== e2.cpu) { q1Log('cpu-exp', Q.order + ' 기대값 ' + Q.E.cpu + ' → ' + e2.cpu); Q.E.cpu = e2.cpu; delete Q.cm.cpu; delete Q.bad.cpu; } const x2 = q1Expect2(q1P(Q)); if (Q.E2 && x2.memN && Q.E2.memN !== x2.memN) { Q.E2.memN = x2.memN; if (Q.cm.mem !== 'ok') { delete Q.cm.mem; delete Q.bad.mem; } } } catch (e) { } }   // v33.61 : 이어서 하기로 불러온 잘못된 CPU 기대값 고침
    if (q1DocLike(Q, txt)) { if (Date.now() - (Q.docLikeT || 0) > 4000) { Q.docLikeT = Date.now(); Q.msg = '주문서 말고 CMOS 화면을 비춰 주세요'; q1Paint(); } return; }   // v33.56 : CMOS 단계에서 주문서 글자로 일치 처리되던 문제
    const R = q1CmMatch(Q, txt); q1CmApply(R);
    if (/M\.?2|SATA|NVMe|[0-9]\s*[GT]B/i.test(txt)) Q.cmTxtLast = txt;   // v33.45 : 지연 로그용 — 마지막으로 저장장치 글자가 보였던 화면
    if (Q1V2) q1MbSee(Q, txt);
    if (!Q.vendor) { const v = c1Vendor(String(txt || '').replace(/[\[【][^\]】\n]{0,24}[\]】]/g, ' ')); if (v) Q.vendor = v.id; }   // v33.60 : 주문서의 [MSI] 같은 괄호 글자로는 안 정함
    const ks = Object.keys(Q.E), all = q1AllOk(Q), vis = ks.filter(k => R[k] && R[k].st !== 'wait');
    if (all && q1CmShownAll(Q) && !Q.cheered) { Q.cheered = 1; try { q1Log('cm-txt', (Q.order || '?') + ' ' + JSON.stringify(Q.E) + (Q.E2 && Q.E2.memN ? ' memN' + Q.E2.memN : '') + '\n' + String(txt || '').slice(0, 1700)); } catch (e) { } q1Snd('done'); q1Cheer('사양 일치'); setTimeout(() => { if (S.q1 === Q && Q.step === 'cmos') renderQc1(); }, 50); }
    let fill = true; { const SL = (o.sl || []).filter(b => b && b.length === 4);   // v32.81 : 모니터 글자가 틀을 충분히 채울 때만 (멀거나 작게 보이면 안 찍음)
      if (SL.length >= 3) { const x0 = Math.min(...SL.map(b => b[0])), x1 = Math.max(...SL.map(b => b[2])), y0 = Math.min(...SL.map(b => b[1])), y1 = Math.max(...SL.map(b => b[3])), w = x1 - x0, h = y1 - y0; fill = Math.min(w, h) >= 0.4 && Math.max(w, h) >= 0.6; }
      if (!fill && Q.tCm && Date.now() - Q.tCm > 25000) fill = true; }
    const ok = all && vis.length >= Math.min(2, ks.length) && fill;
    Q.fitC = ok ? (Q.fitC || 0) + 1 : 0;
    q1Frame(ks.some(k => Q.cm[k] === 'bad') ? 3 : ok ? 2 : vis.length ? 1 : 0);
    const VD = C1_VENDOR.find(v => v.id === Q.vendor), miss = ks.filter(k => Q.cm[k] !== 'ok');
    Q.lastCmTxt = txt;   // v33.30 : 가까이 대고 읽기 — 다 맞으면 물러나서 화면 전체 촬영
    Q.fitHint = all ? (Q.practice ? '사양 일치' : '뒤로 물러나 화면 전체가 보이게 · 찍으세요')
      : VD && Q.tCm && Date.now() - Q.tCm > 8000 && miss.length ? `가까이 · ${VD.id} ${Q1_CAT[miss[0]]}: ${VD[miss[0] === 'hdd' ? 'ssd' : miss[0]] || ''}` : '사양 글자에 한 뼘 거리로 가까이 대세요';
    if (!all && Q.tCm && !Q.slowCm && Date.now() - Q.tCm > 40000) { Q.slowCm = 1; q1Log('slow-cmos', Q.order + (Q.vendor ? ' [' + Q.vendor + ']' : '') + ' 40초 넘게 대조 안 됨: ' + ks.filter(k => Q.cm[k] !== 'ok').map(k => k + '=' + (Q.cm[k] === 'bad' ? Q.bad[k].seen : '?') + '(기대 ' + q1ExpLabel(k, Q.E) + ')').join(' ') + ' | 읽은 글자: ' + String(txt || Q.cmTxtLast || '').replace(/\s+/g, ' ').slice(0, 500)); }   // v33.30 : 원인 확인용 글자만 (사진 아님)
    // v32.82 : 자동 촬영 없음 — 앱은 읽고 안내만. 읽힌(아직 안 담은) 항목이 안정되면 셔터를 깜빡이고 "사진을 찍으세요"
    Q.cmFill = fill;
    const nk = q1CmNew(Q), sig = nk.join(',');
    Q.pgC = nk.length && sig === Q.pgSig ? (Q.pgC || 0) + 1 : nk.length ? 1 : 0; Q.pgSig = sig;
    const rdy = all && !Q.practice && Q.pgC >= 2 && !Q.busyShot && !Q.asking;   // v33.30 : 전부 맞은 뒤에만 '찍으세요' (일부만은 셔터를 직접 누르면 그 화면 1장)   // v32.84 : 틀 채움은 안내만 (막지 않음 — 수동 촬영)
    Q.pgHint = ''; if (Q.shotK && Object.keys(Q.shotK).length && !all) { const miss = ks.filter(k => !Q.cm[k]).map(k => Q1_CAT[k] || k); if (miss.length) Q.pgHint = `${miss.join(' · ')}를 확인해 주세요 (다음 화면으로 넘기세요)`; }
    if (rdy !== !!Q.ready) { Q.ready = rdy; if (rdy) q1Snd('done'); q1ShutPaint(); q1Paint(); }
    if (Q.practice && Q.pracCm && q1CmDecided(Q) && !Q.pracEnd) { Q.pracEnd = 1; setTimeout(() => { if (S.q1 === Q) q1PracCmEnd(Q); }, 700); }   // v33.30 : CMOS 연습 — 결정되면 결과 카드
  }
  // v33.13 : 저장된 CMOS 사진 위에 주문번호(좌상단 파랑) + 사양 결과 칩(좌하단) 을 앱이 그려 넣음 (구버전 앱은 stamp 가 없어 그냥 건너뜀)
  function q1Stamp(o, keys, all) {   // v33.39 : all = 마지막 사진 → 앞 사진(1번)에서 이미 읽은 항목도 목록에 남김
    try {
      const Q = S.q1; if (!Q || !o || !o.uri || !Q.E) return;
      if (Q1V2) { q1Call('stamp', o.uri, JSON.stringify({ order: Q.order || '', items: [] })); return; }   // v33.45 : 조립QC — 사진 왼쪽 위 주문번호만
      const full = all ? Object.keys(Q.E) : keys, items = full.map(k => {
        const s = Q.cm[k], mn = k === 'mem' && (Q.E2 || {}).memN ? Q.E.mem + 'GB (' + Q.E2.memN + '개)' : '';
        const lab = Q.altHit && Q.altHit[k] ? '기본 ' + q1ExpLabel(k, Q.EA) : (mn || q1ExpLabel(k, Q.E)), mk = q1MakerOf((Q.items[k] || {}).it), nm = (Q1_AB[k] || k) + ' · ';
        const pv = all && keys.indexOf(k) < 0 ? ' · 1번 사진' : '';
        if (s === 'ok') return { st: 'ok', t: nm + [mk, lab].filter(Boolean).join(' ') + pv };
        if (s === 'bad') return { st: 'bad', t: nm + '주문서 ' + lab + ' → 화면 ' + ((Q.bad[k] || {}).seen || '') + pv };
        return { st: 'wait', t: nm + [mk, lab].filter(Boolean).join(' ') + ' (못 찾음)' };
      });
      q1Call('stamp', o.uri, JSON.stringify({ order: Q.order || '', items }));
    } catch (e) { q1Log('stamp', String(e && e.message || e)); }
  }
  function q1CmReport(Q, ks) {   // v33.36 : CMOS 불일치 오류 보내기 — 읽은 글자만 서버로 (사진 X)
    try { const got = { kind: 'cmos', order: Q.order || '', expect: Q.E, exp2: Q.E2 || null, cm: Q.cm, bad: Q.bad, vendor: Q.vendor || '' };
      api('qc', { op: 'report1', order: Q.order || '', wrong: ('cmos:' + ks.join(',')).slice(0, 190), got, txt: String(Q.lastCmTxt || '').slice(0, 8000), lines: null, appVer: q1Call('version') || '' }).catch(e => q1Log('report-fail', String(e && e.message || e)));
      q1Log('cmos-report', Q.order + ' ' + ks.map(k => k + ':' + (Q.cm[k] === 'bad' ? Q.bad[k].seen : '못찾음')).join(' '));
    } catch (e) { q1Log('report-fail', String(e && e.message || e)); }
  }
  async function q1CmShoot(forced) {
    const Q = S.q1; if (Q.busyShot) return;
    const ks = Object.keys(Q.E), wd = ks.filter(k => Q.w[k] && Q.w[k].st === 'diff');
    if (!forced && wd.length) {   // 용량은 맞고 제조사 · 개수만 다름 → 한 번 확인
      q1Call('pause', true); Q.asking = true;
      const yes = await q1Ask(`<b class="t">확인이 필요합니다</b>${wd.map(k => `<p>${Q1_CAT[k]} · ${k === 'mem' ? '개수' : '제조사'} — 주문서 사양 ${esc(k === 'mem' ? (Q.E2.memN || 1) + '개' : (Q.E2[k + 'Br'] || []).filter(Boolean).join('+'))} · 화면 ${esc(Q.w[k].seen)}</p>`).join('')}`, '확인 · 진행');
      Q.asking = false; if (!yes) { Q.fitC = 0; q1Call('pause', false); return; }
    }
    Q.busyShot = true; Q.forced = !!forced; q1Call('pause', true); q1Flash(); q1Call('shot', true, q1TagCm(Q));
    if (forced && !Q.skipK) q1Log('forced', Q.order + ' ' + Object.keys(Q.E).filter(k => Q.cm[k] !== 'ok').map(k => k + ':' + (Q.cm[k] === 'bad' ? Q.bad[k].seen : '못찾음')).join(' '));
  }
  // v33.60 : 메인보드 · 그래픽카드 — 주문서에서 같이 읽고 (코드 목록 → 없으면 글자) CMOS 보드 제조사 · 본체 사진 그래픽 종류와 비교 (못 보면 그냥 통과)
  const qxFam = n => /지포스|GeForce|\bRTX\b|\bGTX\b/i.test(n) ? 'GEFORCE' : /라데온|Radeon|\bRX\s?\d{3,4}/i.test(n) ? 'RADEON' : /인텔\s*Arc|\bArc\s*[AB]\d/i.test(n) ? 'ARC' : '';
  const qxBr = n => ((String(n || '').match(/^\s*\[([^\]]+)\]/) || [])[1] || '').trim();
  const qxMbN = b => String(b || '').toUpperCase().split(/\s+/)[0];
  const Q1_FAM = { GEFORCE: '지포스', RADEON: '라데온', ARC: '인텔 Arc' };
  const qxVgaShort = n => { const m = String(n || '').match(/\b(RTX|GTX|RX)\s*(\d{3,4})\s*(Ti\s*SUPER|Ti|SUPER|XTX|XT|GRE)?/i) || String(n || '').match(/\bArc\s*([AB]\d{3})/i); return m ? m[0].replace(/\s+/g, ' ').trim() : q1Short(String(n || '').replace(/^\s*\[[^\]]*\]\s*/, ''), 18); };
  const qxMbShort = n => q1Short(String(n || '').replace(/^\s*\[[^\]]*\]\s*/, '').replace(/^\[[^\]]*\]\s*/, '').replace(/\(.*$/, '').replace(/\s+(코잇|대원씨티에스|인텍앤컴퍼니|STCOM|제이씨현|피씨디렉트|디앤디컴|에즈윈|도우정보|명인일렉트로닉스).*$/, '').trim(), 22);
  function q1MbVga(Q, txt) {
    const t = String(txt || '');
    (t.match(/(?<!\d)\d{6,7}(?!\d)/g) || []).forEach(c => { const r = QCX && QCX.get(c); if (!r) return;
      if (r.k === 'mb' && (!Q.mb || !Q.mb.c)) Q.mb = { c, n: r.n, br: qxBr(r.n) };
      if (r.k === 'vga' && (!Q.vga || !Q.vga.c)) Q.vga = { c, n: r.n, br: qxBr(r.n), fam: qxFam(r.n) }; });
    if (!Q.mb) { const m = t.match(/[\[【]\s*(ASUS|MSI|GIGABYTE|ASRock|BIOSTAR|Colorful|MAXSUN|ECS|NZXT)\s*[\]】]\s*([^\n\[]{0,40}?\b[ABHQWXZ][3-8]\d0[EIM]?(?![A-Za-z0-9])[^\n\[]{0,20})/i); if (m) Q.mb = { c: '', n: '[' + m[1] + '] ' + m[2].trim(), br: m[1] }; }   // 코드 못 읽으면 [제조사] + 칩셋 글자
    if (!Q.vga) { const m = t.match(/[\[【]\s*([A-Za-z]{2,12})\s*[\]】]\s*([^\n\[]{0,8}(지포스|라데온|GeForce|Radeon)[^\n\[]{0,30})/i); if (m) Q.vga = { c: '', n: '[' + m[1] + '] ' + m[2].trim(), br: m[1], fam: qxFam(m[3]) }; }
  }
  const Q1_MBV = [['MSI', /CLICK\s*BIOS|M-FLASH|GAME\s*BOOST/i], ['ASUS', /UEFI\s*BIOS\s*Ut[il1]{1,4}ty|Ai\s*Tweaker|Q-Fan\s*Control/i], ['GIGABYTE', /Q-Flash|Easy\s*Mode|Smart\s*Fan\s*[56]/i], ['ASROCK', /ASRock|Instant\s*Flash/i], ['BIOSTAR', /BIOSTAR/i]];   // BIOS 화면에만 나오는 글자 (부품 이름 · 주문서 글자로는 안 정함)
  function q1MbSee(Q, txt) {
    if (!Q.mb || !Q.mb.br || Q.asking) return; const exp = qxMbN(Q.mb.br); if (!Q1_MBV.some(v => v[0] === exp)) return;
    const S2 = Q.mbSee = Q.mbSee || { c: {} }; if (S2.st) return;
    const hit = Q1_MBV.filter(v => v[1].test(txt)).map(v => v[0]); if (hit.length !== 1) return; const v = hit[0]; S2.c[v] = (S2.c[v] || 0) + 1; if (S2.c[v] < 2) return;
    S2.st = v === exp ? 'ok' : 'bad'; S2.v = v; S2.exp = exp; if (S2.st === 'ok') return;
    q1Log('mbdiff', Q.order + ' 주문서 ' + exp + ' (' + String(Q.mb.n || '').slice(0, 50) + ') / CMOS ' + v); q1Snd('bad'); q1MbAsk(Q); }
  async function q1MbAsk(Q) { const S2 = Q.mbSee; Q.asking = true; q1Call('pause', true);
    const yes = await q1Ask(`<b class="t">보드 제조사가 다릅니다</b><p>주문서 ${esc(S2.exp)} · CMOS 화면 ${esc(S2.v)}</p>`, '기록하고 계속', true, '다시 읽기');
    Q.asking = false; if (S.q1 !== Q) return; if (!yes) Q.mbSee = null; else q1Log('mbdiff-go', Q.order + ' ' + S2.exp + '≠' + S2.v); q1Call('pause', false); q1Paint(); }
  function q1MbRow(Q) { if (!Q1V2 || !Q.mb || !Q.mb.br || !Q.mbSee || Q.mbSee.st !== 'bad') return ''; const S2 = Q.mbSee || {}, st = S2.st === 'ok' ? 'x-ok' : S2.st === 'bad' ? 'x-no' : 'x-wt';
    return `<div class="q1x ${st}" style="--cc:#a78bfa"><b class="q1x-t">보드</b><div class="q1x-a"><small>주문서</small><em><i class="q1x-m">${esc(Q.mb.br)}</i>${esc(qxMbShort(Q.mb.n))}</em></div><i class="q1x-dv"></i><div class="q1x-b"><small>CMOS</small><em>${S2.st ? esc(S2.v) : '—'}</em></div><u class="q1x-k">${S2.st === 'ok' ? '✓' : S2.st === 'bad' ? '✕' : ''}</u></div>`; }
  function q1VgaSee(Q, txt) {   // 본체 사진 단계 — 그래픽카드 위 GEFORCE / RADEON 글자가 보일 때만
    if (!Q1V2 || !Q.vga || !Q.vga.fam || Q.asking) return; const S2 = Q.vgaSee = Q.vgaSee || { c: {} }; if (S2.st) return;
    const t = String(txt || ''), hit = [/GE\s?FORCE/i.test(t) ? 'GEFORCE' : '', /RADEON/i.test(t) ? 'RADEON' : ''].filter(Boolean); if (hit.length !== 1) return;
    const v = hit[0]; S2.c[v] = (S2.c[v] || 0) + 1; if (S2.c[v] < 2) return; S2.st = v === Q.vga.fam ? 'ok' : 'bad'; S2.v = v; S2.exp = Q.vga.fam;
    if (S2.st === 'ok') { q1Log('vga-ok', Q.order + ' ' + v); q1Paint(); return; }
    q1Log('vgadiff', Q.order + ' 주문서 ' + Q.vga.fam + ' (' + String(Q.vga.n || '').slice(0, 50) + ') / 본체 ' + v); q1Snd('bad');
    (async () => { Q.asking = true; q1Call('pause', true); const yes = await q1Ask(`<b class="t">그래픽카드 종류가 다릅니다</b><p>주문서 ${esc(Q1_FAM[S2.exp] || S2.exp)} · 본체 ${esc(S2.v)}</p>`, '기록하고 계속', true, '다시 보기');
      Q.asking = false; if (S.q1 !== Q) return; if (!yes) Q.vgaSee = null; else q1Log('vgadiff-go', Q.order); q1Call('pause', false); q1Paint(); })(); }
  function q1FixDone(Q, back) {   // v33.60 : 주문서 한 줄 다시 읽기 끝 → CMOS 로 (맞았던 항목은 그대로)
    const F = Q.fix; if (!F) return; Q.fix = null;
    if (back || !Q.items[F.k]) Q.items[F.k] = F.old; else q1Log('docfix-ok', Q.order + ' ' + F.k + ' → ' + String(q1Full(Q.items[F.k].it) || '').slice(0, 80));
    const PP = q1P(Q), PA = q1PAlt(PP); Q.E = q1Expect(PP); Q.E2 = q1Expect2(PP); Q.EA = PA ? q1Expect(PA) : null; Q.E2A = PA ? q1Expect2(PA) : null;
    Object.keys(Q.man || {}).forEach(m => Object.keys(Q.E).forEach(k => { if (k === m || k.indexOf(m) === 0) delete Q.E[k]; }));
    Q.cm = {}; Object.keys(F.keep).forEach(x => { if (x in Q.E) Q.cm[x] = 'ok'; }); Q.bad = {}; Q.w = {}; Q.ready = false; Q.cheered = 0; Q.fitC = 0; Q.badHide = '';
    Q.step = 'cmos'; Q.ph = 'fit'; Q.tCm = Date.now(); Q.slowCm = 0; Q.msg = back ? '' : (Q1_CAT[F.k] || F.k) + ' 다시 읽음 · CMOS를 다시 비춰 주세요'; q1Snd('pop'); renderQc1(); }
  function q1Ask(html, okLabel, danger, noLabel, flat) {   // 카메라 화면 위 확인 창 · flat = 가로로 돌리지 않음 (v33.59 : 조립QC 사양 카드)
    return new Promise(res => {
      const host = (flat && $('.q1c')) || $('#q1lay') || $('.q1c') || document.body, el = document.createElement('div'); el.className = 'q1ask';
      el.innerHTML = `<div>${html}<div class="q1ask-b"><button type="button" data-x>${esc(noLabel || '취소')}</button><button type="button" class="${danger ? 'danger' : 'primary'}" data-y>${esc(okLabel)}</button></div></div>`;
      host.appendChild(el); const done = v => { el.remove(); res(v); };
      el.querySelector('[data-x]').onclick = () => done(false); el.querySelector('[data-y]').onclick = () => done(true); el.querySelectorAll('[data-rr]').forEach(b => { b.onclick = () => done('rr:' + b.dataset.rr); });
    });
  }

  const q1BlurMin = () => { if (Q1V2) return 34; const v = parseFloat(localStorage.getItem('q1blur')); return isFinite(v) ? v : 28; };   // v33.43 : 조립QC 는 엄격 고정   // v33.36 : 선명도 점수(높을수록 선명) 이 값보다 낮으면 흔들린 사진 — 현장 사진으로 조정 가능 (localStorage q1blur)
  function q1GvRefresh() {   // v33.37 : 셔터 옆 마지막 사진 동그라미 (구버전 앱은 숨김)
    const b = document.getElementById('q1gv'); if (!b) return;
    try { const r = q1Call('photoList', 1); if (r === undefined || r === null) return; const L = JSON.parse(r) || []; if (!L.length) return;
      const u = q1Call('photoThumb', L[0].u, 120); if (!u) return; b.style.backgroundImage = 'url(' + u + ')'; if (!Q1V2) b.style.display = ''; } catch (e) { }
  }
  const q1CzOk = () => { const b = q1B(); return !!(b && typeof b.czOpen === 'function'); };   // v35.63 : 컴퓨존 사진 업로드 (앱 1.0.10+)
  const q1CzMarks = () => { try { return JSON.parse(q1Call('czMarks') || '{}') || {}; } catch (e) { return {}; } };
  async function q1Gallery() {   // v35.56 : 사진첩 — 날짜별 / 주문별 묶어 보기 · 두 손가락(또는 − +)으로 칸 크기 · 길게 눌러 여러 장 선택 → 지우기 (v33.39 : 크게 보기 · 넘기기 · 확대는 그대로)
    const raw = q1Call('photoList', 400);
    const host = document.createElement('div'); host.className = 'q1gl q1gl2';
    const gk = k => q1PK(k), gget = (k, d) => { try { return localStorage.getItem(gk(k)) || d; } catch (e) { return d; } }, gset = (k, v) => { try { localStorage.setItem(gk(k), v); } catch (e) { } };
    let by = gget('q1gby', 'date'), col = Math.max(2, Math.min(6, parseInt(gget('q1gcol', '3'), 10) || 3)), sel = null;
    host.innerHTML = `<div class="q1gl-h"><b>조립검수 사진</b><div class="q1gl-hr"><button type="button" class="q1gl-sz" data-z="1" aria-label="작게">−</button><button type="button" class="q1gl-sz" data-z="-1" aria-label="크게">＋</button><button type="button" class="q1gl-sb" data-sel>선택</button><button type="button" class="q1gl-x" data-x aria-label="닫기">✕</button></div></div>
      <div class="q1gl-seg"><button type="button" data-by="date">날짜별</button><button type="button" data-by="order">주문별</button></div>${q1CzOk() ? '<button type="button" class="q1gl-cz" data-cz="">조립완료 사진 업로드</button>' : ''}<div class="q1gl-g" id="q1glg"></div>
      <div class="q1gl-bar" hidden><span id="q1glsn">0장 선택</span><button type="button" data-all>전체</button><button type="button" class="d" data-del>지우기</button></div><div class="q1gl-cf" hidden></div>`;
    document.body.appendChild(host);
    { const nw = (() => { try { return JSON.parse(raw || '[]').filter(o => o.s === 0).length; } catch (e) { return 0; } })(); if (nw) { const b = document.createElement('button'); b.type = 'button'; b.className = 'q1gl-nas'; b.textContent = '↑ 대기 ' + nw; b.title = 'NAS 전송 대기 ' + nw + '장';   // v35.61 · v35.65 : 누르면 바로 전송 → 6초 · 15초 뒤 표시 새로고침
        b.onclick = ev => { ev.stopPropagation(); q1Call('nasNow'); q1Snd('pop'); b.textContent = '보내는 중'; b.disabled = true;
          const re = () => { if (!host.isConnected) return; try { const M = new Map((JSON.parse(q1Call('photoList', 400) || '[]') || []).map(o => [o.u, o.s])); L.forEach(o => { if (M.has(o.u)) o.s = M.get(o.u); }); } catch (x) { } const w = L.filter(o => o.s === 0).length; b.textContent = w ? '↑ 대기 ' + w : '✓ 완료'; b.disabled = !w; draw(); };
          setTimeout(re, 6000); setTimeout(re, 15000); };
        host.querySelector('.q1gl-hr').prepend(b); } }
    const g = host.querySelector('#q1glg'), bar = host.querySelector('.q1gl-bar'), sn = host.querySelector('#q1glsn'), cf = host.querySelector('.q1gl-cf');
    host._close = () => { if (sel) { sel = null; paintSel(); } else host.remove(); };
    if (raw === undefined || raw === null) { g.innerHTML = '<div class="q1gl-e">사진 보기는 앱을 새 버전으로 업데이트하면 사용할 수 있어요.<br>검수 시작 화면의 [업데이트]를 눌러 주세요.</div>'; host.querySelector('[data-x]').onclick = () => host.remove(); return; }
    let L = []; try { L = JSON.parse(raw) || []; } catch (e) { }
    const hm = t => { const d = new Date(t * 1000); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    const dk = t => { const d = new Date(t * 1000); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); };
    const md = t => { const d = new Date(t * 1000); return (d.getMonth() + 1) + '/' + d.getDate(); };   // v35.74 : 주문별 — 주문번호 옆 날짜
    const dl = t => { const d = new Date(t * 1000), n = Date.now() / 1000; return dk(t) === dk(n) ? '오늘' : dk(t) === dk(n - 86400) ? '어제' : (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };
    const nm = o => String(o.n || '').replace(/\.jpe?g$/i, ''), od = o => (nm(o).match(/^(\d{6,10})/) || [])[1] || '';
    const thumbs = new Map(); let czM = q1CzMarks();
    const czVis = () => { if (document.visibilityState === 'visible' && host.isConnected) { czM = q1CzMarks(); draw(); } else if (!host.isConnected) document.removeEventListener('visibilitychange', czVis); };   // 컴퓨존 화면에서 돌아오면 ✓ 다시 그림
    if (q1CzOk()) document.addEventListener('visibilitychange', czVis);
    const draw = () => {
      host.querySelectorAll('[data-by]').forEach(x => x.classList.toggle('on', x.dataset.by === by));
      g.style.setProperty('--col', col); g.innerHTML = '';
      if (!L.length) { sel = null; paintSel(); g.innerHTML = '<div class="q1gl-e">아직 저장된 사진이 없어요.<br><small>삼성 갤러리 → 앨범 → 조립검수 에도 같은 사진이 있어요.</small></div>'; return; }
      const G = new Map();
      L.forEach((o, i) => { const k = by === 'order' ? (od(o) || '기타') : String(dk(o.t)); if (!G.has(k)) G.set(k, []); G.get(k).push(i); });
      G.forEach((ix, k) => { const f = L[ix[0]], h = document.createElement('div'); h.className = 'q1gl-d';
        const nq = ix.filter(i => L[i].s !== undefined).length, nd = ix.filter(i => L[i].s === 1).length, ns = nq ? ` · <em class="${nd < nq ? 'w' : 'ok'}">NAS ${nd}/${nq}</em>` : '';   // v35.61 : NAS 올림/대상
        const cz = by === 'order' && k !== '기타' && q1CzOk() ? (czM[k] ? '<em class="czm">업로드 ✓</em>' : `<button type="button" class="czo" data-cz="${esc(k)}">업로드 ›</button>`) : '';   // v35.63 : ✓ = 조립QC에서 사진을 넣은 주문 (등록 성공 여부는 컴퓨존에서 확인)
        h.innerHTML = by === 'order' ? `<b>${k === '기타' ? '주문번호 없음' : '주문 ' + esc(k) + ' · ' + md(f.t)}${cz}</b><span>${ix.length}장 · ${hm(f.t)}${ns}</span>` : `<b>${dl(f.t)}</b><span>${ix.length}장${ns}</span>`;
        g.appendChild(h);
        ix.forEach(i => { const o = L[i], c = document.createElement('div'); c.className = 'q1gl-c'; c.dataset.i = i; c.innerHTML = `<i class="ck"></i>${o.s === 1 ? '<i class="nas ok">✓</i>' : o.s === 0 ? '<i class="nas w">↑</i>' : ''}<small>${esc(nm(o))}</small>`; const u = thumbs.get(o.u); if (u) { const im = document.createElement('img'); im.src = u; c.insertBefore(im, c.firstChild); } o._c = c; g.appendChild(c); }); });
      paintSel(); loadThumbs(); };
    let loading = false;
    const loadThumbs = async () => { if (loading) return; loading = true; for (let i = 0; i < L.length; i++) { if (!host.isConnected) break; const o = L[i]; if (thumbs.has(o.u)) continue; const u = q1Call('photoThumb', o.u, 300); thumbs.set(o.u, u || ''); if (u && o._c && o._c.isConnected && !o._c.querySelector('img')) { const im = document.createElement('img'); im.src = u; o._c.insertBefore(im, o._c.firstChild); } if (i % 6 === 5) await new Promise(r => setTimeout(r, 0)); } loading = false; };
    const paintSel = () => { host.classList.toggle('sel', !!sel); bar.hidden = !sel; host.querySelector('[data-sel]').textContent = sel ? '취소' : '선택';
      g.querySelectorAll('.q1gl-c').forEach(c => c.classList.toggle('on', !!(sel && sel.has(+c.dataset.i)))); if (sel) sn.textContent = sel.size + '장 선택'; };
    const setCol = n => { n = Math.max(2, Math.min(6, n)); if (n === col) return; col = n; gset('q1gcol', String(n)); g.style.setProperty('--col', col); };
    // 길게 누르기 = 선택 시작 · 누르기 = 크게 보기(선택 중이면 선택/해제)
    let lp = 0, lpI = -1, moved = false, px = 0, py = 0;   // v35.81 : 손가락 10px 흔들림 허용 · 안드로이드 길게 누르기(약 0.4초)보다 먼저(0.35초) · 글자 선택·메뉴 막기
    const lpGo = () => { clearTimeout(lp); if (moved || lpI < 0) return; if (!sel) sel = new Set(); sel.add(lpI); q1Call('vibrate', 30); paintSel(); lpI = -2; };
    g.addEventListener('pointerdown', e => { const c = e.target.closest('.q1gl-c'); if (!c) return; moved = false; px = e.clientX; py = e.clientY; lpI = +c.dataset.i; clearTimeout(lp); lp = setTimeout(lpGo, 350); });
    g.addEventListener('pointermove', e => { if (moved || Math.hypot(e.clientX - px, e.clientY - py) <= 10) return; moved = true; clearTimeout(lp); });
    g.addEventListener('pointerup', () => clearTimeout(lp)); g.addEventListener('pointercancel', () => clearTimeout(lp));
    g.addEventListener('contextmenu', e => { e.preventDefault(); if (e.target.closest('.q1gl-c') && lpI >= 0) lpGo(); });
    g.addEventListener('click', e => { const c = e.target.closest('.q1gl-c'); if (!c) return; if (lpI === -2) { lpI = -1; return; } const i = +c.dataset.i;
      if (sel) { sel.has(i) ? sel.delete(i) : sel.add(i); return paintSel(); }
      const order = [...g.querySelectorAll('.q1gl-c')].map(x => +x.dataset.i), LL = order.map(k => L[k]); q1GalView(LL, order.indexOf(i), hm); });
    // 두 손가락으로 칸 크기
    let p0 = 0, c0 = col; g.addEventListener('touchstart', e => { if (e.touches.length === 2) { clearTimeout(lp); p0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); c0 = col; } }, { passive: true });
    g.addEventListener('touchmove', e => { if (e.touches.length !== 2 || !p0) return; const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); setCol(c0 - Math.round((d - p0) / 90)); }, { passive: true });
    g.addEventListener('touchend', () => { p0 = 0; }, { passive: true });
    host.onclick = async e => { const t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-x')) return host.remove();
      if (t.hasAttribute('data-cz')) { if (!sel) q1Call('czOpen', t.dataset.cz || ''); return; }   // v35.63
      if (t.dataset.z) return setCol(col + +t.dataset.z);
      if (t.dataset.by) { by = t.dataset.by; gset('q1gby', by); return draw(); }
      if (t.hasAttribute('data-sel')) { sel = sel ? null : new Set(); return paintSel(); }
      if (t.hasAttribute('data-all')) { if (!sel) return; sel = sel.size === L.length ? new Set() : new Set(L.map((o, i) => i)); return paintSel(); }
      if (t.hasAttribute('data-del')) { if (!sel || !sel.size) return; const n = sel.size;
        cf.hidden = false; cf.innerHTML = `<div><b>사진 ${n}장을 지울까요?</b><p>폰에서도 지워지고 되돌릴 수 없어요.</p><div class="b"><button type="button" data-cn>취소</button><button type="button" class="d" data-cy>지우기</button></div></div>`;
        cf.onclick = ev => { const b = ev.target.closest('button'); if (!b) { if (ev.target === cf) cf.hidden = true; return; } cf.hidden = true; if (!b.hasAttribute('data-cy')) return;
          const gone = new Set(); [...sel].forEach(i => { const o = L[i]; if (o && q1Call('photoDelete', o.u)) gone.add(i); });
          L = L.filter((o, i) => !gone.has(i)); sel = null; draw(); try { q1GvRefresh(); } catch (x) { } }; } };
    draw();
  }
  function q1GalView(L, i0, hm) {   // 좌우로 밀어 넘기기 · 두 손가락 확대 · 두 번 탭 확대/원래 · 확대 중에는 끌어서 이동
    let i = i0, sc = 1, tx = 0, ty = 0, pts = new Map(), d0 = 0, sc0 = 1, sx = 0, sy = 0, tp = 0;
    const v = document.createElement('div'); v.className = 'q1gl-v';
    v.innerHTML = '<div class="q1gl-s"><img alt="" draggable="false"></div><div class="q1gl-f"><button type="button" data-p>◀</button><span></span><button type="button" data-n>▶</button><button type="button" data-x>닫기</button></div>';
    document.body.appendChild(v);
    const im = v.querySelector('img'), sp = v.querySelector('.q1gl-f span'), st = v.querySelector('.q1gl-s');
    const ap = () => { im.style.transform = `translate(${tx}px,${ty}px) scale(${sc})`; };
    const show = n => { if (n < 0 || n >= L.length) return; i = n; sc = 1; tx = ty = 0; ap(); im.removeAttribute('src'); sp.textContent = `${esc(String(L[i].n).replace(/\.jpe?g$/i, ''))} · ${hm(L[i].t)} (${i + 1}/${L.length})`; const my = i; setTimeout(() => { if (my !== i || !v.isConnected) return; const u = q1Call('photoFull', L[my].u, 1800); if (u) im.src = u; }, 20); };
    v.querySelector('[data-x]').onclick = () => v.remove(); v.querySelector('[data-p]').onclick = () => show(i - 1); v.querySelector('[data-n]').onclick = () => show(i + 1);
    st.style.touchAction = 'none';
    const dist = () => { const a = [...pts.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
    st.onpointerdown = e => { st.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { d0 = dist(); sc0 = sc; } sx = e.clientX; sy = e.clientY; };
    st.onpointermove = e => { if (!pts.has(e.pointerId)) return; const pr = pts.get(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { sc = Math.min(6, Math.max(1, sc0 * dist() / (d0 || 1))); if (sc === 1) { tx = ty = 0; } ap(); }
      else if (sc > 1) { tx += e.clientX - pr.x; ty += e.clientY - pr.y; ap(); } };
    const up = e => { const had = pts.has(e.pointerId); pts.delete(e.pointerId); if (!had) return;
      if (pts.size === 0 && sc === 1) { const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) return show(i + (dx < 0 ? 1 : -1));
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { const t = Date.now(); if (t - tp < 320) { sc = 2.5; tx = ty = 0; ap(); tp = 0; } else tp = t; return; } }
      else if (pts.size === 0 && sc > 1 && Math.abs(e.clientX - sx) < 10 && Math.abs(e.clientY - sy) < 10) { const t = Date.now(); if (t - tp < 320) { sc = 1; tx = ty = 0; ap(); tp = 0; } else tp = t; } };
    st.onpointerup = up; st.onpointercancel = up;
    show(i0);
  }

  window.__cam = o => {
    if (o && o.k === 'nas') { if (window.__q1nas) window.__q1nas(o); return; }   // v35.61 : NAS 계정 확인 결과
    if (o && o.k === 'rot') { document.documentElement.dataset.rot = String(o.r === 1 || o.r === 3 ? o.r : 0); if (S.q1) { S.q1.bandSig = ''; requestAnimationFrame(() => q1Band()); } return; }
    if (S.view !== 'qc1' || !S.q1 || !o) return;
    const Q = S.q1;
    if (o.k === 'err') { q1Log('cam', (o.tag || '') + ' ' + (o.msg || '')); Q.busyShot = false; Q.pend = 0; Q.shotErrT = Date.now(); Q.autoOff = 1;   // v33.57 : 실패하면 자동 넘어가기 멈춤 (2초마다 다시 찍던 문제)
      if (/closed|not bound|valid camera|disconnected|in use/i.test(o.msg || '') && q1CamRestart(Q)) { Q.msg = '카메라를 다시 켰어요 · 한 번 더 눌러 주세요'; q1Paint(); return; }   // v33.57 : 휴대폰이 카메라를 닫았으면 다시 켬
      Q.msg = o.msg || '카메라 오류'; q1Call('pause', false); q1Paint(); return; }
    if (o.k === 'stamp') { if (!o.saved) q1Log('stamp', o.msg || ''); return; }
    if (o.k === 'state') return;
    if (o.k === 'live') {
      if (Q.idle) return;   // v35.84 : 절전 대기 중
      if (Q.step === 'doc' && /\d{7,}/.test((o.lines || []).map(x => x && x[0]).join(' ').replace(/[\s-]/g, ''))) Q.idleAt = Date.now();   // 주문번호 비슷한 숫자가 보이면 대기 시간 다시 셈
      if (Q.busyShot) return;
      if (Q.chgAsk) return;
      if (Q.step === 'doc') { if (Q.ph === 'read') q1DocRead(o); else if (Q.ph === 'fit' && !Q.practice) q1DocFit(o); }   // v32.48 : 주문번호 비추면 자동 촬영 (셔터도 됨)
      else if (Q.step === 'cmos') { if (Q.ph === 'guide') return; if (Q1V2 && !Q.practice) { q1Frame(0); return; } q1CmFit(o); }   // v36.66 : 조립QC = 실시간 대조 없음 (찍은 사진으로 대조)
      else if (Q.step === 'free') { Q.liveO = { t: Date.now(), lines: o.lines }; if (!Q.gen) q1VgaSee(Q, q1Text(o.lines)); return; }   // v36.77 : 마지막 화면 (CMOS 사진 이름 정할 때)   // v33.60 : 본체 사진 단계 — 그래픽 종류 (앱 1.0.3 이상)
      else return;
      if (o.sl) q1Ar(o);
      q1Paint(); return;
    }
    if (o.k !== 'shot') return;
    Q.busyShot = false; if (Q.pend) Q.pend--;
    if (/^연습_/.test(o.tag || '')) { Q.pracShot = 0; q1Call('pause', false); q1Paint(); return; }
    if (o.tag === '연습CM') return q1PracPhoto(Q, o);
    if (o.saved) setTimeout(q1GvRefresh, 600);
    if (o.saved && o.uri && Q1V2 && Q.order && !Q.practice) { const u = o.uri, od = Q.order, nm = (S.me && S.me.name) || ''; setTimeout(() => q1Call('nasAdd', u, od, nm), 1500); }   // v35.61 : NAS 보낼 목록 (앱 1.0.7+ · 주문번호 도장 뒤에 · 흔들려 지운 사진은 앱이 건너뜀)
    const cmL = o.saved && q1CmWait(Q) && q1CmosLike(Q, o);   // v36.76 : 사진 단계에서 찍힌 CMOS 화면
    if (!cmL && o.saved && typeof o.sharp === 'number' && (Q.step === 'free' || (Q.step === 'doc' && /^전표/.test(o.tag || ''))) && o.sharp < q1BlurMin()) {   // v33.36 : 흔들린 사진은 지우고 다시 찍게 함 (구버전 앱은 sharp 없음 → 건너뜀)
      q1Log('blur', Q.step + ' ' + o.sharp.toFixed(1) + ' ' + (o.tag || '')); if (o.uri) q1Call('photoDelete', o.uri); q1Snd('bad'); q1Call('pause', false);
      q1Cheer('흔들렸어요 · 다시 찍어 주세요', true, true); q1Paint(); return; }
    if (/^전표/.test(o.tag || '') && Q.step === 'doc') {
      if (o.lines && o.lines.length) {   // 전표 전체 사진으로 한 번 더 : 사양 변경 · 추가 · 빠짐 · 같은 종류 두 번째 부품 (2차 검수와 같은 규칙)
        const r = q1ParseDoc(o), notes = [];
        Q1K.forEach(k => { const f = r.P && r.P[k]; if (!f || !f.code) return; const cur = Q.items[k];
          if (!cur) { if (q1Reg(f)) { Q.items[k] = { it: f, reg: true, sheet: 1 }; notes.push(Q1_CAT[k] + ' 추가 발견'); } return; }
          if (f.chg && f.code !== cur.it.code && q1Reg(f)) { Q.items[k] = { it: f, reg: true, sheet: 1 }; notes.push(Q1_CAT[k] + ' 변경 반영'); }
          else if ((Q.bodyN || 1) > 1 && (k === 'ssd' || k === 'hdd' || k === 'mem')) { if (f.code === cur.it.code && (f.n || 1) !== (cur.it.n || 1) || (f.extraO || []).length) notes.push(Q1_CAT[k] + ' 본체 ' + Q.bodyN + '대 주문 · 처음 읽은 수량 유지'); return; }   // v33.45 : 20대 같은 묶음 주문 — 재확인 규칙은 줄마다 +1 이라 1대당 수량이 부풀어짐 (152021405 저장장치 1TB×여러 개)
          else if (f.code === cur.it.code && f.chg && (f.n || 1) !== (cur.it.n || 1)) { cur.it = Object.assign({}, cur.it, { n: f.n, chg: f.chg }); cur.sheet = 1; notes.push(Q1_CAT[k] + ' 수량 ' + (f.n || 1) + '개'); }
          const ex = (f.extraO || []).filter(e => e.code && QCP && QCP.has(e.code)); if (ex.length) { Q.items[k].extra = ex; Q.items[k].sheet = 1; notes.push(Q1_CAT[k] + ' ' + (ex.length + 1) + '종'); } });
        if (r.P && r.P.tags) { const dl = !!(r.P.tags.osdel || (Q.tags && Q.tags.osdel)); Q.tags = { osdel: dl, os: !dl && !!(r.P.tags.os || (Q.tags && Q.tags.os)), st: !!(r.P.tags.st || (Q.tags && Q.tags.st)) }; }
        if (notes.length) Q.msg = '주문서 전체 사진에서 반영 : ' + notes.join(' · ');
        setTimeout(() => q1Notices(Q), 300);
      }
      const toCmos = () => { const PP = q1P(Q), PA = q1PAlt(PP); Q.E = q1Expect(PP); Q.E2 = q1Expect2(PP); Q.EA = PA ? q1Expect(PA) : null; Q.E2A = PA ? q1Expect2(PA) : null; Q.altHit = {}; if (Q.redo && Q.redo.order === Q.order && Q.redo.bodyI <= (Q.bodyN || 1)) Q.bodyI = Q.redo.bodyI; Q.redo = null; Q.conf = null; Q.cmBlank = 0; Q.bodyI = Q.bodyI || 1; Q.varDone = Q.varDone || { chg: 0, base: 0 }; Q.cm = {}; Q.bad = {}; Q.w = {}; Q.cov = {}; Q.skipK = null; Q.unT0 = 0; Q.badAt = 0; Q.cshots = 0; Q.shotK = {}; Q.pgC = 0;
        Object.keys(Q.man || {}).forEach(m => Object.keys(Q.E).forEach(k => { if (k === m || k.indexOf(m) === 0) delete Q.E[k]; }));   // 오류 보고한 부품 = 자동 대조 빼고 직접 확인
        if (!Object.keys(Q.E).length && !Object.keys(Q.man || {}).length && !(Q1V2 && (Q.miss || []).length)) { Q.msg = '사양을 못 만들었어요 · 주문서를 다시 읽어 주세요'; Q.ph = 'read'; return renderQc1(); }
        if (Q1V2 && !Q.practice) { try { q1Log('doc-fin', Q.order + ((Q.bodyN || 1) > 1 ? ' [본체' + Q.bodyN + '대]' : '') + ' ' + q1SpecStr(Q) + ((Q.miss || []).length ? ' · 못 읽음 ' + Q.miss.join(',') : '')); } catch (e) { }   // v36.77 : 주문서 단계를 떠날 때 최종으로 읽은 사양 (읽기 분석용)
          Q.step = 'free'; Q.ph = ''; Q.cmDone = 0; Q.result = ''; Q.saved = null; Q.shots = 0; Q.nocm = 0; Q.tCm = Date.now(); Q.vendor = ''; q1Snd('pop'); renderQc1(); q1Save(); setTimeout(() => { if (S.q1 === Q) q1Cheer('주문 ' + Q.order + ' · CMOS와 본체를 찍어 주세요'); }, 120); return; }   // v36.76 : 모드 하나 — 주문서 다음 바로 사진 단계 (CMOS 사진이 찍히면 조용히 대조)
        Q.step = 'cmos'; Q.ph = 'guide'; Q.cheered = 0; Q.fitC = 0; Q.tCm = Date.now(); Q.slowCm = 0; Q.autoShot = false; Q.vendor = ''; q1Snd('pop'); renderQc1(); };   // v32.78 : 주문번호 확인 + CMOS 세팅 안내 → [시작] 누르면 인식
      Q.busyShot = false; if (!Q.chgOk) return q1GoFit(Q, toCmos); return toCmos();
    }
    if (/^CMOS/.test(o.tag || '') && Q.step === 'cmos' && Q1V2 && !Q.practice) return q1CmPhoto(o);   // v36.66
    if (/^CMOS/.test(o.tag || '') && Q.step === 'cmos' && Q.partial) {   // v32.48 : 첫 화면 사진 — 계속 대조
      Q.cshots++; const pk = Q.partial; Q.partial = null; Q.busyShot = false; Q.fitC = 0; Q.pgC = 0; Q.ready = false; q1Call('pause', false); q1Snd('pop');
      q1Stamp(o, pk); q1Cheer('📸 ' + pk.map(k => Q1_CAT[k] || k).join(' · ') + ' 화면 저장'); return q1Paint();
    }
    if (/^CMOS/.test(o.tag || '') && Q.step === 'cmos') {
      Q.cshots++;
      if (o.lines && !Q.forced) {   // 고화질 사진으로 한 번 더 — 자동 촬영인데 사진에서 글자가 거의 안 읽히면 흐린 사진으로 보고 1번만 다시 찍음
        const R = q1CmMatch(Q, q1Text(o.lines)), ks = Object.keys(Q.E), need = ks.filter(k => !(Q.shotK || {})[k]), n = need.filter(k => R[k] && R[k].st === 'ok').length;
        if (Q.autoShot && n < Math.min(2, need.length) && (Q.retryN || 0) < 1) { Q.retryN = (Q.retryN || 0) + 1; Q.cshots--; Q.busyShot = false; Q.fitC = 0; Q.autoShot = false; q1Log('blur-retry', Q.order + ' ' + n + '/' + need.length); q1Call('pause', false); q1Cheer('흐려요 · 다시 찍어요', false, true); return q1Paint(); }
        q1CmApply(R); }
      { const ks0 = Object.keys(Q.E), nd = ks0.filter(k => !(Q.shotK || {})[k]); q1Stamp(o, nd.length ? nd : ks0, nd.length > 0 && nd.length < ks0.length); }
      return q1Finish();   // v31.93 : 비교 화면 없음 — 일치면 정상, [불일치로 진행]이면 불일치 기록 + 검수자·담당 매니저 알림
    }
    if (cmL) { Q.shots++; q1Log('cm-auto', Q.order + ' 사진 ' + Q.shots + '장째'); return q1CmPhoto(o); }   // v36.76 : CMOS 사진 → 대조 (다 맞으면 조용히 저장 · 다르거나 안 보이면 그 항목만 확인 창)
    if (Q.step === 'free') { Q.shots++; q1Save(); if (!o.saved) Q.msg = '저장하지 못했습니다'; else if (Q1V2 && o.uri && Q.order) { try { q1Call('stamp', o.uri, JSON.stringify({ order: Q.order, items: [] })); } catch (e) { } } q1Paint(); }   // v33.45 : 조립QC 본체 사진도 주문번호
  };

  function q1GenGo(Q) {   // v35.52 : 일반 촬영 — 주문번호만 확인하고 바로 촬영 단계 (CMOS · 사양 카드 · 결과 기록 없음)
    if (Q.autoT) { clearTimeout(Q.autoT); Q.autoT = 0; }
    Q.gen = true; Q.bodyN = 1; Q.bodyI = 1; /* v36.36 : 일반 촬영은 본체 대수와 상관없이 [마감] 하나로 끝 */ Q.chgAsk = 0; Q.chgOk = 'gen'; Q.result = ''; Q.saved = true; Q.step = 'free'; Q.shots = 0; Q.E = null; q1Snd('pop'); renderQc1(); q1Save();
    setTimeout(() => { if (S.q1 === Q) q1Cheer('주문 ' + Q.order + (Q.mixed ? ' · 혼합 주문 · 사진만' : '')); }, 120); }
  // v36.66 : 조립QC 사양 검수 — 찍은 CMOS 사진으로 대조 → 다르거나 못 읽은 항목은 찍은 사람에게만 확인 창 (막지 않음)
  const q1TryMap = () => { try { const m = JSON.parse(localStorage.getItem('q1try') || '{}') || {}; const now = Date.now(); Object.keys(m).forEach(k => { if (!m[k] || now - (m[k].t || 0) > 864e5) delete m[k]; }); return m; } catch (e) { return {}; } };
  const q1TryGet = od => { const m = q1TryMap(); return od && m[od] ? m[od].n || 0 : 0; };
  const q1TrySet = (od, n, h) => { try { const m = q1TryMap(), H = ((m[od] || {}).h || []).concat(h ? [h] : []).slice(-5); m[od] = { n, t: Date.now(), h: H }; localStorage.setItem('q1try', JSON.stringify(m)); } catch (e) { } };
  const q1TryHist = od => { const m = q1TryMap(); return od && m[od] ? m[od].h || [] : []; };
  const q1TryClear = od => { try { const m = q1TryMap(); delete m[od]; localStorage.setItem('q1try', JSON.stringify(m)); } catch (e) { } };
  const q1ExpTxt = (k, E) => k === 'hddX' ? 'HDD 없음' : k === 'mem' ? E.mem + ' GB' : k === 'cpu' ? String(E.cpu || '') : (E[k] || []).map(v => String(v).replace(/(\d)(GB|TB)/, '$1 $2')).join(' + ');
  const q1SeenTxt = s => String(s || '').replace(/(\d)(GB|TB)/g, '$1 $2');
  const Q1CMLINE = { cpu: /CPU|Processor|Ryzen|Core|Intel|AMD|Pentium|Celeron/i, mem: /Memory|DRAM|DDR\d|\d{4,6}\s*MB|\d+\s*GB/i, ssd: /M\.2|SATA|NVMe|SSD|Storage|\d+(\.\d+)?\s*(GB|TB)/i };
  const q1CmLine = (txt, k) => { const l = String(txt || '').split('\n').map(x => x.trim()).find(x => x.length > 3 && Q1CMLINE[k] && Q1CMLINE[k].test(x)); return l ? (l.length > 34 ? l.slice(0, 33) + '…' : l) : ''; };   // v36.77 : 주문서에서 못 읽은 부품 — CMOS 사진에서 그 줄을 보여 주고 확인 받음
  function q1CkCard(Q, prob, hasOcr, MS, txt) {
    MS = MS || [];
    const ks = Object.keys(Q.E || {}), E = Q.E, cat = k => Q1_AB[k] || Q1_CAT[k] || k, bad = prob.filter(k => Q.cm[k] === 'bad');
    const mrows = MS.map(k => { const l = q1CmLine(txt, k); return `<div class="r un"><i>?</i><span>${esc(cat(k))}</span><em><small>주문서</small><b>못 읽음</b><small>CMOS 사진</small><u>${esc(l || '못 찾음')}</u></em></div>`; }).join('');
    if (!prob.length && MS.length) return `<div class="q1ck"><h4>주문서에서 못 읽은 사양이 있어요</h4><div class="rs">${mrows}${ks.map(k => `<div class="r ok"><i>✓</i><span>${esc(cat(k))}</span><b>${esc(q1ExpTxt(k, E))}</b></div>`).join('')}</div><b class="q">본체 사양이 주문서와 같나요?</b></div>`;
    const rows = ks.map(k => { const p = prob.includes(k), b = Q.cm[k] === 'bad';
      if (!p) return `<div class="r ok"><i>✓</i><span>${esc(cat(k))}</span><b>${esc(q1ExpTxt(k, E))}</b></div>`;
      return `<div class="r ${b ? 'bd' : 'un'}"><i>${b ? '!' : '?'}</i><span>${esc(cat(k))}</span><em><small>주문서</small><b>${esc(q1ExpTxt(k, E))}</b><small>CMOS 사진</small><u>${esc(b ? q1SeenTxt(Q.bad[k].seen) : '못 찾음')}</u></em></div>`; }).join('');
    const k1 = bad[0] || prob[0], one = prob.length === 1;
    const t = !hasOcr ? '사진 글자를 못 읽었어요' : bad.length ? '사양이 달라요' : (one ? cat(k1) + (k1 === 'hddX' ? '' : '가') : '일부 사양이') + ' 잘 안 보여요';   // v36.79 : 제목 한 줄 · 같은 말 되풀이하던 설명 줄 뺌 (아래 표가 보여 줌)
    const s1 = '';
    const q = one ? (k1 === 'hddX' ? '본체에 HDD가 없는 게 맞나요?' : `본체 ${cat(k1)}가 ${q1ExpTxt(k1, E)} 맞나요?`) : '본체 사양이 주문서와 같나요?';
    return `<div class="q1ck"><h4>${esc(t)}</h4>${s1 ? `<p>${esc(s1)}</p>` : ''}<div class="rs">${mrows}${rows}</div><b class="q">${esc(MS.length ? '본체 사양이 주문서와 같나요?' : q)}</b></div>`;
  }
  async function q1CmPhoto(o) {
    const Q = S.q1; Q.busyShot = false; Q.cshots = (Q.cshots || 0) + 1;
    const ks = Object.keys(Q.E || {}); let hasOcr = Array.isArray(o.lines) && o.lines.length > 0;
    if (!hasOcr && !Q.cmBlank) { Q.cmBlank = 1; q1Log('cm-blank', Q.order + ' 글자 없음 ' + String(o.msg || o.textErr || '').slice(0, 80)); q1Cheer('글자를 못 읽었어요 · 다시 찍어 주세요', false, true); q1Call('pause', false); return q1Paint(); }   // v36.66 : 사진 판독 실패(앱이 글자 없이 보냄)도 한 번은 다시 찍게
    const MS = (Q.miss || []).filter(k => !ks.includes(k));   // v36.77 : 주문서에서 못 읽은 부품 — 대조할 값이 없으니 늘 물음
    if (!ks.length && !MS.length) { q1Call('pause', false); return q1Finish(); }
    if (hasOcr) {
      const txt = q1Text(o.lines); Q.lastCmTxt = txt;
      if (q1DocLike(Q, txt)) { q1Cheer('주문서가 찍혔어요 · CMOS 화면을 찍어 주세요', true, true); q1Call('pause', false); return q1Paint(); }
      if (!Q.vendor) { const v = c1Vendor(String(txt || '').replace(/[\[【][^\]】\n]{0,24}[\]】]/g, ' ')); if (v) Q.vendor = v.id; }
      const R = q1CmMatch(Q, txt), seenAny = ks.some(k => R[k] && R[k].st !== 'wait');
      if (!seenAny && !Q.cmBlank && (txt.replace(/\s/g, '').length < 40 || !/BIOS|UEFI|CPU|Processor|Memory|DRAM|DDR|SATA|M\.2|NVMe|Storage|Boot/i.test(txt))) { Q.cmBlank = 1; q1Log('cm-blank', Q.order + ' ' + txt.replace(/\s+/g, ' ').slice(0, 120)); q1Cheer(txt.replace(/\s/g, '').length < 40 ? '글자가 잘 안 읽혀요 · 다시 찍어 주세요' : 'CMOS 화면을 찍어 주세요', false, true); q1Call('pause', false); return q1Paint(); }
      ks.forEach(k => { const v = R[k]; if (!v || Q.cm[k] === 'ok') return; if (v.st === 'ok') { Q.cm[k] = 'ok'; delete Q.bad[k]; } else if (v.st === 'bad') { Q.cm[k] = 'bad'; Q.bad[k] = { seen: v.seen, n: 2 }; } });   // 여러 장 = 합침 (한 장에서라도 맞으면 맞음)
      try { q1Log('cm-txt', (Q.order || '?') + ' ' + JSON.stringify(Q.E) + ' ' + JSON.stringify(Q.cm) + '\n' + String(txt || '').slice(0, 1700)); } catch (e) { }
    }
    Q.vis = Q.vis || {}; ks.forEach(k => { if (Q.cm[k] === 'ok') Q.vis['@' + k] = Date.now(); });
    q1Stamp(o, ks, true);
    const prob = ks.filter(k => Q.cm[k] !== 'ok');
    if (!prob.length && !MS.length) { Q.conf = null; return q1Finish(); }
    q1Call('vibrate', 220); setTimeout(() => q1Call('vibrate', 220), 380); q1Snd('bad', true);
    Q.asking = true; q1Call('pause', true);
    const yes = await q1Ask(q1CkCard(Q, prob, hasOcr, MS, Q.lastCmTxt || ''), '맞아요', false, '달라요', 1);
    Q.asking = false; if (S.q1 !== Q) return;
    const lab = k => k + ':' + q1ExpTxt(k, Q.E).replace(/\s/g, '') + '/' + (Q.cm[k] === 'bad' ? String(Q.bad[k].seen).replace(/\s/g, '') : '못찾음');
    if (yes) {   // 맞아요 = 찍은 사람이 본체를 보고 확인 → 기록하고 본체 촬영으로
      Q.conf = {}; prob.forEach(k => { Q.conf[k] = Q.cm[k] === 'bad' ? 'bad:' + Q.bad[k].seen : 'unread'; delete Q.cm[k]; }); MS.forEach(k => { Q.conf[k] = 'nodoc'; });
      Q.skipK = prob; q1Log('cm-conf', Q.order + ' ' + prob.map(lab).concat(MS.map(k => k + ':주문서못읽음')).join(' '));
      return q1Finish();
    }
    const n = q1TryGet(Q.order) + 1; q1TrySet(Q.order, n, { n, at: Date.now(), body: (Q.bodyI || 1) + '/' + (Q.bodyN || 1), items: prob.map(lab).concat(MS.map(k => k + ':주문서못읽음')) });   // 달라요 = 기록 (화면엔 안 보임) → 주문서부터 다시
    q1Log('diff-redo', Q.order + ' #' + n + ' ' + prob.map(lab).concat(MS.map(k => k + ':주문서못읽음')).join(' ')); q1LogFlush();
    const row = MS.map(k => `<div class="r bd"><i>!</i><span>${esc(Q1_AB[k] || Q1_CAT[k] || k)}</span><b>주문서에서 못 읽음</b></div>`).join('') + prob.map(k => `<div class="r bd"><i>!</i><span>${esc(Q1_AB[k] || k)}</span><b>${esc('주문서 ' + q1ExpTxt(k, Q.E) + ' · 사진 ' + (Q.cm[k] === 'bad' ? q1SeenTxt(Q.bad[k].seen) : '못 찾음'))}</b></div>`).join('');
    Q.asking = true;
    await q1Ask(`<div class="q1ck q1ckn q1v2only"><div class="ic">!</div><h4>부품 확인 후<br>주문서부터 다시 검수해 주세요</h4><div class="rs">${row}</div></div>`, '주문서부터 다시', false, '', 1);
    Q.asking = false; if (S.q1 !== Q) return;
    const redo = (Q.bodyI || 1) > 1 ? { order: Q.order, bodyI: Q.bodyI } : null;   // 여러 대 주문 — 이미 마감한 본체는 다시 안 함 (같은 주문을 다시 읽으면 이 본체부터)
    q1Unsave(); q1Reset(); if (redo) S.q1.redo = redo; renderQc1();
  }
  async function q1Finish() {
    const Q = S.q1, ks = Object.keys(Q.E || {});
    const skK = Q.skipK || [], msK = Q.miss || [], result = msK.length && !ks.some(k => Q.cm[k] === 'bad') ? 'skip' : ks.length && ks.every(k => Q.cm[k] === 'ok') ? 'ok' : ks.length && !ks.some(k => Q.cm[k] === 'bad') && ks.every(k => Q.cm[k] === 'ok' || skK.includes(k)) ? 'skip' : 'bad';   // v35.66 : skip = 저장장치 미확인 진행
    const mg = Q1V2 && !Q.practice && Q.step === 'free';   // v36.76 : 모드 하나 — 사진 단계에서 대조 (장수 유지 · 이어서 하기 유지)
    Q.result = result; Q.saved = null; Q.cmDone = 1; if (mg) { q1Save(); q1Call('pause', false); } else { Q.step = 'free'; Q.shots = 0; q1Unsave(); } renderQc1();
    if (Q.nocm) { } else if (result === 'ok') setTimeout(() => q1Cheer('사양 일치 · 저장'), 120); else if (result === 'skip') setTimeout(() => q1Cheer(Q1V2 ? '직접 확인 · 기록하고 진행' : '저장장치 미확인 · 기록하고 진행', false, true), 120);
    if (q1CardMode() === 'cmos' && !Q.practice && !Q.nocm && (Q.bodyI || 1) === 1 && Q.chgOk !== 'unread') setTimeout(async () => {   // v33.39 : CMOS 다음에 사양 확인 카드
      if (S.q1 !== Q) return; q1Call('pause', true); Q.asking = true;
      await q1Ask(Q1V2 ? q1V2Card(Q) : '<div class="q1chk">👀 사양이 주문서와 같은지 확인하세요</div>' + q1SpecCard(Q), '맞음', false, '닫기');
      Q.asking = false; if (S.q1 === Q) q1Call('pause', false); }, 900);
    { const P = q1Part(Q); if (P) { const D = Q.varDone = Q.varDone || { chg: 0, base: 0 }, v = Object.keys(Q.altHit || {}).length ? 'base' : 'chg'; D[v]++; if (D[v] > P[v]) setTimeout(() => q1Cheer((v === 'chg' ? '변경' : '기본') + ' 사양이 주문서보다 많아요 · 확인하세요', true, true), 1300); } }   // v32.87
    const seen = {}; ks.forEach(k => { seen[k] = { st: Q.cm[k] || 'wait', seen: Q.bad[k] ? Q.bad[k].seen : '' }; if (Q.w[k] && Q.w[k].st) seen[k].w = { st: Q.w[k].st, seen: Q.w[k].seen || '' }; });
    const codes = {}; Q1K.forEach(k => { if (Q.items[k]) codes[k] = { code: Q.items[k].it.code || '', n: Q.items[k].it.n || 1, reg: Q.items[k].reg }; });
    seen.meta = { body: (Q.bodyI || 1) + '/' + (Q.bodyN || 1), alt: Object.keys(Q.altHit || {}), man: Object.keys(Q.man || {}), nob: Object.keys(Q.nob || {}).filter(k => Q.nob[k]), chgOk: Q.chgOk || '', tags: { os: !!(Q.tags && Q.tags.os), st: !!(Q.tags && Q.tags.st), chg: Q1K.filter(k => Q.items[k] && q1Chg(Q.items[k].it)).concat(Object.keys(Q.gone || {}).map(k => k + '빠짐')) }, vendor: Q.vendor || '', mb: Q.mb ? { br: Q.mb.br, c: Q.mb.c || '', see: Q.mbSee && Q.mbSee.st ? Q.mbSee.v : '' } : null, vga: Q.vga ? { fam: Q.vga.fam, c: Q.vga.c || '', see: Q.vgaSee && Q.vgaSee.st ? Q.vgaSee.v : '' } : null, auto: !!Q.autoShot, forced: !!Q.forced && !Q.skipK, skip: skK, conf: Q.conf || null, photo: !!Q1V2, one: mg ? 1 : 0, nocm: Q.nocm ? 1 : 0, miss: msK.length ? msK : null, shots: Q.shots || 0, try: q1TryGet(Q.order) + 1, sec: Q.t0 ? Math.round((Date.now() - Q.t0) / 1000) : 0, docSec: Q.tDoc && Q.t0 ? Math.round((Q.tDoc - Q.t0) / 1000) : 0 };
    { const H = q1TryHist(Q.order); if (H.length) seen.meta.redo = H; }   // v36.66 : 앞서 [달라요]로 다시 한 기록도 이 검수 기록에 같이 (현장 기록은 60일 뒤 지워짐)
    const job = { order: Q.order, result, expect: Object.assign({}, Q.E, { codes, x: Q.E2 }), seen, appVer: q1Call('version') || '', t: Date.now() };
    seen.meta.jt = job.t; q1QAdd(job);   // v36.66 : 보내기 전에 폰 보관함에 먼저 (보내는 중에 앱이 꺼져도 남음)
    q1TryClear(Q.order);
    const r = await q1Send(job);
    if (S.q1 === Q) { Q.who = r.who || ''; Q.saved = r.ok ? true : r.rej ? 'rej' : r.login ? 'login' : 'queued'; if (!r.ok) Q.msg = r.rej ? '서버가 저장을 거절했어요 (' + String(r.rej).slice(0, 40) + ') · 폰에 따로 보관했어요' : r.login ? '로그인이 풀려 폰에 보관했어요 · 다시 로그인하면 자동으로 보냅니다' : '인터넷 연결이 불안정해 폰에 보관했습니다 · 연결되면 자동으로 보냅니다'; }
    if (S.view === 'qc1' && S.q1 === Q) q1Paint();
  }
  // v31.94 : 저장 실패하면 폰에 보관 → 연결되면 자동 전송 (기록이 사라지지 않게)
  const q1Q = () => { try { return JSON.parse(localStorage.getItem('q1queue') || '[]') || []; } catch (e) { return []; } };
  const q1QSet = L => { try { localStorage.setItem('q1queue', JSON.stringify(L.slice(-200))); } catch (e) { } };
  const q1Net = e => /fetch|network|failed|timeout|연결|load/i.test(String(e && e.message || e));
  const q1QDel = t => q1QSet(q1Q().filter(j => j.t !== t));
  const q1QAdd = job => { const L = q1Q().filter(j => j.t !== job.t); L.push(job); q1QSet(L); };
  const q1Rej = () => { try { return JSON.parse(localStorage.getItem('q1rej') || '[]') || []; } catch (e) { return []; } };
  const q1Login = e => /로그인/.test(String(e && e.message || e));   // v36.66 : 로그인 풀림 = 다시 로그인하면 보낼 수 있음 (버리면 안 됨)
  const Q1INF = new Set();   // 지금 보내는 중인 기록 (같은 기록을 두 번 보내지 않게)
  async function q1Send(job, fromQueue) {   // v36.66 : 보관함에 먼저 넣고 보냄 → 성공하면 뺌 · 서버가 거절해도 버리지 않고 따로 보관 + 현장 기록
    if (Q1INF.has(job.t)) return { ok: false, busy: true };
    Q1INF.add(job.t);
    try {
      if (fromQueue && job.seen && job.seen.meta && job.seen.meta.jt) {   // 앞에서 보낸 게 실제로는 저장됐는지 (응답만 못 받은 경우) — 중복 저장 막기
        const g = await api('qc', { op: 'get1', order: job.order });
        if ((g.rows || []).some(r => r && r.seen && r.seen.meta && r.seen.meta.jt === job.seen.meta.jt)) { q1QDel(job.t); return { ok: true, who: '', dup: true }; }
      }
      let who = '', name = '';
      try { const r = await api('qc', { op: 'find', order: job.order }); who = ((r.rows || [])[0] || {}).id || ''; name = ((r.rows || [])[0] || {}).name || ''; } catch (e) { if (q1Net(e) || q1Login(e)) throw e; }
      await api('qc', { op: 'save1', order: job.order, result: job.result, assembler: who, expect: job.expect, seen: job.seen, appVer: job.appVer });
      q1QDel(job.t);
      return { ok: true, who: name };
    } catch (e) {
      const m = String(e && e.message || e);
      if (q1Login(e)) return { ok: false, login: true };   // 보관함에 그대로 (다시 로그인하면 자동 전송)
      if (q1Net(e)) return { ok: false };
      q1QDel(job.t);   // 서버가 내용을 거절 = 다시 보내도 같음 → 따로 보관 + 현장 기록 (조용히 사라지지 않게)
      try { const R = q1Rej(); R.push(Object.assign({}, job, { rej: m.slice(0, 120), rt: Date.now() })); localStorage.setItem('q1rej', JSON.stringify(R.slice(-50))); } catch (e2) { }
      q1Log('save-rej', job.order + ' ' + job.result + ' · ' + m.slice(0, 120)); q1LogFlush();
      return { ok: false, rej: m };
    } finally { Q1INF.delete(job.t); }
  }
  let q1QBusy = false;
  async function q1Flush() {
    if (q1QBusy || !S.token) return; const L = q1Q(); if (!L.length) return; q1QBusy = true; let n = 0;
    try { for (const job of L) { if (Q1INF.has(job.t)) continue; const r = await q1Send(job, true); if (r.ok || r.rej) { n++; continue; } break; }
      if (n && S.view === 'qc1' && S.q1 && S.q1.step === 'start') renderQc1();
    } finally { q1QBusy = false; }
  }
  setInterval(() => { if (APPCAM) q1Flush(); }, 30000); window.addEventListener('online', () => { if (APPCAM) q1Flush(); });
  // v31.94 : 현장 오류 · 인식 지연 기록 (관리자 [1차 검수 현황]에서 확인)
  let q1LogBuf = [];
  function q1Log(k, m) { if (!APPCAM) return; q1LogBuf.push({ k, m: String(m || '').slice(0, 300) }); if (q1LogBuf.length >= 10) q1LogFlush(); }
  async function q1LogFlush() { if (!q1LogBuf.length || !S.token) return; const items = q1LogBuf.splice(0, 20); try { await api('qc', { op: 'log1', items, appVer: q1Call('version') || '' }); } catch (e) { if (q1Net(e)) q1LogBuf = items.concat(q1LogBuf).slice(0, 60); } }
  setInterval(() => { if (APPCAM) q1LogFlush(); }, 60000);
  if (APPCAM) window.addEventListener('error', e => q1Log('js', (e.message || '') + ' @' + (e.lineno || '')));

  // 카메라 위 안내 — 위 : 할 일 한 줄 · 아래 : 인식된 것만 초록으로 바뀌는 작은 표시 (자주 바뀌는 부분만 다시 그림)
  function q1Title() {
    const Q = S.q1;
    // [단계 번호, 제목, 안내] — 제목은 짧게 한 줄, 안내는 아래 작은 글씨
    if (Q.step === 'doc' && Q.practice) return ['연', '연습 · 주문서 읽기', '오늘 ' + (Q.pracDone || 0) + '장 · 맞음 ' + (Q.pracOk || 0) + (Q.pracN ? ' · 누적 ' + Q.pracN : '')];
    if (Q.step === 'doc') return Q.ph === 'fit' ? ['1', '주문서 사진', '주문번호를 틀에 맞추고 셔터'] : ['1', '주문서 읽기', Q1V2 && q1DocShown(Q) && !q1DocEnd(Q) ? '다 읽었어요 · 확인하고 [다음]' : '주문번호 · CPU · 메모리 · 저장장치'];
    if (Q.step === 'cmos' && Q1V2 && !Q.practice) return ['2', 'CMOS 사진', 'CMOS 화면 전체가 보이게 찍어 주세요 · 찍은 사진으로 대조해요'];   // v36.66
    if (Q.step === 'cmos') return ['2', 'CMOS 대조', Q.fitHint || (q1AllOk(Q) ? '뒤로 물러나 화면 전체가 보이게 · 찍으세요' : '사양 글자에 한 뼘 거리로 가까이 대세요')];
    if (Q.step === 'free' && Q.practice) return ['연', 'CMOS 사진 연습', 'CMOS 화면을 찍어 보세요 · 저장 안 함'];   // v36.77
    if (Q.step === 'free' && Q.gen) return ['일', Q.mixed ? '혼합 주문 · 사진만' : '사진 촬영', (Q.shots || 0) ? '' : '찍고 [마감]'];
    if (q1CmWait(Q)) return ['2', '사진 촬영', 'CMOS 화면 한 장과 본체를 찍고 [마감]'];   // v36.76
    if (Q.step === 'free') { const T = Q.tags || {}; return ['3', '본체 촬영', T.os && T.st ? 'OS 설치 · 안정화 확인 후 [마감]' : T.os ? '윈도우 설치 확인 후 [마감]' : T.st ? '안정화 진행 확인 후 [마감]' : '찍고 [마감]']; }
    return ['', '', ''];
  }
  const Q1_AB = { cpu: 'CPU', mem: '메모리', ssd: '저장장치', hdd: 'HDD', hddX: 'HDD', order: '주문' };
  const q1V = (Q, k) => !!(Q && Q.vis && Q.vis[k]);   // v32.87 : 화면에 보여준 항목 (인식은 빠르게 · 보여주기는 하나씩)
  const q1DocKeys = Q => (Q.order ? ['order'] : []).concat(q1G(Q) ? [] : Q1K.filter(k => Q.items[k]));
  const q1DocShown = Q => q1DocDone(Q) && q1DocKeys(Q).every(k => q1V(Q, k));
  const q1CmShownAll = Q => q1AllOk(Q) && Object.keys(Q.E || {}).every(k => q1V(Q, '@' + k));
  // v35.66 : 저장장치를 CMOS 화면에서 못 찾음 → 회색 '?' + [확인하고 넘어가기] (미확인 진행 · 알림 없음)
  //          CPU·메모리가 먼저 맞아야 함 · 5초 기다림 (저장장치가 잘 안 보이는 보드 = ASRock·MSI·GIGABYTE 는 바로)
  const q1SsdWeak = Q => /asrock|msi|gigabyte/i.test(String(Q.vendor || '') + ' ' + ((Q.mb || {}).br || ''));
  function q1UnSk(Q) {
    if (!Q1V2 || Q.practice || Q.step !== 'cmos' || Q.ph === 'guide' || !Q.E || Q.busyShot) return [];
    const ks = Object.keys(Q.E), isSt = k => /^(ssd|hdd)\d*$/.test(k); if (ks.some(k => Q.cm[k] === 'bad')) return [];
    const st = ks.filter(k => isSt(k) && Q.cm[k] !== 'ok'); if (!st.length || ks.some(k => !isSt(k) && k !== 'hddX' && Q.cm[k] !== 'ok')) { Q.unT0 = 0; return []; }
    if (!Q.unT0) { Q.unT0 = Date.now(); if (!q1SsdWeak(Q)) setTimeout(() => { if (S.q1 === Q) q1Paint(); }, 5050); }
    return q1SsdWeak(Q) || Date.now() - Q.unT0 >= 5000 ? st : []; }
  function q1UnPop(Q, st) { const go = a => `onclick="event.stopPropagation();window.q1Do&&window.q1Do('${a}')"`;
    return `<div class="q1bp q1bp3 q1un"><h4><i>?</i>${esc(st.map(k => Q1_CAT[k] || k).join(' · '))} 화면에서 못 찾음</h4>${st.map(k => `<div class="v">주문서 ${esc(q1ExpLabel(k, Q.E))} · CMOS <u>안 보임</u></div>`).join('')}<div class="q">${q1SsdWeak(Q) ? '이 보드는 저장장치가 잘 안 보여요' : '다른 화면에도 없으면 넘어가세요'}</div><div class="q1bp-b"><button type="button" class="e" ${go('cmskip')}>확인하고 넘어가기<small>미확인으로 기록</small></button><button type="button" ${go('cmreset')}>화면 다시<small>CMOS 다시 읽기</small></button></div></div>`; }
  function q1VisTick() {   // v33.14 : 인식된 항목은 기다리지 않고 바로 표시 · 진동은 마지막 항목(인식 완료)에서만
    const Q = S.q1; if (!Q || !APPCAM || Q.chgAsk || Q.asking) return; Q.vis = Q.vis || {};
    const now = Date.now(); let n = 0;
    if (Q.step === 'doc' && Q.ph === 'read') q1DocKeys(Q).forEach(k => { if (!Q.vis[k]) { Q.vis[k] = now; (Q.arNew = Q.arNew || {})[k] = now; n++; } });
    else if (Q.step === 'cmos' && Q.ph === 'fit' && Q.E) Object.keys(Q.E).forEach(k => { if (Q.cm[k] === 'ok' && !Q.vis['@' + k]) { Q.vis['@' + k] = now; (Q.cmNew = Q.cmNew || {})[k] = now; n++; } });
    if (!n) return;
    const last = Q.step === 'doc' ? (q1DocShown(Q) && !Q.allCheer) : q1CmShownAll(Q);
    if (!last) q1Snd('pop', true);   // 소리만 (진동 없음)
    if (Q.step === 'doc' && q1DocShown(Q) && !Q.allCheer) { Q.allCheer = 1; Q.tShownAt = Q.tShownAt || now; q1Snd('done'); q1Cheer(q1G(Q) ? '주문번호 인식 완료' : '사양 인식 완료'); }
    q1ShutPaint(); q1Paint();
  }
  setInterval(q1VisTick, 100);
  const q1PracOn = () => !!S.me;   // v32.53 : 베타 — 전체 직원 연습 가능
  const q1V2Left = Q => {   // v33.44 : 조립QC — 몇 개 읽었고 무엇이 남았는지
    const ks = ['order'].concat(Q1K.filter(k => k !== 'hdd' && !(Q.nob && Q.nob[k])));
    const left = ks.filter(k => k === 'order' ? !(Q.order && q1V(Q, 'order')) : !(Q.items && Q.items[k] && q1V(Q, k)));
    const n = ks.length - left.length;
    return `${n}/${ks.length} 읽는 중`; };   // v33.50 : 남은 항목은 아래 회색 칩이 보여 줌
  const q1TitleHtml = () => { const Q = S.q1; const [n, a, b] = q1Title(), si = { doc: 1, cmos: 2, cmp: 2, free: 3 }[Q.step] || 1;   // v32.05 : 점 3개 단계 + 큰 제목 한 줄
    const nR = (Q.order && q1V(Q, 'order') ? 1 : 0) + ['cpu', 'mem', 'ssd'].filter(k => Q.items && Q.items[k] && q1V(Q, k)).length;
    const tip = Q.card === 'spec' ? ' ' : Q.step === 'cmos' && Q.ph !== 'guide' && Q.badN ? (Q.badHide === q1BadSig(Q) ? `✕ 불일치 ${Q.badN}개 · [다시 읽기] 또는 [오류 보내기]` : ' ') : Q.step === 'doc' && Q.ph === 'fit' && !Q.practice ? (Q.docReady ? '📸 주문번호 확인 · 셔터' : Q.farHint ? '숫자 크기에 맞게 더 가까이 대 주세요' : '주문번호를 틀의 숫자 크기에 맞춰 주세요') : Q.step === 'cmos' && Q.ready ? '📸 사양 인식 완료 · 셔터를 눌러 사진을 찍으세요' : Q.step === 'cmos' && Q.pgHint ? '📸 ' + Q.pgHint
      : Q.step === 'doc' && Q.ph === 'read' && !Q.chgAsk ? (q1DocShown(Q) ? (Q1V2 ? '<b class="q1v2ok">✓</b> ' + (q1G(Q) ? '주문번호 인식 · 바로 사진으로' : (q1AutoOn() ? '사양 인식 완료 · ' + (q1DocEnd(Q) ? '잠시 후 자동으로 넘어가요' : '주문서 끝까지 비추거나 [다음]') : '다 읽었어요 · 확인하고 [다음]')) : '✓ 사양 인식 완료 · 가운데 [다음]을 누르세요') : Q1V2 && q1G(Q) ? '주문번호를 비춰 주세요' : Q1V2 && q1DocPart(Q) ? q1DocMiss(Q).map(k => Q1_CAT[k] || k).join(' · ') + ' 못 읽음 · [다음] = CMOS에서 확인' : Q1V2 ? (q1G(Q) ? '주문번호를 비춰 주세요' : q1V2Left(Q)) : `주문서 ${nR}/4 읽는 중`) : '';   // v32.50 : 할 일 안내는 위 제목 아래 (노란 굵은 글씨)
    Q._tip = tip || (Q1V2 && Q.step === 'cmos' && Q.ph !== 'guide' && Q.E && !Q.badN && !Object.keys(Q.E).some(k => Q.cm[k]) && b ? '💡 ' + esc(b) : '');   // v33.49 : 조립QC CMOS 찾는 위치 안내도 가운데 알약
    // v32.94 : 할 일 안내는 카메라 버튼 위 가운데 (#q1tip) · 위에는 단계 이름만
    if (Q.step === 'cmos' && Q.ph !== 'guide') return '';   // v33.36 : CMOS 대조 단계 표시는 사양표 바로 위(q1Hud)로
    if (Q.step === 'doc' && Q.ph === 'read' && !Q.practice) return '';   // v33.31 : 위 단계 막대는 없애되 가운데 안내(_tip)는 계속 갱신 (v33.25 에서 안내가 멈추던 버그)
    if (Q.gen && Q.step === 'free' && (Q.shots || 0)) return '';   // v35.59 : 일반 촬영 안내는 첫 장 전까지만
    return `<div class="q1mini"><em>${Q.practice ? '연' : Q.gen && Q.step === 'free' ? '일' : si}</em>${esc(a)}${tip ? '' : ` <u>· ${esc(Q.step === 'cmos' && Q.ph === 'guide' ? 'CMOS를 세팅한 뒤 [시작]' : b)}</u>`}</div>`; };   // v32.50 : 위 안내 한 줄로 작게
  // v31.99 : 사양 변경 · 추가 · OS 설치 · 안정화 표시
  const q1Chg = it => { const c = String(it && it.chg || ''); return /^변경/.test(c) ? '변경' : /^추가/.test(c) ? '추가' : /빠짐/.test(c) ? '빠짐' : ''; };   // v32.01 : 2개 중 1개 빠짐도 표시
  function q1Notices(Q) {   // 새로 발견된 변경 · 태그 → 큰 알림 1번
    const N = Q.noted = Q.noted || {}, out = [];
    Q1K.forEach(k => { const x = Q.items[k], c = x && q1Chg(x.it); if (c && !N[k + c]) { N[k + c] = 1; out.push(q1ChgLab(k, x.it)); } });
    Object.keys(Q.gone || {}).forEach(k => { if (!N['g' + k]) { N['g' + k] = 1; out.push((Q1_CAT[k] || k) + ' 빠짐'); } });
    const T = Q.tags || {}; if (T.os && !N.os) { N.os = 1; out.push('OS 설치'); } if (T.st && !N.st) { N.st = 1; out.push('안정화'); }
    if (out.length && Q.step === 'doc' && !Q.chgAsk) { q1Snd('done'); q1Cheer(out.join(' · ') + ' 있음', false, true); }
  }
  function q1ReadList(Q) {   // v36.77 : 주문서에서 읽은 내용 — CPU 14400F · 메모리 16GB×2 · 저장장치 1TB · HDD 2TB (변경 · 추가 표시) / 못 읽은 건 '가까이 대고 비춰 주세요'
    const cpuOf = it => { const m = String(q1Full(it) || it.name || '').match(/(\d{4,5}X3D|\d{4,5}(?:GT|GE|XT|KF|K|F|G|X|T)?|울트라\s*\d\s*\d{3}[A-Z]{0,2})/i); return m ? m[1] : q1Short(it.name || '', 14); };
    const rows = []; Q1K.forEach(k => { const x = Q.items && Q.items[k];
      if (!x) { if (Q.nob && Q.nob[k]) rows.push(`<div class="q1rd"><i class="k-${k}"></i>${esc(Q1_CAT[k] || k)} <b>미구매</b></div>`); else if (k !== 'hdd') rows.push(`<div class="q1rd m"><i class="k-${k}"></i>${esc(Q1_CAT[k] || k)} · 가까이 대고 비춰 주세요 · 없으면 칩 길게</div>`); return; }   // v36.78
      const it = x.it, n = it.n || 1; let v = k === 'cpu' ? cpuOf(it) : k === 'mem' ? (q1MemLab(it) || (it.cap || '') + (n > 1 ? '×' + n : '')) : (it.cap || q1Short(it.name || '', 14)) + (n > 1 ? ' ×' + n : '');
      rows.push(`<div class="q1rd"><i class="k-${k}"></i>${esc(Q1_CAT[k] || k)} <b>${esc(v || '?')}</b>${it.chg ? ' <u>' + esc(String(it.chg).slice(0, 4)) + '</u>' : ''}${x.reg ? '' : ' <em>미등록</em>'}</div>`); });
    return rows.length ? '<div class="q1rdw">' + rows.join('') + '</div>' : ''; }
  function q1MemLab(it) {   // 전표 메모리 → 16GB×2 · 8GB+16GB
    if (!it) return ''; const L = [it].concat(it.extraO || []).map(o => ({ g: q1GB(o.cap || q1Full(o)), n: Math.max(1, o.n || 1) })).filter(x => x.g);
    if (!L.length) return ''; const same = L.every(x => x.g === L[0].g), N = L.reduce((a, x) => a + x.n, 0);
    return same ? L[0].g + 'GB' + (N > 1 ? '×' + N : '') : L.map(x => x.g + 'GB' + (x.n > 1 ? '×' + x.n : '')).join('+');
  }
  const q1ChgLab = (k, it) => { const c = q1Chg(it); if (!c) return ''; const m = String(it.chg || '').match(/총\s*(\d+)\s*개/); return Q1_CAT[k] + ' ' + c + (c === '추가' && /새 부품/.test(it.chg) ? ' (새로)' : c === '추가' && m ? ' (총 ' + m[1] + '개)' : c === '빠짐' ? ' (총 ' + Math.max(1, it.n || 1) + '개)' : ''); };
  const q1TagPills = (Q, pill) => { const T = Q.tags || {}; const h = (T.os ? pill('tg', 'O/S 설치') : '') + (T.st ? pill('tg', T.osdel ? '안정화 + O/S 삭제' : '안정화') : ''); return h && Q1V2 && Q.step === 'cmos' ? '<div class="q1tg">' + h + '</div>' : h; };   // v33.44 : 조립QC CMOS — 표 옆에 묶음
  const q1BadSig = Q => Object.keys(Q.E || {}).filter(k => Q.cm[k] === 'bad').map(k => k + ':' + ((Q.bad[k] || {}).seen || '')).join('|');
  function q1V2Wait(Q, k) {   // v33.45 : 조립QC — 아직 못 찾은 항목 : 여러 개면 몇 개 찾았는지
    const E = Q.E[k]; if ((k === 'ssd' || k === 'hdd') && Array.isArray(E) && E.length > 1) {
      let D = []; try { D = (c1Disks(Q.cmTxtLast || '').list || []).filter(d => !!d.hdd === (k === 'hdd')).map(d => d.cap); } catch (e) { }
      let f = 0; E.forEach(c => { const i = D.indexOf(c); if (i >= 0) { f++; D.splice(i, 1); } });
      return f ? `${f}/${E.length} 확인 · ${E.length - f}개 못 찾음` : Q1V2 && !Q.practice ? '찍으면 대조' : `0/${E.length} · 찾는 중 ···`; }
    return Q1V2 && !Q.practice ? '찍으면 대조' : '찾는 중 ···'; }
  function q1BadPop(Q, bk) {   // v33.36 : 어느 항목이 · 주문서 ≠ CMOS · 다시 확인 (누르면 잠시 접힘)
    const sh = k => { const mn = k === 'mem' && (Q.E2 || {}).memN ? Q.E.mem + 'GB (' + Q.E2.memN + '개)' : ''; return mn || q1ExpLabel(k, Q.E); };
    const rows = bk.map(k => `<p>${bk.length > 1 ? `<small>${esc(Q1_CAT[k] || k)}</small> ` : ''}주문서 <b>${esc(sh(k))}</b> ≠ CMOS <u>${esc((Q.bad[k] || {}).seen || '')}</u></p>`).join('');
    if (Q1V2) { if (!Q.badAt) { Q.badAt = Date.now(); setTimeout(() => { if (S.q1 === Q) { const el = $('#q1hud'); if (el) el._h = ''; q1Paint(); } }, 1050); } const stop = false, k0 = bk[0], s0 = q1Short((Q.bad[k0] || {}).seen || '', 12), e0 = q1Short(sh(k0), 12), fx = k0 !== 'hddX' && Q.items && Q.items[k0];   // v33.60 : 조립QC — 작게 · 반투명 · 손에 든 주문서로 판정 (주문서 다시 읽기 / 오류 보내기 / 화면 다시)
      const go = a => `onclick="event.stopPropagation();window.q1Do&&window.q1Do('${a}')"`;
      return `<div class="q1bp q1bp3" onclick="window.q1BadHide&&window.q1BadHide()"><h4><i>!</i>${esc(bk.map(k => Q1_CAT[k] || k).join(' · '))} 불일치</h4>${bk.map(k => `<div class="v">${bk.length > 1 ? `<small>${esc(Q1_CAT[k] || k)}</small> ` : ''}주문서 ${esc(sh(k))} ≠ CMOS <u>${esc((Q.bad[k] || {}).seen || '')}</u></div>`).join('')}<div class="q">${fx ? '손에 든 주문서는?' : '실제 부품을 확인하세요 · 다르면 [다름 확인함]'}</div><div class="q1bp-b">${fx ? `<button type="button" class="d" ${go('cmfix')}>${esc(s0)}예요<small>주문서 다시 읽기</small></button>` : ''}<button type="button" class="e"${Date.now() - Q.badAt < 1000 ? ' disabled' : ''} ${go('cmok')}>${esc(bk.map(k => Q1_CAT[k] || k).join('·'))} 다름 확인함<small>기록하고 계속 · 매니저 알림</small></button><button type="button" ${go('cmreset')}>화면 다시<small>CMOS 다시 읽기</small></button></div></div>`; }
    return `<div class="q1bp" onclick="window.q1BadHide&&window.q1BadHide()"><h4><i>!</i>${esc(bk.map(k => Q1_CAT[k] || k).join(' · '))} 사양 불일치</h4>${rows}<p class="s2">사양을 다시 확인해주세요~!</p></div>`;
  }
  window.q1Spec = () => window.q1Do('spec');
  window.q1Do = a => { const b = document.querySelector('[data-q1="' + a + '"]'); if (b) b.click(); else toast(a === 'cmerr' ? 'CMOS 대조 단계에서만 보낼 수 있습니다' : '지금은 할 수 없습니다'); };
  window.q1BadHide = () => { const Q = S.q1; if (!Q || !Q.E) return; Q.badHide = q1BadSig(Q); q1Paint(); };
  function q1Hud() {
    const Q = S.q1, pill = (cls, txt) => `<span class="${cls}">${txt}</span>`;
    if (Q.step === 'cmos' && Q.ph === 'guide') return '';   // v33.6 : 시작 안내 중에는 사양표를 숨김
    let h = '';
    if (Q1V2 && Q.msg) { if (Q._mT0 !== Q.msg) { Q._mT0 = Q.msg; Q._mT = Date.now(); setTimeout(() => { if (S.q1 === Q) q1Paint(); }, 5100); } else if (Date.now() - Q._mT > 5000) { Q.msg = ''; Q._mT0 = ''; } }   // v33.63 : 조립QC 안내는 5초 뒤 사라짐
    if (Q.msg) h += `<div class="q1p-msg">${esc(Q.msg)}</div>`;
    h += '<div class="q1p">';
    if (Q.step === 'doc') {
      if (Q.ph === 'fit' && !Q.practice && !Q.chgAsk) h = `<div class="q1of${Q.ofOn ? ' on' : ''}"><i>주문번호</i><b class="q1of-g">00000000</b></div>` + h;
      const pp = k => Q.arNew && Q.arNew[k] && Date.now() - Q.arNew[k] < 700 ? ' pop' : '';
      { const ov = Q.order && q1V(Q, 'order'); h += pill('k-order ' + (ov ? 'ok' + pp('order') : 'wt'), ov ? '주문 ✓ ' + esc(Q.order) : '주문번호'); }
      if (!q1G(Q)) Q1K.forEach(k => { const x = q1V(Q, k) ? Q.items[k] : null; if (!x && k === 'hdd') return; if (!x && Q.nob && Q.nob[k]) { h += `<span class="nb" data-nb="${k}">${Q1_CAT[k]} 미구매</span>`; return; } if (!x) { h += `<span class="wt k-${k}" data-nb="${k}">${Q1_CAT[k]}</span>`; return; } const ml = k === 'mem' && x ? q1MemLab(x.it) : ''; h += pill('k-' + k + ' ' + (x ? (x.reg ? 'ok' : 'warn') + pp(k) : 'wt'), Q1_CAT[k] + (ml ? ' ' + ml : '') + (x ? (x.reg ? ' ✓' : ' 미등록') : '')); const c = x && q1ChgLab(k, x.it); if (c) h += pill('cg', c); });
      Object.keys(Q.gone || {}).forEach(k => { h += pill('cg', (Q1_CAT[k] || k) + ' 빠짐'); });
      if (Q.set) h += pill('vd', '본체 ' + esc(qsetShort(Q.set)));
      h += q1TagPills(Q, pill);
    } else if (Q.step === 'cmos' && Q.E) {
      { const rd = Object.keys(Q.cmNew || {}).some(k => Date.now() - Q.cmNew[k] < 1500); }   // v32.98 : 웹 점선 틀 제거 — 앱이 그리는 모서리 틀(실제 인식 영역) 하나만   // v32.55 : CMOS 촬영 틀 (화면 전체를 틀 안에)
      if (Q.vendor && !(Q1V2 && Q.mb)) h += pill('vd', esc(Q.vendor));
      { const CC = { cpu: '#3d8bff', mem: '#2fbf7a', ssd: '#e8588a', hdd: '#e6b422' };   // v33.36 : 한 줄 작은 사양표 — 주문서 | CMOS 나란히 · 읽힌 줄만 초록
        const [sn, st1, hb] = q1Title(), anyRead = Object.keys(Q.E).some(k => Q.cm[k]), hint = Q1V2 || Q._tip || anyRead || Q.badN ? '' : hb;   // v33.49 : 조립QC 는 가운데 안내 알약으로
        const UN = q1UnSk(Q);
        { const bk = Object.keys(Q.E).filter(k => Q.cm[k] === 'bad'); if (!bk.length) Q.badAt = 0; if (Q1V2 && bk.length && Q.badHide !== q1BadSig(Q) && !/^[13]$/.test(document.documentElement.dataset.rot || '')) h += '<div class="q1bpw">' + q1BadPop(Q, bk) + '</div>'; else if (UN.length && !/^[13]$/.test(document.documentElement.dataset.rot || '')) h += '<div class="q1bpw">' + q1UnPop(Q, UN) + '</div>'; }   // v33.63 : 세로 = 표 위 (틀 아래)
        h += '<div class="q1cw"' + (Q1V2 ? ' onclick="window.q1Spec&&window.q1Spec()"' : '') + '><div class="q1st"><i>' + esc(sn) + '</i>' + esc(st1) + (Q.order ? ' <b class="q1st-o">주문 ' + esc(Q.order) + (Q1_SEQ && Q1V2 && (Q.bodyN || 1) > 1 ? ' · 본체 ' + (Q.bodyI || 1) + '/' + Q.bodyN : '') + '</b>' : '') + (Q1V2 ? (n => n ? ' <b class="q1bdn">✕ 불일치 ' + n + '개</b>' : '')(Object.keys(Q.E).filter(k => Q.cm[k] === 'bad').length) : '') + (hint ? '<em>' + esc(hint) + '</em>' : '') + '</div><div class="q1xl">' + Object.keys(Q.E).map(k => {
          const s0 = Q.cm[k], s = s0 === 'ok' && !q1V(Q, '@' + k) ? '' : s0, w = Q.w[k], cam = Q.cov[k] ? ' 📷' : '';
          const cg = Q.items[k] && q1Chg(Q.items[k].it) ? ' (' + q1Chg(Q.items[k].it) + ')' : '';
          const mn = k === 'mem' && (Q.E2 || {}).memN ? ' ' + Q.E.mem + 'GB (' + Q.E2.memN + '개)' : '';
          const cp = Q.cmNew && Q.cmNew[k] && Date.now() - Q.cmNew[k] < 700 ? ' pop' : '';
          const alt = Q.EA && JSON.stringify(Q.EA[k]) !== JSON.stringify(Q.E[k]), lab = esc((Q.altHit && Q.altHit[k] ? '기본 ' + q1ExpLabel(k, Q.EA) : (k === 'mem' && mn ? mn.trim() : q1ExpLabel(k, Q.E)) + (alt ? ' / 기본 ' + q1ExpLabel(k, Q.EA) : ''))), warn = s === 'ok' && w && w.st === 'diff';
          const un = !s && UN.includes(k), st = s === 'ok' ? (warn ? 'x-wn' : 'x-ok') : s === 'bad' ? 'x-no' : un ? 'x-un' : 'x-wt';
          const mk = (m => m ? `<i class="q1x-m">${esc(m)}</i>` : '')(q1MakerOf((Q.items[k] || {}).it));
          const seen = s === 'ok' ? lab + (warn ? `<u class="q1x-w"> ${k === 'mem' ? esc(w.seen) + ' 꽂힘?' : '제조사?'}</u>` : '') : s === 'bad' ? esc(Q.bad[k].seen) : un ? '못 찾음' : Q1V2 ? q1V2Wait(Q, k) : '읽는 중 ···';
          const cc = CC[String(k).replace(/\d+$/, '')] || '#9fb6d0';
          return `<div class="q1x ${st}${cp}" style="--cc:${cc}"><b class="q1x-t">${Q1_AB[k] || esc(k)}</b><div class="q1x-a"><small>주문서</small><em>${mk}${lab}${esc(cg)}${cam}</em></div><i class="q1x-dv"></i><div class="q1x-b"><small>CMOS</small><em>${seen}</em></div><u class="q1x-k">${s === 'ok' ? '✓' : s === 'bad' ? '✕' : un ? '?' : ''}</u></div>`; }).join('') + q1MbRow(Q) + '</div></div>'; }
      { const bk = Object.keys(Q.E).filter(k => Q.cm[k] === 'bad'); Q.badN = bk.length; if (bk.length && Q.badHide !== q1BadSig(Q) && !(Q1V2 && !/^[13]$/.test(document.documentElement.dataset.rot || ''))) h += q1BadPop(Q, bk); else if (!bk.length && Q1V2 && /^[13]$/.test(document.documentElement.dataset.rot || '')) { const UN2 = q1UnSk(Q); if (UN2.length) h += q1UnPop(Q, UN2); } }   // v33.36 : 불일치 = 화면 가운데 안내   // v33.12 : 큰 불일치 박스 제거 — 칩에 표시 · 아래 [다시 읽기]/[불일치 진행]
      Object.keys(Q.nob || {}).forEach(k => { if (Q.nob[k]) h += pill('nb', esc(q1NobLab(k))); });
      Object.keys(Q.man || {}).forEach(k => { h += pill('nb', esc((Q1_CAT[k] || k) + ' · 직접 확인 (오류 보고)')); });
      h += q1TagPills(Q, pill);
    } else if (Q.step === 'free' && Q.gen) {   // v35.52 : 일반 촬영 — 결과 없이 주문번호 · 장수만
      h += pill('gen', '사진 ' + (Q.shots || 0) + '장');   // v35.59 : 주문번호는 위 줄에만
    } else if (q1CmWait(Q)) {   // v36.76 : 아직 CMOS 사진 전
      h += pill('wt', 'CMOS 사진 기다리는 중') + pill('', '사진 ' + (Q.shots || 0) + '장');
    } else if (Q.step === 'free') {
      h += pill(Q.result === 'ok' ? 'ok' : Q.result === 'skip' ? 'un' : 'bad', (Q.result === 'ok' ? '✓ 일치 · ' : Q.result === 'skip' ? (Q1V2 ? '직접 확인 · ' : '? 미확인 진행 · ') : '✕ 다름 확인 후 진행 · ') + esc(Q.order)) + pill(Q.saved === false || Q.saved === 'rej' ? 'bad' : '', Q.saved === true ? '저장됨' : Q.saved === false ? '저장 실패' : Q.saved === 'rej' ? '저장 거절 · 폰 보관' : Q.saved === 'login' ? '로그인 후 전송' : Q.saved === 'queued' ? '폰에 보관 · 자동 전송' : '저장 중…') + (Q1V2 ? (Q1_SEQ && (Q.bodyN || 1) > 1 ? pill('', '본체 ' + (Q.bodyI || 1) + '/' + Q.bodyN + '대') : '') + pill('', '사진 ' + (Q.shots || 0) + '장') + (Q.vgaSee && Q.vgaSee.st ? pill(Q.vgaSee.st === 'ok' ? 'ok' : 'bad', (Q.vgaSee.st === 'ok' ? '그래픽 ✓ ' : '그래픽 ✕ ') + esc(Q1_FAM[Q.vgaSee.v] || Q.vgaSee.v)) : '') : pill('', '본체 ' + Q.shots + '장')) + q1TagPills(Q, pill);   // v33.54 : 조립QC — 사진 장수와 본체 대수를 나눠 표시
    }
    if (Q.step === 'doc' && !Q1V2) h = h.replace(/<span class="(?:ok|warn|wt)[^"]*"(?: data-nb="[a-z]+")?>[^<]*<\/span>/g, m => /data-nb/.test(m) && !/ok/.test(m) ? m : '');   // v32.50 : 읽은 사양 칩은 전표 위 체크로 대신
    if (Q.step === 'doc' && Q.arTags) { if (Q.arTags.set) h = h.replace(/<span class="vd">본체[^<]*<\/span>/, ''); if (Q.arTags.os) h = h.replace(/<span class="tg">O\/S 설치<\/span>/, ''); if (Q.arTags.st) h = h.replace(/<span class="tg">안정화[^<]*<\/span>/, ''); h = h.replace(/<span class="cg[^"]*">[^<]*<\/span>/g, ''); }
    if (Q.step === 'doc' || Q.step === 'cmos') { const r2 = []; h = h.replace(/<span class="(?:cg|tg|vd)[^"]*">[^<]*<\/span>/g, m => { r2.push(m); return ''; }); if (r2.length) h += '<i class="q1br"></i>' + r2.join(''); }   // v32.50 : 칩 두 줄 (읽은 사양 / 참고)
    if (Q.step === 'doc' || Q.step === 'cmos') h = h.replace(/주문 ✓ \d+/, '주문 ✓').replace(/(본체 [^ <(]+) \([^)]*\)/, '$1');   // v32.49 : 칩은 짧게 (자세한 건 확인 카드에)
    if (Q1V2 && Q.step === 'doc' && Q.ph === 'read' && !q1G(Q) && !Q.practice && Q.order) h += q1ReadList(Q);   // v36.77 : 읽은 내용 한 줄씩 (종이와 비교)
    return h + '</div>';
  }
  const q1DocEnd = Q => { if (q1G(Q)) return true; const now = Date.now(), quiet = now - (Q.lastNew || 0); if ((Q.endN || 0) >= 1 && quiet > 2000) return true; return !!Q.tShownAt && now - Q.tShownAt > 6000 && quiet > 4000; };   // v36.66 : 끝 표시(운송료 · 1/1)를 못 읽는 주문서 = 다 읽고 6초 + 새 코드 4초 없으면 넘어감
  function q1V2Tick() {   // v33.48 : 조립QC — 자동 넘어가기 · 이어서 하기 띠 정리
    const Q = S.q1; if (!Q1V2 || !Q || S.view !== 'qc1') return;
    if (Q.order || Q.step !== 'doc') { const r = $('.q1v2r'); if (r) r.remove(); }
    { document.documentElement.classList.toggle('q1doc', Q.step === 'doc'); const st = $('#q1sbt'); if (st) { const t = q1SbText(Q); if (st._t !== t) { st._t = t; st.innerHTML = t; } } }

    const ok = Q.step === 'doc' && Q.ph === 'read' && !Q.chgAsk && !Q.asking && !Q.practice && !Q.autoOff && !Q.busyShot && q1DocShown(Q) && q1AutoOn() && q1DocEnd(Q);   // v36.66 : 사양 검수 = 주문서 끝(운송료 · 1/1)까지 보고 새 코드가 2초 안 나올 때만 자동 (셔터는 언제든)
    if (ok && !Q.autoT) Q.autoT = setTimeout(() => { Q.autoT = 0; if (S.q1 === Q && Q.step === 'doc' && Q.ph === 'read' && !Q.chgAsk && !Q.asking && q1DocShown(Q) && q1AutoOn()) { const b = $('#q1sh'); if (b) b.click(); } }, 2000);
    if (!ok && Q.autoT) { clearTimeout(Q.autoT); Q.autoT = 0; }
    const gk = Q.step === 'doc' && Q.ph === 'read' && !Q.chgAsk && !Q.asking && !Q.practice && !Q.busyShot && !Q.mixed && q1G(Q) && Q.order && q1V(Q, 'order');   // v36.80 : 검수 끄기 = 주문번호 보이면 0.8초 뒤 바로 사진
    if (gk && !Q.genT) Q.genT = setTimeout(() => { Q.genT = 0; if (S.q1 === Q && Q.step === 'doc' && Q.ph === 'read' && !Q.chgAsk && !Q.asking && q1G(Q) && Q.order) { const b = $('#q1sh'); if (b) b.click(); } }, 800);
    if (!gk && Q.genT) { clearTimeout(Q.genT); Q.genT = 0; } }
  let q1TopK = '', q1TopMax = { k: '', v: 0 };
  function q1PfPos() {   // v35.59 : 사진 범위 모서리 = 미리보기 FIT 영역 (사진 비율은 앱이 알려 줌 · 모르면 16:9)
    if (S.view !== 'qc1') return;
    const el = $('#q1pf'), W = innerWidth, H = innerHeight; let A = +q1Call('photoAspect') || 0; if (!(A > 1)) A = 16 / 9;
    const pw = Math.min(W, H / A), ph = pw * A, ctr = (H - ph) / 2; let top = ctr;
    if (Q1V2 && typeof (q1B() || {}).setPreviewTop === 'function') {   // v35.85 : 3:4 처럼 짧은 미리보기는 가운데 대신 위 막대·안내 바로 아래로 (삼성 카메라처럼 · 앱 1.0.15)
      const sb = $('.q1sbar'), tt = $('#q1tt'), sbB = sb ? sb.getBoundingClientRect().bottom : 54, r = tt && tt.offsetHeight ? tt.getBoundingClientRect() : null;
      let want = Math.max(sbB + 46, r && r.top < H / 3 ? r.bottom + 6 : 0); const mk = W + 'x' + H; if (q1TopMax.k !== mk) q1TopMax = { k: mk, v: 0 }; want = q1TopMax.v = Math.max(q1TopMax.v, Math.round(want));   // 안내 글이 바뀌어도 들썩이지 않게 (커지기만)
      top = Math.max(0, Math.min(ctr, want)); const k2 = W + 'x' + H + 'x' + A + 'x' + top; if (q1TopK !== k2) { q1TopK = k2; q1Call('setPreviewTop', top / H); } }
    if (!el) return; const k = W + 'x' + H + 'x' + A + 'x' + top; if (el._k === k) return; el._k = k;
    el.style.cssText = `left:${(W - pw) / 2}px;top:${top}px;width:${pw}px;height:${ph}px`; }
  function q1Paint() { q1V2Tick(); q1PfPos(); const el = $('#q1hud'), tt = $('#q1tt'); if (S.view === 'qc1' && el) { const h = q1Hud(); if (el._h !== h) { el._h = h; el.innerHTML = h; } const th = q1TitleHtml(); if (tt && tt._h !== th) { tt._h = th; tt.innerHTML = th; } const tp = $('#q1tip'), tx = (S.q1._tip || '').trim(); if (tp && tp._h !== tx) { tp._h = tx; if (Q1V2) tp.innerHTML = tx; else tp.textContent = tx; tp.classList.toggle('on', !!tx); } q1ShutPaint(); q1Band(); } }
  const q1CmNew = Q => Object.keys(Q.E || {}).filter(k => Q.cm[k] === 'ok' && q1V(Q, '@' + k) && !(Q.shotK || {})[k]);   // v32.82 : 읽혔는데 아직 사진에 안 담은 항목
  function q1ShutState(Q) {   // [채움 %, 준비됨, 아래 한 줄]
    if (Q.step === 'doc' && Q.ph === 'read') { const n = (Q.order ? 1 : 0) + ['cpu', 'mem', 'ssd'].filter(k => Q.items[k]).length; return [n * 25, q1DocShown(Q), Q.practice ? '다 읽으면 결과 카드가 떠요' : '다 읽으면 [다음]']; }
    if (Q.step === 'doc') return [100, Q.ph === 'fit' ? !!Q.docReady : true, Q.ph === 'fit' && !Q.practice ? (Q.docReady ? '주문번호 인식 완료 · 셔터를 눌러 주문서 1장' : '주문번호를 틀의 숫자 크기에 맞추세요') : '셔터를 눌러 주문서 1장'];
    if (Q.step === 'cmos' && Q.E) { const ks = Object.keys(Q.E), ok = ks.filter(k => Q.cm[k] === 'ok').length; return [ks.length ? Math.round(ok / ks.length * 100) : 0, q1CmNew(Q).length > 0, Q.ready ? '사양 인식 완료 · 셔터를 눌러 촬영' : '읽힌 항목이 체크되면 셔터로 촬영']; }
    return [100, true, '가운데 셔터로 촬영'];
  }
  function q1ShutPaint() {
    const Q = S.q1, sh = $('#q1sh'); if (!sh) return; const [p, ok, cap] = q1ShutState(Q);
    sh.style.setProperty('--p', p + '%'); const bd = Q1V2 && Q.step === 'cmos' && Q.badN > 0; sh.classList.toggle('ready', !!ok && !bd); sh.classList.toggle('bad', !!bd);

    const g = $('#q1gauge'); if (g) { g.style.setProperty('--p', p + '%'); g.classList.toggle('full', !!ok); g.classList.toggle('off', Q.step === 'free' || (Q.step === 'doc' && Q.ph !== 'read')); }
    const c = $('#q1cap'); if (c && c.textContent !== cap) c.textContent = cap;
    const f = $('[data-q1="cmerr"]'); if (f) { f.classList.toggle('hid', Q.step === 'cmos' && q1AllOk(Q)); f.classList.toggle('glow', Q.step === 'cmos' && !!Q.badN); }
    const th = $('#q1th b'); if (th) th.textContent = Q.shots || 0;
    const nx = Q.step === 'doc' && Q.ph === 'read', sI = sh.querySelector('i'); sh.classList.toggle('nx', nx); if (sI) sI.dataset.t = nx ? (Q.practice ? '결과' : '다음') : '';
  }
  const q1Part = Q => { for (const k of Q1K) { const x = Q.items[k]; if (x && x.it.part) return x.it.part; } return null; };
  function q1BodyLine(Q) { const N = Q.bodyN || 1; if (N < 2 || !Q1_SEQ) return ''; const P = q1Part(Q), D = Q.varDone || { chg: 0, base: 0 };
    return `<div class="q1gd-b">본체 <b>${Q.bodyI || 1}/${N}</b>${P ? ` · 남은 것 변경 ${Math.max(0, P.chg - D.chg)}대 · 기본 ${Math.max(0, P.base - D.base)}대` : ''}</div>`; }
  const q1GdMode = () => { if (!Q1V2) return 'auto'; try { const v = localStorage.getItem(q1PK('q1gd')); return v === 'skip' || v === 'tap' ? v : 'auto'; } catch (e) { return 'auto'; } };   // v33.45 : 주문번호 안내 — auto 3초 · skip 안 보임 · tap 직접 시작
  function q1MixCheck(Q, r) {   // v33.47 : 조립QC — 서로 다른 본체가 섞인 주문(웍스·추천·일반 조합)은 앱으로 진행하지 않음
    if (Q.mixShown || Q.practice) return;
    const S1 = Q.mixS = Q.mixS || {}, C1 = Q.mixC = Q.mixC || {};
    qsetAll(r.txt).forEach(o => { S1[o.c] = S1[o.c] || { o, n: 0 }; S1[o.c].n++; });
    const cp = r.P && r.P.cpu; if (cp && !cp.chg) [cp].concat(cp.extraO || []).forEach(o => { if (!o || !o.code) return; C1[o.code] = C1[o.code] || { o, n: 0 }; C1[o.code].n++; });   // 변경(취소선) CPU 는 제외
    const sets = Object.values(S1).filter(x => x.n >= 2), cpus = Object.values(C1).filter(x => x.n >= 2);
    if (sets.length < 2 && cpus.length < 2) return;
    Q.mixShown = 1; q1MixAsk(Q, sets, cpus); }
  async function q1MixAsk(Q, sets, cpus) {
    q1Call('pause', true); q1Snd('bad'); try { q1Log('mixed', (Q.order || '?') + ' 본체 ' + sets.map(x => x.o.c).join(',') + ' · CPU ' + cpus.map(x => x.o.code).join(',')); } catch (e) { }
    const cpuOf = o => { const m = String(q1Full(o) || '').match(/(\d{4,5}X3D|\d{4,5}(?:GT|GE|XT|KF|K|F|G|X|T)?|울트라\s*\d\s*\d{3}[A-Z]{0,2})/i); return m ? m[1] : q1Short(o.name || q1Full(o), 14); };
    const rows = (sets.length >= 2 ? sets.map(x => qsetShort(x.o)) : cpus.map(x => 'CPU ' + cpuOf(x.o))).map((t, i) => `<div class="q1mxw-pc"><b>본체 ${i + 1}</b><span>${esc(t)}</span></div>`).join('');
    const yes = await q1Ask(`<div class="q1mxw"><h4><i>!</i>본체가 섞인 주문이에요</h4><div class="o">주문 ${esc(Q.order || '')}</div>${rows}<p>이 주문은 <u>사진만 받아요</u></p></div>`, '사진만 찍기', false, '다시 읽기');   // v36.76 : 막지 않고 이 주문만 사진만
    if (S.q1 !== Q) return;
    if (yes) { Q.mixed = 1; Q.gen = true; q1Call('pause', false); if (Q.order) return q1GenGo(Q); Q.msg = '혼합 주문 · 주문번호를 비춰 주세요'; return renderQc1(); }
    const b = $('[data-q1="docreset"]'); if (b) b.click(); else { q1Call('pause', false); }
  }
  function q1GuideHtml(Q) {   // v32.78 : 주문번호 확인 + CMOS 세팅 안내
    const gm = q1GdMode(); if (gm === 'skip') { setTimeout(() => { const b = $('[data-q1="cmgo"]'); if (b && S.q1 === Q && Q.ph === 'guide') b.click(); }, 0); }
    if (!Q.gdArm && gm === 'auto') Q.gdArm = setTimeout(() => { Q.gdArm = 0; if (S.q1 === Q && Q.step === 'cmos' && Q.ph === 'guide') { const b = $('[data-q1="cmgo"]'); if (b) b.click(); } }, 3000);   // v33.30 : 3초 뒤 자동 시작 (단계 줄이기)
    return `<div class="q1gd" id="q1gd"><div class="q1gd-o"><small>주문번호</small><b>${esc(Q.order || '—')}</b></div>
      ${q1BodyLine(Q)}<div class="q1gd-t">날짜 맞추고 CPU · 메모리 · 저장장치가<br>보이게 세팅</div><div class="q1gd-n">글자에 가까이 대면 읽어요 · 주문번호는 사진에 같이 저장</div>
      <button type="button" class="q1gd-go" data-q1="cmgo">시작${gm === 'auto' ? ' <small>3초 뒤 자동</small>' : ''}</button><button type="button" class="q1gd-re" data-q1="redoc">번호가 달라요 · 다시 읽기</button></div>`;
  }
  function q1Band() {   // 틀이 들어갈 세로 범위 = 위 한 줄 아래 ~ 아래 표시 위
    const Q = S.q1, kind = Q.step === 'cmos' && Q.ph === 'fit' ? 'cmos' : '';
    const side = /^[13]$/.test(document.documentElement.dataset.rot || ''), H = window.innerHeight || 1;
    const top = side ? $('.q1ic') : $('#q1tt'), bot = side ? $('.q1zm') : Q1V2 ? ($('#q1hud .q1bpw') || $('#q1hud .q1cw') || $('#q1hud .q1p') || $('#q1gauge')) : $('#q1gauge');   // v33.63 : 조립QC 세로 = 표(또는 불일치 창) 위까지 (에너지바 숨김 뒤 기본값으로 떨어지던 문제)
    let tp = top ? top.getBoundingClientRect().bottom / H + 0.01 : 0.08, b = bot ? bot.getBoundingClientRect().top / H - 0.01 : 0.85;
    if (side && kind === 'cmos') { const br = $('.q1bar'); tp = 0.02; b = br ? br.getBoundingClientRect().top / H - 0.005 : 0.85; }   // v32.102 : 가로 = 틀을 최대한 크게 (위 제목 줄 위까지 · 아래는 셔터 줄 위까지)
    if (!(tp >= 0 && b <= 1 && b - tp >= 0.3)) { tp = 0.08; b = 0.85; }   // 화면이 그려지는 중이면 기본값
    const sig = kind + Math.round(tp * 50) + '-' + Math.round(b * 50); if (Q.bandSig === sig) return; Q.bandSig = sig;
    q1Call('setFrame', kind, tp, b);
  }

  // v35.53 : 조립QC 카메라 화면 — 삼성 기본 카메라 느낌 (위 검정 막대 · 배율 알약 · 아래 모드 탭) · 기능은 그대로
  function q1SbText(Q) {
    const od = Q.order ? esc(Q.order) : '', g = q1G(Q), dot = `<i class="${g ? 'g' : ''}"></i>`;
    const dd = '';   // v36.76 : 모드 고르기 없앰 (위 가운데 = 주문번호)
    const tx = t => '<span class="t">' + t + '</span>';   // v36.70 : 글자가 길면 글자만 … (▾는 늘 보이게)
    if (Q.step === 'doc') return dot + tx(Q1V2 && !Q.practice ? (od ? '주문 ' + od : '조립 QC') : (od ? '주문 ' + od : (g ? '일반 촬영' : '사양 검수'))) + dd;
    if (Q.step === 'cmos') return dot + tx('CMOS · ' + od) + dd;
    if (Q.step === 'free') return dot + tx((Q.mixed ? '혼합 · 사진만 · ' : g ? '사진 · ' : q1CmWait(Q) ? '사진 · ' : Q.result === 'ok' ? 'CMOS ✓ · ' : '본체 촬영 · ') + od) + dd;
    return ''; }
  const q1ZoomInfo = () => { try { const z = JSON.parse(q1Call('zoomInfo') || '{}'); return z && z.max ? z : null; } catch (e) { return null; } };
  function q1ZoomTo(Q, v) {   // 새 앱 = 배율 직접 (0.6 · 1 · 2 · 3) · 예전 앱 = 확대 비율로 비슷하게
    Q.zr = v; if (typeof (q1B() || {}).zoomTo === 'function') q1Call('zoomTo', v); else { Q.zf = { 1: 0, 2: 0.25, 3: 0.5 }[v] || 0; q1Call('zoom', Q.zf); }
    $$('.q1zp button').forEach(x => x.classList.toggle('on', +x.dataset.v === v)); q1Snd('pop', true); }
  function q1ZoomRe(Q) { if (Q1V2) { Q.zr = 1; Q.zf = 0; Q.zi = 0; }   // v36.74 : 조립QC 는 늘 1배
    // v35.81 : 화면 바뀔 때 — 새 앱은 지금 배율(기본 1배)로 · 예전 앱은 확대 비율 (예전엔 확대 0% = S25 최소 0.6배 초광각으로 바뀌던 문제)
    if (typeof (q1B() || {}).zoomTo === 'function') q1Call('zoomTo', Q.zr || 1); else q1Call('zoom', [0, 0.25, 0.5][Q.zi || 0]); }
  function q1SamHtml(Q) {
    const z = q1ZoomInfo(), L = (z && z.min < 0.95 ? [0.6] : []).concat([1, 2, 3]), cur = Q.zr || 1; setTimeout(q1PfPos, 0); setTimeout(q1PfPos, 900);
    const fl = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>`;
    return `<div class="q1sbar"><button type="button" class="q1tor${Q.torch ? ' on' : ''}" data-q1="torch" aria-label="플래시">${fl}</button>${q1RtOk() ? `<button type="button" class="q1rt" data-q1="ratio" aria-label="사진 비율">${Q1_RT[q1Rt()]}</button>` : ''}<div class="q1sbt" id="q1sbt">${q1SbText(Q)}</div></div><div class="q1bbar"></div>${typeof (q1B() || {}).setFit === 'function' && Q.step !== 'cmos' ? '<div class="q1pf" id="q1pf"><i></i><i></i><i></i><i></i></div>' : ''}
      ${Q1V2 ? '' : `<div class="q1zp">`}${Q1V2 ? '' : L.map(v => `<button type="button" data-q1="zr" data-v="${v}" class="${v === cur ? 'on' : ''}">${v < 1 ? '.6' : v}</button>`).join('') + '</div>'}`; }   // v36.74 : 조립QC 배율 버튼 없앰 · 늘 1배
  async function renderQc1() {
    if (!APPCAM && S.me && ['관리자', '팀장'].includes(S.me.role)) return q1Admin();
    if (!APPCAM) {
      $('#main').innerHTML = `<div class="q1"><h2>1차 검수</h2><p>1차 검수는 <b>조립QC 앱</b>(안드로이드)에서 사용합니다.</p><p><a class="btn primary" id="q1dlb" href="${Q1_APK_QC}">앱 받기 (APK)</a></p></div>`; { const d = $('#q1dlb'); if (d) d.onclick = q1Dl; } return;
    }
    if (!S.q1 || !S.q1.step || S.q1.step === 'confirm' || S.q1.step === 'done') q1Reset();
    const Q = S.q1; Q.bandSig = ''; Q.cdT = 0; Q.tDoc2 = 0; Q.docReady = false; Q.ready = false; q1Save();
    q1OpApply();
    if (Q1V2 && Q.step === 'start') {   // v33.43 : 조립QC — 메뉴 없이 바로 주문서 카메라 (진행 중 검수는 위 띠로 이어하기)
      q1Flush(); const SV = q1Saved(), L0 = Q.last; Q.v2res = ''; if (SV) setTimeout(() => q1V2AskResume(Q, SV, Date.now() - (SV.t || 0) < 6e5), 300); Q.step = 'doc'; Q.ph = 'read'; Q.t0 = Date.now(); Q.tDoc = 0; Q.slowLogged = 0;   /* v33.51 이어하기는 처음에 한 번 묻기 · v33.54 10분 안에 돌아오면 묻지 않고 이어서 */
      if (L0 && L0.order && !Q.v2res) Q.msg = '방금 검수 ' + L0.order + ' · ' + (L0.result === 'ok' ? '✓ 일치' : L0.result === 'skip' ? '? 미확인 진행' : '✕ 다름 확인 후 진행') + ' · 사진 ' + (L0.shots || 0) + '장'; }
    document.body.classList.add('appcam'); qcpLoad();
    const cam = Q.step === 'doc' || Q.step === 'cmos' || Q.step === 'free';
    document.documentElement.classList.toggle('q1camon', cam); document.body.classList.toggle('q1camon', cam); document.documentElement.classList.toggle('q1gen', cam && q1G(Q)); document.documentElement.classList.toggle('q1doc', cam && Q.step === 'doc');
    const SI = { start: -1, doc: 0, cmos: 1, cmp: 1, free: 2 }[Q.step], SN = ['주문서 확인', 'CMOS 사양체크', '본체 촬영'];
    const steps = `<div class="q1-steps">${SN.map((n, i) => `${i ? `<span class="ln ${i <= SI ? 'done' : ''}"></span>` : ''}<span class="st ${i < SI ? 'done' : i === SI ? 'on' : ''}"><i>${i < SI ? '✓' : i + 1}</i>${n}</span>`).join('')}</div>`;
    const btn = (a, label, cls) => `<button type="button" data-q1="${a}" class="${cls || ''}">${label}</button>`;
    if (cam) {
      // v32.05 : B612 · 인스타 느낌 (화이트) — 위아래 그늘 · 점 3개 단계 · 큰 동그라미 셔터 · 가로로 눕히면 글자가 바로 서게 회전
      const lab = s => `<span class="q1rl">${s}</span>`, sm = (a, s, cls) => `<button type="button" class="q1sm ${cls || ''}" data-q1="${a}">${lab(s)}</button>`, gap = '<span class="q1sm q1gap"></span>';
      const L = Q.step === 'doc' ? sm(Q.ph === 'read' ? 'docreset' : 'docback', '다시<br>읽기') : Q.step === 'cmos' ? sm('cmreset', '다시<br>읽기') : `<div class="q1sm q1th" id="q1th">${lab('본체<br><b>' + (Q.shots || 0) + '</b>장')}</div>`;
      const Rb = Q.step === 'doc' ? gap : Q.step === 'cmos' ? sm('cmerr', '오류<br>보내기', 'err') : sm('close', q1More(Q) ? '다음<br>' + ((Q.bodyI || 1) + 1) + '/' + Q.bodyN : '마감', 'fin');
      const thB = `<button type="button" class="q1v2th" data-q1="gal" id="q1gv"></button>`;   // v33.54 : 장수 배지 없음 (위 알약에 사진 N장)
      const v2re = Q.step === 'doc' ? (Q.ph === 'read' ? 'docreset' : 'docback') : 'cmreset', v2fin = q1More(Q) ? '다음 ' + ((Q.bodyI || 1) + 1) + '/' + Q.bodyN : '마감';
      const GN = q1G(Q);   // v35.52 : 일반 촬영 — 사양표 숨김 · 마감 크게
      const v2st = `<div class="q1v2st${GN ? ' gen' : ''}"><button type="button" class="sp" data-q1="spec"${Q.order ? '' : ' disabled'}${GN ? ' hidden' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>사양표</button>${Q.step === 'free' ? (q1CmWait(Q) ? '<button type="button" class="re" data-q1="docagain">다시 읽기</button>' : '') + `<button type="button" class="fin" data-q1="close">${v2fin}</button>` : (Q.fix && Q.step === 'doc' ? `<button type="button" class="re" data-q1="fixx">취소</button>` : `<button type="button" class="re" data-q1="${v2re}">다시 읽기</button>`)}</div>`;   // v33.48 : 조립QC 오른쪽 = 사양표 / 다시 읽기(본체 단계는 마감)
      const BL = Q1V2 ? thB : L, BR = Q1V2 ? v2st + (Q.step === 'cmos' ? '<button type="button" data-q1="cmerr" hidden></button><button type="button" data-q1="cmfix" hidden></button><button type="button" data-q1="cmok" hidden></button><button type="button" data-q1="cmskip" hidden></button>' : '') : Rb;   // v33.44 : 조립QC — 왼쪽 사진 · 가운데 셔터 · 오른쪽 다시 읽기 (오류 보내기는 불일치 팝업 안)
      $('#main').innerHTML = `<div class="q1c"><div id="q1ar"></div><div class="q1c-mid" id="q1mid"></div><div class="q1shT"></div><div class="q1shB"></div>
        <div class="q1lay" id="q1lay"><div class="q1tt" id="q1tt">${q1TitleHtml()}</div><div class="q1sp"></div><div class="q1tip" id="q1tip"></div><div class="q1gauge" id="q1gauge"><i></i></div><div id="q1hud">${q1Hud()}</div></div>
        ${Q1V2 ? q1SamHtml(Q) : `<button type="button" class="q1zm" data-q1="zoom">${lab(['1x', '1.5x', '2x'][Q.zi || 0])}</button>`}${Q1V2 ? '' : '<button type="button" class="q1gv" data-q1="gal" id="q1gv" style="display:none"></button>'}
        <div class="q1bar">${BL}<button type="button" class="q1sh" data-q1="shut" id="q1sh"><i></i></button>${BR}</div>${Q1V2 ? `<button type="button" class="q1v2g" data-q1="v2set" aria-label="설정">⚙</button>${!Q.v2res && Q.czLast && Q.step === 'doc' && !Q.order && !Q.fix && q1CzOk() ? `<div class="q1v2r q1czr"><button type="button" data-q1="cz">조립완료 사진 업로드 · <b${q1CzMarks()[Q.czLast] ? ' class="ok"' : ''}>${esc(Q.czLast)}${q1CzMarks()[Q.czLast] ? ' ✓' : ''}</b> ›</button><button type="button" class="x" data-q1="czx" aria-label="지우기">✕</button></div>` : ''}${Q.v2res && Q.step === 'doc' && !Q.order ? `<div class="q1v2r"><button type="button" data-q1="resume">진행 중 <b>${esc(Q.v2res)}</b> · 이어서 하기 ›</button><button type="button" class="x" data-q1="resx" aria-label="지우기">✕</button></div>` : ''}` : ''}${Q.step === 'cmos' && Q.ph === 'guide' ? q1GuideHtml(Q) : ''}</div>`;
      q1ShutPaint(); q1Paint(); setTimeout(q1GvRefresh, 250);
      const mode = Q.step === 'free' ? 'free' : Q.step === 'cmos' ? 'cmos' : 'doc';
      if (Q.camMode !== mode) { Q.camMode = mode; q1Cam(true, mode); Q.zi = 0; } else q1Call('pause', false);
      setTimeout(() => { q1Call('exposure', mode === 'cmos' ? -0.7 : 0); q1ZoomRe(Q); }, 400);   // CMOS 는 조금 어둡게 → 모니터 글자 번짐 줄임
      requestAnimationFrame(() => { Q.bandSig = ''; q1Band(); if (Q.step === 'cmos') q1Frame(0); });
      const mid = $('#q1mid');
      mid.onclick = e => { const H = window.innerHeight || 1, W = window.innerWidth || 1; q1Call('focus', e.clientX / W, e.clientY / H); };
      let pz = null;   // 두 손가락으로 벌리면 확대
      mid.addEventListener('touchstart', e => { if (Q1V2) return; if (e.touches.length === 2) { const [a, b] = e.touches; pz = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: Q.zf || 0, r: Q.zr || 1, zt: typeof (q1B() || {}).zoomTo === 'function', zi: q1ZoomInfo() }; } }, { passive: true });
      mid.addEventListener('touchmove', e => { if (pz && e.touches.length === 2) { const [a, b] = e.touches, d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (pz.zt) {   // v35.81 : 새 앱 = 배율 기준 (지금 배율 × 벌린 만큼) · 최소~최대 10배
          const lo = pz.zi && pz.zi.min ? pz.zi.min : 1, hi = Math.min(10, pz.zi && pz.zi.max ? pz.zi.max : 10), v = Math.round(Math.max(lo, Math.min(hi, pz.r * d / (pz.d || 1))) * 10) / 10;
          if (v !== Q.zr) { Q.zr = v; q1Call('zoomTo', v); $$('.q1zp button').forEach(x => x.classList.toggle('on', Math.abs(+x.dataset.v - v) < 0.05)); } return; }
        Q.zf = Math.max(0, Math.min(0.8, pz.z + (d - pz.d) / 600)); q1Call('zoom', Q.zf); } }, { passive: true });
      mid.addEventListener('touchend', () => { pz = null; }, { passive: true });
    } else {
      if (Q.camMode) { Q.camMode = null; q1Cam(false); }
      let body = '';
      if (Q.step === 'start') {
        const L = Q.last, SV = q1Saved(), QN = q1Q().length;
        const fin = q1FinOn();   // v33.40 : 갤럭시 설정 메뉴 느낌 — 진행 중 → 검수 시작 → 사진 보기 → 설정 → 연습 모드 → 사용방법 → 검수 과정 → 로그아웃
        body = `<div class="q1n"><div class="q1n-h"><h1>조립 검수</h1><p>${esc(S.me.name || '')} · ${esc(APP_VER)}${q1Call('version') ? ' · 앱 ' + esc(q1Call('version')) : ''}</p></div>
          ${Q1UPD ? `<div class="q1-upd"><div><b>새 버전 ${esc(Q1UPD)}</b><span>더 좋아진 앱으로 업데이트하세요</span></div><button type="button" data-q1="update">업데이트</button></div>` : ''}${QN ? `<div class="q1-chip warn"><span>폰에 보관 중인 검수 ${QN}건</span><b>연결되면 자동 전송</b></div>` : ''}
          ${SV ? `<div class="q1n-prog"><div><b>진행 중인 검수</b><span>주문 ${esc(SV.order)} · ${{ doc: '① 주문서 확인', cmos: '② CMOS 사양체크', cmp: '비교 확인' }[SV.step] || ''} 단계</span></div><button type="button" data-q1="resume">이어서 하기</button></div>` : ''}
          ${L && L.order ? `<div class="q1-chip ${L.result === 'ok' ? 'ok' : L.result === 'skip' ? 'un' : 'bad'}"><span>방금 검수 · ${esc(L.order)}</span><b>${L.result === 'ok' ? '✓ 일치' : L.result === 'skip' ? '? 미확인 진행' : '✕ 다름 확인 후 진행'} · 본체 ${L.shots || 0}장</b></div>` : ''}
          <button type="button" class="q1n-go" data-q1="go">▶ 검수 시작</button>
          <div class="q1n-g">
            <button type="button" class="q1n-r" data-q1="gal"><i style="background:#34b36b">📷</i><b>조립검수 사진 보기</b><u>›</u></button>
            <button type="button" class="q1n-r" data-q1="settings"><i style="background:#8a63e8">⚙</i><b>설정<small>사양 확인 카드 · 최종 사양 보기</small></b><u>›</u></button>
            ${q1PracOn() ? `<button type="button" class="q1n-r" data-q1="prac"><i style="background:#f0a020">🧪</i><b>연습 모드<small>사용 매뉴얼 · 직접 체험해 보기</small></b><u>›</u></button>` : ''}
            <button type="button" class="q1n-r" data-q1="intro"><i style="background:#2fa6d9">?</i><b>사용방법</b><u>›</u></button>
          </div>
          <div class="q1n-l">검수 과정</div>
          <div class="q1n-f"><div><i>1</i>주문서 사양 확인</div><div><i>2</i>CMOS 화면 확인<span class="q1n-w">불일치 시 진행 불가 · 점검 요망</span></div><div><i>3</i>본체 촬영</div><div class="opt"><i>4</i>최종 사양 확인 보기<em>${fin ? '옵션 · 켜짐' : '옵션 · 꺼짐'}</em></div></div>
          <div class="q1n-g q1n-x"><button type="button" class="q1n-r out" data-q1="logout"><i style="background:#e5484d">⏻</i><b>로그아웃</b></button></div></div>`;
      } else if (Q.step === 'cmp') {
        const ks = Object.keys(Q.E), allOk = ks.every(k => Q.cm[k] === 'ok'), t = Q.tags || {}, warn = allOk && ks.some(k => Q.w[k] && Q.w[k].st === 'diff');
        body = `<div class="q1-title"><b>주문서 사양 ↔ CMOS 비교</b><span>주문 ${esc(Q.order)}</span></div>
          <div class="q1-verdict ${warn ? 'warn' : allOk ? 'ok' : 'bad'}">${warn ? '⚠ 용량은 모두 맞음 · 확인 필요 항목 있음' : allOk ? '✓ 사양 모두 일치' : '✕ 확인이 필요한 항목이 있습니다'}</div>
          ${t.os || t.st ? `<div class="q1-ord">${t.os ? '<span class="q1-tag">OS 설치</span>' : ''}${t.st ? '<span class="q1-tag">안정화</span>' : ''}</div>` : ''}
          ${ks.map(k => { const x = Q.items[k] || {}, it = x.it || {}, s = Q.cm[k];
            const wd = s === 'ok' && Q.w[k] && Q.w[k].st === 'diff', rs = s === 'bad' ? 'bad' : s !== 'ok' ? 'wait' : wd ? 'warn' : 'ok';
            return `<div class="q1-row r${rs}"><div class="q1-vh"><b>${Q1_CAT[k]}</b>${it.chg ? `<em class="q1-chg ${/^추가/.test(it.chg) ? 'add' : ''}">${/^추가/.test(it.chg) ? '추가' : '변경'}</em>` : ''}<span class="q1-res ${rs}">${{ ok: '✓ 일치', warn: '⚠ 확인 필요', bad: '✕ 불일치', wait: '? 못 찾음' }[rs]}</span></div>
              <div class="q1-vb"><div class="sd"><small>주문서 사양</small><b>${esc(q1ExpLabel(k, Q.E))}</b></div><i>${rs === 'bad' ? '≠' : rs === 'wait' ? '?' : '='}</i><div class="sd cm ${rs}"><small>CMOS</small><b>${s === 'ok' ? esc(q1ExpLabel(k, Q.E)) : s === 'bad' ? esc(Q.bad[k].seen) : '못 찾음'}</b></div></div>
              ${s === 'ok' && (k === 'ssd' || k === 'hdd') && Q.E2[k + 'Br'] && Q.E2[k + 'Br'].some(Boolean) ? `<div class="q1-vs2 ${Q.w[k] && Q.w[k].st === 'diff' ? 'wd' : ''}">용량 ✓ 맞음 · ${!Q.w[k] || !Q.w[k].st ? '제조사 표시 없음' : Q.w[k].st === 'ok' ? '제조사 ✓ ' + esc(Q.E2[k + 'Br'].filter(Boolean).join('+')) : '제조사 ⚠ 확인 필요 (주문서 사양 ' + esc(Q.E2[k + 'Br'].filter(Boolean).join('+')) + ' · 화면 ' + esc(Q.w[k].seen) + ')'}</div>` : ''}
              ${s === 'ok' && k === 'mem' && Q.w.mem && Q.w.mem.st ? `<div class="q1-vs2 ${Q.w.mem.st === 'diff' ? 'wd' : ''}">${Q.w.mem.st === 'diff' ? '개수 ⚠ 확인 필요 (주문서 사양 ' + (Q.E2.memN || 1) + '개 · 화면 ' + esc(Q.w.mem.seen) + ')' : '개수 ✓ ' + (Q.E2.memN || 1) + '개'}</div>` : ''}
              <div class="q1-pn"><span>${esc(it.code || '—')}</span> · ${it.n || 1}개 · ${esc(q1Full(it) || '—')}${x.reg === false ? ' <em class="q1-unreg">미등록 코드</em>' : ''}${x.sheet ? ' <em class="q1-unreg">전체 사진에서 반영</em>' : ''}</div>
              ${(x.extra || []).map(e => `<div class="q1-pn">+ <span>${esc(e.code || '')}</span> · ${e.n || 1}개 · ${esc(q1Full(e))}</div>`).join('')}</div>`; }).join('')}
          <div class="q1-bar"><div class="q1-acts three">${btn('redoc', '주문서 다시')}${btn('recm', 'CMOS 다시')}${btn('confirm', warn ? '확인 후 확정' : allOk ? '확정' : '불일치로 확정', allOk ? 'primary' : 'danger')}</div></div>`;
      }
      if (Q.step === 'start') { q1UpdCheck(); q1Flush(); setTimeout(() => q1Intro(), 300); }
      $('#main').innerHTML = `<div class="q1 q1-${Q.step}">${Q.step === 'start' ? '' : steps}${Q.msg ? `<div class="q1-msg">${esc(Q.msg)}</div>` : ''}${body}</div>`;
    }
    $$('[data-q1]').forEach(b => b.onclick = async ev => {
      ev.stopPropagation();
      const a = b.dataset.q1; Q.msg = '';
      if (a === 'gal') { q1Gallery(); return; }
      if (a === 'settings') { q1Settings(); return; }
      if (a === 'cz') { q1Call('czOpen', Q.czLast || ''); return; }   // v35.63 : 방금 마감한 주문 → 컴퓨존 사진 업로드 (앱 안)
      if (a === 'czx') { Q.czLast = ''; const r = $('.q1czr'); if (r) r.remove(); return; }
      if (a === 'resx') { q1Unsave(); Q.v2res = ''; const r = $('.q1v2r'); if (r) r.remove(); return; }   // v33.50 : 이어서 하기 지우기
      if (a === 'v2set') { q1V2Set(); return; }
      if (a === 'docagain') { q1DocAgain(Q, true); return; }   // v36.77 : 사진 단계 → 주문서부터 다시 (CMOS 대조 전 · 기록 없음)
      if (a === 'zr') { q1ZoomTo(Q, +b.dataset.v); return; }
      if (a === 'ratio') { const o = $('.q1rtp'); if (o) { o.remove(); return; } const v = q1Rt(), d = document.createElement('div'); d.className = 'q1rtp'; d.innerHTML = Object.keys(Q1_RT).map(k => `<button type="button" data-q1="rt" data-v="${k}" class="${k === v ? 'on' : ''}">${Q1_RT[k]}</button>`).join(''); d.querySelectorAll('button').forEach(x => x.onclick = e => { e.stopPropagation(); q1RtSet(Q, x.dataset.v); }); (b.closest('.q1c') || document.body).appendChild(d); setTimeout(() => { if (d.isConnected) d.remove(); }, 4000); return; }   // v36.67 : 화면비 고르기는 4초 뒤 저절로 닫힘
      if (a === 'torch') { Q.torch = !Q.torch; q1Call('torch', Q.torch); b.classList.toggle('on', Q.torch); return; }
      if (a === 'spec') { if (!Q.order || Q.asking) return; Q.asking = true; q1Call('pause', true); await q1Ask(q1V2Card(Q).replace('class="q1v2c"', 'class="q1v2c q1v2only"'), '닫기', false, '', 1); Q.asking = false; if (S.q1 === Q) q1Call('pause', false); return; }   // v33.48 : 언제든 사양표 보기
      if (a === 'cardm') { try { localStorage.setItem('q1card', b.dataset.v); } catch (e) { } return renderQc1(); }   // v33.39
      if (a === 'intro') { q1Intro(true); return; }
      if (a === 'logout') { q1Cam(false); Q.camMode = null; logout(); return; }   // v33.37 : 셔터 옆 마지막 사진 미리보기
      if (a === 'zoom') { Q.zi = ((Q.zi || 0) + 1) % 3; Q.zf = [0, 0.25, 0.5][Q.zi]; q1Call('zoom', Q.zf); b.innerHTML = `<span class="q1rl">${['1x', '1.5x', '2x'][Q.zi]}</span>`; return; }
      if (a === 'shut') {   // 가운데 셔터 = 단계별 할 일
        if (Q.step === 'doc') { const x = $(`[data-q1="${Q.ph === 'read' ? 'docnext' : 'docshot'}"]`); if (x) return x.click(); if (Q.ph === 'read') { if (Q.practice) return q1PracCard(Q); const part = !q1DocDone(Q) && q1DocPart(Q); if (!q1DocDone(Q) && !part) { Q.msg = !Q.order ? '주문번호를 먼저 비춰 주세요' : q1G(Q) ? '주문번호를 먼저 읽어 주세요' : '주문서를 조금 더 비춰 주세요'; return q1Paint(); } if (Q.toFit) { clearTimeout(Q.toFit); Q.toFit = null; } if (part && (Q.endN || 0) >= 1 && !Q.nobAsked && !Q.gen && !Q.practice) { q1NobAsk(Q, true); return; }   /* v36.78 : 주문서 끝까지 봤는데 없는 부품 → 미구매인지 먼저 (미구매면 바로 다음) */ if (part) { Q.miss = q1DocMiss(Q); q1Log('doc-part', Q.order + ' 못 읽음 ' + Q.miss.join(',') + ' · ' + q1SpecStr(Q)); } else Q.miss = null; if (!part && !q1DocShown(Q)) return;   /* v36.77 : 주문번호 + 5초 = [다음] 열림 · 못 읽은 부품은 CMOS 사진에서 물음 */ if (Q.gen) return q1GenGo(Q); if (Q.fix) return q1FixDone(Q); return q1GoFit(Q); } if (Q.busyShot) return; Q.busyShot = true; q1Call('pause', true); q1Flash(); q1Call('shot', true, q1Tag('전표', Q)); return; }
        if (Q.step === 'cmos' && Q.ph === 'guide') return;
        if (Q.step === 'cmos') {   // v32.82 : 수동 촬영 — 전부 읽혔으면 마지막 1장, 일부만이면 지금 화면 1장 먼저
          if (Q.busyShot || Q.asking) return; if (Q.practice) return q1PracCmEnd(Q);
          if (Q1V2) { Q.busyShot = true; const st = Q.shotT = Date.now(); q1Call('pause', true); q1Flash(); setTimeout(() => { if (S.q1 === Q && Q.busyShot && Q.shotT === st && Q.step === 'cmos') { Q.busyShot = false; q1Call('pause', false); q1Log('cm-noshot', Q.order + ' 10초 응답 없음'); q1Cheer('사진이 안 찍혔어요 · 다시 눌러 주세요', true, true); q1Paint(); } }, 10000); return q1Call('shot', true, q1TagCm(Q)); }   // v36.66 : 조립QC — 셔터 = CMOS 사진 1장 → 그 사진으로 대조 · 10초 안에 사진이 안 오면(앱을 내렸다 올림 등) 셔터를 다시 살림
          const nk = q1CmNew(Q);
          if (q1CmShownAll(Q)) { Q.autoShot = false; Q.ready = false; return q1CmShoot(); }
          if (nk.length && (Q.cshots || 0) < 1) { Q.partial = nk; nk.forEach(k => (Q.shotK = Q.shotK || {})[k] = 1); Q.ready = false; Q.busyShot = true; q1Call('pause', true); q1Flash(); return q1Call('shot', true, q1TagCm(Q)); }
          Q.msg = nk.length ? '남은 항목이 안 읽혔어요 · 화면을 넘겨 확인하거나 [오류 보내기]' : '읽힌 항목이 없어요 · 사양 글자에 한 뼘 거리로 가까이 대 주세요'; return q1Paint(); }
        if (Q.step === 'free' && Q.practice) { if (Q.busyShot) return; Q.busyShot = true; q1Call('pause', true); q1Flash(); q1Call('shot', false, '연습CM'); return; }   // v36.77 : 연습 = 실제와 같은 CMOS 사진 대조 (저장 안 함)
        if (Q.step === 'free') { Q.pend = (Q.pend || 0) + 1; Q.pendT = Date.now(); q1Flash(); q1Call('shot', true, q1FreeTag(Q)); return; }   // v36.77 : 처리 중인 사진 수 (그동안 마감 막음)
        return;
      }
      if (a === 'intro') return q1Intro(true);
      if (a === 'update') { if (q1NeedRe()) return q1Reinstall(); if (IS_QC) q1QcDlUrl().then(u => q1Call('openUrl', u)); else q1Call('openUrl', Q1_APK); return; }
      if (a === 'menu') { const m = document.createElement('div'); m.className = 'q1-menu'; m.innerHTML = `<div><div class="nm">${esc(S.me.name)}</div><div class="sub">조립 검수 · ${esc(APP_VER)}${q1Call('version') ? ' · 앱 ' + esc(q1Call('version')) : ''}</div><div class="q1-acts one" style="margin-bottom:8px"><button type="button" data-m="gal">조립검수 사진 보기</button></div><div class="q1-acts one" style="margin-bottom:8px"><button type="button" data-m="intro">사용법 다시 보기</button></div><div class="q1-acts"><button type="button" data-m="x">닫기</button><button type="button" class="danger" data-m="out">로그아웃</button></div></div>`; document.body.appendChild(m); m.onclick = e2 => { const k = e2.target.dataset && e2.target.dataset.m; if (e2.target === m || k === 'x') m.remove(); if (k === 'gal') { m.remove(); q1Gallery(); } if (k === 'intro') { m.remove(); q1Intro(true); } if (k === 'out') { m.remove(); q1Cam(false); Q.camMode = null; logout(); } }; return; }
      if (a === 'prac') { q1Manual(); return; }
      if (a === 'pracOld') { q1Snd('pop'); q1Unsave(); Q.practice = true; Q.step = 'doc'; Q.ph = 'read'; Q.t0 = Date.now(); Q.pracDone = 0; Q.pracOk = 0; api('qc', { op: 'prac1stat' }).then(r => { Q.pracN = r && r.n; q1Paint(); }).catch(() => {}); return renderQc1(); }
      if (a === 'go') { q1Snd('pop'); q1Unsave(); Q.step = 'doc'; Q.ph = 'read'; Q.t0 = Date.now(); Q.tDoc = 0; Q.slowLogged = 0; return renderQc1(); }
      if (a === 'resume') { const SV = q1Saved(); Q.v2res = ''; if (!SV) return renderQc1(); q1Snd('pop'); Q1SAVE.forEach(k => { if (SV[k] !== undefined) Q[k] = SV[k]; }); if (Q.step === 'doc' && Q.ph === 'fit') Q.ph = 'read'; Q.items = Q.items || {}; Q.cm = Q.cm || {}; Q.bad = Q.bad || {}; Q.w = Q.w || {}; Q.cov = Q.cov || {}; Q.E2 = Q.E2 || {}; Q.msg = '이어서 합니다 · 주문 ' + Q.order; return renderQc1(); }
      if (a === 'docback') { Q.ph = 'read'; Q.fitC = null; return renderQc1(); }
      if (a === 'cmgo') { q1Snd('pop'); Q.ph = 'fit'; Q.fitC = 0; Q.retryN = 0; Q.ready = false; Q.pgC = 0; q1CdClear(Q); Q.tCm = Date.now(); return renderQc1(); }
      if (a === 'cmfix') { const k = Object.keys(Q.E).find(x => Q.cm[x] === 'bad' && x !== 'hddX' && Q.items[x]); if (!k) { Q.msg = '다시 읽을 항목이 없습니다'; return q1Paint(); }   // v33.60 : 손에 든 주문서가 CMOS 와 같음 → 앱이 주문서를 잘못 읽음 · 그 줄만 다시
        q1Log('docfix', Q.order + ' ' + k + ' 주문서(앱) ' + q1ExpLabel(k, Q.E) + ' / CMOS ' + ((Q.bad[k] || {}).seen || '') + ' | ' + String(q1Full(Q.items[k].it) || '').slice(0, 80));
        const keep = {}; Object.keys(Q.cm).forEach(x => { if (Q.cm[x] === 'ok') keep[x] = 'ok'; });
        Q.fix = { k, keep, old: Q.items[k] }; delete Q.items[k]; if (Q.cand) delete Q.cand[k]; if (Q.vis) { delete Q.vis[k]; delete Q.vis['@' + k]; }
        Q.step = 'doc'; Q.ph = 'read'; Q.tDone = 0; Q.allCheer = 0; Q.tShownAt = 0; Q.autoOff = 0; Q.badHide = ''; Q.msg = (Q1_CAT[k] || k) + ' 줄만 다시 비춰 주세요 · 다 읽으면 CMOS로 바로 돌아가요'; return renderQc1(); }
      if (a === 'fixx') return q1FixDone(Q, 1);
      if (a === 'cmreset') { if (Q.vis) Object.keys(Q.vis).forEach(k => { if (k[0] === '@') delete Q.vis[k]; }); Q.ready = false; Q.cm = {}; Q.bad = {}; Q.w = {}; Q.cov = {}; Q.skipK = null; Q.unT0 = 0; Q.badAt = 0; Q.cshots = 0; Q.cheered = 0; Q.fitC = 0; return renderQc1(); }
      if (a === 'docreset') { if (Q.autoT) { clearTimeout(Q.autoT); Q.autoT = 0; } Q.autoOff = 0; q1Unsave(); Q.vis = {}; Q.mixS = null; Q.mixC = null; Q.mixShown = 0; Q.allCheer = 0; Q.tShownAt = 0; Q.order = ''; Q.ordC = null; Q.items = {}; Q.cand = {}; Q.mb = null; Q.vga = null; Q.mbSee = null; Q.vgaSee = null; Q.docL = null; Q.tags = null; Q.gone = null; Q.markN = 0; Q.tDone = 0; Q.bk = null; Q.set = null; Q.nob = null; Q.man = null; Q.endN = 0; Q.endT = 0; Q.nobAsked = 0; Q.seenC = null; Q.lastNew = 0; Q.noted = {}; Q.t0 = Date.now(); return renderQc1(); }
      if (a === 'docnext' && Q.practice) { if (Q.toFit) { clearTimeout(Q.toFit); Q.toFit = null; } return q1PracCard(Q); }
      if (a === 'docnext') { const part = !q1DocDone(Q) && q1DocPart(Q); if (!q1DocDone(Q) && !part) { Q.msg = !Q.order ? '주문번호를 먼저 비춰 주세요' : q1G(Q) ? '주문번호를 먼저 읽어 주세요' : '주문서를 조금 더 비춰 주세요'; return q1Paint(); } if (Q.toFit) { clearTimeout(Q.toFit); Q.toFit = null; } if (part && (Q.endN || 0) >= 1 && !Q.nobAsked && !Q.gen && !Q.practice) { q1NobAsk(Q, true); return; }   /* v36.78 : 주문서 끝까지 봤는데 없는 부품 → 미구매인지 먼저 (미구매면 바로 다음) */ if (part) { Q.miss = q1DocMiss(Q); q1Log('doc-part', Q.order + ' 못 읽음 ' + Q.miss.join(',') + ' · ' + q1SpecStr(Q)); } else Q.miss = null; if (!part && !q1DocShown(Q)) return;   /* v36.77 : 주문번호 + 5초 = [다음] 열림 · 못 읽은 부품은 CMOS 사진에서 물음 */ if (Q.gen) return q1GenGo(Q); if (Q.fix) return q1FixDone(Q); return q1GoFit(Q); }
      if (a === 'docshot') { if (Q.busyShot) return; Q.busyShot = true; q1Call('pause', true); q1Flash(); q1Call('shot', true, q1Tag('전표', Q)); return; }
      if (a === 'cmnext') { Q.ph = 'fit'; Q.fitC = null; return renderQc1(); }
      if (a === 'cmshot') { Q.autoShot = false; return q1CmShoot(); }
      if (a === 'cmok') { const ks = Object.keys(Q.E).filter(k => Q.cm[k] === 'bad'); if (!ks.length || Q.busyShot || Date.now() - (Q.badAt || 0) < 1000) return;   // v35.66 : 다름 확인 후 진행 — 한 번 누르면 기록 · 담당 매니저 알림
        q1CmReport(Q, ks); q1Log('diff-go', Q.order + ' ' + ks.map(k => k + ':' + q1ExpLabel(k, Q.E) + '≠' + ((Q.bad[k] || {}).seen || '')).join(' ')); return q1CmShoot(true); }
      if (a === 'cmskip') { const st = q1UnSk(Q); if (!st.length || Q.busyShot) return; Q.skipK = st;   // v35.66 : 저장장치 못 찾음 — 미확인 진행 (알림 없음)
        q1Log('unread', Q.order + ' ' + st.join(',') + ' 보드 ' + (Q.vendor || (Q.mb || {}).br || '?')); return q1CmShoot(true); }
      if (a === 'cmerr') { const ks = Object.keys(Q.E).filter(k => Q.cm[k] !== 'ok'); if (!ks.length) { Q.msg = '모두 일치했습니다 · 보낼 오류가 없습니다'; return q1Paint(); }   // v33.36 : 불일치는 잠김 — 앱이 잘못 읽은 경우만 오류 보내고 진행
        q1Call('pause', true); Q.asking = true;
        const stop = q1BadMode() === 'stop';   // v33.43 : 조립QC 설정 '진행 불가' = 오류만 보내고 이 단계에 머묾
        const yes = await q1Ask(`<b class="t">${stop ? '오류를 보낼까요?' : '오류를 보내고 진행할까요?'}</b>${ks.map(k => `<p>${Q1_CAT[k]} — 주문서 ${esc(q1ExpLabel(k, Q.E))} · 화면 ${Q.cm[k] === 'bad' ? esc(Q.bad[k].seen) : '못 찾음'}</p>`).join('')}<small>${stop ? '<b>진행 불가 (점검 요망)</b> 설정입니다. 오류를 보내도 다음 단계로 넘어가지 않습니다. 부품을 점검한 뒤 [다시 읽기]로 맞춰 주세요 · 담당 매니저에게 확인 알림이 갑니다.' : '실제 사양이 다르면 부품을 다시 확인하세요. 앱이 잘못 읽은 것이면 보내고 진행하세요 · <b>불일치로 기록</b>되고 담당 매니저에게 확인 알림이 갑니다.'}</small>`, stop ? '오류 보내기' : '오류 보내고 진행', true, '다시 확인');
        Q.asking = false; if (!yes) { q1Call('pause', false); return; } q1CmReport(Q, ks);
        if (stop) { Q.msg = '오류를 보냈습니다 · 점검 후 [다시 읽기]로 맞춰 주세요'; q1Call('pause', false); return q1Paint(); }
        return q1CmShoot(true); }
      if (a === 'tocmp') { Q.step = 'cmp'; return renderQc1(); }
      if (a === 'redoc') { q1Unsave(); Q.vis = {}; Q.allCheer = 0; Q.tShownAt = 0; Q.bodyN = 0; Q.bodyI = 1; Q.varDone = null; Q.step = 'doc'; Q.ph = 'read'; Q.order = ''; Q.ordC = null; Q.items = {}; Q.cand = {}; Q.mb = null; Q.vga = null; Q.mbSee = null; Q.vgaSee = null; Q.docL = null; Q.tags = null; Q.gone = null; Q.goneC = null; Q.markN = 0; Q.tDone = 0; Q.bk = null; Q.set = null; Q.nob = null; Q.man = null; Q.endN = 0; Q.endT = 0; Q.nobAsked = 0; Q.seenC = null; Q.lastNew = 0; Q.chgOk = null; Q.noted = {}; return renderQc1(); }
      if (a === 'recm') { if (Q.vis) Object.keys(Q.vis).forEach(k => { if (k[0] === '@') delete Q.vis[k]; }); Q.step = 'cmos'; Q.ph = 'read'; Q.cm = {}; Q.bad = {}; Q.w = {}; Q.cov = {}; Q.skipK = null; Q.unT0 = 0; Q.badAt = 0; Q.cshots = 0; return renderQc1(); }
      if (a === 'confirm') return q1Finish();
      if (a === 'freeshot') { q1Flash(); q1Call('shot', true, q1FreeTag(Q)); return; }
      if (a === 'close') {   // v33.36 : 변경 · 추가 · 빠짐이 있는 주문은 마감 때 최종 리스트를 한 번 보여줌
        const rows = q1ChgRows(Q), last = !(q1More(Q));
        if (rows.length && last && !Q.practice && q1FinOn()) { const yes = await q1Ask(`<b class="t">최종 사양 확인</b><small>주문 ${esc(Q.order || '')}${(Q.bodyN || 1) > 1 ? ' · 본체 ' + Q.bodyN + '대 · 1대 기준' : ''}</small><div class="q1fin">${rows.join('')}</div><small>변경 부품이 다 장착됐나요?</small>`, '마감', false, '돌아가기'); if (!yes) return; }
        return q1Close(); }
    });
  }
  // v32.52 : 1차 검수 불일치 알림 — 조립자 담당 매니저에게만 · 10초 안에 · 알림음 · 무엇이 안 맞는지 표로
  let q1AlBusy = false, q1AlOpen = false, q1AlSnooze = 0, q1AlTitle = null;
  async function q1AlertPoll() {
    if (q1AlBusy || q1AlOpen || APPCAM || !S.me || !S.token || S.me.role === '일반' || S.pv || S.mpv || document.querySelector('.modal-bg')) return;
    if (Date.now() - q1AlSnooze < 10 * 60000) return;
    q1AlBusy = true; const tk = S.token;
    try { const r = await api('qc', { op: 'alerts1' }); if (tk === S.token && (r.rows || []).length) q1AlertShow(r.rows); } catch (e) { } finally { q1AlBusy = false; }
  }
  function q1AlBeep() {   // 띵-띵-띵 두 번 (브라우저가 막으면 조용히 넘어감)
    try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const ac = q1AlBeep.ac || (q1AlBeep.ac = new C()); if (ac.state === 'suspended') ac.resume();
      [0, 0.18, 0.36, 0.9, 1.08, 1.26].forEach((t, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = [880, 1175, 1568][i % 3];
        const t0 = ac.currentTime + t; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16); o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + 0.18); });
    } catch (e) { }
  }
  let q1AlT0 = '';
  function q1AlTitleOn(on) { if (on) { if (q1AlTitle) return; q1AlT0 = document.title; let f = 0; q1AlTitle = setInterval(() => { document.title = (f = !f) ? '⚠ 1차 검수 불일치' : q1AlT0; }, 900); }
    else if (q1AlTitle) { clearInterval(q1AlTitle); document.title = q1AlT0; q1AlTitle = null; } }
  function q1AlertShow(rows) {
    q1AlOpen = true; q1AlBeep(); q1AlTitleOn(true);
    const ST = { bad: '다름', wait: '못 찾음', diff: '확인 필요' };
    const lines = x => { const E = x.expect || {}, SN = x.seen || {}, M = SN.meta || {}, chg = (M.tags && M.tags.chg) || [], C = E.codes || {};
      return Object.keys(SN).filter(k => k !== 'meta' && SN[k] && SN[k].st !== 'ok').map(k => {
        const base = k === 'hddX' ? 'hdd' : k, ch = chg.includes(base);
        let exp = q1ExpLabel(k, E) || '?'; if (k === 'mem' && C.mem && C.mem.n > 1) exp += ' (' + C.mem.n + '개)';
        const why = k === 'hddX' ? 'HDD가 빠져야 하는데 장착되어 있음'
          : ch ? '사양변경 미반영 의심 — 변경 전 부품이 장착됐을 수 있음'
          : k === 'mem' ? '메모리 용량·개수 확인 (테스트 메모리 · 누락 의심)'
          : SN[k].st === 'wait' ? 'CMOS 화면에서 못 찾음 — 인식 문제일 수도 있음' : '주문서 사양과 다른 부품 장착 의심';
        return { cat: (Q1_CAT[base] || base) + (ch ? ' <em>사양변경</em>' : ''), exp, got: SN[k].seen || '못 찾음', st: ST[SN[k].st] || SN[k].st, why }; }); };
    const card = x => { const L = lines(x), M = (x.seen && x.seen.meta) || {};
      return `<div class="q1al-r"><div class="q1al-h"><span class="q1al-o">주문 <b>${esc(x.order)}</b></span><span class="q1al-t">${esc(String(x.at || '').replace('T', ' ').slice(5, 16))}</span></div>
        <div class="q1al-w">조립 <b>${esc(x.who || '미확인')}</b>${x.grp ? ' · ' + esc(x.grp) : ''} &nbsp;·&nbsp; 검수 <b>${esc(x.by || '')}</b></div>
        <table class="q1al-tb"><thead><tr><th>부품</th><th>주문서 사양</th><th>CMOS 화면</th></tr></thead><tbody>${L.map(l => `<tr><td>${l.cat}</td><td class="e">${esc(l.exp)}</td><td class="g">${esc(l.got)} <i>${esc(l.st)}</i></td></tr><tr class="why"><td colspan="3">→ ${esc(l.why)}</td></tr>`).join('') || '<tr><td colspan="3">상세 내용 없음</td></tr>'}</tbody></table>
        ${(M.man || []).length ? `<div class="q1al-n">※ 검수자가 주문서 인식 오류를 보고한 부품: ${esc(M.man.map(k => Q1_CAT[k] || k).join(', '))}</div>` : ''}
        <button class="q1al-ok" data-ack="${esc(String(x.id))}">확인했습니다</button></div>`; };
    modal(`<div class="q1al-top"><span class="q1al-ic">⚠</span><div><b>1차 검수 불일치로 진행됨</b><small>${rows.length}건 · 검수자가 [불일치 진행]을 눌렀습니다 · 확인을 눌러야 사라집니다</small></div></div><div class="q1al">${rows.map(card).join('')}</div><div class="acts"><button data-n>나중에 (10분)</button></div>`, (bg, close) => {
      bg._lock = true; bg.classList.add('q1al-bg');
      const done = () => { close(); q1AlOpen = false; q1AlTitleOn(false); };
      $('[data-n]', bg).onclick = () => { done(); q1AlSnooze = Date.now(); };
      $$('[data-ack]', bg).forEach(b => b.onclick = async () => { b.disabled = true;
        try { await api('qc', { op: 'ack1', id: +b.dataset.ack }); b.closest('.q1al-r').remove(); if (!$('.q1al-r', bg)) { done(); toast('불일치 알림을 모두 확인했습니다'); } }
        catch (e) { toast(e.message, true); b.disabled = false; } });
    });
  }
  setInterval(() => q1AlertPoll(), 10000);
  window.addEventListener('focus', () => q1AlertPoll());
  setTimeout(() => q1AlertPoll(), 3000);
  const canQcr = () => !!(S.me && (isManager() || isRO()));
  async function renderQcr(reload) {
    const main = $('#main'), F = S.qf = Object.assign({ from: S.today, to: S.today, grp: '', who: '', by: '', no: '', tab: 'done', data: null, queryMode: '당일' }, S.qf || {});
    if (!F.data || reload) {
      main.innerHTML = admHead('검수 내역', 'qcr') + '<div class="pgb"><div class="card muted" style="padding:30px">불러오는 중…</div></div>';
      try { F.data = await api('qc', { op: 'detail', from: F.from, to: F.to }); } catch (e) { main.innerHTML = admHead('검수 내역', 'qcr') + `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
      if (S.view !== 'qcr') return;
    }
    const Rw = (F.data.rows || []).map(x => ({ d: x[0], name: x[1], g: x[2], o: x[3], by: x[4] || '', at: x[5] || '' }));
    const fno = F.no.replace(/\D/g, '');
    const L = Rw.filter(r => (!F.grp || F.grp.split(',').includes(r.g)) && (!F.who || r.name === F.who) && (!F.by || r.by === F.by) && (!fno || r.o.includes(fno)));
    const done = L.filter(r => r.by).length, pc = L.length ? Math.round(done / L.length * 100) : 0, pp = (c, n) => n ? Math.round(c / n * 100) : 0;
    const LG = Rw.filter(r => (!F.who || r.name === F.who) && (!F.by || r.by === F.by) && (!fno || r.o.includes(fno)));   // 그룹 카드는 그룹 조건 빼고
    const ST = F.data.staff || {}, GS = [...new Set(LG.map(r => r.g).concat(Object.keys(ST)).filter(Boolean))].sort((a, b) => C.GROUP_LIST.indexOf(a) - C.GROUP_LIST.indexOf(b)).map(g => { const x = LG.filter(r => r.g === g); return { g, n: x.length, c: x.filter(r => r.by).length, ppl: new Set(x.map(r => r.name)).size, st: ST[g] || 0 }; });
    const LB = Rw.filter(r => r.by && (!F.grp || F.grp.split(',').includes(r.g)) && (!F.who || r.name === F.who) && (!fno || r.o.includes(fno)));
    const BS = Object.values(LB.reduce((m, r) => { const x = m[r.by] = m[r.by] || { name: r.by, n: 0, p: {} }; x.n++; x.p[r.name] = 1; return m; }, {})).sort((a, b) => b.n - a.n);
    const names = [...new Set(Rw.map(r => r.name))].sort((a, b) => a.localeCompare(b, 'ko')), bys = [...new Set(Rw.map(r => r.by).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
    const range = d => { const t = S.today; if (d === 'w') { const x = new Date(t + 'T00:00:00'), k = (x.getDay() + 6) % 7; return [C.addDays(t, -k), t]; } if (d === 'p') { const p = curPeriod(); return p ? [p.start, t] : [t, t]; } return [C.addDays(t, d), C.addDays(t, d)]; };
    const tile = (l, v, cls, sub) => `<div class="mft ${cls || ''}"><span>${l}</span><b>${v}</b>${sub ? `<em>${sub}</em>` : ''}</div>`;
    const mdl = d => dLabel(d);
    // v30.93 : 위 4칸 = 메뉴 버튼 · 누른 칸에 맞는 내용만 아래에
    const tab = F.tab = F.tab || 'done';
    const L0 = Rw.filter(r => (!F.grp || F.grp.split(',').includes(r.g)) && (!F.who || r.name === F.who) && (!fno || r.o.includes(fno))), T0 = { n: L0.length, c: L0.filter(r => r.by).length };   // 위 4칸은 검수자 조건 빼고
    const listT = (rows, empty) => `<table class="list mft2"><thead><tr><th class="num">No</th><th>조립일</th><th>그룹</th><th>조립자</th><th>주문번호</th><th>2차 검수자</th><th>검수 시간</th></tr></thead><tbody>${rows.length ? rows.slice(0, 1500).map((r, i) => `<tr><td class="num">${i + 1}</td><td>${esc(mdl(r.d))}</td><td>${gdot(r.g)}</td><td><b>${esc(r.name)}</b></td><td><b class="${r.by ? 'qc2t' : ''}">${esc(r.o)}</b></td><td>${r.by ? `<span class="qc2t">✓ ${esc(r.by)}</span>` : '<span class="muted">본인 검수</span>'}</td><td class="muted">${esc(String(r.at).slice(5, 16))}</td></tr>`).join('') + (rows.length > 1500 ? `<tr><td colspan="7" class="muted">${rows.length - 1500}줄 더 있음 — 기간이나 조건을 좁혀 주세요</td></tr>` : '') : `<tr><td colspan="7" class="muted" style="padding:30px">${empty}</td></tr>`}</tbody></table>`;
    const gix = g => { const i = C.GROUP_LIST.indexOf(g); return i < 0 ? 99 : i; }, srt = rows => rows.slice().sort((a, b) => gix(a.g) - gix(b.g) || a.name.localeCompare(b.name, 'ko') || b.d.localeCompare(a.d) || a.o.localeCompare(b.o));   // v30.95 : 그룹 순 → 이름 순
    let body, head = '';
    if (tab === 'all') { head = `전체 처리 주문 ${L.length}건 <small>그룹 · 이름 순</small>`; body = listT(srt(L), '해당하는 주문이 없습니다'); }
    else if (tab === 'done') { head = `2차 검수한 주문 ${done}건 <small>그룹 · 이름 순</small>`; body = listT(srt(L.filter(r => r.by)), '2차 검수한 주문이 없습니다'); }
    else if (tab === 'grp') {
      const P = {}; L.forEach(r => { const k = r.g + '|' + r.name, x = P[k] = P[k] || { g: r.g, name: r.name, n: 0, c: 0 }; x.n++; if (r.by) x.c++; });
      const gi = g => { const i = C.GROUP_LIST.indexOf(g); return i < 0 ? 99 : i; }, pl = Object.values(P).sort((a, b) => gi(a.g) - gi(b.g) || a.name.localeCompare(b.name, 'ko'));   // v30.94 : 그룹 순 → 이름 순
      head = `그룹별 2차 검수율 <small>그룹을 누르면 그 그룹 조립자만 · 조립자를 누르면 주문 목록</small>`;
      body = `<div class="qa-row qa-in">${GS.map(x => `<button class="qa-c${F.grp.split(',').includes(x.g) ? ' on' : ''}" data-qag="${esc(x.g)}" style="--gc:${gcol(x.g)}"><span class="t">${gdot(x.g)}</span><b>${pp(x.c, x.n)}<small>%</small></b><span class="s">2차 ${x.c} / 처리 ${x.n}건</span><span class="s ppl">👤 입력 ${x.ppl}${x.st ? ' / ' + x.st : ''}명</span><i class="bar"><u style="width:${pp(x.c, x.n)}%"></u></i></button>`).join('')}</div>
        <table class="list mft2"><thead><tr><th>그룹</th><th>조립자</th><th class="num">처리 주문</th><th class="num">2차 검수</th><th class="num">2차 검수율</th></tr></thead><tbody>${pl.length ? pl.map(x => `<tr class="click" data-qw="${esc(x.name)}"><td>${gdot(x.g)}</td><td><b>${esc(x.name)}</b></td><td class="num">${x.n}</td><td class="num"><b class="${x.c ? 'qc2t' : 'muted'}">${x.c}</b></td><td class="num"><b class="${x.c ? 'qc2t' : 'muted'}">${pp(x.c, x.n)}%</b></td></tr>`).join('') : '<tr><td colspan="5" class="muted" style="padding:30px">해당하는 주문이 없습니다</td></tr>'}</tbody></table>`;
    } else {
      head = `2차 검수자별 <small>누가 몇 건 · 이름을 누르면 그 사람이 검수한 주문</small>`;
      body = `<div class="qa-row qa-in">${BS.map(x => `<button class="qa-c by${F.by === x.name ? ' on' : ''}" data-qab="${esc(x.name)}"><span class="t">${esc(x.name)}</span><b>${x.n}<small>건</small></b><span class="s">조립자 ${Object.keys(x.p).length}명 · 전체의 ${pp(x.n, LB.length)}%</span></button>`).join('') || '<div class="muted" style="padding:20px">2차 검수 기록이 없습니다</div>'}</div>${F.by ? listT(srt(L.filter(r => r.by)), '없음') : ''}`;
    }
    main.innerHTML = admHead('검수 내역', 'qcr', `<span class="muted" style="font-size:13px">1그룹~4그룹 · 업무데이터에 입력한 주문번호 기준 (조립한 날)</span>`) + `<div class="pgb">
      <div class="card mff">
        <div class="r"><b>날짜</b><input type="date" id="qfF" value="${F.from}" max="${S.today}"> ~ <input type="date" id="qfT" value="${F.to}" max="${S.today}">
          <span class="seg">${[[0, '오늘'], [-1, '어제'], ['w', '이번 주'], ['p', '이번 달']].map(([k, t]) => `<button data-rg="${k}" class="${range(k)[0] === F.from && range(k)[1] === F.to ? 'on' : ''}">${t}</button>`).join('')}</span>
          <button class="primary" id="qfGo">검색</button></div>
        <div class="r"><b>조립자</b><select id="qfW"><option value="">전체</option>${names.map(n => `<option ${n === F.who ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
          <b>2차 검수자</b><select id="qfB"><option value="">전체</option>${bys.map(n => `<option ${n === F.by ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
          <b>주문번호</b><input id="qfN" value="${esc(F.no)}" placeholder="일부만 써도 됨" style="width:130px">
          </div>
      </div>
      <div class="qa-tabs">${[['all', '처리 주문', T0.n + '<small>건</small>', '본인 검수 포함'], ['done', '2차 검수', T0.c + '<small>건</small>', '앱으로 추가 검수'], ['grp', '그룹별', pp(T0.c, T0.n) + '<small>%</small>', '처리 주문 대비 2차 검수율'], ['by', '2차 검수자별', BS.length + '<small>명</small>', '누가 몇 건']].map(([k, t, v, s2]) => `<button class="qa-t${tab === k ? ' on' : ''}" data-qt="${k}"><span>${t}</span><b>${v}</b><em>${s2}</em></button>`).join('')}</div>
      <div class="card qa-body" style="padding:0;overflow:auto">
        <div class="mfh"><b class="qa-hd">${head}</b><span style="flex:1"></span>${F.grp || F.who || F.by || fno ? `<button class="sm" id="qfClr">조건 지우기</button>` : ''}<span class="muted">${esc(mdl(F.from))}${F.from !== F.to ? ' ~ ' + esc(mdl(F.to)) : ''}</span></div>
        ${body}</div></div>`;
    const setF = () => { F.who = $('#qfW').value; F.by = $('#qfB').value; F.no = $('#qfN').value; };
    $('#qfGo').onclick = () => { const a = $('#qfF').value, b = $('#qfT').value; if (!a || !b || a > b) return toast('날짜를 확인하세요', true); setF(); F.from = a; F.to = b; renderQcr(true); };
    $$('[data-rg]', main).forEach(b => (b.onclick = () => { const [a, c] = range(b.dataset.rg === 'w' || b.dataset.rg === 'p' ? b.dataset.rg : +b.dataset.rg); setF(); F.from = a; F.to = c; renderQcr(true); }));
    ['#qfW', '#qfB'].forEach(id => $(id).onchange = () => { setF(); renderQcr(); });
    $$('[data-qt]', main).forEach(b => b.onclick = () => { setF(); F.tab = b.dataset.qt; if (F.tab !== 'by') F.by = ''; renderQcr(); });
    if ($('#qfClr')) $('#qfClr').onclick = () => { F.grp = F.who = F.by = F.no = ''; renderQcr(); };
    $$('[data-qag]', main).forEach(b => b.onclick = () => { setF(); F.grp = F.grp === b.dataset.qag ? '' : b.dataset.qag; renderQcr(); });
    $$('[data-qab]', main).forEach(b => b.onclick = () => { setF(); F.by = F.by === b.dataset.qab ? '' : b.dataset.qab; renderQcr(); });
    const n = $('#qfN'); n.onkeydown = e => { if (e.key === 'Enter') { setF(); renderQcr().then(() => { const x = $('#qfN'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }); } }; n.onchange = () => { setF(); renderQcr(); };
    $$('[data-qw]', main).forEach(tr => tr.onclick = () => { setF(); F.who = tr.dataset.qw; F.tab = 'all'; renderQcr(); });
    if (window.CZFilterV4) {
      const gs = [...new Set(Rw.map(r => r.g).filter(Boolean))].sort((a, b) => C.GROUP_LIST.indexOf(a) - C.GROUP_LIST.indexOf(b));
      window.CZFilterV4.mount($('.pgb', main), {
        id: 'qcr', modes: ['당일', '주간', '월간'], mode: F.queryMode || '당일',
        label: F.from === F.to ? F.from : F.from + ' ~ ' + F.to,
        groups: [{ label: '전체 그룹', value: '' }, ...gs.map(g => ({ label: g, value: g }))], selected: F.grp || '',
        todayLabel: '오늘', onToday: () => { F.from = F.to = S.today; F.queryMode = '당일'; renderQcr(true); },
        range: { type: 'date', from: F.from, to: F.to, note: '시작일~종료일 사이에 조립한 주문의 검수 내역을 봅니다.' },
        onStep: step => { const span = Math.round((new Date(F.to) - new Date(F.from)) / 86400000) + 1; const a = C.addDays(F.from, span * step), b = C.addDays(F.to, span * step); if (b > S.today) return toast('미래 날짜는 조회할 수 없습니다', true); setF(); F.from = a; F.to = b; renderQcr(true); },
        onMode: m => { setF(); const [a, b] = m === '주간' ? range('w') : m === '월간' ? range('p') : [S.today, S.today]; F.from = a; F.to = b; F.queryMode = m; renderQcr(true); },
        onRange: (a, b) => { setF(); F.from = a; F.to = b; F.queryMode = '기간 지정'; renderQcr(true); },
        onGroup: g => { setF(); F.grp = window.CZFilterV4.toggle(F.grp, g).join(','); renderQcr(); },
        onSearch: () => { setF(); renderQcr(true); },
        onReset: () => { S.qf = null; renderQcr(true); },
        onDetail: on => { const o = $('.mff', main); if (o) o.classList.toggle('czf-expanded', on); },
        onError: e => toast(e.message, true)
      });
    }
  }
