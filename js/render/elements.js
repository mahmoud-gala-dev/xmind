/* render/elements.js — رسم العناصر والجداول والقوائم */
import { RT } from '../runtime.js';
import { isArabic } from '../state.js';
import { elCenter } from '../geometry.js';
import { fontFor, fontString, layoutText, textDirection } from '../text-layout.js';
import { requestRender } from './canvas.js';
import { drawDrawable, roughOpts, roughOutline, roughWobbleSmooth } from './sketch.js';

function geomKey(el) {
  const pts = el.points ? el.points.map((q) => Math.round((q.x - el.x) * 100) / 100 + ':' + Math.round((q.y - el.y) * 100) / 100).join(',') : '';
  const items = el.items ? el.items.length + ':' + el.items.map((it) => (it.checked ? 1 : 0) + '' + (it.level || 0)).join('') : '';
  return [el.type, Math.round(el.w * 100) / 100, Math.round(el.h * 100) / 100, el.stroke, el.strokeWidth, el.roughness,
    el.fill, el.fillStyle, el.opacity, el.seed, el.dash || '', (el.headerRow ? 1 : 0) + ':' + (el.zebra ? 1 : 0) + ':' + ((el.merges || []).map((m) => m.r + '.' + m.c + '.' + m.r2 + '.' + m.c2).join(',')), (el.link && el.link.double) ? 1 : 0, el.numbered ? 1 : 0, el.rows, el.cols,
    (el.colW || []).map((n) => Math.round(n * 10) / 10).join('/'), (el.rowH || []).map((n) => Math.round(n * 10) / 10).join('/'),
    pts, items].join('|');
}

function fillRect(gen, o, x, y, w, h, color, seed) {
  const d = gen.rectangle(x, y, w, h, Object.assign({}, o, { stroke: 'none', fill: color, fillStyle: 'solid', seed: seed }));
  if (d && d.sets) d.sets.forEach((st) => { st.fill = color; });
  return d;
}

