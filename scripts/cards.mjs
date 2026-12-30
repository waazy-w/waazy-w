// The card designs. Coordinates are CSS pixels at the size GitHub shows them.
import { readFileSync } from 'node:fs';
import { card, circle, fitSize, glow, rect, rings, sparkle, text, textWidth, wrap } from './svg.mjs';
import { WEEKDAYS } from './stats.mjs';

const C = { black: '#121212', lime: '#d5f479', limeCard: '#d2f177', blue: '#3a05e6', pink: '#e2789d', white: '#f3f1eb' };
const label = (fill, extra) => ({ font: 'mono', size: 10.5, track: 0.1, fill, ...extra });
const number = n => n.toLocaleString('en-US');

// The grain of card() as a picture that tiles, 160 units wide. A browser works the filter out again for every frame,
// so a moving card uses this instead.
const GRAIN = readFileSync(new URL('grain.webp', import.meta.url));

// Hero -----------------------------------------------------------------------

// Text colours. The card's background is part of the scene.
const NIGHT = { main: C.white, soft: '#c4c2bd', accent: C.lime, pill: '#242424', pillEdge: '#383838' };
const DAY = { main: C.black, soft: '#45433e', accent: C.blue, pill: '#fffefa', pillEdge: '#cfd0d6' };

function pill(content, x, y, ink = NIGHT) {
  const style = { font: 'sansBold', size: 12.5, fill: ink.main };
  return rect(x + 0.5, y, textWidth(content, style) + 27, 29, 15, ink.pill, `stroke="${ink.pillEdge}"`) + text(content, x + 14, y + 19, style);
}

function name(x, y, maxWidth, ink = NIGHT) {
  const style = { font: 'display', size: 172, track: -0.022 };
  const size = fitSize('Waazy', style, maxWidth);
  const first = { ...style, size, fill: ink.main };
  const zAt = x + textWidth('Waaz', first) - textWidth('z', first);
  return text('Waa', x, y, first) + text('zy', zAt, y, { ...first, fill: ink.accent });
}

const SUN = '#ffc52e';
const TAGLINE = 'I turn hard ideas into simple apps.';
const TOPICS = 'Satellites, forests and government schemes.';
const topicsStyle = { font: 'sans', size: 14.5, track: -0.005 };
const taglineStyle = { font: 'heading', size: 23, track: -0.015 };

const repoCount = s => `${s.repos} public repo${s.repos === 1 ? '' : 's'}`;
const heroTitle = s => `Waazy. ${TAGLINE} ${TOPICS} ${repoCount(s)}.`;

function heroText(s, ink) {
  let x = 38;
  const languages = { font: 'mono', size: 11.5, track: 0.06 };
  const stack = s.languages.flatMap((lang, i) => {
    const parts = i ? [['•', ink.accent], [lang, ink.soft]] : [[lang, ink.soft]];
    return parts.map(([part, fill]) => {
      const out = text(part, x, 362, { ...languages, fill });
      x += textWidth(part, languages) + 9;
      return out;
    });
  });
  return [
    text(`GITHUB.COM/${s.login.toUpperCase()}`, 38, 49, label(ink.accent)), name(35, 187, 434, ink),
    text(TAGLINE, 38, 251, { ...taglineStyle, fill: ink.main }),
    text(TOPICS, 38, 277, { ...topicsStyle, fill: ink.soft }),
    pill(repoCount(s), 38, 297, ink), ...stack,
  ].join('\n');
}

function phoneHeroText(s, ink) {
  const topics = { ...topicsStyle, size: 15.5, fill: ink.soft };
  return [
    text(`GITHUB.COM/${s.login.toUpperCase()}`, 26, 44, label(ink.accent, { size: 12 })), name(24, 152, 356, ink),
    text(TAGLINE, 26, 212, { ...taglineStyle, size: fitSize(TAGLINE, taglineStyle, 356), fill: ink.main }),
    text(TOPICS, 26, 237, topics), pill(repoCount(s), 26, 257, ink),
  ].join('\n');
}

