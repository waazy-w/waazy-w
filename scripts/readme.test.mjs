// node --test scripts/
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ABOUT_PEOPLE, PEOPLE } from './cards.mjs';

const here = path => new URL(path, import.meta.url);
const readme = readFileSync(here('../README.md'), 'utf8');
const pictures = readme.match(/<picture>.*?<\/picture>/gs);
const sources = picture => [...picture.matchAll(/<source media="([^"]*)" srcset="([^"]*)">/g)].map(m => [m[1], m[2]]);

test('the hero asks for the phone first, then dark, then light', () => {
  assert.deepEqual(sources(pictures[0]), [
    ['(max-width: 900px)', 'assets/hero-mobile.svg'],
    ['(prefers-color-scheme: dark)', 'assets/hero-night.svg'],
    ['(prefers-color-scheme: light)', 'assets/hero-day.svg'],
  ]);
  assert.match(pictures[0], /<img src="assets\/hero-night\.svg" width="828" alt="Waazy\. /);
});

test('no media value mixes the width with the colour scheme', () => {
  for (const [media] of pictures.flatMap(sources)) assert.ok(!(/width/.test(media) && /color-scheme/.test(media)), media);
});

test('the people card has a phone version, no link, and everyone in its alt text', () => {
  const card = pictures.find(p => p.includes('people.svg'));
  assert.deepEqual(sources(card), [['(max-width: 900px)', 'assets/people-mobile.svg']]);
  assert.ok(card.includes(` alt="Built with. ${ABOUT_PEOPLE} ${PEOPLE.join(', ')}."`));
  assert.ok(!readme.includes(`">${card}</a>`));
});

test('README and assets name the same files', () => {
  const used = new Set([...readme.matchAll(/(?:src|srcset)="assets\/([^"]+)"/g)].map(m => m[1]));
  assert.deepEqual([...used].sort(), readdirSync(here('../assets/')).sort());
});

test('there are 25 people, each once, with exactly one face each', () => {
  assert.equal(PEOPLE.length, 25);
  assert.equal(new Set(PEOPLE).size, 25);
  assert.deepEqual(readdirSync(here('faces/')).sort(), PEOPLE.map(p => `${p}.webp`).sort());
  for (const file of ['people.svg', 'people-mobile.svg']) {
    const svg = readFileSync(here(`../assets/${file}`), 'utf8');
    const shown = [...svg.matchAll(/clip-path="url\(#face\)" href="data:image\/webp;base64,([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(shown, PEOPLE.map(p => readFileSync(here(`faces/${p}.webp`)).toString('base64')), file);
  }
});

test('the cards hold nothing that runs or loads from elsewhere, and stay under 250 KB', () => {
  for (const file of readdirSync(here('../assets/'))) {
    const svg = readFileSync(here(`../assets/${file}`), 'utf8');
    assert.ok(Buffer.byteLength(svg) < 250_000, `${file} is too big`);
    assert.doesNotMatch(svg, /<(script|foreignObject|iframe|a)\b|\son\w+\s*=|javascript:|@import|<!ENTITY/i, file);
    for (const [, target] of svg.matchAll(/\b(?:href|src)="([^"]*)"/g)) assert.match(target, /^(#|data:image\/)/, file);
    for (const [, target] of svg.matchAll(/url\(\s*['"]?([^)]*)\)/g)) assert.match(target, /^#/, file);
  }
});

test('the heroes only move for people who have not asked for less motion', () => {
  for (const file of ['hero-night.svg', 'hero-day.svg', 'hero-mobile.svg']) {
    const svg = readFileSync(here(`../assets/${file}`), 'utf8');
    const [, moving] = svg.match(/@media \(prefers-reduced-motion:no-preference\)\{(.*?)\n\}/s);
    assert.match(moving, /animation:10s infinite/, file);
    assert.doesNotMatch(svg.replace(moving, ''), /animation(-name)?:|<animate/, file);
  }
});
