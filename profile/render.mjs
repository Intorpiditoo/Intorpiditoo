// Draws every poster into profile/cards/, light and dark, for computers and for phones, and writes README.md.
// Everything personal lives in config.json; numbers come from data/github.json (see fetch.mjs).
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { esc, loadLogos, random, range, slug } from './posters/card.mjs';
import { flyer, tab, torn } from './posters/flyer.mjs';
import { header } from './posters/header.mjs';
import { COMPUTER, NARROW, PHONE, inks } from './posters/kit.mjs';
import { languages } from './posters/languages.mjs';
import { news } from './posters/news.mjs';
import { numbers } from './posters/numbers.mjs';
import { arrange, project } from './posters/projects.mjs';
import { stack } from './posters/stack.mjs';

const here = new URL('./', import.meta.url);

// Every row of the README, in order. The posters of a row share its width, and the ones that do not fit go below.
function wall({ projects, links }) {
  const posters = projects.map((p, i) => ({ name: `project-${slug(p.name)}`, link: p.link, width: p.wide ? 100 : 100 / COMPUTER.cols, narrow: p.wide ? 100 : 100 / PHONE.cols, draw: project(i) }));
  const count = links.length + 1, tabs = links.map((l, i) => ({ name: `link-${slug(l.name)}`, link: l.url, width: 100 / count, draw: tab(l, i, count) }));
  tabs.splice(count >> 1, 0, { name: 'link-taken', width: 100 / count, draw: torn(count), silent: true });
  return [
    [{ name: 'header', draw: header }],
    [{ name: 'news', draw: news }],
    posters,
    [{ name: 'stack', draw: stack }],
    [{ name: 'numbers', draw: numbers }],
    [{ name: 'languages', draw: languages }],
    [{ name: 'flyer', draw: flyer }],
    tabs,
  ];
}

// Made-up numbers, only used (and labelled) when nothing has been fetched yet.
function sampleData() {
  const rnd = random(21), today = Date.now();
  return {
    sample: true, commits: 640, pullRequests: 38, repos: 9, stars: 85,
    calendar: range(30, i => ({ date: new Date(today - (29 - i) * 864e5).toISOString().slice(0, 10), count: Math.floor(rnd() ** 2 * 12) })),
    languages: [['JavaScript', 46], ['TypeScript', 22], ['PHP', 14], ['Python', 10], ['HTML', 8]].map(([name, size]) => ({ name, size })),
  };
}

// Returns { files: Map(name -> svg), readme, sample }. Pass { sample: true } to force the labelled sample data, or your own { data }.
export async function renderAll({ sample = false, data } = {}) {
  const config = JSON.parse(await fs.readFile(new URL('config.json', here), 'utf8'));
  if (!data && !sample) data = await fs.readFile(new URL('data/github.json', here), 'utf8').then(JSON.parse, () => null);
  data ??= sampleData();
  config.projects = await arrange(config.projects);
  const rows = wall(config), files = new Map(), alt = new Map();
  await loadLogos([...config.stack, ...config.links]);
  for (const format of [COMPUTER, PHONE]) {
    const context = { config, data, ...format };
    for (const mode of ['light', 'dark']) await Promise.all(rows.flat().map(async ({ name, draw, silent }) => {
      const card = await draw(inks(mode), context);
      files.set(`${name}${format.suffix}-${mode}.svg`, await card.svg());
      alt.set(name, silent ? '' : `${card.title}: ${card.desc}`);
    }));
  }
  // For readers with a fixed theme GitHub replaces every condition that contains "prefers-color-scheme: dark", whatever else it asks for.
  // The ones for phones do without that space, or they would be shown on computers too.
  const picture = ({ name, link, width = 100, narrow = width }) => {
    const file = end => `./profile/cards/${name}${end}.svg`, share = part => ` width="${Math.floor(part * 1000) / 1000}%"`;
    const source = mode => `<source media="(prefers-color-scheme: ${mode})" srcset="${file('-' + mode)}">`;
    const phone = mode => `<source media="${NARROW.map(size => `${size} and (prefers-color-scheme:${mode})`).join(', ')}" srcset="${file(`${PHONE.suffix}-${mode}`)}"${narrow === width ? '' : share(narrow)}>`;
    const img = `<picture>${phone('dark')}${phone('light')}${source('dark')}${source('light')}<img src="${file('-light')}"${share(width)} align="top" alt="${esc(alt.get(name))}"></picture>`;
    return link ? `<a href="${esc(link)}">${img}</a>` : img;
  };
  // The posters of a row touch: a space in between would push the last one down.
  const readme = '<!-- Written by profile/render.mjs. Edit profile/config.json instead. -->\n'
    + rows.filter(row => row.length).map(row => `<div>\n${row.map(picture).join('')}\n</div>\n`).join('');
  return { files, readme, sample: !!data.sample };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { files, readme, sample } = await renderAll(), dir = new URL('cards/', here);
  await fs.mkdir(dir, { recursive: true });
  for (const old of await fs.readdir(dir)) if (old.endsWith('.svg') && !files.has(old)) await fs.rm(new URL(old, dir));
  for (const [name, svg] of files) await fs.writeFile(new URL(name, dir), svg);
  await fs.writeFile(new URL('../README.md', here), readme);
  console.log(`${files.size} cards and README.md written${sample ? ' with SAMPLE data (no profile/data/github.json)' : ''}.`);
}
