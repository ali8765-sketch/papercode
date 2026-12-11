// Records the demo video of the real app in headless Chrome, with on-screen captions.
// The camera is a canvas stream showing simulated photos of printed cards (buggy.jpg, lifted.jpg,
// fixed.jpg in DEMO_DIR), so the demo can switch layouts at exact moments.
// Usage: PW_DIR=<playwright dir> DEMO_DIR=<dir with scene jpgs> node tools/record_demo.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
const require = createRequire(process.env.PW_DIR + '/package.json');
const { chromium } = require('playwright-core');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const demo = process.env.DEMO_DIR;
const W = 1600, H = 900;

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: W, height: H },
  recordVideo: { dir: demo, size: { width: W, height: H } } });
await ctx.addInitScript(() => {
  // Simulated camera: a canvas that draws whatever scene image the demo script selects.
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 720;
  const g = cv.getContext('2d');
  window.__demoImg = null;
  setInterval(() => { if (window.__demoImg) g.drawImage(window.__demoImg, 0, 0, 960, 720); }, 66);
  navigator.mediaDevices.getUserMedia = async () => cv.captureStream(15);
});
const page = await ctx.newPage();
const scenes = {};
for (const n of ['buggy', 'lifted', 'fixed']) scenes[n] = 'data:image/jpeg;base64,' + readFileSync(join(demo, n + '.jpg')).toString('base64');
const setCam = (n) => page.evaluate((src) => new Promise((ok) => { const i = new Image(); i.onload = () => { window.__demoImg = i; ok(); }; i.src = src; }), scenes[n]);
const t0 = Date.now();
const stamp = (label) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', label);
const wait = (ms) => page.waitForTimeout(ms);

await page.goto('file://' + join(root, 'dist', 'papercode.html') + '?lang=en');
await page.evaluate(() => localStorage.clear());
await page.goto('file://' + join(root, 'dist', 'papercode.html') + '?lang=en');
await page.addStyleTag({ content: `
  html { zoom: 0.86; }
  #demo-cap { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); z-index: 99;
    max-width: 88%; background: rgba(28,25,23,.92); color: #fff; font: 600 30px/1.3 system-ui, sans-serif;
    padding: 14px 26px; border-radius: 14px; text-align: center; box-shadow: 0 6px 24px rgba(0,0,0,.25); }
  #demo-cap:empty { display: none; }
  #demo-title { position: fixed; inset: 0; z-index: 100; background: #fbf8f1; display: flex; flex-direction: column;
    align-items: center; justify-content: center; text-align: center; padding: 40px; color: #1c1917;
    font-family: system-ui, sans-serif; }
  #demo-title h1 { font-size: 84px; margin: 0 0 12px; letter-spacing: -0.02em; }
  #demo-title p { font-size: 34px; margin: 8px 0; max-width: 1300px; line-height: 1.35; }
  #demo-title .small { font-size: 24px; color: #57534e; }
  #demo-title .mark { display: inline-block; width: 64px; height: 64px; background: #1c1917; box-shadow: inset 0 0 0 8px #fff;
    border: 6px solid #1c1917; vertical-align: -6px; margin-right: 18px; }
  .demo-hl { outline: 6px solid #facc15 !important; outline-offset: 4px; border-radius: 12px; }
` });
const cap = (text) => page.evaluate((t) => {
  let el = document.getElementById('demo-cap');
  if (!el) { el = document.createElement('div'); el.id = 'demo-cap'; document.body.appendChild(el); }
  el.textContent = t;
}, text);
const title = (html) => page.evaluate((h) => {
  let el = document.getElementById('demo-title');
  if (!h) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'demo-title'; document.body.appendChild(el); }
  el.innerHTML = h;
}, html);
const hl = (sel, on = true) => page.evaluate(([s, o]) => {
  document.querySelectorAll('.demo-hl').forEach((e) => e.classList.remove('demo-hl'));
  if (o) { const e = document.querySelector(s); if (e) e.classList.add('demo-hl'); }
}, [sel, on]);
const scrollTo = (sel) => page.evaluate((s) => document.querySelector(s).scrollIntoView({ behavior: 'smooth', block: 'center' }), sel);

// 1. Title and problem (0:00 - 0:18)
stamp('title');
await title('<h1><span class="mark"></span>PaperCode</h1><p>Write your first program with <b>paper cards</b>.</p>' +
  '<p class="small">Free · works offline · no account · no keyboard needed · English, Español, Deutsch</p>');
await wait(5500);
await title('<p style="font-size:40px"><b>The problem</b></p><p>Many beginner coding clubs share one laptop or phone per group,<br>' +
  'and young learners often cannot type yet.</p><p>Paid tangible coding kits need special tablets and plastic pieces.</p>' +
  '<p style="margin-top:28px"><b>PaperCode:</b> print cards on plain paper, lay them on a table, and let one shared camera read the program.</p>');
await wait(9500);
await title(null);

// 2. Print sheet (0:18 - 0:27)
stamp('print');
await page.emulateMedia({ media: 'print' });
await cap('1 · Print the cards on any printer. Each card has a black-and-white marker the camera can read.');
await wait(6500);
await page.emulateMedia({ media: 'screen' });

