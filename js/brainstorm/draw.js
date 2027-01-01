/* brainstorm/draw.js — رسم إضافات العصف والعقد */
import { RT } from '../runtime.js';
import { S, clamp, isArabic } from '../state.js';
import { History } from '../history.js';
import { boundsOf, elCenter, worldToScreen } from '../geometry.js';
import { bump, makeText } from '../elements.js';
import { layoutText } from '../text-layout.js';
import { getEl, selectedEls } from '../hit.js';
import { VH, VW, requestRender } from '../render/canvas.js';
import { drawDrawable, roughOpts } from '../render/sketch.js';
import { elBounds } from '../render/overlay.js';
import { toast } from '../ui/toolbar.js';
import { fitToScreen } from '../ui/zoom.js';
import { BM, childrenOf, descendants, edgePoint, elText, elVisible, hexA, linkEls, rootNodes, rrPath, score } from './core.js';

function preDraw(el) {
  if (el.link) {
    const a = getEl(el.link.a), b = getEl(el.link.b);
    if (a && b) {
      let pts;
      if (el.link.route !== 'straight') {
        const wave = el.link.style === 'wave' && typeof RT.linkWavePoints === 'function';
        if (wave) pts = RT.linkWavePoints(a, b, el);
        else if (typeof RT.linkPathPoints === 'function') pts = RT.linkPathPoints(a, b, el);
      }
      if (!pts || !pts.length) pts = [edgePoint(a, b), edgePoint(b, a)];
      const oldPts = el.points;
      let moved = !oldPts || oldPts.length !== pts.length;
      if (!moved) {
        for (let i = 0; i < pts.length; i++) {
          if (Math.abs(oldPts[i].x - pts[i].x) > 0.01 || Math.abs(oldPts[i].y - pts[i].y) > 0.01) { moved = true; break; }
        }
      }
      el.points = pts;
      if (moved) { el._cache = null; el.v = (el.v || 0) + 1; }
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      for (const q of pts) { x1 = Math.min(x1, q.x); y1 = Math.min(y1, q.y); x2 = Math.max(x2, q.x); y2 = Math.max(y2, q.y); }
      el.x = x1; el.y = y1; el.w = Math.max(1, x2 - x1); el.h = Math.max(1, y2 - y1);
    }
  }
  if (el.type === 'text' && el.bm && el.bm.box) {
    const pad = el.bm.pad == null ? 13 : el.bm.pad;
    const x = el.x - pad, y = el.y - pad * 0.85, w = el.w + pad * 2, h = el.h + pad * 1.7;
    const fill = el.bm.fill || '#ffffff';
    const rgh = el.bm.rough == null ? (el.roughness == null ? 1.7 : el.roughness) : el.bm.rough;
    const bw = el.bm.borderW || 1.8;
    const key = [w, h, fill, el.stroke, el.bm.border, bw, rgh, el.seed].join('|');
    if (!el._bxc || el._bxc.key !== key) {
      const bo = roughOpts({
        stroke: el.bm.border || el.stroke,
        strokeWidth: bw,
        roughness: rgh,
        seed: (el.seed || 1) + 5,
        fill: fill,
        fillStyle: 'solid'
      });
      bo.fillWeight = Math.max(1, bw * 0.6);
      el._bxc = { key: key, ox: x, oy: y, opt: bo, sets: [rough.generator().rectangle(x, y, w, h, bo)] };
    }
    for (const d of el._bxc.sets) drawDrawable(ctx, d, el._bxc.opt, x - el._bxc.ox, y - el._bxc.oy);
    if (el.bm.accent) {
      ctx.save();
      ctx.fillStyle = el.bm.accent;
      rrPath(ctx, x, y, w, 4 / Math.max(S.camera.zoom, 0.2), 2);
      ctx.fill();
      ctx.restore();
    }
  }
  if (el.bm && el.bm.frame) {
    ctx.save();
    ctx.strokeStyle = el.bm.frameColor || hexA(el.stroke, 0.55);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([10, 7]);
    rrPath(ctx, el.x, el.y, el.w, el.h, 16);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFx(el) {
  const z = Math.max(S.camera.zoom, 0.12);
  const m = el.bm;
  const b = elBounds(el);
  const u = 1 / z;
  if (BM.hits.length && BM.hits.indexOf(el.id) >= 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,214,10,.30)';
    ctx.strokeStyle = 'rgba(240,160,0,.95)';
    ctx.lineWidth = 2 * u;
    rrPath(ctx, b.x - 5 * u, b.y - 5 * u, b.w + 10 * u, b.h + 10 * u, 10 * u);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (!m) return;

  if (m.frame) {
    ctx.save();
    ctx.fillStyle = m.frameColor || hexA(el.stroke, 0.9);
    const fs = 15 * u;
    ctx.font = '700 ' + fs + 'px Cairo, sans-serif';
    ctx.direction = isArabic(m.frame) ? 'rtl' : 'ltr';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(m.frame + (m.collapsed ? '  ▸' : ''), b.x + 12 * u, b.y - 8 * u);
    ctx.restore();
  }

  const sc = score(el);
  const cmts = (m.comments || []).length;
  const tags = m.tags || [];
  const showVotes = sc !== 0 || (m.dots && Object.keys(m.dots).length);
  if (showVotes || cmts || tags.length || m.rank) {
    ctx.save();
    let bx = b.x, by = b.y - 12 * u;
    const fs = 12 * u;
    ctx.font = '700 ' + fs + 'px Cairo, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.direction = 'ltr';
    if (showVotes) {
      const label = (sc > 0 ? '+' : '') + sc;
      const w = Math.max(30 * u, ctx.measureText(label).width + 20 * u);
      ctx.fillStyle = sc > 0 ? '#2f9e44' : sc < 0 ? '#e03131' : '#868e96';
      rrPath(ctx, bx, by - 11 * u, w, 22 * u, 11 * u);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + w / 2, by + 0.5 * u);
      bx += w + 4 * u;
    }
    if (cmts) {
      const label = String(cmts);
      const w = Math.max(26 * u, ctx.measureText(label).width + 18 * u);
      ctx.fillStyle = '#1c7ed6';
      rrPath(ctx, bx, by - 11 * u, w, 22 * u, 7 * u);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx + 6 * u, by + 10 * u);
      ctx.lineTo(bx + 12 * u, by + 18 * u);
      ctx.lineTo(bx + 16 * u, by + 10 * u);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + w / 2, by + 0.5 * u);
      bx += w + 5 * u;
    }
    if (m.rank) {
      const r = 12 * u;
      const cxr = b.x + b.w / 2, cyr = b.y - 16 * u;
      ctx.beginPath();
      ctx.arc(cxr, cyr, r, 0, Math.PI * 2);
      ctx.fillStyle = m.rank === 1 ? '#f2c14e' : m.rank === 2 ? '#b9c2cc' : '#c98a4b';
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 ' + (14 * u) + 'px Cairo, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(m.rank), cxr, cyr + 0.5 * u);
      ctx.textBaseline = 'middle';
      ctx.font = '700 ' + fs + 'px Cairo, system-ui, sans-serif';
    }
    if (tags.length) {
      ctx.textAlign = 'left';
      let tx = b.x;
      const ty = b.y + b.h + 6 * u;
      for (const t of tags.slice(0, 4)) {
        ctx.font = '600 ' + (11 * u) + 'px Cairo, system-ui, sans-serif';
        const w = ctx.measureText(t).width + 14 * u;
        ctx.fillStyle = hexA(BM.tagColors[t] || '#868e96', 0.92);
        rrPath(ctx, tx, ty, w, 18 * u, 9 * u);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.fillText(t, tx + w / 2, ty + 9.5 * u);
        tx += w + 4 * u;
        ctx.textAlign = 'left';
      }
    }
    ctx.restore();
  }
  if (m.collapsed) {
    ctx.save();
    const n = descendants(el.id).length;
    const label = '+' + n;
    const fs = 12 * u;
    ctx.font = '700 ' + fs + 'px Cairo, system-ui, sans-serif';
    const w = ctx.measureText(label).width + 18 * u;
    ctx.fillStyle = '#495057';
    rrPath(ctx, b.x + b.w - w, b.y + b.h + 5 * u, w, 20 * u, 10 * u);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, b.x + b.w - w / 2, b.y + b.h + 15 * u);
    ctx.restore();
  }
}