function drawableFor(el) {
  const _key = geomKey(el);
  if (el._cache && el._cache.key === _key) return el._cache;
  const gen = rough.generator();
  const o = roughOpts(el);
  const sets = [];
  const cx = el.x + el.w / 2, cy = el.y + el.h / 2;
  switch (el.type) {
    case 'rect': {
      const pts = [[el.x, el.y], [el.x + el.w, el.y], [el.x + el.w, el.y + el.h], [el.x, el.y + el.h]];
      if (o.fill) sets.push(gen.rectangle(el.x, el.y, el.w, el.h, { ...o, stroke: 'none' }));
      sets.push(roughOutline(gen, pts, o, el.seed || 1));
      break;
    }
    case 'ellipse':
      sets.push(gen.ellipse(cx, cy, el.w, el.h, o));
      break;
    case 'diamond': {
      const pts = [[cx, el.y], [el.x + el.w, cy], [cx, el.y + el.h], [el.x, cy]];
      if (o.fill) sets.push(gen.polygon(pts, { ...o, stroke: 'none' }));
      sets.push(roughOutline(gen, pts, o, (el.seed || 1) + 3));
      break;
    }
    case 'line': case 'arrow': {
      const p = el.points;
      const amp = Math.min(4, (o.roughness || 0) * 1.9);
      const isWave = !!(el.link && el.link.style === 'wave');
      const wob = isWave ? p.slice() : roughWobbleSmooth(p, amp, el.seed || 1);
      /* جسم الخط بيترسم من نقاط التمويج على طول (مفيش عشوائية جديدة كل فريم = مفيش رعشة) */
      if (wob.length > 1) sets.push({ shape: 'path', sets: [{ type: 'strokePath', stroke: o.stroke, strokeWidth: o.strokeWidth, ops: wob.map((q, i) => ({ op: i ? 'lineTo' : 'move', data: [q.x, q.y] })) }] });
      else for (let i = 0; i < p.length - 1; i++) sets.push(gen.line(p[i].x, p[i].y, p[i + 1].x, p[i + 1].y, o));
      if (el.type === 'arrow') {
        const a = p[p.length - 2], b = p[p.length - 1];
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const len = Math.max(13, (el.strokeWidth || 2) * 7);
        const spread = 0.42;
        sets.push(gen.line(b.x, b.y, b.x - len * Math.cos(ang - spread), b.y - len * Math.sin(ang - spread), { ...o, seed: (el.seed || 1) + 7, roughness: Math.min(1, o.roughness) }));
        sets.push(gen.line(b.x, b.y, b.x - len * Math.cos(ang + spread), b.y - len * Math.sin(ang + spread), { ...o, seed: (el.seed || 1) + 13, roughness: Math.min(1, o.roughness) }));
        if (el.link && el.link.double && p.length > 1) {
          const s0 = p[0], s1 = p[1];
          const ang0 = Math.atan2(s1.y - s0.y, s1.x - s0.x);
          sets.push(gen.line(s0.x, s0.y, s0.x + len * Math.cos(ang0 - spread), s0.y + len * Math.sin(ang0 - spread), { ...o, seed: (el.seed || 1) + 17, roughness: Math.min(1, o.roughness) }));
          sets.push(gen.line(s0.x, s0.y, s0.x + len * Math.cos(ang0 + spread), s0.y + len * Math.sin(ang0 + spread), { ...o, seed: (el.seed || 1) + 19, roughness: Math.min(1, o.roughness) }));
        }
      }
      break;
    }
    case 'table': {
      const xs = tableX(el), ys = tableY(el);
      const tpts = [[el.x, el.y], [el.x + el.w, el.y], [el.x + el.w, el.y + el.h], [el.x, el.y + el.h]];
      if (o.fill) sets.push(gen.rectangle(el.x, el.y, el.w, el.h, { ...o, seed: (el.seed || 1), stroke: 'none' }));
      if (el.headerRow && el.rows > 1) sets.push(fillRect(gen, o, el.x, el.y, el.w, ys[1] - el.y, el.headerFill || '#e9eef7', (el.seed || 1) + 31));
      if (el.zebra && el.rows > 1) {
        for (let j = 1; j < el.rows; j += 2) {
          const y1 = ys[j], y2 = ys[j + 1] == null ? el.y + el.h : ys[j + 1];
          sets.push(fillRect(gen, o, el.x, y1, el.w, y2 - y1, el.zebraFill || '#f6f8fc', (el.seed || 1) + 41 + j));
        }
      }
      sets.push(roughOutline(gen, tpts, { ...o, seed: (el.seed || 1) }, el.seed || 1));
      const rr = Math.max(0.35, Math.min(1.4, (o.roughness || 0) * 0.75));
      if (el.merges && el.merges.length) {
        for (let i = 1; i < el.cols; i++) {
          for (let j = 0; j < el.rows; j++) {
            const a = mergeRect(el, j, i - 1), b = mergeRect(el, j, i);
            if (a && a === b) continue;
            sets.push(gen.line(xs[i], ys[j], xs[i], ys[j + 1], { ...o, seed: (el.seed || 1) + i * 3 + j, roughness: rr }));
          }
        }
        for (let j = 1; j < el.rows; j++) {
          for (let c = 0; c < el.cols; c++) {
            const a = mergeRect(el, j - 1, c), b = mergeRect(el, j, c);
            if (a && a === b) continue;
            sets.push(gen.line(xs[c], ys[j], xs[c + 1], ys[j], { ...o, seed: (el.seed || 1) + j * 5 + c, roughness: rr }));
          }
        }
      } else {
        for (let i = 1; i < el.cols; i++) sets.push(gen.line(xs[i], el.y, xs[i], el.y + el.h, { ...o, seed: (el.seed || 1) + i * 3, roughness: rr }));
        for (let j = 1; j < el.rows; j++) sets.push(gen.line(el.x, ys[j], el.x + el.w, ys[j], { ...o, seed: (el.seed || 1) + j * 5, roughness: rr }));
      }
      break;
    }
    case 'checklist': {
      const cm = RT.layoutChecklist(el);
      const box = cm.boxSize;
      el.items.forEach((it, i) => {
        const row = cm.rows && cm.rows[i];
        if (!row) return;
        const y = row.top;
        const bx = row.box ? row.box.x : (el.rtl ? el.x + el.w - box : el.x);
        sets.push(gen.rectangle(bx, y, box, box, { ...o, seed: (el.seed || 1) + i * 11, fill: undefined }));
        if (it.checked) {
          const s = { ...o, seed: (el.seed || 1) + i * 17, fill: undefined };
          sets.push(gen.line(bx + box * 0.18, y + box * 0.55, bx + box * 0.44, y + box * 0.82, s));
          sets.push(gen.line(bx + box * 0.44, y + box * 0.82, bx + box * 0.86, y + box * 0.16, s));
        }
      });
      break;
    }
  }
  el._cache = { key: _key, ox: el.x, oy: el.y, sets };
  return el._cache;
}

