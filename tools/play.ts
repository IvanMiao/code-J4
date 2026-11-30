/**
 * npm run play — plays a story line in headless Chrome with real key presses and fails when
 * the line cannot be finished, a trigger fires from the wrong place, or the screen layout
 * hides a speaker. Sim proves the ink has no dead ends; this proves a player can walk it.
 *
 *   npm run play                  every route below
 *   npm run play -- ming          only these routes
 *   npm run storyboard            also save one picture per beat under storyboard/<route>/ for
 *                                 the owner to approve in npm run review (see tools/lib/beats.ts)
 *   CHROME_PATH=/path/to/chrome   use this browser instead of the installed Chrome
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import type { Page } from 'playwright-core';
import { createServer } from 'vite';
import sharp from 'sharp';
import { requiredAssets } from './lib/approvals.ts';
import { BEAT_QUESTIONS, BEATS, beatKey, beatStamps, STORYBOARD_DIR } from './lib/beats.ts';
import { launch } from './lib/browser.ts';

interface State { map: string; busy: boolean; choice: boolean; knot: string | null; x: number; y: number; vars: Record<string, unknown> }
type Key = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

class Player {
  problems: string[] = [];
  notes: string[] = [];
  /** Beats seen so far, in order. */
  captured: string[] = [];
  private problemShots = 0;
  constructor(private page: Page, private route: string, private save: boolean) {}

  state(): Promise<State> {
    return this.page.evaluate(() => {
      const f = (window as any).__field;
      return { map: f.mapId, busy: f.busy, choice: f.choices.open, knot: f.runner.currentKnot, x: Math.round(f.player.pos.x), y: Math.round(f.player.pos.y), vars: f.runner.variables() };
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

  /** Marks a declared beat as reached, checks it shows the declared map and knot, and saves its picture. */
  async shot(id: string) {
    if (this.captured.includes(id)) return;
    const beat = BEATS[this.route]?.find((b) => b.id === id);
    if (!beat) return this.fail(`beat "${id}" is not declared in tools/lib/beats.ts`);
    this.captured.push(id);
    const s = await this.state();
    if (s.map !== beat.map) this.fail(`${id}: on map ${s.map}, declared on ${beat.map}`);
    if (beat.knot && s.busy && s.knot !== beat.knot) this.fail(`${id}: shows knot ${s.knot}, declared ${beat.knot}`);
    if (!this.save) return;
    mkdirSync(`${STORYBOARD_DIR}/${this.route}`, { recursive: true });
    await this.page.screenshot({ path: `${STORYBOARD_DIR}/${this.route}/${id}.png` });
  }

  /** Saves a picture of something that went wrong. */
  async problemShot(label: string) {
    if (!this.save) return;
    mkdirSync(`${STORYBOARD_DIR}/${this.route}/problems`, { recursive: true });
    await this.page.screenshot({ path: `${STORYBOARD_DIR}/${this.route}/problems/${String(++this.problemShots).padStart(2, '0')}-${label}.png` });
  }

  /** Waits until the current line has finished typing, so pictures show whole sentences. */
  private async typed() {
    await this.page.waitForFunction(() => !(window as any).__field.dialogue?.typing, null, { timeout: 8000 }).catch(() => undefined);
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
    let choices = 0;
    for (let i = 0; i < 120; i++) {
      const s = await this.state();
      if (!s.busy) return;
      for (const p of await this.layout()) {
        if (seen.has(p)) continue;
        seen.add(p);
        if (p.startsWith('note: ')) this.notes.push(`${this.route}: ${beat}: ${p.slice(6)}`);
        else { this.fail(`${beat}: ${p}`); await this.problemShot(`${beat}-layout`); }
      }
      if (s.choice) {
        await this.shot(`${beat}-choice${++choices}`);
        for (let k = picks.shift() ?? 0; k > 0; k--) { await this.page.keyboard.press('ArrowDown'); await this.page.waitForTimeout(80); }
      } else if (i === 0) { await this.typed(); await this.shot(beat); }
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
      await p.walk(625, 345); await p.use('reading-table', 'ArrowRight');
      await p.expect('reading table', { seen_notes: true, debate_done: false });
      await p.walk(285, 333); await p.use('cat-before-debate', 'ArrowRight');
      await p.walk(165, 333); await p.use('chest-before-debate', 'ArrowRight');
      await p.expect('chest before the debate', { found_maiwang: false });
      await p.walk(560, 452); await p.walk(760, 452).catch(() => undefined); // straight at Kuang
      await p.use('debate', 'ArrowRight', [1, 0, 0]);
      await p.expect('debate', { debate_done: true, debate_score: 3, debate_won: true, cat_off: true });
      await p.walk(560, 420); await p.walk(285, 333); await p.useNothing('cat at its old spot', 'ArrowRight');
      await p.walk(385, 333); await p.use('cat', 'ArrowRight'); await p.walk(285, 333);
      // The chest sits next to the door: pacing in front of it must not leave the room.
      await p.walk(150, 333); await p.walk(230, 333); await p.walk(150, 333);
      await p.useNothing('chest facing away', 'ArrowLeft');
      await p.expect('in front of the chest', {}, 'ming_scriptorium');
      await p.use('chest', 'ArrowRight');
      await p.expect('end', { found_maiwang: true, saw_taught: true, saw_margin: true }, 'ming_scriptorium');
      await p.shot('end');
      await p.leave('back-to-street', 'ArrowLeft', 'ming_canal_street');
    },
  },
  // Losing the debate with two clues in hand: the cat stays put until the player fetches a strip of meat from the boat.
  ming_lose: {
    query: '?map=ming_scriptorium&set=seen_notes:true,clue_xian:true',
    async play(p) {
      await p.talk('scriptorium');
      await p.walk(560, 452); await p.walk(760, 452).catch(() => undefined);
      await p.use('debate', 'ArrowRight', [0, 1, 0]);
      await p.expect('debate', { debate_done: true, debate_score: 0, debate_won: false, cat_off: false });
      await p.walk(560, 420); await p.walk(165, 333); await p.use('chest-cat-stays', 'ArrowRight');
      await p.expect('chest while the cat is on it', { found_maiwang: false });
      await p.walk(285, 333); await p.use('cat-wants-meat', 'ArrowRight');
      await p.expect('cat without the meat', { cat_off: false });
      await p.walk(120, 333); await p.leave('street', 'ArrowLeft', 'ming_canal_street');
      await p.walk(3900, 470); await p.walk(3800, 425); await p.walk(3560, 425); await p.walk(2930, 440);
      await p.walk(2820, 396); await p.walk(2660, 368); await p.use('boat-meat', 'ArrowUp');
      await p.expect('boat', { has_bait: true });
      await p.walk(2820, 396); await p.walk(2930, 440); await p.walk(3560, 425); await p.walk(3800, 425); await p.walk(4100, 440);
      await p.leave('scriptorium-again', 'ArrowUp', 'ming_scriptorium');
      await p.walk(285, 333); await p.use('cat-takes-meat', 'ArrowRight');
      await p.expect('cat with the meat', { cat_off: true });
      await p.shot('cat-gone');
      await p.walk(165, 333); await p.use('chest', 'ArrowRight');
      await p.expect('end', { found_maiwang: true, saw_taught: true, saw_margin: false }, 'ming_scriptorium');
      await p.shot('end');
    },
  },
  // The ending a player gets with no clues at all. Starts after a lost debate with the cat already lured off.
  ming_bare: {
    query: '?map=ming_scriptorium&set=debate_done:true,kuang_hint:true,has_bait:true,cat_off:true',
    async play(p) {
      await p.talk('scriptorium');
      await p.walk(165, 333); await p.use('chest', 'ArrowRight');
      await p.expect('end', { found_maiwang: true, saw_taught: false, saw_margin: false }, 'ming_scriptorium');
      await p.shot('end');
    },
  },
};

/** Stamps each picture with the hash of what it shows and writes a one-page sheet of the route. */
const beatHashes = () => new Map(requiredAssets().map((asset) => [asset.key, asset.hash]));

async function storyboard(route: string, ids: string[], hashes: Map<string, string>) {
  writeFileSync(beatStamps(route), JSON.stringify(Object.fromEntries(ids.map((id) => [beatKey(route, id), hashes.get(beatKey(route, id))])), null, 2));
  const cells = ids.map((id, i) => `<figure><img src="${id}.png" loading="lazy"><figcaption>${i + 1}. ${id}</figcaption></figure>`).join('\n');
  writeFileSync(`${STORYBOARD_DIR}/${route}/index.html`, `<!doctype html><meta charset="utf-8"><title>${route} storyboard</title>
<style>body{background:#15130f;color:#eee;font:14px sans-serif;margin:16px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:12px}figure{margin:0}img{width:100%;display:block}figcaption{padding:4px 0}</style>
<h1>${route} · ${ids.length} beats</h1><p>${BEAT_QUESTIONS.join(' ')} Approve each beat in <code>npm run review</code>.</p>
<main>
${cells}
</main>`);
  const w = 480, h = 270, cols = 4;
  const tiles = await Promise.all(ids.map(async (id, i) => ({
    input: await sharp(`${STORYBOARD_DIR}/${route}/${id}.png`).resize(w, h).toBuffer(), left: (i % cols) * w, top: Math.floor(i / cols) * h,
  })));
  await sharp({ create: { width: w * cols, height: h * Math.ceil(ids.length / cols), channels: 3, background: '#15130f' } })
    .composite(tiles).png().toFile(`${STORYBOARD_DIR}/${route}/sheet.png`);
  console.log(`storyboard: ${ids.length} picture(s) in ${STORYBOARD_DIR}/${route}/ (sheet.png or index.html; approve in npm run review)`);
}

const args = process.argv.slice(2);
const save = args.includes('--shots');
if (save) args.splice(args.indexOf('--shots'), 1);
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
    const player = new Player(page, name, save);
    const before = problems.length;
    // Taken before the run: a picture is stamped with what was on disk when the run began.
    const hashes = save ? beatHashes() : undefined;
    if (save) rmSync(beatStamps(name), { force: true });
    const started = Date.now();
    try {
      await page.goto(`${base}${ROUTES[name].query}`);
      await page.waitForFunction(() => (window as any).__game?.scene?.isActive('field'), null, { timeout: 30_000 });
      await page.waitForTimeout(2000);
      await ROUTES[name].play(player);
    } catch (e) {
      await player.problemShot('stopped');
      problems.push((e as Error).message.split('\n')[0]);
    }
    problems.push(...player.problems);
    const missed = BEATS[name].filter((b) => !player.captured.includes(b.id)).map((b) => b.id);
    if (missed.length) problems.push(`${name}: declared beat(s) never reached: ${missed.join(', ')}`);
    if (hashes && problems.length === before) await storyboard(name, player.captured, hashes);
    else if (save) console.log(`storyboard: ${name} failed, its pictures are not stamped and cannot be approved`);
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