function detailCap(el) {
  if (!BM.ui.detail) return 0;
  if (el.type !== 'text' || el._editing) return 0;
  if (el.bm && el.bm.box) return 0;
  const z = S.camera.zoom;
  if (z < 0.45) return 1;
  if (z < 0.8) return 3;
  return 0;
}

function nextSlot(w, h) {
  const cw = 320, chh = 160, gx = 44, gy = 50;
  const boxes = S.elements.filter((e) => !(e.bm && e.bm.frame) && !e.link).map((e) => elBounds(e));
  for (let r = 0; r < 120; r++) {
    for (let c = 0; c < 4; c++) {
      const x = 60 + c * (cw + gx), y = 60 + r * (chh + gy);
      const rect = { x: x - 12, y: y - 12, w: w + 24, h: h + 24 };
      const hit = boxes.some((b) => !(b.x + b.w < rect.x || b.x > rect.x + rect.w || b.y + b.h < rect.y || b.y > rect.y + rect.h));
      if (!hit) return { x: x + (cw - w) / 2, y: y + (chh - h) / 2 };
    }
  }
  return { x: 60, y: 60 };
}

function makeNode(text, opts) {
  opts = opts || {};
  const el = makeText(0, 0, String(text == null ? '' : text));
  el.fontFamily = opts.font || 'Aref Ruqaa';
  el.fontSize = opts.size || 22;
  el.maxW = opts.maxW || 230;
  el.textAlign = 'center';
  el.bm = { box: true, pad: 13, fill: opts.fill || '#ffffff', round: 14 };
  if (opts.accent) el.bm.accent = opts.accent;
  layoutText(el);
  return el;
}

