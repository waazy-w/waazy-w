// Turns the GitHub GraphQL response (see stats.graphql) into the numbers on the cards.
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PERSONALITY = ['Sunday Shipper', 'Monday Mover', 'Tuesday Tinkerer', 'Midweek Maker', 'Thursday Thinker', 'Friday Finisher', 'Saturday Builder'];
const MARKUP = new Set(['HTML', 'CSS', 'Makefile', 'Shell']);

export function longestStreak(counts) {
  let best = 0, run = 0;
  for (const n of counts) { run = n ? run + 1 : 0; best = Math.max(best, run); }
  return best;
}

// The 12 calendar months ending with the month of `lastDate`, empty ones included.
export function monthlyTotals(days, lastDate) {
  const [year, month] = lastDate.split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const key = new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 7);
    const count = days.filter(d => d.date.startsWith(key)).reduce((sum, d) => sum + d.contributionCount, 0);
    return { key, letter: MONTHS[Number(key.slice(5)) - 1][0], count };
  });
}

export function summarise(response) {
  const user = response.data.viewer;
  const c = user.contributionsCollection;
  const weeks = c.contributionCalendar.weeks.map(w => w.contributionDays);
  const days = weeks.flat();
  const total = c.contributionCalendar.totalContributions;
  const lastDate = days.at(-1).date;
  const weekdays = Array(7).fill(0);
  for (const d of days) weekdays[d.weekday] += d.contributionCount;
  const sum = weekdays.reduce((a, b) => a + b, 0);
  if (sum !== total) throw new Error(`calendar days add up to ${sum}, but GitHub's total is ${total}`);

  const busiest = total ? weekdays.indexOf(Math.max(...weekdays)) : -1;
  const [year, month, day] = lastDate.split('-').map(Number);
  const [joinedYear, joinedMonth] = user.createdAt.split('-').map(Number);
  const languages = {};
  for (const repo of user.repositories.nodes)
    for (const { size, node } of repo.languages.edges)
      if (!MARKUP.has(node.name)) languages[node.name] = (languages[node.name] ?? 0) + size;

  return {
    login: user.login,
    since: `${MONTHS[joinedMonth - 1]} ${joinedYear}`,
    joined: user.createdAt.slice(0, 10),
    asOf: `${day} ${MONTHS[month - 1].slice(0, 3)} ${year}`,
    total,
    // The calendar holds one year, so its total is "all time" only for an account younger than that.
    period: user.createdAt.slice(0, 10) >= days[0].date ? 'all time' : 'last 12 months',
    months: monthlyTotals(days, lastDate),
    days: days.map(d => ({ date: d.date, count: d.contributionCount })),
    weeks: weeks.map(w => w.map(d => ({ weekday: d.weekday, count: d.contributionCount }))),
    weekdays,
    busiest,
    busiestShare: total ? Math.round((weekdays[busiest] / total) * 100) : 0,
    personality: total ? PERSONALITY[busiest] : 'Fresh Start',
    streak: longestStreak(days.map(d => d.contributionCount)),
    commits: c.totalCommitContributions,
    pullRequests: c.totalPullRequestContributions,
    issues: c.totalIssueContributions,
    stars: user.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0),
    followers: user.followers.totalCount,
    repos: user.repositories.totalCount,
    languages: Object.entries(languages).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name),
  };
}
