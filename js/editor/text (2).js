/* editor/text.js — محرر الكتابة فوق اللوحة */
import { RT } from '../runtime.js';
import { $, S, canvas, clamp, isArabic } from '../state.js';
import { History } from '../history.js';
import { elCenter, screenToWorld, worldToScreen } from '../geometry.js';
import { bump, makeText } from '../elements.js';
import { fontFor, fontStack, layoutText } from '../text-layout.js';
import { hitTop } from '../hit.js';
import { requestRender } from '../render/canvas.js';
import { cellAlignOf } from '../render/elements.js';
import { render, syncAttached } from '../render/overlay.js';
import { addLabelToLine, tableCellAt } from './targets.js';
import { toast } from '../ui/toolbar.js';

const editorHost = $('#editorHost');

RT.editing = null;

const _metricCtx = document.createElement('canvas').getContext('2d');

const _metricCache = new Map();

function fontMetrics(el) {
  const key = [el.fontFamily, el.fontSize, el.fontWeight || 400, el.fontStyle || 'normal'].join('|');
  const hit = _metricCache.get(key);
  if (hit) return hit;
  _metricCtx.save();
  _metricCtx.font = fontFor(el);
  const t = _metricCtx.measureText('Hg');
  _metricCtx.restore();
  const asc = t.fontBoundingBoxAscent || el.fontSize * 0.8;
  const desc = t.fontBoundingBoxDescent || el.fontSize * 0.2;
  const lh = Math.round(el.fontSize * 1.3);
  const m = { asc, desc, lh, halfLeading: (lh - (asc + desc)) / 2, topBase: canvasTopBaseline(el) };
  if (_metricCache.size > 300) _metricCache.clear();
  _metricCache.set(key, m);
  return m;
}

const _probeCv = document.createElement('canvas');

_probeCv.width = 1280;

_probeCv.height = 880;

const _probeCtx = _probeCv.getContext('2d');

const _baseCache = new Map();

function canvasTopBaseline(el) {
  const key = [el.fontFamily, el.fontSize, el.fontWeight || 400, el.fontStyle || 'normal'].join('|');
  const hit = _baseCache.get(key);
  if (hit != null) return hit;
  let B = 0;
  try {
    const SC = 4;
    _probeCtx.setTransform(1, 0, 0, 1, 0, 0);
    _probeCtx.clearRect(0, 0, _probeCv.width, _probeCv.height);
    _probeCtx.setTransform(SC, 0, 0, SC, 0, 0);
    _probeCtx.font = fontFor(el);
    _probeCtx.fillStyle = '#000';
    _probeCtx.textBaseline = 'top';
    _probeCtx.fillText('Hg', 10, 40);
    _probeCtx.textBaseline = 'alphabetic';
    _probeCtx.fillText('Hg', 10, 160);
    const w = _probeCv.width, h = _probeCv.height;
    const data = _probeCtx.getImageData(0, 0, w, h).data;
    const inkTop = (y0, y1) => {
      for (let y = y0; y < y1; y++) {
        for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 24) return y / SC;
      }
      return null;
    };
    const t1 = inkTop(0, 110 * SC);
    const t2 = inkTop(110 * SC, 220 * SC);
    if (t1 != null && t2 != null) B = 120 + (t1 - t2);
  } catch (err) { B = 0; }
  if (!isFinite(B)) B = 0;
  _baseCache.set(key, B);
  return B;
}

const _measureSpan = document.createElement('span');

_measureSpan.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden;white-space:pre;pointer-events:none;';

document.body.appendChild(_measureSpan);

function domTextWidth(text, font) {
  _measureSpan.style.font = font;
  _measureSpan.style.wordSpacing = '0px';
  _measureSpan.textContent = text;
  return _measureSpan.getBoundingClientRect().width;
}

function spaceCompensation(el, text) {
  const font = fontFor(el);
  ctx.save();
  ctx.font = font;
  let comp = 0, best = -1, sumC = 0, sumD = 0, sumSp = 0;
  for (const line of String(text == null ? '' : text).split('\n')) {
    const c = ctx.measureText(line).width;
    const d = domTextWidth(line, font);
    const sp = (line.match(/ /g) || []).length;
    sumC += c; sumD += d; sumSp += sp;
    if (sp && c > best) { best = c; comp = (c - d) / sp; }
  }
  ctx.restore();
  if (best < 0) comp = sumSp ? (sumC - sumD) / sumSp : 0;
  if (!isFinite(comp) || Math.abs(comp) < 0.05) return 0;
  return clamp(comp, -16, 16);
}