function placeNode(el, pos) {
  const slot = pos || nextSlot(el.w + 26, el.h + 26);
  el.x = slot.x; el.y = slot.y;
  S.elements.push(el);
  return el;
}

function addIdea(text, opts) {
  opts = opts || {};
  const clean = String(text || '').trim();
  if (!clean) return null;
  if (!opts.size && window.innerWidth < 700) opts.size = 17;
  if (!opts.maxW && window.innerWidth < 700) opts.maxW = 190;
  History.push();
  const el = makeNode(clean, opts);
  placeNode(el, opts.pos);
  if (opts.parentId) {
    const p = getEl(opts.parentId);
    if (p) { linkEls(p, el); }
  }
  S.selection = [el.id];
  BM.timer.count = (BM.timer.count || 0) + 1;
  RT.afterChange(true);
  ensureVisible(el);
  return el;
}

function ensureVisible(el) {
  const b = elBounds(el);
  const p = worldToScreen(b.x + b.w / 2, b.y + b.h / 2);
  const m = 140;
  if (p.x < m || p.x > VW - m || p.y < m || p.y > VH - m) {
    S.camera.x += VW / 2 - p.x;
    S.camera.y += VH / 2 - p.y;
    requestRender();
  }
}

function clusters(list) {
  const els = (list || S.elements).filter((e) => elVisible(e));
  const used = new Set();
  const out = [];
  const hosts = els.filter((e) => (e.type === 'rect' || e.type === 'ellipse' || e.type === 'diamond') && !e.link);
  for (const h of hosts) {
    const hb = elBounds(h);
    const inside = els.filter((e) => e !== h && e.type === 'text' && !e.attachedTo &&
      elCenter(e).x >= hb.x && elCenter(e).x <= hb.x + hb.w && elCenter(e).y >= hb.y && elCenter(e).y <= hb.y + hb.h);
    if (!inside.length) continue;
    used.add(h.id);
    inside.forEach((i) => used.add(i.id));
    out.push({ host: h, items: [h, ...inside] });
  }
  for (const e of els) {
    if (used.has(e.id)) continue;
    if (e.link) continue;
    if (e.bm && e.bm.frame) continue;
    used.add(e.id);
    out.push({ host: e, items: [e] });
  }
  out.forEach((c) => { c.box = boundsOf(c.items); });
  return out;
}

