// Replaces stats.json with a new GitHub response, but only if that response is complete and believable.
//   node scripts/refresh.mjs new.json [stats.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { summarise } from './stats.mjs';

const MAX_DROP = 0.1;
const DAY = 86_400_000;

function must(ok, message) {
  if (!ok) throw new Error(message);
}

function parse(text) {
  try { return JSON.parse(text); } catch { throw new Error('the response is not valid JSON'); }
}

// Throws unless every field the cards use is there and has a sensible value.
export function validate(response) {
  must(!response?.errors, `GitHub returned errors: ${JSON.stringify(response?.errors)}`);
  const user = response?.data?.viewer;
  must(user, 'the response has no user');
  const count = (value, name) => must(Number.isInteger(value) && value >= 0, `${name} is missing or not a count`);
  const list = (value, name) => must(Array.isArray(value), `${name} is missing`);

  must(typeof user.login === 'string' && user.login, 'login is missing');
  must(/^\d{4}-\d\d-\d\dT/.test(user.createdAt), 'createdAt is missing or not a date');
  count(user.followers?.totalCount, 'followers');
  count(user.repositories?.totalCount, 'repositories');
  list(user.repositories.nodes, 'the repository list');
  must(user.repositories.nodes.length === Math.min(100, user.repositories.totalCount), 'the repository list is incomplete');
  for (const repo of user.repositories.nodes) {
    count(repo?.stargazerCount, 'stargazerCount');
    list(repo.languages?.edges, 'the language list');
    for (const edge of repo.languages.edges) {
      count(edge?.size, 'language size');
      must(typeof edge.node?.name === 'string', 'language name is missing');
    }
  }

  const c = user.contributionsCollection;
  for (const key of ['totalCommitContributions', 'totalPullRequestContributions', 'totalIssueContributions']) count(c?.[key], key);
  count(c.contributionCalendar?.totalContributions, 'totalContributions');
  list(c.contributionCalendar.weeks, 'the calendar');
  for (const week of c.contributionCalendar.weeks) list(week?.contributionDays, 'a calendar week');
  const days = calendarDays(response);
  must(days.length >= 365, `the calendar has only ${days.length} days`);
  for (const [i, day] of days.entries()) {
    const time = /^\d{4}-\d\d-\d\d$/.test(day?.date) ? Date.parse(day.date) : NaN;
    must(!Number.isNaN(time), 'a calendar date is missing or malformed');
    must(!i || time - Date.parse(days[i - 1].date) === DAY, `the calendar skips a day before ${day.date}`);
    must(day.weekday === new Date(time).getUTCDay(), `the weekday of ${day.date} is wrong`);
    count(day.contributionCount, `the count for ${day.date}`);
  }
  summarise(response); // also refuses a calendar that does not add up
}

const calendarDays = response => response.data.viewer.contributionsCollection.contributionCalendar.weeks.flatMap(w => w.contributionDays);

// Compares only the days both calendars cover. New work can't hide a loss, and old days leaving the year aren't one.
export function checkDrop(current, next) {
  const before = calendarDays(current), after = calendarDays(next);
  const sum = days => days.reduce((total, d) => total + d.contributionCount, 0);
  const was = sum(before.filter(d => d.date >= after[0].date));
  const is = sum(after.filter(d => d.date <= before.at(-1).date));
  must(is >= was * (1 - MAX_DROP), `contributions up to ${before.at(-1).date} fell from ${was} to ${is}, more than ${MAX_DROP * 100}%. `
    + 'The token may not see the private contribution count. If the drop is real, refresh by hand (see build.mjs).');
}

export function refresh(newFile, currentFile) {
  const text = readFileSync(newFile, 'utf8');
  const next = parse(text), current = parse(readFileSync(currentFile, 'utf8'));
  validate(next);
  const [was, is] = [current, next].map(r => r.data.viewer.login);
  must(is === was, `the response is for ${is}, not ${was}`);
  checkDrop(current, next);
  writeFileSync(currentFile, text);
  return summarise(next);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.argv[2]) throw new Error('usage: node scripts/refresh.mjs new.json [stats.json]');
    const s = refresh(process.argv[2], process.argv[3] ?? new URL('stats.json', import.meta.url));
    console.log(`${s.total} contributions, ${s.period}, as of ${s.asOf}`);
  } catch (error) {
    console.error(`Stats not refreshed: ${error.message}`);
    process.exit(1);
  }
}
