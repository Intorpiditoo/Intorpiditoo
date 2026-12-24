// A technical drawing. The lathe turns a rough bar into the pin that is on the home page of the site.
import { font, n1, num, range, wrap } from '../card.mjs';
import { CAP, FIRM, OUT, PW, SOFT, title, word } from '../kit.mjs';

export const loop = 13;
const CY = 208, LEFT = 24, RIGHT = 246, ROUGH = 49; // the axis, the two ends, the radius of the rough bar
const PIN = [[24, 71, 22], [71, 137, 45], [137, 145, 14], [145, 184, 32], [184, 246, 20]]; // from, to, radius
// where the tool is, second by second: along the outline of the pin, from right to left
const CUT = [[1.1, 246, 20], [2.4, 184, 20], [2.5, 184, 32], [3.3, 145, 32], [3.4, 145, 14], [3.7, 137, 14], [3.8, 137, 45], [5.1, 71, 45],
  [5.25, 71, 22], [6.2, 24, 22]];

export async function draw(c, k, project, { PH, phone }) {
  const f = await font('poster'), bold = await font('sansBold');
  const grid = range(12, i => `M${(i + 1) * 20.5} 10V${PH - 10}`).join('') + range(Math.floor((PH - 36) / 20), i => `M10 ${10 + (i + 1) * 20}H260`).join('');
  let art = `<rect width="${PW}" height="${PH}" fill="${k.cream}"/><path d="${grid}" stroke="${k.peach}" stroke-opacity=".4" stroke-width=".7"/><rect x="10" y="10" width="250" height="${PH - 20}" fill="none" stroke="${k.ink}" stroke-width="1.4"/>`;
  let y = 22; title(project).split(' ').forEach((name, i) => {
    const size = 230 / f.width(name, 1);
    y += size * CAP;
    art += word(f, name, size, { x: 19, y, fill: i ? k.orange : k.ink });
    y += 7;
  });

  // the pin turning in the lathe
  c.def(`<clipPath id="thread"><rect x="190" y="${CY - 20}" width="56" height="40"/></clipPath>`);
  c.keys('screw', [[0, 'transform:none'], [1.6, 'transform:translateX(-7px)']], { loop: 1.6 });
  art += `<path d="M10 ${CY}H260" stroke="${k.deep}" stroke-width="1" stroke-dasharray="14 3 3 3"/><rect x="10" y="${CY - 34}" width="14" height="68" fill="${k.ink}"/>`
    + PIN.map(part => bar(...part, [k.orange, k.peach, k.deep])).join('')
    + `<g clip-path="url(#thread)"><path class="screw" d="${range(11, i => `M${186 + i * 7} ${CY - 21}l4 42`).join('')}" stroke="${k.brown}" stroke-width="2.2" fill="none"/></g>`
    + groove(c, 'key', { x: 88, radius: 45, w: 32, h: 9, fill: k.ink }) + groove(c, 'slot', { x: 156, radius: 32, w: 16, h: 7, fill: k.ink, delay: -0.5 });

  // what the tool has not reached yet is still a rough bar
  const long = RIGHT - LEFT, narrow = v => `transform:translateX(${LEFT}px) scaleX(${v}) translateX(${-LEFT}px)`;
  c.keys('rough', [[[0, CUT[0][0]], narrow(1)], ...CUT.slice(1).map(([t, x]) => [t, narrow(num((x - LEFT) / long))]), [loop - 1.3, narrow(0) + FIRM],
    [[loop - 0.4, loop], narrow(1)]]);
  c.def(`<clipPath id="rough"><rect class="rough" x="${LEFT}" width="${long}" height="${PH}" transform="translate(${LEFT} 0) scale(.0001 1) translate(${-LEFT} 0)"/></clipPath>`);
  art += `<g clip-path="url(#rough)">${bar(LEFT, RIGHT, ROUGH, ['#BDB2A9', '#DDD6D0', '#938880'])}<path d="M${LEFT} ${CY - ROUGH}H${RIGHT}M${LEFT} ${CY + ROUGH}H${RIGHT}" stroke="${k.ink}" stroke-width="1.4"/></g>`;

  // the tool, and the chips that fly off while it cuts
  const rest = 'transform:translate(258px,96px)', [start, stop] = [CUT[0][0], CUT.at(-1)[0]];
  c.keys('tool', [[[0, 0.7], rest + SOFT], ...CUT.map(([t, x, r]) => [t, `transform:translate(${x}px,${CY - r}px)`]),
    [6.5, 'transform:translate(24px,128px)' + SOFT], [[7.4, loop], rest]]);
  c.keys('chips', [[[0, start], 'opacity:0'], [[start + 0.02, stop], 'opacity:1'], [[stop + 0.02, loop], 'opacity:0']]);
  c.keys('chip', [[0, 'transform:none;opacity:1'], [0.42, 'transform:translate(16px,-20px) rotate(120deg);opacity:0']], { loop: 0.42 });
  c.keys('curl', [[0, 'transform:none;opacity:1'], [0.55, 'transform:translate(24px,-9px) rotate(-160deg);opacity:0']], { loop: 0.55 });
  c.def('<clipPath id="room"><rect x="10.7" y="134" width="248.6" height="170"/></clipPath>');
  const chip = (cls, d, color) => `<path class="${cls}" d="${d}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>`;
  art += `<g clip-path="url(#room)"><g class="tool" transform="translate(258 96)"><path d="M-3-10h16v-80h-16z" fill="${k.ink}"/><path d="M0 0l-6-13h15z" fill="${k.deep}" stroke="${k.cream}" stroke-width="1"/><g class="chips" opacity="0">${chip('chip', 'M3-2q7-7 9 1', k.deep)}${chip('curl', 'M4 0q6-5 8 2', k.orange)}</g></g></g>`;

  // the sizes, once the piece is ready
  const size = (l, r) => `<path d="M${l} 280H${r}M${l} 275v10M${r} 275v10" stroke="${k.ink}" fill="none"/><path d="M${l} 280l6-2.3v4.6zM${r} 280l-6-2.3v4.6z" fill="${k.ink}"/><rect x="${(l + r) / 2 - 11}" y="274" width="22" height="12" fill="${k.cream}"/>`
    + c.text((l + r) / 2, 284, r - l, { font: 'sansBold', size: 10.5, fill: k.ink, anchor: 'middle' });
  c.keys('sizes', [[[0, 6.6], 'opacity:0;transform:translateY(8px)' + OUT], [[7.2, loop - 1.4], 'opacity:1;transform:none'],
    [[loop - 1.1, loop], 'opacity:0;transform:none']]);
  art += `<g class="sizes"><path d="M24 234v52M71 256v30M137 256v30M184 244v42M246 232v54" stroke="${k.ink}" stroke-opacity=".45" stroke-width=".8"/>${[[24, 71], [71, 137], [145, 184], [184, 246]].map(([l, r]) => size(l, r)).join('')}</g>`;

  // the box with the data, as on every drawing: what it is, then what it is made with, two cells in a row
  const [top, first, high, lead, small] = phone ? [322, 26, 20.5, 25, 18.5] : [304, 17, 12.6, 16.2, 12], lines = wrap(bold, project.description, high, 228, phone ? 7 : 4),
    made = [project.language, ...project.tags].slice(0, 4), line = top + first - 5 + lines.length * lead, half = (PH - 10 - line) / 2;
  if (phone) made.push(...made.splice(2).sort((a, b) => b.length - a.length)); // the words are bigger there: the shorter one goes last, away from the corner that lifts
  art += `<path d="M10 ${top}H260V${PH - 10}H10z" fill="${k.cream}" stroke="${k.ink}" stroke-width="1.4"/><path d="M10 ${n1(line)}H260M10 ${n1(line + half)}H260M135 ${n1(line)}V${PH - 10}" stroke="${k.ink}" fill="none"/>`;
  const words = lines.map((text, i) => c.text(21, top + first + i * lead, text, { font: 'sansBold', size: high, fill: k.ink })).join('')
    + made.map((text, i) => c.text(21 + i % 2 * 125, line + half * (Math.floor(i / 2) + 0.5) + small / 3, text, { size: small, fill: k.ink })).join('');
  return { art, words };
}