function mergeRect(el, r, c) {
  const ms = el.merges || [];
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    if (r >= m.r && r <= m.r2 && c >= m.c && c <= m.c2) return m;
  }
  return null;
}

function tableX(el) {
  const xs = [el.x];
  let acc = el.x;
  for (let i = 0; i < el.cols; i++) { acc += el.colW[i]; xs.push(acc); }
  return xs;
}

function tableY(el) {
  const ys = [el.y];
  let acc = el.y;
  for (let j = 0; j < el.rows; j++) { acc += el.rowH[j]; ys.push(acc); }
  return ys;
}

function wrapInWidth(text, maxW, font) {
  ctx.save();
  ctx.font = font;
  const out = [];
  for (const para of String(text || '').split('\n')) {
    if (!para) { out.push(''); continue; }
    let line = '';
    for (const word of para.split(/(\s+)/).filter(Boolean)) {
      const test = line + word;
      if (ctx.measureText(test).width > maxW && line.trim()) { out.push(line.replace(/\s+$/, '')); line = word.replace(/^\s+/, ''); }
      else line = test;
    }
    out.push(line);
  }
  ctx.restore();
  return out;
}

function layoutChecklist(el) {
  const font = fontString(el.fontSize, el.fontFamily, 400, false);
  const box = Math.round(el.fontSize * 0.95);
  const gap = Math.round(el.fontSize * 0.5);
  const textW = Math.max(60, el.w - box - gap - 8);
  const lines = el.items.map((it) => wrapInWidth(it.text, textW, font));
  const lh = Math.round(el.fontSize * 1.35);
  const offsets = [];
  let y = 0;
  el.items.forEach((it, i) => {
    offsets.push(y);
    y += Math.max(box, lines[i].length * lh) + Math.round(el.fontSize * 0.42);
  });
  el._m = { v: el.v, boxSize: box, offsets, lines, lh, gap, total: y };
  el.h = Math.max(y - el.fontSize * 0.42, box);
  return el._m;
}
RT.layoutChecklist = layoutChecklist;

function drawTextLines(lines, x, y, lh, align, dir, color, font) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  ctx.direction = dir;
  ctx.textAlign = align;
  let cy = y;
  for (const line of lines) { ctx.fillText(line, x, cy); cy += lh; }
  ctx.restore();
}

