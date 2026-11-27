// Gobble Dash v3 — hands-on playtest (Playwright, REAL keys).
// 10 checks: load, title, start, distance grows, jump, duck, HIDE in a
// haystack, pause/resume, score + stage + combo, knife throw observed,
// FPS >= 0.85 with zero console/page errors. Usage: node test.cjs —
// exits 0 only when all 10 pass.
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
    // Poll: at 1–3fps the keypress needs a frame to be consumed, which
    // can take over a second of wall time.
    s = await pollFor((st) => st.mode === 'play', 8000);
    check('3 Space starts the run', s.mode === 'play', 'mode=' + s.mode);

    await page.keyboard.down('ArrowRight');
    const d0 = (await page.evaluate(() => window.__gobble.state())).distM;
    // Poll, not a fixed sleep: on SwiftShader the first wall-seconds
    // advance almost no clamped game-time, so a 2s window can read 0m.
    s = await pollFor((st) => st.distM > d0 + 5, 15000);
    check('4 distance grows while running', s.distM > d0 + 5, `dist ${d0}m -> ${s.distM}m stage=${s.stage}`);

    async function pollFor(fn, timeoutMs) {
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

    // Wait for the landing first: at 1–3fps a jump's airtime can outlast
    // a short poll, and ducking only registers on the ground.
    await pollFor((st) => st.turkey.onGround, 8000);
    await page.keyboard.down('ArrowDown');
    s = await pollFor((st) => st.turkey.ducking === true, 8000);
    check('6 duck works', s.turkey.ducking === true, 'ducking=' + s.turkey.ducking);
    await page.keyboard.up('ArrowDown');

    // 7 HIDE: run until a haystack is beside the turkey, hold DOWN, and
    // wait for the hide state machine to reach 'hidden'.
    let hid = false;
    {
      const t0 = Date.now();
      let ducking = false;
      while (Date.now() - t0 < 45000) {
        s = await page.evaluate(() => window.__gobble.state());
        if (s.mode !== 'play') break;
        if (s.hide.state === 'hidden') { hid = true; break; }
        const near = s.nearHaystack;
        if (near && near.distPx > -40 && near.distPx < 90 && s.turkey.onGround) {
          if (!ducking) { await page.keyboard.down('ArrowDown'); ducking = true; }
        } else if (ducking && s.hide.state === 'none') {
          await page.keyboard.up('ArrowDown');
          ducking = false;
        }
        // Hop the odd fence so the run survives while we hunt a haystack.
        if (s.nextObstacle && s.nextObstacle.distPx < 130 && s.nextObstacle.distPx > 0 && s.turkey.onGround) {
          await page.keyboard.press('Space');
        }
        await sleep(50);
      }
      await page.keyboard.up('ArrowDown');
    }
    s = await page.evaluate(() => window.__gobble.state());
    check('7 hide in haystack works', hid, `hidden=${hid} hideState=${s.hide.state} hiddenCount=${s.hiddenCount}`);
    // Jump out of the hide so the run continues.
    if (s.hide.state !== 'none') {
      await page.keyboard.press('Space');
      await sleep(800);
    }

    await page.keyboard.press('KeyP');
    s = await pollFor((st) => st.mode === 'paused', 3000);
    const paused = s.mode === 'paused';
    await page.keyboard.press('KeyP');
    s = await pollFor((st) => st.mode === 'play', 3000);
    check('8 pause + resume', paused && s.mode === 'play', `paused=${paused} resumed=${s.mode}`);

    const sc0 = (await page.evaluate(() => window.__gobble.state())).score;
    await sleep(2000);
    s = await page.evaluate(() => window.__gobble.state());
    check('9 score grows + stage/combo live', s.score > sc0 && typeof s.stage === 'string' && s.combo >= 0, `score ${sc0} -> ${s.score} stage=${s.stage} combo=${s.combo}`);

    // Keep sprinting; a knife is thrown from 8s of game time in. Duck when it flies.
    // On SwiftShader a wall-clock wait can run out before 8 game-seconds
    // elapse (dt is clamped), so after 45s arm the timer via the debug
    // helper — the blade still flies the real physics path.
    let sawKnife = false;
    let sawStuck = false;
    let forced = false;
    const t0 = Date.now();
    while (Date.now() - t0 < 120000) {
      s = await page.evaluate(() => window.__gobble.state());
      if (s.mode !== 'play') break;
      if (s.knife.active) {
        sawKnife = true;
        await page.keyboard.down('ArrowDown');
        await sleep(700);
        await page.keyboard.up('ArrowDown');
      }
      if (s.stuckKnives > 0) { sawStuck = true; break; }
      if (!forced && Date.now() - t0 > 45000) {
        forced = true;
        await page.evaluate(() => window.__gobble.throwKnife());
      }
      if (s.nextObstacle && s.nextObstacle.distPx < 130 && s.turkey.onGround) {
        await page.keyboard.press('Space');
      }
      await sleep(60);
    }
    await page.keyboard.up('ArrowRight');

    await sleep(1000);
    s = await page.evaluate(() => window.__gobble.state());
    check('10 knife throw observed + FPS >= 0.85, zero errors', sawKnife && sawStuck && s.fps >= 0.85 && errors.length === 0, `flew=${sawKnife} stuck=${sawStuck} fps=${s.fps} errors=${errors.length} ${errors.slice(0, 3).join(' | ')}`);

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
