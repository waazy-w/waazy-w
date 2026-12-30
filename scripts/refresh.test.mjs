// node --test scripts/*.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('refresh.mjs', import.meta.url));

// A complete response: 53 weeks from Sunday `start`, with `count(date)` contributions a day.
function response(count = () => 1, start = '2025-01-05') {
  let total = 0;
  const weeks = Array.from({ length: 53 }, (_, w) => ({
    contributionDays: Array.from({ length: 7 }, (_, weekday) => {
      const date = new Date(Date.parse(start) + (w * 7 + weekday) * 86_400_000).toISOString().slice(0, 10);
      const contributionCount = count(date);
      total += contributionCount;
      return { date, contributionCount, weekday };
    }),
  }));
  return { data: { viewer: {
    login: 'someone', createdAt: '2025-03-01T00:00:00Z', followers: { totalCount: 1 },
    repositories: { totalCount: 1, nodes: [{ stargazerCount: 2, languages: { edges: [{ size: 5, node: { name: 'Python' } }] } }] },
    contributionsCollection: {
      totalCommitContributions: 3, totalPullRequestContributions: 2, totalIssueContributions: 1,
      contributionCalendar: { totalContributions: total, weeks },
    },
  } } };
}

// Runs the script the way the Action does and returns the outcome and what is now in stats.json.
function run(next, current = response()) {
  const dir = mkdtempSync(join(tmpdir(), 'refresh-'));
  try {
    const files = [join(dir, 'new.json'), join(dir, 'stats.json')];
    const text = typeof next === 'string' ? next : JSON.stringify(next);
    const before = JSON.stringify(current);
    writeFileSync(files[0], text);
    writeFileSync(files[1], before);
    const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...files], { encoding: 'utf8' });
    const saved = readFileSync(files[1], 'utf8');
    return { status, stdout, stderr, kept: saved === before, replaced: saved === text };
  } finally {
    rmSync(dir, { recursive: true });
  }
}

function refused(next, message, current) {
  const result = run(next, current);
  assert.equal(result.status, 1, `expected ${message} to be refused`);
  assert.match(result.stderr, message);
  assert.ok(result.kept, 'stats.json must stay as it was');
}

test('a normal update replaces stats.json', () => {
  const next = response(() => 1, '2025-01-12');
  next.data.viewer.followers.totalCount = 9;
  const result = run(next);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.replaced);
  assert.match(result.stdout, /371 contributions/);
});

test('GitHub errors are refused, also next to complete data', () => {
  refused({ data: null, errors: [{ message: 'Bad credentials' }] }, /Bad credentials/);
  refused({ ...response(), errors: [{ type: 'RATE_LIMITED' }] }, /RATE_LIMITED/);
  refused({ message: 'Bad credentials' }, /no user/);
  refused({ data: { viewer: null } }, /no user/);
});

test('empty, cut-off and non-JSON responses are refused', () => {
  for (const text of ['', '<html>502</html>', JSON.stringify(response()).slice(0, -40)]) refused(text, /not valid JSON/);
  refused('null', /no user/);
});

test('every missing or null field is refused', () => {
  const paths = [];
  (function walk(value, path) {
    if (value === null || typeof value !== 'object') return;
    for (const key of Object.keys(value)) {
      if (Array.isArray(value) && key !== '0') continue;
      if (!Array.isArray(value)) paths.push([...path, key]);
      walk(value[key], [...path, key]);
    }
  })(response().data.viewer, []);
  assert.ok(paths.length > 20);
  for (const path of paths) for (const change of [(o, k) => delete o[k], (o, k) => { o[k] = null; }]) {
    const next = response();
    change(path.slice(0, -1).reduce((o, k) => o[k], next.data.viewer), path.at(-1));
    refused(next, new RegExp(`Stats not refreshed: (?!Cannot)`));
  }
});

test('a partial calendar or repository list is refused', () => {
  const edit = change => { const next = response(); change(next.data.viewer); return next; };
  const weeks = user => user.contributionsCollection.contributionCalendar.weeks;
  refused(edit(u => { weeks(u).length = 0; }), /only 0 days/);
  refused(edit(u => weeks(u)[20].contributionDays.splice(3, 1)), /skips a day/);
  refused(edit(u => { u.contributionsCollection.contributionCalendar.totalContributions += 1; }), /add up/);
  refused(edit(u => { u.repositories.totalCount = 2; }), /incomplete/);
});

test('another account is refused', () => {
  const next = response();
  next.data.viewer.login = 'github-actions[bot]';
  refused(next, /not someone/);
});

test('a sharp drop is refused, and new work does not hide it', () => {
  const current = response(() => 10);
  refused(response(() => 5), /fell from 3710 to 1855/, current);
  refused(response(date => (date > '2026-01-10' ? 1000 : 5), '2025-01-12'), /private contribution count/, current);
});

test('a drop of up to 10% passes', () => {
  assert.equal(run(response(() => 9), response(() => 10)).status, 0);
  refused(response(date => (date === '2025-06-01' ? 8 : 9)), /more than 10%/, response(() => 10));
});

test('a busy week leaving the calendar is not a drop', () => {
  const count = date => (date < '2025-01-12' ? 500 : 1);
  assert.equal(run(response(count, '2025-01-12'), response(count)).status, 0);
});
