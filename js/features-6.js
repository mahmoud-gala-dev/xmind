/* features-6.js — الدفعة ٦: نقطة كسر في السهم · محاذاة مغناطيسية · دمج خلايا الجدول */
import { RT } from './runtime.js';
import { S, clamp } from './state.js';
import { History } from './history.js';
import { screenToWorld } from './geometry.js';
import { toast } from './ui/toolbar.js';
import { cellSelRange, mergeRect, tableX, tableY } from './render/elements.js';

function getElById(id) { return S.elements.find((e) => e.id === id) || null; }

/* ---------- ١) نقطة كسر في السهم ---------- */
function installBendRouting() {
  if (RT.__bendInstalled) return;
  const orig = RT.linkPathPoints;
  if (typeof orig !== 'function') { setTimeout(installBendRouting, 200); return; }
  RT.__bendInstalled = true;
  RT.linkPathPoints = function (a, b, ar, opt) {
    const bend = ar && ar.link && ar.link.bend;
    if (!bend) return orig(a, b, ar, opt);
    const base = orig(a, b, ar, opt);
    const start = base[0];
    const end = base[base.length - 1];
    const pts = [start];
    if (Math.abs(start.x - bend.x) > 2 || Math.abs(start.y - bend.y) > 2) pts.push({ x: bend.x, y: start.y });
    pts.push({ x: bend.x, y: bend.y });
    pts.push({ x: end.x, y: bend.y });
    if (Math.abs(end.x - bend.x) > 2 || Math.abs(end.y - bend.y) > 2) pts.push({ x: end.x, y: end.y });
    else pts.push(end);
    return pts;
  };
}

function selectedArrow() {
  const els = S.selection.map(getElById).filter(Boolean);
  return els.length === 1 && (els[0].type === 'arrow' || els[0].type === 'line') ? els[0] : null;
}

let bendMode = false;

function toggleBendMode() {
  const el = selectedArrow();
  if (!el) { toast('اختار سهم الأول'); return; }
  if (el.link && el.link.bend) {
    History.push();
    delete el.link.bend;
    el._cache = null;
    RT.afterChange(true);
    toast('اتشالت نقطة الكسر');
    return;
  }
  bendMode = true;
  toast('اضغط على السبورة تحدد نقطة الكسر / Click to set the bend');
}

function wireBendClick() {
  window.addEventListener('pointerdown', (e) => {
    if (!bendMode) return;
    if (!e.target || e.target.id !== 'board') return;
    const el = selectedArrow();
    bendMode = false;
    if (!el) return;
    const w = screenToWorld(e.clientX, e.clientY);
    History.push();
    el.link = el.link || { a: null, b: null, style: 'elbow' };
    el.link.bend = { x: Math.round(w.x), y: Math.round(w.y) };
    el._cache = null;
    RT.afterChange(true);
    toast('اتحددت نقطة الكسر / Bend set');
  }, true);
}

/* ---------- ٢) محاذاة مغناطيسية أثناء السحب ---------- */
const SNAP_PX = 7;

function snapDrag(e) {
  const d = RT.drag;
  if (!d || d.mode !== 'move' || !d.origs || d.origs.length !== 1) return;
  const el = getElById(d.origs[0].id);
  if (!el || el.link) return;
  const tol = SNAP_PX / S.camera.zoom;
  const edges = (r) => [r.x, r.x + r.w / 2, r.x + r.w, r.y, r.y + r.h / 2, r.y + r.h];
  const mine = edges({ x: el.x, y: el.y, w: el.w, h: el.h });
  let dx = 0, dy = 0, bestX = tol, bestY = tol;
  for (const other of S.elements) {
    if (other === el || other.link || !other.w || !other.h) continue;
    const o = edges(other);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const ddx = o[j] - mine[i];
        if (Math.abs(ddx) < bestX) { bestX = Math.abs(ddx); dx = ddx; }
      }
    }
    for (let i = 3; i < 6; i++) {
      for (let j = 3; j < 6; j++) {
        const ddy = o[j] - mine[i];
        if (Math.abs(ddy) < bestY) { bestY = Math.abs(ddy); dy = ddy; }
      }
    }
  }
  if (!dx && !dy) return;
  const o0 = d.origs[0];
  el.x = Math.round(o0.x + (el.x - o0.x) + dx);
  el.y = Math.round(o0.y + (el.y - o0.y) + dy);
  if (o0.points && el.points) el.points = o0.points.map((p) => ({ x: p.x + (el.x - o0.x), y: p.y + (el.y - o0.y) }));
  if (el.type === 'checklist' || el.type === 'table' || el.type === 'text') el._m = null;
  RT.afterChange(false);
}

