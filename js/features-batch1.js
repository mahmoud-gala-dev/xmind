/* features/batch1.js — الدفعة ١: لصق نص كعقد · Tab بين خلايا الجدول · ترقيم هرمي ·
   طي/فتح لحد مستوى · وضع الفرع الواحد · Ctrl+2 تكبير على التحديد */
import { RT } from './runtime.js';
import { $, S, clamp } from './state.js';
import { History } from './history.js';
import { boundsOf, screenToWorld } from './geometry.js';
import { VH, VW, requestRender } from './render/canvas.js';
import { getEl } from './hit.js';
import { toast } from './ui/toolbar.js';
import { BM, childrenOf, elText, linkEls, rootNodes } from './brainstorm/core.js';
import { makeNode } from './brainstorm/draw.js';
import { freeSpotNear } from './brainstorm/quick-add.js';
import { commitEdit } from './editor/text.js';
import { fitToScreen, updateZoomLabel } from './ui/zoom.js';

/* ---------- أدوات الشجرة ---------- */
function parentOf(el) {
  if (!el) return null;
  if (el.bm && el.bm.parent) return getEl(el.bm.parent);
  if (el.link) return getEl(el.link.a);
  return null;
}

function setNodeText(el, t) {
  if (!el) return;
  if (el.type === 'text') el.text = t;
  else { el.bm = el.bm || {}; el.bm.label = t; }
  el._cache = null;
}

function stripNumber(t) {
  return String(t || '').replace(/^\s*\d+(?:\.\d+)*[.)\-–]?\s+/, '');
}

function indentOf(line) {
  const m = /^[\t ]*/.exec(line)[0];
  return m.replace(/\t/g, '  ').length;
}

function makeChildNode(parent, text) {
  const el = makeNode(text, { size: 20, maxW: 200 });
  const spot = freeSpotNear(parent, el.w + 26, el.h + 26);
  el.x = Math.round(spot.x);
  el.y = Math.round(spot.y);
  S.elements.push(el);
  linkEls(parent, el);
  return el;
}

/* ---------- ١) لصق نص كعقد ---------- */
function pasteTextAsNodes(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (!lines.length) return 0;
  History.push();
  const w = screenToWorld(VW / 2, VH / 2);
  const firstText = lines[0].trim().replace(/^[-*•]\s*/, '');
  const root = makeNode(firstText, { size: 21, maxW: 240 });
  root.x = Math.round(w.x - root.w / 2);
  root.y = Math.round(w.y - root.h / 2);
  S.elements.push(root);
  const stack = [{ depth: indentOf(lines[0]), el: root }];
  for (let i = 1; i < lines.length; i++) {
    const raw = lines[i];
    const depth = indentOf(raw);
    const txt = raw.trim().replace(/^[-*•]\s*/, '');
    while (stack.length > 1 && stack[stack.length - 1].depth >= depth) stack.pop();
    const parent = stack[stack.length - 1].el;
    const child = makeChildNode(parent, txt);
    stack.push({ depth, el: child });
  }
  S.selection = [root.id];
  RT.afterChange(true);
  toast(lines.length > 1 ? ('اتعمل ' + lines.length + ' عقدة من النص / ' + lines.length + ' nodes pasted') : 'اتعمل عقدة من النص / Node pasted');
  return lines.length;
}

