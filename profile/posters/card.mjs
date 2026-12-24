// What every poster is drawn with: small helpers, fonts, the animated SVG card, the logos and the photo.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import fontverter from 'fontverter';
import * as hb from 'harfbuzzjs';
import * as simpleIcons from 'simple-icons';

const profile = new URL('../', import.meta.url);
export const W = 846; // the width of a README on GitHub: one unit is one pixel on a computer

// ---------- small helpers ----------
export const num = n => String(Math.round(n * 100) / 100);
export const n1 = n => String(Math.round(n * 10) / 10);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const range = (n, fn = i => i) => Array.from({ length: n }, (_, i) => fn(i));
export const sum = list => list.reduce((a, b) => a + b, 0);
export const polar = (angle, r) => `${n1(r * Math.cos(angle))} ${n1(r * Math.sin(angle))}`;
export const random = seed => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const many = (n, word) => word + (n === 1 ? '' : 's');

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const luminance = hex => sum(rgb(hex).map((v, i) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i]));
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ---------- fonts ----------
// Big words are drawn as outlines. Small ones stay text, with the font cut down to the letters each card uses.
const ARCHIVO = '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2';
const INSTRUMENT = '@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2';
const MONO = weight => `@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`;
const FONTS = {
  poster: [ARCHIVO, { wdth: 62, wght: 800 }],
  wide: [ARCHIVO, { wdth: 100, wght: 800 }],
  sans: [INSTRUMENT, { wght: 450 }],
  sansBold: [INSTRUMENT, { wght: 640 }],
  mono: [MONO(400)],
  monoBold: [MONO(700)],
};
export const font = name => load(...FONTS[name]);
export const archivo = wdth => load(ARCHIVO, { wdth, wght: 800 }); // from 62, the narrowest, to 125

const loaded = new Map(), faces = new Map();
function load(file, axes) {
  const key = file + JSON.stringify(axes ?? '');
  if (!loaded.has(key)) loaded.set(key, open(file, axes));
  return loaded.get(key);
}
async function open(file, axes) {
  const data = await fs.readFile(new URL('../node_modules/' + file, profile)), sfnt = await fontverter.convert(data, 'sfnt');
  const face = new hb.Face(new hb.Blob(sfnt.buffer.slice(sfnt.byteOffset, sfnt.byteOffset + sfnt.length))), shaper = new hb.Font(face);
  if (axes) shaper.setVariations(Object.entries(axes).map(([tag, value]) => new hb.Variation(tag, value)));
  const shape = text => {
    const buffer = new hb.Buffer(); buffer.addText(String(text)); buffer.guessSegmentProperties(); hb.shape(shaper, buffer);
    const at = buffer.getGlyphPositions(); return buffer.getGlyphInfos().map((g, i) => ({ id: g.codepoint, ...at[i] }));
  };
  return {
    data, axes,
    width: (text, size, tracking = 0) => sum(shape(text).map(g => g.xAdvance)) / face.upem * size + tracking * String(text).length,
    // the outline of each letter, already in its place on a baseline at y = 0
    letters(text, size, tracking = 0) {
      const k = size / face.upem; let x = 0;
      return shape(text).map(g => {
        const letter = { x: x * k, width: g.xAdvance * k, d: place(shaper.glyphToPath(g.id), k, (x + g.xOffset) * k) };
        x += g.xAdvance + tracking / k;
        return letter;
      });
    },
  };
}
// glyph outlines come with y pointing up
const place = (d, k, dx) => d.replace(/([MLQCZ])([^MLQCZ]*)/g,
  (_, c, v) => c + v.trim().split(/[ ,]+/).filter(Boolean).map((n, i) => n1(i % 2 ? -n * k : n * k + dx)).join(' '));

async function fontFace(name, letters) {
  const text = [...letters].sort().join(''), key = name + text;
  if (!faces.has(key)) faces.set(key,
    font(name).then(async f => (await subsetFont(f.data, text, { targetFormat: 'woff2', ...(f.axes && { variationAxes: f.axes }) })).toString('base64')));
  return `@font-face{font-family:${name};src:url(data:font/woff2;base64,${await faces.get(key)}) format("woff2")}`;
}