function drawElement(el) {
  if (el.type === 'text' && el._editing) return;
  if (el.opacity != null && el.opacity < 1) { ctx.save(); ctx.globalAlpha = el.opacity; }
  const rot = el.angle || 0;
  if (rot) {
    const c = elCenter(el);
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(rot); ctx.translate(-c.x, -c.y);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (el.type === 'text') {
    const m = layoutText(el);
    drawTextLines(m.lines, el.textAlign === 'left' ? el.x : el.textAlign === 'right' ? el.x + el.w : el.x + el.w / 2,
      el.y, m.lh, el.textAlign || 'center', textDirection(el), el.stroke, fontFor(el));
  } else if (el.type === 'freedraw') {
    drawFreehand(el);
  } else if (el.type === 'icon') {
    drawIcon(el);
  } else if (el.type === 'image') {
    drawImageEl(el);
  } else if (el.type === 'table') {
    const dz = drawableFor(el), ro = roughOpts(el);
    for (const d of dz.sets) drawDrawable(ctx, d, ro, el.x - dz.ox, el.y - dz.oy);
    drawTableText(el);
  } else if (el.type === 'checklist') {
    const dz = drawableFor(el), ro = roughOpts(el);
    for (const d of dz.sets) drawDrawable(ctx, d, ro, el.x - dz.ox, el.y - dz.oy);
    RT.drawChecklistText(el);
  } else {
    const dz = drawableFor(el), ro = roughOpts(el);
    for (const d of dz.sets) drawDrawable(ctx, d, ro, el.x - dz.ox, el.y - dz.oy);
  }

  if (rot) ctx.restore();
  if (el.opacity != null && el.opacity < 1) ctx.restore();
}

function drawFreehand(el) {
  const p = el.points;
  if (!p || p.length < 2) return;
  ctx.save();
  ctx.strokeStyle = el.stroke;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i].x + p[i + 1].x) / 2;
    const my = (p[i].y + p[i + 1].y) / 2;
    ctx.quadraticCurveTo(p[i].x, p[i].y, mx, my);
  }
  ctx.lineTo(p[p.length - 1].x, p[p.length - 1].y);
  ctx.stroke();
  ctx.restore();
}

const iconCache = new Map();

function iconImage(el) {
  const key = el.id + ':' + el.v;
  if (iconCache.has(key)) return iconCache.get(key);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${el.stroke}" stroke-width="${Math.max(1.2, (el.strokeWidth || 2) * 0.95)}" stroke-linecap="round" stroke-linejoin="round">${el.svg}</svg>`;
  const img = new Image();
  img.onload = () => requestRender();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  iconCache.set(key, img);
  if (iconCache.size > 400) { const k = iconCache.keys().next().value; iconCache.delete(k); }
  return img;
}

function drawIcon(el) {
  const img = iconImage(el);
  if (img.complete && img.naturalWidth) ctx.drawImage(img, el.x, el.y, el.w, el.h);
}

const imageCache = new Map();

function drawImageEl(el) {
  let img = imageCache.get(el.src);
  if (!img) {
    img = new Image();
    img.onload = () => { imageCache.set(el.src, img); requestRender(); };
    img.src = el.src;
    imageCache.set(el.src, img);
  }
  if (img.complete && img.naturalWidth) ctx.drawImage(img, el.x, el.y, el.w, el.h);
}

const CELL_ALIGN_DEFAULT = 'right:middle';

function cellAlignOf(el, r, c) {
  const a = el.cellAlign && el.cellAlign[r] && el.cellAlign[r][c];
  if (a && typeof a === 'object') return { h: a.h || 'right', v: a.v || 'middle' };
  if (typeof a === 'string' && a.indexOf(':') > 0) {
    const p = a.split(':');
    return { h: p[0] || 'right', v: p[1] || 'middle' };
  }
  return { h: 'right', v: 'middle' };
}

function ensureCellAlign(el) {
  if (!Array.isArray(el.cellAlign)) el.cellAlign = [];
  for (let i = 0; i < el.rows; i++) {
    if (!Array.isArray(el.cellAlign[i])) el.cellAlign[i] = [];
    for (let j = 0; j < el.cols; j++) if (!el.cellAlign[i][j]) el.cellAlign[i][j] = CELL_ALIGN_DEFAULT;
    el.cellAlign[i].length = el.cols;
  }
  el.cellAlign.length = el.rows;
  return el.cellAlign;
}

function setCellAlign(el, r, c, h, v) {
  ensureCellAlign(el);
  const cur = cellAlignOf(el, r, c);
  el.cellAlign[r][c] = (h || cur.h) + ':' + (v || cur.v);
}