// A round bar seen from the side: light above, shade below.
const bar = (l, r, radius, [mid, light, shade]) => [[-1, 2, mid], [-0.62, 0.3, light],
  [0.45, 0.55, shade]].map(([from, high, fill]) => `<rect x="${l}" y="${n1(CY + radius * from)}" width="${r - l}" height="${n1(radius * high)}" fill="${fill}"/>`).join('');
// A groove that goes round with the bar.
function groove(c, id, { x, radius, w, h, fill, delay = 0 }) {
  const secs = 1.6, turn = range(9, i => {
    const a = Math.PI * (i / 8 - 0.5);
    return [i / 8 * secs / 2, `transform:translateY(${n1(radius * Math.sin(a))}px) scaleY(${num(Math.max(0.04, Math.cos(a)))});opacity:1`];
  });
  c.keys(id, [...turn, [secs * 0.505, `transform:translateY(${radius}px) scaleY(.04);opacity:0`], [secs, `transform:translateY(${-radius}px) scaleY(.04);opacity:0`]],
    { loop: secs, delay, extra: `transform-origin:0 ${CY}px` });
  return `<rect class="${id}" x="${x}" y="${n1(CY - h / 2)}" width="${w}" height="${h}" rx="${n1(h / 2)}" fill="${fill}" opacity=".8"/>`;
}