function startTextEdit(el, opts = {}) {
  if (typeof commitEdit === 'function') commitEdit();
  RT.editing = { el, isNew: !!opts.isNew, cell: opts.cell || null, item: opts.item == null ? null : opts.item };
  const ta = document.createElement('textarea');
  ta.className = 'inline-editor';
  ta.value = opts.value != null ? opts.value : (el.text || '');
  ta.dir = isArabic(ta.value) ? 'rtl' : 'ltr';
  ta.style.color = el.stroke || S.ink;
  ta.style.caretColor = el.stroke || S.ink;
  if (!RT.editing.cell && RT.editing.item == null) {
    /* بنثبّت هندسة العنصر طول ما المحرر مفتوح: الأسهم بتتحسب على الصندوق ده
       فمش بتتحرك مع كل حرف، وبتتعاد مرة واحدة بس عند التثبيت */
    el._frozenBox = { x: el.x, y: el.y, w: el.w, h: el.h };
    RT.editing.centerX = el.x + el.w / 2;
    RT.editing.rightX = el.x + el.w;
    RT.editing.leftX = el.x;
  }
  editorHost.appendChild(ta);
  RT.editing.ta = ta;
  positionEditor(ta, el, opts);
  el._editing = true;
  requestRender();
  ta.focus();
  if (opts.selectAll) ta.select();
  requestAnimationFrame(() => { if (RT.editing && RT.editing.ta === ta) ta.focus(); });
  ta.addEventListener('input', () => {
    if (!RT.editing || RT.editing.ta !== ta) return;
    autoGrow(ta);
    if (RT.editing.cell || RT.editing.item != null) { requestRender(); return; }
    /* تخطيط حي: الصندوق بيكبر مع الكتابة والخط والأسطر ثابتين */
    el.text = ta.value;
    ta.dir = isArabic(ta.value) ? 'rtl' : 'ltr';
    bump(el);
    layoutText(el);
    if ((el.textAlign || 'center') === 'center') el.x = RT.editing.centerX - el.w / 2;
    else if (el.textAlign === 'right') el.x = RT.editing.rightX - el.w;
    else el.x = RT.editing.leftX;
    positionEditor(ta, el, {});
    render();
  });
  ta.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Escape') { ev.preventDefault(); commitEdit(); }
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); commitEdit(); }
  });
  ta.addEventListener('blur', () => { if (RT.editing && RT.editing.ta === ta) commitEdit(); });
}
RT.startTextEdit = startTextEdit;

function refreshEditingLayout() {
  if (typeof RT.editing === 'undefined' || !RT.editing || !RT.editing.el) return;
  if (RT.editing.cell || RT.editing.item != null) return;
  const el = RT.editing.el, ta = RT.editing.ta;
  if (!ta || !el) return;
  bump(el);
  layoutText(el);
  if ((el.textAlign || 'center') === 'center' && RT.editing.centerX != null) el.x = RT.editing.centerX - el.w / 2;
  else if (el.textAlign === 'right' && RT.editing.rightX != null) el.x = RT.editing.rightX - el.w;
  positionEditor(ta, el, {});
  render();
}

function positionEditor(ta, el, opts) {
  const z = S.camera.zoom;
  if (opts.cell) {
    const cell = opts.cell;
    const m = fontMetrics(el);
    const al = cellAlignOf(el, cell.r, cell.c);
    const p = worldToScreen(cell.x, cell.y);
    const pad = 8;
    ta.style.left = p.x + 'px';
    ta.style.top = p.y + 'px';
    ta.style.width = Math.max(40, cell.w * z) + 'px';
    ta.style.fontSize = (el.fontSize * z) + 'px';
    ta.style.fontFamily = fontStack(el.fontFamily);
    ta.style.fontWeight = el.fontWeight || 400;
    ta.style.lineHeight = (m.lh * z) + 'px';
    ta.style.wordSpacing = (spaceCompensation(el, ta.value) * z) + 'px';
    ta.style.padding = (pad * z) + 'px';
    ta.style.textAlign = al.h;
    ta.style.direction = isArabic(ta.value) ? 'rtl' : 'ltr';
    ta.style.height = Math.max(24, cell.h * z) + 'px';
    autoGrow(ta);
    const inner = Math.max(10, cell.h * z - 2 * pad * z);
    const textH = Math.max(m.lh * z, ta.scrollHeight - 2 * pad * z);
    const off = al.v === 'top' ? 0 : al.v === 'bottom' ? Math.max(0, inner - textH) : Math.max(0, (inner - textH) / 2);
    ta.style.height = Math.max(24, cell.h * z) + 'px';
    ta.style.paddingTop = (pad * z + off) + 'px';
    return;
  }
  const m = fontMetrics(el);
  const wrapW = Math.max(40, el.maxW || 640) * z;
  const align = el.textAlign || 'center';
  const p = worldToScreen(el.x, el.y);
  const c = elCenter(el);
  let left = p.x;
  if (align === 'center') left = worldToScreen(c.x, 0).x - wrapW / 2;
  else if (align === 'right') left = worldToScreen(el.x + el.w, 0).x - wrapW;
  ta.style.left = left + 'px';
  ta.style.top = (p.y + (m.topBase - m.halfLeading - m.asc) * z) + 'px';
  ta.style.width = wrapW + 'px';
  ta.style.fontSize = (el.fontSize * z) + 'px';
  ta.style.fontFamily = fontStack(el.fontFamily);
  ta.style.fontWeight = el.fontWeight || 400;
  ta.style.fontStyle = el.fontStyle || 'normal';
  ta.style.lineHeight = (m.lh * z) + 'px';
  ta.style.letterSpacing = 'normal';
  ta.style.wordSpacing = (spaceCompensation(el, ta.value) * z) + 'px';
  ta.style.textAlign = align;
  ta.style.direction = isArabic(ta.value) ? 'rtl' : 'ltr';
  ta.style.transform = el.angle ? `rotate(${el.angle}rad)` : 'none';
  ta.style.transformOrigin = '0 0';
  autoGrow(ta);
}

