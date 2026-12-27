/*
 * 把玩家的畫變成動畫
 *   玩家的畫（512×512 透明底）跟模板同一個座標，所以知道尾巴、翅膀、嘴巴、輪子在哪裡，
 *   可以把那一塊切下來單獨轉動；身體用「切條」做波浪（魚游、花草搖）。
 *   每種畫有自己的動作與場景：走路、游泳、飛、跳、搖擺、噴發、飄浮、說話、發射、航行、開車。
 */
(function () {
  'use strict';
  var W = 960, H = 540, GROUND = 452;
  var rnd = function (a, b) { return a + Math.random() * (b - a); };

  // ---------- 畫玩家的畫 ----------
  function partPath(c, p, g) { g = g || 0; if (p.c) { c.moveTo(p.c[0] + p.c[2] + g, p.c[1]); c.arc(p.c[0], p.c[1], p.c[2] + g, 0, Math.PI * 2); } else c.rect(p.r[0] - g, p.r[1] - g, p.r[2] + g * 2, p.r[3] + g * 2); }
  function drawArt(c, img, d, o) {
    var k = o.size / 400, parts = d.parts || {}, names = Object.keys(parts);
    c.save();
    c.translate(o.x, o.y); c.rotate(o.rot || 0); c.scale(k * (o.sx || 1) * (o.flip ? -1 : 1), k * (o.sy || 1)); c.translate(-200, -200);
    // 身體（挖掉會動的部位）
    c.save();
    if (names.length) { c.beginPath(); c.rect(-60, -60, 520, 520); names.forEach(function (n) { partPath(c, parts[n]); }); c.clip('evenodd'); }
    if (o.wave) waveDraw(c, img, o.wave); else c.drawImage(img, 0, 0, 400, 400);
    c.restore();
    // 部位
    names.forEach(function (n) {
      var p = parts[n], m = (o.parts || {})[n] || {};
      c.save();
      c.translate(p.p[0] + (m.dx || 0), p.p[1] + (m.dy || 0)); c.rotate(m.rot || 0); c.scale(m.sx || 1, m.sy || 1); c.translate(-p.p[0], -p.p[1]);
      c.beginPath(); partPath(c, p, 1.5); c.clip();    // 比挖掉的洞大一點，接縫才不會有細線
      c.drawImage(img, 0, 0, 400, 400);
      c.restore();
    });
    c.restore();
  }
  // 切條波浪：axis 'y' 每一直條上下位移（游泳）；axis 'x' 每一橫條左右位移（搖擺，越上面晃越大）
  function waveDraw(c, img, w) {
    var S = img.width / 400, step = 4;
    for (var v = 0; v < 400; v += step) {
      if (w.axis === 'y') { var dy = w.amp * Math.sin(v / 400 * Math.PI * 2 * w.freq + w.phase) * (w.weight ? w.weight(v) : 1); c.drawImage(img, v * S, 0, step * S + 1, 400 * S, v, dy, step + 0.6, 400); }
      else { var t = 1 - v / 400, dx = w.amp * Math.pow(t, 1.6) * w.phase; c.drawImage(img, 0, v * S, 400 * S, step * S + 1, dx, v, 400, step + 0.6); }
    }
  }

  // ---------- 粒子 ----------
  function Particles() { this.list = []; }
  Particles.prototype.add = function (p) { p.age = 0; this.list.push(p); };
  Particles.prototype.step = function (c, dt) {
    this.list = this.list.filter(function (p) {
      p.age += dt; if (p.age > p.life) return false;
      p.vx += (p.ax || 0) * dt; p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot = (p.rot || 0) + (p.spin || 0) * dt;
      var a = 1 - p.age / p.life; c.save(); c.globalAlpha = Math.min(1, a * 1.6) * (p.alpha || 1); c.translate(p.x, p.y); c.rotate(p.rot);
      var s = p.grow ? p.size * (1 + p.age * p.grow) : p.size;
      if (p.text) { c.fillStyle = p.color; c.font = 'bold ' + s + 'px "Microsoft JhengHei", sans-serif'; c.textAlign = 'center'; c.fillText(p.text, 0, 0); }
      else if (p.shape === 'leaf') { c.fillStyle = p.color; c.beginPath(); c.ellipse(0, 0, s, s * 0.5, 0, 0, Math.PI * 2); c.fill(); }
      else if (p.shape === 'drop') { c.strokeStyle = p.color; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, s); c.stroke(); }
      else if (p.shape === 'ring') { c.strokeStyle = p.color; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.stroke(); }
      else if (p.shape === 'star') { star(c, s, p.color); }
      else { c.fillStyle = p.color; c.beginPath(); c.arc(0, 0, s, 0, Math.PI * 2); c.fill(); }
      c.restore();
      return true;
    });
  };
  function star(c, s, col) { c.fillStyle = col; c.beginPath(); for (var i = 0; i < 8; i++) { var r = i % 2 ? s * 0.4 : s, a = i * Math.PI / 4; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); }

  // ---------- 場景 ----------
  function grad(c, y0, y1, a, b) { var g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
  function cloudShape(c, x, y, s) { c.beginPath(); [[0, 0, 30], [28, -12, 26], [55, 0, 28], [26, 10, 26]].forEach(function (q) { c.moveTo(x + q[0] * s + q[2] * s, y + q[1] * s); c.arc(x + q[0] * s, y + q[1] * s, q[2] * s, 0, Math.PI * 2); }); c.fill(); }
  function sky(c, t, top, bot) {
    c.fillStyle = grad(c, 0, H, top || '#8fd3ff', bot || '#eaf8ff'); c.fillRect(0, 0, W, H);
    c.save(); c.translate(820, 90); c.rotate(t * 0.2); c.fillStyle = 'rgba(255,214,90,.35)';
    for (var i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.fillRect(48, -4, 26, 8); }
    c.restore(); c.fillStyle = '#ffd65a'; c.beginPath(); c.arc(820, 90, 40, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.92)';
    [[0, 70, 1], [380, 120, 0.8], [650, 60, 1.1]].forEach(function (q, i) { var x = ((q[0] + t * (14 + i * 6)) % (W + 240)) - 160; cloudShape(c, x, q[1], q[2]); });
  }
  function hills(c, t, off) {
    off = off || 0;
    c.fillStyle = '#a8d98a'; c.beginPath(); c.moveTo(0, 400);
    for (var x = 0; x <= W; x += 20) c.lineTo(x, 380 - 30 * Math.sin((x + off * 0.3) / 140));
    c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = '#7cc463'; c.fillRect(0, GROUND - 20, W, H);
    c.fillStyle = '#6ab352'; c.fillRect(0, GROUND + 30, W, H);
    for (var i = 0; i < 26; i++) { var fx = ((i * 97 + off) % (W + 40) + W + 40) % (W + 40) - 20, fy = GROUND - 6 + (i * 37 % 60); c.fillStyle = ['#fff', '#ffd54f', '#f48fb1'][i % 3]; c.beginPath(); c.arc(fx, fy, 3.5, 0, Math.PI * 2); c.fill(); }
  }
  var SCENES = {
    sky: { back: function (c, t) { sky(c, t); c.fillStyle = '#a8d98a'; c.beginPath(); c.moveTo(0, 500); for (var x = 0; x <= W; x += 20) c.lineTo(x, 490 - 20 * Math.sin(x / 120)); c.lineTo(W, H); c.lineTo(0, H); c.fill(); } },
    meadow: { back: function (c, t) { sky(c, t); hills(c, t); } },
    sea: {
      back: function (c, t) {
        c.fillStyle = grad(c, 0, H, '#3aa6d8', '#0d4c7a'); c.fillRect(0, 0, W, H);
        c.save(); c.globalAlpha = 0.12; c.fillStyle = '#fff';
        for (var i = 0; i < 5; i++) { var x = 120 + i * 190 + Math.sin(t * 0.5 + i) * 30; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 60, 0); c.lineTo(x - 40, H); c.lineTo(x - 90, H); c.fill(); }
        c.restore();
        c.fillStyle = '#e8d29a'; c.beginPath(); c.moveTo(0, 500); for (var x2 = 0; x2 <= W; x2 += 30) c.lineTo(x2, 495 - 12 * Math.sin(x2 / 90)); c.lineTo(W, H); c.lineTo(0, H); c.fill();
        for (var k = 0; k < 9; k++) {
          var bx = 40 + k * 110, sw = Math.sin(t * 1.5 + k) * 18; c.strokeStyle = k % 2 ? '#2e8b57' : '#3cb371'; c.lineWidth = 9; c.lineCap = 'round';
          c.beginPath(); c.moveTo(bx, 505); c.quadraticCurveTo(bx + sw, 450, bx - sw * 0.5, 400 + (k % 3) * 20); c.stroke();
        }
      }
    },
    dusk: { back: function (c, t) { c.fillStyle = grad(c, 0, H, '#3b2a5a', '#f08a4b'); c.fillRect(0, 0, W, H); c.fillStyle = '#5a3d55'; c.beginPath(); c.moveTo(0, 420); [[120, 330], [260, 400], [420, 320], [600, 410], [780, 330], [960, 400]].forEach(function (p) { c.lineTo(p[0], p[1]); }); c.lineTo(W, H); c.lineTo(0, H); c.fill(); c.fillStyle = '#3e2e2a'; c.fillRect(0, GROUND, W, H); } },
    stage: {
      back: function (c, t) {
        c.fillStyle = '#2b1d16'; c.fillRect(0, 0, W, H);
        c.fillStyle = '#6b4a2e'; c.fillRect(0, 470, W, 70); c.fillStyle = 'rgba(0,0,0,.18)'; for (var i = 0; i < W; i += 60) c.fillRect(i, 470, 2, 70);
        var g = c.createRadialGradient(330, 300, 20, 330, 300, 330); g.addColorStop(0, 'rgba(255,240,200,.45)'); g.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        [0, 1].forEach(function (s) { c.fillStyle = '#8e1f24'; c.beginPath(); var x0 = s ? W : 0, dx = s ? -1 : 1; c.moveTo(x0, 0); c.lineTo(x0 + dx * 110, 0); c.quadraticCurveTo(x0 + dx * 60, 260, x0 + dx * (90 + Math.sin(t) * 4), H); c.lineTo(x0, H); c.fill(); c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 3; for (var k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x0 + dx * k * 26, 0); c.quadraticCurveTo(x0 + dx * k * 16, 260, x0 + dx * k * 22, H); c.stroke(); } });
        c.fillStyle = '#7a1a1f'; c.fillRect(0, 0, W, 34); c.fillStyle = '#c9a24a'; c.fillRect(0, 34, W, 5);
      }
    },
    launch: {
      back: function (c, t, st) {
        var h = Math.min(1, (st.alt || 0) / 2400);
        c.fillStyle = grad(c, 0, H, mix('#8fd3ff', '#060a24', h), mix('#eaf8ff', '#1b1f4a', h)); c.fillRect(0, 0, W, H);
        if (h > 0.25) { c.fillStyle = 'rgba(255,255,255,' + (h - 0.25) + ')'; for (var i = 0; i < 80; i++) { var sx = (i * 137) % W, sy = ((i * 89 + (st.alt || 0) * 0.15) % H); c.fillRect(sx, sy, 2, 2); } }
        var gy = GROUND + (st.alt || 0) * 0.6;
        if (gy < H + 40) { c.fillStyle = '#7cc463'; c.fillRect(0, gy - 10, W, H); c.fillStyle = '#9e9e9e'; c.fillRect(380, gy - 18, 200, 14); c.fillStyle = '#757575'; c.fillRect(395, gy - 140, 10, 124); }
        c.fillStyle = 'rgba(255,255,255,' + (0.9 * (1 - h)) + ')';
        [[100, 120], [600, 80], [780, 200]].forEach(function (q, i) { cloudShape(c, q[0], ((q[1] + (st.alt || 0) * (0.4 + i * 0.15)) % (H + 200)) - 60, 1); });
      }
    },
    ocean: {
      back: function (c, t) { sky(c, t, '#7fc8f5', '#e4f5ff'); c.fillStyle = '#2f86c9'; c.fillRect(0, 360, W, H); },
      front: function (c, t) {
        [['#3d97d8', 372, 0.9, 14], ['#2a78bb', 400, 1.3, 18]].forEach(function (w, i) {
          c.fillStyle = w[0]; c.beginPath(); c.moveTo(0, H);
          for (var x = 0; x <= W; x += 10) c.lineTo(x, w[1] + Math.sin(x / 60 + t * w[2] * 2 + i) * w[3] * 0.5 + 40);
          c.lineTo(W, H); c.fill();
        });
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3;
        for (var k = 0; k < 6; k++) { var x0 = ((k * 170 + t * 40) % (W + 100)) - 50; c.beginPath(); c.arc(x0, 470 + (k % 2) * 30, 14, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      }
    },
    road: {
      back: function (c, t, st) {
        var off = (st.dist || 0);
        sky(c, t);
        c.fillStyle = '#a8d98a'; c.beginPath(); c.moveTo(0, 360); for (var x = 0; x <= W; x += 20) c.lineTo(x, 350 - 40 * Math.sin((x + off * 0.15) / 170)); c.lineTo(W, H); c.lineTo(0, H); c.fill();
        for (var i = 0; i < 7; i++) { var tx = ((i * 170 - off * 0.5) % (W + 170) + W + 170) % (W + 170) - 85; c.fillStyle = '#7b5233'; c.fillRect(tx - 6, 330, 12, 50); c.fillStyle = '#4caf50'; c.beginPath(); c.arc(tx, 320, 34, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#7cc463'; c.fillRect(0, 380, W, 30);
        c.fillStyle = '#555b62'; c.fillRect(0, 405, W, 110); c.fillStyle = '#e0e0e0'; c.fillRect(0, 405, W, 5); c.fillRect(0, 510, W, 5);
        c.fillStyle = '#ffeb3b'; for (var k = 0; k < 9; k++) { var lx = ((k * 140 - off) % (W + 140) + W + 140) % (W + 140) - 70; c.fillRect(lx, 458, 70, 7); }
        c.fillStyle = '#6ab352'; c.fillRect(0, 515, W, 30);
      }
    }
  };
  function mix(a, b, t) { var p = function (h, i) { return parseInt(h.substr(1 + i * 2, 2), 16); }; return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(p(a, i) * (1 - t) + p(b, i) * t); }).join(',') + ')'; }

  // ---------- 動作 ----------
  // 模板座標 → 舞台座標
  function T(o, x, y) { var k = o.size / 400, sx = (o.flip ? -1 : 1) * (o.sx || 1) * k, sy = (o.sy || 1) * k, c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), dx = (x - 200) * sx, dy = (y - 200) * sy; return { x: o.x + dx * c - dy * s, y: o.y + dx * s + dy * c }; }
  function bottom(d) { return { cat: 340, elephant: 352, rabbit: 372, sunflower: 392, tree: 392, volcano: 380 }[d.id] || 360; }
  var ANIMS = {
    walk: function (st, t, dt) {
      var o = st.o, sp = st.d.id === 'elephant' ? 60 : 90; o.size = st.d.id === 'elephant' ? 330 : 280;
      st.x = (st.x == null ? 300 : st.x) + st.dir * sp * dt;
      if (st.x > 760) st.dir = -1; if (st.x < 200) st.dir = 1;
      var step = t * (st.d.id === 'elephant' ? 5 : 8);
      o.x = st.x; o.flip = st.dir < 0; o.rot = Math.sin(step) * 0.035;
      o.y = GROUND - (bottom(st.d) - 200) * o.size / 400 - Math.abs(Math.sin(step)) * 7;
      o.parts = { tail: { rot: Math.sin(t * 6) * 0.35 }, trunk: { rot: Math.sin(t * 2.2) * 0.28 } };
      shadow(st, o, 0.55);
      if (Math.random() < dt * 3) st.p.add({ x: o.x - st.dir * o.size * 0.35, y: GROUND - 4, vx: -st.dir * 20, vy: -15, size: 4, grow: 1.5, color: 'rgba(160,140,100,.5)', life: 0.8 });
    },
    swim: function (st, t, dt) {
      var o = st.o; o.size = 300;
      var nx = 480 + Math.sin(t * 0.35) * 300, ny = 260 + Math.sin(t * 1.1) * 50;
      o.flip = nx < (st.px || nx); st.px = nx; o.x = nx; o.y = ny; o.rot = Math.cos(t * 1.1) * 0.12 * (o.flip ? -1 : 1);
      o.wave = { axis: 'y', amp: 7, freq: 1.1, phase: -t * 7, weight: function (v) { return 1 - v / 420; } };
      o.parts = { tail: { rot: Math.sin(t * 7) * 0.32 } };
      if (Math.random() < dt * 2.5) { var m = T(o, 322, 205); st.p.add({ x: m.x, y: m.y, vx: rnd(-10, 10), vy: -40, size: rnd(4, 9), shape: 'ring', color: 'rgba(255,255,255,.8)', life: 2.5 }); }
    },
    fly: function (st, t, dt) {
      var o = st.o; o.size = 230;
      var nx = 480 + Math.sin(t * 0.45) * 330, ny = 200 + Math.sin(t * 0.9) * 70;
      o.flip = nx < (st.px || nx); st.px = nx; o.x = nx; o.y = ny + Math.sin(t * 9) * 4; o.rot = Math.cos(t * 0.9) * 0.15 * (o.flip ? -1 : 1);
      o.parts = { wing: { rot: -0.6 * Math.abs(Math.sin(t * 8)) + 0.15 } };
      if (Math.random() < dt * 1.5) { var m = T(o, 150, 215); st.p.add({ x: m.x, y: m.y, vx: 0, vy: 30, size: 6, shape: 'leaf', color: 'rgba(255,255,255,.7)', spin: 3, life: 1.4 }); }
    },
    hop: function (st, t, dt) {
      var o = st.o; o.size = 250;
      var T0 = 1.15, ph = (t % T0) / T0, air = ph > 0.18 && ph < 0.9, q = air ? (ph - 0.18) / 0.72 : 0;
      if (air) st.x = (st.x == null ? 480 : st.x) + st.dir * 130 * dt; else if (st.x == null) st.x = 480;
      if (st.x > 760) st.dir = -1; if (st.x < 200) st.dir = 1;
      var hgt = air ? Math.sin(q * Math.PI) * 120 : 0, squash = air ? 1 : 0.86;
      o.x = st.x; o.sy = air ? 1.05 : squash; o.sx = air ? 0.96 : 1.1; o.flip = st.dir < 0;
      o.y = GROUND - (bottom(st.d) - 200) * o.size / 400 * o.sy - hgt;
      o.rot = air ? (q - 0.5) * 0.25 * st.dir : 0;
      o.parts = { ears: { sy: 1 + (air ? -0.06 : 0.1) * Math.cos(t * 10), rot: air ? -0.1 * st.dir : 0 } };
      shadow(st, o, 0.5 * (1 - hgt / 260));
      if (!air && st.wasAir) for (var i = 0; i < 6; i++) st.p.add({ x: o.x + rnd(-40, 40), y: GROUND - 2, vx: rnd(-60, 60), vy: rnd(-60, -20), g: 120, size: 3, color: '#7cc463', life: 0.6 });
      st.wasAir = air;
    },
    sway: function (st, t, dt) {
      var o = st.o, tree = st.d.id === 'tree'; o.size = tree ? 380 : 360; o.x = 480;
      o.y = GROUND + 10 - (bottom(st.d) - 200) * o.size / 400;
      o.wave = { axis: 'x', amp: tree ? 14 : 22, phase: Math.sin(t * 1.4) };
      o.parts = { head: { rot: Math.sin(t * 1.4 - 0.4) * 0.12, dx: Math.sin(t * 1.4) * 10 } };
      if (tree && Math.random() < dt * 1.6) { var m = T(o, rnd(100, 300), rnd(80, 200)); st.p.add({ x: m.x, y: m.y, vx: rnd(-20, 20), vy: 25, ax: Math.sin(t) * 10, size: 7, shape: 'leaf', color: Math.random() < 0.2 ? '#e53935' : '#5cb85c', spin: rnd(-3, 3), life: 4 }); }
      if (!tree && Math.random() < dt * 0.8) st.p.add({ x: rnd(100, 860), y: rnd(120, 400), vx: rnd(-20, 20), vy: rnd(-10, 10), size: 5, shape: 'star', color: '#fff59d', spin: 2, life: 2 });
    },
    erupt: function (st, t, dt) {
      var o = st.o, cyc = t % 7, on = cyc > 2 && cyc < 5.5, rumble = cyc > 1.2 && cyc < 5.8;
      o.size = 400; o.x = 480 + (rumble ? rnd(-3, 3) : 0); o.y = GROUND + 8 - (bottom(st.d) - 200) * o.size / 400 + (rumble ? rnd(-2, 2) : 0);
      var m = T(o, 200, 166);
      if (on) for (var i = 0; i < 4; i++) st.p.add({ x: m.x + rnd(-14, 14), y: m.y, vx: rnd(-130, 130), vy: rnd(-420, -220), g: 380, size: rnd(4, 9), color: ['#ff7043', '#ffa726', '#d84315', '#ffee58'][i], life: 2.2 });
      if (Math.random() < dt * (on ? 8 : 2)) st.p.add({ x: m.x + rnd(-10, 10), y: m.y - 10, vx: rnd(-15, 25), vy: rnd(-60, -35), size: rnd(10, 18), grow: 1.2, color: on ? 'rgba(90,80,80,.55)' : 'rgba(150,150,150,.4)', life: 3.5 });
    },
    float: function (st, t, dt) {
      var o = st.o; o.size = 440; o.x = 480 + Math.sin(t * 0.5) * 30; o.y = 300 + Math.sin(t * 1.2) * 14;
      [[70, 330], [330, 330]].forEach(function (q) { if (Math.random() < dt * 9) { var m = T(o, q[0] + rnd(-40, 40), q[1]); st.p.add({ x: m.x, y: m.y, vx: 0, vy: 260, size: 10, shape: 'drop', color: 'rgba(80,160,230,.8)', life: 0.9 }); } });
      if (Math.random() < dt * 1.5) st.p.add({ x: rnd(80, 880), y: rnd(40, 300), vx: 0, vy: 0, size: 6, shape: 'star', color: '#fff59d', spin: 2, life: 1.5 });
    },
    talk: function (st, t, dt) {
      var o = st.o; o.size = 430; o.x = 300; o.y = 290 + Math.sin(t * 2) * 4; o.rot = Math.sin(t * 1.3) * 0.03;
      var q = st.d.quote || '', cps = 7, hold = 3, len = q.length, cyc = len / cps + hold, ph = t % cyc, shown = Math.min(len, Math.floor(ph * cps)), talking = shown < len && ph > 0.2;
      var blink = (t % 3.3) < 0.14;
      o.parts = { mouth: { sy: talking ? 1 + 0.32 * Math.abs(Math.sin(t * 13)) : 1 }, eyes: { sy: blink ? 0.12 : 1 } };
      st.bubble = { text: q.slice(0, shown), full: q };
      if (Math.random() < dt * 1.2 && st.d.float) st.p.add({ x: rnd(500, 900), y: 520, vx: rnd(-10, 10), vy: -45, text: st.d.float[Math.floor(Math.random() * st.d.float.length)], size: rnd(22, 36), color: 'rgba(255,230,170,.85)', life: 6 });
    },
    launch: function (st, t, dt) {
      var o = st.o, cyc = t % 10, k = cyc < 2 ? 0 : cyc - 2;
      o.size = 280; st.alt = k > 0 ? 18 * k * k * 6 : 0;
      var lift = Math.min(260, st.alt * 0.6);
      o.x = 480 + (cyc < 2.5 ? rnd(-2, 2) : Math.sin(t * 3) * 6);
      o.y = GROUND - 20 - (330 - 200) * o.size / 400 - lift;
      o.rot = 0;
      var n = T(o, 200, 334), fire = cyc > 1.2;
      if (fire) for (var i = 0; i < 5; i++) st.p.add({ x: n.x + rnd(-12, 12), y: n.y, vx: rnd(-40, 40), vy: rnd(180, 320), size: rnd(6, 12), color: ['#ffee58', '#ffa726', '#ff7043', '#fff59d', '#ef5350'][i], life: 0.5 });
      if (cyc < 3.5 && Math.random() < dt * 14) st.p.add({ x: n.x + rnd(-60, 60), y: GROUND - 10, vx: rnd(-80, 80), vy: rnd(-20, 0), size: rnd(12, 22), grow: 1, color: 'rgba(230,230,230,.7)', life: 2 });
      st.fade = cyc > 9.3 ? (cyc - 9.3) / 0.7 : cyc < 0.3 ? 1 - cyc / 0.3 : 0;
    },
    sail: function (st, t, dt) {
      var o = st.o; o.size = 360; o.x = 480 + Math.sin(t * 0.3) * 60; o.y = 290 + Math.sin(t * 1.5) * 9; o.rot = Math.sin(t * 1.2) * 0.07;
      st.gulls = t;
    },
    drive: function (st, t, dt) {
      var o = st.o; o.size = 330; st.dist = (st.dist || 0) + dt * 320;
      o.x = 470 + Math.sin(t * 0.5) * 20; o.y = 482 - (310 - 200) * o.size / 400 - Math.abs(Math.sin(t * 18)) * 2; o.rot = Math.sin(t * 9) * 0.008;
      o.parts = { w1: { rot: t * 9 }, w2: { rot: t * 9 } };
      if (Math.random() < dt * 6) { var m = T(o, 36, 258); st.p.add({ x: m.x, y: m.y, vx: rnd(-90, -50), vy: rnd(-20, 0), size: rnd(5, 9), grow: 1.4, color: 'rgba(200,200,200,.6)', life: 1 }); }
    }
  };
  function shadow(st, o, a) { st.shadow = { x: o.x, w: o.size * 0.42, a: Math.max(0.1, a) }; }

  // ---------- 播放器 ----------
  SD.Anim = function (canvas, d, img) {
    var c = canvas.getContext('2d'), st = { d: d, img: img, o: { x: 480, y: 270, size: 300 }, dir: 1, p: new Particles() }, t0 = performance.now(), last = t0, raf = 0, alive = true;
    canvas.width = W; canvas.height = H;
    var scene = SCENES[d.bg] || SCENES.meadow, anim = ANIMS[d.anim] || ANIMS.float;
    function frame(now) {
      if (!alive) return;
      var t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      st.o.wave = null; st.o.parts = null; st.o.sx = st.o.sy = 1; st.shadow = null; st.bubble = null;
      anim(st, t, dt);
      scene.back(c, t, st);
      if (st.shadow) { c.fillStyle = 'rgba(0,0,0,' + (0.18 * st.shadow.a) + ')'; c.beginPath(); c.ellipse(st.shadow.x, GROUND + 2, st.shadow.w, 10, 0, 0, Math.PI * 2); c.fill(); }
      if (d.anim === 'sail') gulls(c, t);
      st.p.step(c, dt);
      drawArt(c, img, d, st.o);
      if (scene.front) scene.front(c, t, st);
      if (st.bubble) bubble(c, st.bubble);
      if (st.fade) { c.fillStyle = 'rgba(255,255,255,' + st.fade + ')'; c.fillRect(0, 0, W, H); }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    SD._player = st;
    return { stop: function () { alive = false; cancelAnimationFrame(raf); }, _st: st };
  };
  function gulls(c, t) { c.strokeStyle = '#37474f'; c.lineWidth = 3; for (var i = 0; i < 3; i++) { var x = ((t * 50 + i * 300) % (W + 100)) - 50, y = 90 + i * 30 + Math.sin(t * 2 + i) * 10, f = Math.sin(t * 6 + i) * 6; c.beginPath(); c.moveTo(x - 14, y - f); c.quadraticCurveTo(x - 6, y - 8, x, y); c.quadraticCurveTo(x + 6, y - 8, x + 14, y - f); c.stroke(); } }
  function bubble(c, b) {
    var x = 550, y = 90, w = 380, lines = wrap(b.full, 9), h = 50 + lines.length * 40;
    c.fillStyle = 'rgba(255,255,255,.96)'; c.strokeStyle = '#3a3129'; c.lineWidth = 3;
    c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, 22) : c.rect(x, y, w, h); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x + 40, y + h - 2); c.lineTo(x - 10, y + h + 50); c.lineTo(x + 90, y + h - 2); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(x + 42, y + h - 5, 46, 8);
    c.fillStyle = '#3a3129'; c.font = 'bold 32px "PingFang TC","Microsoft JhengHei",sans-serif'; c.textBaseline = 'top';
    var shown = b.text, n = 0;
    lines.forEach(function (ln, i) { var part = shown.slice(n, n + ln.length); n += ln.length; c.fillText(part, x + 26, y + 26 + i * 40); });
  }
  // 每行 n 個字；標點不放在行首
  function wrap(s, n) {
    var out = [], i = 0;
    while (i < s.length) { var j = Math.min(s.length, i + n); while (j < s.length && '。，、？！：；」'.indexOf(s[j]) >= 0) j++; out.push(s.slice(i, j)); i = j; }
    return out;
  }

  // 錄成影片（瀏覽器支援才有）
  SD.record = function (canvas, sec) {
    return new Promise(function (ok, bad) {
      if (!canvas.captureStream || !window.MediaRecorder) return bad(new Error('這個瀏覽器不支援錄影'));
      var types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], type = types.filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0];
      if (!type) return bad(new Error('這個瀏覽器不支援錄影'));
      var rec = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 4e6 }), chunks = [];
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = function () { ok({ blob: new Blob(chunks, { type: type }), ext: type.indexOf('mp4') >= 0 ? 'mp4' : 'webm' }); };
      rec.start(); setTimeout(function () { rec.stop(); }, sec * 1000);
    });
  };
  SD.drawArt = drawArt;
})();
