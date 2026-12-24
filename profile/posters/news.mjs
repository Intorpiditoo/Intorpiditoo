// News: a billboard with turning slats shows the latest three, one after the other. Under it, everything but the first.
import { Card, W, font, num, range, sum, wrap } from './card.mjs';
import { CAP, fit, push, word } from './kit.mjs';

const TOP = 22, HIGH = 224, RIM = 9, X = RIM, Y = TOP + RIM, WIDE = W - 2 * RIM, TALL = HIGH - 2 * RIM; // the frame, and the picture inside it
const HOLD = 7, TURN = 0.3, SLATS = 26, SLAT = WIDE / SLATS, LEAD = 0.83;

export async function news(k, { config }) {
  const list = config.about, faces = list.slice(0, 3), L = HOLD * faces.length, poster = await font('poster'), bold = await font('sansBold');
  const cols = 3, gap = 30, col = (W - gap * (cols - 1)) / cols, others = list.slice(1).map(e => ({ ...e, lines: wrap(bold, e.message, 16.5, col - 4) }));
  const rows = range(Math.ceil(others.length / cols), r => others.slice(r * cols, (r + 1) * cols)), rowHigh = row => 48 + 22 * Math.max(...row.map(e => e.lines.length));
  const card = new Card({ height: TOP + HIGH + 40 + sum(rows.map(rowHigh)), title: 'News', desc: list.map(e => `${e.date}: ${e.message}`).join('; '), loop: L });

  // the pictures behind the slats: the date on the side, the news as big as it fits
  const side = 54, looks = [[k.orange, k.ink, k.ink, k.paper], [k.paper, k.ink, k.orange, k.ink], ['#0B0B0D', k.orange, k.orange, '#0B0B0D']];
  faces.forEach((e, i) => {
    const [ground, ink, sideGround, sideInk] = looks[i], t = fit(poster, e.message.toUpperCase(), WIDE - side - 56, TALL - 44, { lead: LEAD });
    const y = (TALL - t.size * (CAP + (t.list.length - 1) * LEAD)) / 2 + t.size * CAP, date = e.date.toUpperCase(),
      size = Math.min(29, (TALL - 34) / poster.width(date, 1, 0.05));
    card.def(`<pattern id="face${i}" patternUnits="userSpaceOnUse" x="${X}" y="${Y}" width="${WIDE}" height="${TALL}"><rect width="${WIDE}" height="${TALL}" fill="${ground}"/><rect width="${side}" height="${TALL}" fill="${sideGround}"/>`
      + `<g transform="rotate(-90)">${word(poster, date, size, { x: -TALL / 2, y: side / 2 + size * CAP / 2, fill: sideInk, anchor: 'middle', tracking: 1.4 })}</g>`
      + t.list.map((line, j) => word(poster, line, t.size, { x: side + 28, y: y + j * t.size * LEAD, fill: ink })).join('') + '</pattern>');
  });

  // Every slat closes on one picture and opens on the next, one slat after the other from the left.
  const at = t => num(t / L * 100) + '%', open = 'opacity:1;transform:none', shut = 'opacity:.35;transform:scaleX(0)',
    opening = ';animation-timing-function:cubic-bezier(.1,.6,.3,1)', closing = ';animation-timing-function:cubic-bezier(.6,0,.9,.4)';
  faces.forEach((_, i) => {
    const on = i * HOLD, off = on + HOLD, last = i === faces.length - 1; // the last picture is the one that closes when the loop starts again
    const frames = last ? `0%{${open}${closing}}${at(TURN)},${at(on + TURN)}{${shut}${opening}}${at(on + 2 * TURN)},100%{${open}}`
      : `0%,${at(on + TURN)}{${shut}${opening}}${at(on + 2 * TURN)},${at(off)}{${open}${closing}}${at(off + TURN)},100%{${shut}}`;
    card.rule('turn' + i, `@keyframes turn${i}{${frames}}.turn${i}{animation:turn${i} ${L}s linear infinite backwards;transform-box:fill-box;transform-origin:center${i ? ';transform:scaleX(0)' : ''}}`);
  });
  card.def('<linearGradient id="slat"><stop stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient>'
    + `<radialGradient id="cone"><stop stop-color="#FFE9D2" stop-opacity="${k.dark ? 0.2 : 0.17}"/><stop offset="1" stop-color="#FFE9D2" stop-opacity="0"/></radialGradient><clipPath id="pane"><rect x="${X}" y="${Y}" width="${WIDE}" height="${TALL}"/></clipPath>`);
  const frame = k.dark ? '#2B2B31' : k.black, slat = c => `x="${num(X + c * SLAT)}" y="${Y}" width="${num(SLAT + 0.3)}" height="${TALL}"`;
  card.add(`<rect y="${TOP}" width="${W}" height="${HIGH}" rx="7" fill="${frame}"/><rect x="${X}" y="${Y}" width="${WIDE}" height="${TALL}" fill="#050506"/>`);
  card.add(...range(SLATS,
    c => faces.map((_, i) => `<rect class="turn${i}" ${slat(c)} fill="url(#face${i})" style="animation-delay:${num(0.7 + c * 0.032)}s"/>`).join('')),
      ...range(SLATS, c => `<rect ${slat(c)} fill="url(#slat)"/>`));
  card.add(`<path d="${range(SLATS - 1, c => `M${num(X + (c + 1) * SLAT)} ${Y}v${TALL}`).join('')}" stroke="#000" stroke-opacity=".38"/>`);
  // four lamps on their arms
  [0.125, 0.375, 0.625, 0.875].map(p => p * W).forEach(x => card.add(`<ellipse cx="${num(x)}" cy="${Y}" rx="120" ry="104" fill="url(#cone)" clip-path="url(#pane)"/><path d="M${num(x)} ${TOP + 3}V7" stroke="${frame}" stroke-width="4"/>`
    + `<path d="M${num(x - 19)} 12q19-15 38 0l3 7h-44z" fill="${frame}"/><path d="M${num(x - 15)} 19h30" stroke="${k.dark ? '#FFE3C4' : k.peach}" stroke-width="3" stroke-linecap="round"/>`));

  let y = TOP + HIGH + 40;
  for (const row of rows) {
    row.forEach((e, c) => {
      const x = c * (col + gap);
      card.add(card.text(x, y, e.date, { font: 'sansBold', size: 14, fill: k.accent }),
        ...e.lines.map((line, j) => card.text(x, y + 24 + j * 22, line, { font: 'sansBold', size: 16.5, fill: k.text })));
    });
    y += rowHigh(row);
  }
  return push(card, 12);
}
