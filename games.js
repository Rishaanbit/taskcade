'use strict';

// These games share the original queue, quest dialog, and reward ledger.
(() => {
  const TAU = Math.PI * 2;
  const dartCanvas = $('darts-game');
  const wheelCanvas = $('wheel-game');
  const dc = dartCanvas.getContext('2d');
  const wc = wheelCanvas.getContext('2d');
  const input = new Set();
  const categoryMarks = { school: '✦', clubs: '⚑', personal: '♡', sports: '●' };
  const dart = { mode: 'aim', time: 0, clock: 0, aim: { x: 480, y: 260 }, balloons: [], shot: null, pieces: [], hits: 0, throws: 0, hitId: null };
  const wheel = { mode: 'idle', angle: 0, velocity: 0, charge: 0, time: 0, slots: [], winner: -1, peg: -1, soundWait: 0 };
  let queueKey = '';
  let mobileLayout = null;
  let lastFrame = 0;

  function shuffled(items) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function busy() { return dart.mode !== 'aim' || wheel.mode !== 'idle'; }
  function playing(game) {
    return currentView === 'arcade' && currentGame === game && !document.hidden && !document.querySelector('dialog[open]');
  }
  function resizeGames() {
    const mobile = window.matchMedia('(max-width: 650px)').matches;
    if (mobile === mobileLayout || busy()) return;
    mobileLayout = mobile;
    dartCanvas.width = mobile ? 600 : 960;
    dartCanvas.height = mobile ? 620 : 520;
    wheelCanvas.width = mobile ? 600 : 960;
    wheelCanvas.height = mobile ? 660 : 560;
    dart.aim = { x: dartCanvas.width / 2, y: dartCanvas.height / 2 };
    rebuildDarts();
  }
  function rebuildDarts() {
    const tasks = shuffled(state.tasks).slice(0, 12);
    const w = dartCanvas.width, h = dartCanvas.height;
    const columns = mobileLayout ? 3 : 4;
    const rows = Math.max(1, Math.ceil(tasks.length / columns));
    dart.balloons = tasks.map((task, i) => ({
      id: task.id, category: task.category,
      baseX: 85 + ((i % columns) + .5) * ((w - 170) / columns),
      baseY: 45 + (Math.floor(i / columns) + .5) * ((h - 130) / rows),
      x: 0, y: 0, r: mobileLayout ? 42 : 43,
      seed: i * 1.73, color: palette[i % palette.length], popped: false
    }));
    positionBalloons();
  }
  function positionBalloons() {
    for (const balloon of dart.balloons) {
      const t = reduced ? 0 : dart.clock;
      balloon.x = balloon.baseX + Math.sin(t * .95 + balloon.seed) * (reduced ? 0 : 20);
      balloon.y = balloon.baseY + Math.sin(t * 1.35 + balloon.seed * 2) * (reduced ? 0 : 13);
    }
  }
  function rebuildWheel() {
    const tasks = shuffled(state.tasks).slice(0, 12);
    // A single queued task occupies every wedge; otherwise all wedges are equal.
    wheel.slots = tasks.length === 1 ? Array(6).fill(tasks[0]) : tasks;
    wheel.winner = -1;
  }
  function syncExtras() {
    resizeGames();
    const nextKey = state.tasks.map(task => task.id).join('|');
    if (nextKey !== queueKey && !busy()) {
      queueKey = nextKey;
      rebuildDarts();
      rebuildWheel();
    }
    const locked = isGameBusy();
    document.querySelectorAll('[data-game]').forEach(button => { button.disabled = locked; });
    $('darts-count').textContent = state.tasks.length > 12 ? '12 of ' + state.tasks.length + ' tasks' : state.tasks.length + ' balloons';
    $('darts-record').textContent = dart.hits + ' hits / ' + dart.throws + ' throws';
    $('wheel-count').textContent = state.tasks.length > 12 ? '12 of ' + state.tasks.length + ' tasks' : state.tasks.length + ' tasks';
    $('darts-empty').hidden = $('wheel-empty').hidden = state.tasks.length > 0 || !!state.active;
    $('throw-dart').disabled = locked || (!state.tasks.length && !state.active);
    $('spin-wheel').disabled = (locked && wheel.mode !== 'charge') || (!state.tasks.length && !state.active);
    $('throw-dart').textContent = state.active ? 'VIEW QUEST' : dart.mode === 'aim' ? 'THROW DART' : 'THROWING…';
    $('spin-wheel').textContent = state.active ? 'VIEW QUEST' : wheel.mode === 'charge' ? 'RELEASE TO SPIN' : wheel.mode === 'idle' ? 'HOLD TO SPIN' : 'SPINNING…';
    if (state.active) {
      $('darts-status').textContent = $('wheel-status').textContent = 'A task is in progress. Select View quest to open it.';
    } else {
      if (dart.mode === 'aim') $('darts-status').textContent = state.tasks.length ? 'Aim at a moving balloon, then click or tap to throw.' : 'Add a task below to load a balloon.';
      if (wheel.mode === 'idle') {
        $('wheel-status').textContent = state.tasks.length ? 'Hold the button or Space to charge, then release to spin.' : 'Add a task below to load the wheel.';
        $('wheel-readout').textContent = 'READY';
      }
    }
  }
  function switchGame(game) {
    if (!['claw', 'darts', 'wheel'].includes(game) || isGameBusy()) return;
    currentGame = game;
    keys.clear(); input.clear();
    for (const name of ['claw', 'darts', 'wheel']) $(name + '-panel').hidden = name !== game;
    document.querySelectorAll('[data-game]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.game === game)));
    $('game-title').textContent = { claw: 'Claw machine', darts: 'Balloon darts', wheel: 'Prize wheel' }[game];
    sync();
  }
  function captureQuest(id) {
    if (state.active) return;
    const task = state.tasks.find(item => item.id === id);
    if (!task) { sync(); return; }
    state.active = task;
    state.tasks = state.tasks.filter(item => item.id !== id);
    save();
    rebuildBalls();
    sync();
    openQuest();
  }
  function throwDart() {
    if (!playing('darts') || isGameBusy()) return;
    if (state.active) { openQuest(); return; }
    if (!dart.balloons.length) { $('task-input').focus(); return; }
    input.clear();
    dart.mode = 'flight'; dart.time = 0; dart.hitId = null;
    dart.shot = { x: dart.aim.x, y: dart.aim.y };
    dart.throws++;
    $('darts-status').textContent = 'The dart is in flight.';
    sound();
    sync();
  }
  function popBalloon(balloon) {
    balloon.popped = true;
    dart.hitId = balloon.id;
    dart.hits++;
    dart.mode = 'pop'; dart.time = 0;
    if (!reduced) for (let i = 0; i < 24; i++) {
      const a = i * TAU / 24;
      const speed = 90 + Math.random() * 190;
      dart.pieces.push({ x: balloon.x, y: balloon.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: .9, color: i % 3 ? balloon.color : '#fff3a3' });
    }
    sound('catch');
    $('darts-record').textContent = dart.hits + ' hits / ' + dart.throws + ' throws';
    $('darts-status').textContent = 'Balloon popped. Opening its task.';
  }
  function updateDarts(dt) {
    dart.clock += dt;
    positionBalloons();
    dart.time += dt;
    if (dart.mode === 'aim' && !state.active) {
      const speed = 290 * dt;
      dart.aim.x = Math.max(25, Math.min(dartCanvas.width - 25, dart.aim.x + ((input.has('right') ? 1 : 0) - (input.has('left') ? 1 : 0)) * speed));
      dart.aim.y = Math.max(30, Math.min(dartCanvas.height - 35, dart.aim.y + ((input.has('down') ? 1 : 0) - (input.has('up') ? 1 : 0)) * speed));
    } else if (dart.mode === 'flight' && dart.time >= .24) {
      const hit = dart.balloons.find(b => !b.popped && Math.pow((dart.shot.x - b.x) / b.r, 2) + Math.pow((dart.shot.y - b.y) / (b.r * 1.12), 2) <= 1);
      if (hit) popBalloon(hit);
      else { dart.mode = 'miss'; dart.time = 0; sound('miss'); $('darts-status').textContent = 'The dart missed. Aim at the center of a balloon to throw again.'; }
    } else if (dart.mode === 'miss' && dart.time >= .65) {
      dart.mode = 'aim'; dart.shot = null;
      sync();
      $('darts-status').textContent = 'The dart missed. Aim at the center of a balloon to throw again.';
    } else if (dart.mode === 'pop' && dart.time >= (reduced ? .15 : .7)) {
      const id = dart.hitId;
      dart.mode = 'aim'; dart.shot = null;
      captureQuest(id);
    }
    dart.pieces = dart.pieces.filter(p => p.life > 0);
    for (const p of dart.pieces) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; p.life -= dt; }
  }
  function beginCharge() {
    if (!playing('wheel') || isGameBusy()) return;
    if (state.active) { openQuest(); return; }
    if (!state.tasks.length) { $('task-input').focus(); return; }
    rebuildWheel();
    wheel.mode = 'charge'; wheel.time = 0; wheel.charge = .12;
    setPower(wheel.charge);
    $('wheel-status').textContent = 'Release the button or Space at the power you want.';
    $('wheel-readout').textContent = 'CHARGING';
    sync();
  }
  function releaseSpin() {
    if (wheel.mode !== 'charge') return;
    wheel.velocity = 10 + wheel.charge * 13;
    wheel.mode = 'spin'; wheel.time = 0; wheel.peg = -1;
    $('wheel-status').textContent = 'The segment beneath the pointer will select the task.';
    $('wheel-readout').textContent = 'SPINNING';
    sound(); sync();
  }
  function cancelCharge() {
    if (wheel.mode !== 'charge') return;
    wheel.mode = 'idle'; wheel.charge = 0;
    setPower(0); sync();
  }
  function setPower(amount) {
    const value = Math.round(amount * 100);
    $('wheel-power').setAttribute('aria-valuenow', String(value));
    $('wheel-power').querySelector('i').style.width = value + '%';
  }
  function selectedWedge() {
    return Math.floor((((-wheel.angle % TAU) + TAU) % TAU) / (TAU / wheel.slots.length)) % wheel.slots.length;
  }
  function updateWheel(dt) {
    wheel.time += dt;
    wheel.soundWait = Math.max(0, wheel.soundWait - dt);
    if (wheel.mode === 'charge') {
      wheel.charge = .12 + .88 * (1 - Math.abs((wheel.time * .85 % 2) - 1));
      setPower(wheel.charge);
    } else if (wheel.mode === 'spin') {
      const drag = reduced ? 32 : 4.8;
      const velocity = Math.max(0, wheel.velocity - drag * dt);
      wheel.angle += (wheel.velocity + velocity) * .5 * dt;
      wheel.velocity = velocity;
      const wedge = selectedWedge();
      if (wedge !== wheel.peg && wheel.soundWait === 0) { sound(); wheel.soundWait = .075; }
      wheel.peg = wedge;
      if (!velocity) {
        wheel.angle = (wheel.angle % TAU + TAU) % TAU;
        wheel.winner = selectedWedge();
        wheel.mode = 'result'; wheel.time = 0;
        $('wheel-readout').textContent = 'TASK SELECTED';
        $('wheel-status').textContent = 'The wheel has stopped. Opening the selected task.';
        sound('catch');
      }
    } else if (wheel.mode === 'result' && wheel.time > (reduced ? .15 : .85)) {
      const task = wheel.slots[wheel.winner];
      wheel.mode = 'idle'; wheel.charge = 0;
      setPower(0); captureQuest(task.id);
    }
  }
  function box(c, x, y, w, h, color) { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function path(c, points, color, width = 3) {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath();
    points.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  }
  function circle(c, x, y, radius, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, radius, 0, TAU); c.fill(); }
  function text(c, content, x, y, size, color) { c.fillStyle = color; c.font = 'bold ' + size + 'px monospace'; c.textAlign = 'center'; c.fillText(content, x, y); }
  function backdrop(c, w, h, accent) {
    const theme = themes.find(t => t.id === state.theme) || themes[0];
    box(c, 0, 0, w, h, theme.sky);
    const glow = c.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * .7);
    glow.addColorStop(0, accent); glow.addColorStop(1, '#15102200');
    c.fillStyle = glow; c.fillRect(0, 0, w, h);
    for (let y = 24; y < h; y += 28) for (let x = 22; x < w; x += 28) box(c, x, y, 2, 2, '#d8b5fa16');
    box(c, 0, h - 25, w, 25, '#100c1e'); box(c, 0, h - 28, w, 3, '#a56aae');
    for (let x = 8; x < w; x += 24) box(c, x, h - 15, 10, 5, '#725182');
  }
  function drawBalloon(b) {
    if (b.popped) return;
    const c = dc, r = b.r;
    c.save(); c.translate(b.x, b.y);
    path(c, [[0, r * 1.22], [-6, r * 1.55], [4, r * 1.8], [-3, r * 2]], '#c7abd366', 2);
    c.shadowColor = b.color + '44'; c.shadowBlur = reduced ? 0 : 14;
    c.fillStyle = b.color; c.beginPath(); c.ellipse(0, 0, r, r * 1.12, 0, 0, TAU); c.fill(); c.shadowBlur = 0;
    c.save(); c.clip();
    c.fillStyle = '#00000022'; c.beginPath(); c.ellipse(r * .65, r * .18, r * .4, r * 1.1, 0, 0, TAU); c.fill();
    c.fillStyle = '#ffffffaa'; c.beginPath(); c.ellipse(-r * .32, -r * .45, r * .14, r * .28, .5, 0, TAU); c.fill(); c.restore();
    c.beginPath(); c.ellipse(0, 0, r, r * 1.12, 0, 0, TAU); c.strokeStyle = '#171023'; c.lineWidth = 4; c.stroke();
    c.fillStyle = b.color; c.beginPath(); c.moveTo(0, r * 1.1); c.lineTo(-7, r * 1.35); c.lineTo(7, r * 1.35); c.closePath(); c.fill();
    text(c, categoryMarks[b.category], 0, 10, 27, '#342644');
    c.restore();
  }
  function drawDarts() {
    const w = dartCanvas.width, h = dartCanvas.height;
    backdrop(dc, w, h, '#21777b44');
    for (let x = 25; x < w; x += 42) {
      dc.fillStyle = palette[Math.floor(x / 42) % palette.length];
      dc.beginPath(); dc.moveTo(x, 0); dc.lineTo(x + 27, 0); dc.lineTo(x + 13, 23); dc.closePath(); dc.fill();
    }
    dart.balloons.forEach(drawBalloon);
    for (const p of dart.pieces) box(dc, p.x, p.y, 6, 9, p.color);
    if (!state.active && dart.balloons.length && dart.mode === 'aim') {
      const x = dart.aim.x, y = dart.aim.y;
      circle(dc, x, y, 4, '#fff6bd');
      dc.strokeStyle = '#fff6bd'; dc.lineWidth = 2; dc.beginPath(); dc.arc(x, y, 18, 0, TAU); dc.stroke();
      [[-29, 0, -12, 0], [12, 0, 29, 0], [0, -29, 0, -12], [0, 12, 0, 29]].forEach(p => path(dc, [[x + p[0], y + p[1]], [x + p[2], y + p[3]]], '#fff6bd', 3));
    }
    if (dart.shot && (dart.mode === 'flight' || dart.mode === 'miss')) {
      const p = dart.mode === 'flight' ? Math.min(1, dart.time / .24) : 1;
      const startX = w / 2, startY = h + 30;
      const x = startX + (dart.shot.x - startX) * p, y = startY + (dart.shot.y - startY) * p;
      dc.save(); dc.translate(x, y); dc.rotate(Math.atan2(dart.shot.y - startY, dart.shot.x - startX) + Math.PI / 2);
      const scale = 1.7 - p; dc.scale(scale, scale);
      path(dc, [[0, 3], [0, 60]], '#dfe7f4', 6);
      dc.fillStyle = '#ff6ebc'; dc.beginPath(); dc.moveTo(0, 43); dc.lineTo(-15, 68); dc.lineTo(0, 59); dc.lineTo(15, 68); dc.closePath(); dc.fill();
      path(dc, [[0, -10], [0, 8]], '#fff5cf', 3); dc.restore();
    }
    if (state.active) text(dc, 'TASK IN PROGRESS', w / 2, h - 52, mobileLayout ? 22 : 19, '#fce7af');
  }
  function drawWheel() {
    const w = wheelCanvas.width, h = wheelCanvas.height;
    const cx = w / 2, cy = h / 2 - (mobileLayout ? 0 : 3), r = Math.min(w * .35, h * .39);
    backdrop(wc, w, h, '#9c49602d');
    for (const [x, y] of [[w * .12, h * .25], [w * .86, h * .3], [w * .16, h * .7], [w * .87, h * .72]]) {
      path(wc, [[x - 7, y], [x + 7, y]], '#df8bd888', 3); path(wc, [[x, y - 7], [x, y + 7]], '#df8bd888', 3);
    }
    box(wc, cx - 34, cy + r - 20, 68, h - (cy + r) + 5, '#795078');
    box(wc, cx - 63, h - 37, 126, 10, '#bd81a3');
    circle(wc, cx + 5, cy + 9, r + 27, '#090817');
    circle(wc, cx, cy, r + 23, '#e3a96a'); circle(wc, cx, cy, r + 15, '#65415b');
    for (let i = 0; i < 40; i++) {
      const a = i * TAU / 40;
      const on = reduced || wheel.mode === 'idle' || (i + Math.floor(wheel.time * 12)) % 3 !== 0;
      circle(wc, cx + Math.cos(a) * (r + 16), cy + Math.sin(a) * (r + 16), 3.5, on ? '#fff1a2' : '#805d5c');
    }
    const slots = wheel.slots.length ? wheel.slots : Array(8).fill(null);
    const step = TAU / slots.length;
    for (let i = 0; i < slots.length; i++) {
      const a = wheel.angle - Math.PI / 2 + i * step;
      wc.beginPath(); wc.moveTo(cx, cy); wc.arc(cx, cy, r + 4, a, a + step); wc.closePath();
      wc.fillStyle = wheel.slots.length ? palette[i % palette.length] : '#42314e'; wc.fill();
      wc.lineWidth = 3; wc.strokeStyle = '#32203f'; wc.stroke();
      if (wheel.mode === 'result' && i === wheel.winner) { wc.fillStyle = '#ffffff77'; wc.fill(); wc.lineWidth = 7; wc.strokeStyle = '#fff4af'; wc.stroke(); }
      wc.save(); wc.translate(cx, cy); wc.rotate(a + step / 2);
      text(wc, slots[i] ? categoryMarks[slots[i].category] : '·', r * .7, 10, Math.min(34, r * step * .3), '#36233f');
      wc.restore();
    }
    circle(wc, cx + 3, cy + 4, 43, '#00000044'); circle(wc, cx, cy, 43, '#fae1a1'); circle(wc, cx, cy, 34, '#44263f'); text(wc, '★', cx, cy + 13, 38, '#ffe78e');
    // The fixed pointer determines the winning wedge, rather than a second random choice.
    wc.fillStyle = '#130e23'; wc.beginPath(); wc.moveTo(cx - 19, cy - r - 40); wc.lineTo(cx + 19, cy - r - 40); wc.lineTo(cx, cy - r + 21); wc.closePath(); wc.fill();
    wc.fillStyle = '#fff0a2'; wc.beginPath(); wc.moveTo(cx - 12, cy - r - 35); wc.lineTo(cx + 12, cy - r - 35); wc.lineTo(cx, cy - r + 12); wc.closePath(); wc.fill();
    if (state.active) text(wc, 'TASK IN PROGRESS', cx, h - 51, mobileLayout ? 22 : 19, '#fce7af');
  }
  function frame(now) {
    const dt = Math.min((now - lastFrame) / 1000 || 0, .035); lastFrame = now;
    if (playing('darts')) updateDarts(dt);
    if (playing('wheel')) updateWheel(dt);
    if (currentView === 'arcade') {
      if (currentGame === 'darts') drawDarts();
      if (currentGame === 'wheel') drawWheel();
    }
    requestAnimationFrame(frame);
  }
  function aimFromPointer(e) {
    const bounds = dartCanvas.getBoundingClientRect();
    dart.aim.x = Math.max(0, Math.min(dartCanvas.width, (e.clientX - bounds.left) * dartCanvas.width / bounds.width));
    dart.aim.y = Math.max(0, Math.min(dartCanvas.height, (e.clientY - bounds.top) * dartCanvas.height / bounds.height));
  }
  const directions = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' };
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (currentGame === 'claw' || !playing(currentGame) || e.target.closest('[role="tablist"], .game-picker')) return;
    if (currentGame === 'darts') {
      const direction = directions[e.key] || directions[e.key.toLowerCase()];
      if (direction) { e.preventDefault(); input.add(direction); }
      if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) throwDart(); }
    } else if (e.code === 'Space' && (e.target.tagName !== 'BUTTON' || e.target === $('spin-wheel'))) {
      e.preventDefault(); if (!e.repeat) beginCharge();
    }
  });
  document.addEventListener('keyup', e => {
    const direction = directions[e.key] || directions[e.key.toLowerCase()];
    if (direction) input.delete(direction);
    if (e.code === 'Space' && wheel.mode === 'charge') { e.preventDefault(); releaseSpin(); }
  });
  dartCanvas.addEventListener('pointermove', e => { if (dart.mode === 'aim') aimFromPointer(e); });
  dartCanvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    e.preventDefault(); dartCanvas.focus({preventScroll:true}); aimFromPointer(e); throwDart();
  });
  $('throw-dart').addEventListener('click', throwDart);
  const spinButton = $('spin-wheel');
  spinButton.addEventListener('pointerdown', e => {
    if (e.button !== 0 || spinButton.disabled) return;
    e.preventDefault(); spinButton.setPointerCapture(e.pointerId); wheelCanvas.focus({preventScroll:true}); beginCharge();
  });
  spinButton.addEventListener('pointerup', e => { e.preventDefault(); releaseSpin(); });
  spinButton.addEventListener('pointercancel', cancelCharge);
  spinButton.addEventListener('lostpointercapture', cancelCharge);
  spinButton.addEventListener('click', e => { if (e.detail === 0) { beginCharge(); releaseSpin(); } });
  document.querySelectorAll('[data-game]').forEach(button => button.addEventListener('click', () => switchGame(button.dataset.game)));
  function pauseInput() { input.clear(); cancelCharge(); }
  window.addEventListener('blur', pauseInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseInput(); });
  window.addEventListener('resize', () => { resizeGames(); });
  window.arcadeGames = { sync: syncExtras, isBusy: busy, pauseInput };
  syncExtras();
  requestAnimationFrame(frame);
})();