function isTypingTarget(t) {
  if (!t) return false;
  const tag = (t.tagName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
}

function wirePaste() {
  window.addEventListener('paste', (e) => {
    if (RT.editing || isTypingTarget(e.target)) return;
    const cd = e.clipboardData;
    if (!cd) return;
    const items = cd.items ? Array.from(cd.items) : [];
    if (items.some((it) => it.kind === 'file')) return; /* الصور بتتكفل بيها wire.js */
    const txt = cd.getData('text/plain');
    if (!txt || !txt.trim()) return;
    if (txt.trim().charAt(0) === '{' && txt.indexOf('"elements"') > 0) return; /* لصق لوحة كاملة */
    e.preventDefault();
    pasteTextAsNodes(txt);
  });
}

/* ---------- ٢) Tab بين خلايا الجدول ---------- */
function cellRect(el, r, c) {
  const xs = [el.x];
  (el.colW || []).forEach((w) => xs.push(xs[xs.length - 1] + w));
  const ys = [el.y];
  (el.rowH || []).forEach((h) => ys.push(ys[ys.length - 1] + h));
  return { r, c, x: xs[c], y: ys[r], w: el.colW[c], h: el.rowH[r] };
}

function wireTableTab() {
  window.addEventListener('keydown', (e) => {
    const ed = RT.editing;
    if (!ed || !ed.cell || e.key !== 'Tab') return;
    const el = ed.el;
    if (!el || el.type !== 'table' || !el.cells || !el.cells.length) return;
    e.preventDefault();
    e.stopPropagation();
    const rows = el.cells.length, cols = el.cells[0].length;
    let r = ed.cell.r, c = ed.cell.c;
    if (e.shiftKey) {
      c -= 1;
      if (c < 0) { c = cols - 1; r = (r - 1 + rows) % rows; }
    } else {
      c += 1;
      if (c >= cols) { c = 0; r = (r + 1) % rows; }
    }
    commitEdit();
    setTimeout(() => {
      const rect = cellRect(el, r, c);
      RT.startTextEdit(el, { cell: rect, value: (el.cells[r] && el.cells[r][c]) || '' });
    }, 10);
  }, true);
}

/* ---------- ٣) ترقيم هرمي ---------- */
function applyNumbering() {
  const sel = S.selection.map(getEl).filter(Boolean);
  const roots = sel.length === 1 ? [sel[0]] : rootNodes();
  if (!roots.length) { toast('مفيش عقد للترقيم'); return; }
  History.push();
  let n = 0;
  const walk = (el, num, guard) => {
    if (!el || guard > 30) return;
    setNodeText(el, num + '. ' + stripNumber(elText(el)));
    childrenOf(el.id).forEach((c, k) => walk(c, num + '.' + (k + 1), guard + 1));
  };
  roots.forEach((r) => { n += 1; walk(r, String(n), 0); });
  RT.afterChange(true);
  toast('اترقّم ' + n + ' فرع / Numbered ' + n + ' branches');
}

/* ---------- ٤) طي/فتح لحد مستوى ---------- */
function collapseToLevel(level) {
  const roots = rootNodes();
  if (!roots.length) { toast('مفيش عقد للطي'); return; }
  if (level > 20) { BM.keepSet = null; RT.afterChange(true); toast('اتفتح الكل / Expanded'); return; }
  const keep = new Set();
  const walk = (el, d, guard) => {
    if (!el || guard > 30) return;
    keep.add(el.id);
    if (d >= level) return;
    childrenOf(el.id).forEach((c) => walk(c, d + 1, guard + 1));
  };
  roots.forEach((r) => walk(r, 0, 0));
  for (const el of S.elements) {
    if (el.link && (keep.has(el.link.a) && keep.has(el.link.b))) keep.add(el.id);
  }
  BM.keepSet = keep;
  RT.afterChange(true);
  toast(level <= 0 ? 'اتطوى الكل / Collapsed' : 'مستوى ' + level + ' / Level ' + level);
}

/* ---------- ٥) وضع الفرع الواحد ---------- */
function toggleBranchFocus() {
  if (BM.keepSet) {
    BM.keepSet = null;
    RT.afterChange(true);
    toast('اتقفل وضع الفرع / Branch focus off');
    return;
  }
  const el = getEl(S.selection[0]);
  if (!el) { toast('اختار عقدة الأول / Select a node first'); return; }
  const keep = new Set([el.id]);
  const down = (x, guard) => {
    if (guard > 30) return;
    childrenOf(x.id).forEach((c) => { if (!keep.has(c.id)) { keep.add(c.id); down(c, guard + 1); } });
  };
  down(el, 0);
  let cur = el, guard = 0;
  while (guard++ < 64) {
    const p = parentOf(cur);
    if (!p || keep.has(p.id)) break;
    keep.add(p.id);
    cur = p;
  }
  BM.keepSet = keep;
  RT.afterChange(true);
  toast('وضع الفرع: ' + keep.size + ' عقدة / Branch focus');
}

/* ---------- ٦) Ctrl+2 تكبير على التحديد ---------- */
function zoomToSelection() {
  const els = S.selection.map(getEl).filter(Boolean);
  if (!els.length) { fitToScreen(); return; }
  const b = boundsOf(els);
  const pad = 90;
  const z = clamp(Math.min((VW - pad * 2) / Math.max(b.w, 1), (VH - pad * 2) / Math.max(b.h, 1)), 0.1, 3);
  S.camera.zoom = z;
  S.camera.x = VW / 2 - (b.x + b.w / 2) * z;
  S.camera.y = VH / 2 - (b.y + b.h / 2) * z;
  requestRender();
  updateZoomLabel();
}

/* ---------- القائمة والاختصارات ---------- */
function buildMenu() {
  if ($('#featMore')) return;
  const host = $('#tools') || document.body;
  const btn = document.createElement('button');
  btn.id = 'featMore';
  btn.type = 'button';
  btn.className = 'tool-btn';
  btn.title = 'ميزات إضافية / More tools';
  btn.setAttribute('aria-label', 'ميزات إضافية');
  btn.setAttribute('aria-haspopup', 'true');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
  const pop = document.createElement('div');
  pop.id = 'featPop';
  pop.hidden = true;
  pop.style.cssText = 'position:fixed;z-index:60;background:#fff;border:1px solid #e3e6ec;border-radius:12px;box-shadow:0 10px 30px rgba(20,30,60,.18);padding:6px;min-width:230px;font:14px/1.5 Cairo,system-ui,sans-serif;direction:rtl';
  const rows = [
    ['رقّم العقد هرميًا / Number nodes', () => applyNumbering()],
    ['اطوِ الكل / Collapse all', () => collapseToLevel(0)],
    ['افتح مستوى ١ / Expand to level 1', () => collapseToLevel(1)],
    ['افتح الكل / Expand all', () => collapseToLevel(99)],
    ['وضع الفرع الواحد / Branch focus', () => toggleBranchFocus()],
    ['كبّر على التحديد (Ctrl+2)', () => zoomToSelection()]
  ];
  rows.forEach(([label, fn]) => {
    const it = document.createElement('button');
    it.type = 'button';
    it.textContent = label;
    it.style.cssText = 'display:block;width:100%;text-align:right;background:none;border:0;padding:8px 10px;border-radius:8px;cursor:pointer;font:inherit;color:#1f2430';
    it.addEventListener('mouseenter', () => { it.style.background = '#f1f4f9'; });
    it.addEventListener('mouseleave', () => { it.style.background = 'none'; });
    it.addEventListener('click', () => { pop.hidden = true; fn(); });
    pop.appendChild(it);
  });
  document.body.appendChild(pop);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const r = btn.getBoundingClientRect();
    pop.hidden = false;
    pop.style.left = Math.max(8, Math.min(window.innerWidth - 250, r.left)) + 'px';
    pop.style.top = Math.min(window.innerHeight - 10, r.bottom + 8) + 'px';
  });
  document.addEventListener('click', (e) => {
    if (pop.hidden) return;
    if (e.target === btn || btn.contains(e.target) || pop.contains(e.target)) return;
    pop.hidden = true;
  });
  host.appendChild(btn);
}

function wireKeys() {
  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key === '2') { e.preventDefault(); zoomToSelection(); }
  });
}

function init() {
  wirePaste();
  wireTableTab();
  wireKeys();
  buildMenu();
  window.XMindFeatures = {
    pasteTextAsNodes, applyNumbering, collapseToLevel, toggleBranchFocus, zoomToSelection
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