// Breaks a text into lines no wider than max. A text that needs more lines than allowed ends with an ellipsis.
export function wrap(f, text, size, max, limit = Infinity) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = (lines.at(-1) + ' ' + word).trim();
    if (f.width(longer, size) <= max) lines[lines.length - 1] = longer; else lines.push(word);
  }
  if (lines.length > limit) {
    lines.length = limit;
    let last = lines[limit - 1];
    while (f.width(last + '…', size) > max) last = last.slice(0, -1);
    lines[limit - 1] = last.trimEnd() + '…';
  }
  return lines;
}

// ---------- a card ----------
// Everything is drawn in its finished state and the animations only move it away from there:
// where they do not run, or the reader asked for less motion, the card is a finished drawing.
export class Card {
  body = ''; defs = ''; // what is drawn, and the shapes it reuses
  css = new Map(); calm = ''; // the rules, and those for who asked for less motion
  fonts = new Map(); // the letters used with each font
  constructor({ width = W, height, title, desc = '', loop = 20 }) { Object.assign(this, { width, height, title, desc, loop }); }
  add(...parts) { this.body += parts.join(''); return this; }
  def(svg) { this.defs += svg; return this; }
  rule(id, css) { if (!this.css.has(id)) this.css.set(id, css); return id; }
  // an animation that repeats: frames is [[seconds, 'css'], ...], or [[[from, to], 'css'], ...] for something that waits
  keys(id, frames, { ease = 'linear', extra = '', loop = this.loop, delay = 0 } = {}) {
    const at = t => num(clamp(t / loop) * 100) + '%', steps = frames.map(([t, css]) => `${[].concat(t).map(at).join(',')}{${css}}`).join('');
    return this.rule(id, `@keyframes ${id}{${steps}}.${id}{animation:${id} ${num(loop)}s ${ease} ${delay ? num(delay) + 's ' : ''}infinite${extra ? ';' + extra : ''}}`);
  }
  // an entrance: it runs once and leaves the plain drawing
  once(id, from, { dur = 0.6, delay = 0, ease = 'cubic-bezier(.2,.8,.2,1)', extra = '' } = {}) {
    return this.rule(id, `@keyframes ${id}{from{${from}}}.${id}{animation:${id} ${num(dur)}s ${ease} ${num(delay)}s backwards${extra ? ';' + extra : ''}}`);
  }
  text(x, y, value, { font: f = 'sans', size = 15, fill = '#000', anchor = '', tracking = 0 } = {}) {
    if (!this.fonts.has(f)) this.fonts.set(f, new Set());
    for (const letter of String(value)) this.fonts.get(f).add(letter);
    return `<text class="${f}" x="${num(x)}" y="${num(y)}" font-size="${num(size)}"${tracking ? ` letter-spacing="${num(tracking)}"` : ''}${anchor ? ` text-anchor="${anchor}"` : ''} fill="${fill}">${esc(value)}</text>`;
  }
  async svg() {
    const embedded = (await Promise.all([...this.fonts].map(([f, letters]) => fontFace(f, letters)))).join('');
    const names = [...this.fonts.keys()].map(f => `.${f}{font-family:${f},${/mono/.test(f) ? 'ui-monospace,Consolas,monospace' : 'system-ui,sans-serif'}}`).join('');
    const size = [this.width, this.height].map(num),
      style = `${embedded}text{white-space:pre}${names}${[...this.css.values()].join('')}@media (prefers-reduced-motion:reduce){*{animation:none!important}${this.calm}}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.join(' ')}" width="${size[0]}" height="${size[1]}" role="img" aria-labelledby="t d"><title id="t">${esc(this.title)}</title><desc id="d">${esc(this.desc)}</desc>`
      + `<style>${style}</style>${this.defs ? `<defs>${this.defs}</defs>` : ''}${this.body}</svg>\n`;
  }
}

