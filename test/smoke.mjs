// Loads the built single file in headless Chrome, reports console errors, takes screenshots.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const require = createRequire(process.env.PW_DIR + '/package.json');
const { chromium } = require('playwright-core');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.OUT_DIR || '/tmp';

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('file://' + join(root, 'dist', 'papercode.html') + '?lang=en');
await page.screenshot({ path: join(out, 'smoke-start.png'), fullPage: true });
console.log('title', await page.title());
console.log('levels', await page.locator('#levels button').count());
console.log('print cards', await page.locator('#print-sheet .pcard').count());
console.log('errors', JSON.stringify(errors));
await browser.close();
