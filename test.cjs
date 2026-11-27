// Gobble Dash v2 — hands-on playtest (Playwright, REAL keys).
// 10 checks: load, title, start, distance grows, jump, duck, pause/resume,
// score grows, knife throw observed, FPS >= 0.85 with zero console/page
// errors. Usage: node test.cjs — exits 0 only when all 10 pass.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('/home/hatch/workspace/mm-wallet/node_modules/playwright-core');

const ROOT = __dirname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0]);
      const fp = path.join(ROOT, 'game', urlPath === '/' ? 'index.html' : urlPath);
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

async function main() {
  const results = [];
  const check = (name, ok, detail) => {
    results.push({ name, ok: !!ok });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  };
  const { server, port } = await serve();
  const browser = await chromium.launch({
    executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('requestfailed', (r) => errors.push('reqfail: ' + r.url()));

    await page.goto(`http://127.0.0.1:${port}/index.html?seed=99`);
    await page.waitForFunction(() => window.__gobbleReady, null, { timeout: 15000 });
    check('1 load + ready', true);
    let s = await page.evaluate(() => window.__gobble.state());
    check('2 title mode', s.mode === 'title', 'mode=' + s.mode);

    await page.keyboard.press('Space');
    await sleep(300);
    s = await page.evaluate(() => window.__gobble.state());
    check('3 Space starts the run', s.mode === 'play', 'mode=' + s.mode);

    await page.keyboard.down('ArrowRight');
    const d0 = (await page.evaluate(() => window.__gobble.state())).distM;
    await sleep(2000);
    s = await page.evaluate(() => window.__gobble.state());
    check('4 distance grows while running', s.distM > d0 + 5, `dist ${d0}m -> ${s.distM}m`);

    // Poll (the machine renders slowly — a press can take ~1s to show).
    async function pollFor(fn, timeoutMs, label) {
      const t0 = Date.now();
      for (;;) {
        const st = await page.evaluate(() => window.__gobble.state());
        if (fn(st)) return st;
        if (Date.now() - t0 > timeoutMs) return st;
        await sleep(120);
      }
    }

    await page.keyboard.press('Space');
    s = await pollFor((st) => st.mode === 'play' && !st.turkey.onGround && st.turkey.y < 590, 3000);
    check('5 jump works (airborne)', s.mode === 'play' && (!s.turkey.onGround || s.turkey.y < 590), `y=${s.turkey.y} onGround=${s.turkey.onGround}`);
    await sleep(1500);

    await page.keyboard.down('ArrowDown');
    s = await pollFor((st) => st.turkey.ducking === true, 3000);
    check('6 duck works', s.turkey.ducking === true, 'ducking=' + s.turkey.ducking);
    await page.keyboard.up('ArrowDown');

    await page.keyboard.press('KeyP');
    s = await pollFor((st) => st.mode === 'paused', 3000);
    const paused = s.mode === 'paused';
    await page.keyboard.press('KeyP');
    s = await pollFor((st) => st.mode === 'play', 3000);
    check('7 pause + resume', paused && s.mode === 'play', `paused=${paused} resumed=${s.mode}`);

    const sc0 = (await page.evaluate(() => window.__gobble.state())).score;
    await sleep(2000);
    s = await page.evaluate(() => window.__gobble.state());
    check('8 score grows', s.score > sc0, `score ${sc0} -> ${s.score}`);

    // Keep sprinting; a knife is thrown from 8s of game time in. Duck when it flies.
    let sawKnife = false;
    let sawStuck = false;
    const t0 = Date.now();
    while (Date.now() - t0 < 75000) {
      s = await page.evaluate(() => window.__gobble.state());
      if (s.mode !== 'play') break;
      if (s.knife.active) {
        sawKnife = true;
        await page.keyboard.down('ArrowDown');
        await sleep(700);
        await page.keyboard.up('ArrowDown');
      }
      if (s.stuckKnives > 0) { sawStuck = true; break; }
      // Hop the odd fence so the run survives while we wait.
      if (s.nextObstacle && s.nextObstacle.distPx < 130 && s.turkey.onGround) {
        await page.keyboard.press('Space');
      }
      await sleep(60);
    }
    check('9 knife throw observed (flies + sticks)', sawKnife && sawStuck, `flew=${sawKnife} stuck=${sawStuck}`);
    await page.keyboard.up('ArrowRight');

    await sleep(1000);
    s = await page.evaluate(() => window.__gobble.state());
    check('10 FPS >= 0.85 and zero errors', s.fps >= 0.85 && errors.length === 0, `fps=${s.fps} errors=${errors.length} ${errors.slice(0, 3).join(' | ')}`);

    await ctx.close();
  } finally {
    await browser.close();
    server.close();
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} PASS`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error('TEST FAILED:', e.message); process.exit(1); });
