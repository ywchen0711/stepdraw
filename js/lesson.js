/*
 * 教學板：一步一步示範
 *   輪廓 / 細節：紅色的線一筆一筆畫出來（鉛筆跟著走），畫完變成黑線
 *   著色：刷子從左掃到右，把顏色刷上去
 */
(function () {
  'use strict';
  var ACC = '#e4572e', STAGES = ['輪廓', '著色', '細節'];
  SD.STAGES = STAGES;

  SD.Lesson = function (box, d, opt) {
    opt = opt || {};
    var steps = SD.flat(d), idx = 0, token = 0, speed = 1, grid = true;
    var el = document.createElement('div'); el.className = 'lesson';
    el.innerHTML = '<div class="stages">' + STAGES.map(function (s, i) { return '<span data-st="' + i + '">' + (i + 1) + '・' + s + '</span>'; }).join('') + '</div>' +
      '<div class="board-wrap"></div><div class="tip"><span class="num"></span><span class="txt"></span></div>' +
      '<div class="ctrl"><button data-a="prev">◀ 上一步</button><button data-a="replay" title="重播這一步">↻ 重播</button>' +
      '<span class="sp"></span><label><input type="checkbox" data-a="grid" checked> 格線</label>' +
      '<label><select data-a="speed"><option value="0.6">慢</option><option value="1" selected>普通</option><option value="1.8">快</option></select></label>' +
      '<button class="primary" data-a="next">下一步 ▶</button></div>';
    box.appendChild(el);
    var wrap = el.querySelector('.board-wrap'), svg;
    var api = {
      el: el, steps: steps,
      get idx() { return idx; },
      go: function (i) { idx = Math.max(0, Math.min(steps.length - 1, i)); render(); if (opt.onStep) opt.onStep(idx, steps[idx]); },
      next: function () { if (idx >= steps.length - 1) { if (opt.onDone) opt.onDone(); return; } api.go(idx + 1); },
      prev: function () { api.go(idx - 1); },
      replay: function () { render(); },
      finish: function () { token++; }
    };
    el.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'next') api.next(); else if (a.dataset.a === 'prev') api.prev(); else if (a.dataset.a === 'replay') api.replay();
    });
    el.querySelector('[data-a=grid]').addEventListener('change', function (e) { grid = e.target.checked; render(true); });
    el.querySelector('[data-a=speed]').addEventListener('change', function (e) { speed = +e.target.value; });

    function render(still) {
      var my = ++token, st = steps[idx];
      wrap.innerHTML = '';
      svg = SD.mk('svg', { viewBox: '0 0 400 400', class: 'board' }, wrap);
      SD.paperBg(svg, grid);
      var prev = SD.drawUpTo(svg, d, idx - 1);
      var layer = SD.mk('g', {}, svg), pen = pencil(svg);
      // 標題列
      el.querySelectorAll('.stages span').forEach(function (s, i) { s.className = i === st.stage ? 'on' : i < st.stage ? 'done' : ''; });
      var inStage = steps.filter(function (x) { return x.stage === st.stage; }), k = inStage.indexOf(st) + 1;
      el.querySelector('.num').textContent = STAGES[st.stage] + ' ' + k + '/' + inStage.length;
      el.querySelector('.txt').textContent = st.tip;
      el.querySelector('[data-a=prev]').disabled = idx === 0;
      el.querySelector('[data-a=next]').textContent = idx === steps.length - 1 ? (opt.doneLabel || '畫好了 ✓') : '下一步 ▶';
      if (st.stage === 1) return colorStep(st, layer, pen, my, still, prev);
      lineStep(st, layer, pen, my, still);
    }
    function pencil(svg) {
      var g = SD.mk('g', { opacity: 0, 'pointer-events': 'none' }, null);
      SD.mk('polygon', { points: '0,0 6,-16 14,-12', fill: '#f2c14e', stroke: '#6b4e1e', 'stroke-width': 1.5 }, g);
      SD.mk('polygon', { points: '0,0 4,-9 9,-7', fill: '#3a3129' }, g);
      SD.mk('polygon', { points: '6,-16 14,-12 34,-52 26,-56', fill: '#f2c14e', stroke: '#6b4e1e', 'stroke-width': 1.5 }, g);
      SD.mk('polygon', { points: '26,-56 34,-52 38,-60 30,-64', fill: '#f4a6a6', stroke: '#6b4e1e', 'stroke-width': 1.5 }, g);
      svg.appendChild(g);
      return g;
    }
    function movePen(pen, x, y) { pen.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); pen.setAttribute('opacity', 1); }
    function lineStep(st, layer, pen, my, still) {
      var els = st.s.map(function (s) {
        var style = SD.lineStyle(s, ACC, 4.5);
        var e = SD.shapeEl(s, style, layer);
        if (s.fill) e.setAttribute('fill-opacity', 0), e.setAttribute('fill', s.fill);
        return e;
      });
      if (still) { els.forEach(function (e) { e.setAttribute('fill-opacity', 1); }); return; }
      var i = 0;
      (function nextShape() {
        if (my !== token) return;
        if (i >= els.length) { pen.setAttribute('opacity', 0); return; }
        var e = els[i++], len = Math.max(1, e.getTotalLength()), dur = Math.max(380, Math.min(1500, len * 2.4)) / speed, t0 = performance.now();
        var m = svg.getCTM().inverse().multiply(e.getCTM());
        e.style.strokeDasharray = len + ' ' + len; e.style.strokeDashoffset = len;
        (function frame(now) {
          if (my !== token || !e.isConnected) { if (!e.isConnected) return; e.style.strokeDasharray = ''; e.style.strokeDashoffset = ''; e.setAttribute('fill-opacity', 1); return; }
          var p = Math.max(0, Math.min(1, (now - t0) / dur)), q = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          e.style.strokeDashoffset = len * (1 - q);
          var pt = e.getPointAtLength(len * q), sp = svg.createSVGPoint(); sp.x = pt.x; sp.y = pt.y; sp = sp.matrixTransform(m);
          movePen(pen, sp.x, sp.y);
          if (p < 1) return requestAnimationFrame(frame);
          e.style.strokeDasharray = '';
          if (e.getAttribute('fill-opacity') === '0') fadeFill(e);
          setTimeout(nextShape, 120 / speed);
        })(t0);
      })();
    }
    function fadeFill(e) { var t0 = performance.now(); (function f(now) { var p = Math.max(0, Math.min(1, (now - t0) / 300)); e.setAttribute('fill-opacity', p); if (p < 1) requestAnimationFrame(f); })(t0); }
    function colorStep(st, layer, pen, my, still, prev) {
      var fl = SD.mk('g', {}, layer);
      svg.insertBefore(fl, prev.lines);   // 新的顏色在舊顏色上面、所有線條下面
      var els = st.fills.map(function (f, n) {
        var cid = 'clip' + my + '_' + n, cp = SD.mk('clipPath', { id: cid }, svg);
        var e = SD.shapeEl(f.shape, { fill: f.color, stroke: 'none', 'clip-path': 'url(#' + cid + ')' }, fl);
        var bb = e.getBBox(), r = SD.mk('rect', { x: bb.x - 2, y: bb.y - 2, width: still ? bb.width + 4 : 0, height: bb.height + 4 }, cp);
        return { e: e, r: r, bb: bb };
      });
      if (still) return;
      var i = 0;
      (function nextFill() {
        if (my !== token) return;
        if (i >= els.length) { pen.setAttribute('opacity', 0); return; }
        var o = els[i++], dur = Math.max(450, Math.min(1100, o.bb.width * 5)) / speed, t0 = performance.now();
        (function frame(now) {
          if (my !== token || !o.r.isConnected) { o.r.setAttribute('width', o.bb.width + 4); return; }
          var p = Math.max(0, Math.min(1, (now - t0) / dur));
          o.r.setAttribute('width', (o.bb.width + 4) * p);
          movePen(pen, o.bb.x + o.bb.width * p, o.bb.y + o.bb.height * (0.5 + 0.4 * Math.sin(p * 18)));
          if (p < 1) return requestAnimationFrame(frame);
          setTimeout(nextFill, 80 / speed);
        })(t0);
      })();
    }
    api.go(opt.start || 0);
    return api;
  };
})();
