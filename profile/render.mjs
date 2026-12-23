// Draws every card twice (light and dark) into profile/cards/ and writes README.md.
// Everything personal lives in config.json; numbers come from data/github.json (see fetch.mjs).
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const here = new URL('./', import.meta.url);
// Cards that share a row fill it exactly: the SVGs touch and the gap between the cards is drawn inside them.
const FULL = 1280, GAP = 10, share = n => (FULL - GAP * (n - 1)) / n, HALF = share(2), QUARTER = share(4);

// ---------- small helpers ----------
const num = n => String(Math.round(n * 100) / 100);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
const random = seed => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const luminance = hex => rgb(hex).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// Every colour is built from the five square tones and the four card colours in config.json.
function makeTheme(mode, c, loop) {
  const [empty, l1, l2, accent, l4] = c.squares, dark = mode === 'dark';
  const ramp = [l1, l2, accent, l4];
  return {
    mode, dark, loop, ...c, empty, accent, levels: [empty, ...ramp],
    shades: Array.from({ length: 7 }, (_, i) => { const p = i / 6 * 3, k = Math.min(2, Math.floor(p)); return mix(ramp[k], ramp[k + 1], p - k); }),
    accentText: dark ? accent : l4,
    tile: mix(c.card, empty, 0.55),
    shine: dark ? '#FFE9DA' : '#FFD9BA',
    tower: [mix(accent, '#000000', 0.18), accent, mix(accent, '#FFFFFF', 0.36)],
    languages: dark ? [accent, '#FBF4EC', '#FFB98A', '#A1480E', '#8A7566', '#FFD9BD', '#5A2A0B'] : [accent, '#4A2410', '#FFB27A', '#B8430A', '#A3917F', '#FFD3AE', '#7A3A14'],
  };
}

// ---------- fonts: JetBrains Mono, cut down to the letters each card uses ----------
const fontFile = w => fs.readFile(new URL(`../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`, here));
const FONTS = { 400: await fontFile(400), 700: await fontFile(700) };
const fontCache = new Map();
async function fontFace(weight, letters) {
  const text = [...letters].sort().join(''), key = weight + text;
  if (!fontCache.has(key)) fontCache.set(key, (await subsetFont(FONTS[weight], text, { targetFormat: 'woff2' })).toString('base64'));
  return `@font-face{font-family:JBM;font-weight:${weight};src:url(data:font/woff2;base64,${fontCache.get(key)}) format("woff2")}`;
}

// ---------- a card: an SVG whose animations all share one loop ----------
// Each piece is drawn in its finished state. Its keyframes hide it at the start of the loop, show it at
// `at` seconds, keep it until the loop is almost over, then clear it. No animation = finished card.
const KINDS = {
  pop: { id: 'p', dur: 0.22, from: 'opacity:0;transform:scale(.1)', ease: 'ease-out', box: true },
  drop: { id: 'd', dur: 0.36, from: 'opacity:0;transform:translateY(-190px)', ease: 'cubic-bezier(.2,.7,.3,1)' },
  flip: { id: 'l', dur: 0.4, from: 'opacity:0;transform:scaleX(0)', ease: 'cubic-bezier(.3,.6,.4,1)', box: true },
  rise: { id: 'r', dur: 0.45, from: 'opacity:0;transform:translateY(12px)', ease: 'ease-out' },
  fade: { id: 'f', dur: 0.4, from: 'opacity:0;transform:none', ease: 'ease-out' },
};
class Card {
  constructor(theme, { width = FULL, height, title, description }) {
    Object.assign(this, { theme, width, height, loop: theme.loop, title, description, body: '', letters: { 400: new Set(), 700: new Set() }, rules: new Map(), built: 0 });
  }
  pct(t) { return num(Math.max(0, Math.min(100, t / this.loop * 100))) + '%'; }
  // class that makes a piece appear at a given moment
  entrance(kind, at) {
    const k = KINDS[kind], t = Math.round(at * 40) / 40, id = k.id + Math.round(t * 40);
    this.built = Math.max(this.built, t + k.dur); // when the last piece has finished appearing
    this.rule(id, `@keyframes ${id}{0%,${this.pct(t)}{${k.from};animation-timing-function:${k.ease}}${this.pct(t + k.dur)},${this.pct(this.loop - 0.75)}{opacity:1;transform:none}${this.pct(this.loop - 0.35)}{opacity:0;transform:none}100%{${k.from}}}.${id}{animation:${id} ${this.loop}s infinite${k.box ? ';transform-box:fill-box;transform-origin:center' : ''}}`);
    return id;
  }
  rule(id, css) { if (!this.rules.has(id)) this.rules.set(id, css); }
  add(svg) { this.body += svg; return this; }
  square(x, y, size, fill, cls = '', radius = size * 0.2, extra = '') { return `<rect${cls ? ` class="${cls}"` : ''} x="${num(x)}" y="${num(y)}" width="${num(size)}" height="${num(size)}" rx="${num(radius)}" fill="${fill}"${extra}/>`; }
  text(x, y, value, { size = 17, bold = false, fill = this.theme.text, anchor = '', cls = '' } = {}) {
    for (const ch of String(value)) this.letters[bold ? 700 : 400].add(ch);
    const c = [bold ? 'b' : '', cls].filter(Boolean).join(' ');
    return `<text${c ? ` class="${c}"` : ''} x="${num(x)}" y="${num(y)}" font-size="${num(size)}"${anchor ? ` text-anchor="${anchor}"` : ''} fill="${fill}">${esc(value)}</text>`;
  }
  heading(name, command = '') {
    this.add(this.square(36, 35.5, 13.5, this.theme.accent)).add(this.text(57.5, 49, name, { size: 18.6, bold: true }));
    if (command) this.add(this.text(57.5 + name.length * 11.16 + 13, 48.5, command, { size: 15.5, fill: this.theme.secondary }));
    return this;
  }
  sampleLabel() {
    const w = 112, x = this.width - 36 - w;
    return this.add(`<rect x="${x}" y="30" width="${w}" height="25" rx="12.5" fill="none" stroke="${this.theme.accentText}" stroke-dasharray="3 3"/>`).add(this.text(x + w / 2, 47.3, 'Sample data', { size: 14, fill: this.theme.accentText, anchor: 'middle' }));
  }
  async svg() {
    const { theme: t, width: w, height: h } = this;
    const faces = (await Promise.all([400, 700].filter(k => this.letters[k].size).map(k => fontFace(k, this.letters[k])))).join('');
    const { place, perRow } = this.slot ?? { place: 0, perRow: 1 }, full = FULL / perRow;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(-place * GAP / perRow)} 0 ${full} ${h}" width="${full}" height="${h}" role="img" aria-labelledby="t d"><title id="t">${esc(this.title)}</title><desc id="d">${esc(this.description)}</desc>`
      + `<style>${faces}text{font-family:JBM,ui-monospace,Consolas,monospace;font-variant-ligatures:none;white-space:pre}.b{font-weight:700}${[...this.rules.values()].join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`
      + `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="15" fill="${t.card}" stroke="${t.border}" stroke-width="1.5"/>${this.body}</svg>\n`;
  }
}

