/* geometry.js — تحويل الإحداثيات والأبعاد */
import { S } from './state.js';

function elCenter(el) { return { x: el.x + el.w / 2, y: el.y + el.h / 2 }; }

function rotPoint(px, py, cx, cy, a) {
  if (!a) return { x: px, y: py };
  const c = Math.cos(a), s = Math.sin(a), dx = px - cx, dy = py - cy;
  return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
}

function screenToWorld(sx, sy) {
  const cam = S.camera;
  return { x: (sx - cam.x) / cam.zoom, y: (sy - cam.y) / cam.zoom };
}

function worldToScreen(wx, wy) {
  const cam = S.camera;
  return { x: wx * cam.zoom + cam.x, y: wy * cam.zoom + cam.y };
}

function boundsOf(list) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const el of list) {
    const pts = elCorners(el);
    for (const p of pts) {
      x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y);
      x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y);
    }
  }
  if (!isFinite(x1)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

function elCorners(el) {
  const c = elCenter(el);
  const pts = [
    { x: el.x, y: el.y }, { x: el.x + el.w, y: el.y },
    { x: el.x + el.w, y: el.y + el.h }, { x: el.x, y: el.y + el.h }
  ];
  return pts.map((p) => rotPoint(p.x, p.y, c.x, c.y, el.angle || 0));
}

export { boundsOf, elCenter, elCorners, rotPoint, screenToWorld, worldToScreen };