// Every loop lasts 10 seconds, so the scene repeats without a jump. The turns stop where the drawing looks the same
// again: three satellites after a third of a circle, 24 sun rays after one ray. Without animation the drawing is whole.
const MOTION = `<style>
@media (prefers-reduced-motion:no-preference){
.turn,.rays,.drift,.float,.star{transform-box:fill-box;transform-origin:center;animation:10s infinite}
.turn{animation-name:turn;animation-timing-function:linear}
.rays{animation-name:rays;animation-timing-function:linear}
.drift{animation-name:drift;animation-timing-function:ease-in-out}
.float{animation-name:float;animation-timing-function:ease-in-out}
.star{animation-name:star;animation-timing-function:ease-in-out}
}
@keyframes turn{to{transform:rotate(120deg)}}
@keyframes rays{to{transform:rotate(15deg)}}
@keyframes drift{50%{transform:translate(5px,-9px) rotate(7deg)}}
@keyframes float{50%{transform:translate(-8px,-7px)}}
@keyframes star{50%{transform:scale(.6);opacity:.35}}
</style>`;

// Where the small stars sit: x, y and size on the card. All of them stay clear of the words.
const STARS = [[540, 66, 6], [606, 30, 4], [508, 128, 3.5], [796, 34, 5], [628, 366, 4], [494, 372, 5]];
const PHONE_STARS = [[44, 336, 6], [380, 274, 4.5], [78, 402, 3.5], [36, 484, 4], [212, 594, 4], [62, 586, 5]];

// A moving scene: a moon at night, a sun by day.
export function hero(s, { day = false, mobile = false } = {}) {
  const line = day ? C.black : '#fff';
  const point = (r, turn) => [r * Math.cos(turn * 2 * Math.PI), r * Math.sin(turn * 2 * Math.PI)].map(n => Math.round(n * 100) / 100);
  const satellites = [0.09, 0.09 + 1 / 3, 0.09 + 2 / 3].map(turn => {
    const [x, y] = point(147, turn);
    return circle(x, y, 4, day ? C.black : C.white);
  }).join('');
  const rays = Array.from({ length: 24 }, (_, i) => `M${point(120, i / 24).join(' ')}L${point(130, i / 24).join(' ')}`).join('');
  const craters = [[-42, -38, 23], [34, -58, 11], [22, 14, 16], [-52, 40, 10]].map(c => circle(...c, '#bcdc5c')).join('');
  const stars = (mobile ? PHONE_STARS : STARS)
    .map(([x, y, r], i) => `<g class="star" style="animation-delay:${-1.7 * i - 1}s">${sparkle(x, y, r, C.white)}</g>`).join('');
  const [width, height] = mobile ? [408, 618] : [832, 396];
  const shapes = [
    `<g transform="translate(696 186)">${day ? `<path class="rays" stroke="${SUN}" stroke-width="4" stroke-linecap="round" d="${rays}"/>` : ''}${circle(0, 0, 111, day ? SUN : C.lime)}${day ? '' : craters}</g>`,
    `<g transform="rotate(-14 549.5 283)"><rect class="drift" x="497.5" y="231" width="104" height="104" rx="14" fill="${C.blue}"/></g>`,
    `<g class="float">${circle(832, 396, 160, C.pink)}</g>`,
    `<g transform="translate(${day ? '696 186' : '690 193'})"><g class="turn">${rings(0, 0, day ? [147, 162] : [132, 147, 162], line, day ? 0.22 : 0.17)}${satellites}</g></g>`,
    `<g class="star">${sparkle(771, 275, 28, C.white)}</g>`,
  ].join('\n');
  const glowAt = mobile ? [290, 328, 300] : [715, 105, day ? 340 : 300];
  return card({
    width, height, title: heroTitle(s), background: day ? '#f3f1eb' : C.black, grain: GRAIN,
    defs: glow('sky', ...glowAt, day ? '#6ea8ff' : '#3407c4', 0.75) + MOTION,
    body: [
      rect(0, 0, width, height, 0, 'url(#sky)'),
      day ? '' : stars,
      mobile ? `<g transform="translate(-424 222)">\n${shapes}\n</g>` : shapes,
      (mobile ? phoneHeroText : heroText)(s, day ? DAY : NIGHT),
    ].join('\n'),
  });
}

// Contributions --------------------------------------------------------------

