/*
 * 拍照 → 對齊 → 去掉紙的背景
 *   拖曳移動、兩指縮放旋轉（電腦用滑桿或滾輪），讓照片裡的畫對準淡淡的模板線
 *   「去背」：估計每一塊區域的紙張顏色（光線不均也沒關係），跟紙很像的地方變透明，
 *   同時把紙的顏色校正成白色，讓色鉛筆的顏色更鮮豔
 */
(function () {
  'use strict';
  var SIZE = 800;
  SD.Photo = function (box, d, img, opt) {
    opt = opt || {};
    var el = document.createElement('div'); el.className = 'paint photo';
    el.innerHTML = '<p class="hint" style="margin-top:0">把照片拖到跟淡藍色的線對齊（兩指可以縮放、旋轉）。對不準也沒關係，大概就好。</p>' +
      '<div class="canvas-wrap"><canvas width="' + SIZE + '" height="' + SIZE + '"></canvas></div>' +
      '<div class="sliders"><span>縮放</span><input type="range" data-k="zoom" min="-100" max="100" value="0"><span>旋轉</span><input type="range" data-k="rot" min="-45" max="45" value="0">' +
      '<span>去掉紙的背景</span><input type="range" data-k="cut" min="0" max="100" value="45"><span>顏色加強</span><input type="range" data-k="pop" min="0" max="100" value="40"></div>' +
      '<div class="ctrl"><button data-k="auto">🎯 自動對齊</button><label><input type="checkbox" data-k="guide" checked> 顯示對齊線</label><label><input type="checkbox" data-k="raw"> 看原始照片</label></div>';
    box.appendChild(el);
    var wrap = el.querySelector('.canvas-wrap'), cv = el.querySelector('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
    var guide = SD.mk('svg', { viewBox: '0 0 400 400' }, wrap);
    SD.drawUpTo(guide, d, d.outline.length - 1, { color: '#3d8fd6', noFill: true, w: 3 }).lines.setAttribute('opacity', 0.6);
    var full = SD.mk('g', { opacity: 0 }, guide); SD.drawUpTo(full, d, 999);
    var tb = full.getBBox();                        // 完成圖在模板裡的範圍（自動對齊用）
    var base = SIZE / Math.min(img.width, img.height);
    var st = { x: SIZE / 2, y: SIZE / 2, s: base, r: 0 }, raw = false, cut = 0.45, pop = 0.4;
    var src = document.createElement('canvas'); src.width = src.height = SIZE; var sctx = src.getContext('2d', { willReadFrequently: true });
    var pending = false;
    function draw() {
      if (pending) return; pending = true;
      requestAnimationFrame(function () {
        pending = false;
        sctx.fillStyle = '#fff'; sctx.fillRect(0, 0, SIZE, SIZE);
        sctx.save(); sctx.translate(st.x, st.y); sctx.rotate(st.r); sctx.scale(st.s, st.s); sctx.drawImage(img, -img.width / 2, -img.height / 2); sctx.restore();
        ctx.clearRect(0, 0, SIZE, SIZE);
        if (raw || dragging) { ctx.drawImage(src, 0, 0); return; }
        ctx.putImageData(SD.Photo.clean(sctx.getImageData(0, 0, SIZE, SIZE), cut, pop), 0, 0);
      });
    }
    // 手勢
    var pts = {}, dragging = false, g0 = null;
    function rel(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * SIZE, y: (e.clientY - r.top) / r.height * SIZE }; }
    function gesture() {
      var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]];
      if (k.length === 1) return { cx: a.x, cy: a.y, d: 1, ang: 0 };
      return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    function begin() { g0 = { g: gesture(), st: Object.assign({}, st), n: Object.keys(pts).length }; }
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); cv.setPointerCapture(e.pointerId); pts[e.pointerId] = rel(e); dragging = true; begin(); });
    cv.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return; pts[e.pointerId] = rel(e);
      var g = gesture(), s0 = g0.st;
      if (Object.keys(pts).length !== g0.n) return begin();
      var k = g0.n > 1 ? g.d / g0.g.d : 1, da = g0.n > 1 ? g.ang - g0.g.ang : 0;
      // 以手勢中心為基準縮放旋轉
      var ox = s0.x - g0.g.cx, oy = s0.y - g0.g.cy, c = Math.cos(da), s = Math.sin(da);
      st.x = g.cx + (ox * c - oy * s) * k; st.y = g.cy + (ox * s + oy * c) * k; st.s = s0.s * k; st.r = s0.r + da;
      sync(); draw();
    });
    function end(e) { delete pts[e.pointerId]; if (!Object.keys(pts).length) { dragging = false; draw(); } else begin(); }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', function (e) { e.preventDefault(); st.s *= e.deltaY < 0 ? 1.06 : 1 / 1.06; sync(); draw(); }, { passive: false });
    function sync() {
      el.querySelector('[data-k=zoom]').value = Math.round(Math.log(st.s / base) / Math.log(3) * 100);
      el.querySelector('[data-k=rot]').value = Math.round(st.r * 180 / Math.PI);
    }
    // 自動對齊：找出照片裡畫的範圍（去背後不透明的地方），縮放平移到跟模板的範圍一樣
    function render() {
      sctx.fillStyle = '#fff'; sctx.fillRect(0, 0, SIZE, SIZE);
      sctx.save(); sctx.translate(st.x, st.y); sctx.rotate(st.r); sctx.scale(st.s, st.s); sctx.drawImage(img, -img.width / 2, -img.height / 2); sctx.restore();
      return SD.Photo.clean(sctx.getImageData(0, 0, SIZE, SIZE), Math.max(cut, 0.35), 0);
    }
    function autoFit() {
      for (var it = 0; it < 2; it++) {
        var bb = SD.Photo.bbox(render()); if (!bb) return false;
        var tx = tb.x * 2, ty = tb.y * 2, tw = tb.width * 2, th = tb.height * 2;
        var k = Math.sqrt((tw / bb.w) * (th / bb.h)), bcx = bb.x + bb.w / 2, bcy = bb.y + bb.h / 2;
        st.s *= k; st.x = tx + tw / 2 + (st.x - bcx) * k; st.y = ty + th / 2 + (st.y - bcy) * k;
      }
      sync(); draw(); return true;
    }
    el.addEventListener('click', function (e) { if (e.target.closest('[data-k=auto]')) { if (!autoFit()) SD.toast && SD.toast('找不到畫的範圍，請手動對齊'); } });
    el.addEventListener('input', function (e) {
      var k = e.target.dataset.k, v = +e.target.value;
      if (k === 'zoom') st.s = base * Math.pow(3, v / 100);
      if (k === 'rot') st.r = v * Math.PI / 180;
      if (k === 'cut') cut = v / 100;
      if (k === 'pop') pop = v / 100;
      if (k === 'guide') guide.style.display = e.target.checked ? '' : 'none';
      if (k === 'raw') raw = e.target.checked;
      draw();
    });
    autoFit();
    draw();
    var api = {
      el: el, autoFit: autoFit, templateBox: tb,
      exportCanvas: function () {
        sctx.fillStyle = '#fff'; sctx.fillRect(0, 0, SIZE, SIZE);
        sctx.save(); sctx.translate(st.x, st.y); sctx.rotate(st.r); sctx.scale(st.s, st.s); sctx.drawImage(img, -img.width / 2, -img.height / 2); sctx.restore();
        var c2 = document.createElement('canvas'); c2.width = c2.height = SIZE;
        c2.getContext('2d').putImageData(SD.Photo.clean(sctx.getImageData(0, 0, SIZE, SIZE), cut, pop), 0, 0);
        var o = document.createElement('canvas'); o.width = o.height = 512; o.getContext('2d').drawImage(c2, 0, 0, 512, 512); return o;
      },
      _state: st
    };
    SD._photo = api;
    return api;
  };
  // 不透明像素的範圍（去掉頭尾各 1% 的雜點，忽略最外圈）
  SD.Photo.bbox = function (im) {
    var W = im.width, H = im.height, D = im.data, cols = new Uint32Array(W), rows = new Uint32Array(H), n = 0, m = Math.floor(W * 0.02);
    for (var y = m; y < H - m; y++) for (var x = m; x < W - m; x++) if (D[(y * W + x) * 4 + 3] > 128) { cols[x]++; rows[y]++; n++; }
    if (n < 200) return null;
    function span(a) { var lo = 0, hi = a.length - 1, acc = 0; for (var i = 0; i < a.length; i++) { acc += a[i]; if (acc > n * 0.01) { lo = i; break; } } acc = 0; for (i = a.length - 1; i >= 0; i--) { acc += a[i]; if (acc > n * 0.01) { hi = i; break; } } return [lo, hi]; }
    var cx = span(cols), cy = span(rows);
    return { x: cx[0], y: cy[0], w: Math.max(10, cx[1] - cx[0]), h: Math.max(10, cy[1] - cy[0]) };
  };

  // 去背 + 白平衡 + 加強色彩
  SD.Photo.clean = function (im, cut, pop) {
    var W = im.width, H = im.height, D = im.data, out = new ImageData(W, H), O = out.data;
    var N = 10, bw = W / N, bh = H / N, grid = [];
    // 每一塊：取最亮的 15% 像素的平均顏色，當作那一塊的紙色
    for (var by = 0; by < N; by++) for (var bx = 0; bx < N; bx++) {
      var hist = new Uint32Array(256), sum = [], x0 = Math.floor(bx * bw), y0 = Math.floor(by * bh), x1 = Math.floor((bx + 1) * bw), y1 = Math.floor((by + 1) * bh), n = 0;
      for (var y = y0; y < y1; y += 2) for (var x = x0; x < x1; x += 2) { var i = (y * W + x) * 4; hist[(D[i] * 3 + D[i + 1] * 6 + D[i + 2]) / 10 | 0]++; n++; }
      var acc = 0, th = 255; for (var l = 255; l >= 0; l--) { acc += hist[l]; if (acc >= n * 0.15) { th = l; break; } }
      var r = 0, g = 0, b = 0, m = 0;
      for (y = y0; y < y1; y += 2) for (x = x0; x < x1; x += 2) { i = (y * W + x) * 4; if ((D[i] * 3 + D[i + 1] * 6 + D[i + 2]) / 10 >= th) { r += D[i]; g += D[i + 1]; b += D[i + 2]; m++; } }
      grid.push(m ? [r / m, g / m, b / m] : [255, 255, 255]);
    }
    // 太暗的塊（整塊都是畫）用全圖的紙色代替
    var all = grid.slice().sort(function (a, b) { return (b[0] + b[1] + b[2]) - (a[0] + a[1] + a[2]); }), top = all[Math.floor(all.length * 0.3)];
    grid = grid.map(function (c) { return c[0] + c[1] + c[2] < (top[0] + top[1] + top[2]) * 0.82 ? top : c; });
    function paper(x, y) {
      var fx = Math.max(0, Math.min(N - 1.001, x / bw - 0.5)), fy = Math.max(0, Math.min(N - 1.001, y / bh - 0.5)), ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
      var a = grid[iy * N + ix], b = grid[iy * N + ix + 1], c = grid[(iy + 1) * N + ix], d = grid[(iy + 1) * N + ix + 1];
      return [0, 1, 2].map(function (k) { return (a[k] * (1 - tx) + b[k] * tx) * (1 - ty) + (c[k] * (1 - tx) + d[k] * tx) * ty; });
    }
    var t0 = 0.03 + cut * 0.22, sat = 1 + pop * 0.9, con = 1 + pop * 0.35;
    for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
      var j = (yy * W + xx) * 4, p = (xx % 8 === 0 || !pc) ? (pc = paper(xx, yy)) : pc;
      var r1 = Math.min(255, D[j] * 255 / Math.max(40, p[0])), g1 = Math.min(255, D[j + 1] * 255 / Math.max(40, p[1])), b1 = Math.min(255, D[j + 2] * 255 / Math.max(40, p[2]));
      var dist = Math.max(255 - r1, 255 - g1, 255 - b1) / 255;           // 跟白紙差多少
      var a2 = cut <= 0 ? 1 : Math.max(0, Math.min(1, (dist - t0) / 0.14));
      // 加強：對比、飽和度
      var lum = (r1 * 3 + g1 * 6 + b1) / 10;
      r1 = lum + (r1 - lum) * sat; g1 = lum + (g1 - lum) * sat; b1 = lum + (b1 - lum) * sat;
      r1 = (r1 - 255) * con + 255; g1 = (g1 - 255) * con + 255; b1 = (b1 - 255) * con + 255;
      O[j] = r1; O[j + 1] = g1; O[j + 2] = b1; O[j + 3] = a2 * 255;
    }
    return out;
  };
  var pc = null;
})();
