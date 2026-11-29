/**
 * npm run smoke — boots the game in headless Chrome on every map and fails on uncaught
 * errors, console errors, failed requests or a blank canvas. Typecheck, lint and sim never
 * start Phaser; this does.
 *
 *   npm run smoke                 every map in content/maps and content/greybox, plus the default start
 *   npm run smoke -- gate library only these maps
 *   CHROME_PATH=/path/to/chrome   use this browser instead of the installed Chrome
 */
import { existsSync, readdirSync } from 'node:fs';
import { chromium, type Browser } from 'playwright-core';
import sharp from 'sharp';
import { createServer } from 'vite';
import { MAP_DIRS } from './lib/content.ts';

const SETTLE_MS = 2500; // longer than the map's loop fade-in, so audio tween races surface
const CHROME_PATHS = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];

async function launch(): Promise<Browser> {
  const args = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'];
  const executablePath = process.env.CHROME_PATH ?? CHROME_PATHS.find((p) => existsSync(p));
  try {
    return await chromium.launch(executablePath ? { executablePath, args } : { channel: 'chrome', args });
  } catch (e) {
    throw new Error(`smoke: could not start Chrome; install it or set CHROME_PATH.\n${(e as Error).message}`);
  }
}

async function visit(browser: Browser, base: string, label: string, query: string): Promise<string[]> {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`uncaught: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  try {
    await page.goto(`${base}${query}`);
    await page.waitForFunction(() => (window as any).__game?.scene?.isActive('field'), null, { timeout: 30_000 });
    await page.waitForTimeout(SETTLE_MS);
    for (let i = 0; i < 3; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(300); }
    const { channels } = await sharp(await page.locator('canvas').screenshot()).stats();
    if (Math.max(...channels.slice(0, 3).map((c) => c.stdev)) < 8) errors.push('canvas is blank (one flat colour)');
  } catch (e) {
    errors.push(`did not reach the field scene: ${(e as Error).message.split('\n')[0]}`);
  }
  await page.close();
  console.log(`${errors.length ? 'FAIL' : 'ok  '} ${label}`);
  return [...new Set(errors)].map((e) => `${label}: ${e}`);
}

const only = process.argv.slice(2);
const maps = MAP_DIRS.flatMap((dir) => readdirSync(dir)).filter((f) => f.endsWith('.tmj')).map((f) => f.slice(0, -4))
  .filter((m) => !only.length || only.includes(m));
const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls!.local[0];
const errors: string[] = [];
let browser: Browser | undefined;
try {
  browser = await launch();
  for (const m of maps) errors.push(...await visit(browser, base, m, `?map=${m}`));
  if (!only.length) errors.push(...await visit(browser, base, 'default start', ''));
} finally {
  await browser?.close();
  await server.close();
}
if (errors.length) {
  console.error(`\nsmoke: ${errors.length} problem(s)\n${errors.map((e) => `  ${e}`).join('\n')}`);
  process.exit(1);
}
console.log(`smoke: ${maps.length} map(s) ok`);