// ---------- logos: simple-icons, an SVG file next to config.json, or a simple line drawing ----------
const bySlug = new Map(Object.values(simpleIcons).filter(i => i?.slug).map(i => [i.slug, i]));
const LINES = {
  'line:database': { path: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>' },
  default: { path: '<path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18"/>' },
};
// Brand colour, moved away from the background only as far as needed to stay visible.
// Greys become the text colour; yellows move towards orange, because darker yellow looks green.
function visible(theme, color, background) {
  const c = rgb(color), yellow = c[0] > 200 && c[1] > 170 && c[2] < 90, enough = yellow ? 1.9 : 2.4;
  if (contrast(color, background) >= enough) return color;
  if (Math.max(...c) - Math.min(...c) < 40) return theme.text;
  for (let t = 0.05; t < 1; t += 0.05) { const m = mix(color, yellow ? theme.levels[4] : theme.text, t); if (contrast(m, background) >= enough) return m; }
  return theme.text;
}
const svgFiles = new Map(); // file name -> { viewBox, body }, with ids that cannot clash inside a card
async function loadSvg(file) {
  const id = slug(file) + '-', svg = await fs.readFile(new URL(file, here), 'utf8');
  svgFiles.set(file, { viewBox: /viewBox="([^"]+)"/.exec(svg)[1], body: svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>')).replace(/>\s+</g, '><').trim()
    .replace(/\bid="/g, `id="${id}`).replace(/url\(#/g, `url(#${id}`).replace(/href="#/g, `href="#${id}`) });
}
function logo(theme, name, x, y, size, background) {
  const own = svgFiles.get(name);
  // A one-colour file drawn with currentColor (like the OpenAI logo) takes the text colour, so it shows in light and dark.
  if (own) return `<svg x="${num(x)}" y="${num(y)}" width="${size}" height="${size}" viewBox="${own.viewBox}" color="${theme.text}">${own.body}</svg>`;
  const icon = bySlug.get(name), open = `<svg x="${num(x)}" y="${num(y)}" width="${size}" height="${size}" viewBox="0 0 24 24"`;
  if (icon) return `${open} fill="${visible(theme, '#' + icon.hex, background)}"><path d="${icon.path}"/></svg>`;
  const line = LINES[name] ?? LINES.default;
  return `${open} fill="none" stroke="${visible(theme, line.color ?? theme.accent, background)}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${line.path}</svg>`;
}

// ---------- 5x7 pixel letters ----------
const GLYPHS = Object.fromEntries(`A 01110 10001 10001 11111 10001 10001 10001|B 11110 10001 10001 11110 10001 10001 11110|C 01111 10000 10000 10000 10000 10000 01111|D 11110 10001 10001 10001 10001 10001 11110|E 11111 10000 10000 11110 10000 10000 11111|F 11111 10000 10000 11110 10000 10000 10000|G 01111 10000 10000 10011 10001 10001 01111|H 10001 10001 10001 11111 10001 10001 10001|I 01110 00100 00100 00100 00100 00100 01110|J 00111 00010 00010 00010 00010 10010 01100|K 10001 10010 10100 11000 10100 10010 10001|L 10000 10000 10000 10000 10000 10000 11111|M 10001 11011 10101 10101 10001 10001 10001|N 10001 11001 10101 10011 10001 10001 10001|O 01110 10001 10001 10001 10001 10001 01110|P 11110 10001 10001 11110 10000 10000 10000|Q 01110 10001 10001 10001 10101 10010 01101|R 11110 10001 10001 11110 10100 10010 10001|S 01111 10000 10000 01110 00001 00001 11110|T 11111 00100 00100 00100 00100 00100 00100|U 10001 10001 10001 10001 10001 10001 01110|V 10001 10001 10001 10001 10001 01010 00100|W 10001 10001 10001 10101 10101 11011 10001|X 10001 10001 01010 00100 01010 10001 10001|Y 10001 10001 01010 00100 00100 00100 00100|Z 11111 00001 00010 00100 01000 10000 11111|0 01110 10001 10011 10101 11001 10001 01110|1 00100 01100 00100 00100 00100 00100 01110|2 01110 10001 00001 00110 01000 10000 11111|3 11110 00001 00001 01110 00001 00001 11110|4 00010 00110 01010 10010 11111 00010 00010|5 11111 10000 11110 00001 00001 10001 01110|6 01110 10000 11110 10001 10001 10001 01110|7 11111 00001 00010 00100 01000 01000 01000|8 01110 10001 10001 01110 10001 10001 01110|9 01110 10001 10001 01111 00001 00001 01110|- 00000 00000 00000 11111 00000 00000 00000|. 00000 00000 00000 00000 00000 00100 00100`
  .split('|').map(g => [g[0], g.slice(2).split(' ')]));
const BLANK = Array(7).fill('00000');

// ---------- picture -> 40x40 grid of 0 (background) to 7 ----------
// kind "photo": the background is whatever connects to the edges with the edge colour; shades follow the light.
// kind "logo": flat artwork, so shades follow how much of each square is covered, lit from the centre.
async function readPicture({ file, kind = 'photo', crop = null }) {
  const G = 40, Z = 10, S = G * Z;
  let image = sharp(fileURLToPath(new URL(file, here))).rotate();
  if (crop) image = image.extract(crop);
  const px = await image.flatten({ background: '#ffffff' }).resize(S, S, { fit: 'cover', kernel: 'cubic' }).toColourspace('srgb').removeAlpha().raw().toBuffer();
  const at = i => [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]], light = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
  const edge = []; for (let i = 0; i < S; i++) edge.push(i, i * S, i * S + S - 1);
  const median = c => edge.map(i => at(i)[c]).sort((a, b) => a - b)[edge.length >> 1], bg = [0, 1, 2].map(median);
  const distance = i => Math.hypot(...at(i).map((v, c) => v - bg[c]));
  const value = new Float64Array(G * G), cover = new Float64Array(G * G);
  const each = fn => { for (let i = 0; i < S * S; i++) fn(i, ((i / S / Z) | 0) * G + (((i % S) / Z) | 0)); };
  if (kind === 'logo') {
    let max = 1; each(i => { max = Math.max(max, distance(i)); });
    each((i, c) => { cover[c] += Math.min(1, distance(i) / max * 1.15) / (Z * Z); });
    return { G, level: () => Array.from(cover, (v, c) => {
      if (v < 0.42) return 0;
      const x = c % G / (G - 1), y = (c / G | 0) / (G - 1), lit = 1 - Math.abs(x - 0.5) * 0.9 - Math.abs(y - 0.5) * 0.9;
      return Math.max(1, Math.min(7, Math.round(3.2 + lit * 3.2 * Math.min(1, v * 1.2))));
    }) };
  }
  const empty = new Uint8Array(S * S), queue = edge.filter(i => distance(i) < 60); queue.forEach(i => { empty[i] = 1; });
  while (queue.length) { const i = queue.pop(), x = i % S; for (const n of [x ? i - 1 : -1, x < S - 1 ? i + 1 : -1, i - S, i + S]) if (n >= 0 && n < S * S && !empty[n] && distance(n) < 48) { empty[n] = 1; queue.push(n); } }
  each((i, c) => { if (!empty[i]) { cover[c]++; value[c] += light(at(i)); } });
  const seen = Array.from(value, (v, c) => v / (cover[c] || 1)).filter((_, c) => cover[c] > Z * Z / 2).sort((a, b) => a - b);
  const lo = seen[Math.floor(seen.length * 0.03)] ?? 0, hi = seen[Math.floor(seen.length * 0.97)] ?? 255;
  // squares go from pale to deep in light mode and from deep to bright in dark mode: flip, so light stays light
  return { G, level: dark => Array.from(value, (v, c) => { if (cover[c] <= Z * Z / 2) return 0; const b = Math.max(0, Math.min(1, (v / cover[c] - lo) / (hi - lo || 1))); return 1 + Math.round((dark ? b : 1 - b) * 6); }) };
}

// ---------- dates and streaks ----------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso, year = false) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}${year ? `, ${iso.slice(0, 4)}` : ''}`;
const range = s => s.length ? (s.length === 1 ? day(s.from) : `${day(s.from)} - ${day(s.to)}`) : '';
function streaks(calendar) {
  const none = { length: 0 }; let run = none, longest = none;
  calendar.forEach((d, i) => {
    if (d.count) { run = run.length ? { ...run, to: d.date, length: run.length + 1 } : { from: d.date, to: d.date, start: i, length: 1 }; if (run.length > longest.length) longest = run; }
    else if (i < calendar.length - 1) run = none; // today can still be empty without breaking the streak
  });
  return { current: run, longest };
}

// Made-up numbers, only used (and labelled) when nothing has been fetched yet.
function sampleData(username) {
  const rnd = random(21), today = new Date(), end = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()), start = end - (364 + new Date(end).getUTCDay()) * 864e5;
  const calendar = Array.from({ length: Math.round((end - start) / 864e5) + 1 }, (_, i) => {
    const streak = i >= 190 && i < 221, count = streak ? 3 + Math.floor(rnd() * 9) : rnd() < 0.42 - i / 2400 ? 0 : Math.floor(rnd() ** 2 * 12);
    return { date: new Date(start + i * 864e5).toISOString().slice(0, 10), count, level: count ? Math.min(4, 1 + Math.floor(count / 3)) : 0 };
  });
  return { sample: true, username, commits: 640, pullRequests: 38, issues: 12, stars: 85, repos: 9, followers: 24, calendar,
    languages: [['JavaScript', 46], ['TypeScript', 22], ['PHP', 14], ['Python', 10], ['HTML', 8]].map(([name, size]) => ({ name, size })) };
}

// ---------- the cards ----------
function header(theme, { config, picture }) {
  const card = new Card(theme, { height: 420, title: config.name, description: `${config.name}. ${config.role}. ${config.location}.` });
  const { G } = picture, level = picture.level(theme.dark), p = 8.5, s = 7.2, x0 = 40, y0 = 40;
  let empty = '', lit = '';
  for (let c = 0; c < G * G; c++) {
    const x = c % G, y = (c / G) | 0, sq = card.square(x0 + x * p, y0 + y * p, s, theme.shades[level[c] - 1] ?? theme.empty, level[c] ? card.entrance('pop', 0.15 + (x + y) / (2 * G - 2) * 1.15) : '', 1.6);
    if (level[c]) lit += sq; else empty += sq;
  }
  card.add(empty).add(lit);

  const rnd = random(5), cols = Math.max(49, config.name.length * 6 + 1), rows = 11, gx = 424, gp = 816 / cols, gs = gp * 0.86, gy = (420 - rows * gp - 96) / 2;
  const on = new Set(), pad = Math.floor((cols - (config.name.length * 6 - 1)) / 2);
  [...config.name.toUpperCase()].forEach((ch, n) => (GLYPHS[ch] ?? BLANK).forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') on.add(`${pad + n * 6 + x},${y + 2}`); })));
  const L = card.loop, from = 1.9, sweep = 1.5 / cols, shineAt = 3.75, shine = 0.75 / cols;
  for (let x = 0; x < cols; x++) {
    const a = from + x * sweep, b = shineAt + x * shine;
    card.rule('n' + x, `@keyframes n${x}{0%,${card.pct(a)}{fill:var(--c)}${card.pct(a + 0.2)},${card.pct(b)}{fill:${theme.accent}}${card.pct(b + 0.16)}{fill:${theme.shine}}${card.pct(b + 0.42)},${card.pct(L - 0.3)}{fill:${theme.accent}}100%{fill:var(--c)}}`);
    card.rule('e' + x, `@keyframes e${x}{0%,${card.pct(a)}{fill:var(--c)}${card.pct(a + 0.3)},${card.pct(L - 0.3)}{fill:${theme.empty}}100%{fill:var(--c)}}`);
    for (let y = 0; y < rows; y++) {
      const name = on.has(`${x},${y}`), tone = rnd() < 0.3 ? theme.empty : theme.levels[1 + Math.floor(rnd() * 4)], pop = card.entrance('pop', 0.15 + rnd() * 1.1);
      card.add(card.square(gx + x * gp, gy + y * gp, gs, name ? theme.accent : theme.empty, pop, gs * 0.2, ` style="--c:${tone};animation:${pop} ${L}s infinite,${name ? 'n' : 'e'}${x} ${L}s infinite"`));
    }
  }
  const ty = gy + rows * gp, tx = gx + pad * gp;
  card.add(`<g class="${card.entrance('rise', 2.7)}">${card.text(tx, ty + 44, config.role, { size: 28, bold: true })}</g>`);
  card.add(`<g class="${card.entrance('rise', 3)}">${card.square(tx, ty + 69, 14, theme.accent)}${card.text(tx + 26, ty + 82.5, config.location, { size: 21, fill: theme.secondary })}</g>`);
  return card;
}

function about(theme, { config }) {
  const list = config.about, y0 = 104, gap = 46, h = y0 + gap * (list.length - 1) + 48, size = 18, cw = size * 0.6, ref = '(HEAD -> main) ';
  const card = new Card(theme, { height: h, title: 'About', description: list.map(l => `${l.message} (${l.date})`).join('; ') }).heading('about', 'git log --graph');
  const step = 0.28, start = 0.3, length = gap * (list.length - 1);
  if (length) {
    card.rule('g', `@keyframes g{0%,${card.pct(start)}{transform:scaleY(0);opacity:1}${card.pct(start + step * (list.length - 1) + 0.15)},${card.pct(card.loop - 0.75)}{transform:none;opacity:1}${card.pct(card.loop - 0.35)}{transform:none;opacity:0}100%{transform:scaleY(0);opacity:0}}.g{transform-origin:54px ${y0}px;animation:g ${card.loop}s infinite}`);
    card.add(`<rect class="g" x="52.5" y="${y0 + 7}" width="3" height="${length - 7}" fill="${theme.accent}"/>`);
  }
  list.forEach(({ message, date }, i) => {
    const y = y0 + i * gap, hash = createHash('sha1').update(message).digest('hex').slice(0, 7), x = 88 + 8 * cw;
    const node = i === 0 ? `<rect x="47" y="${y - 7}" width="14" height="14" rx="3" fill="${theme.card}" stroke="${theme.accent}" stroke-width="3"/>` : card.square(45.8, y - 8.2, 16.4, theme.accent);
    card.add(`<g class="${card.entrance('rise', start + i * step)}">${node}${card.text(88, y + 6, hash, { size, fill: theme.secondary })}${i === 0 ? card.text(x, y + 6, ref.trim(), { size, bold: true, fill: theme.accentText }) : ''}`
      + `${card.text(x + (i === 0 ? ref.length * cw : 0), y + 6, message, { size, bold: true })}${card.text(FULL - 36, y + 6, date, { size: 16, fill: theme.secondary, anchor: 'end' })}</g>`);
  });
  return card;
}

function stack(theme, { config }) {
  const list = config.stack, cols = 8, gap = 14, x0 = 36, y0 = 78, tile = (FULL - 2 * x0 - gap * (cols - 1)) / cols, rows = Math.ceil(list.length / cols);
  const card = new Card(theme, { height: Math.round(y0 + rows * tile + (rows - 1) * gap + 36), title: 'Stack', description: list.map(s => s.name).join(', ') }).heading('stack', 'ls ~/stack');
  list.forEach(({ name, icon }, i) => {
    const x = x0 + i % cols * (tile + gap), y = y0 + ((i / cols) | 0) * (tile + gap);
    card.add(`<g class="${card.entrance('flip', 0.25 + i * Math.min(0.1, 2.4 / list.length))}"><rect x="${num(x)}" y="${num(y)}" width="${num(tile)}" height="${num(tile)}" rx="12" fill="${theme.tile}" stroke="${theme.border}" stroke-width="1.5"/>`
      + logo(theme, icon, x + tile / 2 - 26, y + 27, 52, theme.tile) + card.text(x + tile / 2, y + 110, name, { size: Math.min(16, (tile - 12) / (name.length * 0.6)), bold: true, anchor: 'middle' }) + '</g>');
  });
  return card;
}

function stats(theme, { data }) {
  const list = [['commits', data.commits], ['PRs', data.pullRequests], ['issues', data.issues], ['stars', data.stars], ['repos', data.repos]];
  const card = new Card(theme, { width: HALF, height: 384, title: 'Stats', description: statsText(data) }).heading('stats');
  const BLOCKS = 11, x0 = 62.5, step = 110.7, w = 65, pitch = 17.2, bh = 14.4, base = 323, max = Math.max(...list.map(l => l[1]), 10); // a full tower means 10 or more
  list.forEach(([label, value], c) => {
    const x = x0 + c * step, start = 0.2 + c * 0.15, blocks = value ? Math.max(1, Math.round(BLOCKS * Math.log(1 + value) / Math.log(1 + max))) : 0; // log scale
    for (let r = 0; r < blocks; r++) {
      const q = (r + 1) / blocks;
      card.add(`<rect class="${card.entrance('drop', start + r * 0.06)}" x="${num(x)}" y="${num(base - bh - r * pitch)}" width="${w}" height="${bh}" rx="2.8" fill="${theme.tower[q > 0.9 ? 2 : q > 0.5 ? 1 : 0]}"/>`);
    }
    card.add(card.text(x + w / 2, base - blocks * pitch - 9, value.toLocaleString('en-US'), { size: 20, bold: true, anchor: 'middle', fill: value ? theme.text : theme.secondary, cls: card.entrance('fade', start + blocks * 0.06 + 0.3) }));
    card.add(card.text(x + w / 2, 353, label, { size: 15.5, anchor: 'middle', fill: theme.secondary }));
  });
  return data.sample ? card.sampleLabel() : card;
}

// 100 squares shared out by size; anything past the sixth language, or under 1%, becomes "Other"
function languageShares(languages) {
  const total = languages.reduce((s, l) => s + l.size, 0); if (!total) return [];
  const all = languages.map(l => ({ name: l.name, percent: l.size / total * 100 })), main = all.filter((l, i) => i < 6 && (l.percent >= 1 || i === 0)), rest = 100 - main.reduce((s, l) => s + l.percent, 0);
  if (rest >= 0.05) main.push({ name: 'Other', percent: rest });
  main.forEach(l => { l.squares = Math.floor(l.percent); });
  const order = [...main].sort((a, b) => (b.percent % 1) - (a.percent % 1));
  for (let left = 100 - main.reduce((s, l) => s + l.squares, 0), i = 0; left > 0; left--, i++) order[i % order.length].squares++;
  return main;
}
function languages(theme, { data }) {
  const shares = languageShares(data.languages), card = new Card(theme, { width: HALF, height: 384, title: 'Languages', description: languagesText(data) }).heading('languages');
  const x0 = 45, y0 = 93, p = 25.2, s = 23, owner = shares.flatMap((l, i) => Array(l.squares).fill(i));
  for (let i = 0; i < 100; i++) card.add(card.square(x0 + i % 10 * p, y0 + ((i / 10) | 0) * p, s, shares.length ? theme.languages[owner[i]] : theme.empty, card.entrance('pop', 0.2 + i * 0.017), 3.6));
  shares.forEach((l, i) => {
    const y = 104 + i * 38;
    card.add(`<g class="${card.entrance('fade', 0.45 + i * 0.14)}">${card.square(343, y - 6.8, 13.5, theme.languages[i])}${card.text(368, y + 6, l.name, { size: 16.5, bold: true })}${card.text(HALF - 36, y + 5.5, l.percent.toFixed(1) + '%', { size: 15, fill: theme.secondary, anchor: 'end' })}</g>`);
  });
  if (!shares.length) card.add(card.text(343, 110, 'No public code yet', { size: 16.5, bold: true, cls: card.entrance('fade', 0.45) }));
  return data.sample ? card.sampleLabel() : card;
}

function streak(theme, { data }) {
  const { calendar } = data, { current, longest } = streaks(calendar), total = calendar.reduce((s, d) => s + d.count, 0);
  const card = new Card(theme, { height: 318, title: 'Streak', description: streakText(data) }).heading('streak');
  // Days are 15.2 wide with a 4.5 gap: 10 px squares and 3 px gaps at GitHub's README width, like GitHub's own graph.
  // The day labels and the calendar are centred in the card; the numbers line up under the calendar.
  const p = 19.7, s = 15.2, y0 = 92, first = new Date(calendar[0].date + 'T00:00Z').getUTCDay(), spot = i => [Math.floor((i + first) / 7), (i + first) % 7];
  const weeks = spot(calendar.length - 1)[0] + 1, x0 = (FULL - (44 + weeks * p - (p - s))) / 2 + 44;
  ['Mon', 'Wed', 'Fri'].forEach((d, i) => card.add(card.text(x0 - 44, y0 + (i * 2 + 1) * p + s / 2 + 5, d, { size: 14, fill: theme.secondary })));
  let month = calendar[0].date.slice(5, 7), glow = '';
  const pace = Math.min(0.06, 1.8 / (longest.length || 1));
  calendar.forEach((d, i) => {
    const [c, r] = spot(i), x = x0 + c * p, y = y0 + r * p;
    card.add(card.square(x, y, s, theme.levels[d.level], card.entrance('pop', 0.2 + c * 0.0185), 3));
    if (r === 0 && d.date.slice(5, 7) !== month) { month = d.date.slice(5, 7); if (c < 52) card.add(card.text(x, y0 - 10, MONTHS[+month - 1], { size: 14, fill: theme.secondary })); }
    if (longest.length && i >= longest.start && i < longest.start + longest.length) glow += card.square(x, y, s, theme.accent, card.entrance('fade', 1.7 + (i - longest.start) * pace), 3, ` stroke="${theme.dark ? theme.shine : theme.levels[4]}" stroke-width="2"`);
  });
  card.add(glow);
  const ends = `${day(calendar[0].date, true)} - ${day(calendar.at(-1).date, true)}`;
  [[total.toLocaleString('en-US'), total === 1 ? 'contribution' : 'contributions', ends, theme.accentText], [plural(current.length, 'day'), 'current streak', range(current), theme.text], [plural(longest.length, 'day'), 'longest streak', range(longest), theme.text]].forEach(([value, label, when, fill], i) => {
    const x = x0 + i * 400, y = 262;
    card.add(`<g class="${card.entrance('fade', 1.1 + i * 0.16)}">${card.text(x, y, value, { size: 25, bold: true, fill })}${card.text(x + value.length * 15 + 11, y, label, { size: 16, bold: true, fill: theme.secondary })}${when ? card.text(x, y + 24, when, { size: 14.5, fill: theme.secondary }) : ''}</g>`);
  });
  return data.sample ? card.sampleLabel() : card;
}

const projectsHeading = (theme, { config }) => new Card(theme, { height: 84, title: 'Projects', description: plural(config.projects.length, 'project') }).heading('projects', 'gh repo list');

function wrapWords(text, max, lines) {
  const out = ['']; for (const w of text.split(' ')) { if ((out.at(-1) + ' ' + w).trim().length <= max) out[out.length - 1] = (out.at(-1) + ' ' + w).trim(); else out.push(w); }
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].slice(0, max - 3).trimEnd() + '...'; }
  return out;
}
const REPO = 'M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z';
// for a project whose card opens its own site instead of the repository
const SITE = 'M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM5.78 8.75a9.64 9.64 0 0 0 1.363 4.177c.255.426.542.832.857 1.215.245-.296.551-.705.857-1.215A9.64 9.64 0 0 0 10.22 8.75Zm4.44-1.5a9.64 9.64 0 0 0-1.363-4.177c-.307-.51-.612-.919-.857-1.215a9.927 9.927 0 0 0-.857 1.215A9.64 9.64 0 0 0 5.78 7.25Zm-5.944 1.5H1.543a6.507 6.507 0 0 0 4.666 5.5c-.123-.181-.24-.365-.352-.552-.715-1.192-1.437-2.874-1.581-4.948Zm-2.733-1.5h2.733c.144-2.074.866-3.756 1.58-4.948.12-.197.237-.381.353-.552a6.507 6.507 0 0 0-4.666 5.5Zm10.181 1.5c-.144 2.074-.866 3.756-1.58 4.948-.12.197-.237.381-.353.552a6.507 6.507 0 0 0 4.666-5.5Zm2.733-1.5a6.507 6.507 0 0 0-4.666-5.5c.123.181.24.365.353.552.714 1.192 1.436 2.874 1.58 4.948Z';
const project = item => theme => {
  const card = new Card(theme, { width: HALF, height: 212, title: item.name, description: item.description }), size = Math.min(20.5, 440 / (item.name.length * 0.6));
  card.add(`<g class="${card.entrance('rise', 0.2)}"><svg x="35" y="32" width="20" height="20" viewBox="0 0 16 16"><path d="${item.link.startsWith('https://github.com/') ? REPO : SITE}" fill="${theme.secondary}"/></svg>${card.text(63, 50, item.name, { size, bold: true, fill: theme.accentText })}</g>`);
  // Four squares pop in from the palest to the deepest shade. Half a second after the whole card has finished building,
  // the shades start to flow from left to right: every 0.75 s each square glides to the shade of the square on its left.
  const shades = theme.levels.slice(1);
  shades.forEach((c, i) => { const pop = card.entrance('pop', 0.3 + i * 0.16); card.add(card.square(HALF - 36 - (4 - i) * 15 + 3, 37, 12, c, pop, 2.4, ` style="animation:${pop} ${card.loop}s infinite,q${i} ${card.loop}s ease-in-out infinite"`)); });
  wrapWords(item.description, 58, 2).forEach((line, i) => card.add(card.text(36, 94 + i * 25, line, { size: 16, cls: card.entrance('rise', 0.45 + i * 0.14) })));
  card.add(`<g class="${card.entrance('fade', 0.85)}"><circle cx="43" cy="170" r="6.5" fill="${theme.accent}"/>${card.text(57, 175.2, item.language, { size: 15, bold: true })}</g>`);
  let x = 57 + item.language.length * 9 + 18;
  item.tags.forEach((tag, i) => { const w = tag.length * 8.4 + 18; card.add(`<g class="${card.entrance('pop', 1 + i * 0.14)}"><rect x="${num(x)}" y="157" width="${num(w)}" height="26" rx="5" fill="${theme.tile}" stroke="${theme.border}" stroke-width="1.5"/>${card.text(x + 9, 175, tag, { size: 14, fill: theme.secondary })}</g>`); x += w + 9; });
  const flow = card.built + 0.5, step = 0.75, n = shades.length;
  shades.forEach((c, i) => {
    let frames = `0%,${card.pct(flow)}{fill:${c}}`;
    for (let k = 1; flow + k * step <= card.loop - 0.35; k++) frames += `${card.pct(flow + k * step)}{fill:${shades[((i - k) % n + n) % n]}}`;
    card.rule('q' + i, `@keyframes q${i}{${frames}100%{fill:${c}}}`);
  });
  return card;
};

