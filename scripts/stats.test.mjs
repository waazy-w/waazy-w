// node --test scripts/
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assets } from './cards.mjs';
import { longestStreak, summarise } from './stats.mjs';
import { text } from './svg.mjs';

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

// The same account, joined on `joined`, with a calendar of the `length` days up to its last day.
function withCalendar(length, joined, count = () => 1) {
  const response = saved();
  const { viewer } = response.data;
  const calendar = viewer.contributionsCollection.contributionCalendar;
  const last = Date.parse(calendar.weeks.at(-1).contributionDays.at(-1).date);
  const days = Array.from({ length }, (_, i) => new Date(last - (length - 1 - i) * 86_400_000)).map((day, i) =>
    ({ date: day.toISOString().slice(0, 10), weekday: day.getUTCDay(), contributionCount: count(i) }));
  calendar.weeks = Array.from({ length: Math.ceil(length / 7) }, (_, i) => ({ contributionDays: days.slice(i * 7, i * 7 + 7) }));
  calendar.totalContributions = days.reduce((sum, d) => sum + d.contributionCount, 0);
  viewer.createdAt = `${joined ?? days[0].date}T00:00:00Z`;
  return response;
}

const pictures = response => Object.entries(assets(summarise(response)));
const outlines = svg => [...svg.matchAll(/<path fill="#\w+" d="([^"]*)"/g)].map(m => m[1]);
// The drawing commands of a text without their coordinates. They tell texts apart at any size and place.
const commands = d => d.replace(/[^A-Z]/g, '');
const outline = (svg, words, font) => outlines(svg).find(d => commands(d) === commands(text(words, 0, 0, { font, size: 10 }).match(/ d="([^"]*)"/)[1]));
const points = d => [...d.matchAll(/([\d.-]+) ([\d.-]+)/g)].map(m => [Number(m[1]), Number(m[2])]);

// The ticks of a picture clockwise from 12 o'clock. `turn` goes from 0 to 1, and the ring is a circle of 128 around 200, 200.
const ticks = svg => [...svg.matchAll(/stroke="(#\w+)" stroke-width="([\d.]+)" stroke-linecap="round" d="([^"]+)"/g)]
  .flatMap(([, color, width, d]) => d.slice(1).split('M').map(line => {
    const [[x1, y1], [x2, y2]] = points(line);
    const turn = (x, y) => (Math.atan2(x - 200, 200 - y) / (2 * Math.PI) + 1) % 1;
    return { color, width: Number(width), turn: turn(x1, y1), endTurn: turn(x2, y2), start: Math.hypot(x1 - 200, y1 - 200), end: Math.hypot(x2 - 200, y2 - 200) };
  }))
  .sort((a, b) => a.turn - b.turn);
const near = (actual, expected, margin, message) => assert.ok(Math.abs(actual - expected) <= margin, `${message}: ${actual} instead of ${expected}`);

test('the ring has one tick for every day since joining, clockwise from 12 o\'clock, oldest first', () => {
  const s = summarise(saved());
  const days = s.days.filter(d => d.date >= '2026-07-15');
  assert.equal(s.joined, '2026-07-15');
  assert.equal(days.length, (Date.parse('2026-12-30') - Date.parse('2026-07-15')) / 86_400_000 + 1);
  const best = Math.max(...days.map(d => d.count));
  for (const [file, svg] of pictures(saved())) {
    const [ink, quiet] = file.includes('dark') ? ['#fff', '#3a3f46'] : ['#000', '#d4d4d4'];
    const drawn = ticks(svg);
    assert.equal(drawn.length, days.length, file);
    drawn.forEach((tick, i) => {
      const { date, count } = days[i];
      near(tick.turn, i / days.length, 0.0001, `${file} ${date} place`);
      near(tick.endTurn, i / days.length, 0.0001, `${file} ${date} direction`);
      near(tick.start, 128, 0.02, `${file} ${date} start`);
      near(tick.end, count ? 142 + 56 * Math.sqrt(count / best) : 135, 0.02, `${file} ${date} end`);
      assert.deepEqual([tick.color, tick.width], count ? [ink, 3] : [quiet, 2], `${file} ${date}`);
    });
  }
});

test('an account older than its calendar gets every day of the calendar, and the ticks never touch', () => {
  for (const length of [365, 366, 371])
    for (const count of [() => 9, i => i % 2])
      for (const [file, svg] of pictures(withCalendar(length, '2020-01-01', count))) {
        const drawn = ticks(svg);
        assert.equal(drawn.length, length, file);
        drawn.forEach((tick, i) => near(tick.turn, i / length, 0.0001, `${file} day ${i}`));
        for (const { width } of drawn) assert.ok(width >= 0.9 && width < (0.7 * 2 * Math.PI * 128) / length, `${file} width ${width}`);
      }
});

test('the tagline names the joining day until the calendar no longer reaches it', () => {
  const since = 'One tick for every day since 15 July', year = 'One tick for every day of the last year';
  for (const [, svg] of pictures(saved())) assert.deepEqual([!!outline(svg, since, 'regular'), !!outline(svg, year, 'regular')], [true, false]);
  for (const [joined, lines] of [['2025-12-25', [true, false]], ['2025-12-24', [false, true]]])
    for (const [, svg] of pictures(withCalendar(371, joined)))
      assert.deepEqual([!!outline(svg, 'One tick for every day since 25 December', 'regular'), !!outline(svg, year, 'regular')], lines, joined);
});

test('the ring renders for empty, small and very large numbers without bad values', () => {
  for (const count of [() => 0, d => (d.weekday === 2 ? 1 : 0), () => 4321]) {
    const files = pictures(withCounts(count));
    assert.equal(files.length, 4);
    for (const [, svg] of files) assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  }
  for (const [, svg] of pictures(withCounts(() => 0))) {
    assert.ok(outline(svg, '0', 'semibold'));
    assert.equal(ticks(svg).filter(t => t.end < 136).length, 169);
  }
});

test('the middle number stays clear of the ring and its label with 3 to 6 digits, with a comma from 1,000', () => {
  for (const total of [100, 888, 999, 1000, 4888, 10_000, 48_888, 100_000, 888_888])
    for (const [file, svg] of pictures(withCounts(d => (d.date === '2026-12-30' ? total : 0)))) {
      const number = outline(svg, total.toLocaleString('en-US'), 'semibold');
      assert.ok(number, `${file} does not show ${total}`);
      const label = points(outline(svg, 'contributions', 'regular'));
      for (const [x, y] of [...points(number), ...label]) assert.ok(Math.hypot(x - 200, y - 200) <= 128 - 16, `${file} ${total} is too close to the ring`);
      const ys = points(number).map(p => p[1]);
      assert.ok(Math.max(...ys) < Math.min(...label.map(p => p[1])), `${file} ${total} touches its label`);
      // Round digits are 0.74 em tall. Three of them keep the full size.
      if (total < 1000) near(Math.max(...ys) - Math.min(...ys), 0.74 * 92, 0.5, `${file} ${total} height`);
    }
});

test('everything stays inside the picture, and the rows get commas', () => {
  const response = withCounts(() => 4321);
  Object.assign(response.data.viewer.contributionsCollection, { totalCommitContributions: 123_456, totalPullRequestContributions: 7_000, totalIssueContributions: 0 });
  for (const [file, svg] of pictures(response)) {
    for (const words of ['123,456', '7,000', '0']) assert.ok(outline(svg, words, 'semibold'), `${file} ${words}`);
    const [, width, height] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
    for (const [, d] of svg.matchAll(/ d="([^"]*)"/g))
      for (const [x, y] of points(d.replace(/^(M\S+ (\S+))H(\S+)$/, '$1 $3 $2')))
        assert.ok(x >= 0 && x <= width && y >= 0 && y <= height, `${file} draws at ${x}, ${y}`);
  }
});
