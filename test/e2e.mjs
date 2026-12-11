// End-to-end checks of dist/papercode.html in headless Chrome.
// Usage: PW_DIR=<dir with playwright-core> node test/e2e.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const require = createRequire(process.env.PW_DIR + '/package.json');
const { chromium } = require('playwright-core');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = 'file://' + join(root, 'dist', 'papercode.html');
const photos = join(root, 'test', 'photos');
const manifest = JSON.parse(readFileSync(join(photos, 'manifest.json'), 'utf8'));
const shots = process.env.OUT_DIR;
let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  ✔ ' + name); }
  else { fail++; console.log('  ✖ ' + name + (detail ? ' — ' + detail : '')); }
}

async function open(browser, lang = 'en') {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  const errors = [], network = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) network.push(r.url()); });
  await page.goto(app + '?lang=' + lang);
  await page.evaluate(() => localStorage.clear());
  await page.goto(app + '?lang=' + lang);
  return { page, ctx, errors, network };
}
const program = (page) => page.evaluate(() => window.PaperCodeApp.state.program.slice());
async function runToEnd(page) {
  await page.locator('#speed').fill('5');
  await page.click('#run-btn');
  await page.waitForFunction(() => {
    const s = window.PaperCodeApp.state;
    return s.sim && s.cursor >= s.sim.events.length - 1;
  }, null, { timeout: 30000 });
  return page.evaluate(() => ({ status: window.PaperCodeApp.state.sim.result.status, text: document.getElementById('result').textContent }));
}
async function level(page, n) { await page.locator('#levels button').nth(n - 1).click(); }

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });

