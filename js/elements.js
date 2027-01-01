/* elements.js — نموذج العنصر ومصنّعو الأشكال */
import { S, isArabic, randInt, uid } from './state.js';

function base(type, x, y, w, h) {
  return {
    id: uid(), type, x, y, w, h, angle: 0,
    stroke: S.ink, fill: S.fill, fillStyle: S.fillStyle, strokeWidth: S.strokeWidth,
    roughness: S.roughness, opacity: S.opacity, seed: randInt(1, 999999), v: 0
  };
}

function makeShape(type, x, y, w, h) {
  return base(type, x, y, w, h);
}

function makeLine(x1, y1, x2, y2, arrow) {
  const el = base(arrow ? 'arrow' : 'line', Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  el.points = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
  el.fill = 'transparent';
  el.curve = false;
  return el;
}

function makeText(x, y, text) {
  const el = base('text', x, y, 60, 40);
  el.text = text || '';
  el.fontFamily = S.fontFamily;
  el.fontSize = S.fontSize;
  el.fontWeight = S.fontWeight;
  el.fontStyle = S.fontStyle;
  el.textAlign = S.textAlign;
  el.stroke = S.ink;
  el.fill = 'transparent';
  el.maxW = 640;
  el.angle = 0;
  return el;
}

function makeTable(x, y, w, h, rows = 3, cols = 3) {
  const el = base('table', x, y, Math.max(w, 160), Math.max(h, 100));
  el.rows = rows; el.cols = cols;
  el.colW = Array.from({ length: cols }, () => el.w / cols);
  el.rowH = Array.from({ length: rows }, () => el.h / rows);
  el.cells = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''));
  el.fontSize = Math.max(14, Math.min(22, S.fontSize * 0.7));
  el.fontFamily = isArabic(el.text || '') ? 'Aref Ruqaa' : 'Patrick Hand';
  el.fill = 'transparent';
  el.rtl = true;
  return el;
}

function makeChecklist(x, y, items) {
  const el = base('checklist', x, y, 320, 40);
  el.items = items || [{ text: 'بند جديد / New item', checked: false }, { text: 'بند تاني / Second item', checked: false }];
  el.fontSize = 24;
  el.fontFamily = S.fontFamily;
  el.stroke = S.ink;
  el.fill = 'transparent';
  el.w = 340;
  el.rtl = true;
  return el;
}

function makeIcon(name, x, y, size) {
  const el = base('icon', x, y, size, size);
  el.name = name;
  el.svg = ICONS[name] ? ICONS[name].svg : '';
  el.fill = 'transparent';
  return el;
}

function makeImage(src, x, y, w, h) {
  const el = base('image', x, y, w, h);
  el.src = src;
  el.fill = 'transparent';
  return el;
}

function bump(el) { el.v = (el.v || 0) + 1; el._cache = null; el._m = null; el._bxc = null; }

function bumpAll(list) { (list || S.elements).forEach(bump); }

export { base, bump, bumpAll, makeChecklist, makeIcon, makeImage, makeLine, makeShape, makeTable, makeText };
