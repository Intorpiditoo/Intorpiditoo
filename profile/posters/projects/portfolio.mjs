// Nine letters, nine blocks: two agents put them in place, as the site does with its own pages.
import { archivo, range } from '../card.mjs';
import { CAP, EDGE, FIRM, OUT, POINTER, PW, caption, word } from '../kit.mjs';

export const loop = 14;
export async function draw(c, k, project, format) {
  const f = await archivo(84), letters = [...project.name.toUpperCase()], w = 76, h = format.phone ? 118 : 99, gap = 5, size = 70 / CAP,
    at = i => [EDGE + i % 3 * (w + gap), 20 + Math.floor(i / 3) * (h + gap)];
  const looks = [[k.cream, k.ink], [k.ink, k.orange], [k.orange, k.ink], [k.ink, k.cream], [k.orange, k.ink], [k.cream, k.ink], [k.orange, k.ink],
    [k.cream, k.ink], [k.ink, k.orange]];
  // the draft underneath: empty boxes, each with its cross
  const boxes = range(9, i => { const [x, y] = at(i); return `M${x + 0.5} ${y + 0.5}h${w - 1}v${h - 1}h${1 - w}zl${w - 1} ${h - 1}m0 ${1 - h}l${1 - w} ${h - 1}`; });
  let art = `<rect width="${PW}" height="${format.PH}" fill="${k.orange}"/><path fill="none" stroke="${k.ink}" stroke-opacity=".5" d="${boxes.join('')}"/>`;

  const trips = [[], []];
  [4, 0, 8, 2, 6, 1, 5, 7, 3].forEach((i, n) => {
    const [x, y] = at(i), t = 0.8 + n * 0.4, end = loop - 1.3 + n * 0.06, [paper, ink] = looks[i], letter = letters[i];
    c.def(`<clipPath id="cell${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>`);
    c.keys('box' + i, [[[0, t], 'transform:scale(0)' + FIRM], [[t + 0.42, end + 0.2], 'transform:none' + FIRM], [[end + 0.55, loop], 'transform:scale(0)']],
      { extra: `transform-origin:${x}px ${y}px` });
    c.keys('letter' + i, [[[0, t + 0.3], `transform:translateY(${h}px)` + OUT], [[t + 0.85, end], 'transform:none' + FIRM],
      [[end + 0.3, loop], `transform:translateY(${-h}px)`]]);
    const frame = paper === k.orange ? `<rect x="${x + 1.5}" y="${y + 1.5}" width="${w - 3}" height="${h - 3}" fill="none" stroke="${k.ink}" stroke-width="3"/>` : '';
    art += `<g class="box${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${paper}"/>${frame}</g><g clip-path="url(#cell${i})"><g class="letter${i}">${word(f, letter, size, { x: x + w / 2, y: y + (h + size * CAP) / 2, fill: ink, anchor: 'middle' })}</g></g>`;
    trips[n % 2].push([t, x, y], [t + 0.42, x + w, y + h]);
  });
  // the two agents: from corner to corner, then they wait where they do not cover a letter
  [[76, 2, 72, 40, k.cream, k.ink], [226, 1, 82, -46, k.ink, k.cream]].forEach(([x, row, below, stroll, fill, edge], n) => {
    const y = Math.round(at(row * 3)[1] + h * below / 99), go = (t, a, b) => [t, `transform:translate(${a}px,${b}px)${FIRM}`], trip = trips[n];
    c.keys('agent' + n, [go(0, x, y), ...trip.map(stop => go(...stop)), go(trip.at(-1)[0] + 0.9, x, y), go(loop * 0.62, x + stroll, y - 34),
      go([loop * 0.76, loop], x, y)]);
    art += `<g class="agent${n}" transform="translate(${x} ${y})"><path d="${POINTER}" fill="${fill}" stroke="${edge}" stroke-width="1.6" stroke-linejoin="round"/></g>`;
  });
  return { art, words: (await caption(c, project, '', k.ink, format)).svg };
}
