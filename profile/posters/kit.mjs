// How the wall looks: its inks, and what comes back on more than one poster.
import { font, num, range, wrap } from './card.mjs';

// The wall comes in two formats: W is its width, cols how many projects are in a row, PH how tall their posters are.
// 846 pixels is the width of a README on a computer. On phones the wall is narrower and gets shrunk less, so its words stay big enough to read.
export const COMPUTER = { suffix: '', phone: false, W: 846, cols: 3, PH: 436 }, PHONE = { suffix: '-phone', phone: true, W: 560, cols: 2, PH: 600 };
// The windows where a README has less than 575 pixels: the small ones, and those where GitHub has just put the column with my photo beside it.
export const NARROW = ['(max-width: 656px)', '(min-width: 768px) and (max-width: 944px)'];

const BOTH = { orange: '#FF6B1A', deep: '#C2480A', peach: '#FFB98A', cream: '#FFF1E4', brown: '#7A2E05', ink: '#1A0E06' };
const THEMES = {
  // text and accent are for words straight on the page; ink goes on light and orange paper, white on black paper
  dark: { dark: true, text: '#F2F1EE', accent: '#FF8A47', black: '#1B1B1F', paper: '#FFF1E4', white: '#F6F1EB', grey: '#C4BDB6' },
  light: { dark: false, text: '#1A0E06', accent: '#C2480A', black: '#17110D', paper: '#FFEEDD', white: '#FFF6EE', grey: '#C4BDB6' },
};
export const inks = mode => ({ ...BOTH, ...THEMES[mode] });

// what comes after a keyframe
export const SOFT = ';animation-timing-function:ease-in-out', FIRM = ';animation-timing-function:cubic-bezier(.6,0,.2,1)',
  OUT = ';animation-timing-function:cubic-bezier(.16,1,.3,1)';

// ---------- big words ----------
export const CAP = 0.688; // how tall a capital is in Archivo, for a font size of 1
// A word as one shape: it can be clipped, stretched and rolled, and it needs no font inside the file.
export function word(f, text, size, { x = 0, y = 0, fill = '', anchor = 'start', tracking = 0, cls = '' } = {}) {
  const w = f.width(text, size, tracking), left = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
  return `<path${cls ? ` class="${cls}"` : ''} transform="translate(${num(left)} ${num(y)})"${fill ? ` fill="${fill}"` : ''} d="${f.letters(text, size, tracking).map(l => l.d).join('')}"/>`;
}
// The narrowest way to break a text into at most n lines.
export function balance(f, text, n) {
  const words = text.split(' ');
  const breakAt = max => {
    const lines = [''];
    for (const w of words) { const t = (lines.at(-1) + ' ' + w).trim(); if (!lines.at(-1) || f.width(t, 1) <= max) lines[lines.length - 1] = t; else lines.push(w); }
    return lines;
  };
  let lo = Math.max(...words.map(w => f.width(w, 1))), hi = f.width(text, 1);
  if (breakAt(lo).length <= n) return breakAt(lo);
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (breakAt(mid).length <= n) hi = mid; else lo = mid; }
  return breakAt(hi);
}
// The biggest size that makes a text fit in a box.
export function fit(f, text, width, height, { lines = 3, lead = 0.83 } = {}) {
  let best = { size: 0 };
  for (let n = 1; n <= lines; n++) {
    const list = balance(f, text, n), size = Math.min(width / Math.max(...list.map(l => f.width(l, 1))), height / (CAP + (list.length - 1) * lead));
    if (size > best.size + 0.01) best = { size, list };
  }
  return best;
}