function cellSelRange(el) {
  const s = el && el._cellSel;
  if (!s) return null;
  return { r0: Math.min(s.r0, s.r1), r1: Math.max(s.r0, s.r1), c0: Math.min(s.c0, s.c1), c1: Math.max(s.c0, s.c1) };
}

function drawTableText(el) {
  const xs = tableX(el), ys = tableY(el);
  const font = fontString(el.fontSize, el.fontFamily, 400, false);
  const lh = Math.round(el.fontSize * 1.3);
  const pad = 8;
  for (let r = 0; r < el.rows; r++) {
    for (let c = 0; c < el.cols; c++) {
      const text = (el.cells[r] && el.cells[r][c]) || '';
      if (!text) continue;
      /* الخلية اللي بتتكتب دلوقتي مش بترسم — المحرر هو اللي بيعرضها */
      if (typeof RT.editing !== 'undefined' && RT.editing && RT.editing.el === el && RT.editing.cell && RT.editing.cell.r === r && RT.editing.cell.c === c) continue;
      const mr = mergeRect(el, r, c);
      if (mr && (mr.r !== r || mr.c !== c)) continue;
      const cw = mr ? (xs[mr.c2 + 1] - xs[mr.c]) : el.colW[c];
      const ch = mr ? (ys[mr.r2 + 1] - ys[mr.r]) : el.rowH[r];
      const al = cellAlignOf(el, r, c);
      const lines = wrapInWidth(text, Math.max(20, cw - pad * 2), font);
      const total = lines.length * lh;
      const dir = isArabic(text) ? 'rtl' : 'ltr';
      const align = al.h === 'center' ? 'center' : al.h === 'left' ? 'left' : 'right';
      let startY;
      if (al.v === 'top') startY = ys[r] + pad;
      else if (al.v === 'bottom') startY = ys[r] + ch - pad - total;
      else startY = ys[r] + (ch - total) / 2;
      startY = Math.max(ys[r] + pad, Math.min(startY, ys[r] + ch - pad - total));
      const x = align === 'center' ? xs[c] + cw / 2 : align === 'right' ? xs[c] + cw - pad : xs[c] + pad;
      ctx.save();
      ctx.beginPath();
      ctx.rect(xs[c] + 0.5, ys[r] + 0.5, Math.max(1, cw - 1), Math.max(1, ch - 1));
      ctx.clip();
      drawTextLines(lines, x, startY, lh, align, dir, el.stroke, font);
      ctx.restore();
    }
  }
}

function drawChecklistText(el) {
  const m = RT.layoutChecklist(el);
  const font = fontString(el.fontSize, el.fontFamily, 400, false);
  const lh = m.lh;
  el.items.forEach((it, i) => {
    const y = el.y + m.offsets[i];
    const bx = el.rtl ? el.x + el.w - m.boxSize : el.x;
    const tx = el.rtl ? bx - m.gap : bx + m.boxSize + m.gap;
    const dir = isArabic(it.text) ? 'rtl' : 'ltr';
    const align = el.rtl ? 'right' : 'left';
    const lines = m.lines[i];
    ctx.save();
    ctx.font = font;
    ctx.fillStyle = el.stroke;
    ctx.globalAlpha = (it.checked ? 0.55 : 1) * (el.opacity == null ? 1 : el.opacity);
    ctx.textBaseline = 'top';
    ctx.direction = dir;
    ctx.textAlign = align;
    let cy = y + 1;
    for (const line of lines) { ctx.fillText(line, tx, cy); cy += lh; }
    ctx.restore();
  });
}
RT.drawChecklistText = drawChecklistText;

export { CELL_ALIGN_DEFAULT, cellAlignOf, cellSelRange, mergeRect, drawElement, drawFreehand, drawIcon, drawImageEl, drawTableText, drawTextLines, drawableFor, ensureCellAlign, geomKey, iconCache, iconImage, imageCache, setCellAlign, tableX, tableY, wrapInWidth };
