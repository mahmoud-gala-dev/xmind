/* interact/pointer.js — الماوس واللمس والسحب */
import { RT } from '../runtime.js';
import { S, canvas, clamp, dist } from '../state.js';
import { History, strip } from '../history.js';
import { elCenter, elCorners, screenToWorld, worldToScreen } from '../geometry.js';
import { base, bump, makeChecklist, makeLine, makeShape, makeTable } from '../elements.js';
import { getEl, hitTop, selectedEls } from '../hit.js';
import { requestRender } from '../render/canvas.js';
import { elBounds } from '../render/overlay.js';
import { removeEl, resizeEl, updateLineBox } from './transform.js';
import { commitEdit, createTextAt } from '../editor/text.js';
import { tableCellAt } from '../editor/targets.js';
import { hideHintSoon, updateToolButtons } from '../ui/toolbar.js';
import { refreshProps } from '../ui/panels.js';
import { openIconModal } from '../ui/modals.js';
import { updateZoomLabel } from '../ui/zoom.js';
import { BM } from '../brainstorm/core.js';

var UI = { marquee: null };

var lastPointerScreen = null;

RT.drag = null;

const pointers = new Map();

let pinch = null;

function ensurePush() {
  if (RT.drag && !RT.drag.pushed) { History.push(); RT.drag.pushed = true; }
}

function zoomAt(sx, sy, factor) {
  const cam = S.camera;
  const z = clamp(cam.zoom * factor, 0.08, 8);
  cam.x = sx - (sx - cam.x) * (z / cam.zoom);
  cam.y = sy - (sy - cam.y) * (z / cam.zoom);
  cam.zoom = z;
  requestRender();
  if (typeof updateZoomLabel === 'function') updateZoomLabel();
}

function setTool(t) {
  S.tool = t;
  document.body.dataset.tool = t;
  updateToolButtons();
  hideHintSoon();
  requestRender();
  if (t === 'icon') openIconModal();
}

function rotHandlePos(el) {
  const pts = elCorners(el);
  const topMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  const c = elCenter(el);
  const cs = worldToScreen(c.x, c.y);
  const tm = worldToScreen(topMid.x, topMid.y);
  const dx = tm.x - cs.x, dy = tm.y - cs.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: tm.x + (dx / len) * 26, y: tm.y + (dy / len) * 26, topMid: tm };
}