// ---------- things on the wall ----------
export const POINTER = 'M0 0v22l6.2-5.5h12z';
// a strip of tape, cut at both ends
export function tape(x, y, w, h, angle, fill, opacity = 1) {
  const n = 5, k = num(h / n / 2);
  return `<path transform="translate(${num(x)} ${num(y)}) rotate(${angle})" fill="${fill}" opacity="${opacity}" d="M${-w / 2} ${-h / 2}H${w / 2}${`l3 ${k} l-3 ${k}`.repeat(n)}H${-w / 2}${`l-3 -${k} l3 -${k}`.repeat(n)}Z"/>`;
}
// Says that the numbers are made up. Only seen before the first fetch.
export function sampleLabel(card, k) {
  card.desc += ' (sample data)';
  const w = 132, x = card.width - w / 2 - 14, y = 20;
  return card.add(`<g transform="translate(${x} ${y}) rotate(2)"><path d="M${-w / 2} -13H${w / 2}V13H${-w / 2}z" fill="${k.white}" stroke="${k.ink}" stroke-dasharray="4 3"/>${card.text(0, 5, 'Sample data', { font: 'sansBold', size: 15, fill: k.ink, anchor: 'middle' })}</g>`);
}
// Moves a card down, so that it does not touch the one before.
export function push(card, d) {
  card.height += d; card.body = `<g transform="translate(0 ${d})">${card.body}</g>`; return card;
}
// Figures that roll like a counter: every digit is a strip with a full turn on it, so it starts and ends on the right one.
export function counters(card, f) {
  let ids = 0; const drawn = new Set(), turn = 10;
  return (value, size, x, y, fill, delay = 0) => {
    const step = size * 0.86, cap = size * CAP, s = Math.round(size), end = `transform:translateY(${num(-turn * step)}px)`; let left = x, out = '';
    card.rule('roll' + s, `@keyframes roll${s}{0%{transform:none;animation-timing-function:cubic-bezier(.5,0,.1,1)}9%,100%{${end}}}.roll${s}{animation:roll${s} ${card.loop}s infinite backwards;${end}}`);
    [...String(value)].forEach((digit, i) => {
      const w = f.width(digit, size), id = 'k' + ids++;
      const strip = range(turn + 1, j => {
        const d = String((+digit + j) % 10), shape = `d${s}${d}`;
        if (!drawn.has(shape)) { drawn.add(shape); card.def(`<path id="${shape}" d="${f.letters(d, size)[0].d}"/>`); }
        return `<use href="#${shape}" x="${num(left + (w - f.width(d, size)) / 2)}" y="${num(y + j * step)}"/>`;
      });
      card.def(`<clipPath id="${id}"><rect x="${num(left - 4)}" y="${num(y - cap - 5)}" width="${num(w + 8)}" height="${num(cap + 10)}"/></clipPath>`);
      out += `<g clip-path="url(#${id})"><g class="roll${s}" style="animation-delay:${num(delay + i * 0.13)}s">${strip.join('')}</g></g>`; left += w;
    });
    return { svg: `<g fill="${fill}">${out}</g>`, right: left };
  };
}

// ---------- the poster of a project ----------
export const PW = 270, EDGE = 16, IN = PW - 2 * EDGE; // the width of the sheet, and what is left between its margins
export const title = project => project.name.toUpperCase().replace(/[-_]+/g, ' ');
// The words at the bottom: the name, what it is, what it is made with. top is where they start.
export async function caption(card, project, name, ink, { PH, phone }) {
  const f = await font('poster'), bold = await font('sansBold'), sans = await font('sans'), most = phone ? 6 : 4;
  // the size of the words, big and small, then the space between two lines, under the name and at the bottom
  let [size, small, lead, gap, foot] = phone ? [21, 18.5, 26, 32, 24] : [13.4, 12.4, 17.6, 23, 18];
  while (phone && size > 17 && wrap(bold, project.description, size, IN).length > most) size -= 0.5; // there the drawing is right above
  const lines = wrap(bold, project.description, size, IN, most), all = [project.language, ...project.tags].join(', '), made = phone ? wrap(sans, all, small, IN, 2) : [all],
    low = i => PH - foot - (made.length - 1 - i) * 23, y = low(0) - gap - 2 - (lines.length - 1) * lead, big = name ? Math.min(80, IN / f.width(name, 1)) : 0;
  const svg = (name ? word(f, name, big, { x: EDGE - 1, y: y - gap, fill: ink }) : '')
    + lines.map((line, i) => card.text(EDGE, y + i * lead, line, { font: 'sansBold', size, fill: ink })).join('')
    + made.map((line, i) => card.text(EDGE, low(i), line, { size: Math.min(small, IN / sans.width(line, 1)), fill: ink })).join('');
  return { svg, top: name ? y - gap - big * CAP : y - size * 0.72 };
}