console.log('Photo reading (simulated photos of printed cards)');
{
  const { page, errors } = await open(browser);
  await page.click('#tab-photo');
  for (const [name, expected] of Object.entries(manifest)) {
    await page.setInputFiles('#photo-input', join(photos, name + '.jpg'));
    await page.waitForFunction((n) => /\d/.test(document.getElementById('photo-status').textContent) &&
      document.getElementById('photo-status').dataset.last !== n, name, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(300);
    await page.evaluate((n) => { document.getElementById('photo-status').dataset.last = n; }, name);
    const got = await program(page);
    check(name + ' read as ' + got.length + ' cards in order', JSON.stringify(got) === JSON.stringify(expected),
      'got ' + JSON.stringify(got) + ' expected ' + JSON.stringify(expected));
    if (shots && name === 'L6_solution_2rows') await page.screenshot({ path: join(shots, 'e2e-photo-L6.png'), fullPage: true });
  }
  check('no page errors', errors.length === 0, errors.join(' | '));
  await page.context().close();
}

console.log('Debugging flow from photos: bug crashes, one-card fix succeeds');
{
  const { page } = await open(browser);
  await page.click('#tab-photo');
  await level(page, 4);
  await page.setInputFiles('#photo-input', join(photos, 'L4_buggy_2rows.jpg'));
  await page.waitForFunction(() => window.PaperCodeApp.state.program.length === 7, null, { timeout: 15000 });
  let r = await runToEnd(page);
  check('buggy program crashes', r.status === 'crash', r.text);
  check('crash message names card 6', /6/.test(r.text), r.text);
  check('crashing card is highlighted red', await page.locator('#program li.error').count() === 1);
  if (shots) await page.screenshot({ path: join(shots, 'e2e-L4-crash.png'), fullPage: true });
  await page.setInputFiles('#photo-input', join(photos, 'L4_fixed_2rows.jpg'));
  await page.waitForFunction(() => window.PaperCodeApp.state.program[3] === 3, null, { timeout: 15000 });
  r = await runToEnd(page);
  check('fixed program succeeds', r.status === 'success', r.text);
  await level(page, 6);
  await page.setInputFiles('#photo-input', join(photos, 'L6_solution_2rows.jpg'));
  await page.waitForFunction(() => window.PaperCodeApp.state.program.length === 6, null, { timeout: 15000 });
  r = await runToEnd(page);
  check('level 6 conditional loop succeeds with star', r.status === 'success' && /★/.test(r.text), r.text);
  check('level 4 and 6 marked solved in level bar', await page.locator('#levels .done').count() === 2);
  if (shots) await page.screenshot({ path: join(shots, 'e2e-L6-success.png'), fullPage: true });
  await page.context().close();
}

console.log('Tap mode with keyboard only');
{
  const { page, errors } = await open(browser);
  await page.click('#tab-tap');
  const fwd = page.locator('#palette [data-card="FORWARD"]');
  for (let i = 0; i < 3; i++) { await fwd.focus(); await page.keyboard.press('Enter'); }
  check('three FORWARD cards added by keyboard', JSON.stringify(await program(page)) === '[1,1,1]');
  check('Python view shows three calls', (await page.locator('#python').textContent()).split('robot.forward()').length === 4);
  await page.locator('#run-btn').focus();
  await page.locator('#speed').fill('5');
  await page.locator('#run-btn').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('result').classList.contains('ok'), null, { timeout: 10000 });
  check('level 1 solved from keyboard', /★/.test(await page.locator('#result').textContent()));
  // edit tools: remove one card, move cards
  await page.locator('#program li').first().locator('button').nth(2).click();
  check('remove button deletes a card', (await program(page)).length === 2);
  // nesting errors are explained
  await page.locator('#palette [data-card="REPEAT2"]').click();
  check('missing END error shown', /End/.test(await page.locator('#errors').textContent()));
  check('Python view marks an unfinished program', /Not finished yet/.test(await page.locator('#python').textContent()));
  await page.click('#run-btn');
  check('invalid program does not run', await page.locator('#result.bad').count() === 1);
  // step mode builds the trace
  await page.click('#clear-btn');
  await level(page, 2);
  for (const k of ['FORWARD', 'FORWARD', 'FORWARD', 'RIGHT']) await page.locator('#palette [data-card="' + k + '"]').click();
  for (let i = 0; i < 4; i++) await page.click('#step-btn');
  const trace = await page.locator('#trace li').allTextContents();
  check('step mode shows one line per step', trace.length === 4, JSON.stringify(trace));
  check('trace items keep list numbering (no class clash)', await page.evaluate(() =>
    [...document.querySelectorAll('#trace li')].every((li) => getComputedStyle(li).display === 'list-item')));
  check('current card highlighted while stepping', await page.locator('#program li.current').count() === 1);
  check('current Python line highlighted', await page.locator('#python .line.current').count() === 1);
  check('step is announced in a live region', (await page.locator('#announce').textContent()).length > 0);
  check('board description lists walls for screen readers', /Walls at: column 3 row 3/.test(await page.locator('#board-desc').textContent()));
  await page.locator('#levels button').nth(5).focus();
  await page.keyboard.press('Enter');
  check('focus stays on the chosen level button', await page.evaluate(() => document.activeElement === document.querySelectorAll('#levels button')[5]));
  check('level 6 board lists its 13 walls', (await page.locator('#board-desc').textContent()).split(';').length === 13);
  await page.locator('#levels button').nth(2).click();
  check('level 3 (mostly walls) described by its open squares', /Open squares:/.test(await page.locator('#board-desc').textContent()));
  check('level buttons have translated accessible name', (await page.locator('#levels').getAttribute('aria-label')) === 'Levels');
  if (shots) await page.screenshot({ path: join(shots, 'e2e-tap-step.png'), fullPage: true });
  check('no page errors', errors.length === 0, errors.join(' | '));
  await page.context().close();
}

console.log('Predict first');
{
  const { page } = await open(browser);
  await page.click('#tab-tap');
  for (let i = 0; i < 2; i++) await page.locator('#palette [data-card="FORWARD"]').click();
  await page.check('#predict');
  await page.click('#run-btn');
  check('asks for a prediction before running', /tap the square/i.test(await page.locator('#result').textContent()));
  await page.locator('#world rect.cell[data-x="2"][data-y="1"]').click();
  const r = await runToEnd(page);
  check('prediction compared with result', /prediction was right/i.test(r.text), r.text);
  // the goal square is covered by the flag drawing; it must still be selectable
  await page.click('#reset-btn');
  await page.locator('#palette [data-card="FORWARD"]').click();
  await page.click('#run-btn');
  await page.locator('#world rect.cell[data-x="3"][data-y="1"]').click({ timeout: 5000 });
  const r2 = await runToEnd(page);
  check('goal square (under the flag) can be predicted', /prediction was right/i.test(r2.text), r2.text);
  await page.context().close();
}

