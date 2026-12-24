// Leo, the lion that answers the first route of the API. His mane is in layers, like the code.
import { font, n1, num, polar, range } from '../card.mjs';
import { FIRM, OUT, PW, SOFT, caption, title } from '../kit.mjs';

export const loop = 9;
const X = 135, Y = 140, ROAR = 3.1, TURN = Math.PI * 2;
// a ring of pointed locks
const mane = (locks, inner, outer, half, shift) => range(locks, i => {
  const a = i * TURN / locks + shift, belly = (inner + outer) * 0.55;
  return `M${polar(a - half, inner)}Q${polar(a - half * 0.9, belly)} ${polar(a, outer)}Q${polar(a + half * 0.9, belly)} ${polar(a + half, inner)}Z`;
}).join('');
const both = svg => svg + `<g transform="scale(-1 1)">${svg}</g>`; // the same on the two sides of the face

export async function draw(c, k, project, format) {
  let art = `<rect width="${PW}" height="${format.PH}" fill="${k.black}"/><g transform="translate(${X} ${Y})">`;

  // the mane sways, and when he roars the outer layers follow the inner one
  [[14, 50, 127, 0.27, 0, k.deep, 9, 0.16], [14, 46, 107, 0.26, TURN / 28, k.orange, -11, 0.08],
    [14, 40, 86, 0.25, 0, k.peach, 8, 0]].forEach(([locks, inner, outer, half, shift, fill, sway, late], i) => {
    const t = ROAR + late;
    c.keys('sway' + i, [[[0, loop], 'transform:rotate(0)'], [loop / 4, `transform:rotate(${sway}deg)`], [loop * 0.75, `transform:rotate(${-sway}deg)`]],
      { ease: 'ease-in-out' });
    c.keys('beat' + i, [[[0, t], 'transform:none' + OUT], [t + 0.22, 'transform:scale(1.13)' + SOFT], [t + 0.45, 'transform:scale(1.07)' + SOFT],
      [t + 0.68, 'transform:scale(1.12)' + SOFT], [[t + 1.3, loop], 'transform:none']]);
    art += `<g class="beat${i}"><path class="sway${i}" d="${mane(locks, inner, outer, half, shift)}" fill="${fill}"/></g>`;
  });

  // the face, with a jaw that opens and eyes that blink
  const roar = open => [[[0, ROAR - 0.12], 'transform:none' + OUT], [[ROAR + 0.18, ROAR + 0.95], open + FIRM], [[ROAR + 1.25, loop], 'transform:none']],
    shut = 'transform:scaleY(.08)';
  c.keys('jaw', roar('transform:translateY(17px)')); c.keys('mouth', roar('transform:scaleY(2.3)'), { extra: 'transform-origin:0 26px' });
  c.keys('blink', [[[0, 1.6], 'transform:none'], [1.7, shut], [[1.82, 5.9], 'transform:none'], [6, shut], [6.1, 'transform:none'], [6.22, shut],
    [[6.34, loop], 'transform:none']], { extra: 'transform-origin:0 -10px' });
  const line = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  art += both(`<circle cx="-40" cy="-42" r="17" fill="${k.orange}"/><circle cx="-39" cy="-41" r="9" fill="${k.brown}"/>`)
    + '<path d="M-49-12C-49-50-28-60 0-60S49-50 49-12C49 18 32 40 0 44-32 40-49 18-49-12Z" fill="#FF8F4D"/>'
    + `<path class="jaw" d="M-16 30h32v14c0 11-7 17-16 17s-16-6-16-17z" fill="${k.cream}"/><path class="mouth" d="M-13 26h26v8c0 4-5 6-13 6s-13-2-13-6z" fill="${k.brown}"/>` + both(`<ellipse cx="-13" cy="26" rx="19" ry="14.5" fill="${k.cream}"/>`)
    + `<path d="M-12-38Q0-45 12-38L17 8H-17Z" fill="${k.peach}"/><path d="M-15 8Q0 1 15 8 12 19 0 24-12 19-15 8Z" fill="${k.ink}"/>`
    + line('M0 23v8M0 31q-7 7-15 3M0 31q7 7 15 3', k.ink, 2.4)
    + `<g class="blink">${both(`<path d="M-37-9Q-26-21-13-8-26 1-37-9Z" fill="${k.cream}"/><circle cx="-24.5" cy="-9.5" r="5.4" fill="${k.ink}"/><circle cx="-22.7" cy="-11.5" r="1.7" fill="${k.cream}"/>`)}</g>`
    + both(line('M-39-20Q-27-30-14-20', k.brown, 3.5) + line('M-22 24h.1M-17 30h.1M-27 30h.1', k.brown, 3)) + '</g>';

  // the question, typed letter by letter, and the answer
  const mono = await font('monoBold'), ask = 'GET /api/animals/1', [size, y] = format.phone ? [18, 303] : [11.4, 284], wide = mono.width(ask, size), left = X - wide / 2, at = t => num(t / loop * 100) + '%';
  c.def(`<clipPath id="typed"><rect class="typed" x="${n1(left)}" y="${n1(y - size * 1.23)}" width="${n1(wide + 1)}" height="${n1(size * 1.75)}"/></clipPath>`);
  c.rule('typed', `@keyframes typed{0%,${at(0.8)}{transform:scaleX(0);animation-timing-function:steps(${ask.length},end)}${at(2.4)},100%{transform:none}}.typed{animation:typed ${loop}s linear infinite;transform-origin:${n1(left)}px 0}`);
  c.keys('ask', [[[0, ROAR], 'opacity:1'], [[ROAR + 0.1, loop - 0.1], 'opacity:0'], [loop, 'opacity:1']]);
  c.keys('answer', [[[0, ROAR], 'opacity:0;transform:scale(.6)' + OUT], [[ROAR + 0.4, loop - 0.4], 'opacity:1;transform:none'],
    [[loop - 0.1, loop], 'opacity:0;transform:none']], { extra: `transform-origin:${X}px ${y}px` });
  art += `<g class="ask" opacity="0"><g clip-path="url(#typed)">${c.text(left, y, ask, { font: 'monoBold', size, fill: k.peach })}</g></g><g class="answer">${c.text(X, y, '"name": "Leo"', { font: 'monoBold', size: size + 1.2, fill: k.cream, anchor: 'middle' })}</g>`;
  return { art, words: (await caption(c, project, title(project), k.cream, format)).svg, black: true };
}