function moveCluster(c, tx, ty) {
  const dx = tx - c.box.x, dy = ty - c.box.y;
  c.items.forEach((el) => { el.x += dx; el.y += dy; bump(el); });
  c.box.x = tx; c.box.y = ty;
}

function targetClusters() {
  const sel = selectedEls();
  if (sel.length >= 2) {
    const set = new Set(sel.map((e) => e.id));
    const all = clusters();
    const picked = all.filter((c) => c.items.some((i) => set.has(i.id)));
    if (picked.length >= 2) return picked;
  }
  return clusters();
}

function alignSel(mode) {
  const cs = targetClusters();
  if (cs.length < 2) { toast('اختار عنصرين على الأقل / Select at least two'); return; }
  History.push();
  const all = boundsOf(cs.flatMap((c) => c.items));
  for (const c of cs) {
    if (mode === 'left') moveCluster(c, all.x, c.box.y);
    else if (mode === 'right') moveCluster(c, all.x + all.w - c.box.w, c.box.y);
    else if (mode === 'top') moveCluster(c, c.box.x, all.y);
    else if (mode === 'bottom') moveCluster(c, c.box.x, all.y + all.h - c.box.h);
    else if (mode === 'cx') moveCluster(c, all.x + (all.w - c.box.w) / 2, c.box.y);
    else if (mode === 'cy') moveCluster(c, c.box.x, all.y + (all.h - c.box.h) / 2);
  }
  RT.afterChange(true);
  toast('تم المحاذاة / Aligned');
}

function distributeSel(axis) {
  const cs = targetClusters();
  if (cs.length < 3) { toast('اختار ٣ عناصر على الأقل / Select at least three'); return; }
  History.push();
  if (axis === 'x') {
    cs.sort((a, b) => a.box.x - b.box.x);
    const first = cs[0].box, last = cs[cs.length - 1].box;
    const total = last.x + last.w - first.x;
    const sumW = cs.reduce((s, c) => s + c.box.w, 0);
    const gap = (total - sumW) / (cs.length - 1);
    let x = first.x;
    for (const c of cs) { moveCluster(c, x, c.box.y); x += c.box.w + gap; }
  } else {
    cs.sort((a, b) => a.box.y - b.box.y);
    const first = cs[0].box, last = cs[cs.length - 1].box;
    const total = last.y + last.h - first.y;
    const sumH = cs.reduce((s, c) => s + c.box.h, 0);
    const gap = (total - sumH) / (cs.length - 1);
    let y = first.y;
    for (const c of cs) { moveCluster(c, c.box.x, y); y += c.box.h + gap; }
  }
  RT.afterChange(true);
  toast('تم التوزيع / Distributed');
}

function gridArrange(n) {
  const cs = targetClusters();
  if (!cs.length) return;
  History.push();
  const cols = Math.max(1, n || Math.round(Math.sqrt(cs.length)) || 1);
  const cw = Math.max(...cs.map((c) => c.box.w)) + 46;
  const chh = Math.max(...cs.map((c) => c.box.h)) + 52;
  const x0 = Math.min(...cs.map((c) => c.box.x));
  const y0 = Math.min(...cs.map((c) => c.box.y));
  cs.forEach((c, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    moveCluster(c, x0 + col * cw + (cw - 46 - c.box.w) / 2, y0 + row * chh);
  });
  RT.afterChange(true);
  toast('ترتيب شبكي / Grid arranged');
}

