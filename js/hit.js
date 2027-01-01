/* hit.js — اختبار الاصطدام والتحديد */
import { S, clamp, dist } from './state.js';
import { elCenter, rotPoint } from './geometry.js';
import { layoutText } from './text-layout.js';
import { elVisible } from './brainstorm/core.js';

function pointInBox(px, py, x, y, w, h, tol = 0) {
  return px >= x - tol && px <= x + w + tol && py >= y - tol && py <= y + h + tol;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (!len2) return dist(px, py, x1, y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return dist(px, py, x1 + t * dx, y1 + t * dy);
}

function hitElement(el, wx, wy, tolWorld) {
  const c = elCenter(el);
  const p = rotPoint(wx, wy, c.x, c.y, -(el.angle || 0));
  const tol = tolWorld;
  switch (el.type) {
    case 'line': case 'arrow': {
      const pts = el.points;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegment(p.x, p.y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= tol + el.strokeWidth) return true;
      }
      return false;
    }
    case 'freedraw': {
      const pts = el.points;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSegment(p.x, p.y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= tol + el.strokeWidth * 1.6) return true;
      }
      return false;
    }
    case 'ellipse': {
      const rx = Math.max(el.w / 2, 1), ry = Math.max(el.h / 2, 1);
      const dx = (p.x - c.x) / (rx + tol), dy = (p.y - c.y) / (ry + tol);
      return dx * dx + dy * dy <= 1;
    }
    case 'diamond': {
      const nx = Math.abs(p.x - c.x) / Math.max(el.w / 2 + tol, 1);
      const ny = Math.abs(p.y - c.y) / Math.max(el.h / 2 + tol, 1);
      return nx + ny <= 1;
    }
    case 'text': {
      layoutText(el);
      return pointInBox(p.x, p.y, el.x, el.y, el.w, el.h, tol);
    }
    default:
      return pointInBox(p.x, p.y, el.x, el.y, el.w, el.h, tol);
  }
}

function hitTop(wx, wy, tolWorld, includeLocked) {
  for (let i = S.elements.length - 1; i >= 0; i--) {
    const el = S.elements[i];
    if (el.locked && !includeLocked) continue;
    if (typeof elVisible === 'function' && !elVisible(el)) continue;
    if (hitElement(el, wx, wy, tolWorld)) return el;
  }
  return null;
}

function getEl(id) { return S.elements.find((e) => e.id === id); }

function selectedEls() { return S.elements.filter((e) => S.selection.includes(e.id)); }

export { distToSegment, getEl, hitElement, hitTop, pointInBox, selectedEls };
