/* features-3.js — الدفعة ٣: استيراد CSV كجدول · صف رأس وتلوين صفوف · عرض أعمدة تلقائي ·
   نسخ الصورة للحافظة · تصدير Markdown/OPML هرمي · استيراد Markdown/OPML/FreeMind */
import { RT } from './runtime.js';
import { S, clamp, uid } from './state.js';
import { History } from './history.js';
import { boundsOf, screenToWorld } from './geometry.js';
import { requestRender } from './render/canvas.js';
import { drawElement } from './render/elements.js';
import { setCtx } from './state.js';
import { toast } from './ui/toolbar.js';
import { childrenOf, elText, linkEls, rootNodes, elVisible } from './brainstorm/core.js';
import { makeNode } from './brainstorm/draw.js';
import { freeSpotNear } from './brainstorm/quick-add.js';

/* ---------- helpers ---------- */
function sel1(type) {
  const els = S.selection.map((id) => S.elements.find((e) => e.id === id)).filter(Boolean);
  return els.length === 1 ? els[0] : null;
}

function download(text, name, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function modal(title, placeholder, onOk) {
  const old = document.getElementById('f3Modal');
  if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.id = 'f3Modal';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(15,20,35,.45);display:flex;align-items:center;justify-content:center';
  const card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:16px;padding:16px;width:min(680px,92vw);box-shadow:0 24px 60px rgba(10,15,30,.35);direction:rtl;font:14px/1.6 Cairo,system-ui,sans-serif';
  card.innerHTML = '<h3 style="margin:0 0 8px;font:700 16px Cairo,system-ui">' + title + '</h3>';
  const ta = document.createElement('textarea');
  ta.placeholder = placeholder;
  ta.style.cssText = 'width:100%;height:220px;border:1px solid #dfe3ea;border-radius:10px;padding:10px;font:13px/1.5 ui-monospace,Menlo,monospace;direction:ltr;resize:vertical';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;justify-content:flex-start;margin-top:10px';
  const ok = document.createElement('button');
  ok.textContent = 'تم / OK';
  ok.style.cssText = 'background:#1f2430;color:#fff;border:0;border-radius:10px;padding:8px 16px;cursor:pointer;font:inherit';
  const cancel = document.createElement('button');
  cancel.textContent = 'إلغاء';
  cancel.style.cssText = 'background:#eef1f6;border:0;border-radius:10px;padding:8px 16px;cursor:pointer;font:inherit';
  ok.onclick = () => { const v = ta.value; wrap.remove(); if (v && v.trim()) onOk(v); };
  cancel.onclick = () => wrap.remove();
  row.appendChild(ok); row.appendChild(cancel);
  card.appendChild(ta); card.appendChild(row);
  wrap.appendChild(card);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.appendChild(wrap);
  ta.focus();
}

/* ---------- ١) استيراد CSV كجدول ---------- */
function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  const s = String(text).replace(/\r/g, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';' || ch === '\t') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

function importCSV(text) {
  const rows = parseCSV(text);
  if (!rows.length) { toast('مفيش بيانات'); return null; }
  const cols = Math.max.apply(null, rows.map((r) => r.length));
  const cells = rows.map((r) => { const a = r.slice(); while (a.length < cols) a.push(''); return a; });
  const colW = [];
  for (let c = 0; c < cols; c++) {
    let w = 90;
    for (let r = 0; r < cells.length; r++) w = Math.max(w, Math.min(260, String(cells[r][c] || '').length * 9 + 34));
    colW.push(w);
  }
  const rowH = cells.map(() => 44);
  const w = colW.reduce((a, b) => a + b, 0);
  const h = rowH.reduce((a, b) => a + b, 0);
  const p = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);
  History.push();
  const el = {
    id: uid(), type: 'table', x: Math.round(p.x - w / 2), y: Math.round(p.y - h / 2), w, h,
    rows: cells.length, cols, cells, colW, rowH,
    stroke: S.ink || '#1f2430', strokeWidth: S.strokeWidth || 2, roughness: S.roughness || 1.7,
    opacity: 1, seed: Math.floor(Math.random() * 9999), headerRow: true, zebra: true, _cache: null
  };
  S.elements.push(el);
  S.selection = [el.id];
  RT.afterChange(true);
  toast('اتعمل جدول ' + cells.length + '×' + cols + ' من CSV');
  return el;
}

