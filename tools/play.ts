/**
 * npm run play — plays a story line in headless Chrome with real key presses and fails when
 * the line cannot be finished, a trigger fires from the wrong place, or the screen layout
 * hides a speaker. Sim proves the ink has no dead ends; this proves a player can walk it.
 *
 *   npm run play                  every route below
 *   npm run play -- ming          only these routes
 *   npm run play -- --shots out   also save one screenshot per beat under out/<route>/
 *   CHROME_PATH=/path/to/chrome   use this browser instead of the installed Chrome
 */
import { mkdirSync } from 'node:fs';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
import { launch } from './lib/browser.ts';

interface State { map: string; busy: boolean; choice: boolean; x: number; y: number; vars: Record<string, unknown> }
type Key = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

class Player {
  problems: string[] = [];
  notes: string[] = [];
  private shots = 0;
  constructor(private page: Page, private route: string, private shotDir?: string) {}

  state(): Promise<State> {
    return this.page.evaluate(() => {
      const f = (window as any).__field;
      return { map: f.mapId, busy: f.busy, choice: f.choices.open, x: Math.round(f.player.pos.x), y: Math.round(f.player.pos.y), vars: f.runner.variables() };
    });
  }

  fail(message: string) {
    this.problems.push(`${this.route}: ${message}`);
  }

  async expect(label: string, vars: Record<string, unknown>, map?: string) {
    const s = await this.state();
    if (map && s.map !== map) this.fail(`${label}: on map ${s.map}, expected ${map}`);
    for (const [k, v] of Object.entries(vars)) if (s.vars[k] !== v) this.fail(`${label}: ${k} is ${s.vars[k]}, expected ${v}`);
  }

  async shot(beat: string) {
    if (!this.shotDir) return;
    mkdirSync(`${this.shotDir}/${this.route}`, { recursive: true });
    await this.page.screenshot({ path: `${this.shotDir}/${this.route}/${String(++this.shots).padStart(2, '0')}-${beat}.png` });
  }

  /** What the current screen hides: speakers behind the choice box or the bubble, or two characters drawn on top of each other. */
  private layout(): Promise<string[]> {
    return this.page.evaluate(() => {
      const f = (window as any).__field, cam = f.cameras.main, out: string[] = [];
      type R = { x: number; y: number; width: number; height: number };
      // The painted part of an actor's current frame on screen (sheets have empty margins), cut to its top `top` share.
      const cache: Record<string, number[]> = ((window as any).__painted ??= {});
      const screen = (a: any, top: number, side: number): R => {
        const fr = a.sprite.frame, key = `${fr.texture.key}/${fr.name}`, b = a.sprite.getBounds();
        if (!cache[key]) {
          const c = document.createElement('canvas'); c.width = fr.cutWidth; c.height = fr.cutHeight;
          const ctx = c.getContext('2d')!; ctx.drawImage(fr.source.image, fr.cutX, fr.cutY, fr.cutWidth, fr.cutHeight, 0, 0, fr.cutWidth, fr.cutHeight);
          const d = ctx.getImageData(0, 0, c.width, c.height).data;
          let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
          for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
          cache[key] = [x0 / c.width, y0 / c.height, (x1 + 1) / c.width, (y1 + 1) / c.height];
        }
        const [fx0, fy0, fx1, fy1] = cache[key];
        const w = b.width * (fx1 - fx0), h = b.height * (fy1 - fy0);
        return { x: (b.x + b.width * fx0 + w * side - cam.scrollX) * cam.zoom + cam.x, y: (b.y + b.height * fy0 - cam.scrollY) * cam.zoom + cam.y, width: w * (1 - 2 * side) * cam.zoom, height: h * top * cam.zoom };
      };
      const overlap = (a: R, b: R) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
      const talkable = [...f.actors.values()].filter((a: any) => a !== f.player && a.sprite.visible && !a.isPose
        && f.map.actors.find((m: any) => m.id === a.id)?.knot && Math.abs(a.pos.x - f.player.pos.x) < 220);
      const box: R | undefined = f.choices.open ? f.choices.bounds : undefined;
      const bubble: R | undefined = f.dialogue === f.speechBubble ? f.speechBubble.bounds : undefined;
      for (const a of [f.player, ...talkable]) {
        const head = screen(a, 0.2, 0.25);
        for (const [name, r] of [['choice box', box], ['speech bubble', bubble]] as const) {
          const share = r ? overlap(r, head) / (head.width * head.height) : 0;
          // A box that grazes a hat is reported, one that hides a quarter of the head fails.
          if (share > 0) out.push(`${share >= 0.25 ? '' : 'note: '}the ${name} covers ${Math.round(share * 100)}% of ${a.id}'s head`);
        }
      }
      if (box && bubble && overlap(box, bubble) > 0) out.push('the choice box covers the speech bubble');
      for (const r of [box, bubble]) if (r && (r.x < 0 || r.y < 0 || r.x + r.width > 960 || r.y + r.height > 540)) out.push('a text box runs off the screen');
      for (const a of talkable) {
        const mine = screen(f.player, 1, 0.15), theirs = screen(a, 1, 0.15);
        if (Math.abs(a.pos.y - f.player.pos.y) < 14 && overlap(mine, theirs) > 0) out.push(`${f.player.id} stands inside ${a.id} (${Math.round(Math.abs(a.pos.x - f.player.pos.x))}px apart)`);
      }
      return out;
    });
  }

