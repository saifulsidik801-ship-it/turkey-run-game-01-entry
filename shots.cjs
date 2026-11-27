// Gobble Dash v3 — screenshot capture (Playwright, real keys, real play).
// Stages 4 visibly different moments, all from live game state (real HUD):
//   1-title: title screen, hero turkey BIG at left, farmer + dog + cook
//             looming at right, 4-stage map strip along the bottom.
//   2-play:  CORNFIELD mid-run (480m, combo x4) — turkey weaving between
//             tall corn rows, scarecrow ahead, dog sniffing, corn arc.
//   3-chase: KITCHEN yard (750m) — cook + cleaver, farmer sprinting on
//             the tail, the cook's knife flying at the ducking turkey,
//             oven glowing, "SPOTTED!" flashing.
//   4-escaped: ESCAPED in the woods — turkey with the flock under tall
//             pines, "DINNER CANCELLED!", stats + restart.
// Usage: node shots.cjs [outdir] — serves game/ on localhost and writes
// 1-title.jpg … 4-escaped.jpg at 1280x720 (re-encoded if > 256 KiB).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('/home/hatch/workspace/mm-wallet/node_modules/playwright-core');

const ROOT = __dirname;
const OUT = process.argv[2] || path.join(ROOT, 'screenshots');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0]);
      let fp = path.join(ROOT, 'game', urlPath === '/' ? 'index.html' : urlPath);
      if (!fp.startsWith(path.join(ROOT, 'game'))) { res.writeHead(403); return res.end(); }
      fs.readFile(fp, (err, data) => {
        if (err) { res.writeHead(404); return res.end('nf'); }
        res.writeHead(200, { 'content-type': MIME[path.extname(fp)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function state(page) {
  return page.evaluate(() => window.__gobble && window.__gobble.state());
}

async function waitFor(page, fn, timeoutMs, label) {
  const t0 = Date.now();
  for (;;) {
    const s = await state(page);
    if (s && fn(s)) return s;
    if (Date.now() - t0 > timeoutMs) throw new Error('timeout waiting for ' + label);
    await sleep(50);
  }
}

// Autopilot: sprint + jump the next obstacle when close. Returns a stop fn.
function autopilot(page) {
  let stop = false;
  const stopFn = () => { stop = true; };
  (async () => {
    while (!stop) {
      try {
        const s = await state(page);
        if (!s) { await sleep(50); continue; }
        if (s.mode !== 'play') { await sleep(50); continue; }
        if (s.nextObstacle && s.nextObstacle.distPx < 170 && s.nextObstacle.distPx > 0 && s.turkey.onGround) {
          await page.keyboard.press('Space');
        }
      } catch (e) { /* page may be closing */ }
      await sleep(40);
    }
  })();
  return stopFn;
}

async function shoot(page, name, quality) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, type: 'jpeg', quality });
  let size = fs.statSync(file).size;
  if (size > 256 * 1024) {
    await page.screenshot({ path: file, type: 'jpeg', quality: 70 });
    size = fs.statSync(file).size;
  }
  console.log(name, size, 'bytes');
  if (size > 256 * 1024) throw new Error(name + ' still over 256 KiB at q70');
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const { server, port } = await serve();
  const browser = await chromium.launch({
    executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    // ---- 1-title ----
    let ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    let page = await ctx.newPage();
    page.on('pageerror', (e) => { console.error('PAGEERROR', e.message); process.exitCode = 1; });
    await page.goto(`http://127.0.0.1:${port}/index.html?shot=title&seed=7`);
    await page.waitForFunction(() => window.__gobbleReady, null, { timeout: 15000 });
    await sleep(1600);
    await shoot(page, '1-title.jpg', 88);
    await ctx.close();

    // ---- 2-play: cornfield mid-run, jump the staged scarecrow ----
    ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    page = await ctx.newPage();
    page.on('pageerror', (e) => { console.error('PAGEERROR', e.message); process.exitCode = 1; });
    await page.goto(`http://127.0.0.1:${port}/index.html?shot=play&seed=11`);
    await page.waitForFunction(() => window.__gobbleReady, null, { timeout: 15000 });
    await page.keyboard.down('ArrowRight');
    const stopAuto = autopilot(page);
    // Wait until the turkey is mid-jump over the staged scarecrow.
    await waitFor(page, (s) => s.mode === 'play' && !s.turkey.onGround && s.turkey.y < 540, 20000, 'scarecrow jump apex');
    await shoot(page, '2-play.jpg', 88);
    stopAuto();
    await page.keyboard.up('ArrowRight');
    await ctx.close();

    // ---- 3-chase: kitchen yard, cook's knife flying at the ducking turkey ----
    // Duck EARLY and hold it — the cook's blade crosses within ~0.6s —
    // and shoot the instant it closes to ~140px: knife mid-flight,
    // SPOTTED! still flashing, cook + oven in frame.
    ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    page = await ctx.newPage();
    page.on('pageerror', (e) => { console.error('PAGEERROR', e.message); process.exitCode = 1; });
    await page.goto(`http://127.0.0.1:${port}/index.html?shot=chase&seed=23`);
    await page.waitForFunction(() => window.__gobbleReady, null, { timeout: 15000 });
    await page.keyboard.down('ArrowDown');
    await waitFor(page, (s) => s.mode === 'play' && s.knife.active && Math.abs(s.knife.x - s.turkey.x) < 200, 20000, 'knife closing in');
    await shoot(page, '3-chase.jpg', 88);
    await page.keyboard.up('ArrowDown');
    await ctx.close();

    // ---- 4-escaped: the win screen, staged directly ----
    ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    page = await ctx.newPage();
    page.on('pageerror', (e) => { console.error('PAGEERROR', e.message); process.exitCode = 1; });
    await page.goto(`http://127.0.0.1:${port}/index.html?shot=escaped&seed=5`);
    await page.waitForFunction(() => window.__gobbleReady, null, { timeout: 15000 });
    await sleep(1200);
    const s4 = await state(page);
    if (!s4 || s4.mode !== 'escaped') throw new Error('escaped staging failed, mode=' + (s4 && s4.mode));
    await shoot(page, '4-escaped.jpg', 88);
    await ctx.close();

    console.log('SHOTS DONE');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error('SHOTS FAILED:', e.message); process.exit(1); });
