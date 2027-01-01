/* brainstorm/quick-add.js — الشريط السريع والعقد الأبناء */
import { RT } from '../runtime.js';
import { $, S } from '../state.js';
import { History } from '../history.js';
import { selectedEls } from '../hit.js';
import { requestRender } from '../render/canvas.js';
import { elBounds } from '../render/overlay.js';
import { toast } from '../ui/toolbar.js';
import { refreshProps } from '../ui/panels.js';
import { SHAPES, startOpen } from '../shapes.js';
import { hideStart } from '../templates.js';
import { closePalette, insertShape } from '../actions.js';
import { elText, elVisible, linkEls } from './core.js';
import { addIdea, ensureVisible, makeNode } from './draw.js';
import { centerOn } from './outline.js';
import { renderTimer } from './timer.js';

function quickAdd() {
  const i = $('#qInput');
  if (!i) return;
  const v = (i.value || '').trim();
  if (!v) { i.focus(); return; }
  if (startOpen()) { RT.startAction('blank'); hideStart(); }
  addIdea(v, { size: window.innerWidth < 700 ? 17 : 21 });
  S.selection = [];
  refreshProps();
  requestRender();
  i.value = '';
  i.focus();
  renderTimer();
}

function freeSpotNear(parent, w, h) {
  const pb = elBounds(parent);
  const gapX = 190, gapY = 32;
  const boxes = S.elements.filter((e) => e !== parent && !e.link && !(e.bm && e.bm.frame)).map((e) => elBounds(e));
  const overlaps = (r) => boxes.some((b) => !(b.x + b.w < r.x - 16 || b.x > r.x + r.w + 16 || b.y + b.h < r.y - 16 || b.y > r.y + r.h + 16));
  const cands = [];
  const midY = pb.y + pb.h / 2 - h / 2;
  for (let k = 0; k < 14; k++) cands.push({ x: pb.x + pb.w + gapX, y: midY + k * (h + gapY) });
  for (let k = 1; k < 14; k++) cands.push({ x: pb.x + pb.w + gapX, y: midY - k * (h + gapY) });
  for (let k = 0; k < 14; k++) cands.push({ x: pb.x - w - gapX, y: midY + k * (h + gapY) });
  for (let k = 1; k < 14; k++) cands.push({ x: pb.x - w - gapX, y: midY - k * (h + gapY) });
  for (let k = 0; k < 10; k++) {
    const dx = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (w + gapX);
    cands.push({ x: pb.x + pb.w / 2 - w / 2 + dx, y: pb.y + pb.h + gapY + 46 });
  }
  for (const c of cands) {
    if (!overlaps({ x: c.x, y: c.y, w: w, h: h })) return c;
  }
  return cands[0];
}

function addChildNode(parent, text) {
  if (!parent) { const s = selectedEls()[0]; parent = s; }
  if (!parent) return null;
  History.push();
  const el = makeNode(text || 'فكرة جديدة', { size: 20, maxW: 200 });
  const spot = freeSpotNear(parent, el.w + 26, el.h + 26);
  el.x = Math.round(spot.x);
  el.y = Math.round(spot.y);
  S.elements.push(el);
  linkEls(parent, el);
  S.selection = [el.id];
  RT.afterChange(true);
  ensureVisible(el);
  if (!text) RT.startTextEdit(el, { selectAll: true });
  return el;
}

function paletteEnter() {
  const sel = selectedEls().filter((e) => !e.link);
  if (sel.length === 1) {
    closePalette();
    addChildNode(sel[0]);
    return;
  }
  insertShape(SHAPES[RT.paletteIdx] ? SHAPES[RT.paletteIdx].id : 'rect');
}

function stepNode(dir) {
  const list = S.elements.filter((e) => !e.locked && elVisible(e));
  if (!list.length) return;
  list.sort((a, b) => {
    const ba = elBounds(a), bb = elBounds(b);
    return (Math.round(ba.y / 40) - Math.round(bb.y / 40)) || (ba.x - bb.x);
  });
  let i = list.findIndex((e) => S.selection.length && S.selection[S.selection.length - 1] === e.id);
  i = (i + dir + list.length) % list.length;
  const el = list[i];
  S.selection = [el.id];
  if (typeof centerOn === 'function') centerOn(el);
  RT.afterChange(true);
  toast((i + 1) + ' / ' + list.length + ' — ' + (typeof elText === 'function' && elText(el) ? String(elText(el)).slice(0, 40) : 'شكل'));
}

export { addChildNode, freeSpotNear, paletteEnter, quickAdd, stepNode };
