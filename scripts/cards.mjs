// The Ring design. Coordinates are CSS pixels at the size GitHub shows them.
import { fitSize, round, svg, text } from './svg.mjs';

const INK = {
  light: { main: '#000', muted: '#666', rule: '#dedede', quiet: '#d4d4d4' },
  dark: { main: '#fff', muted: '#9b9b9b', rule: '#30343a', quiet: '#3a3f46' },
};
const number = n => n.toLocaleString('en-US');
const count = (n, one) => `${number(n)} ${one}${n === 1 ? '' : 's'}`;
const joinedDay = (s, extra) => new Date(s.joined).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC', ...extra });
const wholeAccount = s => s.period === 'all time';

// The ring sits in a square of 400 with its centre in the middle.
const SIZE = 400, CENTRE = SIZE / 2, RADIUS = 128;
const CAP_HEIGHT = 0.71; // of Geist, in em

// One tick a day, clockwise from 12 o'clock, oldest first. The calendar also holds days from before the account existed.
function ticks(s, ink) {
  const days = s.days.filter(d => d.date >= s.joined);
  const best = Math.max(...days.map(d => d.count));
  const turn = (2 * Math.PI) / days.length;
  const at = (r, i) => [Math.sin(i * turn), -Math.cos(i * turn)].map(n => round(CENTRE + r * n)).join(' ');
  const quiet = [], busy = [];
  days.forEach((d, i) => (d.count ? busy : quiet).push(`M${at(RADIUS, i)}L${at(RADIUS + (d.count ? 14 + 56 * Math.sqrt(d.count / best) : 7), i)}`));
  // From 179 days on the ticks get thinner, so at least a third of the ring stays open between them.
  const width = Math.min(3, (RADIUS * turn * 2) / 3);
  return [[quiet, ink.quiet, (width * 2) / 3], [busy, ink.main, width]].filter(([lines]) => lines.length).map(([lines, color, w]) =>
    `<path fill="none" stroke="${color}" stroke-width="${round(w)}" stroke-linecap="round" d="${lines.join('')}"/>`);
}

function total(s, ink, small) {
  const style = { font: 'semibold', size: 92, track: -0.05, fill: ink.main, anchor: 'middle' };
  const size = fitSize(number(s.total), style, 200);
  // A long number gets smaller. It moves up with its label by half of the height it lost, so the two stay centred.
  const up = ((style.size - size) * CAP_HEIGHT) / 2;
  return [
    text(number(s.total), CENTRE, 220 - up, { ...style, size }),
    text(s.total === 1 ? 'contribution' : 'contributions', CENTRE, 250 - up, { ...small, anchor: 'middle' }),
  ];
}

// The name, the tagline and the rows, `width` wide, with the name's baseline at `y`.
function details(s, ink, small, x, y, width) {
  const row = { font: 'regular', size: 19, fill: ink.muted };
  const rule = top => `<path fill="none" stroke="${ink.rule}" d="M${x} ${top}H${x + width}"/>`;
  return [
    text('Waazy', x - 2, y, { font: 'semibold', size: 56, track: -0.04, fill: ink.main }),
    text(wholeAccount(s) ? `One tick for every day since ${joinedDay(s)}` : 'One tick for every day of the last year', x, y + 32, small),
    ...[['Commits', s.commits], ['Pull requests', s.pullRequests], ['Issues', s.issues]].flatMap(([label, value], i) => [
      rule(y + 74 + i * 54),
      text(label, x, y + 108 + i * 54, row),
      text(number(value), x + width, y + 108 + i * 54, { ...row, font: 'semibold', fill: ink.main, anchor: 'end' }),
    ]),
    rule(y + 236),
  ];
}

export const alt = s => `Waazy. ${count(s.total, 'contribution')} ${wholeAccount(s) ? `since ${joinedDay(s, { year: 'numeric' })}` : 'in the last year'}. `
  + `${count(s.commits, 'commit')}, ${count(s.pullRequests, 'pull request')} and ${count(s.issues, 'issue')}. As of ${s.asOf}.`;

// Side by side on a desktop. On a phone the ring comes first, with the details below it.
function ring(s, { dark = false, mobile = false } = {}) {
  const ink = INK[dark ? 'dark' : 'light'];
  const small = { font: 'regular', size: mobile ? 18 : 17, fill: ink.muted };
  const [width, height] = mobile ? [SIZE, 718] : [828, SIZE];
  const place = mobile ? [0, 480, width] : [480, 98, width - 480];
  return svg({ width, height, title: alt(s), body: [...ticks(s, ink), ...total(s, ink, small), ...details(s, ink, small, ...place)].join('\n') });
}

// Every file in assets/.
export const assets = s => ({
  'ring-light.svg': ring(s),
  'ring-dark.svg': ring(s, { dark: true }),
  'ring-mobile-light.svg': ring(s, { mobile: true }),
  'ring-mobile-dark.svg': ring(s, { dark: true, mobile: true }),
});
