/* SVG 小工具：把教學資料畫成 SVG（完成圖、描圖導引、教學板） */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  SD.INK = '#2f2924';
  SD.mk = function (tag, attrs, parent) {
    var el = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  };
  // 一個圖形 → SVG 元素
  SD.shapeEl = function (s, style, parent) {
    var a = {};
    for (var k in s.a) a[k] = s.a[k];
    for (k in style) a[k] = style[k];
    return SD.mk(s.tag, a, parent);
  };
  SD.lineStyle = function (s, color, w) {
    return { fill: 'none', stroke: color || SD.INK, 'stroke-width': s.sw || w || 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  };
  // 所有步驟攤平：[{ stage 0/1/2, tip, s, fills: [{shape, color}] }]
  SD.flat = function (d) {
    var all = {}, out = [];
    d.outline.concat(d.detail).forEach(function (st) { st.s.forEach(function (s) { if (s.id) all[s.id] = s; }); });
    d.outline.forEach(function (st) { out.push({ stage: 0, tip: st.tip, s: st.s }); });
    d.color.forEach(function (st) {
      var fills = [];
      Object.keys(st.f || {}).forEach(function (id) { if (all[id]) fills.push({ shape: all[id], color: st.f[id] }); });
      (st.add || []).forEach(function (s) { fills.push({ shape: s, color: s.fill }); });
      out.push({ stage: 1, tip: st.tip, fills: fills });
    });
    d.detail.forEach(function (st) { out.push({ stage: 2, tip: st.tip, s: st.s }); });
    return out;
  };
  SD.paperBg = function (svg, grid) {
    SD.mk('rect', { x: 0, y: 0, width: 400, height: 400, fill: '#fffdf8' }, svg);
    if (!grid) return;
    var g = SD.mk('g', { stroke: '#efe4d2', 'stroke-width': 1 }, svg);
    for (var i = 50; i < 400; i += 50) { SD.mk('line', { x1: i, y1: 0, x2: i, y2: 400 }, g); SD.mk('line', { x1: 0, y1: i, x2: 400, y2: i }, g); }
    SD.mk('line', { x1: 200, y1: 0, x2: 200, y2: 400, stroke: '#e6d6bd', 'stroke-dasharray': '6 6' }, g);
    SD.mk('line', { x1: 0, y1: 200, x2: 400, y2: 200, stroke: '#e6d6bd', 'stroke-dasharray': '6 6' }, g);
  };
  // 畫到第 upto 步（含）為止的靜態圖
  SD.drawUpTo = function (svg, d, upto, opt) {
    opt = opt || {};
    var steps = SD.flat(d), fills = SD.mk('g', {}, svg), lines = SD.mk('g', {}, svg);
    steps.forEach(function (st, i) {
      if (i > upto) return;
      var col = opt.color || SD.INK;
      if (st.stage === 1) { if (!opt.noFill) st.fills.forEach(function (f) { SD.shapeEl(f.shape, { fill: f.color, stroke: 'none' }, fills); }); return; }
      st.s.forEach(function (s) {
        var style = SD.lineStyle(s, col, opt.w);
        if (s.fill && !opt.noFill) style.fill = s.fill;
        SD.shapeEl(s, style, lines);
      });
    });
    return { fills: fills, lines: lines };
  };
  SD.finalSVG = function (d, grid) {
    var svg = SD.mk('svg', { viewBox: '0 0 400 400', xmlns: NS });
    if (grid !== false) SD.paperBg(svg, false);
    SD.drawUpTo(svg, d, 999);
    return svg;
  };
  SD.stars = function (n) { return '★★★'.slice(0, n) + '<span style="opacity:.25">' + '★★★'.slice(n) + '</span>'; };
})();
