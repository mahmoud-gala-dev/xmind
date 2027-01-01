/* import/json.js — استيراد JSON (ملف أو لصق) */
import { RT } from '../runtime.js';
import { S, randInt, uid } from '../state.js';
import { History, revive } from '../history.js';
import { boundsOf } from '../geometry.js';
import { bump, makeText } from '../elements.js';
import { layoutText } from '../text-layout.js';
import { toast } from '../ui/toolbar.js';
import { fitToScreen } from '../ui/zoom.js';
import { buildExplainerBoard } from './explainer.js';

function shiftEls(list, dx, dy) {
  if (!dx && !dy) return;
  for (const el of list) {
    el.x += dx; el.y += dy;
    if (el.points) el.points = el.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
    bump(el);
  }
}

function measureTextBox(text, opts) {
  opts = opts || {};
  const t = makeText(0, 0, text);
  t.fontFamily = opts.font || 'Aref Ruqaa';
  t.fontSize = opts.size || 20;
  t.fontWeight = opts.weight || 400;
  t.maxW = opts.maxW || 260;
  layoutText(t);
  return { w: t.w, h: t.h };
}

function sanitizeEls(list) {
  return (Array.isArray(list) ? list : []).filter((e) => e && typeof e === 'object' && typeof e.type === 'string').map((raw) => {
    const el = revive(JSON.parse(JSON.stringify(raw)));
    el.id = el.id || uid();
    if (!el.seed) el.seed = randInt(1, 999999);
    el.v = 0;
    el._m = null;
    if (el.type === 'text') layoutText(el);
    return el;
  });
}

function mergeAnchor(els) {
  const b = boundsOf(S.elements);
  if (!isFinite(b.x) || !b.w) return { x: 0, y: 0 };
  const nb = boundsOf(els);
  return { x: b.x + b.w + 140 - nb.x, y: b.y - nb.y };
}

function boardIsExplainer(data) {
  if (!data || typeof data !== 'object') return false;
  if (Array.isArray(data.elements)) return false;
  return !!(data.tree || data.map || data.sections || data.project || data.summary);
}

function importJSONText(raw, mode) {
  let data;
  try { data = JSON.parse(String(raw || '').trim()); }
  catch (err) { toast('النص مش JSON صالح / Not valid JSON'); return false; }
  if (Array.isArray(data)) data = { elements: data };
  if (!data || typeof data !== 'object') { toast('محتوى غير معروف / Unknown content'); return false; }

  History.push();
  let els = [];
  if (boardIsExplainer(data)) {
    els = buildExplainerBoard(data);
    if (!els.length) { toast('الشرح فاضي / Empty explanation'); return false; }
    if (mode === 'merge') {
      const a = mergeAnchor(els);
      shiftEls(els, a.x, a.y);
      S.elements.push(...els);
    } else {
      S.elements = els;
      S.bg = 'paper'; S.bgColor = null; S.bgImage = null;
    }
  } else if (Array.isArray(data.elements)) {
    els = sanitizeEls(data.elements);
    if (!els.length) { toast('مفيش عناصر في الملف / No elements'); return false; }
    if (mode === 'merge') {
      const a = mergeAnchor(els);
      shiftEls(els, a.x, a.y);
      S.elements.push(...els);
    } else {
      S.elements = els;
      S.bg = data.bg || S.bg;
      S.bgColor = data.bgColor || null;
      S.bgImage = data.bgImage || null;
    }
  } else {
    toast('صيغة غير معروفة / Unknown format');
    return false;
  }
  S.selection = [];
  fitToScreen();
  RT.afterChange(true);
  toast('تم الاستيراد / Imported');
  return true;
}

export { boardIsExplainer, importJSONText, measureTextBox, mergeAnchor, sanitizeEls, shiftEls };
