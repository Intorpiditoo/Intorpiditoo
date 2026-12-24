// Contacts: a flyer with tabs to tear off. The upper part is one picture, every tab is a link, and one is already gone.
import { Card, W, archivo, font, logo, n1, num } from './card.mjs';
import { CAP, push, tape, word } from './kit.mjs';

const paper = k => k.dark ? k.cream : '#FFEAD6', shade = k => k.dark ? 0.4 : 0.12, TAB = 136;

export async function flyer(k) {
  const top = 14, pad = 26, wide = W - 2 * pad, tall = 100, [take, say] = ['TAKE ONE,', 'SAY HI.'];
  // the letters get wider until the first line fills the sheet
  let f; for (let a = 62; a <= 125; a += 3) { f = await archivo(a); if (f.width(take, tall / CAP) >= wide) break; }
  const size = wide / f.width(take, 1), cap = size * CAP, y1 = top + pad + cap, y2 = y1 + 16 + cap, H = Math.round(y2 + pad);
  const card = new Card({ height: H, title: 'Take one, say hi', desc: 'my contacts, on a flyer with tabs to tear off', loop: 5 });
  card.add(`<path d="M3 ${top + 6}H${W}V${H}H3z" fill="#000" opacity="${k.dark ? 0.4 : 0.1}"/><path d="M0 ${top}H${W}V${H}H0z" fill="${paper(k)}"/>`,
    word(f, take, size, { x: pad - 3, y: y1, fill: k.ink }), word(f, say, size, { x: pad - 3, y: y2, fill: k.dark ? k.orange : '#EE5A0A' }));
  // an arrow that insists: down there
  const arrow = 96, x = (pad + f.width(say, size) + W - pad) / 2;
  card.keys('push', [[[0, 0.8, 1.6], 'transform:none'], [[0.4, 1.2], 'transform:translateY(9px)'], [[1.7, 5], 'transform:none']], { ease: 'ease-in-out' });
  card.add(`<path class="push" d="M${n1(x - 15)} ${n1(y2 - cap)}h30v${n1(cap - 52)}h33l-${arrow / 2} 52-${arrow / 2}-52h33z" fill="${k.ink}"/>`);
  card.add(tape(70, top + 1, 74, 21, -4, '#E3CDB8', 0.9), tape(W - 70, top + 1, 74, 21, 3, '#E3CDB8', 0.9),
    `<path d="M9 ${H - 0.8}H${W - 9}" stroke="${k.ink}" stroke-opacity=".55" stroke-width="1.4" stroke-dasharray="6 5"/>`);
  return push(card, 10);
}

// A tab: it hangs from the flyer and moves with the air. There are as many in a row as links, and the missing one.
export const tab = (link, i, count) => async k => {
  const wide = W / count, w = wide - 3, h = TAB - 12, mid = wide / 2, f = await font('poster'), bold = await font('sansBold'), name = link.name.toUpperCase(),
    size = Math.min(44, (wide - 26) / f.width(name, 1));
  const card = new Card({ width: wide, height: TAB, title: link.name, desc: link.handle, loop: 5.2 }), sheet = `M1.5 0H${n1(w + 1.5)}V${h}H1.5z`;
  card.keys('air', [[[0, 5.2], 'transform:skewX(0) scaleY(1)'], [1.3, 'transform:skewX(-2.6deg) scaleY(.965)'], [2.6, 'transform:skewX(.8deg) scaleY(1)'],
    [3.9, 'transform:skewX(2.2deg) scaleY(.975)']], { ease: 'ease-in-out', delay: -i * 1.1, extra: `transform-origin:${num(mid)}px 0` });
  card.def('<linearGradient id="bend" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#000" stop-opacity=".13"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>');
  return card.add(`<g class="air"><path d="M5 0H${n1(w + 1)}V${h + 5}H5z" fill="#000" opacity="${shade(k)}"/><path d="${sheet}" fill="${paper(k)}"/><path d="${sheet}" fill="url(#bend)"/>${logo(link.icon, mid - 15, 15, 30, { ink: k.ink })}`
    + word(f, name, size, { x: mid, y: 56 + (44 + size) * CAP / 2, fill: k.dark ? '#E4540A' : '#D44B05', anchor: 'middle' })
    + card.text(mid, 108, link.handle, { font: 'sansBold', size: Math.min(15.5, (wide - 20) / bold.width(link.handle, 1)), fill: k.ink, anchor: 'middle' }) + '</g>');
};
// the one somebody took
export const torn = count => async k => {
  const wide = W / count, edge = [9, 13, 8, 12, 17, 11, 14, 8, 12, 15, 10, 13, 9], step = (wide - 3) / (edge.length - 1),
    card = new Card({ width: wide, height: TAB, title: 'A missing tab', desc: 'Somebody already took this one' });
  const rest = d => `M1.5 0H${n1(wide - 1.5)}${edge.map((v, i) => `L${n1(wide - 1.5 - i * step)} ${v + d}`).join('')}z`;
  return card.add(`<path d="${rest(3)}" fill="#000" opacity="${shade(k)}"/><path d="${rest(1.6)}" fill="#fff"/><path d="${rest(0)}" fill="${paper(k)}"/>`);
};