const link = item => theme => {
  const card = new Card(theme, { width: QUARTER, height: 92, title: item.name, description: `${item.name}: ${item.handle}` }), n = 21;
  card.add(`<g class="${card.entrance('flip', 0.2)}">${logo(theme, item.icon, 22, 25, 34, theme.card)}</g>`);
  card.add(`<g class="${card.entrance('rise', 0.35)}">${card.text(74, 37, item.name, { size: 19, bold: true })}${card.text(74, 58, item.handle, { size: 15.5, fill: theme.secondary })}</g>`);
  // The row of squares builds up, then half a second after the card is built its shades flow from left to right, like the
  // project squares but faster: one square about every 0.2 s. One turn of colours repeats a whole number of times in each
  // loop, so it is back at the start every time the card rebuilds; a still copy on top hides the movement until then.
  const colours = Array.from({ length: n }, (_, i) => theme.shades[Math.floor(i / n * 7)]), pops = colours.map((_, i) => card.entrance('pop', 0.6 + i * 0.05));
  const start = card.built + 0.5, turn = +(card.loop / Math.max(1, Math.round(card.loop / (n * 0.2)))).toFixed(4);
  card.rule('ls', `@keyframes ls{0%,${card.pct(start)}{opacity:0}${card.pct(start + 0.02)},100%{opacity:1}}.ls{animation:ls ${card.loop}s infinite}`);
  card.rule('lh', `@keyframes lh{0%,${card.pct(start)}{opacity:1}${card.pct(start + 0.02)},100%{opacity:0}}.lh{animation:lh ${card.loop}s infinite}`);
  let moving = '', still = '';
  colours.forEach((c, i) => {
    const x = 74 + i * 10, stops = colours.map((_, k) => `${num(k / n * 100)}%{fill:${colours[((i - k) % n + n) % n]}}`).join('');
    card.rule('m' + i, `@keyframes m${i}{${stops}100%{fill:${c}}}`);
    moving += card.square(x, 69, 7.6, c, pops[i], 1.6, ` style="animation:${pops[i]} ${card.loop}s infinite,m${i} ${turn}s ease-in-out ${num(start)}s infinite"`);
    still += card.square(x, 69, 7.6, c, pops[i], 1.6);
  });
  card.add(`<g class="ls">${moving}</g><g class="lh">${still}</g>`);
  return card;
};

