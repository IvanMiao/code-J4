import { describe, expect, it } from 'vitest';
import { compileInk } from '../tools/lib/ink.ts';
import { checkExits, loadContent, STORY_ENTRY } from '../tools/lib/content.ts';
import { lintStory } from '../tools/lint-story.ts';
import { playPath, simulate } from '../tools/sim.ts';
import { speakerResolver } from '../src/engine/content.ts';
import { StoryRunner } from '../src/story/runner.ts';
import { isValidEmotion } from '../src/engine/content.ts';
import { parseCommand } from '../src/story/parse.ts';
import { validateCommand } from '../tools/lib/content.ts';

const build = compileInk(STORY_ENTRY);
const content = loadContent();

describe('story', () => {
  it('compiles, lints and simulates cleanly', async () => {
    expect(build.errors).toEqual([]);
    expect((await lintStory()).errors).toEqual([]);
    expect((await simulate()).failures).toEqual([]);
  }, 60_000);

  it('the cat only talks once it trusts you', async () => {
    const ignore = await playPath(build.json, content, 'nika_talk', null, [1]);
    expect(ignore.transcript.join('\n')).not.toContain('翻书');
    const pet = await playPath(build.json, content, 'nika_talk', null, [0]);
    expect(pet.transcript.join('\n')).toContain('翻书');
  });

  it('only offers the fish snack after buying it', async () => {
    const fresh = await playPath(build.json, content, 'nika_talk', null, []);
    expect(fresh.transcript.join('\n')).not.toContain('小鱼干');
    const bought = await playPath(build.json, content, 'kiosk', null, [0]);
    const after = await playPath(build.json, content, 'nika_talk', bought.endState, []);
    expect(after.transcript.join('\n')).toContain('小鱼干');
  });

  it('carries variables across a hot reload', () => {
    const a = new StoryRunner(build.json, speakerResolver(content.cast));
    a.story.variablesState['met_nika'] = true;
    const b = new StoryRunner(build.json, speakerResolver(content.cast));
    b.restoreVariables(a.variables());
    expect(b.story.variablesState['met_nika']).toBe(true);
  });

  it('accepts cast emotions without portrait art', () => {
    const castMember = { name: '测试', sprite: 'x', default: 'calm', emotions: ['wry'] };
    expect(isValidEmotion(castMember, 'wry')).toBe(true);
    expect(isValidEmotion(castMember, 'calm')).toBe(false);
  });

  it('@goto validates the selected map and its own anchors', () => {
    const good = parseCommand('@goto gate player_start')!;
    expect(validateCommand(good, content)).toEqual([]);
    expect(validateCommand(parseCommand('@goto unknown_map player_start')!, content)).toContain('@goto: unknown map "unknown_map"');
    expect(validateCommand(parseCommand('@goto gate lib_steps')!, content)).toContain('@goto: unknown anchor "gate:lib_steps"');
  });

  it('rejects anchors inside exit rectangles on any map', () => {
    const map = content.maps.ming_scriptorium;
    const canal = content.maps.ming_canal_street;
    const invalid = {
      ...content,
      maps: {
        ...content.maps,
        ming_scriptorium: {
          ...map,
          anchors: { ...map.anchors, from_street: { x: 125, y: 350 } },
        },
        ming_canal_street: {
          ...canal,
          exits: canal.exits.map((exit) => exit.id === 'to_scriptorium' ? { ...exit, face: 'left' as const } : exit),
        },
      },
    };
    expect(checkExits(invalid)).toContain('map ming_scriptorium: anchor "from_street" is inside exit "to_street"');

    const wrongArrivalFace = {
      ...invalid,
      maps: {
        ...invalid.maps,
        ming_canal_street: {
          ...invalid.maps.ming_canal_street,
          exits: invalid.maps.ming_canal_street.exits.map((exit) =>
            exit.id === 'to_scriptorium' ? { ...exit, face: 'down' as const } : exit),
        },
      },
    };
    expect(checkExits(wrongArrivalFace)).not.toContain('map ming_scriptorium: anchor "from_street" is inside exit "to_street"');

    const noFace = {
      ...wrongArrivalFace,
      maps: {
        ...wrongArrivalFace.maps,
        ming_scriptorium: {
          ...wrongArrivalFace.maps.ming_scriptorium,
          exits: wrongArrivalFace.maps.ming_scriptorium.exits.map((exit) => exit.id === 'to_street' ? { ...exit, face: null } : exit),
        },
      },
    };
    expect(checkExits(noFace)).toContain('map ming_scriptorium: anchor "from_street" is inside exit "to_street"');
    expect(checkExits(content).filter((error) => error.includes('is inside exit'))).toEqual([]);
    expect(content.maps.avenue.anchors.kiosk_front).toEqual({ x: 1570, y: 470 });
  });

  it('links modern and Ming timelines through shared Ink variables and the library leaf portal', async () => {
    const modernIntro = await playPath(build.json, content, 'intro', null, []);
    expect(modernIntro.transcript.join('\n')).toContain('小陆');

    const mingProof = await playPath(build.json, content, 'ming_sutra_chest', null, []);
    expect(mingProof.transcript.join('\n')).not.toContain('脈望');

    const debate = await playPath(build.json, content, 'ming_kuang', null, [0, 0, 0]);
    const chest = await playPath(build.json, content, 'ming_sutra_chest', debate.endState, []);
    expect(chest.transcript.join('\n')).toContain('石綠色小蟲');
    expect(chest.transcript.join('\n')).toContain('銀灰貓爪印');

    const newsstand = await playPath(build.json, content, 'newsstand_stall', chest.endState, []);
    expect(newsstand.transcript.join('\n')).toContain('列仙传');

    const andreas = await playPath(build.json, content, 'ming_andreas', null, [1]);
    const chroma = await playPath(build.json, content, 'chroma_edge', andreas.endState, []);
    expect(chroma.transcript.join('\n')).toContain('石绿校样底色');
  });
});
