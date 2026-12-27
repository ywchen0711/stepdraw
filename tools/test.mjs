// 測試共用開頭
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 860 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
// 一步一步畫：node tools/test.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => new Promise(r => { const q = indexedDB.deleteDatabase('stepdraw'); q.onsuccess = q.onerror = q.onblocked = () => r(); }));
await page.goto('http://local.test/index.html'); await wait(800);
ok(await ev(() => document.querySelectorAll('.card').length) === 16, 'home lists 16 drawings');
await page.click('[data-cat=people]'); await wait(200);
ok(await ev(() => document.querySelectorAll('.card').length) === 4, 'category filter (名人 4)');
// ---- 紙上模式：一步一步 ----
await ev(() => localStorage.setItem('stepdraw-mode', 'paper'));
await page.goto('http://local.test/index.html#learn/fish'); await wait(900);
await shot('lesson-1');
const nSteps = await ev(() => SD.flat(SD.byId('fish')).length);
for (let i = 1; i < nSteps; i++) { await page.click('[data-a=next]'); await wait(i === 3 ? 700 : 250); if (i === 3) await shot('lesson-color'); }
await wait(900); await shot('lesson-last');
const last = await ev(() => ({ num: document.querySelector('.num').textContent, btn: document.querySelector('[data-a=next]').textContent }));
ok(last.num.startsWith('細節') && last.btn.includes('拍照'), 'reached last detail step ' + JSON.stringify(last));
await page.click('[data-a=next]'); await wait(300);
ok(await ev(() => !!document.querySelector('.done-box input[type=file]')), 'done screen asks for a photo');
// ---- 假照片：米黃色的紙、光線不均、歪 4 度 ----
await ev(async () => {
  const d = SD.byId('fish'), svg = SD.finalSVG(d, false); svg.setAttribute('width', 400); svg.setAttribute('height', 400);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  const im = new Image(); await new Promise(r => { im.onload = r; im.src = url; });
  const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 1200, 900); gr.addColorStop(0, '#efe6cf'); gr.addColorStop(1, '#b9ae95'); g.fillStyle = gr; g.fillRect(0, 0, 1200, 900);
  g.save(); g.translate(600, 450); g.rotate(0.07); g.globalAlpha = 0.85; g.globalCompositeOperation = 'multiply'; g.drawImage(im, -330, -330, 660, 660); g.restore();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
  const dt = new DataTransfer(); dt.items.add(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
  const inp = document.querySelector('.done-box input[type=file]'); inp.files = dt.files; inp.dispatchEvent(new Event('change'));
});
await wait(1200);
ok(await ev(() => !!document.querySelector('.photo canvas')), 'photo aligner opens');
await shot('photo-align');
const fit = await ev(() => { const c = SD._photo.exportCanvas(), g = c.getContext('2d'), bb = SD.Photo.bbox(g.getImageData(0, 0, 512, 512)), t = SD._photo.templateBox, k = 512 / 400; return { got: [bb.x, bb.y, bb.w, bb.h].map(Math.round), want: [t.x * k, t.y * k, t.width * k, t.height * k].map(Math.round) }; });
ok(fit.got.every((v, i) => Math.abs(v - fit.want[i]) < 30), 'auto-align fits the template ' + JSON.stringify(fit));
// 透明度：四角（紙）應該變透明，魚身中間應該不透明
const alpha = await ev(() => { const c = document.querySelector('.photo canvas'), g = c.getContext('2d'); const a = (x, y) => g.getImageData(x, y, 1, 1).data[3]; return { corner: a(20, 20), corner2: a(780, 780), body: a(420, 400) }; });
ok(alpha.corner < 40 && alpha.corner2 < 40 && alpha.body > 200, 'paper removed, drawing kept ' + JSON.stringify(alpha));
await page.click('.photo button.green'); await wait(1500);
ok(await ev(() => location.hash.startsWith('#play/') && !!document.querySelector('.player canvas')), 'saved to gallery and playing');
await wait(1500); await shot('play-fish-photo');
// ---- iPad 模式：每一張都畫一次（用模板當作玩家的畫）並播動畫 ----
await ev(() => localStorage.setItem('stepdraw-mode', 'ipad'));
const ids = await ev(() => SD.DRAWINGS.map(d => d.id));
for (const id of ids) {
  await ev(() => document.querySelectorAll('.player').forEach(p => p.remove()));
  await page.goto('http://local.test/index.html#learn/' + id); await wait(500);
  if (id === 'cat') {
    // 筆畫：用 pointer 事件畫一個圓，再用油漆桶塗滿
    const box = await page.$eval('.canvas-wrap canvas', c => { c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; });
    await page.mouse.move(box.x + box.w * 0.5 + 80, box.y + box.w * 0.5);
    await page.mouse.down();
    for (let a = 0; a <= 64; a++) await page.mouse.move(box.x + box.w * 0.5 + Math.cos(a / 64 * 6.29) * 80, box.y + box.w * 0.5 + Math.sin(a / 64 * 6.29) * 80);
    await page.mouse.up();
    await page.click('[data-t=fill]'); await page.click('.swatches i[data-c="#e53935"]');
    await page.mouse.click(box.x + box.w * 0.5, box.y + box.w * 0.5); await wait(200);
    const px = await ev(() => Array.from(SD._paint._ctx.getImageData(400, 400, 1, 1).data));
    ok(px[0] > 200 && px[1] < 80 && px[3] === 255, 'pen stroke + bucket fill ' + px.join(','));
    const out = await ev(() => Array.from(SD._paint._ctx.getImageData(40, 40, 1, 1).data));
    ok(out[3] === 0, 'fill stays inside the circle');
    await page.click('[data-u=undo]'); await wait(100);
    ok(await ev(() => SD._paint._ctx.getImageData(400, 400, 1, 1).data[3] === 0), 'undo removes the fill');
    await shot('ipad-cat');
  }
  await ev(async (id) => {
    const svg = SD.finalSVG(SD.byId(id), false); svg.setAttribute('width', 800); svg.setAttribute('height', 800);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    const im = new Image(); await new Promise(r => { im.onload = r; im.src = url; });
    SD._paint._ctx.clearRect(0, 0, 800, 800); SD._paint._ctx.drawImage(im, 0, 0, 800, 800); SD._paint._mark();
  }, id);
  await page.click('.split button.green'); await wait(1600);
  const pl = await ev(() => ({ play: !!document.querySelector('.player canvas'), x: SD._player && Math.round(SD._player.o.x) }));
  ok(pl.play, 'animation plays for ' + id);
  await wait(900); await shot('anim-' + id);
}
ok(await ev(() => SD.Store.all().then(a => a.length)) === 17, 'gallery has 17 works');
await ev(() => document.querySelectorAll('.player').forEach(p => p.remove()));
await page.goto('http://local.test/index.html#gallery'); await wait(800);
ok(await ev(() => document.querySelectorAll('.card img').length) === 17, 'gallery page shows thumbnails');
await shot('gallery');
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
