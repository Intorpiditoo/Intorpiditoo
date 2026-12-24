// The poster of a project that has no drawing yet: its name in big type, on rows that slide past each other.
import { font, num, range } from '../card.mjs';
import { CAP, PW, caption, title, word } from '../kit.mjs';

export const loop = 24;
export async function draw(c, k, project, format) {
  const [paper, ink, accent] = [[k.orange, k.ink, k.cream], [k.black, k.cream, k.orange], [k.cream, k.ink, k.orange]][format.index % 3], { PH } = format,
    f = await font('poster'), name = title(project);
  const { svg: words, top } = await caption(c, project, name, ink, format), rows = 5, gap = 10, high = (top - 34) / rows - gap, size = high / CAP,
    period = f.width(name, size) + size * 0.32;
  c.def(`<g id="line">${range(Math.ceil(PW / period) + 2, i => word(f, name, size, { x: i * period })).join('')}</g>`);
  const slide = [`transform:translateX(${num(-period)}px)`, 'transform:none']; [0, 1].forEach(i => c.keys('slide' + i, [[0, slide[1 - i]], [loop, slide[i]]]));
  const lines = range(rows,
    i => `<g transform="translate(${num(-(i * 0.37 % 1) * period)} ${num(16 + (i + 1) * high + i * gap)})" fill="${i % 2 ? accent : ink}"><use class="slide${i % 2}" href="#line"/></g>`);
  return { art: `<rect width="${PW}" height="${PH}" fill="${paper}"/>${lines.join('')}`, words, black: paper === k.black };
}
