// Projects: posters pasted three in a row, two on phones, each with a corner that lifts in the wind.
// The drawing of a project is the file in projects/ with its name. Without one it gets a poster made of type.
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { Card, embed, font, num, slug } from './card.mjs';
import { PW, SOFT, inks, tape, word } from './kit.mjs';

const TOP = 14, MORE = 26, step = ({ W, cols }) => (W - PW) / (cols - 1); // a card is a little bigger than its sheet: tape above, shadow below
async function drawing(project) {
  const own = new URL(`projects/${slug(project.name)}.mjs`, import.meta.url), type = new URL('projects/_type.mjs', import.meta.url);
  return import(await fs.access(own).then(() => own, () => type));
}

// A drawing that exports wide gets a row of its own, under the others: wide(phone) is the height of its sheet.
export async function arrange(projects) {
  const all = await Promise.all(projects.map(async item => ({ ...item, wide: (await drawing(item)).wide })));
  return [...all.filter(p => !p.wide), ...all.filter(p => p.wide)];
}

export const project = index => async (k, context) => {
  const { W, cols, phone } = context, item = context.config.projects[index], { wide } = item, { loop, draw } = await drawing(item);
  const [CW, SW, SH, col] = wide ? [W, W, wide(phone), 0] : [W / cols, PW, context.PH, index % cols]; // the card, its sheet, its place in the row
  const x = col * (step(context) - CW), y = TOP, right = x + SW, low = y + SH,
    card = new Card({ width: CW, height: SH + MORE, title: item.name, desc: `${item.description} ${[item.language, ...item.tags].join(', ')}`, loop });
  const { art, words, black } = await draw(card, k, item, { ...context, PH: SH, index, wall: () => print(context, index) });

  // the lower corner lifts, trembles and comes back
  const fold = 15, gust = loop * 0.55 + col * 0.35, wind = [[0, 0], [gust, 0], [gust + 0.45, 13], [gust + 0.8, 6], [gust + 1.15, 11], [gust + 1.9, 0], [loop, 0]];
  card.keys('lift', wind.map(([t, d]) => [t, `transform:translate(${-d}px,${-d}px)${SOFT}`]));
  card.keys('flap', wind.map(([t, d]) => [t, `transform:scale(${num((fold + 2 * d) / fold)})${SOFT}`]), { extra: `transform-origin:${num(right)}px ${low}px` });
  card.once('paste', `opacity:0;transform:translateY(-16px) ${wide ? 'rotate(-.8deg) scale(1.02)' : 'rotate(-3.5deg) scale(1.05)'}`,
    { dur: 0.55, delay: 0.1 + col * 0.13, ease: 'cubic-bezier(.2,.9,.3,1.15)', extra: `transform-origin:${num(x + SW / 2)}px ${y}px` });
  card.def(`<clipPath id="corner"><path class="lift" d="M${num(x - 40)} ${y - 40}H${num(right + SH - fold + 40)}L${num(x - 40)} ${num(low + SW - fold + 40)}Z"/></clipPath>`
    + `<linearGradient id="back" gradientUnits="userSpaceOnUse" x1="${num(right - fold)}" y1="${low - fold}" x2="${num(right - fold / 2)}" y2="${low - fold / 2}"><stop stop-color="#fff"/><stop offset="1" stop-color="#D8CFC8"/></linearGradient>`);
  const shadow = (d, opacity) => `<path d="M${num(x + 2)} ${y + d}h${SW - 3}v${SH - fold}l${-fold} ${fold}H${num(x + 2)}z" fill="#000" opacity="${opacity}"/>`;
  const crease = d => `${(wide ? [SW / 3, SW * 2 / 3] : [SW / 2]).map(at => `M${num(at + d)} 0V${SH}`).join('')}M0 ${SH / 2 + d}H${SW}`;
  const creases = `<path d="${crease(0)}" stroke="#fff" stroke-opacity="${black ? 0.07 : 0.16}" stroke-width="1.5"/><path d="${crease(1.5)}" stroke="#000" stroke-opacity=".07" stroke-width="1.5"/>`;
  const outline = black && k.dark ? `<path d="M.5 ${SH}V.5H${SW - 0.5}V${SH}" fill="none" stroke="#fff" stroke-opacity=".1"/>` : '';
  const stick = (at, angle) => tape(at, y + 1, 66, 20, angle, k.dark ? '#E9DCCF' : '#E8D3BF', 0.86);
  return card.add(`<g class="paste">${shadow(8, k.dark ? 0.35 : 0.1)}${shadow(4, k.dark ? 0.45 : 0.14)}<g clip-path="url(#corner)"><svg x="${num(x)}" y="${y}" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}">${art}${creases}${words}${outline}</svg></g>`
    + `<path class="flap" d="M${num(right - fold)} ${low}L${num(right)} ${low - fold}L${num(right - fold + 1.2)} ${low - fold + 1.2}Z" fill="url(#back)"/>${wide ? stick(74, -2.5) + stick(W - 74, 2) : stick(x + SW / 2, [-2, 1.5, -1, 2, -1.5, 1][index % 6])}</g>`);
};

// ---------- the wall as a picture, for the poster that contains this README ----------
// A drawing without motion and with its words turned into shapes: what a program without web fonts can print.
class Still extends Card {
  constructor(options, fonts) { super(options); this.outlines = fonts; }
  keys() { return ''; }
  once() { return ''; }
  rule() { return ''; }
  text(x, y, value, { font: f = 'sans', size = 15, fill = '#000', anchor = 'start', tracking = 0 } = {}) {
    return word(this.outlines[f], value, size, { x, y, fill, anchor, tracking });
  }
}
const print = (context, index) => context.wall ??= printWall(context, index); // once: it is the same for both themes
async function printWall(context, index) {
  const { config, W, cols, PH, phone } = context, CH = PH + MORE, rows = phone ? 1 : 2;
  const fonts = Object.fromEntries(await Promise.all(['sans', 'sansBold', 'mono', 'monoBold', 'wide'].map(async name => [name, await font(name)]))), k = inks('light');
  const first = Math.max(0, Math.floor(index / cols) - rows + 1) * cols, shown = config.projects.slice(first, first + rows * cols).filter(p => !p.wide), high = Math.ceil(shown.length / cols) * CH,
    spot = i => [i % cols * step(context), Math.floor(i / cols) * CH + TOP];
  const sheets = await Promise.all(shown.map(async (item, i) => {
    const { loop, draw } = await drawing(item), card = new Still({ width: PW, height: PH, title: '', loop }, fonts),
      { art, words } = await draw(card, k, item, { ...context, index: first + i, wall: null }), [x, y] = spot(i);
    const own = svg => svg.replace(/\bid="/g, `id="p${i}-`).replace(/url\(#/g, `url(#p${i}-`).replace(/href="#/g, `href="#p${i}-`); // ids that cannot clash
    return `<svg x="${x}" y="${y}" width="${PW}" height="${PH}" viewBox="0 0 ${PW} ${PH}"><defs>${own(card.defs)}</defs>${own(art + words)}</svg>`;
  }));
  const picture = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${high}" viewBox="0 0 ${W} ${high}">${sheets.join('')}</svg>`));
  return { href: await embed(picture, { quality: 80, alphaQuality: 60, smartSubsample: true }), high, at: spot(index - first) };
}
