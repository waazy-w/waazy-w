// node --test scripts/
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { alt, assets } from './cards.mjs';
import { summarise } from './stats.mjs';

const here = path => new URL(path, import.meta.url);
const read = path => readFileSync(here(path), 'utf8');
const readme = read('../README.md');
const sources = [...readme.matchAll(/<source media="([^"]*)" srcset="([^"]*)">/g)].map(m => [m[1], m[2]]);
const s = summarise(JSON.parse(read('stats.json')));

// The file a browser takes: the first source that fits the window, or else the <img>.
function shown(list, { width, system }) {
  const fits = media => media.split(',').some(query => query.split(' and ').every(condition => {
    const [, feature, value] = condition.trim().match(/^\((min-width|max-width|prefers-color-scheme): (\w+)\)$/);
    return { 'min-width': width >= parseInt(value), 'max-width': width <= parseInt(value), 'prefers-color-scheme': system === value }[feature];
  }));
  return (list.find(([media]) => fits(media)) ?? [null, readme.match(/<img src="([^"]*)"/)[1]])[1];
}

// GitHub's own script: for someone who picked a light or dark GitHub theme, every source that names a colour scheme
// is switched on or off as a whole, so its width condition is lost.
const themed = theme => sources.flatMap(([media, file]) => {
  const scheme = media.match(/prefers-color-scheme: (light|dark)/)?.[1];
  if (!scheme) return [[media, file]];
  return scheme === theme ? [['(prefers-color-scheme: light),(prefers-color-scheme: dark)', file]] : [];
});

test('the README is one picture, with the sources in the order that works on GitHub', () => {
  assert.match(readme, /^<picture>(<source media="[^"]*" srcset="[^"]*">){4}<img src="assets\/ring-light\.svg" width="828" alt="Waazy\. [^"]*"><\/picture>\n$/);
  assert.deepEqual(sources, [
    ['(min-width: 901px) and (prefers-color-scheme: dark)', 'assets/ring-dark.svg'],
    ['(min-width: 901px) and (prefers-color-scheme: light)', 'assets/ring-light.svg'],
    ['(prefers-color-scheme: dark)', 'assets/ring-mobile-dark.svg'],
    ['(prefers-color-scheme: light)', 'assets/ring-mobile-light.svg'],
  ]);
});

test('every window gets the picture of its own width and colour', () => {
  for (const system of ['light', 'dark']) {
    for (const width of [901, 1280, 2560]) assert.equal(shown(sources, { width, system }), `assets/ring-${system}.svg`);
    for (const width of [320, 390, 900]) assert.equal(shown(sources, { width, system }), `assets/ring-mobile-${system}.svg`);
  }
});

test('a GitHub theme that differs from the system gets its own colour, and the desktop picture on a desktop', () => {
  for (const theme of ['light', 'dark'])
    for (const system of ['light', 'dark']) {
      assert.equal(shown(themed(theme), { width: 1280, system }), `assets/ring-${theme}.svg`);
      assert.match(shown(themed(theme), { width: 390, system }), new RegExp(`^assets/ring-(mobile-)?${theme}\\.svg$`));
    }
});

test('README and assets name the same files', () => {
  const used = new Set([...readme.matchAll(/(?:src|srcset)="assets\/([^"]+)"/g)].map(m => m[1]));
  assert.equal(used.size, 4);
  assert.deepEqual([...used].sort(), readdirSync(here('../assets/')).sort());
});

test('README and assets show the numbers in stats.json', () => {
  assert.ok(readme.includes(` alt="${alt(s)}"`));
  for (const n of [s.total, s.commits, s.pullRequests, s.issues]) assert.ok(alt(s).includes(` ${n.toLocaleString('en-US')} `));
  const files = assets(s);
  assert.deepEqual(Object.keys(files).sort(), readdirSync(here('../assets/')).sort());
  for (const [file, svg] of Object.entries(files)) assert.equal(read(`../assets/${file}`), svg, file);
});

// After a rename only one of the two may have been changed, and then the daily refresh stops.
test('the query asks for the account that stats.json is about', () => {
  const [, login] = read('stats.graphql').match(/\buser\(login: "([^"]+)"\)/);
  assert.equal(login, JSON.parse(read('stats.json')).data.viewer.login);
});

test('the pictures hold nothing that runs or loads from elsewhere, and stay under 250 KB', () => {
  for (const file of readdirSync(here('../assets/'))) {
    const svg = read(`../assets/${file}`);
    assert.ok(Buffer.byteLength(svg) < 250_000, `${file} is too big`);
    assert.doesNotMatch(svg, /<(script|foreignObject|iframe|a)\b|\son\w+\s*=|javascript:|@import|<!ENTITY/i, file);
    for (const [, target] of svg.matchAll(/\b(?:href|src)="([^"]*)"/g)) assert.match(target, /^(#|data:image\/)/, file);
    for (const [, target] of svg.matchAll(/url\(\s*['"]?([^)]*)\)/g)) assert.match(target, /^#/, file);
  }
});

test('the pictures are plain lines and letters: no movement, background, gradient or web font', () => {
  for (const file of readdirSync(here('../assets/'))) {
    const svg = read(`../assets/${file}`);
    assert.deepEqual([...new Set([...svg.matchAll(/<(\w+)/g)].map(m => m[1]))].sort(), ['path', 'svg', 'title'], file);
    assert.doesNotMatch(svg, /style=|class=|filter=|opacity/, file);
  }
});
