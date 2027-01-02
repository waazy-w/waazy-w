// Small SVG helpers. Text becomes vector paths because GitHub's image proxy loads no web fonts.
import { readFileSync } from 'node:fs';

const FONTS = JSON.parse(readFileSync(new URL('fonts/glyphs.json', import.meta.url), 'utf8'));
export const round = n => Math.round(n * 100) / 100;
export const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// `track` is letter spacing in em.
function textWidth(text, { font, size, track = 0 }) {
  const { upem, chars, kern } = FONTS[font];
  let units = 0;
  [...text].forEach((ch, i, all) => {
    if (!chars[ch]) throw new Error(`no outline for "${ch}", add it to extract-glyphs.py`);
    units += chars[ch][0];
    if (i < all.length - 1) units += (kern[ch + all[i + 1]] ?? 0) + track * upem;
  });
  return (units / upem) * size;
}

export const fitSize = (text, style, maxWidth) => Math.min(style.size, (style.size * maxWidth) / textWidth(text, style));

export function text(content, x, y, style) {
  const { font, size, track = 0, fill, anchor = 'start' } = style;
  const { upem, chars, kern } = FONTS[font];
  const scale = size / upem;
  let pen = x - { start: 0, middle: 0.5, end: 1 }[anchor] * textWidth(content, style);
  let d = '';
  [...content].forEach((ch, i, all) => {
    for (const [cmd, ...p] of chars[ch][1])
      d += cmd + p.map((v, j) => round(j % 2 ? y - v * scale : pen + v * scale)).join(' ');
    pen += (chars[ch][0] + (kern[ch + all[i + 1]] ?? 0) + track * upem) * scale;
  });
  return `<path fill="${fill}" d="${d}"/>`;
}

// A transparent picture.
export const svg = ({ width, height, title, body }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(title)}">
<title>${escape(title)}</title>
${body}
</svg>
`;