function footer(theme) {
  const card = new Card(theme, { height: 138, title: 'git push origin main', description: 'Everything up-to-date' }), n = 64, p = (FULL - 72) / n;
  card.add(card.text(36, 48, '$', { size: 18.6, bold: true, fill: theme.accentText })).add(card.text(59, 48, 'git push origin main', { size: 18.6, bold: true }));
  for (let i = 0; i < n; i++) {
    const x = 36 + i * p;
    card.add(card.square(x, 66, p * 0.86, theme.empty)).add(card.square(x, 66, p * 0.86, theme.accent, card.entrance('pop', 0.3 + i * 0.03)));
  }
  return card.add(card.text(36, 115, 'Everything up-to-date', { size: 16.5, fill: theme.secondary, cls: card.entrance('fade', 2.5) }));
}

// ---------- alt texts ----------
const label = data => data.sample ? ' (sample data)' : '';
const statsText = d => `${plural(d.commits, 'commit')}, ${plural(d.pullRequests, 'pull request')}, ${plural(d.issues, 'issue')}, ${plural(d.stars, 'star')}, ${plural(d.repos, 'public repo')}${label(d)}`;
const languagesText = d => (languageShares(d.languages).map(l => `${l.name} ${l.percent.toFixed(1)}%`).join(', ') || 'No public code yet') + label(d);
const streakText = d => { const s = streaks(d.calendar), f = x => plural(x.length, 'day') + (x.length ? ` (${range(x)})` : ''); return `${plural(d.calendar.reduce((t, c) => t + c.count, 0), 'contribution')} in the last year, current streak ${f(s.current)}, longest streak ${f(s.longest)}${label(d)}`; };

