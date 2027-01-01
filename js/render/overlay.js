/* render/overlay.js — مقابض التحديد وحلقة الرسم */
import { RT } from '../runtime.js';
import { S } from '../state.js';
import { elCenter, elCorners, screenToWorld, worldToScreen } from '../geometry.js';
import { layoutText } from '../text-layout.js';
import { getEl, selectedEls } from '../hit.js';
import { DPR, VH, VW, bgCacheFor } from './canvas.js';
import { drawElement } from './elements.js';
import { UI } from '../interact/pointer.js';
import { drawCellSel, drawEditOutline } from '../editor/targets.js';
import { updateZoomLabel } from '../ui/zoom.js';
import { elVisible } from '../brainstorm/core.js';
import { drawFx, preDraw } from '../brainstorm/draw.js';

const HANDLE = 9;

function drawSelection() {
  const sel = selectedEls();
  if (!sel.length) return;
  ctx.save();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const accent = '#2f6feb';
  for (const el of sel) {
    const pts = elCorners(el).map((p) => worldToScreen(p.x, p.y));
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (sel.length === 1) {
    const el = sel[0];
    if (el.type === 'line' || el.type === 'arrow') {
      /* المسارات المتموجة بتبقى فيها نقاط كتير — المقابض على الأطراف بس */
      const pts = el.points || [];
      const list = pts.length > 8 ? [pts[0], pts[pts.length - 1]] : pts;
      list.forEach((p) => {
        const s = worldToScreen(p.x, p.y);
        handleDot(s.x, s.y, accent);
      });
    } else if (el.type !== 'freedraw') {
      const pts = elCorners(el).map((p) => worldToScreen(p.x, p.y));
      pts.forEach((p) => handleSquare(p.x, p.y, accent));
      const c = elCenter(el);
      const topMid = worldToScreen((elCorners(el)[0].x + elCorners(el)[1].x) / 2, (elCorners(el)[0].y + elCorners(el)[1].y) / 2);
      const cs = worldToScreen(c.x, c.y);
      const dx = topMid.x - cs.x, dy = topMid.y - cs.y;
      const len = Math.hypot(dx, dy) || 1;
      const rotP = { x: topMid.x + (dx / len) * 26, y: topMid.y + (dy / len) * 26 };
      ctx.beginPath();
      ctx.moveTo(topMid.x, topMid.y);
      ctx.lineTo(rotP.x, rotP.y);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rotP.x, rotP.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}
RT.drawSelection = drawSelection;

function handleSquare(x, y, color) {
  ctx.beginPath();
  ctx.rect(x - HANDLE / 2, y - HANDLE / 2, HANDLE, HANDLE);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function handleDot(x, y, color) {
  ctx.beginPath();
  ctx.arc(x, y, HANDLE / 2 + 0.5, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function syncAttached(el) {
  if (el.type !== 'text' || !el.attachedTo) return;
  const host = getEl(el.attachedTo);
  if (!host || !host.points) { el.attachedTo = null; return; }
  const p = host.points;
  const i = Math.min(p.length - 2, Math.max(0, Math.floor((p.length - 1) * (el.attachT || 0.5))));
  const a = p[i], b = p[i + 1];
  const t = ((el.attachT || 0.5) * (p.length - 1)) % 1;
  const mid = { x: a.x + (b.x - a.x) * (t || 1), y: a.y + (b.y - a.y) * (t || 1) };
  let ang = Math.atan2(b.y - a.y, b.x - a.x);
  if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
  el.angle = ang;
  const m = layoutText(el);
  const off = 10 + el.fontSize * 0.35;
  const nx = -Math.sin(ang), ny = Math.cos(ang);
  el.x = mid.x + nx * off - el.w / 2;
  el.y = mid.y + ny * off - el.h / 2;
}

function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, VW, VH);
  /* طبقة الخلفية متكاشة: الورق/الشبكة مش بتترسم من الأول كل فريم */
  const bgLayer = bgCacheFor();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bgLayer, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cam = S.camera;
  ctx.save();
  ctx.translate(cam.x, cam.y);
  ctx.scale(cam.zoom, cam.zoom);

  // cull
  const tl = screenToWorld(0, 0), br = screenToWorld(VW, VH);
  const pad = 200;
  for (const el of S.elements) {
    if (typeof elVisible === 'function' && !elVisible(el)) continue;
    if (typeof preDraw === 'function') preDraw(el);
    if (el.type === 'text') layoutText(el);
    if (el.type === 'text' && el.attachedTo) syncAttached(el);
    const b = elBounds(el);
    if (b.x + b.w < tl.x - pad || b.y + b.h < tl.y - pad || b.x > br.x + pad || b.y > br.y + pad) continue;
    drawElement(el);
    if (typeof RT.drawRichText === 'function') RT.drawRichText(el);
    if (typeof drawFx === 'function') drawFx(el);
    if (el.locked) RT.drawLockBadge(el);
  }
  ctx.restore();

  RT.drawSelection();
  drawMarquee();
  if (typeof drawCellSel === 'function') drawCellSel();
  if (typeof drawEditOutline === 'function') drawEditOutline();
  if (typeof RT.updateNodeAddBtn === 'function') RT.updateNodeAddBtn();
  updateZoomLabel();
}

function elBounds(el) {
  /* أثناء فتح محرر النص بنثبّت حدود العنصر عشان مسار الأسهم ما يترقصش مع كل حرف */
  if (el._frozenBox) return { x: el._frozenBox.x, y: el._frozenBox.y, w: el._frozenBox.w, h: el._frozenBox.h };
  if (el.points && el.points.length) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const p of el.points) { x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y); }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  return { x: el.x, y: el.y, w: el.w, h: el.h };
}

function drawMarquee() {
  if (!UI.marquee) return;
  const m = UI.marquee;
  const a = worldToScreen(m.x1, m.y1), b = worldToScreen(m.x2, m.y2);
  ctx.save();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = 'rgba(47,111,235,.08)';
  ctx.strokeStyle = 'rgba(47,111,235,.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

export { HANDLE, drawMarquee, elBounds, handleDot, handleSquare, render, syncAttached };
