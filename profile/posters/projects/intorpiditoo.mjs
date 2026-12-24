// This README, which contains this poster, which contains this README: it zooms into itself, for ever.
import { num, range } from '../card.mjs';
import { EDGE, IN, PW, caption, title } from '../kit.mjs';

export const loop = 9;
export async function draw(c, k, project, format) {
  const { W, PH, wall } = format, { svg: words } = await caption(c, project, title(project), k.ink, format), paper = `<rect width="${PW}" height="${PH}" fill="${k.orange}"/>`;
  if (!wall) return { art: paper, words }; // this is the one inside the picture

  // the window shows the wall; there, at (x, y), is this poster again, s times smaller
  const { href, high, at: [px, py] } = await wall(), top = 20, s = IN / W, h = num(high * s), x = EDGE + s * px, y = top + s * py;
  const centre = `${num(x / (1 - s))}px ${num(y / (1 - s))}px`; // the only point that never moves
  c.keys('zoom', range(33, i => [i / 32 * loop, `transform:scale(${Math.round((1 / s) ** (i / 32) * 1e4) / 1e4})`]), { extra: `transform-origin:${centre}` });
  c.def(`<clipPath id="window"><rect x="${EDGE}" y="${top}" width="${IN}" height="${h}"/></clipPath><g id="wall"><rect x="${EDGE}" y="${top}" width="${IN}" height="${h}" fill="#0B0B0D"/><image x="${EDGE}" y="${top}" width="${IN}" height="${h}" href="${href}"/></g>`);
  let inside = ''; for (let i = 0; s ** i > 0.03; i++) // until it is too small to be seen
    inside = `<use href="#wall"/><g transform="translate(${num(x)} ${num(y)}) scale(${Math.round(s * 1e5) / 1e5})">${inside}</g>`;
  return { art: `${paper}<g clip-path="url(#window)"><g class="zoom">${inside}</g></g>`, words };
}
