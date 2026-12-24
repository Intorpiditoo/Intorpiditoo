// Numbers: posters made of one figure each. The digits roll like a counter. The last thirty days get the big one.
import { Card, font, many, num, sum } from './card.mjs';
import { CAP, counters, sampleLabel } from './kit.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], day = iso => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}`;
const GAP = 12, FIRST = 272, L = 20; // FIRST: the width of the first poster, the one of the commits

export async function numbers(k, { data, W, phone }) {
  // where each poster goes: x, y, width, height. On phones the smaller ones are beside the commits, and the last thirty days are below
  const upper = phone ? 252 : 218, lower = phone ? 232 : 124, rest = W - FIRST - GAP, third = ((phone ? upper : W) - 2 * GAP) / 3,
    month = phone ? [0, upper + GAP, W, lower] : [FIRST + GAP, 0, rest, upper], others = i => phone ? [FIRST + GAP, i * (third + GAP), rest, third] : [i * (third + GAP), upper + GAP, third, lower];
  const type = phone ? { commits: 28, total: 25, days: 21, dates: 19, best: 23 } : { commits: 22, total: 20, days: 16, dates: 13.5, best: 17 }; // how big the words are
  const f = await font('poster'), wide = await font('wide'), days = data.calendar.slice(-30), total = sum(days.map(d => d.count)),
    best = days.reduce((a, d) => d.count > a.count ? d : a);
  const small = [[data.pullRequests, 'pull request'], [data.repos, 'public repo'], [data.stars, 'star']], text = n => n.toLocaleString('en-US');
  const card = new Card({ width: W, height: upper + GAP + lower, title: 'Numbers', loop: L,
    desc: `${text(data.commits)} ${many(data.commits, 'commit')}, ${text(total)} ${many(total, 'contribution')} in the last 30 days${total ? ` (best day ${day(best.date)} with ${best.count})` : ''}, ${small.map(([n, w]) => `${text(n)} ${many(n, w)}`).join(', ')}` });
  const counter = counters(card, f), sheet = (x, y, w, h, fill) => `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="7" fill="${fill}"/>`,
    label = (x, y, value, size, fill) => card.text(x, y, value, { font: 'wide', size, fill, tracking: -0.3 });

  // all my commits
  const s1 = Math.min((upper - 80) / CAP, (FIRST - 40) / f.width(data.commits, 1));
  card.add(sheet(0, 0, FIRST, upper, k.orange), counter(data.commits, s1, 18, 22 + (upper - 80 + s1 * CAP) / 2, k.ink, 0.35).svg,
    label(23, upper - 20, many(data.commits, 'commit'), type.commits, k.ink));

  // the last thirty days
  const [x, y2, w2, h2] = month, s2 = Math.min(116, 180 / f.width(total, 1)), y = y2 + 22 + 116 * CAP;
  card.add(sheet(x, y2, w2, h2, k.black), counter(total, s2, x + 22, y, k.orange, 0.6).svg, label(x + 24, y + type.total * 1.5, many(total, 'contribution'), type.total, k.white),
    card.text(x + 24, y + type.total * 1.5 + type.days * 1.5, 'in the last 30 days', { font: 'sansBold', size: type.days, fill: k.grey }));
  const left = x + (phone ? 246 : 214), step = (W - 22 - left) / days.length, bar = step * 0.7, base = y2 + h2 - (phone ? 46 : 40), high = base - y2 - (phone ? 48 : 42);
  days.forEach((d, i) => {
    const bx = left + i * step, h = d.count ? Math.max(5, d.count / best.count * high) : 2.5, late = i * 0.035;
    if (d.count) card.keys('grow' + i,
      [[0, 'transform:scaleY(0)'], [0.5 + late, 'transform:scaleY(0);animation-timing-function:cubic-bezier(.2,.9,.3,1.25)'],
        [[1.25 + late, L - 0.5], 'transform:none;animation-timing-function:ease-in'], [L, 'transform:scaleY(0)']], { extra: `transform-origin:0 ${base}px` });
    card.add(`<rect${d.count ? ` class="grow${i}"` : ''} x="${num(bx)}" y="${num(base - h)}" width="${num(bar)}" height="${num(h)}" fill="${!d.count ? '#4A4541' : d === best ? k.paper : k.orange}"/>`);
    if (d.count && d === best) card.add(card.text(bx + bar / 2, base - h - 9, d.count, { font: 'wide', size: type.best, fill: k.paper, anchor: 'middle' }));
  });
  const date = (at, d, anchor) => card.text(at, base + (phone ? 28 : 22), day(d.date), { font: 'sansBold', size: type.dates, fill: k.grey, anchor });
  card.add(date(left, days[0]), date(left + (days.length - 1) * step + bar, days.at(-1), 'end'));

  // the smaller ones
  const inks = [[k.paper, k.ink], [k.deep, k.white], [k.peach, k.ink]];
  small.forEach(([n, name], i) => {
    const [sx, y3, w3, h3] = others(i), [paper, ink] = inks[i], words = many(n, name).split(' '), side = Math.max(...words.map(t => wide.width(t, 21))),
      size = Math.min(phone ? 76 : 118, (w3 - 20 - 16 - side - 16) / f.width(n, 1));
    const figure = counter(n, size, sx + 20, y3 + (h3 + size * CAP) / 2, ink, 0.8 + i * 0.15);
    card.add(sheet(sx, y3, w3, h3, paper), figure.svg,
      ...words.map((t, j) => label(figure.right + 16, y3 + h3 / 2 + 7 + (j - (words.length - 1) / 2) * 24, t, 21, ink)));
  });
  if (data.sample) sampleLabel(card, k);
  return card;
}
