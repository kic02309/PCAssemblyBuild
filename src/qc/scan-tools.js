  function qcZx() {
    if (window.ZXingWASM) return Promise.resolve();
    return new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = (window.__ZX && window.__ZX.js) || 'https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.7/dist/iife/reader/index.js'; sc.onload = ok; sc.onerror = () => no(new Error('바코드 도구를 불러오지 못했습니다')); document.head.appendChild(sc); });
  }
  async function qcBar(file) {   // 주문서 바코드 (예: 1 29087241 0000) → 주문번호
    await qcZx();
    if (window.__ZX && window.__ZX.wasm && !qcBar.ov) { qcBar.ov = 1; ZXingWASM.setZXingModuleOverrides({ locateFile: (p, pre) => p.endsWith('.wasm') ? window.__ZX.wasm : pre + p }); }
    const R = await ZXingWASM.readBarcodes(file, { formats: ['EAN-13', 'EAN-8', 'Code128', 'Code39', 'ITF', 'UPC-A'], tryHarder: true, maxNumberOfSymbols: 4 });
    for (const r of R || []) { const t = String(r.text || '').replace(/\D/g, ''), m = t.match(/^1(2\d{7})\d{4}$/) || t.match(/^2(1\d{8})\d{3}$/) || t.match(/^(2\d{7})$/) || t.match(/^(1\d{8})$/); if (m) return m[1]; }   // v31.19 : 형식이 맞는 바코드만 (잘못 읽은 바코드 버림)
    return '';
  }
  // v30.99 : 글자 인식 2개 — PaddleOCR(정확 · 한국어 모델) 먼저, 빈 칸만 Tesseract로 채움
  function qcPaddleLoad() {
    if (window.PPOCR) return Promise.resolve();
    return new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = (window.__PP && window.__PP.js) || 'ocr/ppocr.js?v=' + APP_VER; sc.onload = ok; sc.onerror = () => no(new Error('PaddleOCR 불러오기 실패')); document.head.appendChild(sc); });
  }
  async function qcPaddle(cnv, onMsg) {
    await qcPaddleLoad();
    if (!window.__ppSvc) {
      PPOCR.ort.env.wasm.wasmPaths = (window.__PP && window.__PP.wasm) || 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
      PPOCR.ort.env.wasm.numThreads = 1;
      const tryInit = async (model, gpu) => { const o = model ? { model } : {}; if (gpu) o.session = { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' }; const sv = new PPOCR.PaddleOcrService(o); await sv.initialize(); return sv; };
      onMsg && onMsg('정확한 글자 인식 준비 중… (처음 한 번 약 20MB 내려받기)');
      const M = (window.__PP && window.__PP.model) || PPOCR.V5_KOREAN_MOBILE_MODEL;
      window.__ppEP = 'CPU';
      if (window.__ppTryGpu && navigator.gpu && !window.__ppNoGpu) { try { const ad = await navigator.gpu.requestAdapter(); if (ad) { window.__ppSvc = await tryInit(M, true); window.__ppEP = 'GPU'; } } catch (e) { console.warn('ocr gpu', e); window.__ppSvc = null; } }   // v31.52 : 폰 그래픽칩(WebGPU) 먼저 · 안 되면 CPU
      if (!window.__ppSvc) { try { window.__ppSvc = await tryInit(M); } catch (e) { window.__ppSvc = await tryInit(PPOCR.V5_MOBILE_MODEL); } window.__ppEP = 'CPU'; }
    }
    onMsg && onMsg('주문서 읽는 중… (정확한 인식)');
    let r; try { r = await window.__ppSvc.recognize(cnv); }
    catch (e) { if (window.__ppEP !== 'GPU') throw e; console.warn('ocr gpu run', e); window.__ppNoGpu = 1; window.__ppSvc = null; return qcPaddle(cnv, onMsg); }   // 그래픽칩에서 실패하면 CPU로 다시
    return String((r && r.text) || '');
  }
  async function qcTessText(cnv, onPct) {
    await qcTess();
    const w = await Tesseract.createWorker('eng', 1, Object.assign({ logger: m => { if (m.status === 'recognizing text' && onPct) onPct(m.progress); } }, (window.__TESS && window.__TESS.opt) || {}));
    const r = await w.recognize(cnv); await w.terminate(); return String((r && r.data && r.data.text) || '');
  }
  const qcGaps = P => !P.order || QC_ROWS.some(([k]) => { const x = P[k]; return !x || !x.brand || !x.name || ((k === 'mem' || k === 'ssd') && !x.cap); });
  function qcMerge(A, B) {   // A(Paddle) 우선 · 빈 칸만 B(Tesseract)
    const out = { order: A.order || B.order };
    QC_ROWS.forEach(([k]) => { const a = A[k], b = B[k]; if (!a && !b) return; if (!a) { out[k] = b; return; } if (!b) { out[k] = a; return; }
      const o = { brand: a.brand || b.brand, name: a.name || b.name, cap: a.cap || b.cap, n: a.n || b.n || 1, chg: a.chg || b.chg, extra: a.extra || b.extra }; if (o.cap && o.name && !o.name.toUpperCase().includes(o.cap)) o.name += ' ' + o.cap; out[k] = o; });
    return out;
  }
  // v31.14 : 문서 스캔처럼 — 종이 테두리 찾아 반듯하게 펴고, 그림자 지우고 글씨 진하게 (사진은 저장 안 함 · 실패하면 원본 그대로)
  function qcCv() {
    if (window.cv && window.cv.Mat) return Promise.resolve(window.cv);
    if (!qcCv.p) qcCv.p = new Promise((ok, no) => {
      const sc = document.createElement('script'); sc.async = true;
      sc.src = (window.__CV && window.__CV.js) || 'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js';
      sc.onload = async () => { try { let m = window.cv; if (m && typeof m.then === 'function' && !m.Mat) { m = await new Promise(r => m.then(x => { delete x.then; r(x); })); window.cv = m; } if (m && !m.Mat) await new Promise(r => { m.onRuntimeInitialized = r; }); ok(window.cv); } catch (e) { no(e); } };
      sc.onerror = () => { qcCv.p = null; no(new Error('스캔 도구 불러오기 실패')); }; document.head.appendChild(sc);
    });
    return qcCv.p;
  }
  async function qcScan(file, onMsg) {
    let cv; try { onMsg && onMsg('주문서 반듯하게 펴는 중… (처음 한 번 스캔 도구 내려받기)'); cv = await Promise.race([qcCv(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 30000))]); } catch (e) { console.warn('scan', e); return file; }
    const img = await createImageBitmap(file), sc0 = Math.min(1, 2600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * sc0); c.height = Math.round(img.height * sc0); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const del = []; const M = x => (del.push(x), x);
    try {
      const src = M(cv.imread(c)), s = 900 / Math.max(c.width, c.height), sm = M(new cv.Mat()), g = M(new cv.Mat()), ed = M(new cv.Mat());
      cv.resize(src, sm, new cv.Size(Math.round(c.width * s), Math.round(c.height * s)), 0, 0, cv.INTER_AREA);
      cv.cvtColor(sm, g, cv.COLOR_RGBA2GRAY); cv.GaussianBlur(g, g, new cv.Size(5, 5), 0); cv.Canny(g, ed, 50, 150);
      const k3 = M(cv.Mat.ones(3, 3, cv.CV_8U)); cv.dilate(ed, ed, k3, new cv.Point(-1, -1), 2);
      const cs = M(new cv.MatVector()), hi = M(new cv.Mat()); cv.findContours(ed, cs, hi, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
      const minA = sm.rows * sm.cols * 0.25; let best = null, bestA = 0;
      for (let i = 0; i < cs.size(); i++) { const ct = cs.get(i), a = cv.contourArea(ct); if (a > minA && a > bestA) { const ap = new cv.Mat(); cv.approxPolyDP(ct, ap, 0.02 * cv.arcLength(ct, true), true); if (ap.rows === 4 && cv.isContourConvex(ap)) { if (best) best.delete(); best = ap; bestA = a; } else ap.delete(); } ct.delete(); }
      let work = src;
      if (best) { del.push(best);
        const P = []; for (let i = 0; i < 4; i++) P.push({ x: best.data32S[i * 2] / s, y: best.data32S[i * 2 + 1] / s });
        const sum = P.map(q => q.x + q.y), dif = P.map(q => q.y - q.x), tl = P[sum.indexOf(Math.min(...sum))], br = P[sum.indexOf(Math.max(...sum))], tr = P[dif.indexOf(Math.min(...dif))], bl = P[dif.indexOf(Math.max(...dif))];
        const dd = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), W = Math.round(Math.max(dd(tl, tr), dd(bl, br))), H = Math.round(Math.max(dd(tl, bl), dd(tr, br)));
        const ang = (p, q, r) => { const v1x = p.x - q.x, v1y = p.y - q.y, v2x = r.x - q.x, v2y = r.y - q.y; return Math.acos((v1x * v2x + v1y * v2y) / (Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y) || 1)) * 180 / Math.PI; };
        const sq = [ang(bl, tl, tr), ang(tl, tr, br), ang(tr, br, bl), ang(br, bl, tl)].every(x => x > 65 && x < 115);   // 네 모서리가 대략 직각일 때만
        const edge = [tl, tr, br, bl].filter(q => q.x < c.width * 0.02 || q.y < c.height * 0.02 || q.x > c.width * 0.98 || q.y > c.height * 0.98).length;   // 사진 테두리에 붙은 네모 = 종이 아님
        if (sq && edge < 2 && W > 300 && H > 300 && H / W > 0.3 && H / W < 4) {
          const from = M(cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y])), to = M(cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, W, 0, W, H, 0, H]));
          const T = M(cv.getPerspectiveTransform(from, to)); work = M(new cv.Mat()); cv.warpPerspective(src, work, T, new cv.Size(W, H), cv.INTER_LINEAR, cv.BORDER_REPLICATE, new cv.Scalar());
        }
      }
      // 그림자 지우기 : 바탕(글씨 지운 밝기)으로 나눠 종이는 하얗게, 글씨는 진하게
      const gr = M(new cv.Mat()), bg = M(new cv.Mat()), out = M(new cv.Mat()); cv.cvtColor(work, gr, cv.COLOR_RGBA2GRAY);
      const k7 = M(cv.Mat.ones(7, 7, cv.CV_8U)); cv.dilate(gr, bg, k7); cv.medianBlur(bg, bg, 21);
      cv.divide(gr, bg, out, 255); cv.normalize(out, out, 0, 255, cv.NORM_MINMAX);
      const oc = document.createElement('canvas'); cv.imshow(oc, out);
      return await new Promise(r => oc.toBlob(b => r(b || file), 'image/jpeg', 0.95));
    } catch (e) { console.warn('scan', e); return file; }
    finally { del.forEach(x => { try { x.delete(); } catch (_) { } }); }
  }
  async function qcReadAll(file, onMsg, onPct) {   // → { P, src }
    const cnv = await qcPrep(file), raw = await (async () => { const img = await createImageBitmap(file), sc = Math.min(1, 2400 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; })();
    let A = null, B = null;
    try { const t = await qcPaddle(raw, onMsg); A = qcParse(t); } catch (e) { console.warn('paddle', e); }
    if (!A || qcGaps(A)) { onMsg && onMsg(A ? '빈 칸 한 번 더 읽는 중…' : '주문서 읽는 중…'); try { B = qcParse(await qcTessText(cnv, onPct)); } catch (e) { if (!A) throw e; } }
    return { P: A && B ? qcMerge(A, B) : (A || B), eng: A && B ? 'both' : A ? 'paddle' : 'tess' };
  }
  async function qcRun(file) {
    const V = S.qcv; V.step = 'ocr'; V.pct = 3; V.msg = '준비 중…'; renderQc();
    const upd = () => { const i = $('.qc-prog i'), m = $('#qcpm'); if (i) i.style.width = V.pct + '%'; if (m) m.textContent = V.msg; };
    let tk = setInterval(() => { if (V.pct < 90) { V.pct += 2; upd(); } }, 700);
    try {
      let bar = '';   // v30.98 : 주문번호는 바코드부터 (글자보다 정확)
      try { V.msg = '바코드 찾는 중…'; upd(); bar = await qcBar(file); } catch (e) { }
      const sf = await qcScan(file, m => { V.msg = m; upd(); });   // v31.14 : 스캔 보정
      if (!bar && sf !== file) { try { bar = await qcBar(sf); } catch (e) { } }
      const R = await qcReadAll(sf, m => { V.msg = m; upd(); }, p => { V.pct = Math.max(V.pct, Math.round(50 + p * 45)); upd(); });
      clearInterval(tk);
      if (S.view !== 'qc') return;
      V.P = R.P || {}; V.eng = R.eng; V.res = {}; V.order = bar || V.P.order || ''; V.src = bar ? 'bar' : V.order ? 'ocr' : '';
      await qcFindWho(V); V.step = 'check'; renderQc();
    } catch (e) { clearInterval(tk); V.step = 'start'; renderQc(); toast(e.message || '주문서를 읽지 못했습니다', true); }
  }
  async function renderSmob() {
    const main = $('#main'), V = S.smv = { sel: {}, q: 1, tip: '', dups: [], own: false, off: false };
    let D; try { D = await smDay(); } catch (e) { main.innerHTML = `<div class="pgb"><div class="warn">${esc(e.message)}</div></div>`; return; }
    if (S.view !== 'smob') return;
    V.doc = D.doc; V.can = !!D.r.canEdit;
    const SP = smSpecial(), SPL = SP ? [[SP, '안정화<br>(특수)']] : [];
    const tp = tipsYm(ymOfDate(S.today));
    const rows = () => (V.doc.rows || []).filter(x => x && String(x.o || '').trim());
    const chip = ([c, t], cls) => `<button type="button" class="pxc${cls || ''}" data-k="${c}">${t}</button>`;
    const grid = (arr, cls) => `<div class="pxw4 ${cls || ''}">${arr.map(a => chip(a, a[1].indexOf('<br>') > 0 ? ' sm' : '')).join('')}</div>`;
    // Each option is an independent numeric task (0 = unselected). Keep the saved AJ–AM codes unchanged.
    const optionGrid = () => `<div class="smopt-grid">${SM_OP.map(([c, t]) => `<div class="smopt-card" data-opt="${c}"><button type="button" class="smopt-name" data-k="${c}" aria-pressed="false">${t}</button><div class="smopt-counter"><button type="button" data-opt-q="${c}" data-step="-1" aria-label="${t} 수량 감소">−</button><output data-opt-val="${c}" aria-label="${t} 선택 수량">0</output><button type="button" data-opt-q="${c}" data-step="1" aria-label="${t} 수량 증가">+</button></div></div>`).join('')}</div>`;
    main.innerHTML = `<div class="pmx"><div class="pxhd"><div class="pxkr"><span class="pxk">PC ASSEMBLY WORK</span><span class="pxlk"><button id="smpc">‹ 메뉴</button><button id="smlo">로그아웃</button></span></div>
      <div class="pxr"><div><h1>안정화 업무</h1><div class="pxmeta">${dLabel(S.today)} · ${esc(S.me.name)}</div></div><div class="pxcn"><b id="smn">0</b><small>오늘 입력</small></div></div></div>
      <div class="pxbd">
      <div class="pxcard"><div class="pxlb">주문번호 · 수량</div><div class="pxord pxvo"><input class="pxin" id="smo" inputmode="numeric" enterkeyhint="done" maxlength="30" placeholder="28972341" autocomplete="off" spellcheck="false"><span class="pxfix">출고 ✓</span></div><div class="pxvq"><div class="pxqty"><button type="button" data-q="-1">−</button><input id="smq" type="number" value="1" min="1"><button type="button" data-q="1">+</button></div></div><div id="smdup"></div></div>
      <div class="pxcard">${grid(SM_A)}${grid(SM_OS.concat(SPL))}${optionGrid()}<div class="pxtip" id="smtip">항목을 누르면 설명이 나옵니다</div><div id="smhint"></div></div>
      <div class="pxcard" style="padding:10px 12px"><div class="pxlast"><span id="smlast"></span><button type="button" id="small">전체 보기 ›</button></div></div>
      ${V.can ? '' : '<div class="pxmsg bad">오늘 입력표를 수정할 수 없습니다 (담당 매니저에게 문의)</div>'}
      </div><div class="pxbar"><button type="button" class="pxs pxsv" id="smsave"><small id="smsum"></small><b>저장</b></button></div></div>`;
    const lab = c => (SM_OS.concat(SM_A, SM_OP, SPL).find(x => x[0] === c) || [c, c])[1].replace('<br>', ' ');
    const optCodes = new Set(SM_OP.map(x => x[0]));
    const tagOf = c => SM_TAG[c] || ((C.COL[c] && C.COL[c].ext) ? lab(c) : c);
    const sync = () => {
      $$('.pmx [data-k]').forEach(b => { const c = b.dataset.k, v = V.sel[c]; b.classList.toggle('on', !!v); b.disabled = specialRestricted(c, S.today, S.me) && !v; const old = b.querySelector('sup'); if (old) old.remove(); if (!optCodes.has(c) && (v > 1 || (v && C.COL[c].kind === 'num'))) b.insertAdjacentHTML('beforeend', `<sup>${v}</sup>`); });
      $$('.pmx .smopt-card').forEach(card => {
        const c = card.dataset.opt, n = V.sel[c] || 0, title = card.querySelector('.smopt-name');
        card.classList.toggle('on', n > 0);
        if (title) title.setAttribute('aria-pressed', String(n > 0));
        const out = card.querySelector('[data-opt-val]'); if (out) out.textContent = String(n);
        const minus = card.querySelector('[data-step="-1"]'), plus = card.querySelector('[data-step="1"]');
        if (minus) minus.disabled = !n;
        if (plus) plus.disabled = n >= V.q || (title && title.disabled);
      });
      const nm = c => { const v = V.sel[c]; return lab(c) + (C.COL[c].kind === 'num' && V.q > 1 && v ? ' ×' + v : (C.COL[c].kind === 'num' && v > 1 ? ' ×' + v : '')); };
      const ks = Object.keys(V.sel); $('#smsum').textContent = ks.length ? ks.map(nm).join(' + ') : '항목을 선택하세요';
      $('#smtip').innerHTML = V.tip || '항목을 누르면 설명이 나옵니다';
      $('#smhint').innerHTML = Object.keys(V.sel).length && !V.sel.AG && !V.sel.N3 && !V.sel.N4 ? '<div class="pxmsg warn">검수가 없으면 제조사용 출고에 들어가지 않습니다 (중간작업으로만 인정)</div>' : '';
      const rs = rows(); $('#smn').textContent = rs.length;
      const L = rs[rs.length - 1]; $('#smlast').innerHTML = L ? `최근 <b>${esc(L.o)}</b> · ${L.q}대 · ${esc(Object.keys(L.m || {}).filter(c => L.m[c]).map(tagOf).join('+') || '-')}` : '아직 입력 없음';
      const m = [];
      if (V.dups.length) m.push(`<div class="pxmsg bad">중복입력 · ${esc(V.dups.join(', '))}님이 이미 입력한 주문번호입니다</div>`);
      else if (V.own) m.push('<div class="pxmsg warn">이미 내가 입력한 주문번호입니다</div>');
      if (V.off && !V.offShown) m.push('<div class="pxmsg info">다른 담당자 중복 확인이 꺼져 있습니다 (관리자 설정 필요)</div>');
      $('#smdup').innerHTML = m.join('');
      $('#smsave').disabled = !V.can || V.dups.length > 0 || !Object.keys(V.sel).length;
    };
    const norm = () => C.normOrder($('#smo').value);
    let tm = 0, seq = 0;
    const check = async () => {
      const o = norm(), my = ++seq; V.dups = []; V.own = false;
      if (/^\d{8,9}$/.test(o)) {
        V.own = rows().some(x => String(x.o).trim() === o);
        try { const d = await smDup(o); if (my === seq) { V.dups = d; V.off = false; } } catch (e) { if (my === seq) V.off = true; }
      }
      if (my === seq) sync();
    };
    $('#smo').oninput = () => { clearTimeout(tm); V.dups = []; V.own = false; sync(); tm = setTimeout(check, 350); };
    $$('[data-q]').forEach(b => (b.onclick = () => { const i = $('#smq'); i.value = V.q = Math.max(1, (+i.value || 1) + +b.dataset.q); Object.keys(V.sel).forEach(c => { if (C.COL[c].kind === 'num' && V.sel[c] > V.q) V.sel[c] = V.q; }); sync(); }));
    $('#smq').oninput = () => {
      V.q = Math.max(1, Math.floor(+$('#smq').value || 1));
      // Manually changing the order count must also constrain option counts.
      Object.keys(V.sel).forEach(c => { if (C.COL[c].kind === 'num' && V.sel[c] > V.q) V.sel[c] = V.q; });
      sync();
    };
    $$('.pmx [data-k]').forEach(b => (b.onclick = () => {
      const c = b.dataset.k, num = C.COL[c].kind === 'num';
      if (specialRestricted(c, S.today, S.me) && !V.sel[c]) return;
      V.tip = `<b>${esc(lab(c))}</b> ${esc(tp[c] || '')}`;
      if (optCodes.has(c)) { if (V.sel[c]) delete V.sel[c]; else V.sel[c] = 1; }
      else if (num) { const n = (V.sel[c] || 0) >= V.q ? 0 : (V.sel[c] || 0) + 1; if (n) V.sel[c] = n; else delete V.sel[c]; }
      else if (V.sel[c]) delete V.sel[c]; else V.sel[c] = 1;
      sync();
    }));
    $$('.pmx [data-opt-q]').forEach(b => (b.onclick = () => {
      const c = b.dataset.optQ, step = Number(b.dataset.step), n = V.sel[c] || 0;
      if (!optCodes.has(c) || (specialRestricted(c, S.today, S.me) && !n)) return;
      const next = Math.max(0, Math.min(V.q, n + step));
      if (next) V.sel[c] = next; else delete V.sel[c];
      V.tip = `<b>${esc(lab(c))}</b> ${esc(tp[c] || '')}`;
      sync();
    }));
    $('#smpc').onclick = () => go('mhome'); $('#smlo').onclick = () => logout();
    $('#small').onclick = () => {
      const draw = () => rows().map(x => `<div class="pxrow"><span><b>${esc(x.o)}</b> · ${x.q}대 ${Object.keys(x.m || {}).filter(c => x.m[c]).map(c => `<em>${esc(tagOf(c))}${C.COL[c] && C.COL[c].kind === 'num' && x.m[c] > 1 ? x.m[c] : ''}</em>`).join('')}</span><button class="sm" data-d="${esc(x.o)}|${esc(JSON.stringify(x.m || {}))}">✕</button></div>`).join('') || '<div class="muted">아직 없음</div>';
      modal(`<h3>오늘 입력 ${rows().length}건</h3><div class="pmlist" id="smlist">${draw()}</div><div class="acts"><button data-c>닫기</button></div>`, (bg, close) => {
        $('[data-c]', bg).onclick = close;
        $('#smlist', bg).onclick = async e => {
          const b = e.target.closest('[data-d]'); if (!b || !(await confirmBox('지울까요?', '지우기'))) return;
          const [o, ms] = b.dataset.d.split(/\|(.+)/);
          try {
            const g = await smDay(), i = g.doc.rows.findIndex(x => String(x.o || '').trim() === o && JSON.stringify(x.m || {}) === ms);
            if (i < 0) { toast('이미 지워졌습니다', true); } else {
              g.doc.rows.splice(i, 1); const q = { userId: S.me.id, date: S.today, doc: g.doc, sum: C.daySummary(g.doc, minsOf(S.today), S.today) }; if (g.r.ver != null) q.base = g.r.ver;
              await api('saveDay', q); smClean(); toast('지웠습니다');
            }
            V.doc = (await smDay()).doc; $('#smlist', bg).innerHTML = draw(); sync();
          } catch (er) { toast(er.message, true); }
        };
      });
    };
    $('#smsave').onclick = async () => {
      const o = norm(), keys = Object.keys(V.sel);
      if (!/^\d{8,9}$/.test(o)) return toast('주문번호를 확인하세요 (숫자 8~9자리)', true);
      if (!keys.length) return toast('업무 항목을 선택하세요', true);
      V.q = Math.max(1, Math.floor(+$('#smq').value || 1));
      const m = { F: 1 }; keys.forEach(c => { m[c] = C.COL[c].kind === 'num' ? Math.min(V.sel[c], V.q) : 1; });   // 안정화 입력 = 항상 출고
      $('#smsave').disabled = true;
      try {
        try { const d = await smDup(o); if (d.length) { V.dups = d; sync(); return toast('중복입력 · ' + d.join(', ') + '님이 이미 입력했습니다', true); } } catch (e) { V.off = true; }
        const g = await smDay();
        if (g.doc.rows.some(x => String(x.o || '').trim() === o && JSON.stringify(x.m || {}) === JSON.stringify(m))) { sync(); return toast('같은 내용을 이미 입력했습니다', true); }
        g.doc.rows.push({ o, q: V.q, m });
        const q = { userId: S.me.id, date: S.today, doc: g.doc, sum: C.daySummary(g.doc, minsOf(S.today), S.today) }; if (g.r.ver != null) q.base = g.r.ver;
        await api('saveDay', q); smClean();
        V.doc = g.doc; V.sel = {}; V.q = 1; V.tip = ''; V.dups = []; V.own = false; $('#smo').value = ''; $('#smq').value = 1;
        toast('저장했습니다'); sync(); $('#smo').focus();
      } catch (e) { toast(e.message, true); sync(); }
    };
    sync();
  }
