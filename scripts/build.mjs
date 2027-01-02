// Rebuilds the pictures in assets/ and the alt text in README.md. To refresh the numbers by hand first:
//   TZ=UTC gh api graphql -F query=@scripts/stats.graphql > new.json
//   node scripts/refresh.mjs new.json     (checks it; to accept a real drop, copy new.json over scripts/stats.json instead)
//   node scripts/build.mjs [stats.json]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { alt, assets } from './cards.mjs';
import { summarise } from './stats.mjs';
import { escape } from './svg.mjs';

const here = path => new URL(path, import.meta.url);
const s = summarise(JSON.parse(readFileSync(process.argv[2] ?? here('stats.json'), 'utf8')));
mkdirSync(here('../assets/'), { recursive: true });
for (const [file, svg] of Object.entries(assets(s))) writeFileSync(here(`../assets/${file}`), svg);

const readme = readFileSync(here('../README.md'), 'utf8');
const tag = /(<img src="assets\/ring-light\.svg"[^>]*? alt=")[^"]*/;
if (!tag.test(readme)) throw new Error('README.md has no <img> for assets/ring-light.svg');
writeFileSync(here('../README.md'), readme.replace(tag, (_, start) => start + escape(alt(s))));
