// The bonus games on the home screen. Each one stands alone: nothing here reads or writes the story, the save or the results.
// They are listed on their own menu, opened from Bonus on the home screen. To add one: { name, line, play }, where line says what you do in it and play(U, parent, back) -> { el, key(e) -> used? }, like the Record page. It stops by itself when el leaves the page.
import { el, button, isGo } from '../ui-core.js'; import { fit } from './fit.js';
export const BONUS = [{ name: 'Compression', line: 'Fold the parts that repeat until the memory fits.', play: fit }];
// The menu. arrows(box, e): the home screen's own arrow key movement.
export function bonusMenu(U, parent, back, arrows) {
  const P = el('page bon', parent), top = el('bar', P); el('', top, 'Bonus', 'h2'); button('row', top, 'back', back); const list = el('scroll', P); let g = null;
  const shut = () => { if (!g) return; g.pop(); U.fadeOut(g.el, 300); const b = g.from; g = null; P.inert = false; b.focus({ preventScroll: true }); };
  for (const q of BONUS) { const b = button('row', list, q.name, () => { if (g) return; P.inert = true; const r = q.play(U, parent, shut); g = { el: r.el, from: b, pop: U.push({ key: r.key, esc: shut }) }; }); el('ff', list, q.line, 'p'); }
  U.show(P); list.querySelector('button').focus({ preventScroll: true });
  return { el: P, key(e) { if (arrows(P, e)) return true; const a = document.activeElement; if (isGo(e) && a?.tagName === 'BUTTON' && P.contains(a)) { a.click(); return true; } return false; } };
}