  /** Advances dialogue until the story hands control back; `picks` are the choice rows to take, in order. */
  async talk(beat: string, picks: number[] = []) {
    const seen = new Set<string>();
    for (let i = 0; i < 120; i++) {
      const s = await this.state();
      if (!s.busy) return;
      for (const p of await this.layout()) {
        if (seen.has(p)) continue;
        seen.add(p);
        if (p.startsWith('note: ')) this.notes.push(`${this.route}: ${beat}: ${p.slice(6)}`);
        else { this.fail(`${beat}: ${p}`); await this.shot(`${beat}-layout`); }
      }
      if (s.choice) {
        await this.shot(`${beat}-choice`);
        for (let k = picks.shift() ?? 0; k > 0; k--) { await this.page.keyboard.press('ArrowDown'); await this.page.waitForTimeout(80); }
      } else if (i === 0) await this.shot(beat);
      await this.page.keyboard.press('Space');
      await this.page.waitForTimeout(350);
    }
    throw new Error(`${this.route}: ${beat}: dialogue did not end`);
  }

  /** Holds the arrow keys until the player's feet are within 8px of the point. */
  async walk(x: number, y: number) {
    const down = new Set<string>(), limit = Date.now() + 30_000;
    const hold = async (want: string[]) => {
      for (const k of [...down]) if (!want.includes(k)) { await this.page.keyboard.up(k); down.delete(k); }
      for (const k of want) if (!down.has(k)) { await this.page.keyboard.down(k); down.add(k); }
    };
    try {
      while (Date.now() < limit) {
        const s = await this.state(), want: string[] = [];
        if (s.busy) throw new Error(`${this.route}: walking to ${x},${y} started something at ${s.x},${s.y} on ${s.map}`);
        if (Math.abs(s.x - x) > 8) want.push(s.x < x ? 'ArrowRight' : 'ArrowLeft');
        if (Math.abs(s.y - y) > 8) want.push(s.y < y ? 'ArrowDown' : 'ArrowUp');
        if (!want.length) return;
        if (Math.abs(s.x - x) > 200) want.push('Shift');
        await hold(want);
        await this.page.waitForTimeout(40);
      }
      const s = await this.state();
      throw new Error(`${this.route}: could not walk to ${x},${y}; stuck at ${s.x},${s.y} on ${s.map}`);
    } finally {
      await hold([]);
      await this.page.waitForTimeout(120);
    }
  }

  async tap(key: Key, ms = 70) {
    await this.page.keyboard.down(key);
    await this.page.waitForTimeout(ms);
    await this.page.keyboard.up(key);
    await this.page.waitForTimeout(150);
  }

  /** Faces `dir`, interacts, and plays the dialogue that must start. */
  async use(beat: string, dir: Key, picks: number[] = []) {
    await this.tap(dir);
    await this.page.keyboard.press('Space');
    await this.page.waitForTimeout(400);
    if (!(await this.state()).busy) this.fail(`${beat}: nothing happened when interacting`);
    await this.talk(beat, picks);
  }

  /** Faces `dir` and interacts where nothing may start. */
  async useNothing(label: string, dir: Key) {
    await this.tap(dir);
    await this.page.keyboard.press('Space');
    await this.page.waitForTimeout(400);
    if ((await this.state()).busy) { this.fail(`${label}: an interaction started`); await this.talk(label); }
  }

  /** Walks through an exit by holding `dir`, then plays the next map's intro. */
  async leave(beat: string, dir: Key, map: string) {
    await this.page.keyboard.down(dir);
    await this.page.waitForFunction((m) => (window as any).__field.mapId === m && !(window as any).__field.changing, map, { timeout: 10_000 })
      .catch(() => this.fail(`${beat}: holding ${dir} did not lead to ${map}`));
    await this.page.keyboard.up(dir);
    await this.page.waitForTimeout(600);
    await this.talk(beat);
    await this.shot(beat);
  }
}

