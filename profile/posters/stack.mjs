// Stack: three strips of tape stuck across the page. The names run along them, every logo in its own colours.
import { Card, font, logo, num, range } from './card.mjs';
import { CAP, word } from './kit.mjs';

const HOLES = { javascript: '#000', typescript: '#fff', php: '#fff', c: '#fff' }; // the letters of these logos are holes: this is what shows through
const TALL = 58, CHIP = 40, SIZE = 33, GAP = 30, START = 18;

export async function stack(k, { config, W, phone }) {
  const list = config.stack, f = await font('poster'), card = new Card({ width: W, height: 258, title: 'Stack', desc: list.map(s => s.name).join(', ') });
  const strips = [
    { y: 50, angle: -2.1, paper: k.orange, ink: k.ink, secs: 38, back: false },
    { y: 130, angle: 1.7, paper: k.dark ? k.paper : k.black, ink: k.dark ? k.ink : k.white, secs: 44, back: true },
    { y: 207, angle: -1.1, paper: k.dark ? '#34343B' : k.peach, ink: k.dark ? k.white : k.ink, secs: 35, back: false },
  ], each = Math.ceil(list.length / strips.length);
  card.def('<linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".22"/><stop offset=".14" stop-color="#fff" stop-opacity="0"/><stop offset=".86" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>');

  strips.forEach(({ y, angle, paper, ink, secs, back }, i) => {
    const mine = list.slice(i * each, (i + 1) * each), rows = phone ? 2 : 1, first = Math.ceil(mine.length / rows), top = (TALL - CHIP) / 2; let x = 0, names = '', turn = 0;
    mine.forEach(({ name, icon }, j) => {
      if (j === first) { turn = x; names += `<g class="next${i}">`; }
      const text = name.toUpperCase(), hole = HOLES[icon];
      names += `<rect x="${num(x)}" y="${top}" width="${CHIP}" height="${CHIP}" rx="9" fill="#fff"/>${hole ? `<rect x="${num(x + 9)}" y="${top + 9}" width="${CHIP - 18}" height="${CHIP - 18}" fill="${hole}"/>` : ''}`
        + logo(icon, x + 7, top + 7, CHIP - 14) + word(f, text, SIZE, { x: x + CHIP + 11, y: TALL / 2 + SIZE * CAP / 2, fill: ink, tracking: 0.6 });
      x += CHIP + 11 + f.width(text, SIZE, 0.6) + GAP;
    });
    if (turn) names += '</g>';
    if (!x) return;
    // both ends are cut like tape from a dispenser
    const l = 9, r = W - 9, teeth = 7, t = TALL / teeth, down = range(teeth, j => `L${r + 5} ${num((j + 0.5) * t)}L${r} ${num((j + 1) * t)}`),
      up = range(teeth, j => `L${l - 5} ${num(TALL - (j + 0.5) * t)}L${l} ${num(TALL - (j + 1) * t)}`);
    const shape = `M${l} 0H${r}${down.join('')}H${l}${up.join('')}Z`, [from, to] = back ? [-x, 0] : [0, -x];
    card.def(`<g id="names${i}">${names}</g><clipPath id="strip${i}"><path d="${shape}"/></clipPath>`);
    card.rule('run' + i, `@keyframes run${i}{from{transform:translateX(${num(from)}px)}to{transform:translateX(${num(to)}px)}}.run${i}{animation:run${i} ${secs}s linear infinite}`);
    card.once('stick' + i, 'opacity:0;transform:scaleX(.02)', { dur: 0.75, delay: 0.1 + i * 0.14, extra: `transform-origin:${i % 2 ? W : 0}px 0` });
    // without motion the names stand still, as big as they can be with all of them on the strip: in a row, or in two on phones
    const all = Math.min(turn ? 0.62 : 1, (W - 2 * START) / (Math.max(turn, x - turn) - GAP)), high = TALL / (turn ? 2 : 1);
    card.calm += `.run${i}{transform:translate(${num(START * (1 - all))}px,${num(high / 2 - TALL / 2 * all)}px) scale(${Math.floor(all * 1000) / 1000})}`
      + (turn ? `.next${i}{transform:translate(${num(-turn)}px,${num(high / all)}px)}` : '');
    card.add(`<g transform="rotate(${angle} ${W / 2} ${y}) translate(0 ${y - TALL / 2})"><g class="stick${i}"><path d="${shape}" transform="translate(0 5)" fill="#000" opacity="${k.dark ? 0.45 : 0.16}"/><g clip-path="url(#strip${i})"><rect width="${W}" height="${TALL}" fill="${paper}"/>`
      + `<g class="run${i}">${range(Math.ceil(W / x) + 1, j => `<use${j ? ' class="again"' : ''} href="#names${i}" x="${num(j * x + START)}"/>`).join('')}</g><rect width="${W}" height="${TALL}" fill="url(#sheen)"/></g></g></g>`);
  });
  card.calm += '.again{display:none}';
  return card;
}