function wireSnap() {
  window.addEventListener('pointermove', (e) => {
    if (!RT.drag || RT.drag.mode !== 'move') return;
    if (RT.drag.noSnap) return;
    if (e.shiftKey) return;
    snapDrag(e);
  }, false);
}

/* ---------- ٣) دمج خلايا الجدول ---------- */
function selectedTable() {
  const els = S.selection.map(getElById).filter(Boolean);
  return els.length === 1 && els[0].type === 'table' ? els[0] : null;
}

function mergeCells() {
  const el = selectedTable();
  if (!el) { toast('اختار جدول الأول'); return; }
  const rg = cellSelRange(el);
  if (!rg) { toast('اسحب على خلايا الأول (تحديد نطاق)'); return; }
  if (rg.r0 === rg.r1 && rg.c0 === rg.c1) { toast('اختار أكتر من خلية'); return; }
  History.push();
  el.merges = el.merges || [];
  const keep = (el.cells[rg.r0] && el.cells[rg.r0][rg.c0]) || '';
  el.merges.push({ r: rg.r0, c: rg.c0, r2: rg.r1, c2: rg.c1 });
  for (let r = rg.r0; r <= rg.r1; r++) {
    for (let c = rg.c0; c <= rg.c1; c++) {
      if (r === rg.r0 && c === rg.c0) continue;
      if (el.cells[r]) el.cells[r][c] = '';
    }
  }
  if (el.cells[rg.r0]) el.cells[rg.r0][rg.c0] = keep;
  el._cache = null;
  RT.afterChange(true);
  toast('اتدمجت الخلايا / Merged');
}

function splitCells() {
  const el = selectedTable();
  if (!el) { toast('اختار جدول الأول'); return; }
  if (!el.merges || !el.merges.length) { toast('مفيش خلايا مدموجة'); return; }
  const rg = cellSelRange(el);
  const inside = (m) => rg ? (rg.r0 <= m.r2 && rg.r1 >= m.r && rg.c0 <= m.c2 && rg.c1 >= m.c) : true;
  const target = el.merges.filter(inside);
  if (!target.length) { toast('حدد الخلية المدموجة الأول'); return; }
  History.push();
  el.merges = el.merges.filter((m) => target.indexOf(m) < 0);
  if (!el.merges.length) delete el.merges;
  el._cache = null;
  RT.afterChange(true);
  toast('اتفصلت الخلايا / Split');
}

/* ---------- القائمة ---------- */
function menuAdd(label, fn) {
  const pop = document.getElementById('featPop');
  if (!pop) return;
  const it = document.createElement('button');
  it.type = 'button';
  it.textContent = label;
  it.style.cssText = 'display:block;width:100%;text-align:right;background:none;border:0;padding:8px 10px;border-radius:8px;cursor:pointer;font:inherit;color:#1f2430';
  it.addEventListener('mouseenter', () => { it.style.background = '#f1f4f9'; });
  it.addEventListener('mouseleave', () => { it.style.background = 'none'; });
  it.addEventListener('click', () => { pop.hidden = true; fn(); });
  pop.appendChild(it);
}

function init() {
  installBendRouting();
  wireBendClick();
  wireSnap();
  menuAdd('↩ نقطة كسر في السهم (ضغط/مسح)', toggleBendMode);
  menuAdd('▦ جدول: ادمج الخلايا المحددة', mergeCells);
  menuAdd('▦ جدول: افصل الخلايا المدموجة', splitCells);
  window.XMindFeatures6 = { toggleBendMode, mergeCells, splitCells, snapDrag, installBendRouting };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