console.log('Languages');
for (const [lang, word, run] of [['es', 'Adelante', 'Ejecutar'], ['de', 'Vorwärts', 'Start']]) {
  const { page } = await open(browser, lang);
  await page.click('#tab-tap');
  check(lang + ': palette translated', (await page.locator('#palette [data-card="FORWARD"]').textContent()).includes(word));
  check(lang + ': run button translated', (await page.locator('#run-btn').textContent()).includes(run));
  check(lang + ': html lang set', (await page.evaluate(() => document.documentElement.lang)) === lang);
  if (shots && lang === 'es') await page.screenshot({ path: join(shots, 'e2e-es.png'), fullPage: true });
  await page.context().close();
}

console.log('Print sheet');
{
  const { page, network } = await open(browser);
  await page.emulateMedia({ media: 'print' });
  check('30 printable cards with markers', await page.locator('#print-sheet .pcard svg').count() === 30);
  const pdfPath = join(shots || '/tmp', 'cards.pdf');
  await page.pdf({ path: pdfPath, format: 'A4' });
  check('no network requests (works offline)', network.length === 0, network.join(' '));
  await page.emulateMedia({ media: 'screen' });
  // Render page 1 of the real print PDF to an image and read it back through Photo mode.
  const pngBase = join(shots || '/tmp', 'printpage');
  execFileSync('pdftoppm', ['-r', '90', '-f', '1', '-l', '1', '-singlefile', '-png', pdfPath, pngBase]);
  await page.click('#tab-photo');
  await page.setInputFiles('#photo-input', pngBase + '.png');
  await page.waitForFunction(() => window.PaperCodeApp.state.program.length > 0, null, { timeout: 15000 }).catch(() => {});
  const got = await program(page);
  check('cards from the real print PDF are read back (12 cards, page order)',
    JSON.stringify(got) === JSON.stringify([1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3]), JSON.stringify(got));
  await page.context().close();
}
await browser.close();

console.log('Live camera (fake camera stream from a simulated photo)');
{
  const y4m = join(process.env.OUT_DIR || '/tmp', 'cam.y4m');
  if (!existsSync(y4m)) {
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-loop', '1', '-i', join(photos, 'L6_solution_2rows.jpg'), '-t', '3',
      '-vf', 'scale=1280:960,format=yuv420p', '-r', '15', y4m]);
  }
  const b2 = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + y4m] });
  const ctx = await b2.newContext({ viewport: { width: 1366, height: 900 }, permissions: ['camera'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(app + '?lang=en');
  await page.click('#cam-btn');
  await page.waitForFunction(() => /read/.test(document.getElementById('cam-status').textContent), null, { timeout: 20000 })
    .catch(() => {});
  const got = await program(page);
  check('camera locks the program after stable frames', JSON.stringify(got) === JSON.stringify(manifest.L6_solution_2rows),
    'got ' + JSON.stringify(got) + ' status: ' + await page.locator('#cam-status').textContent());
  if (shots) await page.screenshot({ path: join(shots, 'e2e-camera.png'), fullPage: true });
  await page.click('#cam-btn');
  check('camera stops', await page.evaluate(() => window.PaperCodeApp.state.camera.stream === null));
  await page.click('#cam-btn');
  await page.waitForFunction(() => window.PaperCodeApp.state.camera.stream !== null, null, { timeout: 10000 });
  await page.click('#tab-tap');
  check('leaving Camera mode releases the camera', await page.evaluate(() => window.PaperCodeApp.state.camera.stream === null &&
    document.getElementById('video').srcObject === null));
  await page.click('#tab-camera');
  await page.click('#cam-btn');
  await page.click('#tab-photo'); // switch away while getUserMedia may still be pending
  await page.waitForTimeout(1500);
  check('camera started then abandoned is not left running', await page.evaluate(() => window.PaperCodeApp.state.camera.stream === null));
  check('no page errors', errors.length === 0, errors.join(' | '));
  await b2.close();
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
