// The line at the bottom of the terminal, on a poster as wide as the wall. The orange is the 5-hour limit:
// every request typed in the prompt uses some more of it, until it starts again.
import { font, num, range, wrap } from '../card.mjs';
import { CAP, EDGE, FIRM, OUT, title, word } from '../kit.mjs';

export const loop = 17, wide = phone => (phone ? 478 : 240);
// the requests this line was made with, the share of the limit gone before and after each one, and what it cost: 15 cents a point
const ASKED = ['show me the limits', 'add what they cost', 'make it compact', 'now the model too', 'and its effort', 'publish it'];
const USED = [8, 23, 42, 58, 71, 84, 93], WEEK = 16, money = points => (points * 0.15).toFixed(2).replace('.', ',') + ' $';
const sent = i => 1.7 + i * 2.25, LAST = ASKED.length - 1, END = sent(LAST) + 2.3; // when a request leaves, and when the limit starts again
const STILL = 2; // without motion: the third request, just typed
// the little Claude of Claude Code, made of blocks as it is there: 16 wide, 10 high
const CLAUDE = 'M2 0H14V4H16V6H14V8H13V10H12V8H11V10H10V8H6V10H5V8H4V10H3V8H2V6H0V4H2Z', EYES = [4, 11];

export async function draw(c, k, project, { W, PH, phone }) {
  const f = await font('poster'), bold = await font('sansBold'), sans = await font('sans'), tags = [project.language, ...project.tags].join(', '), IN = W - 2 * EDGE, name = title(project), lines = phone ? name.split(' ') : [name],
    size = IN / Math.max(...lines.map(l => f.width(l, 1))), cap = size * CAP;
  const [head, big, lead, small, mono] = phone ? [28, 21, 26, 18.5, 20] : [24, 13.4, 17.6, 12.4, 16], u = mono * 0.6, row = mono * 1.7; // u: a letter of the terminal

  // from the top: the name, what it is, the prompt between two lines, the status line, which on a computer stops before the corner that lifts
  const names = lines.map((_, i) => head + cap + i * (cap + 12)), about = wrap(bold, project.description, big, phone ? IN : 560), first = names.at(-1) + (phone ? 41 : 28);
  const box = first + (about.length - 1) * lead + (phone ? 56 : 20), prompt = box + mono * 1.23, floor = box + mono * 1.85, line = floor + mono * 1.6;
  const bar = (IN - (phone ? 23 * u : 57 * u + 30)) / 2, x5 = EDGE + 3 * u, end5 = x5 + bar + u, x7 = end5 + 15 * u, end7 = x7 + bar + u,
    [xc, yc, xm] = phone ? [EDGE, line + 32, x7 - 3 * u] : [end7 + 6 * u, line, end7 + 25 * u], left = EDGE + 2 * u; // the cost and the model go below on phones, as in a narrow terminal, the model under the 7 days

  // the little Claude sits on the prompt, between the two texts, or on phones on the second word; its eyes follow the edge of the orange, and turn more the further it is
  const [s, from, to, cy] = phone ? [6, EDGE + f.width(lines[0], size), W - EDGE, names[1] - cap] : [5, EDGE + 560, W - EDGE - sans.width(tags, small), box], cx = Math.round((from + to) / 2);
  const eyes = i => { const d = USED[i] / 100 * W - cx; return num(Math.sign(d) * (Math.abs(d) / (d < 0 ? cx : W - cx)) ** 0.6 * 1.7 * s); };

  // what changes when a request leaves: at(i) is how it is after i of them
  const steps = (id, at, extra = '') => c.keys(id, [[[0, sent(0)], at(0) + OUT],
    ...ASKED.map((_, i) => [[sent(i) + 0.9, i < LAST ? sent(i + 1) : END], at(i + 1) + (i < LAST ? OUT : FIRM)]), [[END + 0.9, loop], at(0)]], { extra });
  steps('used', i => `transform:translateX(${num(USED[i] / 100 * W)}px)`);
  steps('roll', i => `transform:translateY(${num(-i * row)}px)`);
  steps('five', i => `transform:scaleX(${USED[i] / 100})`, `transform-origin:${num(x5)}px 0`);
  steps('week', i => `transform:scaleX(${(WEEK + i) / 100})`, `transform-origin:${num(x7)}px 0`);
  steps('eyes', i => `transform:translateX(${eyes(i)}px)`);
  c.keys('wink', [[0, 'transform:none'], ...[1.1, 5.3, 9.4, 12.2, END + 0.3, END + 1.15].flatMap(t => [[t, 'transform:none'], [[t + 0.07, t + 0.12], 'transform:scaleY(.12)'], [t + 0.2, 'transform:none']]), [loop, 'transform:none']], { extra: `transform-origin:0 ${num(cy - 7 * s)}px` });
  c.keys('hop', [[[0, END + 0.1], 'transform:none' + OUT], [END + 0.32, `transform:translateY(${-2 * s}px);animation-timing-function:cubic-bezier(.5,0,.9,.5)`], [[END + 0.52, loop], 'transform:none']]);
  c.keys('tone', [[[0, sent(3)], `fill:${k.orange}`], [[sent(3) + 0.4, sent(5)], 'fill:#FFA62B'], [[sent(5) + 0.4, END], 'fill:#F0430F'], [[END + 0.6, loop], `fill:${k.orange}`]]);
  c.keys('bell', [[[0, END - 0.3], 'transform:none' + OUT], [END, 'transform:scale(1.3)' + FIRM], [[END + 0.6, loop], 'transform:none']],
    { extra: `transform-origin:${num(end5 + 4.6 * u)}px ${num(line - mono * 0.36)}px` });

  // the prompt: the letters come out from behind an edge that moves with the cursor, and the cursor blinks when nobody is typing
  const typed = letters => `transform:translateX(${num(letters * u)}px)`, long = i => ASKED[i].length, start = i => sent(i) - 0.35 - long(i) * 0.055;
  c.keys('typed', [[0, typed(0)], ...ASKED.flatMap((_, i) => [[start(i), `${typed(0)};animation-timing-function:steps(${long(i)},end)`],
    [[sent(i) - 0.35, sent(i)], typed(long(i))], [sent(i) + 0.01, typed(0)]]), [loop, typed(0)]]);
  c.keys('ask', [...ASKED.map((_, i) => [[i ? sent(i - 1) + 0.04 : 0, sent(i) + 0.02], `transform:translateY(${num(-i * row)}px)`]), [[sent(LAST) + 0.04, loop], 'transform:none']]);
  c.keys('blink', [[0, 'opacity:1'], ...[...ASKED.map((_, i) => sent(i) + 0.5), END - 0.7, END + 0.5].flatMap(t => [[t, 'opacity:1'], [[t + 0.01, t + 0.4], 'opacity:0'],
    [t + 0.41, 'opacity:1']]), [loop, 'opacity:1']]);

  // the edge of the orange, the edge of the typed letters, the windows the rolling rows are seen through
  const move = (x, y) => `transform="translate(${num(x)} ${num(y)})"`, spent = move(USED[STILL] / 100 * W, 0), rolled = move(0, -STILL * row), wrote = move(long(STILL) * u, 0);
  const view = (id, y) => `<clipPath id="${id}"><rect y="${num(y - mono * 1.05)}" width="${W}" height="${num(mono * 1.5)}"/></clipPath>`;
  c.def(`<clipPath id="gone"><rect class="used" x="${-W}" width="${W}" height="${PH}" ${spent}/></clipPath><clipPath id="free"><rect class="used" width="${W}" height="${PH}" ${spent}/></clipPath>`
    + `<clipPath id="typed"><rect class="typed" x="${num(left - W)}" y="${num(box)}" width="${W}" height="${num(floor - box)}" ${wrote}/></clipPath>${view('ask', prompt)}${view('row', line)}${phone ? view('below', yc) : ''}`);

  // all the words, in the inks of one of the two papers
  const words = ({ ink, soft, used, track, paper }) => {
    const claude = `<g class="hop"><path transform="translate(${num(cx - 8 * s)} ${num(cy - 10 * s)}) scale(${s})" d="${CLAUDE}" fill="${used}"/><g ${paper}><g class="eyes" ${move(eyes(STILL), 0)}><g class="wink">`
      + EYES.map(x => `<rect x="${num(cx + (x - 8) * s)}" y="${num(cy - 8 * s)}" width="${s}" height="${2 * s}"/>`).join('') + '</g></g></g></g>';
    const say = (x, y, text, fill = ink, look = 'mono') => c.text(x, y, text, { font: look, size: mono, fill }), rows = fn => `<g class="roll" ${rolled}>${USED.map((n, i) => fn(n, i, i * row)).join('')}</g>`;
    const meter = (id, x, share) => ['', ` class="${id}" transform="scale(${share / 100} 1)"`].map((part, i) =>
      `<rect${part} x="${num(x)}" y="${num(line - mono * 0.42)}" width="${num(bar)}" height="${phone ? 3 : 2.4}" fill="${i ? used : track}"/>`).join('');
    const shares = rows((n, i, y) => say(end5, line + y, n + '%', used, 'monoBold') + say(end7, line + y, WEEK + i + '%', used, 'monoBold'));
    const costs = rows((n, i, y) => say(xc, yc + y, money(n), ink, 'monoBold') + say(xc + (money(n).length + 1) * u, yc + y, `(${money(n - (USED[i - 1] ?? 0))})`, soft));
    return claude + lines.map((l, i) => word(f, l, size, { x: EDGE - 1, y: names[i], fill: ink })).join('') + about.map((l, i) => c.text(EDGE, first + i * lead, l, { font: 'sansBold', size: big, fill: ink })).join('')
      + c.text(phone ? EDGE : W - EDGE, phone ? box - 23 : first, tags, { size: small, fill: ink, anchor: phone ? '' : 'end' })
      + `<path d="M${EDGE} ${num(box)}H${W - EDGE}M${EDGE} ${num(floor)}H${W - EDGE}" stroke="${soft}" stroke-opacity=".6"/>` + say(EDGE, prompt, '>', soft)
      + `<g clip-path="url(#ask)"><g clip-path="url(#typed)"><g class="ask" ${rolled}>${ASKED.map((t, i) => say(left, prompt + i * row, t)).join('')}</g></g></g>`
      + `<g class="blink"><rect class="typed" x="${num(left + 1)}" y="${num(prompt - mono * 0.86)}" width="${num(u - 1)}" height="${num(mono * 1.12)}" fill="${ink}" ${wrote}/></g>`
      + say(EDGE, line, '5h', soft) + meter('five', x5, USED[STILL]) + `<g class="bell">${say(end5 + 4 * u, line, '18:30', soft)}</g>` + say(x7 - 3 * u, line, '7g', soft) + meter('week', x7, WEEK + STILL)
      + `<g clip-path="url(#row)">${shares}</g><g clip-path="url(#${phone ? 'below' : 'row'})">${costs}</g>` + say(xm, yc, 'Opus 5.6') + say(xm + 9 * u, yc, 'max', soft);
  };
  return {
    art: `<rect width="${W}" height="${PH}" fill="${k.black}"/><g class="tone" fill="${k.orange}"><rect class="used" x="${-W}" width="${W}" height="${PH}" ${spent}/></g>`,
    words: `<g clip-path="url(#free)">${words({ ink: k.cream, soft: '#B2ABA4', used: k.orange, track: '#4A413B', paper: `fill="${k.black}"` })}</g><g clip-path="url(#gone)">${words({ ink: k.ink, soft: k.ink, used: k.ink, track: k.ink + '40', paper: `class="tone" fill="${k.orange}"` })}</g>`,
    black: true,
  };
}