/* ---------- ٢) صف رأس وتلوين صفوف + ٣) عرض أعمدة تلقائي ---------- */
function toggleTableFlag(flag) {
  const el = sel1();
  if (!el || el.type !== 'table') { toast('اختار جدول الأول'); return; }
  History.push();
  el[flag] = !el[flag];
  el._cache = null;
  RT.afterChange(true);
  toast(flag === 'headerRow' ? (el.headerRow ? 'صف رأس مفعّل' : 'صف رأس مقفول') : (el.zebra ? 'تلوين صفوف مفعّل' : 'تلوين صفوف مقفول'));
}

function autoWidths() {
  const el = sel1();
  if (!el || el.type !== 'table') { toast('اختار جدول الأول'); return; }
  History.push();
  const widths = [];
  for (let c = 0; c < el.cols; c++) {
    let maxLen = 4;
    for (let r = 0; r < el.rows; r++) maxLen = Math.max(maxLen, String((el.cells[r] || [])[c] || '').length);
    widths.push(clamp(maxLen * 9 + 34, 70, 320));
  }
  const total = widths.reduce((a, b) => a + b, 0);
  el.colW = widths;
  el.w = total;
  el._cache = null;
  RT.afterChange(true);
  toast('اتظبطت عروض الأعمدة / Auto widths');
}

/* ---------- ٤) نسخ الصورة للحافظة ---------- */
function copyImage() {
  const list = S.selection.length ? S.elements.filter((e) => S.selection.indexOf(e.id) >= 0 && elVisible(e)) : S.elements.filter(elVisible);
  if (!list.length) { toast('مفيش حاجة للنسخ'); return; }
  const b = boundsOf(list);
  const pad = 40;
  const scale = clamp(Math.min(3, 4000 / Math.max(b.w + pad * 2, b.h + pad * 2)), 0.4, 3);
  const c = document.createElement('canvas');
  c.width = Math.max(80, Math.round((b.w + pad * 2) * scale));
  c.height = Math.max(80, Math.round((b.h + pad * 2) * scale));
  const cx = c.getContext('2d');
  cx.fillStyle = '#ffffff';
  cx.fillRect(0, 0, c.width, c.height);
  cx.setTransform(scale, 0, 0, scale, 0, 0);
  cx.translate(-b.x + pad, -b.y + pad);
  setCtx(cx);
  try { for (const el of list) drawElement(el); } catch (err) { /* ignore */ }
  setCtx(document.getElementById('board').getContext('2d'));
  c.toBlob(async (blob) => {
    try {
      if (!navigator.clipboard || !window.ClipboardItem) throw new Error('unsupported');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('اتنسخت الصورة للحافظة / Copied');
    } catch (err) {
      download(URL.createObjectURL(blob), 'xmind-copy.png', 'image/png');
      toast('المتصفح مش بيسمح بالنسخ — نزّلتها كملف');
    }
  }, 'image/png');
}

/* ---------- ٥) تصدير Markdown / OPML هرمي ---------- */
function treeOf() {
  const roots = rootNodes();
  const walk = (el, depth, guard) => ({ el: el, depth: depth, kids: guard > 20 ? [] : childrenOf(el.id).map((c) => walk(c, depth + 1, guard + 1)) });
  return roots.map((r) => walk(r, 0, 0));
}

function exportMarkdown() {
  const t = treeOf();
  if (!t.length) { toast('مفيش عقد للتصدير'); return; }
  const lines = [];
  const emit = (n) => {
    lines.push('  '.repeat(n.depth) + '- ' + String(elText(n.el) || '').replace(/\n/g, ' '));
    n.kids.forEach(emit);
  };
  t.forEach((n) => { emit(n); lines.push(''); });
  download('# XMind\n\n' + lines.join('\n'), 'xmind-outline.md', 'text/markdown;charset=utf-8');
  toast('اتصدّر Markdown هرمي');
}

function exportOPML() {
  const t = treeOf();
  if (!t.length) { toast('مفيش عقد للتصدير'); return; }
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const emit = (n, ind) => {
    const pad = '  '.repeat(ind);
    const kids = n.kids.length ? '\n' + n.kids.map((k) => emit(k, ind + 1)).join('\n') + '\n' + pad : '';
    return pad + '<outline text="' + esc(elText(n.el)) + '"' + (n.kids.length ? '>' + kids + '</outline>' : '/>');
  };
  const body = t.map((n) => emit(n, 2)).join('\n');
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n<head><title>XMind</title></head>\n<body>\n' + body + '\n</body>\n</opml>\n';
  download(xml, 'xmind-outline.opml', 'text/x-opml;charset=utf-8');
  toast('اتصدّر OPML');
}