function tidyLayout() {
  const cs = clusters();
  if (!cs.length) { toast('اللوحة فاضية / Board is empty'); return; }
  History.push();
  const cols = clamp(Math.ceil(Math.sqrt(cs.length)), 1, 5);
  const cw = Math.max(...cs.map((c) => c.box.w)) + 60;
  const chh = Math.max(...cs.map((c) => c.box.h)) + 70;
  const x0 = Math.min(...cs.map((c) => c.box.x));
  const y0 = Math.min(...cs.map((c) => c.box.y));
  cs.forEach((c, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    moveCluster(c, x0 + col * cw, y0 + row * chh);
  });
  RT.afterChange(true);
  fitToScreen();
  toast('تم الترتيب / Tidy');
}

function autoLayout(kind) {
  const roots = selectedEls().filter((e) => !e.link);
  const root = roots[0] || rootNodes()[0];
  if (!root) { toast('محتاج فكرة رئيسية / Need a root idea'); return; }
  History.push();
  if (kind === 'radial') {
    const cx = elCenter(root).x, cy = elCenter(root).y;
    const lvl1 = childrenOf(root.id);
    const R = Math.max(300, 120 + lvl1.length * 40);
    lvl1.forEach((c, i) => {
      const a = (i / Math.max(lvl1.length, 1)) * Math.PI * 2 - Math.PI / 2;
      const tx = cx + Math.cos(a) * R, ty = cy + Math.sin(a) * R;
      moveTo(c, tx, ty);
      const kids = childrenOf(c.id);
      const R2 = R + 280;
      kids.forEach((k, j) => {
        const a2 = a + (j - (kids.length - 1) / 2) * (0.9 / Math.max(kids.length, 1) * 2);
        moveTo(k, cx + Math.cos(a2) * R2, cy + Math.sin(a2) * R2);
      });
    });
  } else {
    const startX = elCenter(root).x - 600, startY = elCenter(root).y - 400;
    const level = [root];
    let y = startY;
    let depth = 0;
    const seen = new Set([root.id]);
    while (level.length && depth < 6) {
      let x = startX + depth * 360;
      for (const node of level) {
        moveTo(node, x, y);
        y += Math.max(node.h + 60, 120);
      }
      const next = [];
      for (const node of level) for (const k of childrenOf(node.id)) { if (!seen.has(k.id)) { seen.add(k.id); next.push(k); } }
      level.length = 0; level.push(...next);
      depth++;
      y = startY;
    }
  }
  RT.afterChange(true);
  fitToScreen();
  toast('تخطيط تلقائي / Auto layout');
}

function moveTo(el, cx, cy) {
  const b = elBounds(el);
  const dx = cx - (b.x + b.w / 2), dy = cy - (b.y + b.h / 2);
  el.x += dx; el.y += dy; bump(el);
}

function outlineRows() {
  const rows = [];
  const seen = new Set();
  const walk = (el, depth) => {
    if (!el || seen.has(el.id) || depth > 8) return;
    seen.add(el.id);
    rows.push({ el, depth });
    for (const c of childrenOf(el.id)) walk(c, depth + 1);
  };
  for (const r of rootNodes()) walk(r, 0);
  for (const el of S.elements) {
    if (seen.has(el.id) || el.link || (el.bm && el.bm.frame)) continue;
    if (!elText(el)) continue;
    walk(el, 0);
  }
  return rows;
}

function outlineText() {
  return outlineRows().map((r) => '  '.repeat(r.depth) + (r.depth ? '• ' : '◆ ') + (elText(r.el) || '(بدون نص)')).join('\n');
}

export { addIdea, alignSel, autoLayout, clusters, detailCap, distributeSel, drawFx, ensureVisible, gridArrange, makeNode, moveCluster, moveTo, nextSlot, outlineRows, outlineText, placeNode, preDraw, targetClusters, tidyLayout };
