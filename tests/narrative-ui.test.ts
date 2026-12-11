import { describe, expect, it } from 'vitest';
import { eraThemeFor, resolveEra } from '../src/engine/era.ts';
import { stripGlossaryMarkup, tokenizeDialogue, type Glossary } from '../src/engine/glossary.ts';
import { computeBubblePlacement, isBoundsOnScreen } from '../src/game/ui/bubble-layout.ts';

const SAMPLE_GLOSSARY: Glossary = {
  maiwang: {
    term: '脈望',
    era: 'ming',
    category: '志怪',
    summary: '食神仙字三次之書蠹。',
  },
  youyang: {
    term: '酉陽雜俎',
    era: 'ming',
    category: '典籍',
    summary: '唐代筆記小說集。',
  },
  quota: {
    term: '128色配额',
    era: 'modern',
    category: '测绘档案',
    summary: '城市色彩上限。',
  },
};

describe('era resolution and alignment', () => {
  it('routes modern maps to modern-editorial and ming maps to ming-woodblock', () => {
    expect(resolveEra({ art: null, script: 'hans', view: 'top' })).toBe('modern');
    expect(resolveEra({ art: 'retro', script: 'hans', view: 'top' })).toBe('modern');
    expect(resolveEra({ art: 'ming', script: 'hant', view: 'side' })).toBe('ming');

    const modern = eraThemeFor({ art: null, script: 'hans', view: 'top' });
    expect(modern.surface).toBe('modern-editorial');
    expect(modern.framedStage).toBe(false);
    expect(modern.revealMode).toBe('editorial');

    const ming = eraThemeFor({ art: 'ming', script: 'hant', view: 'side' });
    expect(ming.surface).toBe('ming-woodblock');
    expect(ming.framedStage).toBe(true);
    expect(ming.revealMode).toBe('calligraphy');
  });
});

describe('glossary tokenization', () => {
  it('auto-links glossary terms while preserving handwriting strike-throughs', () => {
    const tokens = tokenizeDialogue('那〔蟲｜脈望〕見於《酉陽雜俎》。', SAMPLE_GLOSSARY);
    expect(tokens).toEqual([
      { text: '那', struck: false, glossaryKey: null },
      { text: '蟲', struck: true, glossaryKey: null },
      { text: '脈望', struck: false, glossaryKey: 'maiwang' },
      { text: '見於《', struck: false, glossaryKey: null },
      { text: '酉陽雜俎', struck: false, glossaryKey: 'youyang' },
      { text: '》。', struck: false, glossaryKey: null },
    ]);
  });

  it('supports explicit [[label|key]] markup and strips cleanly for plain text', () => {
    const tokens = tokenizeDialogue('全城被[[色板上限|quota]]筛掉了。', SAMPLE_GLOSSARY);
    expect(tokens).toEqual([
      { text: '全城被', struck: false, glossaryKey: null },
      { text: '色板上限', struck: false, glossaryKey: 'quota' },
      { text: '筛掉了。', struck: false, glossaryKey: null },
    ]);
    expect(stripGlossaryMarkup('全城被[[色板上限|quota]]筛掉了。')).toBe('全城被色板上限筛掉了。');
  });
});

describe('speech bubble placement', () => {
  it('anchors above an onscreen actor when vertical space allows', () => {
    const placement = computeBubblePlacement({
      viewportWidth: 960,
      viewportHeight: 540,
      bubbleWidth: 260,
      bubbleHeight: 80,
      actorBounds: { left: 420, right: 480, top: 260, bottom: 420 },
      hasSpeakerTab: true,
      tailSize: 14,
    });
    expect(placement.anchored).toBe(true);
    expect(placement.tailDirection).toBe('down');
    expect(placement.y).toBeLessThan(260);
  });

  it('falls back to side placement when an actor stands near the top edge', () => {
    const placement = computeBubblePlacement({
      viewportWidth: 960,
      viewportHeight: 540,
      bubbleWidth: 260,
      bubbleHeight: 110,
      actorBounds: { left: 100, right: 170, top: 40, bottom: 260 },
      hasSpeakerTab: true,
      tailSize: 14,
    });
    expect(placement.anchored).toBe(true);
    expect(placement.tailDirection).toBe('left');
    expect(placement.x).toBeGreaterThan(170);
  });

  it('centers narration cards when no onscreen actor is bound', () => {
    expect(isBoundsOnScreen(null, 960, 540)).toBe(false);
    const placement = computeBubblePlacement({
      viewportWidth: 960,
      viewportHeight: 540,
      bubbleWidth: 420,
      bubbleHeight: 90,
      actorBounds: null,
      hasSpeakerTab: false,
      tailSize: 0,
    });
    expect(placement.anchored).toBe(false);
    expect(placement.tailDirection).toBeNull();
    expect(placement.x).toBe(270);
  });
});