// ---------- everything together ----------
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Returns { files: Map(name -> svg), readme, sample }. Pass { sample: true } to force the labelled sample data.
export async function renderAll({ sample = false } = {}) {
  const config = JSON.parse(await fs.readFile(new URL('config.json', here), 'utf8'));
  const saved = sample ? null : await fs.readFile(new URL('data/github.json', here), 'utf8').then(JSON.parse, () => null);
  for (const { icon } of [...config.stack, ...config.links]) if (icon.endsWith('.svg')) await loadSvg(icon);
  const context = { config, data: saved ?? sampleData(config.username), picture: await readPicture(config.photo) }, { data } = context;
  const rows = [
    [{ file: 'header', draw: header, width: '100%', alt: `${config.name}. ${config.role}. ${config.location}` }],
    [{ file: 'about', draw: about, width: '100%', alt: `About: ${config.about.map(a => `${a.message} (${a.date})`).join('; ')}` }],
    [{ file: 'stack', draw: stack, width: '100%', alt: `Stack: ${config.stack.map(s => s.name).join(', ')}` }],
    [{ file: 'stats', draw: stats, slot: { place: 0, perRow: 2 }, width: '50%', alt: `Stats: ${statsText(data)}` }, { file: 'languages', draw: languages, slot: { place: 1, perRow: 2 }, width: '50%', alt: `Languages: ${languagesText(data)}` }],
    [{ file: 'streak', draw: streak, width: '100%', alt: `Streak: ${streakText(data)}` }],
    [{ file: 'projects', draw: projectsHeading, width: '100%', alt: 'Projects' }],
  ];
  const projects = config.projects.map((p, i) => ({ file: `project-${i + 1}-${slug(p.name)}`, draw: project(p), slot: { place: i % 2, perRow: 2 }, width: '50%', alt: `${p.name}: ${p.description} ${p.language}, ${p.tags.join(', ')}`, href: p.link }));
  for (let i = 0; i < projects.length; i += 2) rows.push(projects.slice(i, i + 2));
  const links = config.links.map((l, i) => ({ file: `link-${slug(l.name)}`, draw: link(l), slot: { place: i % 4, perRow: 4 }, width: '25%', alt: `${l.name}: ${l.handle}`, href: l.url }));
  for (let i = 0; i < links.length; i += 4) rows.push(links.slice(i, i + 4));
  rows.push([{ file: 'footer', draw: footer, width: '100%', alt: 'git push origin main: everything up-to-date' }]);

  const files = new Map();
  for (const mode of ['light', 'dark']) {
    const theme = makeTheme(mode, config.colors[mode], config.loopSeconds ?? 25);
    for (const { file, draw, slot } of rows.flat()) files.set(`${file}-${mode}.svg`, await Object.assign(draw(theme, context), { slot }).svg());
  }
  const picture = c => {
    const img = `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${c.file}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${c.file}-light.svg"><img src="./profile/cards/${c.file}-light.svg" width="${c.width}" alt="${esc(c.alt)}"></picture>`;
    return c.href ? `<a href="${esc(c.href)}">${img}</a>` : img;
  };
  // cards sharing a row touch (a space in between would push the last one down); an incomplete row stays on the left
  const readme = '<!-- Written by profile/render.mjs. Edit profile/config.json instead. -->\n' + rows.map(r => `<div${r[0].slot ? '' : ' align="center"'}>\n${r.map(picture).join(r[0].slot ? '' : '\n')}\n</div>`).join('\n') + '\n';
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