const ROUTES: Record<string, { query: string; play: (p: Player) => Promise<void> }> = {
  // The Ming line from the canal street to finding the bookworm, winning the debate with every clue.
  ming: {
    query: '?map=ming_canal_street',
    async play(p) {
      await p.talk('intro');
      await p.walk(300, 440); await p.use('bookshop', 'ArrowUp');
      await p.walk(780, 440); await p.use('drying-sheets', 'ArrowUp', [0]);
      await p.expect('drying sheets', { seen_sheets: true, clue_xian: true });
      await p.walk(1250, 430); await p.use('teahouse', 'ArrowUp');
      await p.walk(2400, 425); await p.walk(2500, 396); await p.walk(2660, 368); await p.use('bridge', 'ArrowUp');
      await p.walk(2820, 396); await p.walk(2930, 440);
      await p.walk(3300, 456); await p.useNothing('andreas from 400px away', 'ArrowRight');
      await p.walk(3900, 456).catch(() => undefined); // straight at Andreas: he stops the player
      const beside = await p.state();
      if (beside.x > 3660) p.fail(`andreas: the player walked through him to x=${beside.x}`);
      await p.use('andreas', 'ArrowRight', [0]);
      await p.walk(beside.x, 425); await p.walk(3800, 425); await p.walk(4100, 440); // around him
      await p.leave('scriptorium', 'ArrowUp', 'ming_scriptorium');

      // Its right end is a row behind Kuang: facing him from there must read the table, not start the debate.
      await p.walk(640, 345); await p.use('reading-table', 'ArrowRight');
      await p.expect('reading table', { seen_notes: true, debate_done: false });
      await p.walk(285, 333); await p.use('cat-before-debate', 'ArrowRight');
      await p.walk(165, 333); await p.use('chest-before-debate', 'ArrowRight');
      await p.expect('chest before the debate', { found_maiwang: false });
      await p.walk(560, 452); await p.walk(760, 452).catch(() => undefined); // straight at Kuang
      await p.use('debate', 'ArrowRight', [1, 0, 0]);
      await p.expect('debate', { debate_done: true, debate_score: 3, kuang_hint: true });
      await p.walk(560, 420); await p.walk(285, 333); await p.use('cat', 'ArrowRight');
      // The chest sits next to the door: pacing in front of it must not leave the room.
      await p.walk(150, 333); await p.walk(230, 333); await p.walk(150, 333);
      await p.useNothing('chest facing away', 'ArrowLeft');
      await p.expect('in front of the chest', {}, 'ming_scriptorium');
      await p.use('chest', 'ArrowRight');
      await p.expect('end', { found_maiwang: true }, 'ming_scriptorium');
      await p.shot('end');
      await p.leave('back-to-street', 'ArrowLeft', 'ming_canal_street');
    },
  },
};

const args = process.argv.slice(2);
const shotAt = args.indexOf('--shots');
const shotDir = shotAt >= 0 ? args.splice(shotAt, 2)[1] : undefined;
const names = args.length ? args : Object.keys(ROUTES);
const unknown = names.filter((n) => !ROUTES[n]);
if (unknown.length) { console.error(`play: unknown route(s) ${unknown.join(', ')}; known: ${Object.keys(ROUTES).join(', ')}`); process.exit(1); }

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls!.local[0];
const problems: string[] = [], notes: string[] = [];
const browser = await launch();
try {
  for (const name of names) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', (e) => problems.push(`${name}: uncaught: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`${name}: console: ${m.text()}`); });
    // tsx wraps named functions in __name(); code sent to the page needs it defined there.
    await page.addInitScript('window.__name = (f) => f');
    const player = new Player(page, name, shotDir);
    const started = Date.now();
    try {
      await page.goto(`${base}${ROUTES[name].query}`);
      await page.waitForFunction(() => (window as any).__game?.scene?.isActive('field'), null, { timeout: 30_000 });
      await page.waitForTimeout(2000);
      await ROUTES[name].play(player);
    } catch (e) {
      await player.shot('stopped');
      problems.push((e as Error).message.split('\n')[0]);
    }
    problems.push(...player.problems);
    notes.push(...player.notes);
    await page.close();
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name} (${Math.round((Date.now() - started) / 1000)}s)`);
  }
} finally {
  await browser.close();
  await server.close();
}
if (notes.length) console.log(`\nplay: ${notes.length} note(s), not failures\n${notes.map((n) => `  ${n}`).join('\n')}`);
if (problems.length) {
  console.error(`\nplay: ${problems.length} problem(s)\n${[...new Set(problems)].map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`play: ${names.length} route(s) ok`);