export function contributions(s) {
  // From 1,000 up the comma hangs below the line, so the number is a little smaller and higher.
  const comma = s.total >= 1000;
  const total = { font: 'display', size: comma ? 98 : 113, track: -0.022, fill: C.white };
  total.size = fitSize(number(s.total), total, 262);
  const peak = Math.max(1, ...s.months.map(m => m.count));
  const bars = s.months.map((m, i) => {
    const x = 26 + i * 30.1, h = Math.max(4, (m.count / peak) * 58), current = i === 11;
    return rect(x, 266 - h, 24.5, h, 5, current ? C.lime : '#fff', current ? '' : 'fill-opacity=".27"')
      + text(m.letter, x + 12.25, 281, label(current ? C.lime : C.white, { size: 10.5, track: 0, anchor: 'middle' }));
  });
  const tiles = [['COMMITS', s.commits], ['PULL REQUESTS', s.pullRequests], ['ISSUES', s.issues], ['STARS EARNED', s.stars], ['FOLLOWERS', s.followers], ['PUBLIC REPOS', s.repos]]
    .map(([name, value], i) => {
      const x = 19 + (i % 3) * 126.5, y = 306 + Math.floor(i / 3) * 96;
      const style = { font: 'display', size: 30, track: -0.015, fill: C.white };
      return rect(x, y, 117, 86, 13, '#fff', 'fill-opacity=".115"')
        + text(name, x + 12, y + 25, label(C.white, { size: 10, track: 0.06, opacity: 0.88 }))
        + text(number(value), x + 12, y + 66, { ...style, size: fitSize(number(value), style, 93) });
    });
  return card({
    width: 408, height: 508, background: C.blue,
    title: `${number(s.total)} contributions, ${s.period}, as of ${s.asOf}`,
    defs: glow('light', 380, 50, 255, '#7d5cf5', 0.75),
    body: [
      rect(0, 0, 408, 508, 0, 'url(#light)'), rings(380, 37, [37, 54, 71, 88, 105], '#fff', 0.24),
      text(`GITHUB · SINCE ${s.since.toUpperCase()}`, 26, 40, label(C.lime)),
      text(number(s.total), 23, comma ? 128 : 139, total),
      text(`contributions, ${s.period}`, 26, 164, { font: 'heading', size: 21, track: -0.015, fill: C.white }),
      text(`as of ${s.asOf}`, 26, 188, { font: 'mono', size: 11.5, track: 0.06, fill: C.white, opacity: 0.88 }),
      sparkle(348, 177, 18.5, C.lime), ...bars, ...tiles,
    ].join('\n'),
  });
}

// Streak ---------------------------------------------------------------------

export function streak(s) {
  const big = { font: 'display', size: 146, track: -0.03, fill: C.black };
  big.size = fitSize(number(s.streak), big, 122);
  const daysAt = 26 + textWidth(number(s.streak), big) + 14;
  const day = WEEKDAYS[s.busiest];
  const arc = 2 * Math.PI * 43.3;
  const share = Math.min(1, s.busiestShare / 100) * arc;
  const badge = { font: 'display', size: 24, track: -0.015, fill: C.lime };
  const badgeWidth = textWidth(s.personality, badge) + 34;
  const noteAt = 26 + badgeWidth + 14;
  const note = { font: 'sansBold', size: 11.5, track: -0.01, fill: C.black };
  const noteLines = wrap(day ? `${s.busiestShare}% of contributions land on ${day}s` : 'The first contribution starts it', note, 386 - noteAt);
  const top = Math.max(1, ...s.weeks.flat().map(d => d.count));
  const pitch = 356 / s.weeks.length;
  const dots = s.weeks.flatMap((week, i) => week.map(d =>
    rect(26 + i * pitch, 262 + d.weekday * pitch, pitch - 1.6, pitch - 1.6, 1.9, C.black,
      `fill-opacity="${d.count ? Math.round((0.4 + 0.6 * Math.sqrt(d.count / top)) * 100) / 100 : 0.1}"`)));
  const peak = Math.max(1, ...s.weekdays);
  const bars = s.weekdays.map((count, i) => {
    const x = 26 + i * 51.9, h = Math.max(4, (count / peak) * 136), busiest = i === s.busiest;
    return rect(x, 468 - h, 44.5, h, 5, C.black, busiest ? '' : 'fill-opacity=".22"')
      + text(WEEKDAYS[i].slice(0, 3), x + 22.25, 485, { font: 'mono', size: 11, track: 0.04, fill: C.black, opacity: busiest ? 1 : 0.8, anchor: 'middle' });
  });
  return card({
    width: 408, height: 508, background: C.limeCard,
    title: `Longest streak: ${s.streak} days in a row, as of ${s.asOf}`,
    defs: glow('light', 408, 490, 180, '#f4f8e4', 0.95),
    body: [
      rect(0, 0, 408, 508, 0, 'url(#light)'),
      text('STREAK · LAST 12 MONTHS', 26, 40, label(C.black, { opacity: 0.85 })),
      `<path d="M248 27q7.1 -9 14.2 0${'t14.2 0'.repeat(9)}" fill="none" stroke="${C.black}" stroke-opacity=".2" stroke-width="2" stroke-linecap="round"/>`,
      text(number(s.streak), 25, 168, big),
      text(s.streak === 1 ? 'day' : 'days', daysAt, 113, { font: 'display', size: 30, track: -0.015, fill: C.black }),
      text('in a row.', daysAt, 137, { font: 'heading', size: 20, track: -0.015, fill: C.black, opacity: 0.8 }),
      text(`as of ${s.asOf}`, daysAt, 160, { font: 'mono', size: 10.5, track: 0.02, fill: C.black, opacity: 0.8 }),
      circle(334, 113, 43.3, 'none', `stroke="${C.black}" stroke-opacity=".19" stroke-width="9.5"`),
      share ? circle(334, 113, 43.3, 'none', `stroke="${C.black}" stroke-width="9.5" stroke-linecap="round" stroke-dasharray="${share.toFixed(1)} ${arc.toFixed(1)}" transform="rotate(-90 334 113)"`) : '',
      text(`${s.busiestShare}%`, 334, 120, { font: 'display', size: 21, track: -0.01, fill: C.black, anchor: 'middle' }),
      text(day ? `ON ${day.toUpperCase()}S` : 'NO DAYS YET', 334, 181, label(C.black, { size: 10, track: 0.06, opacity: 0.85, anchor: 'middle' })),
      rect(26, 193, badgeWidth, 45, 23, C.black), text(s.personality, 43, 223.5, badge),
      text('CODING PERSONALITY', noteAt, 206, label(C.black, { size: 10, track: 0.04, opacity: 0.85 })),
      ...noteLines.map((line, i) => text(line, noteAt, 221 + i * 14, note)),
      ...dots, ...bars,
    ].join('\n'),
  });
}

