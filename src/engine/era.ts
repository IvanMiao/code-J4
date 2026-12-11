export type EraId = 'modern' | 'ming';

export interface EraTheme {
  id: EraId;
  label: string;
  script: 'hans' | 'hant';
  /** Controls the visual treatment of the DOM narrative overlay (bubbles, choices, glossary, HUD). */
  surface: 'modern-editorial' | 'ming-woodblock';
  /** Whether the stage draws an illuminated manuscript / woodblock border frame on canvas. */
  framedStage: boolean;
  /** Whether image textures default to crisp nearest-neighbor pixel rendering. */
  pixelArt: boolean;
  /** Whether the actor-anchored bubble uses calligraphic stroke-by-stroke reveal vs clean editorial reveal. */
  revealMode: 'editorial' | 'calligraphy';
  /** Typing speed in characters per second. */
  charsPerSecond: number;
  /** Maximum characters per line inside an actor-anchored bubble (used for sizing/layout). */
  bubbleMaxCols: number;
  /** Maximum characters per line inside a narration card (no speaker on screen). */
  narrationMaxCols: number;
  /** Font stack for body text when a character does not specify a calligraphy hand. */
  bodyFont: string;
  /** Font stack for labels, HUD chrome, and tags. */
  uiFont: string;
  /** Font stack for monospace metadata / modern field-note annotations. */
  monoFont: string;
}

export const ERA_THEMES: Record<EraId, EraTheme> = {
  modern: {
    id: 'modern',
    label: '现代线',
    script: 'hans',
    surface: 'modern-editorial',
    framedStage: false,
    pixelArt: false,
    revealMode: 'editorial',
    charsPerSecond: 44,
    bubbleMaxCols: 18,
    narrationMaxCols: 34,
    bodyFont: '"Noto Sans SC","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif',
    uiFont: '"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif',
    monoFont: '"JetBrains Mono","IBM Plex Mono","Fira Code","SFMono-Regular",ui-monospace,monospace',
  },
  ming: {
    id: 'ming',
    label: '古代線',
    script: 'hant',
    surface: 'ming-woodblock',
    framedStage: true,
    pixelArt: false,
    revealMode: 'calligraphy',
    charsPerSecond: 22,
    bubbleMaxCols: 14,
    narrationMaxCols: 36,
    bodyFont: '"Hand Kai TC","Noto Serif TC","Songti TC",serif',
    uiFont: '"Hand Song TC","Noto Serif TC","Songti TC",serif',
    monoFont: '"Hand Song TC","Noto Serif TC",serif',
  },
};

export interface EraMapShape {
  art: string | null;
  script: 'hans' | 'hant';
  view: 'top' | 'side';
}

/** Resolves the visual & narrative era for a map, keeping both timelines aligned on dialogue-investigation grammar. */
export function resolveEra(map: EraMapShape): EraId {
  return map.art === 'ming' || map.script === 'hant' ? 'ming' : 'modern';
}

export function eraThemeFor(map: EraMapShape): EraTheme {
  const base = ERA_THEMES[resolveEra(map)];
  if (base.id === 'modern') {
    return {
      ...base,
      pixelArt: map.art === null || map.art === 'retro',
    };
  }
  return {
    ...base,
    framedStage: map.view === 'side',
  };
}