function autoGrow(ta) {
  ta.rows = 1;                    /* عشان الارتفاع التلقائي ما يبقاش سطرين */
  ta.style.height = 'auto';
  ta.style.height = Math.max(28, ta.scrollHeight) + 'px';
}

function createTextAt(w, text) {
  const el = makeText(w.x, w.y - S.fontSize / 2, text || '');
  layoutText(el);
  el.x = w.x - el.w / 2;
  S.elements.push(el);
  S.selection = [el.id];
  RT.startTextEdit(el, { isNew: !text, selectAll: !!text });
  RT.afterChange(true);
  return el;
}

function commitEdit(cancel) {
  if (!RT.editing) return;
  const { el, ta, isNew, cell, item } = RT.editing;
  const val = cancel ? (el.text || '') : ta.value;
  el._editing = false;
  delete el._frozenBox;
  RT.editing = null;
  ta.remove();
  if (cell) {
    if (val.trim() || cancel === undefined) {
      el.cells[cell.r][cell.c] = val;
      bump(el);
    }
  } else if (item != null) {
    if (val.trim()) { el.items[item].text = val; bump(el); }
  } else {
    el.text = val;
    if (!val.trim() && isNew) {
      S.elements = S.elements.filter((x) => x.id !== el.id);
      S.selection = S.selection.filter((id) => id !== el.id);
    } else {
      bump(el);
      layoutText(el);
      if (el.attachedTo) syncAttached(el);
    }
  }
  History.push();
  RT.afterChange(true);
}

canvas.addEventListener('dblclick', (e) => {
  const w = screenToWorld(e.clientX, e.clientY);
  const el = hitTop(w.x, w.y, 9 / S.camera.zoom, true);
  if (el && el.locked) { toast('العنصر مقفول — افتح القفل من كليك يمين / Locked'); return; }
  if (!el) { createTextAt(w, ''); return; }
  S.selection = [el.id];
  RT.afterChange(true);
  if (el.type === 'text') { RT.startTextEdit(el); return; }
  if (el.type === 'table') {
    const cell = tableCellAt(el, w.x, w.y);
    if (cell) RT.startTextEdit(el, { cell: { r: cell.r, c: cell.c, x: cell.x, y: cell.y, w: cell.w, h: cell.h }, value: el.cells[cell.r][cell.c] || '' });
    return;
  }
  if (el.type === 'checklist') {
    const idx = RT.checklistItemAt(el, w.x, w.y);
    if (idx >= 0) RT.startTextEdit(el, { item: idx, value: el.items[idx].text });
    return;
  }
  if (el.type === 'line' || el.type === 'arrow') {
    addLabelToLine(el);
    return;
  }
  if (el.type === 'icon' || el.type === 'image' || el.type === 'freedraw') return;
  // shapes: put a text label inside
  const c = elCenter(el);
  const t = makeText(c.x - 60, c.y - 16, '');
  t.attachedTo = null;
  S.elements.push(t);
  layoutText(t);
  t.x = c.x - t.w / 2; t.y = c.y - t.h / 2;
  S.selection = [t.id];
  RT.startTextEdit(t, { isNew: true });
});

export { _baseCache, _measureSpan, _metricCache, _metricCtx, _probeCtx, _probeCv, autoGrow, canvasTopBaseline, commitEdit, createTextAt, domTextWidth, editorHost, fontMetrics, positionEditor, refreshEditingLayout, spaceCompensation };