function hitHandle(sx, sy) {
  if (S.selection.length !== 1) return null;
  const el = getEl(S.selection[0]);
  if (!el) return null;
  const tol = 11;
  if (el.type === 'line' || el.type === 'arrow') {
    for (let i = 0; i < el.points.length; i++) {
      const s = worldToScreen(el.points[i].x, el.points[i].y);
      if (dist(sx, sy, s.x, s.y) <= tol) return { kind: 'point', index: i };
    }
    return null;
  }
  if (el.type === 'freedraw') return null;
  const rp = rotHandlePos(el);
  if (dist(sx, sy, rp.x, rp.y) <= tol) return { kind: 'rotate' };
  const pts = elCorners(el).map((p) => worldToScreen(p.x, p.y));
  for (let i = 0; i < 4; i++) if (dist(sx, sy, pts[i].x, pts[i].y) <= tol) return { kind: 'resize', corner: i };
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) return;
  if (typeof BM !== 'undefined' && BM && BM.present) { e.preventDefault(); return; }
  if (typeof BM !== 'undefined' && BM && BM.readOnly) { e.preventDefault(); return; }
  canvas.setPointerCapture?.(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: dist(a.x, a.y, b.x, b.y), zoom: S.camera.zoom, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, cam: { ...S.camera } };
    RT.drag = null;
    return;
  }
  if (typeof commitEdit === 'function') commitEdit();
  const w = screenToWorld(e.clientX, e.clientY);

  if (e.button === 1 || S.spaceDown || S.tool === 'hand') {
    RT.drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, cam: { ...S.camera } };
    return;
  }

  if (S.tool === 'select') {
    const h = hitHandle(e.clientX, e.clientY);
    if (h) {
      const el = getEl(S.selection[0]);
      RT.drag = { mode: h.kind, el, orig: strip(el), corner: h.corner, index: h.index, startW: w, pushed: false };
      if (h.kind === 'rotate') {
        const c = elCenter(el);
        RT.drag.startAngle = Math.atan2(w.y - c.y, w.x - c.x);
        RT.drag.baseAngle = el.angle || 0;
      }
      return;
    }
    const el = hitTop(w.x, w.y, 9 / S.camera.zoom);
    if (el) {
      /* خلية جدول جوه جدول متحدد: بتتحدد بلقب النقرة (لو مفيش سحب) */
      const cellPick = (el.type === 'table' && S.selection.length === 1 && S.selection[0] === el.id) ? tableCellAt(el, w.x, w.y) : null;
      if (el.type === 'checklist') {
        const ci = RT.checkboxHit(el, w.x, w.y);
        if (ci >= 0) {
          History.push();
          el.items[ci].checked = !el.items[ci].checked;
          bump(el);
          S.selection = [el.id];
          RT.afterChange(true);
          return;
        }
      }
      if (e.shiftKey) {
        if (S.selection.includes(el.id)) S.selection = S.selection.filter((id) => id !== el.id);
        else S.selection.push(el.id);
      } else if (!S.selection.includes(el.id)) {
        S.selection = [el.id];
      }
      RT.afterChange(true);
      RT.drag = { mode: 'move', startW: w, origs: selectedEls().map((x) => strip(x)), pushed: false, cellPick: cellPick ? { el, cell: cellPick } : null, moved: false };
      return;
    }
    if (!e.shiftKey) { S.selection = []; RT.afterChange(true); }
    RT.drag = { mode: 'marquee', x1: w.x, y1: w.y, x2: w.x, y2: w.y, add: e.shiftKey, base: [...S.selection] };
    UI.marquee = RT.drag;
    return;
  }

  if (S.tool === 'pen') {
    History.push();
    const el = base('freedraw', w.x, w.y, 1, 1);
    el.points = [{ x: w.x, y: w.y }];
    el.fill = 'transparent';
    el.stroke = S.ink;
    el.strokeWidth = S.strokeWidth;
    S.elements.push(el);
    RT.drag = { mode: 'draw', el, pushed: true };
    requestRender();
    return;
  }

  if (S.tool === 'eraser') {
    const el = hitTop(w.x, w.y, 9 / S.camera.zoom);
    if (el) { History.push(); removeEl(el); RT.afterChange(true); }
    RT.drag = { mode: 'erase' };
    return;
  }

  if (S.tool === 'text') {
    e.preventDefault();
    createTextAt(w, '');
    return;
  }

  if (S.tool === 'icon') {
    openIconModal();
    return;
  }

  if (S.tool === 'checklist') {
    History.push();
    const el = makeChecklist(w.x, w.y - 12);
    S.elements.push(el);
    S.selection = [el.id];
    RT.afterChange(true);
    setTool('select');
    return;
  }

  if (S.tool === 'table' || S.tool === 'rect' || S.tool === 'ellipse' || S.tool === 'diamond' || S.tool === 'line' || S.tool === 'arrow') {
    let el;
    if (S.tool === 'table') {
      el = makeTable(w.x, w.y, 1, 1, 3, 3);
      el._creating = true;
    } else if (S.tool === 'line' || S.tool === 'arrow') {
      el = makeLine(w.x, w.y, w.x, w.y, S.tool === 'arrow');
    } else {
      el = makeShape(S.tool, w.x, w.y, 0, 0);
    }
    History.push();
    S.elements.push(el);
    RT.drag = { mode: 'create', el, start: w, pushed: true };
    requestRender();
    return;
  }
});

