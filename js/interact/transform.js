/* interact/transform.js — التحريك والتحجيم والتدوير */
import { S, clamp, dist } from '../state.js';
import { bump } from '../elements.js';
import { elBounds } from '../render/overlay.js';

function updateLineBox(el) {
  const b = elBounds(el);
  el.x = b.x; el.y = b.y; el.w = Math.max(b.w, 1); el.h = Math.max(b.h, 1);
}

function removeEl(el) {
  S.elements = S.elements.filter((x) => x.id !== el.id);
  S.elements.forEach((x) => { if (x.type === 'text' && x.attachedTo === el.id) x.attachedTo = null; });
  S.selection = S.selection.filter((id) => id !== el.id);
}

function resizeEl(el, o, corner, w, keepRatio) {
  const angle = o.angle || 0;
  if (angle) {
    const c = { x: o.x + o.w / 2, y: o.y + o.h / 2 };
    const startCorner = [
      { x: o.x, y: o.y }, { x: o.x + o.w, y: o.y }, { x: o.x + o.w, y: o.y + o.h }, { x: o.x, y: o.y + o.h }
    ][corner];
    const d0 = dist(c.x, c.y, startCorner.x, startCorner.y) || 1;
    const d1 = dist(c.x, c.y, w.x, w.y);
    const k = clamp(d1 / d0, 0.05, 20);
    el.w = Math.max(8, o.w * k);
    el.h = Math.max(8, o.h * k);
    el.x = c.x - el.w / 2; el.y = c.y - el.h / 2;
    if (el.type === 'text') el.maxW = el.w;
    if (el.type === 'table') scaleTable(el, o);
    bump(el);
    return;
  }
  let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
  if (corner === 0) { x1 = w.x; y1 = w.y; }
  if (corner === 1) { x2 = w.x; y1 = w.y; }
  if (corner === 2) { x2 = w.x; y2 = w.y; }
  if (corner === 3) { x1 = w.x; y2 = w.y; }
  let nw = Math.abs(x2 - x1), nh = Math.abs(y2 - y1);
  if (keepRatio && o.w && o.h) {
    const r = o.w / o.h;
    if (nw / nh > r) nw = nh * r; else nh = nw / r;
    if (corner === 0) { x1 = x2 - nw; y1 = y2 - nh; }
    if (corner === 1) { y1 = y2 - nh; x2 = x1 + nw; }
    if (corner === 2) { x2 = x1 + nw; y2 = y1 + nh; }
    if (corner === 3) { x1 = x2 - nw; y2 = y1 + nh; }
  }
  el.x = Math.min(x1, x2); el.y = Math.min(y1, y2);
  el.w = Math.max(8, nw); el.h = Math.max(8, nh);
  if (el.type === 'text') el.maxW = el.w;
  if (el.type === 'table') scaleTable(el, o);
  if (el.type === 'checklist') el.w = Math.max(120, el.w);
  bump(el);
}

function scaleTable(el, o) {
  const kx = el.w / (o.w || 1), ky = el.h / (o.h || 1);
  el.colW = o.colW.map((c) => c * kx);
  el.rowH = o.rowH.map((r) => r * ky);
}

export { removeEl, resizeEl, scaleTable, updateLineBox };