// Projects -------------------------------------------------------------------

export const PROJECTS = [
  { slug: 'skyward', name: 'Skyward', kind: 'LIVE 3D GLOBE', line: '18,000+ objects in orbit, live. Smash one and watch the debris spread.', theme: 'black' },
  { slug: 'canopychain', name: 'CanopyChain', kind: 'FOREST CARBON', line: 'Forest carbon credits checked by satellite. Testnet prototype.', theme: 'blue', zoom: 1.08, cropTop: 1 },
  { slug: 'haqdaar', name: 'Haqdaar', kind: 'WELFARE SCHEMES', line: 'Check which Indian government schemes you may qualify for, in 13 languages.', theme: 'pink' },
];
const THEMES = {
  black: { background: C.black, ink: C.white, accent: C.lime, light: ['#3407c4', 0.75], arrow: C.black },
  blue: { background: C.blue, ink: C.white, accent: C.lime, light: ['#7d5cf5', 0.75], arrow: C.black },
  pink: { background: C.pink, ink: C.black, accent: C.black, light: ['#f7bfd2', 0.9], arrow: C.pink },
};

const arrow = (x, y, t) => circle(x, y, 17, t.accent)
  + `<path d="M${x - 5} ${y + 5}L${x + 5} ${y - 5}M${x - 3.5} ${y - 5}H${x + 5}V${y + 3.5}" fill="none" stroke="${t.arrow}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;

// `zoom` trims the page margin around a screenshot; `cropTop` is the share of the trim taken from the top.
function screen(x, y, w, h, shot, { zoom = 1, cropTop = 0.5 }) {
  const iw = w * zoom, ih = h * zoom;
  return `<clipPath id="screen"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/></clipPath>
