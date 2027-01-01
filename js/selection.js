/* selection.js — التحديد، النسخ، الترتيب */
import { RT } from './runtime.js';
import { S, clone, randInt, uid } from './state.js';
import { History, strip } from './history.js';
import { bump } from './elements.js';
import { getEl, selectedEls } from './hit.js';

function moveEl(el, dx, dy) {
  el.x += dx; el.y += dy;
  if (el.points) el.points = el.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  if (el.type === 'text' && el.attachedTo) { /* position recomputed from host */ }
  bump(el);
}

function setSel(ids) {
  S.selection = ids.filter((id) => S.elements.some((e) => e.id === id));
  RT.afterChange(true);
}

function deleteSelection() {
  if (!S.selection.length) return;
  const ids = S.selection.filter((id) => { const e = getEl(id); return e && !e.locked; });
  if (!ids.length) return;
  History.push();
  S.elements = S.elements.filter((e) => !ids.includes(e.id));
  S.elements = S.elements.filter((e) => !(e.type === 'text' && e.attachedTo && !getEl(e.attachedTo)));
  S.elements = S.elements.filter((e) => !(e.link && (!getEl(e.link.a) || !getEl(e.link.b))));
  S.selection = [];
  RT.afterChange(true);
}

function duplicateSelection() {
  if (!S.selection.length) return;
  History.push();
  const copies = selectedEls().map((el) => {
    const c = clone(strip(el));
    c.id = uid(); c.x += 24; c.y += 24; c.v = 0; c.seed = randInt(1, 999999);
    if (c.points) c.points = c.points.map((p) => ({ x: p.x + 24, y: p.y + 24 }));
    return c;
  });
  S.elements.push(...copies);
  S.selection = copies.map((c) => c.id);
  RT.afterChange(true);
}

function bringToFront() {
  const sel = selectedEls();
  S.elements = S.elements.filter((e) => !S.selection.includes(e.id)).concat(sel);
  RT.afterChange(true);
}

function sendToBack() {
  const sel = selectedEls();
  S.elements = sel.concat(S.elements.filter((e) => !S.selection.includes(e.id)));
  RT.afterChange(true);
}

export { bringToFront, deleteSelection, duplicateSelection, moveEl, sendToBack, setSel };