canvas.addEventListener('pointermove', (e) => {
  lastPointerScreen = { x: e.clientX, y: e.clientY, t: Date.now() };
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = dist(a.x, a.y, b.x, b.y);
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    const z = clamp(pinch.zoom * (d / (pinch.d || 1)), 0.08, 8);
    S.camera.zoom = z;
    S.camera.x = cx - (pinch.cx - pinch.cam.x) * (z / pinch.zoom);
    S.camera.y = cy - (pinch.cy - pinch.cam.y) * (z / pinch.zoom);
    requestRender(); updateZoomLabel();
    return;
  }
  if (!RT.drag) { updateCursor(e); return; }
  const w = screenToWorld(e.clientX, e.clientY);

  if (RT.drag.mode === 'pan') {
    S.camera.x = RT.drag.cam.x + (e.clientX - RT.drag.sx);
    S.camera.y = RT.drag.cam.y + (e.clientY - RT.drag.sy);
    requestRender();
    return;
  }

  if (RT.drag.mode === 'move') {
    let dx = w.x - RT.drag.startW.x, dy = w.y - RT.drag.startW.y;
    if (RT.drag.cellPick && !RT.drag.moved && (Math.abs(dx) * S.camera.zoom > 3 || Math.abs(dy) * S.camera.zoom > 3)) RT.drag.moved = true;
    if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
    if (dx || dy) ensurePush();
    RT.drag.origs.forEach((o, i) => {
      const el = getEl(o.id);
      if (!el) return;
      el.x = o.x + dx; el.y = o.y + dy;
      if (o.points) el.points = o.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
      /* نقل بس: مفيش إعادة توليد للخربشة — الكاش بيترسم بإزاحة المكان */
      if (el.type === 'checklist' || el.type === 'table' || el.type === 'text') { el._m = null; }
    });
    RT.afterChange(false);
    return;
  }

  if (RT.drag.mode === 'resize') {
    ensurePush();
    resizeEl(RT.drag.el, RT.drag.orig, RT.drag.corner, w, e.shiftKey);
    RT.afterChange(false);
    return;
  }

  if (RT.drag.mode === 'rotate') {
    ensurePush();
    const c = elCenter(RT.drag.el);
    let a = Math.atan2(w.y - c.y, w.x - c.x) - RT.drag.startAngle + RT.drag.baseAngle;
    if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12);
    RT.drag.el.angle = a;
    bump(RT.drag.el);
    RT.afterChange(false);
    return;
  }

  if (RT.drag.mode === 'point') {
    ensurePush();
    const el = RT.drag.el;
    el.points[RT.drag.index] = { x: w.x, y: w.y };
    updateLineBox(el);
    bump(el);
    RT.afterChange(false);
    return;
  }

  if (RT.drag.mode === 'create') {
    const el = RT.drag.el;
    if (el.type === 'line' || el.type === 'arrow') {
      let x2 = w.x, y2 = w.y;
      if (e.shiftKey) {
        const ang = Math.atan2(y2 - RT.drag.start.y, x2 - RT.drag.start.x);
        const snap = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
        const len = dist(RT.drag.start.x, RT.drag.start.y, x2, y2);
        x2 = RT.drag.start.x + Math.cos(snap) * len;
        y2 = RT.drag.start.y + Math.sin(snap) * len;
      }
      el.points = [{ x: RT.drag.start.x, y: RT.drag.start.y }, { x: x2, y: y2 }];
      updateLineBox(el);
    } else {
      let x = Math.min(RT.drag.start.x, w.x), y = Math.min(RT.drag.start.y, w.y);
      let ww = Math.abs(w.x - RT.drag.start.x), hh = Math.abs(w.y - RT.drag.start.y);
      if (e.shiftKey) { const s = Math.max(ww, hh); ww = s; hh = s; if (w.x < RT.drag.start.x) x = RT.drag.start.x - s; if (w.y < RT.drag.start.y) y = RT.drag.start.y - s; }
      el.x = x; el.y = y; el.w = Math.max(1, ww); el.h = Math.max(1, hh);
      if (el.type === 'table') {
        el.colW = Array.from({ length: el.cols }, () => el.w / el.cols);
        el.rowH = Array.from({ length: el.rows }, () => el.h / el.rows);
      }
    }
    bump(el);
    requestRender();
    return;
  }

  if (RT.drag.mode === 'draw') {
    const el = RT.drag.el;
    const pts = el.points;
    const last = pts[pts.length - 1];
    if (dist(last.x, last.y, w.x, w.y) > 1.2 / S.camera.zoom) {
      pts.push({ x: w.x, y: w.y });
      const b = elBounds(el);
      el.x = b.x; el.y = b.y; el.w = Math.max(b.w, 1); el.h = Math.max(b.h, 1);
      el._cache = null;
      requestRender();
    }
    return;
  }

  if (RT.drag.mode === 'marquee') {
    RT.drag.x2 = w.x; RT.drag.y2 = w.y;
    const box = { x: Math.min(RT.drag.x1, RT.drag.x2), y: Math.min(RT.drag.y1, RT.drag.y2), w: Math.abs(RT.drag.x2 - RT.drag.x1), h: Math.abs(RT.drag.y2 - RT.drag.y1) };
    const inside = S.elements.filter((el) => {
      const b = elBounds(el);
      return b.x >= box.x && b.y >= box.y && b.x + b.w <= box.x + box.w && b.y + b.h <= box.y + box.h;
    }).map((el) => el.id);
    S.selection = RT.drag.add ? [...new Set([...RT.drag.base, ...inside])] : inside;
    requestRender();
    return;
  }

  if (RT.drag.mode === 'erase') {
    const el = hitTop(w.x, w.y, 9 / S.camera.zoom);
    if (el) { removeEl(el); RT.afterChange(true); }
    return;
  }
});

