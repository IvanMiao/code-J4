import { parseCorrections, type CorrectionSegment } from './handwriting.ts';

export interface GlossaryEntry {
  term: string;
  era: 'modern' | 'ming' | 'shared';
  reading?: string;
  category: string;
  summary: string;
  link?: string;
}

export type Glossary = Record<string, GlossaryEntry>;

export interface InlineToken {
  text: string;
  struck: boolean;
  glossaryKey: string | null;
}

/**
 * Splits a dialogue string into correction runs (`〔错｜对〕`) and optional
 * glossary references (`[[termId]]` or `[[显示文本|termId]]`), keeping
 * `plainText` clean for linters and screen readers.
 */
const GLOSSARY_REF = /\[\[([^[\]|]+?)(?:\|([^[\]]+?))?\]\]/g;

function splitGlossary(text: string, struck: boolean): InlineToken[] {
  const tokens: InlineToken[] = [];
  let cursor = 0;
  for (const match of text.matchAll(GLOSSARY_REF)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      tokens.push({ text: text.slice(cursor, index), struck, glossaryKey: null });
    }
    const label = match[1];
    const key = (match[2] ?? match[1]).trim();
    tokens.push({ text: label, struck, glossaryKey: key });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) {
    tokens.push({ text: text.slice(cursor), struck, glossaryKey: null });
  }
  return tokens;
}

/**
 * Matches known glossary terms automatically inside unstruck prose when
 * explicit `[[...]]` markup is absent, longest term first.
 */
function autoLinkGlossary(tokens: InlineToken[], glossary: Glossary): InlineToken[] {
  const entries = Object.entries(glossary)
    .filter(([, entry]) => entry.term.length > 0)
    .sort((a, b) => b[1].term.length - a[1].term.length);
  if (!entries.length) return tokens;

  const out: InlineToken[] = [];
  for (const token of tokens) {
    if (token.struck || token.glossaryKey) {
      out.push(token);
      continue;
    }
    let remaining = token.text;
    while (remaining.length > 0) {
      let bestIndex = -1;
      let bestKey = '';
      let bestTerm = '';
      for (const [key, entry] of entries) {
        const idx = remaining.indexOf(entry.term);
        if (idx === -1) continue;
        if (bestIndex === -1 || idx < bestIndex || (idx === bestIndex && entry.term.length > bestTerm.length)) {
          bestIndex = idx;
          bestKey = key;
          bestTerm = entry.term;
        }
      }
      if (bestIndex === -1) {
        out.push({ text: remaining, struck: false, glossaryKey: null });
        break;
      }
      if (bestIndex > 0) {
        out.push({ text: remaining.slice(0, bestIndex), struck: false, glossaryKey: null });
      }
      out.push({ text: bestTerm, struck: false, glossaryKey: bestKey });
      remaining = remaining.slice(bestIndex + bestTerm.length);
    }
  }
  return out;
}

export function tokenizeDialogue(text: string, glossary: Glossary = {}): InlineToken[] {
  const segments: CorrectionSegment[] = parseCorrections(text);
  const raw = segments.flatMap((seg) => splitGlossary(seg.text, seg.struck));
  return autoLinkGlossary(raw, glossary);
}

export function stripGlossaryMarkup(text: string): string {
  return text.replace(GLOSSARY_REF, '$1');
}
