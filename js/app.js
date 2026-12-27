/* 畫面：首頁（分類）→ 學畫（紙上 / iPad）→ 拍照對齊 → 畫廊 → 動畫 */
(function () {
  'use strict';
  var app = document.getElementById('app'), cleanup = [];
  var MODE_KEY = 'stepdraw-mode';
  function $(s, r) { return (r || document).querySelector(s); }
  function toast(t) { var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove('on'); }, 2200); }
  SD.toast = toast;
  function clear() { cleanup.forEach(function (f) { try { f(); } catch (e) { } }); cleanup = []; app.innerHTML = ''; window.scrollTo(0, 0); }
  function nav(which) { document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.dataset.nav === which); }); }
  function count() { SD.Store.all().then(function (a) { $('#gcount').textContent = a.length || ''; }).catch(function () { }); }

  // ---------- 首頁 ----------
  var curCat = 'all';
  function home() {
    clear(); nav('home');
    app.innerHTML = '<div class="hero"><div style="font-size:54px">🎨</div><div><h1>今天想畫什麼？</h1><p>選一張圖，跟著三個步驟畫：<b>① 輪廓</b>一筆一筆畫線條 → <b>② 著色</b> → <b>③ 細節</b>。<br>畫在紙上就拍照，或直接在 iPad 上畫。畫好的作品會放進畫廊，還會動起來！</p></div></div>' +
      '<div class="chips"><button data-cat="all">全部</button>' + SD.CATS.map(function (c) { return '<button data-cat="' + c.id + '">' + c.icon + ' ' + c.name + '</button>'; }).join('') + '</div><div class="grid"></div>';
    var grid = $('.grid', app);
    function fill() {
      app.querySelectorAll('[data-cat]').forEach(function (b) { b.classList.toggle('on', b.dataset.cat === curCat); });
      grid.innerHTML = '';
      SD.DRAWINGS.filter(function (d) { return curCat === 'all' || d.cat === curCat; }).forEach(function (d) {
        var a = document.createElement('a'); a.className = 'card'; a.href = '#learn/' + d.id;
        a.innerHTML = '<div class="pic"></div><div class="meta"><b>' + d.name + '</b><small class="stars">' + SD.stars(d.level) + '</small></div>';
        $('.pic', a).appendChild(SD.finalSVG(d, false));
        grid.appendChild(a);
      });
    }
    app.addEventListener('click', onCat);
    cleanup.push(function () { app.removeEventListener('click', onCat); });
    function onCat(e) { var b = e.target.closest('[data-cat]'); if (b) { curCat = b.dataset.cat; fill(); } }
    fill();
  }

  // ---------- 學畫 ----------
  function learn(id) {
    var d = SD.byId(id); if (!d) return home();
    clear(); nav('home');
    var mode = localStorage.getItem(MODE_KEY) || 'paper';
    app.innerHTML = '<div class="learn-top"><button class="ghost" onclick="location.hash=\'#home\'">← 返回</button><h2>' + d.name + ' <small class="stars">' + SD.stars(d.level) + '</small></h2>' +
      '<div class="mode"><button data-m="paper">📄 畫在紙上</button><button data-m="ipad">✍️ 在 iPad 上畫</button></div></div><div class="body"></div>';
    var body = $('.body', app);
    app.querySelector('.mode').addEventListener('click', function (e) { var b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; localStorage.setItem(MODE_KEY, mode); build(); } });
    function build() {
      app.querySelectorAll('[data-m]').forEach(function (b) { b.classList.toggle('on', b.dataset.m === mode); });
      body.innerHTML = '';
      if (mode === 'paper') {
        var solo = document.createElement('div'); solo.className = 'solo'; body.appendChild(solo);
        SD.Lesson(solo, d, { doneLabel: '畫好了，拍照 📷', onDone: function () { paperDone(d, solo); } });
      } else {
        var sp = document.createElement('div'); sp.className = 'split'; body.appendChild(sp);
        var left = document.createElement('div'), right = document.createElement('div'); sp.appendChild(left); sp.appendChild(right);
        var pt = SD.Paint(right, d);
        var ls = SD.Lesson(left, d, { doneLabel: '完成，放進畫廊 ✓', onStep: function (i) { pt.guide(i); }, onDone: function () { saveArt(d, pt.exportCanvas(), 'ipad'); } });
        pt.guide(ls.idx);
        var fin = document.createElement('div'); fin.className = 'ctrl'; fin.style.marginTop = '10px';
        fin.innerHTML = '<span class="sp"></span><button class="green big">✓ 畫好了，放進畫廊</button>';
        right.appendChild(fin);
        $('button', fin).addEventListener('click', function () { if (pt.isEmpty()) return toast('畫布還是空的喔'); saveArt(d, pt.exportCanvas(), 'ipad'); });
      }
    }
    build();
  }
  function paperDone(d, box) {
    box.innerHTML = '<div class="lesson done-box"><div style="font-size:56px">🎉</div><h3>畫好了嗎？拍一張照片吧！</h3>' +
      '<p class="hint">把畫放在光線充足的地方，從正上方拍，讓整張畫都在照片裡。</p>' +
      '<div class="row"><label class="primary big" style="display:inline-block;padding:14px 26px;border-radius:16px;background:var(--accent);color:#fff;font-weight:700;font-size:20px;cursor:pointer">📷 拍照 / 選照片<input type="file" accept="image/*" capture="environment" hidden></label>' +
      '<button class="big" data-again>↻ 再看一次步驟</button></div></div>';
    $('[data-again]', box).addEventListener('click', function () { learn(d.id); });
    $('input[type=file]', box).addEventListener('change', function (e) { var f = e.target.files[0]; if (f) openPhoto(d, f, box); });
  }
  function openPhoto(d, file, box) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      box.innerHTML = '';
      var ph = SD.Photo(box, d, img);
      var row = document.createElement('div'); row.className = 'ctrl'; row.style.marginTop = '12px';
      row.innerHTML = '<label class="ghost" style="padding:10px 16px;border:1px solid var(--line);border-radius:12px;cursor:pointer">換一張照片<input type="file" accept="image/*" capture="environment" hidden></label><span class="sp"></span><button class="green big">✓ 放進畫廊</button>';
      ph.el.appendChild(row);
      $('input', row).addEventListener('change', function (e) { var f = e.target.files[0]; if (f) openPhoto(d, f, box); });
      $('button.green', row).addEventListener('click', function () { saveArt(d, ph.exportCanvas(), 'photo'); });
    };
    img.onerror = function () { toast('讀不到這張照片'); };
    img.src = url;
  }
  function saveArt(d, canvas, src) {
    canvas.toBlob(function (blob) {
      SD.Store.add({ drawingId: d.id, src: src, blob: blob }).then(function (id) {
        count(); toast('放進畫廊了！看它動起來 ✨');
        location.hash = '#play/' + id;
      }).catch(function (e) { toast('存檔失敗：' + e.message); });
    }, 'image/png');
  }

  // ---------- 畫廊 ----------
  function gallery() {
    clear(); nav('gallery');
    app.innerHTML = '<div class="hero"><div style="font-size:54px">🖼</div><div><h1>我的畫廊</h1><p>點一張畫就會動起來。作品只存在這台裝置的瀏覽器裡。</p></div></div><div class="grid"></div>';
    var grid = $('.grid', app);
    SD.Store.all().then(function (list) {
      if (!list.length) { grid.outerHTML = '<div class="gal-empty">還沒有作品喔！<br><a href="#home" style="color:var(--accent);font-weight:700">去畫第一張 →</a></div>'; return; }
      list.forEach(function (r) {
        var d = SD.byId(r.drawingId); if (!d) return;
        var url = URL.createObjectURL(r.blob); cleanup.push(function () { URL.revokeObjectURL(url); });
        var a = document.createElement('a'); a.className = 'card'; a.href = '#play/' + r.id;
        a.innerHTML = '<div class="pic art"><img src="' + url + '" alt=""></div><div class="meta"><b>' + d.name + '</b><small>' + (r.src === 'photo' ? '📷 ' : '✍️ ') + new Date(r.created).toLocaleDateString() + '</small></div>';
        grid.appendChild(a);
      });
    });
  }
  function play(id) {
    SD.Store.get(+id).then(function (r) {
      if (!r) return gallery();
      if (!app.querySelector('.grid')) gallery();
      var d = SD.byId(r.drawingId), url = URL.createObjectURL(r.blob), img = new Image();
      img.onload = function () {
        var ov = document.createElement('div'); ov.className = 'player';
        ov.innerHTML = '<h3>' + d.name + ' 動起來了！</h3><canvas></canvas><div class="ctrl">' +
          '<button data-p="back">← 回畫廊</button><button data-p="png">⬇ 下載圖片</button><button class="primary" data-p="rec">🎬 錄成影片</button><button data-p="again">✏️ 再畫一張</button><button data-p="del">🗑 刪除</button></div>';
        document.body.appendChild(ov);
        // 畫轉成 canvas（512×512）
        var art = document.createElement('canvas'); art.width = art.height = 512; art.getContext('2d').drawImage(img, 0, 0, 512, 512);
        var player = SD.Anim($('canvas', ov), d, art);
        function close() { player.stop(); ov.remove(); URL.revokeObjectURL(url); }
        cleanup.push(close);
        ov.addEventListener('click', function (e) {
          var b = e.target.closest('[data-p]'); if (!b) return;
          var k = b.dataset.p;
          if (k === 'back') { close(); location.hash = '#gallery'; }
          if (k === 'again') { close(); location.hash = '#learn/' + d.id; }
          if (k === 'png') download(r.blob, d.name + '.png');
          if (k === 'del' && confirm('刪除這張畫？')) SD.Store.del(r.id).then(function () { close(); count(); location.hash = '#gallery'; gallery(); });
          if (k === 'rec') {
            b.disabled = true; b.innerHTML = '<span class="rec">● 錄影中 8 秒…</span>';
            SD.record($('canvas', ov), 8).then(function (v) { download(v.blob, d.name + '動畫.' + v.ext); b.disabled = false; b.textContent = '🎬 錄成影片'; })
              .catch(function (e) { toast(e.message); b.disabled = false; b.textContent = '🎬 錄成影片'; });
          }
        });
      };
      img.src = url;
    });
  }
  function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }

  // ---------- 路由 ----------
  function route() {
    var h = location.hash.replace(/^#/, '').split('/');
    if (h[0] === 'learn') learn(h[1]);
    else if (h[0] === 'gallery') gallery();
    else if (h[0] === 'play') play(h[1]);
    else home();
  }
  window.addEventListener('hashchange', route);
  route(); count();
})();
