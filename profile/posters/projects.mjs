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

export const project = index => async (k, context) => {
  const { W, cols, PH } = context, item = context.config.projects[index], { loop, draw } = await drawing(item), col = index % cols, CW = W / cols;
  const x = col * (step(context) - CW), y = TOP, right = x + PW, low = y + PH,
    card = new Card({ width: CW, height: PH + MORE, title: item.name, desc: `${item.description} ${[item.language, ...item.tags].join(', ')}`, loop });
  const { art, words, black } = await draw(card, k, item, { ...context, index, wall: () => print(context, index) });

  // the lower corner lifts, trembles and comes back
  const fold = 15, gust = loop * 0.55 + col * 0.35, wind = [[0, 0], [gust, 0], [gust + 0.45, 13], [gust + 0.8, 6], [gust + 1.15, 11], [gust + 1.9, 0], [loop, 0]];
  card.keys('lift', wind.map(([t, d]) => [t, `transform:translate(${-d}px,${-d}px)${SOFT}`]));
  card.keys('flap', wind.map(([t, d]) => [t, `transform:scale(${num((fold + 2 * d) / fold)})${SOFT}`]), { extra: `transform-origin:${num(right)}px ${low}px` });
  card.once('paste', 'opacity:0;transform:translateY(-16px) rotate(-3.5deg) scale(1.05)',
    { dur: 0.55, delay: 0.1 + col * 0.13, ease: 'cubic-bezier(.2,.9,.3,1.15)', extra: `transform-origin:${num(x + PW / 2)}px ${y}px` });
  card.def(`<clipPath id="corner"><path class="lift" d="M${num(x - 40)} ${y - 40}H${num(right + PH - fold + 40)}L${num(x - 40)} ${num(low + PW - fold + 40)}Z"/></clipPath>`
    + `<linearGradient id="back" gradientUnits="userSpaceOnUse" x1="${num(right - fold)}" y1="${low - fold}" x2="${num(right - fold / 2)}" y2="${low - fold / 2}"><stop stop-color="#fff"/><stop offset="1" stop-color="#D8CFC8"/></linearGradient>`);
  const shadow = (d, opacity) => `<path d="M${num(x + 2)} ${y + d}h${PW - 3}v${PH - fold}l${-fold} ${fold}H${num(x + 2)}z" fill="#000" opacity="${opacity}"/>`;
  const creases = `<path d="M${PW / 2} 0V${PH}M0 ${PH / 2}H${PW}" stroke="#fff" stroke-opacity="${black ? 0.07 : 0.16}" stroke-width="1.5"/><path d="M${PW / 2 + 1.5} 0V${PH}M0 ${PH / 2 + 1.5}H${PW}" stroke="#000" stroke-opacity=".07" stroke-width="1.5"/>`;
  const outline = black && k.dark ? `<path d="M.5 ${PH}V.5H${PW - 0.5}V${PH}" fill="none" stroke="#fff" stroke-opacity=".1"/>` : '';
  return card.add(`<g class="paste">${shadow(8, k.dark ? 0.35 : 0.1)}${shadow(4, k.dark ? 0.45 : 0.14)}<g clip-path="url(#corner)"><svg x="${num(x)}" y="${y}" width="${PW}" height="${PH}" viewBox="0 0 ${PW} ${PH}">${art}${creases}${words}${outline}</svg></g>`
    + `<path class="flap" d="M${num(right - fold)} ${low}L${num(right)} ${low - fold}L${num(right - fold + 1.2)} ${low - fold + 1.2}Z" fill="url(#back)"/>${tape(x + PW / 2, y + 1, 66, 20, [-2, 1.5, -1, 2, -1.5, 1][index % 6], k.dark ? '#E9DCCF' : '#E8D3BF', 0.86)}</g>`);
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
  const first = Math.max(0, Math.floor(index / cols) - rows + 1) * cols, shown = config.projects.slice(first, first + rows * cols), high = Math.ceil(shown.length / cols) * CH,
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