// ---------- logos: simple-icons, an SVG file next to config.json, or a simple line drawing ----------
const bySlug = new Map(Object.values(simpleIcons).filter(i => i?.slug).map(i => [i.slug, i])), files = new Map();
const LINES = {
  'line:database': '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  default: '<path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18"/>',
};
export async function loadLogos(list) {
  for (const { icon } of list) if (icon.endsWith('.svg')) {
    const id = slug(icon) + '-', svg = await fs.readFile(new URL(icon, profile), 'utf8'); // ids that cannot clash inside a card
    files.set(icon, { viewBox: /viewBox="([^"]+)"/.exec(svg)[1],
      body: svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>')).replace(/>\s+</g, '><').trim()
      .replace(/\bid="/g, `id="${id}`).replace(/url\(#/g, `url(#${id}`).replace(/href="#/g, `href="#${id}`) });
  }
}
// In its own colours on a white chip, darkened only as far as needed to be seen; or all in one ink.
export function logo(icon, x, y, size, { ink = '' } = {}) {
  const own = files.get(icon), known = bySlug.get(icon),
    open = (box, extra) => `<svg x="${num(x)}" y="${num(y)}" width="${num(size)}" height="${num(size)}" viewBox="${box}" ${extra}>`;
  if (own) return open(own.viewBox, `color="${ink || '#1A1410'}"`)
    + (ink ? own.body.replace(/(fill|stop-color)="(?!none)[^"]*"/g, `$1="${ink}"`).replace(/style="[^"]*"/g, '') : own.body) + '</svg>';
  if (known) return open('0 0 24 24', `fill="${ink || onWhite('#' + known.hex)}"`) + `<path d="${known.path}"/></svg>`;
  return open('0 0 24 24', `fill="none" stroke="${ink || '#FF6B1A'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"`)
    + (LINES[icon] ?? LINES.default) + '</svg>';
}
function onWhite(color) {
  const c = rgb(color), yellow = c[0] > 200 && c[1] > 170 && c[2] < 90, enough = yellow ? 1.9 : 2.4;
  if (contrast(color, '#ffffff') >= enough) return color;
  if (Math.max(...c) - Math.min(...c) < 40) return '#1A1410';
  for (let t = 0.05; t < 1; t += 0.05) {
    const m = mix(color, yellow ? '#B8430A' : '#1A1410', t);
    if (contrast(m, '#ffffff') >= enough) return m;
  } // darker yellow looks green, so it goes towards orange
  return '#1A1410';
}

// ---------- pictures ----------
export const embed = async (image, options) => 'data:image/webp;base64,'
  + (await image.webp({ quality: 82, alphaQuality: 90, effort: 6, ...options }).toBuffer()).toString('base64');
// A photo without its background. The red light on one side of the face turns orange, like everything else here.
export async function portrait({ file, crop }, height) {
  const image = sharp(fileURLToPath(new URL(file, profile))), from = crop ?? await image.metadata(), width = height * from.width / from.height;
  if (crop) image.extract(crop);
  const { data, info } = await image.resize(Math.round(width * 2), Math.round(height * 2),
    { fit: 'fill', kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) warm(data, i);
  return { width, height, href: await embed(sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })) };
}
function warm(d, i) {
  const [r, g, b] = [d[i], d[i + 1], d[i + 2]].map(v => v / 255), max = Math.max(r, g, b), chroma = max - Math.min(r, g, b);
  if (max !== r || chroma < 0.04) return;
  let hue = 60 * ((g - b) / chroma); const red = clamp((14 - hue) / 12) * clamp((chroma / max - 0.48) / 0.17);
  if (!red) return;
  hue += (22 - hue) * red; const low = max - chroma;
  d[i] = Math.round(max * 255); d[i + 1] = Math.round((low + chroma * hue / 60) * 255); d[i + 2] = Math.round(low * 255);
}
