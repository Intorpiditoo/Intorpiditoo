// The header: a big poster pasted in three sheets. Every 12 seconds the same poster, in the inks of the other theme, is pasted over it.
import { Card, W, font, num, polar, portrait, range } from './card.mjs';
import { CAP, SOFT, balance, word } from './kit.mjs';

const LOOK = {
  dark: { page: '#0E0E10', word: ['#FF8540', '#F0560A'], text: '#F2F1EE', soft: '#C4C3C0', seal: ['#FF6B1A', '#1A0E06'], glow: ['#FF6B1A', 0.55] },
  light: { page: '#FF6B1A', word: ['#FFF6EE', '#FFE6D2'], text: '#1A0E06', soft: '#1A0E06', seal: ['#1A0E06', '#FFF6EE'], glow: ['#FFD0A8', 0.75] },
};
const H = 420, SHEETS = 3, SHEET = W / SHEETS, LOOP = 24, HALF = LOOP / 2;

export async function header(k, { config }) {
  const { name, role, age, place, study } = config, looks = { a: LOOK[k.dark ? 'dark' : 'light'], b: LOOK[k.dark ? 'light' : 'dark'] };
  const card = new Card({ height: H, title: name, desc: `${role}. ${age} years old, ${place}. ${study.join(' ')}.`, loop: LOOP });
  const f = await font('poster'), margin = 24, size = Math.min((W - 2 * margin) / f.width(name, 1), 250), cap = size * CAP;
  const me = await portrait(config.photo, 324), left = balance(await font('wide'), role, 3), right = [place, ...study];

  // the same poster twice: "a" in the inks of this theme, "b" in the other ones
  card.def(`<image id="me" x="${num(W / 2 - me.width * 0.508)}" y="${H - me.height}" width="${num(me.width)}" height="${me.height}" href="${me.href}"/>`);
  for (const [id, look] of Object.entries(looks)) {
    card.def(`<linearGradient id="ink${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${num(-cap)}" x2="0" y2="0"><stop stop-color="${look.word[0]}"/><stop offset="1" stop-color="${look.word[1]}"/></linearGradient>`
      + `<radialGradient id="glow${id}"><stop stop-color="${look.glow[0]}" stop-opacity="${look.glow[1]}"/><stop offset="1" stop-color="${look.glow[0]}" stop-opacity="0"/></radialGradient>`);
    card.def(`<g id="poster${id}"><rect width="${W}" height="${H}" fill="${look.page}"/>${word(f, name, size, { x: W / 2, y: 32 + cap, fill: `url(#ink${id})`, anchor: 'middle' })}`
      + `<ellipse cx="${W / 2}" cy="300" rx="215" ry="200" fill="url(#glow${id})"/><use href="#me"/>`
      + left.map((t, i) => card.text(26, 340 + (i + 3 - left.length) * 27, t, { font: 'wide', size: 25, fill: look.text, tracking: -0.4 })).join('')
      + right.map((t, i) => card.text(W - 26, 344 + (i + 3 - right.length) * 25, t,
        { font: 'sansBold', size: 18, fill: i ? look.soft : look.text, anchor: 'end' })).join('')
      + range(SHEETS - 1, i => `<path d="M${(i + 1) * SHEET} 0V${H}" stroke="#000" stroke-opacity=".16"/><path d="M${(i + 1) * SHEET + 1} 0V${H}" stroke="#fff" stroke-opacity=".09"/>`).join('') + '</g>');
  }
  card.def(`<g id="around">${circle(await font('sansBold'), `years old • ${place} • `.toUpperCase(), 36.75)}</g>`);
  const sticker = (id, cls = '') => seal(card, looks[id].seal, f, { x: W - 76, y: 262, r: 50, big: String(age), cls });

  // the paper seen from the back, the shadow under a roll, the headlights
  const corner = 60, stops = list => list.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
  card.def(`<linearGradient id="roll" x1="0" y1="0" x2="0" y2="1">${stops([[0, '#A99B8E'], [0.3, '#FFFDFA'], [0.62, '#DACDC1'], [1, '#6E6259']])}</linearGradient>`
    + `<linearGradient id="fall" x1="0" y1="0" x2="0" y2="1">${stops([[0, '#000', 0.42], [1, '#000', 0]])}</linearGradient>`
    + `<linearGradient id="beam">${stops([[0, '#fff', 0], [0.5, '#FFF3E2', 0.2], [1, '#fff', 0]])}</linearGradient>`
    + `<linearGradient id="back" gradientUnits="userSpaceOnUse" x1="${W - corner}" y1="${corner}" x2="${W - corner / 2}" y2="${corner / 2}">${stops([[0, '#CFC4B9'], [0.7, '#fff'], [1, '#E9E1D9']])}</linearGradient>`);

  // One poster going up, from second s: the sheets unroll from the top one after the other, then the sticker lands.
  // Later the upper corner comes off for a moment and shows what was there before.
  const paste = (id, s) => {
    const glide = ';animation-timing-function:cubic-bezier(.45,0,.25,1)', dur = 1.3, start = i => s + 0.15 + i * 0.24, below = `transform:translateY(${H + 24}px)`;
    const peel = [[0, 0.001], [s + 6.6, 0.001], [s + 7.3, 1], [s + 7.8, 0.72], [s + 8.4, 1.12], [s + 9, 0.8], [s + 9.8, 0.001], [LOOP, 0.001]];
    range(SHEETS, i => {
      card.keys(`sheet${id}${i}`, [[[0, start(i)], 'transform:scaleY(0)' + glide], [[start(i) + dur, LOOP], 'transform:none']]);
      card.keys(`roll${id}${i}`,
        [[[0, start(i) - 0.05], 'transform:translateY(0);opacity:0'], [start(i), 'transform:translateY(0);opacity:1' + glide], [start(i) + dur, below + ';opacity:1'],
          [[start(i) + dur + 0.01, LOOP], below + ';opacity:0']]);
      card.keys(`thin${id}${i}`, [[[0, start(i)], 'transform:none' + glide], [[start(i) + dur, LOOP], 'transform:scaleY(.45)']]);
    });
    card.keys('peel' + id, peel.map(([t, v]) => [t, `transform:translate(${num(-corner * v / 2)}px,${num(corner * v / 2)}px)${SOFT}`]));
    card.keys('flap' + id, peel.map(([t, v]) => [t, `transform:scale(${v})${SOFT}`]), { extra: `transform-origin:${W}px 0` });
    card.keys('stick' + id, [[[0, s + 1.85], 'opacity:0;transform:scale(1.8) rotate(26deg);animation-timing-function:cubic-bezier(.3,0,.2,1.25)'],
      [[s + 2.3, LOOP], 'opacity:1;transform:none']]);
    card.def(`<clipPath id="down${id}">${range(SHEETS, i => `<rect class="sheet${id}${i}" x="${i * SHEET}" width="${SHEET + 0.4}" height="${H}"${id === 'b' ? ' transform="scale(1 0)"' : ''}/>`).join('')}</clipPath>`
      + `<clipPath id="corner${id}"><path class="peel${id}" d="M${W + 80} 80V${H + 80}H-900V-846H0z"/></clipPath>`);
    return `<g clip-path="url(#corner${id})"><use href="#poster${id}" clip-path="url(#down${id})"/></g>`
      + `<path class="flap${id}" transform="translate(${W} 0) scale(.001) translate(${-W} 0)" d="M${W - corner} 0L${W} ${corner}L${W - corner + 5} ${corner - 5}Z" fill="url(#back)"/>`
      + range(SHEETS, i => `<g class="roll${id}${i}" opacity="0"><rect x="${i * SHEET}" y="10" width="${SHEET}" height="34" fill="url(#fall)"/><rect class="thin${id}${i}" x="${i * SHEET}" y="-14" width="${SHEET}" height="28" fill="url(#roll)"/></g>`).join('')
      + `<g class="see${id}"${id === 'b' ? ' opacity="0"' : ''}>${sticker(id, 'stick' + id)}</g>`;
  };
  card.keys('seeb', [[[0, HALF + 1.8], 'opacity:0'], [[HALF + 1.85, LOOP], 'opacity:1']]);
  // the older poster is drawn only when something can show it: while it gets covered, and behind the loose corner
  card.keys('older', [[[0, 2.2], 'visibility:visible'], [[2.3, 6.4], 'visibility:hidden'], [[6.5, 9.9], 'visibility:visible'], [[10, LOOP], 'visibility:hidden']]);
  // a car goes by, with its headlights on the wall
  const away = `transform:translateX(${W + 160}px)`, here = 'transform:translateX(-420px)';
  card.keys('car', [[[0, 3.6], here], [[5.3, HALF + 3.6], away], [HALF + 3.61, here], [[HALF + 5.3, LOOP], away]]);
  card.def(`<clipPath id="page"><rect width="${W}" height="${H}"/></clipPath>`);
  return card.add(`<g clip-path="url(#page)"><g class="older" visibility="hidden"><use href="#posterb"/>${sticker('b')}</g>${paste('a', 0)}${paste('b', HALF)}<path class="car" transform="translate(-420 0)" d="M90 0H350L260 ${H}H0Z" fill="url(#beam)"/></g>`);
}

// A round sticker, with the words of #around that turn along its edge.
function seal(card, [paper, ink], f, { x, y, r, big, cls }) {
  const teeth = 26, size = r * 0.92, edge = range(teeth * 2, i => polar(i * Math.PI / teeth, i % 2 ? r * 0.93 : r)).join('L');
  card.keys('spin', [[0, 'transform:rotate(0)'], [LOOP, 'transform:rotate(360deg)']]);
  return `<g transform="translate(${num(x)} ${num(y)})"><g${cls ? ` class="${cls}"` : ''}><g class="spin"><path d="M${edge}Z" fill="${paper}"/><use href="#around" fill="${ink}"/></g>`
    + `<g transform="rotate(-8)">${word(f, big, size, { y: size * 0.344, fill: ink, anchor: 'middle' })}</g></g></g>`;
}
// Words all the way around a circle, one outline for each letter: Firefox cannot stretch a text along a path.
function circle(f, text, radius) {
  const length = 2 * Math.PI * radius, size = Math.min(12.4, length / f.width(text, 1)), gap = (length - f.width(text, size)) / text.length;
  return f.letters(text, size, gap).filter(letter => letter.d).map(({ x, width, d }) => {
    const middle = x + width / 2;
    return `<path transform="rotate(${num(middle / length * 360)}) translate(${num(-middle)} ${-radius})" d="${d}"/>`;
  }).join('');
}