<image x="${(x - (iw - w) / 2).toFixed(1)}" y="${(y - (ih - h) * cropTop).toFixed(1)}" width="${iw.toFixed(1)}" height="${ih.toFixed(1)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#screen)" href="data:image/webp;base64,${shot.toString('base64')}"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="none" stroke="#fff" stroke-opacity=".16"/>`;
}

export function project(p, shot) {
  const t = THEMES[p.theme];
  const title = { font: 'display', size: 40, track: -0.018, fill: t.ink };
  const line = { font: 'sans', size: 14.5, track: -0.005, fill: t.ink, opacity: 0.86 };
  return card({
    width: 408, height: 396, background: t.background, title: `${p.name}. ${p.line}`,
    defs: glow('light', 370, 40, 260, ...t.light),
    body: [
      rect(0, 0, 408, 396, 0, 'url(#light)'), rings(365, 43, [37, 54, 71, 88, 105], t.ink, 0.2),
      text(p.kind, 26, 40, label(t.accent)), arrow(365, 43, t),
      text(p.name, 25, 84, { ...title, size: fitSize(p.name, title, 312) }),
      ...wrap(p.line, line, 350).map((l, i) => text(l, 26, 109 + i * 19, line)),
      screen(26, 145, 356, 225, shot, p),
    ].join('\n'),
  });
}

export function wideProject(p, shot) {
  const t = THEMES[p.theme];
  const title = { font: 'display', size: 72, track: -0.02, fill: t.ink };
  const line = { font: 'sans', size: 15, track: -0.005, fill: t.ink, opacity: 0.8 };
  return card({
    width: 832, height: 368, background: t.background, title: `${p.name}. ${p.line}`,
    defs: glow('light', 640, 60, 380, ...t.light),
    body: [
      rect(0, 0, 832, 368, 0, 'url(#light)'),
      circle(832, 368, 130, C.pink), circle(345, 60, 62, C.lime), rings(345, 60, [80, 95, 110], '#fff', 0.17),
      text(p.kind, 38, 49, label(t.accent)),
      text(p.name, 35, 188, { ...title, size: fitSize(p.name, title, 262) }),
      ...wrap(p.line, line, 262).map((l, i) => text(l, 38, 218 + i * 21, line)),
      arrow(55, 311, t),
      screen(330, 40, 464, 290, shot, p),
    ].join('\n'),
  });
}

// People ---------------------------------------------------------------------

// The 25 contributors to Haqdaar and Explain Like I'm 5 with the most GitHub followers, most first. Ties go to the one
// with more public repos. Read on 31 December 2026.
export const PEOPLE = [
  'akaletekoffilevis', 'briandicky09', '25mohit', '9jaDevo', 'nourddinak',
  'Pybsama', 'arry043', 'aaryankasaudhan91-dev', 'umarcodes', 'maxlongartist',
  'wrvnnull', 'Pyara-Singh', 'sarthakshetty94', 'ariomen9670-create', 'sapeya-dev',
  'Fr0styBox', 'YousufJumani', 'prajyotdev530', 'jahnvi-sharma1526', 'ashokwebs',
  'DonFazen', 'AEMONET-Dev', 'slx202', 'Lakshayx07', 'samdroz',
];
export const ABOUT_PEOPLE = 'Some of the people who contributed to Haqdaar and Explain Like I’m 5.';

// `faces` holds one WebP per person, in the same order.
export function people(faces, { mobile = false } = {}) {
  const o = mobile
    ? { width: 408, columns: 2, size: 64, left: 86, right: 322, top: 156, pitch: 111, name: 16.5, title: [24, 72, 48], about: [26, 101, 15.5, 330] }
    : { width: 832, columns: 5, size: 68, left: 38, right: 794, top: 164, pitch: 119, name: 13, title: [36, 88, 58], about: [38, 120, 14.5, 756] };
  const [titleX, titleY, titleSize] = o.title, [aboutX, aboutY, aboutSize, aboutWidth] = o.about;
  const height = o.top + o.pitch * Math.ceil(PEOPLE.length / o.columns);
  const about = { font: 'sans', size: aboutSize, track: -0.005, fill: '#c4c2bd' };
  const step = (o.right - o.left - o.size) / (o.columns - 1);
  return card({
    width: o.width, height, title: `Built with ${PEOPLE.join(', ')}. ${ABOUT_PEOPLE}`, background: C.black,
    defs: `<clipPath id="face" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath>${glow('uv', o.width - 52, 0, 360, '#3407c4', 0.75)}`,
    body: [
      rect(0, 0, o.width, height, 0, 'url(#uv)'),
      text('Built with', titleX, titleY, { font: 'display', size: titleSize, track: -0.022, fill: C.white }),
      ...wrap(ABOUT_PEOPLE, about, aboutWidth).map((line, i) => text(line, aboutX, aboutY + i * 21, about)),
      ...PEOPLE.flatMap((login, i) => {
        const alone = i === PEOPLE.length - 1 && i % o.columns === 0;
        const x = alone ? o.width / 2 : o.left + o.size / 2 + step * (i % o.columns), y = o.top + o.pitch * Math.floor(i / o.columns);
        return [
          `<image x="${Math.round((x - o.size / 2) * 100) / 100}" y="${y}" width="${o.size}" height="${o.size}" clip-path="url(#face)" href="data:image/webp;base64,${faces[i].toString('base64')}"/>`,
          text(login, x, y + o.size + (mobile ? 22 : 20), { font: 'sans', size: o.name, fill: C.white, anchor: 'middle', decimals: 1 }),
        ];
      }),
    ].join('\n'),
  });
}