// 3. Camera reads the buggy program (Level 4)
stamp('camera');
await page.locator('#levels button').nth(3).click();
await setCam('buggy');
await cap('2 · Level 4 "Fix the bug": the cards are laid out in rows, like reading a book.');
await wait(3500);
await page.click('#cam-btn');
await cap('The camera finds each card, numbers it in reading order…');
await wait(4500);
await hl('#python');
await cap('…and shows the same program as real Python code.');
await wait(4500);
await hl('', false);
await scrollTo('#world');
await page.locator('#speed').fill('3');
await cap('3 · Run it. The robot follows the cards one by one.');
await page.click('#run-btn');
await page.waitForFunction(() => { const s = window.PaperCodeApp.state; return s.sim && s.cursor >= s.sim.events.length - 1; });
await wait(800);
await hl('#result');
await cap('Bump! The app names the card that failed. The learner has to find the bug.');
await wait(5500);
await hl('#trace');
await cap('Every step is written down: loop rounds, moves, turns. This is the trace a programmer reads.');
await wait(5000);
await hl('', false);

// 4. Swap one card (the camera feed switches to the fixed layout at ~22 s after it opened)
stamp('swap');
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
await cap('4 · The fix: swap card 4, "Turn left", for "Turn right". The camera reads the new layout.');
await wait(1500);
await setCam('lifted');
await wait(1800);
await setCam('fixed');
await page.waitForFunction(() => window.PaperCodeApp.state.program[3] === 3, null, { timeout: 30000 });
await wait(3500);
await scrollTo('#world');
await page.click('#run-btn');
await page.waitForFunction(() => { const s = window.PaperCodeApp.state; return s.sim && s.cursor >= s.sim.events.length - 1; });
await wait(600);
await hl('#result');
await cap('Solved, with 7 cards: a star for a short program.');
await wait(4500);
await hl('', false);

// 5. Step-by-step tracing
stamp('step');
await page.click('#reset-btn');
await cap('5 · Step mode: the current card and the matching Python line light up together.');
for (let i = 0; i < 6; i++) { await page.click('#step-btn'); await wait(1100); }
await wait(2000);
await page.click('#cam-btn');

// 6. Conditionals and while-loops from a photo (Level 6)
stamp('photo L6');
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
await page.locator('#levels button').nth(5).click();
await page.click('#tab-photo');
await cap('No live camera? Take a photo. Level 6 uses "repeat until goal" and "if wall ahead".');
await page.setInputFiles('#photo-input', join(root, 'test', 'photos', 'L6_solution_2rows.jpg'));
await page.waitForFunction(() => window.PaperCodeApp.state.program.length === 6);
await wait(4500);
await hl('#python');
await cap('Six paper cards become a while loop with an if inside: the same idea as a maze-following algorithm.');
await wait(5000);
await hl('', false);
await scrollTo('#world');
await page.locator('#speed').fill('5');
await page.click('#run-btn');
await page.waitForFunction(() => { const s = window.PaperCodeApp.state; return s.sim && s.cursor >= s.sim.events.length - 1; });
await wait(3500);

// 7. Tap mode, Spanish, predict first
stamp('tap es');
await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
await page.selectOption('#lang', 'es');
await page.click('#tab-tap');
await page.locator('#levels button').nth(1).click();
await cap('6 · No camera at all? Tap the cards. Works with a keyboard and screen readers. Here in Spanish.');
for (const k of ['FORWARD', 'FORWARD', 'FORWARD', 'RIGHT', 'FORWARD', 'FORWARD', 'FORWARD']) {
  await page.locator('#palette [data-card="' + k + '"]').click(); await wait(450);
}
await wait(1200);
await scrollTo('#world');
await page.check('#predict');
await page.locator('#speed').fill('4');
await cap('"Predict first": before running, the learner taps where the robot will stop.');
await page.click('#run-btn');
await wait(2200);
await page.locator('#world rect.cell[data-x="4"][data-y="1"]').click();
await wait(1500);
await page.click('#run-btn');
await page.waitForFunction(() => { const s = window.PaperCodeApp.state; return s.sim && s.cursor >= s.sim.events.length - 1; });
await cap('');
await scrollTo('#result');
await wait(500);
await hl('#result');
await wait(4500);
await hl('', false);

// 8. How it works + honest status (closing)
stamp('closing');
await title('<p style="font-size:42px"><b>How it works</b></p>' +
  '<p>Camera or photo → ArUco marker detection (js-aruco2, MIT) → reading order (rows, left to right)<br>→ parser with clear error messages → Python view → step-by-step robot simulator</p>' +
  '<p>One 115 KB HTML file. No server, no internet, no account. Designed for Chromebook and phone browsers.</p>' +
  '<p class="small" style="margin-top:30px">Prototype status: tested with 65 automated checks, not yet with learners in a classroom.<br>' +
  'The camera images in this video are simulated photos of the printed cards.</p>');
await wait(9000);
await title('<h1><span class="mark"></span>PaperCode</h1><p>Paper in, code out. Every learner can program, with one shared device.</p>' +
  '<p class="small">Next: a pilot with a teacher, more levels, a large-print card set.</p>');
await wait(5000);
stamp('end');
const video = page.video();
await ctx.close();
await browser.close();
console.log('video', await video.path());
