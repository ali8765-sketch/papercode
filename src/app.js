/* PaperCode app: UI, camera/photo card reading, tap editing, robot animation, print sheet. */
(function () {
  'use strict';
  const PC = window.PaperCode;
  const I18N = window.PaperCodeI18n;
  const $ = (id) => document.getElementById(id);

  const CARD_STYLE = {
    FORWARD: ['action', '⬆'], LEFT: ['action', '↰'], RIGHT: ['action', '↱'],
    REPEAT2: ['loop', '↻2'], REPEAT3: ['loop', '↻3'], REPEAT4: ['loop', '↻4'],
    END: ['end', '■'], PICK: ['pick', '◆'], IF_WALL: ['cond', '?'], UNTIL_GOAL: ['cond', '⚑']
  };
  // How many copies of each card the print sheet contains (30 cards, 3 pages of A4/Letter).
  const PRINT_COUNTS = { FORWARD: 8, LEFT: 3, RIGHT: 4, REPEAT2: 2, REPEAT3: 2, REPEAT4: 2, END: 4, PICK: 2, IF_WALL: 2, UNTIL_GOAL: 1 };
  const SPEEDS = [900, 600, 380, 220, 110];
  const VOICE_LANG = { en: 'en-US', es: 'es-ES', de: 'de-DE' };
  const STORE_KEY = 'papercode.v1';

  const saved = loadSaved();
  const state = {
    lang: saved.lang || pickLang(),
    levelIndex: Math.min(saved.levelIndex || 0, PC.LEVELS.length - 1),
    solved: saved.solved || {},
    mode: 'camera',
    program: [],
    parsed: null,
    sim: null,         // { events, result } of the current run
    cursor: -1,        // index of the last shown event
    timer: null,
    prediction: null,  // {x,y}
    awaitingPrediction: false,
    camera: { stream: null, raf: 0, history: [], lastRead: '' },
    t: null
  };
  state.t = I18N.make(state.lang);
  let detector = null;
  function getDetector() {
    if (!detector) detector = new window.AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12', maxHammingDistance: 6 });
    return detector;
  }

  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ lang: state.lang, levelIndex: state.levelIndex, solved: state.solved }));
    } catch (e) { /* storage may be blocked on file:// in some browsers */ }
  }
  function pickLang() {
    const want = new URLSearchParams(location.search).get('lang') || (navigator.language || 'en').slice(0, 2);
    return I18N.LANGS.indexOf(want) >= 0 ? want : 'en';
  }
  function level() { return PC.LEVELS[state.levelIndex]; }
  function cardKey(id) { return PC.CARDS[id] ? PC.CARDS[id].key : null; }
  function cardName(id) { const k = cardKey(id); return k ? state.t('cards.' + k) : state.t('unknownCard') + ' #' + id; }
  function cardStyle(id) { const k = cardKey(id); return k ? CARD_STYLE[k] : ['end', '?']; }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  /* ---------- static text ---------- */
  function applyText() {
    const t = state.t;
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    document.querySelectorAll('[data-t-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.tAria)); });
    $('cam-btn').textContent = state.camera.stream ? t('cameraStop') : t('cameraStart');
    const sel = $('lang');
    sel.innerHTML = I18N.LANGS.map((l) => '<option value="' + l + '"' + (l === state.lang ? ' selected' : '') + '>' +
      esc(I18N.STR[l].langName) + '</option>').join('');
    renderLevels(); renderPalette(); renderLevelInfo(); renderProgram(); renderWorld(currentEvent()); buildPrintSheet();
  }

  /* ---------- levels ---------- */
  function renderLevels() {
    const nav = $('levels');
    nav.innerHTML = '';
    PC.LEVELS.forEach((lv, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-current', i === state.levelIndex ? 'true' : 'false');
      b.innerHTML = esc(state.t('levelLabel', { n: lv.id })) + ': ' + esc(state.t('levels.' + lv.key)[0]) +
        (state.solved[lv.key] ? '<span class="done"><span aria-hidden="true">' + (state.solved[lv.key] === 2 ? ' ★' : ' ✓') +
        '</span><span class="sr-only">, ' + esc(state.t(state.solved[lv.key] === 2 ? 'starred' : 'solved')) + '</span></span>' : '');
      b.addEventListener('click', () => selectLevel(i));
      nav.appendChild(b);
    });
  }
  function selectLevel(i) {
    state.levelIndex = i;
    state.prediction = null; state.awaitingPrediction = false;
    if (state.mode === 'tap') state.program = [];
    stopRun(); resetRun();
    save();
    renderLevels(); renderLevelInfo(); setProgram(state.program, true);
    const btn = $('levels').children[i]; if (btn) btn.focus();
  }
  function renderLevelInfo() {
    const lv = level();
    const [title, text] = state.t('levels.' + lv.key);
    $('mission-h').textContent = state.t('levelLabel', { n: lv.id }) + ': ' + title;
    let mission = text;
    if (lv.starter) mission += ' ' + lv.starter.map((id, i) => (i + 1) + '. ' + cardName(id)).join(' · ');
    $('mission').textContent = mission;
    $('star-goal').textContent = state.t('star', { n: lv.star });
    $('starter-btn').hidden = !lv.starter;
  }

  /* ---------- program ---------- */
  function setProgram(ids, force) {
    const same = ids.length === state.program.length && ids.every((v, i) => v === state.program[i]);
    state.program = ids.slice();
    state.parsed = PC.parse(state.program);
    if (!same || force) {
      state.prediction = null; state.awaitingPrediction = false;
      if (document.activeElement && $('world').contains(document.activeElement)) $('run-btn').focus();
      stopRun(); resetRun();
    }
    renderProgram();
  }
  function renderProgram(currentIdx) {
    const list = $('program');
    const t = state.t;
    let refocus = null;
    const ae = document.activeElement;
    if (ae && list.contains(ae) && ae.tagName === 'BUTTON') {
      const row = ae.closest('li');
      refocus = { row: Array.prototype.indexOf.call(list.children, row), btn: Array.prototype.indexOf.call(row.querySelectorAll('button'), ae) };
    }
    list.innerHTML = '';
    const errIdx = new Set((state.parsed ? state.parsed.errors : []).map((e) => e.index));
    const crashIdx = state.sim && state.cursor >= state.sim.events.length - 1 &&
      ['crash', 'no_gem'].indexOf(state.sim.result.status) >= 0 ? state.sim.result.idx : -1;
    if (state.program.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty'; li.textContent = t('empty');
      list.appendChild(li);
    }
    // indentation depth per card, so nesting is visible like in code
    let depth = 0;
    state.program.forEach((id, i) => {
      const def = PC.CARDS[id];
      if (def && def.kind === 'close') depth = Math.max(0, depth - 1);
      const li = document.createElement('li');
      if (i === currentIdx) li.className = 'current';
      if (errIdx.has(i) || i === crashIdx) li.className = 'error';
      const [cls, icon] = cardStyle(id);
      li.innerHTML = '<span class="num">' + (i + 1) + '</span>' +
        '<span class="card ' + cls + '" style="margin-left:' + (depth * 22) + 'px"><span class="icon" aria-hidden="true">' +
        esc(icon) + '</span>' + esc(cardName(id)) + '</span>';
      if (state.mode === 'tap') {
        const tools = document.createElement('span');
        tools.className = 'tools';
        [['moveUp', '↑', -1], ['moveDown', '↓', 1], ['remove', '✕', 0]].forEach(([lab, sym, dir]) => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'btn small'; b.textContent = sym;
          b.setAttribute('aria-label', t(lab) + ': ' + (i + 1) + ' ' + cardName(id));
          b.addEventListener('click', () => editProgram(i, dir));
          tools.appendChild(b);
        });
        li.appendChild(tools);
      }
      list.appendChild(li);
      if (def && def.kind === 'open') depth++;
    });
    if (refocus && !(state.lastEdit && state.lastEdit > Date.now() - 50)) {
      const row = list.children[Math.min(refocus.row, list.children.length - 1)];
      const b = row && row.querySelectorAll('button')[refocus.btn];
      if (b) b.focus();
    }
    // errors
    const errs = state.parsed ? state.parsed.errors.filter((e) => e.code !== 'EMPTY_PROGRAM') : [];
    $('errors').textContent = errs.map((e) => t('err.' + e.code, { c: e.index + 1 })).join(' ');
    renderPython(currentIdx);
  }
  function editProgram(i, dir) {
    const p = state.program.slice();
    if (dir === 0) p.splice(i, 1);
    else {
      const j = i + dir;
      if (j < 0 || j >= p.length) return;
      const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
    }
    state.lastEdit = Date.now();
    setProgram(p);
    // keep keyboard focus near the edited row
    const rows = $('program').querySelectorAll('li');
    const target = rows[Math.min(dir === 0 ? i : i + dir, rows.length - 1)];
    if (target) { const b = target.querySelector('button'); if (b) b.focus(); }
  }
  function renderPython(currentIdx) {
    const pre = $('python');
    if (!state.parsed || state.program.length === 0) { pre.textContent = '# ' + state.t('err.EMPTY_PROGRAM'); return; }
    const lines = PC.toPython(state.parsed.ast);
    const draft = state.parsed.ok ? '' : '<span class="line draft"># ⚠ ' + esc(state.t('pyDraft')) + '</span>\n';
    pre.innerHTML = draft + lines.map((l) => {
      const html = esc(l.text).replace(/\b(for|in|range|if|while|not)\b/g, '<span class="kw">$1</span>');
      return '<span class="line' + (l.idx === currentIdx ? ' current' : '') + '">' + html + '</span>';
    }).join('\n');
  }

  /* ---------- tap palette ---------- */
  function renderPalette() {
    const pal = $('palette');
    pal.innerHTML = '';
    PC.CARD_IDS.forEach((id) => {
      const key = cardKey(id);
      const [cls, icon] = cardStyle(id);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'card ' + cls; b.dataset.card = key;
      b.innerHTML = '<span class="icon" aria-hidden="true">' + esc(icon) + '</span>' + esc(cardName(id));
      b.addEventListener('click', () => setProgram(state.program.concat([id])));
      pal.appendChild(b);
    });
  }

  /* ---------- modes ---------- */
  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll('[role="tab"]').forEach((tab) => {
      const on = tab.dataset.mode === mode;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      $(tab.getAttribute('aria-controls')).hidden = !on;
    });
    if (mode !== 'camera') stopCamera();
    else state.camera.lastRead = '';
    if (mode !== 'photo') photoToken++;
    renderProgram();
  }
  function onTabKey(e) {
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
    const i = tabs.indexOf(e.target);
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    if (j >= 0) { e.preventDefault(); tabs[j].focus(); setMode(tabs[j].dataset.mode); }
  }

  /* ---------- reading cards from an image ---------- */
  function detectOn(canvas) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const markers = getDetector().detect(img);
    return PC.orderMarkers(markers);
  }
  function drawOverlay(ctx, ordered) {
    ordered.forEach((m, i) => {
      const c = m.corners;
      ctx.lineWidth = Math.max(3, m.size / 14);
      ctx.strokeStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(c[0].x, c[0].y);
      for (let k = 1; k < 4; k++) ctx.lineTo(c[k].x, c[k].y);
      ctx.closePath(); ctx.stroke();
      const r = Math.max(14, m.size * 0.32);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(m.cx, m.cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1917';
      ctx.font = 'bold ' + Math.round(r * 1.1) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), m.cx, m.cy + 1);
      const label = cardName(m.id);
      ctx.font = 'bold ' + Math.round(Math.max(12, m.size * 0.22)) + 'px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 10;
      const y = Math.max(c[0].y, c[1].y, c[2].y, c[3].y) + 4;
      ctx.fillStyle = 'rgba(28,25,23,0.85)';
      ctx.fillRect(m.cx - w / 2, y, w, Math.max(16, m.size * 0.3));
      ctx.fillStyle = '#fff'; ctx.textBaseline = 'top';
      ctx.fillText(label, m.cx, y + 2);
    });
  }

  /* camera */
  let camToken = 0;
  async function startCamera() {
    const t = state.t;
    const cam = state.camera;
    if (cam.stream || cam.starting) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('cam-status').textContent = t('cameraNone'); return; }
    const token = ++camToken;
    cam.starting = true;
    $('cam-btn').textContent = t('cameraStop');
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (token !== camToken) { stream.getTracks().forEach((tr) => tr.stop()); return; }
      cam.stream = stream;
      const video = $('video');
      video.srcObject = stream;
      await video.play();
      if (token !== camToken) return; // stopped while starting; teardown already released the stream
      $('cam-canvas').hidden = false; $('cam-placeholder').hidden = true;
      cam.history = []; cam.lastRead = '';
      cameraLoop();
    } catch (err) {
      if (token === camToken) { teardownCamera(); $('cam-status').textContent = t('cameraNone'); }
      else if (stream) stream.getTracks().forEach((tr) => tr.stop());
    } finally {
      if (token === camToken) cam.starting = false;
    }
  }
  function stopCamera() {
    camToken++;
    state.camera.starting = false;
    teardownCamera();
  }
  function teardownCamera() {
    const cam = state.camera;
    if (cam.raf) cancelAnimationFrame(cam.raf);
    cam.raf = 0;
    if (cam.stream) cam.stream.getTracks().forEach((tr) => tr.stop());
    cam.stream = null;
    const video = $('video');
    video.pause(); video.srcObject = null;
    $('cam-canvas').hidden = true; $('cam-placeholder').hidden = false;
    $('cam-btn').textContent = state.t('cameraStart');
    $('cam-status').textContent = ''; $('cam-status').className = 'status';
  }
  let lastDetect = 0;
  function cameraLoop(ts) {
    const cam = state.camera;
    if (!cam.stream) return;
    cam.raf = requestAnimationFrame(cameraLoop);
    if (ts && ts - lastDetect < 120) return;
    lastDetect = ts || 0;
    const video = $('video');
    if (!video.videoWidth) return;
    const canvas = $('cam-canvas');
    const scale = Math.min(1, 800 / video.videoWidth);
    const w = Math.round(video.videoWidth * scale), h = Math.round(video.videoHeight * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, 0, 0, w, h);
    const ordered = detectOn(canvas);
    drawOverlay(ctx, ordered);
    const seq = ordered.map((m) => m.id);
    const sig = seq.join(',');
    cam.history.push(sig);
    if (cam.history.length > 5) cam.history.shift();
    const stable = seq.length > 0 && cam.history.length === 5 && cam.history.every((s) => s === sig);
    const status = $('cam-status');
    if (stable) {
      if (sig !== cam.lastRead) { cam.lastRead = sig; setProgram(seq); }
      status.textContent = state.t('stable') + ' · ' + state.t('seeing', { n: seq.length });
      status.className = 'status ok';
    } else {
      status.textContent = seq.length ? state.t('seeing', { n: seq.length })
        : state.t('noCards') + (state.program.length ? ' · ' + state.t('keepLast') : '');
      status.className = 'status';
    }
  }

  /* photo */
  let photoToken = 0;
  function readPhoto(file) {
    const token = ++photoToken;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (token !== photoToken || state.mode !== 'photo') return;
      // Try a few sizes: the threshold window is fixed in pixels, so scale changes what it sees.
      let best = { ordered: [], w: 0, h: 0 };
      const work = document.createElement('canvas');
      [1600, 1100, 800].forEach((maxW) => {
        const s = Math.min(1, maxW / img.naturalWidth);
        work.width = Math.round(img.naturalWidth * s); work.height = Math.round(img.naturalHeight * s);
        work.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, work.width, work.height);
        const ordered = detectOn(work);
        if (ordered.length > best.ordered.length) best = { ordered: ordered, w: work.width, h: work.height };
      });
      const canvas = $('photo-canvas');
      const s = Math.min(1, 1100 / img.naturalWidth);
      canvas.width = Math.round(img.naturalWidth * s); canvas.height = Math.round(img.naturalHeight * s);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (best.w) {
        const k = canvas.width / best.w;
        const scaled = best.ordered.map((m) => ({ id: m.id, cx: m.cx * k, cy: m.cy * k, size: m.size * k,
          corners: m.corners.map((p) => ({ x: p.x * k, y: p.y * k })) }));
        drawOverlay(ctx, scaled);
      }
      canvas.hidden = false;
      $('photo-status').textContent = state.t('photoFound', { n: best.ordered.length });
      $('photo-status').className = 'status' + (best.ordered.length ? ' ok' : '');
      setProgram(best.ordered.map((m) => m.id), true);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (token !== photoToken) return;
      $('photo-canvas').hidden = true;
      $('photo-status').textContent = state.t('photoError'); $('photo-status').className = 'status';
      setProgram([], true);
    };
    img.src = url;
  }

  /* ---------- world rendering ---------- */
  const CELL = 56;
  function currentEvent() {
    if (state.sim && state.cursor >= 0) return state.sim.events[state.cursor];
    const lv = level();
    return { x: lv.start.x, y: lv.start.y, dir: lv.start.dir, gems: lv.gems.map((g) => g.x + ',' + g.y), kind: 'start', idx: -1 };
  }
  function renderWorld(ev) {
    const lv = level();
    const svg = $('world');
    const W = lv.w * CELL, H = lv.h * CELL;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    const walls = new Set(lv.walls);
    let s = '';
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
      const k = x + ',' + y;
      if (walls.has(k)) s += '<rect class="wall" x="' + (x * CELL + 1) + '" y="' + (y * CELL + 1) + '" width="' + (CELL - 2) + '" height="' + (CELL - 2) + '" rx="6"/>';
      else {
        const pick = state.awaitingPrediction ? ' pickable" tabindex="0" role="button" aria-label="' + (x + 1) + ', ' + (y + 1) : '';
        s += '<rect class="cell' + pick + '" data-x="' + x + '" data-y="' + y + '" x="' + (x * CELL) + '" y="' + (y * CELL) + '" width="' + CELL + '" height="' + CELL + '"/>';
      }
    }
    // trail of visited cells up to the current event
    if (state.sim) {
      const seen = new Set();
      for (let i = 0; i <= state.cursor; i++) {
        const e = state.sim.events[i];
        const k = e.x + ',' + e.y;
        if (seen.has(k)) continue; seen.add(k);
        s += '<circle class="trail" cx="' + (e.x * CELL + CELL / 2) + '" cy="' + (e.y * CELL + CELL / 2) + '" r="6"/>';
      }
    }
    // goal flag
    const gx = lv.goal.x * CELL, gy = lv.goal.y * CELL;
    s += '<g aria-hidden="true"><rect x="' + (gx + 4) + '" y="' + (gy + 4) + '" width="' + (CELL - 8) + '" height="' + (CELL - 8) + '" rx="8" fill="#dcfce7" stroke="#15803d" stroke-width="3"/>' +
      '<line x1="' + (gx + 20) + '" y1="' + (gy + 12) + '" x2="' + (gx + 20) + '" y2="' + (gy + 46) + '" stroke="#14532d" stroke-width="4"/>' +
      '<path d="M' + (gx + 22) + ' ' + (gy + 12) + ' L' + (gx + 42) + ' ' + (gy + 19) + ' L' + (gx + 22) + ' ' + (gy + 27) + ' Z" fill="#15803d"/></g>';
    // gems still present
    (ev.gems || []).forEach((k) => {
      const [x, y] = k.split(',').map(Number);
      const cx = x * CELL + CELL / 2, cy = y * CELL + CELL / 2;
      s += '<path aria-hidden="true" d="M' + cx + ' ' + (cy - 15) + ' L' + (cx + 13) + ' ' + cy + ' L' + cx + ' ' + (cy + 15) + ' L' + (cx - 13) + ' ' + cy + ' Z" fill="#0f766e" stroke="#042f2e" stroke-width="2"/>';
    });
    // prediction marker
    if (state.prediction) {
      s += '<rect class="predict" x="' + (state.prediction.x * CELL + 3) + '" y="' + (state.prediction.y * CELL + 3) + '" width="' + (CELL - 6) + '" height="' + (CELL - 6) + '" rx="8"/>';
    }
    // crash mark
    if (ev.kind === 'crash') {
      const tx = Math.max(0, Math.min(lv.w - 1, ev.tx)), ty = Math.max(0, Math.min(lv.h - 1, ev.ty));
      const cx = (ev.x + (tx - ev.x) * 0.5) * CELL + CELL / 2, cy = (ev.y + (ty - ev.y) * 0.5) * CELL + CELL / 2;
      s += '<g aria-hidden="true" stroke="#b91c1c" stroke-width="6" stroke-linecap="round"><line x1="' + (cx - 12) + '" y1="' + (cy - 12) + '" x2="' + (cx + 12) + '" y2="' + (cy + 12) + '"/><line x1="' + (cx + 12) + '" y1="' + (cy - 12) + '" x2="' + (cx - 12) + '" y2="' + (cy + 12) + '"/></g>';
    }
    // robot
    const rx = ev.x * CELL + CELL / 2, ry = ev.y * CELL + CELL / 2;
    s += '<g id="robot" aria-hidden="true" transform="translate(' + rx + ' ' + ry + ') rotate(' + (ev.dir * 90) + ')">' +
      '<circle r="20" fill="#f97316" stroke="#1c1917" stroke-width="3"/>' +
      '<path d="M0 -17 L11 4 L0 -2 L-11 4 Z" fill="#1c1917"/></g>';
    svg.innerHTML = s;
    svg.setAttribute('aria-label', state.t('gridLabel', { w: lv.w, h: lv.h, x: ev.x + 1, y: ev.y + 1,
      d: state.t('dirs')[ev.dir], gx: lv.goal.x + 1, gy: lv.goal.y + 1 }));
    $('gemcount').textContent = lv.gems.length ? state.t('gemsLeft', { n: (ev.gems || []).length }) : '';
    $('board-desc').textContent = boardDescription(ev);
  }
  function boardDescription(ev) {
    const lv = level();
    const t = state.t;
    const ref = (k) => { const [x, y] = k.split(',').map(Number); return t('cellRef', { x: x + 1, y: y + 1 }); };
    const walls = new Set(lv.walls);
    const open = [];
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) if (!walls.has(x + ',' + y)) open.push(x + ',' + y);
    let s = walls.size === 0 ? t('boardNoWalls')
      : walls.size > open.length ? t('boardOpen', { list: open.map(ref).join('; ') })
      : t('boardWalls', { list: lv.walls.map(ref).join('; ') });
    if ((ev.gems || []).length) s += ' ' + t('boardGems', { list: ev.gems.map(ref).join('; ') });
    return s;
  }

  /* ---------- running ---------- */
  function eventText(e) {
    const t = state.t;
    const v = { c: e.idx + 1, x: e.x + 1, y: e.y + 1, d: t('dirs')[e.dir] };
    switch (e.kind) {
      case 'start': return t('ev.start', v);
      case 'move': return t('ev.move', v);
      case 'turn': return t('ev.turn', v);
      case 'pick': return t('ev.pick', v);
      case 'loop': return t('ev.loop', { c: v.c, i: e.iter, n: e.of });
      case 'check': return t(e.test === 'wall' ? (e.value ? 'ev.checkWallYes' : 'ev.checkWallNo') : (e.value ? 'ev.checkGoalYes' : 'ev.checkGoalNo'), v);
      case 'crash': return t('ev.crash', v);
      case 'no_gem': return t('ev.no_gem', v);
    }
    return '';
  }
  function say(text, interrupt) {
    if (!$('speak').checked || !('speechSynthesis' in window)) return;
    try {
      if (interrupt) window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = VOICE_LANG[state.lang] || 'en-US';
      window.speechSynthesis.speak(u);
    } catch (e) { /* speech is optional */ }
  }
  function resetRun() {
    state.sim = null; state.cursor = -1;
    $('trace').innerHTML = '';
    const r = $('result'); r.textContent = ''; r.className = 'result';
    renderWorld(currentEvent());
    renderProgram();
  }
  function stopRun() { if (state.timer) { clearTimeout(state.timer); state.timer = null; } }
  function prepare() {
    state.parsed = PC.parse(state.program);
    if (!state.parsed.ok) {
      const first = state.parsed.errors[0];
      showResult('bad', first.code === 'EMPTY_PROGRAM' ? state.t('err.EMPTY_PROGRAM') : state.t('result.invalid') + ' ' + state.t('err.' + first.code, { c: first.index + 1 }));
      renderProgram();
      return false;
    }
    if ($('predict').checked && !state.prediction) {
      state.awaitingPrediction = true;
      showResult('info', state.t('predictAsk'));
      renderWorld(currentEvent());
      const cell = $('world').querySelector('.pickable');
      if (cell) cell.focus();
      return false;
    }
    if (!state.sim) {
      state.sim = PC.simulate(state.parsed.ast, level());
      state.cursor = -1;
      $('trace').innerHTML = '';
      const r = $('result'); r.textContent = ''; r.className = 'result';
    }
    return true;
  }
  function showEvent(i, narrate) {
    state.cursor = i;
    const e = state.sim.events[i];
    renderWorld(e);
    renderProgram(e.idx);
    const li = document.createElement('li');
    li.textContent = eventText(e);
    li.className = 'ev-' + e.kind;
    const trace = $('trace');
    trace.appendChild(li);
    trace.scrollTop = trace.scrollHeight;
    if (narrate) { say(li.textContent, false); $('announce').textContent = li.textContent; }
    if (i === state.sim.events.length - 1) finish();
  }
  function finish() {
    stopRun();
    const r = state.sim.result;
    const t = state.t;
    const lv = level();
    let msg, kind;
    if (r.status === 'success') {
      const star = state.program.length <= lv.star;
      msg = star ? t('result.successStar', { n: state.program.length }) : t('result.success');
      kind = 'ok';
      const prev = state.solved[lv.key] || 0;
      state.solved[lv.key] = Math.max(prev, star ? 2 : 1);
      save(); renderLevels();
    } else {
      msg = t('result.' + r.status, { c: r.idx + 1, n: r.left });
      kind = 'bad';
    }
    if (state.prediction) {
      const hit = state.prediction.x === r.x && state.prediction.y === r.y;
      msg += ' ' + (hit ? t('predictRight') : t('predictWrong', { x: state.prediction.x + 1, y: state.prediction.y + 1 }));
    }
    showResult(kind, msg);
    renderProgram(-1);
    say(msg);
  }
  function showResult(kind, msg) { const r = $('result'); r.className = 'result ' + kind; r.textContent = msg; }
  function run() {
    stopRun();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (state.sim && state.cursor >= state.sim.events.length - 1) resetRun();
    if (!prepare()) return;
    const tick = () => {
      if (state.cursor >= state.sim.events.length - 1) return;
      showEvent(state.cursor + 1, false);
      if (state.cursor < state.sim.events.length - 1) state.timer = setTimeout(tick, SPEEDS[$('speed').value - 1]);
    };
    tick();
  }
  function step() {
    stopRun();
    if (state.sim && state.cursor >= state.sim.events.length - 1) resetRun();
    if (!prepare()) return;
    showEvent(state.cursor + 1, true);
  }
  function onWorldPick(target) {
    if (!state.awaitingPrediction || !target.classList.contains('pickable')) return;
    state.prediction = { x: Number(target.dataset.x), y: Number(target.dataset.y) };
    state.awaitingPrediction = false;
    showResult('info', state.t('predictSaved', { x: state.prediction.x + 1, y: state.prediction.y + 1 }));
    renderWorld(currentEvent());
    $('run-btn').focus();
  }

  /* ---------- print sheet ---------- */
  function buildPrintSheet() {
    const dict = new window.AR.Dictionary('ARUCO_MIP_36h12');
    let cards = '';
    PC.CARD_IDS.forEach((id) => {
      const key = cardKey(id);
      for (let n = 0; n < PRINT_COUNTS[key]; n++) {
        cards += '<div class="pcard"><div class="marker">' + dict.generateSVG(id) + '</div>' +
          '<div class="label"><span class="icon">' + esc(CARD_STYLE[key][1]) + '</span>' + esc(cardName(id)) + '</div>' +
          '<div class="brandline">PaperCode #' + id + '</div></div>';
      }
    });
    $('print-sheet').innerHTML = '<h1>' + esc(state.t('printTitle')) + '</h1><p>' + esc(state.t('printHelp')) + '</p><div class="sheet">' + cards + '</div>';
  }

  /* ---------- wiring ---------- */
  function init() {
    document.querySelectorAll('[role="tab"]').forEach((tab) => {
      tab.addEventListener('click', () => setMode(tab.dataset.mode));
      tab.addEventListener('keydown', onTabKey);
    });
    $('lang').addEventListener('change', (e) => { state.lang = e.target.value; state.t = I18N.make(state.lang); save(); applyText(); });
    $('cam-btn').addEventListener('click', () => (state.camera.stream || state.camera.starting ? stopCamera() : startCamera()));
    $('photo-input').addEventListener('change', (e) => { if (e.target.files && e.target.files[0]) readPhoto(e.target.files[0]); });
    $('clear-btn').addEventListener('click', () => setProgram([], true));
    $('starter-btn').addEventListener('click', () => { if (level().starter) setProgram(level().starter, true); });
    $('run-btn').addEventListener('click', run);
    $('step-btn').addEventListener('click', step);
    $('reset-btn').addEventListener('click', () => { stopRun(); resetRun(); });
    $('print-btn').addEventListener('click', () => { buildPrintSheet(); window.print(); });
    $('predict').addEventListener('change', () => { state.prediction = null; state.awaitingPrediction = false; renderWorld(currentEvent()); });
    const world = $('world');
    world.addEventListener('click', (e) => onWorldPick(e.target));
    world.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('pickable')) {
        e.preventDefault(); onWorldPick(e.target);
      }
    });
    state.parsed = PC.parse(state.program);
    applyText();
    window.PaperCodeApp = { state: state, setProgram: setProgram, selectLevel: selectLevel, setMode: setMode, run: run, step: step };
  }
  init();
})();
