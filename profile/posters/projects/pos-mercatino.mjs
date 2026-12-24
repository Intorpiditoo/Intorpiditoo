// A stall at night, under the snow. The till prints a receipt, with products and prices of the real app.
import { n1, num, random, range } from '../card.mjs';
import { PW, caption, title } from '../kit.mjs';

export const loop = 11;
const X = 58, WIDE = 154, SLOT = 268, TALL = 144; // the receipt, and the height of the slot it comes out of

export async function draw(c, k, project, format) {
  let art = `<rect width="${PW}" height="${format.PH}" fill="${k.black}"/>`;

  // snow: two layers that fall at their own pace, each drawn twice so that it never ends
  const rnd = random(11), sky = 320;
  const flakes = r => range(16, () => {
    const x = rnd() * PW, y = rnd() * sky, q = r * (0.7 + rnd() * 0.6), d = n1(2 * q);
    return [0, sky].map(o => `M${n1(x - q)} ${n1(y + o)}a${n1(q)} ${n1(q)} 0 1 0 ${d} 0a${n1(q)} ${n1(q)} 0 1 0 -${d} 0`).join('');
  }).join('');
  const layers = [[1.1, 15, 0.45], [1.9, 9, 0.8]].map(([r, secs, opacity], i) => {
    c.keys('snow' + i, [[0, `transform:translateY(-${sky}px)`], [secs, 'transform:none']], { loop: secs });
    return `<path class="snow${i}" d="${flakes(r)}" fill="${k.cream}" opacity="${opacity}"/>`;
  });
  c.def(`<clipPath id="sky"><rect width="${PW}" height="284"/></clipPath>`); art += `<g clip-path="url(#sky)">${layers.join('')}</g>`;

  // lamps on a wire, lit in turn
  art += `<path d="M0 74Q${PW / 2} 126 ${PW} 74" fill="none" stroke="#6A625C" stroke-width="1.5"/>`;
  [0, 1].forEach(g => c.keys('lit' + g, [[[0, 0.68], `opacity:${g ? 1 : 0.3}`], [[0.7, 1.4], `opacity:${g ? 0.3 : 1}`]], { loop: 1.4 }));
  range(10, i => {
    const t = (i + 0.5) / 10, x = n1(PW * t), y = 74 + 104 * t * (1 - t);
    art += `<path d="M${n1(PW * t - 2.5)} ${n1(y - 1)}h5v5h-5z" fill="#6A625C"/><g class="lit${i % 2}"><circle cx="${x}" cy="${n1(y + 9)}" r="11" fill="${k.orange}" opacity=".22"/><circle cx="${x}" cy="${n1(y + 9)}" r="5.2" fill="${[k.peach, k.cream, k.orange][i % 3]}"/></g>`;
  });

  // the receipt comes out line by line, then somebody takes it
  const top = SLOT - TALL, teeth = 14, tooth = WIDE / teeth,
    line = (y, name, price, look = { font: 'mono', size: 9.4 }) => c.text(X + 11, top + y, name, { fill: k.ink, ...look })
      + c.text(X + WIDE - 11, top + y, price, { fill: k.ink, anchor: 'end', ...look });
  const rule = y => `<path d="M${X + 11} ${top + y}h${WIDE - 22}" stroke="${k.ink}" stroke-dasharray="3 2.5"/>`,
    edge = range(teeth, i => `L${n1(X + (i + 0.5) * tooth)} ${top}L${n1(X + (i + 1) * tooth)} ${top + 4}`).join('');
  const frames = [[[0, 0.9], `transform:translateY(${TALL}px)`]]; let out = 0, t = 0.9;
  for (const piece of [34, 22, 15, 15, 24, 34]) {
    out += piece;
    const at = `transform:translateY(${TALL - out}px)`;
    frames.push([t + 0.16, at], [t + 0.34, at]);
    t += 0.34;
  }
  c.keys('feed', [...frames, [loop - 1.5, 'transform:none;animation-timing-function:cubic-bezier(.3,0,.2,1)'],
    [loop - 1.1, 'transform:translateY(-14px) rotate(1.5deg);animation-timing-function:cubic-bezier(.6,0,.9,.5)'],
    [[loop - 0.45, loop], 'transform:translate(70px,-300px) rotate(16deg)']], { extra: `transform-origin:${PW / 2}px ${SLOT}px` });
  c.def(`<clipPath id="slot"><rect y="60" width="${PW}" height="${SLOT - 60}"/></clipPath>`);
  art += `<g clip-path="url(#slot)"><g class="feed"><path d="M${X} ${top + 4}${edge}V${SLOT + 20}H${X}Z" fill="${k.cream}"/>${c.text(PW / 2, top + 21, 'STELLA DI NATALE', { font: 'monoBold', size: 10.4, fill: k.ink, anchor: 'middle' })}${rule(29)}`
    + line(43, '1 Panettone', '18,00')
    + line(57, '2 Vin brulè', '6,00')
    + line(71, '1 Stella in feltro', '6,00')
    + rule(79) + line(96, 'TOTALE', '30,00 €', { font: 'monoBold', size: 12.6 }) + line(113, 'Contanti', '50,00') + line(127, 'Resto', '20,00') + '</g></g>'
    + `<rect x="${X - 18}" y="${SLOT - 5}" width="${WIDE + 36}" height="17" rx="8.5" fill="${k.deep}"/><rect x="${X - 6}" y="${SLOT - 2}" width="${WIDE + 12}" height="4" rx="2" fill="#2A0F02"/>`;

  // the awning, moved by the air
  const n = 9, w = PW / n; let shade = '', cloth = '';
  c.keys('air', [[[0, 3.2], 'transform:none'], [1.6, 'transform:scaleY(1.09)']], { loop: 3.2, ease: 'ease-in-out', extra: 'transform-origin:0 0' });
  range(n, i => {
    const strip = `<path class="air" style="animation-delay:${num(-i * 0.35)}s" d="M${n1(i * w)} -4h${n1(w)}v52a${n1(w / 2)} ${n1(w / 2)} 0 0 1 ${n1(-w)} 0z"`;
    shade += strip + '/>';
    cloth += `${strip} fill="${i % 2 ? k.cream : k.orange}"/>`;
  });
  c.def('<linearGradient id="fold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#000" stop-opacity=".26"/><stop offset=".6" stop-color="#000" stop-opacity="0"/></linearGradient>');
  art += `<g transform="translate(0 7)" opacity=".4">${shade}</g>${cloth}<rect width="${PW}" height="46" fill="url(#fold)"/>`;
  return { art, words: (await caption(c, project, title(project), k.cream, format)).svg, black: true };
}
