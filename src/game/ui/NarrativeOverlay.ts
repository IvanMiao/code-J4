import { artUrl, cast, glossary, HANDS, HEIGHT, WIDTH } from '../config.ts';
import type { EraTheme } from '../../engine/era.ts';
import { tokenizeDialogue, type GlossaryEntry } from '../../engine/glossary.ts';
import type { LineEvent } from '../../story/parse.ts';
import { computeBubblePlacement, pickChoiceSpot, type BoxRect, type ScreenRect } from './bubble-layout.ts';
import './narrative-overlay.css';

export interface DialogueAnchorContext {
  actorBounds: ScreenRect | null;
  focusActorId: string | null;
  avoidRects?: BoxRect[];
}

export interface ChoiceMenuOptions {
  x?: number;
  y?: number;
  title?: string;
  avoidRects?: BoxRect[];
}

interface GlyphStep {
  el: HTMLSpanElement;
  ch: string;
  strikeEl?: HTMLSpanElement;
  endsStrike?: boolean;
}

/**
 * DOM-backed narrative UI mounted directly over the Phaser stage canvas.
 * Both the Modern line and the Late-Ming line share one Pentiment-style
 * actor-anchored dialogue & investigation grammar while switching visual
 * craft cleanly via `EraTheme`.
 */
export class NarrativeOverlay {
  private readonly root: HTMLDivElement;
  private readonly topBar: HTMLDivElement;
  private readonly eraButton: HTMLButtonElement;
  private readonly eraLabel: HTMLSpanElement;
  private readonly areaLabel: HTMLDivElement;
  private readonly controlsLabel: HTMLDivElement;
  private readonly toastEl: HTMLDivElement;
  private readonly dialogueBackdrop: HTMLDivElement;
  private readonly choiceLayer: HTMLDivElement;
  private readonly glossaryLayer: HTMLDivElement;

  private canvas: HTMLCanvasElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private theme: EraTheme | null = null;

  private bubbleEl: HTMLDivElement | null = null;
  private advanceEl: HTMLSpanElement | null = null;
  private steps: GlyphStep[] = [];
  private stepIndex = 0;
  private typing = false;
  private timer: number | null = null;
  private dialogueResolve: (() => void) | null = null;

  private choicePanelEl: HTMLDivElement | null = null;
  private choiceButtons: HTMLButtonElement[] = [];
  private choiceIndex = 0;
  private choiceResolve: ((index: number) => void) | null = null;

  private toastTimer: number | null = null;
  private onEraSwitch?: () => void;

  constructor(parent: HTMLElement, opts: { onEraSwitch?: () => void } = {}) {
    this.onEraSwitch = opts.onEraSwitch;
    this.root = document.createElement('div');
    this.root.className = 'narrative-overlay';
    this.root.dataset.era = 'modern';

    this.topBar = document.createElement('div');
    this.topBar.className = 'hud-top-bar';

    this.eraButton = document.createElement('button');
    this.eraButton.type = 'button';
    this.eraButton.className = 'hud-pill hud-era-badge';
    this.eraButton.title = '切换时间线 / 系統選單';
    const dot = document.createElement('span');
    dot.className = 'hud-era-dot';
    this.eraLabel = document.createElement('span');
    this.eraLabel.textContent = '现代线';
    this.eraButton.append(dot, this.eraLabel);
    this.eraButton.addEventListener('click', (event) => {
      event.stopPropagation();
      this.onEraSwitch?.();
    });

    this.areaLabel = document.createElement('div');
    this.areaLabel.className = 'hud-pill';
    this.topBar.append(this.eraButton, this.areaLabel);

    this.controlsLabel = document.createElement('div');
    this.controlsLabel.className = 'hud-controls';

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'hud-toast';

    this.dialogueBackdrop = document.createElement('div');
    this.dialogueBackdrop.className = 'dialogue-backdrop';
    this.dialogueBackdrop.addEventListener('pointerdown', (event) => {
      if ((event.target as HTMLElement | null)?.closest('.glossary-term, .glossary-card')) return;
      if (this.dialogueOpen && !this.choicesOpen) {
        event.stopPropagation();
        this.confirmDialogue();
      }
    });

    this.choiceLayer = document.createElement('div');
    this.glossaryLayer = document.createElement('div');

    this.root.append(
      this.topBar,
      this.controlsLabel,
      this.toastEl,
      this.dialogueBackdrop,
      this.choiceLayer,
      this.glossaryLayer,
    );
    parent.appendChild(this.root);
    window.addEventListener('resize', this.syncBounds);
  }