/* ---------- ٦) استيراد Markdown / OPML / FreeMind ---------- */
function buildTree(items) {
  if (!items.length) return 0;
  History.push();
  const w = screenToWorld(window.innerWidth / 2, window.innerHeight / 2);
  const first = items[0];
  const root = makeNode(first.text, { size: 21, maxW: 240 });
  root.x = Math.round(w.x - root.w / 2);
  root.y = Math.round(w.y - root.h / 2);
  S.elements.push(root);
  const stack = [{ depth: first.depth, el: root }];
  for (let i = 1; i < items.length; i++) {
    const it = items[i];
    while (stack.length > 1 && stack[stack.length - 1].depth >= it.depth) stack.pop();
    const parent = stack[stack.length - 1].el;
    const el = makeNode(it.text, { size: 20, maxW: 200 });
    const spot = freeSpotNear(parent, el.w + 26, el.h + 26);
    el.x = Math.round(spot.x);
    el.y = Math.round(spot.y);
    S.elements.push(el);
    linkEls(parent, el);
    stack.push({ depth: it.depth, el: el });
  }
  S.selection = [root.id];
  RT.afterChange(true);
  toast('اتعمل ' + items.length + ' عقدة من النص المستورد');
  return items.length;
}

function parseMarkdown(text) {
  const items = [];
  String(text).replace(/\r/g, '').split('\n').forEach((line) => {
    const m = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (!m) {
      const h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) items.push({ depth: h[1].length - 1, text: h[2].trim() });
      return;
    }
    const indent = m[1].replace(/\t/g, '    ').length;
    items.push({ depth: Math.floor(indent / 2), text: m[2].trim() });
  });
  if (!items.length) {
    const plain = String(text).split('\n').map((l) => l.trim()).filter(Boolean);
    plain.forEach((l, i) => items.push({ depth: i === 0 ? 0 : 1, text: l }));
  }
  return items;
}

function parseXMLTree(text) {
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  if (doc.querySelector('parsererror')) return [];
  const nodes = Array.prototype.slice.call(doc.querySelectorAll('outline, node'));
  const items = [];
  nodes.forEach((el) => {
    let depth = 0, p = el.parentElement;
    while (p && p !== doc.documentElement) {
      const tag = (p.tagName || '').toLowerCase();
      if (tag === 'outline' || tag === 'node') depth += 1;
      p = p.parentElement;
    }
    const rich = el.querySelector('richcontent');
    const label = el.getAttribute('text') || el.getAttribute('TEXT') || el.getAttribute('title') || (rich ? rich.textContent.trim() : '') || '';
    if (label) items.push({ depth: depth, text: label });
  });
  return items;
}

function importText(text) {
  const t = String(text).trim();
  if (!t) return 0;
  if (/^<\?xml|^<opml|^<map/i.test(t)) {
    const items = parseXMLTree(t);
    if (items.length) return buildTree(items);
    toast('ملف XML غير مفهوم');
    return 0;
  }
  if (t.indexOf(',') >= 0 && t.split('\n').length > 1 && !/^\s*[-*+]\s/m.test(t)) {
    importCSV(t);
    return 0;
  }
  return buildTree(parseMarkdown(t));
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
  menuAdd('📥 استيراد CSV كجدول…', () => modal('الصق CSV', 'a,b,c\n1,2,3', (v) => importCSV(v)));
  menuAdd('📥 استيراد Markdown/OPML…', () => modal('الصق Markdown أو OPML', '- فكرة\n  - تفصيل', (v) => importText(v)));
  menuAdd('⬇ تصدير Markdown هرمي', exportMarkdown);
  menuAdd('⬇ تصدير OPML', exportOPML);
  menuAdd('▦ جدول: صف رأس', () => toggleTableFlag('headerRow'));
  menuAdd('▦ جدول: تلوين صفوف', () => toggleTableFlag('zebra'));
  menuAdd('▦ جدول: عرض أعمدة تلقائي', autoWidths);
  menuAdd('🖼 نسخ الصورة للحافظة', copyImage);
  window.XMindFeatures3 = { importCSV, importText, exportMarkdown, exportOPML, autoWidths, toggleTableFlag, copyImage, parseCSV, parseMarkdown, parseXMLTree };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