function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (!RT.drag) return;
  const mode = RT.drag.mode;
  if (mode === 'create') {
    const el = RT.drag.el;
    if (el.type === 'line' || el.type === 'arrow') {
      const p = el.points;
      if (dist(p[0].x, p[0].y, p[1].x, p[1].y) < 6) {
        p[1] = { x: p[0].x + 160, y: p[0].y + 60 };
        updateLineBox(el);
      }
    } else if (el.w < 6 || el.h < 6) {
      el.x = RT.drag.start.x - 90; el.y = RT.drag.start.y - 60; el.w = 180; el.h = 120;
      if (el.type === 'table') { el.colW = Array.from({ length: el.cols }, () => el.w / el.cols); el.rowH = Array.from({ length: el.rows }, () => el.h / el.rows); }
    }
    if (el.type === 'table') {
      const cols = clamp(Math.round(el.w / 150), 2, 6);
      const rows = clamp(Math.round(el.h / 70), 2, 8);
      el.rows = rows; el.cols = cols;
      el.colW = Array.from({ length: cols }, () => el.w / cols);
      el.rowH = Array.from({ length: rows }, () => el.h / rows);
      el.cells = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''));
      delete el._creating;
      el.fontSize = clamp(Math.round(el.rowH[0] * 0.32), 12, 24);
      bump(el);
    }
    bump(el);
    S.selection = [el.id];
    if (S.tool !== 'pen') setTool('select');
    RT.afterChange(true);
  } else if (mode === 'marquee') {
    UI.marquee = null;
    RT.afterChange(true);
  } else if (mode === 'draw') {
    RT.afterChange(true);
  } else if (mode === 'move' || mode === 'resize' || mode === 'rotate' || mode === 'point') {
    if (mode === 'move' && RT.drag.cellPick && !RT.drag.moved) {
      const tel = RT.drag.cellPick.el, cell = RT.drag.cellPick.cell;
      const s = tel._cellSel;
      if (e && e.shiftKey && s) { s.r1 = cell.r; s.c1 = cell.c; }
      else tel._cellSel = { r0: cell.r, c0: cell.c, r1: cell.r, c1: cell.c };
      if (typeof refreshProps === 'function') refreshProps();
    }
    RT.afterChange(true);
  }
  RT.drag = null;
  requestRender();
}

canvas.addEventListener('pointerup', endPointer);

canvas.addEventListener('pointercancel', endPointer);

function updateCursor(e) {
  if (S.spaceDown || S.tool === 'hand') { canvas.style.cursor = RT.drag && RT.drag.mode === 'pan' ? 'grabbing' : 'grab'; return; }
  if (S.tool === 'select') {
    const h = hitHandle(e.clientX, e.clientY);
    canvas.style.cursor = h ? (h.kind === 'rotate' ? 'crosshair' : h.kind === 'resize' ? 'nwse-resize' : 'move') : 'default';
    return;
  }
  canvas.style.cursor = S.tool === 'text' ? 'text' : S.tool === 'eraser' ? 'cell' : 'crosshair';
}

export { UI, endPointer, ensurePush, hitHandle, lastPointerScreen, pinch, pointers, rotHandlePos, setTool, updateCursor, zoomAt };
