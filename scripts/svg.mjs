// Small SVG helpers. Text becomes vector paths because GitHub's image proxy loads no web fonts.
import { readFileSync } from 'node:fs';

const FONTS = JSON.parse(readFileSync(new URL('fonts/glyphs.json', import.meta.url), 'utf8'));
const round = (n, decimals = 2) => Math.round(n * 10 ** decimals) / 10 ** decimals;
export const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// `track` is letter spacing in em.
export function textWidth(text, { font, size, track = 0 }) {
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

// `decimals` trades file size for exact outlines.
export function text(content, x, y, style) {
  const { font, size, track = 0, fill, opacity, anchor = 'start', decimals = 2 } = style;
  const { upem, chars, kern } = FONTS[font];
  const scale = size / upem;
  let pen = x - { start: 0, middle: 0.5, end: 1 }[anchor] * textWidth(content, style);
  let d = '';
  [...content].forEach((ch, i, all) => {
    for (const [cmd, ...p] of chars[ch][1])
      d += cmd + p.map((v, j) => round(j % 2 ? y - v * scale : pen + v * scale, decimals)).join(' ');
    pen += (chars[ch][0] + (kern[ch + all[i + 1]] ?? 0) + track * upem) * scale;
  });
  return `<path fill="${fill}"${opacity ? ` fill-opacity="${opacity}"` : ''} d="${d}"/>`;
}

export function wrap(content, style, maxWidth) {
  const lines = [''];
  for (const word of content.split(' ')) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (textWidth(next, style) <= maxWidth) lines[lines.length - 1] = next;
    else lines.push(word);
  }
  return lines;
}

export const rect = (x, y, w, h, r, fill, extra = '') =>
  `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${round(Math.min(r, w / 2, h / 2))}" fill="${fill}" ${extra}/>`;
export const circle = (cx, cy, r, fill, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
export const rings = (cx, cy, radii, stroke, opacity) =>
  radii.map(r => circle(cx, cy, r, 'none', `stroke="${stroke}" stroke-opacity="${opacity}"`)).join('');
export function sparkle(x, y, r, fill) {
  const c = r * 0.16;
  return `<path fill="${fill}" d="M${x} ${y - r}Q${x + c} ${y - c} ${x + r} ${y}Q${x + c} ${y + c} ${x} ${y + r}Q${x - c} ${y + c} ${x - r} ${y}Q${x - c} ${y - c} ${x} ${y - r}Z"/>`;
}
export const glow = (id, cx, cy, r, color, opacity) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop stop-color="${color}" stop-opacity="${opacity}"/><stop offset=".5" stop-color="${color}" stop-opacity="${opacity * 0.5}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

// A rounded card with grain on top (or `grain`, a WebP tile of it) and a transparent margin that forms the gaps in the README.
export const MARGIN = { x: 7.5, y: 5 };
export function card({ width: w, height: h, title, background, defs = '', body, grain }) {
  const [grainDef, grainFill] = grain
    ? [`<pattern id="grain" width="160" height="160" patternUnits="userSpaceOnUse"><image width="160" height="160" href="data:image/webp;base64,${grain.toString('base64')}"/></pattern>`, 'fill="url(#grain)"']
    : ['<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 .62"/></filter>', 'filter="url(#grain)"'];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 2 * MARGIN.x}" height="${h + 2 * MARGIN.y}" viewBox="${-MARGIN.x} ${-MARGIN.y} ${w + 2 * MARGIN.x} ${h + 2 * MARGIN.y}" role="img" aria-label="${escape(title)}">
<title>${escape(title)}</title>
<defs><clipPath id="card"><rect width="${w}" height="${h}" rx="28"/></clipPath>${grainDef}${defs}</defs>
<g clip-path="url(#card)">
<rect width="${w}" height="${h}" fill="${background}"/>
${body}
<rect width="${w}" height="${h}" ${grainFill} opacity=".09"/>
</g>
</svg>
`;
}
