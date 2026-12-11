export interface ScreenRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface BoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BubblePlacementInput {
  viewportWidth: number;
  viewportHeight: number;
  bubbleWidth: number;
  bubbleHeight: number;
  actorBounds: ScreenRect | null;
  actorOffsetX?: number;
  hasSpeakerTab: boolean;
  tailSize: number;
  margin?: number;
  avoidRects?: BoxRect[];
}

export type BubbleTailDirection = 'down' | 'left' | 'right' | null;

export interface BubblePlacement {
  x: number;
  y: number;
  tailDirection: BubbleTailDirection;
  tailOffset: number;
  anchored: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function isBoundsOnScreen(bounds: ScreenRect | null, viewportWidth: number, viewportHeight: number): bounds is ScreenRect {
  if (!bounds) return false;
  return bounds.right > 0 && bounds.left < viewportWidth && bounds.bottom > 0 && bounds.top < viewportHeight;
}

/**
 * Picks the candidate screen corner/edge spot for a choice menu that overlaps the
 * least area of nearby actor heads and any open speech bubble.
 */
export function pickChoiceSpot(
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  avoidRects: BoxRect[],
): { x: number; y: number } {
  const hidden = (x: number, y: number) => avoidRects.reduce((sum, r) => sum
    + Math.max(0, Math.min(x + width, r.x + r.width) - Math.max(x, r.x))
    * Math.max(0, Math.min(y + height, r.y + r.height) - Math.max(y, r.y)), 0);
  const spots = [380 - height, viewportHeight - height - 30, 16]
    .map((y) => Math.round(clamp(y, 12, viewportHeight - height - 12)))
    .flatMap((y) => [viewportWidth - 20 - width, 20].map((x) => ({
      x: Math.round(clamp(x, 12, viewportWidth - width - 12)),
      y,
    })));
  return spots.reduce((best, s) => (hidden(s.x, s.y) < hidden(best.x, best.y) ? s : best));
}

/**
 * Computes screen-space placement (in 960×540 logical stage coordinates) for a
 * Pentiment-style actor-anchored speech bubble or centered narration card.
 */
export function computeBubblePlacement(input: BubblePlacementInput): BubblePlacement {
  const margin = input.margin ?? 14;
  const { viewportWidth: vw, viewportHeight: vh, bubbleWidth: w, bubbleHeight: h, tailSize: tail } = input;
  if (!isBoundsOnScreen(input.actorBounds, vw, vh)) {
    const x = Math.round(clamp((vw - w) / 2, margin, vw - w - margin));
    let y = 62;
    if (input.avoidRects?.some((r) => r.x < x + w && r.x + r.width > x && r.y < y + h && r.y + r.height > y)) {
      y = Math.round(clamp(vh - h - 34, margin, vh - h - margin));
    }
    return {
      x,
      y,
      tailDirection: null,
      tailOffset: w / 2,
      anchored: false,
    };
  }

  const bounds = input.actorBounds;
  const speakerX = (bounds.left + bounds.right) / 2;
  const speakerY = (bounds.top + bounds.bottom) / 2;
  const offsetX = input.actorOffsetX ?? 0;
  const tabHeight = input.hasSpeakerTab ? 28 : 0;
  const centeredX = clamp(speakerX + offsetX - w / 2, margin, vw - w - margin);
  const aboveY = bounds.top - h - tail - 8;

  if (aboveY - tabHeight >= margin) {
    return {
      x: Math.round(centeredX),
      y: Math.round(aboveY),
      tailDirection: 'down',
      tailOffset: Math.round(clamp(speakerX - centeredX, 24, w - 24)),
      anchored: true,
    };
  }

  const preferred = speakerX < vw / 2 ? 'right' : 'left';
  const sides = preferred === 'right' ? (['right', 'left'] as const) : (['left', 'right'] as const);
  const fittingSide = sides.find((side) => {
    const candidateX = side === 'right' ? bounds.right + tail + 8 : bounds.left - w - tail - 8;
    return candidateX >= margin && candidateX + w <= vw - margin;
  });
  const chosen = fittingSide ?? preferred;
  const rawX = chosen === 'right' ? bounds.right + tail + 8 : bounds.left - w - tail - 8;
  const x = clamp(rawX, margin, vw - w - margin);
  const y = clamp(speakerY - h / 2, margin + tabHeight, vh - h - margin);
  return {
    x: Math.round(x),
    y: Math.round(y),
    tailDirection: chosen === 'right' ? 'left' : 'right',
    tailOffset: Math.round(clamp(speakerY - y, 20, h - 20)),
    anchored: true,
  };
}
