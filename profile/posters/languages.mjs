// Languages: a wall of words where the area of each block is its share. The letters get wider or narrower to fill it.
import { Card, archivo, num, sum } from './card.mjs';
import { CAP, push, sampleLabel, word } from './kit.mjs';

const GAP = 3, L = 16;

// The first six; what is under 1%, and the rest, goes into "Other".
function shares(languages) {
  const total = sum(languages.map(l => l.size)); if (!total) return [{ name: 'No code yet', percent: 100, empty: true }];
  const all = languages.map(l => ({ name: l.name, percent: l.size / total * 100 })), main = all.filter((l, i) => i < 6 && (l.percent >= 1 || i === 0)),
    rest = 100 - sum(main.map(l => l.percent));
  return rest >= 0.05 ? [...main, { name: 'Other', percent: rest }] : main;
}

export async function languages(k, { data, W, phone }) {
  const H = phone ? 320 : 232, list = shares(data.languages), share = l => l.percent.toFixed(1) + '%',
    card = new Card({ width: W, height: H, title: 'Languages', desc: list.map(l => l.empty ? l.name : `${l.name} ${share(l)}`).join(', '), loop: L });
  // rows of at least 30%, from the biggest. A last row too low to read joins the one before
  const rows = [[]], height = row => sum(row.map(l => l.percent)) / 100 * H;
  for (const l of list) { if (sum(rows.at(-1).map(q => q.percent)) >= 30) rows.push([]); rows.at(-1).push(l); }
  if (rows.length > 1 && height(rows.at(-1)) < H * 0.095) rows.at(-2).push(...rows.pop());

  const papers = k.dark ? [[k.orange, k.ink], [k.paper, k.ink], [k.deep, '#FFF6EE'], ['#34343B', '#F6F1EB'], [k.peach, k.ink], [k.brown, '#FFF6EE'], ['#55555E', '#fff']]
    : [[k.orange, k.ink], [k.black, '#FFF6EE'], [k.peach, k.ink], [k.deep, '#FFF6EE'], ['#FFDCC0', k.ink], [k.brown, '#FFF6EE'], ['#E0B394', k.ink]];
  const tops = rows.map((_, r) => sum(rows.slice(0, r).map(height)));
  const block = async (l, x, y, w, h) => {
    const [paper, ink] = papers[list.indexOf(l) % papers.length], back = `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="${paper}"/>`;
    if (w < 60 || h < 14) return back;
    const pad = Math.min(16, h * 0.2), side = Math.max(12, pad), small = phone ? Math.min(23, h * 0.6) : Math.min(19, h * 0.5), text = l.name.toUpperCase();
    // the name beside its share or, on a narrow block, under it: whichever makes it bigger
    const beside = { room: w - 2 * side - small * 3.4 - 10, tall: h - 2 * pad }, under = { room: w - 2 * side, tall: h - 2 * pad - small - 6 };
    const best = (await Promise.all([beside, under].map(async ({ room, tall }) => {
      if (room < 20 || tall < 8) return { size: 0 };
      let f = await archivo(62); for (let a = 65; a <= 125; a += 3) { const wider = await archivo(a); if (wider.width(text, tall / CAP) > room) break; f = wider; }
      return { f, size: Math.min(tall / CAP, room / f.width(text, 1)) };
    })));
    const stacked = best[1].size > best[0].size * 1.2, { f, size } = best[stacked ? 1 : 0]; if (!size) return back;
    const name = word(f, text, size, { x: x + side - 1, y: stacked ? y + h - pad : y + (h + size * CAP) / 2, fill: ink }); if (l.empty) return back + name;
    return back + name + card.text(stacked ? x + side : x + w - Math.max(11, pad * 0.9), y + (h > 50 ? pad + small * 0.74 : h / 2 + small * 0.36), share(l),
      { font: 'wide', size: small, fill: ink, anchor: stacked ? '' : 'end' });
  };
  const drawn = await Promise.all(rows.map(async (row, r) => {
    const h = height(row) - (r < rows.length - 1 ? GAP : 0), total = sum(row.map(l => l.percent)), edge = i => sum(row.slice(0, i).map(l => l.percent)) / total * W;
    return (await Promise.all(row.map((l, i) => block(l, edge(i), tops[r], edge(i + 1) - edge(i) - (i < row.length - 1 ? GAP : 0), h)))).join('');
  }));

  // Now and then the wall is pressed out of shape, then it springs back to the real shares.
  const real = rows.map(row => height(row) / H), states = [rows.map(() => 1 / rows.length), real, [...real].reverse()];
  drawn.forEach((svg, r) => {
    const at = heights => `transform:translateY(${num(sum(heights.slice(0, r)) * H)}px) scaleY(${Math.round(heights[r] / real[r] * 1e4) / 1e4});animation-timing-function:cubic-bezier(.6,0,.15,1)`;
    card.rule('row' + r, `@keyframes row${r}{0%{${at(states[0])}}7%,82%{${at(states[1])}}90%{${at(states[2])}}100%{${at(states[0])}}}.row${r}{animation:row${r} ${L}s infinite;transform:translateY(${num(tops[r])}px)}`);
    card.add(`<g class="row${r}"><g transform="translate(0 ${num(-tops[r])})">${svg}</g></g>`);
  });
  card.def(`<clipPath id="wall"><rect width="${W}" height="${H}" rx="7"/></clipPath>`); card.body = `<g clip-path="url(#wall)">${card.body}</g>`;
  if (data.sample) sampleLabel(card, k);
  return push(card, 12);
}
