// Rebuilds every card in assets/ and the alt text in README.md.
//   TZ=UTC gh api graphql -F query=@scripts/stats.graphql > scripts/stats.json
//   node scripts/build.mjs [stats.json]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ABOUT_PEOPLE, contributions, hero, PEOPLE, people, project, PROJECTS, streak, wideProject } from './cards.mjs';
import { summarise, WEEKDAYS } from './stats.mjs';
import { escape } from './svg.mjs';

const here = path => new URL(path, import.meta.url);
const s = summarise(JSON.parse(readFileSync(process.argv[2] ?? here('stats.json'), 'utf8')));
const faces = PEOPLE.map(login => readFileSync(here(`faces/${login}.webp`)));
const assets = {
  'hero-night.svg': hero(s),
  'hero-day.svg': hero(s, { day: true }),
  'hero-mobile.svg': hero(s, { mobile: true }),
  'contributions.svg': contributions(s),
  'streak.svg': streak(s),
  'people.svg': people(faces),
  'people-mobile.svg': people(faces, { mobile: true }),
};
for (const [i, p] of PROJECTS.entries()) {
  const shot = readFileSync(here(`shots/${p.slug}.webp`));
  if (i) assets[`${p.slug}.svg`] = project(p, shot);
  else Object.assign(assets, { [`${p.slug}.svg`]: wideProject(p, shot), [`${p.slug}-mobile.svg`]: project(p, shot) });
}
mkdirSync(here('../assets/'), { recursive: true });
for (const [file, svg] of Object.entries(assets)) writeFileSync(here(`../assets/${file}`), svg);

const alt = {
  'hero-night.svg': `Waazy. I turn hard ideas into simple apps. Satellites, forests and government schemes. ${s.repos} public repos.`,
  'contributions.svg': `${s.total} contributions, ${s.period}: ${s.commits} commits, ${s.pullRequests} pull requests, ${s.issues} issues, ${s.stars} stars earned, ${s.followers} followers, ${s.repos} public repos. As of ${s.asOf}.`,
  'people.svg': `Built with. ${ABOUT_PEOPLE} ${PEOPLE.join(', ')}.`,
  'streak.svg': `Longest streak in the last 12 months: ${s.streak} days in a row. ${s.personality}. ${s.total ? `${s.busiestShare}% of contributions land on ${WEEKDAYS[s.busiest]}s. ` : ''}By weekday: ${s.weekdays.map((n, i) => `${WEEKDAYS[i].slice(0, 3)} ${n}`).join(', ')}. As of ${s.asOf}.`,
};
let readme = readFileSync(here('../README.md'), 'utf8');
for (const [file, value] of Object.entries(alt)) {
  const tag = new RegExp(`(<img src="assets/${file.replace('.', '\\.')}"[^>]*? alt=")[^"]*`);
  if (!tag.test(readme)) throw new Error(`README.md has no <img> for assets/${file}`);
  readme = readme.replace(tag, (_, start) => start + escape(value));
}
writeFileSync(here('../README.md'), readme);
