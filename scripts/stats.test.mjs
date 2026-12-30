// node --test scripts/
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { contributions, hero, streak } from './cards.mjs';
import { longestStreak, summarise } from './stats.mjs';

// A frozen copy of stats.json. The daily refresh moves the live one past the dates these tests use.
const saved = () => JSON.parse(readFileSync(new URL('fixtures/stats.json', import.meta.url), 'utf8'));

// The same year of days with the counts replaced by `count(day)`.
function withCounts(count) {
  const response = saved();
  const calendar = response.data.viewer.contributionsCollection.contributionCalendar;
  calendar.totalContributions = 0;
  for (const week of calendar.weeks)
    for (const day of week.contributionDays) calendar.totalContributions += day.contributionCount = count(day);
  return response;
}

test('longest streak', () => {
  assert.equal(longestStreak([]), 0);
  assert.equal(longestStreak([0, 0]), 0);
  assert.equal(longestStreak([1, 1, 0, 3, 2, 1]), 3);
  assert.equal(longestStreak([1, 1, 1, 0, 3]), 3);
});

test('months are the last 12, in order, across a year boundary, with empty ones kept', () => {
  const s = summarise(saved());
  assert.equal(s.months.length, 12);
  assert.equal(s.months.at(-1).key, s.months[0].key.replace(/^\d+-\d+$/, k => {
    const [y, m] = k.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1 + 11, 1)).toISOString().slice(0, 7);
  }));
  const march = withCounts(d => (d.date === '2026-03-02' ? 4 : 0));
  const weeks = march.data.viewer.contributionsCollection.contributionCalendar.weeks;
  while (weeks.at(-1).contributionDays.at(-1).date > '2026-03-31') {
    weeks.at(-1).contributionDays.pop();
    if (!weeks.at(-1).contributionDays.length) weeks.pop();
  }
  const months = summarise(march).months;
  assert.equal(months.map(m => m.letter).join(''), 'AMJJASONDJFM');
  assert.deepEqual([months[0].key, months[11].key, months[11].count, months[10].count], ['2025-04', '2026-03', 4, 0]);
});

test('weekday totals add up to the calendar total, and a wrong total is refused', () => {
  const response = saved();
  const s = summarise(response);
  assert.equal(s.weekdays.reduce((a, b) => a + b), s.total);
  response.data.viewer.contributionsCollection.contributionCalendar.totalContributions += 1;
  assert.throws(() => summarise(response), /add up/);
});

test('personality follows the busiest weekday', () => {
  const labels = [0, 1, 2, 3, 4, 5, 6].map(day => {
    const s = summarise(withCounts(d => (d.weekday === day ? 3 : 0)));
    assert.equal(s.busiest, day);
    assert.equal(s.busiestShare, 100);
    return s.personality;
  });
  assert.equal(labels[3], 'Midweek Maker');
  assert.equal(new Set(labels).size, 7);
});

test('share of the busiest weekday is a rounded percentage', () => {
  const counts = { '2026-03-02': 1, '2026-03-04': 2 }; // a Monday and a Wednesday
  const s = summarise(withCounts(d => counts[d.date] ?? 0));
  assert.deepEqual([s.busiest, s.busiestShare], [3, 67]);
});

test('no contributions', () => {
  const s = summarise(withCounts(() => 0));
  assert.deepEqual([s.total, s.streak, s.busiest, s.busiestShare, s.personality], [0, 0, -1, 0, 'Fresh Start']);
});

test('"all time" is only claimed while the calendar covers the whole account', () => {
  const response = saved();
  response.data.viewer.createdAt = '2026-07-15T00:00:00Z';
  assert.equal(summarise(response).period, 'all time');
  response.data.viewer.createdAt = '2020-01-01T00:00:00Z';
  assert.equal(summarise(response).period, 'last 12 months');
});

test('cards render for empty, small and very large numbers without bad values', () => {
  for (const count of [() => 0, d => (d.weekday === 2 ? 1 : 0), () => 4321]) {
    const s = summarise(withCounts(count));
    for (const svg of [hero(s), hero(s, { mobile: true }), contributions(s), streak(s)]) assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  }
});
