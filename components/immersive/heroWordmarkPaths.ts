import typeface from './hero-wordmark-typeface.json';

type GlyphSpec = {
  ha: number;
  x_min: number;
  x_max: number;
  o: string;
};

const GLYPHS = typeface.glyphs as Record<string, GlyphSpec>;
const CAP_HEIGHT = typeface.resolution;
export const WORDMARK_VERTICAL_BOOST = 1.0;
const VIEWBOX_HEIGHT = Math.round(CAP_HEIGHT * WORDMARK_VERTICAL_BOOST);

export const HERO_WORDMARK_KERNING: Record<string, number> = {
  VI: -24,
  AL: -20,
  LV: -155,
  VA: -115,
  AR: -24,
};

function outlineToSvgSubpaths(outline: string, offsetX: number): string {
  if (!outline) return '';
  const tokens = outline.trim().split(/\s+/);
  const parts: string[] = [];
  let opened = false;
  const mapY = (rawY: string) => Math.round((CAP_HEIGHT - Number(rawY)) * WORDMARK_VERTICAL_BOOST * 100) / 100;
  for (let i = 0; i < tokens.length; ) {
    const cmd = tokens[i++];
    if (cmd === 'm') {
      if (opened) parts.push('Z');
      const x = Number(tokens[i++]) + offsetX;
      const y = mapY(tokens[i++]);
      parts.push(`M ${x} ${y}`);
      opened = true;
    } else if (cmd === 'l') {
      const x = Number(tokens[i++]) + offsetX;
      const y = mapY(tokens[i++]);
      parts.push(`L ${x} ${y}`);
    } else if (cmd === 'q') {
      // Three.js FontLoader format is: q endX endY ctrlX ctrlY
      const endX = Number(tokens[i++]) + offsetX;
      const endY = mapY(tokens[i++]);
      const ctrlX = Number(tokens[i++]) + offsetX;
      const ctrlY = mapY(tokens[i++]);
      parts.push(`Q ${ctrlX} ${ctrlY} ${endX} ${endY}`);
    }
  }
  if (opened) parts.push('Z');
  return parts.join(' ');
}

export function buildWordSvgData(word: 'VINCE' | 'ALVAREZ'): {
  width: number;
  height: number;
  viewBox: string;
  d: string;
} {
  const chars = Array.from(word);
  const paths: string[] = [];
  let cursorX = 0;
  let maxX = 0;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const nextCh = chars[i + 1] ?? '';
    const glyph = GLYPHS[ch] ?? GLYPHS['?'];
    if (glyph.o) {
      paths.push(outlineToSvgSubpaths(glyph.o, cursorX));
    }
    maxX = Math.max(maxX, cursorX + glyph.x_max);
    cursorX += glyph.ha + (HERO_WORDMARK_KERNING[ch + nextCh] ?? 0);
  }

  return {
    width: maxX,
    height: VIEWBOX_HEIGHT,
    viewBox: `0 0 ${maxX} ${VIEWBOX_HEIGHT}`,
    d: paths.join(' '),
  };
}