  attachCanvas(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.resizeObserver?.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncBounds());
      this.resizeObserver.observe(canvas);
    }
    this.syncBounds();
  }

  private readonly syncBounds = () => {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.root.style.left = `${rect.left}px`;
    this.root.style.top = `${rect.top}px`;
    this.root.style.width = `${rect.width}px`;
    this.root.style.height = `${rect.height}px`;
    this.root.style.setProperty('--ui-scale', String(rect.width / WIDTH || 1));
  };

  setTheme(theme: EraTheme, areaTitle: string, controlsText: string, hideAreaTitle = false) {
    this.theme = theme;
    this.root.dataset.era = theme.id;
    this.eraLabel.textContent = theme.label;
    this.areaLabel.textContent = areaTitle;
    this.areaLabel.style.display = hideAreaTitle ? 'none' : '';
    this.controlsLabel.textContent = controlsText;
    this.closeGlossary();
    this.syncBounds();
  }

  get dialogueOpen(): boolean {
    return this.bubbleEl !== null;
  }

  get isTyping(): boolean {
    return this.typing;
  }

  get choicesOpen(): boolean {
    return this.choiceResolve !== null;
  }

  get bubbleBounds(): BoxRect | undefined {
    return this.logicalRect(this.bubbleEl);
  }

  get choiceBounds(): BoxRect | undefined {
    return this.logicalRect(this.choicePanelEl);
  }

  showToast(message: string) {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
      this.toastTimer = null;
    }, 1800);
  }

  showLine(line: LineEvent, context: DialogueAnchorContext): Promise<void> {
    this.clearDialogue();
    this.closeGlossary();
    this.syncBounds();

    const theme = this.theme;
    const member = line.speaker ? cast[line.speaker] : null;
    const handMember = member ?? (context.focusActorId ? cast[context.focusActorId] : null);
    const hasActor = context.actorBounds !== null;

    const bubble = document.createElement('div');
    bubble.className = 'speech-bubble';
    if (!hasActor && !member) bubble.classList.add('narration');

    // Modern line keeps subtle portrait thumb inside the speech bubble when available;
    // Ming line stays pure calligraphic woodblock speech bubble.
    const emotion = member && line.emotion && member.portraits?.[line.emotion] ? line.emotion : member?.default;
    const portraitFile = theme?.id === 'modern' && member && emotion ? member.portraits?.[emotion] : undefined;
    if (portraitFile) {
      bubble.classList.add('with-portrait');
      const img = document.createElement('img');
      img.className = 'bubble-portrait';
      img.alt = member?.name ?? '';
      img.src = artUrl(portraitFile, member?.art ?? 'retro');
      bubble.appendChild(img);
    }

    const content = document.createElement('div');
    content.className = 'bubble-content';

    if (member) {
      const tab = document.createElement('div');
      tab.className = 'speaker-tab';
      tab.textContent = member.name;
      if (theme?.id === 'modern' && line.emotion && line.emotion !== 'calm') {
        const emo = document.createElement('span');
        emo.className = 'speaker-emotion';
        emo.textContent = `#${line.emotion}`;
        tab.appendChild(emo);
      }
      bubble.appendChild(tab);
    }

    const textEl = document.createElement('p');
    textEl.className = 'bubble-text';

    if (theme?.id === 'ming') {
      const hand = hasActor ? HANDS[handMember?.hand ?? 'kai'] ?? HANDS.kai : HANDS.song;
      textEl.style.fontFamily = `"${hand.family}", var(--body-font)`;
      textEl.style.fontSize = `${Math.round(hand.size * 0.86)}px`;
    }

    const tokens = tokenizeDialogue(line.text, glossary);
    const steps: GlyphStep[] = [];
    for (const token of tokens) {
      const container: HTMLElement = token.struck
        ? Object.assign(document.createElement('span'), { className: 'bubble-strike' })
        : token.glossaryKey && glossary[token.glossaryKey]
          ? this.createGlossaryButton(token.glossaryKey, glossary[token.glossaryKey])
          : document.createElement('span');

      const chars = [...token.text];
      chars.forEach((ch, idx) => {
        const span = document.createElement('span');
        span.className = 'bubble-glyph';
        span.textContent = ch;
        container.appendChild(span);
        steps.push({
          el: span,
          ch,
          strikeEl: token.struck ? (container as HTMLSpanElement) : undefined,
          endsStrike: token.struck && idx === chars.length - 1,
        });
      });
      textEl.appendChild(container);
    }

    const advance = document.createElement('span');
    advance.className = 'bubble-advance';
    advance.textContent = '▼';

    content.appendChild(textEl);
    bubble.append(content, advance);

    const maxCols = hasActor ? (theme?.bubbleMaxCols ?? 16) : (theme?.narrationMaxCols ?? 34);
    const charPx = theme?.id === 'ming' ? 21 : 18;
    const minWidth = hasActor ? 160 : 320;
    const maxWidthLogical = Math.min(WIDTH - 56, maxCols * charPx + (portraitFile ? 124 : 44));
    const scale = this.stageScale();
    bubble.style.minWidth = `${Math.round(minWidth * scale)}px`;
    bubble.style.maxWidth = `${Math.round(maxWidthLogical * scale)}px`;
    bubble.style.visibility = 'hidden';

    this.dialogueBackdrop.appendChild(bubble);
    this.dialogueBackdrop.classList.add('active');

    const measuredW = Math.max(minWidth, Math.min(maxWidthLogical, bubble.offsetWidth / scale));
    const measuredH = Math.max(54, bubble.offsetHeight / scale);

    const placement = computeBubblePlacement({
      viewportWidth: WIDTH,
      viewportHeight: HEIGHT,
      bubbleWidth: measuredW,
      bubbleHeight: measuredH,
      actorBounds: context.actorBounds,
      actorOffsetX: member?.bubbleOffsetX ?? 0,
      hasSpeakerTab: Boolean(member),
      tailSize: hasActor ? 14 : 0,
      avoidRects: context.avoidRects,
    });

    bubble.style.left = `${(placement.x / WIDTH) * 100}%`;
    bubble.style.top = `${(placement.y / HEIGHT) * 100}%`;

    if (placement.tailDirection) {
      const tail = document.createElement('span');
      tail.className = 'bubble-tail';
      tail.dataset.dir = placement.tailDirection;
      if (placement.tailDirection === 'down') {
        tail.style.left = `${Math.round(placement.tailOffset * scale) - 7}px`;
      } else {
        tail.style.top = `${Math.round(placement.tailOffset * scale) - 7}px`;
      }
      bubble.appendChild(tail);
    }

    bubble.style.visibility = 'visible';
    this.bubbleEl = bubble;
    this.advanceEl = advance;
    this.steps = steps;
    this.stepIndex = 0;
    this.typing = true;

    return new Promise((resolve) => {
      this.dialogueResolve = resolve;
      const cps = theme?.charsPerSecond ?? 32;
      const stepNext = () => {
        if (this.stepIndex >= this.steps.length) {
          this.finishTyping();
          return;
        }
        const current = this.steps[this.stepIndex++];
        current.el.classList.add('revealed');
        let delay = 1000 / cps;
        if ('。！？，；：'.includes(current.ch)) delay += 95;
        if (current.endsStrike && current.strikeEl) {
          current.strikeEl.classList.add('struck');
          delay += 170;
        }
        this.timer = window.setTimeout(stepNext, delay);
      };
      stepNext();
    });
  }

  confirmDialogue() {
    if (!this.bubbleEl || !this.dialogueResolve) return;
    if (this.typing) {
      this.finishTyping();
      return;
    }
    const resolve = this.dialogueResolve;
    this.dialogueResolve = null;
    this.clearDialogue();
    resolve();
  }

  hideDialogue() {
    this.dialogueResolve = null;
    this.clearDialogue();
    this.closeGlossary();
  }

  showChoices(options: string[], opts: ChoiceMenuOptions = {}): Promise<number> {
    this.closeChoices();
    this.syncBounds();

    const panel = document.createElement('div');
    panel.className = 'choice-panel';

    if (opts.title) {
      const title = document.createElement('div');
      title.className = 'choice-title';
      title.textContent = opts.title;
      panel.appendChild(title);
    }

    this.choiceButtons = options.map((label, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-button';
      const marker = document.createElement('span');
      marker.className = 'choice-marker';
      marker.textContent = this.theme?.id === 'ming' ? '●' : '▸';
      const text = document.createElement('span');
      text.textContent = label;
      btn.append(marker, text);
      btn.addEventListener('pointerenter', () => this.selectChoice(idx));
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.selectChoice(idx);
        this.confirmChoice();
      });
      panel.appendChild(btn);
      return btn;
    });

    this.choicePanelEl = panel;
    if (opts.x !== undefined && opts.y !== undefined) {
      panel.style.left = `${(opts.x / WIDTH) * 100}%`;
      panel.style.top = `${(opts.y / HEIGHT) * 100}%`;
      this.choiceLayer.appendChild(panel);
    } else if (opts.avoidRects?.length) {
      panel.style.visibility = 'hidden';
      this.choiceLayer.appendChild(panel);
      const scale = this.stageScale();
      const width = Math.max(120, panel.offsetWidth / scale);
      const height = Math.max(44, panel.offsetHeight / scale);
      const avoid = [...opts.avoidRects, ...(this.bubbleBounds ? [this.bubbleBounds] : [])];
      const spot = pickChoiceSpot(width, height, WIDTH, HEIGHT, avoid);
      panel.style.left = `${(spot.x / WIDTH) * 100}%`;
      panel.style.top = `${(spot.y / HEIGHT) * 100}%`;
      panel.style.visibility = 'visible';
    } else {
      panel.style.right = '22px';
      panel.style.bottom = '52px';
      this.choiceLayer.appendChild(panel);
    }

    this.selectChoice(0);

    return new Promise((resolve) => {
      this.choiceResolve = resolve;
    });
  }

  moveChoice(delta: number) {
    if (!this.choiceButtons.length) return;
    const next = (this.choiceIndex + delta + this.choiceButtons.length) % this.choiceButtons.length;
    this.selectChoice(next);
  }

  confirmChoice() {
    if (!this.choiceResolve) return;
    const resolve = this.choiceResolve;
    const picked = this.choiceIndex;
    this.choiceResolve = null;
    this.closeChoices();
    resolve(picked);
  }

  destroy() {
    this.clearDialogue();
    this.closeChoices();
    this.closeGlossary();
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.syncBounds);
    this.root.remove();
  }

  private createGlossaryButton(key: string, entry: GlossaryEntry): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'glossary-term';
    button.dataset.glossaryKey = key;
    button.title = `${entry.category}：点击查看注释`;
    button.addEventListener('pointerdown', (event) => event.stopPropagation());
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.openGlossary(entry);
    });
    return button;
  }

  private openGlossary(entry: GlossaryEntry) {
    this.closeGlossary();
    const card = document.createElement('aside');
    card.className = 'glossary-card';

    const header = document.createElement('div');
    header.className = 'glossary-header';
    const titleWrap = document.createElement('div');
    const title = document.createElement('h4');
    title.className = 'glossary-term-title';
    title.textContent = entry.term;
    titleWrap.appendChild(title);
    if (entry.reading) {
      const reading = document.createElement('span');
      reading.className = 'glossary-reading';
      reading.textContent = ` ${entry.reading}`;
      titleWrap.appendChild(reading);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'glossary-close';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.closeGlossary();
    });
    header.append(titleWrap, closeBtn);

    const cat = document.createElement('div');
    cat.className = 'glossary-category';
    cat.textContent = entry.category;

    const summary = document.createElement('p');
    summary.className = 'glossary-summary';
    summary.textContent = entry.summary;

    card.append(header, cat, summary);
    if (entry.link) {
      const linkNote = document.createElement('p');
      linkNote.className = 'glossary-crossref';
      linkNote.textContent = entry.link;
      card.appendChild(linkNote);
    }
    this.glossaryLayer.appendChild(card);
  }

  private closeGlossary() {
    this.glossaryLayer.innerHTML = '';
  }

  private selectChoice(index: number) {
    this.choiceIndex = index;
    this.choiceButtons.forEach((btn, idx) => {
      const active = idx === index;
      btn.dataset.selected = active ? 'true' : 'false';
      const marker = btn.querySelector('.choice-marker') as HTMLSpanElement | null;
      if (marker) marker.style.opacity = active ? '1' : '0';
    });
  }

  private closeChoices() {
    this.choiceLayer.innerHTML = '';
    this.choicePanelEl = null;
    this.choiceButtons = [];
    this.choiceIndex = 0;
  }

  private logicalRect(el: HTMLElement | null): BoxRect | undefined {
    if (!el) return undefined;
    const rootRect = this.root.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const scale = this.stageScale();
    if (!rect.width || !rect.height) return undefined;
    return {
      x: (rect.left - rootRect.left) / scale,
      y: (rect.top - rootRect.top) / scale,
      width: rect.width / scale,
      height: rect.height / scale,
    };
  }

  private finishTyping() {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    this.typing = false;
    for (const step of this.steps) {
      step.el.classList.add('revealed');
      if (step.strikeEl) step.strikeEl.classList.add('struck');
    }
    this.advanceEl?.classList.add('visible');
  }

  private clearDialogue() {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    this.typing = false;
    this.steps = [];
    this.stepIndex = 0;
    this.dialogueBackdrop.innerHTML = '';
    this.dialogueBackdrop.classList.remove('active');
    this.bubbleEl = null;
    this.advanceEl = null;
  }

  private stageScale(): number {
    if (!this.canvas) return 1;
    return this.canvas.getBoundingClientRect().width / WIDTH || 1;
  }
}
