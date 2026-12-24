// A cloud crosses the sun, rains where you are, and leaves.
import { n1, num, polar, range } from '../card.mjs';
import { OUT, SOFT, caption, title } from '../kit.mjs';

export const loop = 14;
// The cloud makes the whole trip in one curve, a little slower in the middle. Light and rain follow it: reach(x) is the second it gets to x.
const TRIP = { start: 1.4, end: 12, from: 300, to: -145, curve: [0.3, 0.5, 0.7, 0.5] };
function reach(x) {
  const { start, end, from, to, curve: [x1, y1, x2, y2] } = TRIP, bezier = (s, p, q) => 3 * (1 - s) ** 2 * s * p + 3 * (1 - s) * s * s * q + s ** 3,
    way = (from - x) / (from - to);
  let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (bezier(mid, y1, y2) < way) lo = mid; else hi = mid; }
  return start + (end - start) * bezier(lo, x1, x2);
}

export async function draw(c, k, project, format) {
  const X = 135, Y = 128, sky = 'M0 0H270V231C232 267 194 271 146 245S46 219 0 257Z';

  // while the cloud covers the sun, the rays get shorter and the sky darker
  const covered = [reach(225), reach(110)], clear = [reach(20), reach(-85)],
    shade = (none, full) => [[[0, covered[0]], none + SOFT], [[covered[1], clear[0]], full + SOFT], [[clear[1], loop], none]];
  const rays = range(20, i => { const a = i * Math.PI / 10; return `M${polar(a - 0.085, 64)}L${polar(a, i % 2 ? 86 : 108)}L${polar(a + 0.085, 64)}Z`; }).join('');
  c.keys('turn', [[0, 'transform:rotate(0)'], [48, 'transform:rotate(360deg)']], { loop: 48 }); c.keys('shy', shade('transform:none', 'transform:scale(.8)'));
  c.keys('dim', shade('opacity:0', 'opacity:.3'));
  let art = `<path d="${sky}" fill="${k.peach}"/><g transform="translate(${X} ${Y})"><g class="shy"><path class="turn" d="${rays}" fill="${k.cream}"/></g><circle r="57" fill="${k.orange}"/></g><path class="dim" d="${sky}" fill="${k.brown}" opacity="0"/>`
    + `<path d="M-4 256L0 252C46 214 98 214 146 240S232 262 270 226l4-4V249L270 251C246 267 216 283 164 271S58 251 0 281L-4 283Z" fill="${k.deep}"/>`;

  // where you are
  const up = 'transform:translateY(-13px);animation-timing-function:cubic-bezier(.5,0,.9,.6)';
  c.keys('hop', [[[0, 0.5], 'transform:none' + OUT], [0.75, up], [[1, 12.4], 'transform:none' + OUT], [12.65, up], [[12.9, loop], 'transform:none']]);
  c.keys('here', [[0, 'transform:scale(.2);opacity:.9'], [2.4, 'transform:scale(1);opacity:0']], { loop: 2.4, extra: 'transform-origin:56px 231px' });
  art += `<ellipse class="here" cx="56" cy="231" rx="30" ry="8" fill="none" stroke="${k.cream}" stroke-width="2"/><g class="hop"><path d="M56 231c-4-9-14-15-14-27a14 14 0 0 1 28 0c0 12-10 18-14 27z" fill="${k.cream}"/><circle cx="56" cy="203.5" r="5.5" fill="${k.deep}"/></g>`;

  // The rain is one long shower that falls once: born behind the cloud, gone behind the hill, so nothing starts again in sight.
  // Every column is a dashed line that slides along itself. The near drops are bigger and faster than the far ones.
  const top = 8, tall = 142, lean = 0.25, slant = Math.hypot(1, lean), wet = [reach(165), reach(-5)], late = [0, 0.55, 0.2, 0.8, 0.35, 0.7, 0.1, 0.5, 0.9, 0.3, 0.65];
  c.def(`<clipPath id="below"><rect x="-60" y="${top}" width="200" height="${tall}"/></clipPath>`);
  const drops = (id, { left, step, dash, gap, speed, width, opacity }) => {
    const period = dash + gap, long = Math.round((wet[1] - wet[0]) * speed / period) * period - gap, way = long + tall + period,
      x = (i, y) => n1(left + i * step - lean * (y - 22));
    c.keys(id, [[[0, wet[0]], 'transform:none'], [[wet[0] + way / speed, loop], `transform:translate(${num(-lean * way)}px,${num(way)}px)`]]);
    const lines = late.map((part, i) => { const y = top - width - part * period; return `M${x(i, y - long)} ${n1(y - long)}L${x(i, y)} ${n1(y)}`; }).join('');
    return `<path class="${id}" d="${lines}" stroke-width="${width}" stroke-dasharray="${num(dash * slant)} ${num(gap * slant)}" opacity="${opacity}"/>`;
  };
  const rain = drops('far', { left: 7, step: 9.6, dash: 8, gap: 32, speed: 112, width: 1.7, opacity: 0.55 })
    + drops('near', { left: 2, step: 10.2, dash: 13, gap: 43, speed: 150, width: 2.8, opacity: 1 });

  c.keys('cloud', [[[0, TRIP.start], `transform:translateX(${TRIP.from}px);animation-timing-function:cubic-bezier(${TRIP.curve})`],
    [[TRIP.end, loop], `transform:translateX(${TRIP.to}px)`]]);
  c.keys('float', [[[0, 4], 'transform:none'], [2, 'transform:translateY(-4px)']], { loop: 4, ease: 'ease-in-out' });
  art += `<g transform="translate(0 134)"><g class="cloud" transform="translate(172 -30)"><g clip-path="url(#below)" stroke="${k.ink}" stroke-linecap="round" fill="none">${rain}</g>`
    + `<path class="float" d="M-6 22a22 22 0 0 1 2-44 34 34 0 0 1 63-12 27 27 0 0 1 43 16 20.5 20.5 0 0 1 14 40z" fill="${k.ink}"/></g></g>`
    + `<path d="M-4 278L0 276C58 246 112 254 164 266S246 262 270 246l4-3V${format.PH + 4}H-4Z" fill="${k.black}"/>`;
  return { art, words: (await caption(c, project, title(project), k.cream, format)).svg, black: true };
}
