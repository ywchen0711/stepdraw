/*
 * iPad / 螢幕上畫畫：Apple Pencil 有壓力感應；偵測到筆之後，手掌碰到螢幕不會畫線
 * 工具：鉛筆、彩色筆、油漆桶、橡皮擦、復原、重做、清除；可以開「描圖」看淡淡的步驟線
 */
(function () {
  'use strict';
  var SIZE = 800;          // 畫布實際像素（模板 400 → ×2）
  var BASIC = ['#2f2924', '#ffffff', '#e53935', '#ff7043', '#ffb300', '#ffee58', '#7cb342', '#2e7d32', '#4fc3f7', '#1e88e5', '#5e35b1', '#f48fb1', '#8d6e63', '#9e9e9e'];

  SD.Paint = function (box, d, opt) {
    opt = opt || {};
    var el = document.createElement('div'); el.className = 'paint';
    var tmplCols = [];
    d.color.forEach(function (st) { Object.keys(st.f || {}).forEach(function (k) { tmplCols.push(st.f[k]); }); (st.add || []).forEach(function (s) { tmplCols.push(s.fill); }); });
    d.detail.forEach(function (st) { st.s.forEach(function (s) { if (s.fill) tmplCols.push(s.fill); }); });
    var cols = []; tmplCols.concat(BASIC).forEach(function (c) { c = c.toLowerCase(); if (cols.indexOf(c) < 0) cols.push(c); });
    el.innerHTML = '<div class="tools">' +
      '<button data-t="pen" class="on" title="鉛筆">✏️</button><button data-t="brush" title="彩色筆">🖌️</button><button data-t="fill" title="油漆桶：點一下把封閉的區域塗滿">🪣</button><button data-t="eraser" title="橡皮擦">🧽</button>' +
      '<span style="width:8px"></span><button data-sz="0.6">細</button><button data-sz="1" class="on">中</button><button data-sz="2">粗</button>' +
      '<span style="flex:1"></span><label class="hint"><input type="checkbox" data-trace checked> 描圖</label><button data-u="undo" title="復原">↶</button><button data-u="redo" title="重做">↷</button><button data-u="clear" title="全部清掉">🗑</button></div>' +
      '<div class="canvas-wrap"><canvas width="' + SIZE + '" height="' + SIZE + '"></canvas></div>' +
      '<div class="swatches">' + cols.map(function (c, i) { return '<i data-c="' + c + '" style="background:' + c + '"' + (c === '#2f2924' ? ' class="on"' : '') + '></i>'; }).join('') + '<input type="color" value="#e4572e" title="自訂顏色"></div>' +
      '<p class="hint">用 Apple Pencil 畫會有粗細變化，手掌靠在螢幕上也沒關係。左邊的步驟畫到哪，右邊淡淡的描圖線就跟到哪；不想描可以把「描圖」關掉。</p>';
    box.appendChild(el);
    var wrap = el.querySelector('.canvas-wrap'), cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
    var guide = SD.mk('svg', { viewBox: '0 0 400 400' }, wrap);
    var tool = 'pen', size = 1, color = '#2f2924', penSeen = false, undo = [], redo = [], cur = null, dirty = false;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    el.addEventListener('click', function (e) {
      var b = e.target.closest('button,i'); if (!b) return;
      if (b.dataset.t) { tool = b.dataset.t; el.querySelectorAll('[data-t]').forEach(function (x) { x.classList.toggle('on', x === b); }); }
      if (b.dataset.sz) { size = +b.dataset.sz; el.querySelectorAll('[data-sz]').forEach(function (x) { x.classList.toggle('on', x === b); }); }
      if (b.dataset.c) setColor(b.dataset.c, b);
      if (b.dataset.u === 'undo' && undo.length) { redo.push(snap()); ctx.putImageData(undo.pop(), 0, 0); }
      if (b.dataset.u === 'redo' && redo.length) { undo.push(snap()); ctx.putImageData(redo.pop(), 0, 0); }
      if (b.dataset.u === 'clear' && dirty && confirm('把畫布全部清掉？')) { save(); ctx.clearRect(0, 0, SIZE, SIZE); }
    });
    el.querySelector('input[type=color]').addEventListener('input', function (e) { setColor(e.target.value, null); });
    el.querySelector('[data-trace]').addEventListener('change', function (e) { guide.style.display = e.target.checked ? '' : 'none'; });
    function setColor(c, sw) {
      color = c; el.querySelectorAll('.swatches i').forEach(function (x) { x.classList.toggle('on', x === sw); });
      if (tool === 'eraser') { tool = 'brush'; el.querySelectorAll('[data-t]').forEach(function (x) { x.classList.toggle('on', x.dataset.t === 'brush'); }); }
    }
    function snap() { return ctx.getImageData(0, 0, SIZE, SIZE); }
    function save() { undo.push(snap()); if (undo.length > 15) undo.shift(); redo = []; dirty = true; }
    function pos(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * SIZE, y: (e.clientY - r.top) / r.height * SIZE, p: e.pointerType === 'pen' ? Math.max(0.15, e.pressure || 0.5) : 0.55 }; }
    function width(p) { var base = tool === 'pen' ? 4 : tool === 'eraser' ? 26 : 14; return base * size * (tool === 'pen' || tool === 'brush' ? 0.45 + p * 1.1 : 1); }
    function seg(a, b, c) {
      ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = color; ctx.globalAlpha = tool === 'brush' ? 0.92 : 1;
      ctx.lineWidth = width(c.p);
      ctx.beginPath();
      ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
      ctx.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2);
      ctx.stroke();
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'pen') penSeen = true;
      if (penSeen && e.pointerType === 'touch') return;      // 手掌
      if (cur) return;
      e.preventDefault(); cv.setPointerCapture(e.pointerId);
      var p = pos(e);
      if (tool === 'fill') { save(); flood(Math.floor(p.x), Math.floor(p.y)); return; }
      save();
      cur = { id: e.pointerId, pts: [p, p] };
      seg(p, p, p);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!cur || e.pointerId !== cur.id) return;
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      evs.forEach(function (ev) { var p = pos(ev), q = cur.pts; q.push(p); seg(q[q.length - 3], q[q.length - 2], p); });
    });
    function up(e) { if (cur && e.pointerId === cur.id) { var q = cur.pts, l = q[q.length - 1]; seg(q[q.length - 2], l, l); cur = null; } }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

    // 油漆桶：從點到的地方往外填滿顏色相近、而且不是線條的區域
    function flood(x0, y0) {
      var img = snap(), D = img.data, W = SIZE, H = SIZE, i0 = (y0 * W + x0) * 4;
      var t = [D[i0], D[i0 + 1], D[i0 + 2], D[i0 + 3]], c = hex(color), tol = 70;
      if (Math.abs(t[0] - c[0]) + Math.abs(t[1] - c[1]) + Math.abs(t[2] - c[2]) < 6 && t[3] === 255) return;
      var seen = new Uint8Array(W * H), st = [x0, y0];
      function like(i) { var j = i * 4; return Math.abs(D[j] - t[0]) + Math.abs(D[j + 1] - t[1]) + Math.abs(D[j + 2] - t[2]) + Math.abs(D[j + 3] - t[3]) * 1.5 <= tol; }
      while (st.length) {
        var y = st.pop(), x = st.pop(), i = y * W + x;
        if (x < 0 || y < 0 || x >= W || y >= H || seen[i] || !like(i)) continue;
        var l = x, r = x;
        while (l > 0 && !seen[i - (x - l) - 1] && like(i - (x - l) - 1)) l--;
        while (r < W - 1 && !seen[i + (r - x) + 1] && like(i + (r - x) + 1)) r++;
        for (var xx = l; xx <= r; xx++) {
          var k = y * W + xx; seen[k] = 1; var j = k * 4;
          D[j] = c[0]; D[j + 1] = c[1]; D[j + 2] = c[2]; D[j + 3] = 255;
          if (y > 0) st.push(xx, y - 1); if (y < H - 1) st.push(xx, y + 1);
        }
      }
      // 往外多長 1 像素，蓋住線條邊緣的半透明鋸齒
      var grow = [];
      for (var yy = 1; yy < H - 1; yy++) for (var x2 = 1; x2 < W - 1; x2++) {
        var n = yy * W + x2; if (seen[n]) continue;
        if (seen[n - 1] || seen[n + 1] || seen[n - W] || seen[n + W]) { var a = D[n * 4 + 3]; if (a < 250) grow.push(n); }
      }
      grow.forEach(function (n) {
        var j = n * 4, a = D[j + 3] / 255;
        D[j] = D[j] * a + c[0] * (1 - a); D[j + 1] = D[j + 1] * a + c[1] * (1 - a); D[j + 2] = D[j + 2] * a + c[2] * (1 - a); D[j + 3] = 255;
      });
      ctx.putImageData(img, 0, 0);
    }
    function hex(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }

    var api = {
      el: el,
      guide: function (upto) { guide.innerHTML = ''; SD.drawUpTo(guide, d, upto, { color: '#7fb3e0', noFill: true, w: 3 }).lines.setAttribute('opacity', 0.55); },
      isEmpty: function () { return !dirty; },
      // 輸出 512×512 透明底 PNG（跟模板同一個座標）
      exportCanvas: function () { var o = document.createElement('canvas'); o.width = o.height = 512; o.getContext('2d').drawImage(cv, 0, 0, 512, 512); return o; },
      _ctx: ctx, _mark: function () { dirty = true; }
    };
    SD._paint = api;
    return api;
  };
})();
