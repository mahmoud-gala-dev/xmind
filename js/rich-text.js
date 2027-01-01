/* rich-text.js — تنسيق جزئي جوه النص (runs: [{from,to,bold,color}]) مع الحفاظ على تشكيل العربي */
import { RT } from './runtime.js';
import { S, ctx } from './state.js';
import { History } from './history.js';
import { fontFor, layoutText, textDirection } from './text-layout.js';
import { toast } from './ui/toolbar.js';

const COLORS = ['#1f2430', '#e03131', '#f08c00', '#2f9e44', '#1c7ed6', '#7048e8', '#c2255c'];

function sel1() {
  const els = S.selection.map((id) => S.elements.find((e) => e.id === id)).filter(Boolean);
  return els.length === 1 && els[0].type === 'text' ? els[0] : null;
}

/* حدود كل سطر جوه نص العنصر (بعد اللف) */
function lineRanges(el, lines) {
  const text = String(el.text == null ? '' : el.text);
  let cur = 0;
  const out = [];
  for (const line of lines) {
    if (!line) { out.push([cur, cur]); continue; }
    let idx = text.indexOf(line, cur);
    if (idx < 0) idx = cur;
    out.push([idx, idx + line.length]);
    cur = idx + line.length;
  }
  return out;
}

function normalize(runs) {
  const list = (runs || []).filter((r) => r && r.to > r.from).slice().sort((a, b) => a.from - b.from);
  return list;
}

/* الرسم: نعيد رسم السطر كامل جوه قصّ للمقطع — عشان تشكيل العربي ما يتكسرش */
RT.drawRichText = function (el) {
  if (!el || el.type !== 'text' || !el.rich || !el.rich.length) return;
  if (el._editing) return;
  const m = el._m || layoutText(el);
  if (!m || !m.lines || !m.lines.length) return;
  const ranges = lineRanges(el, m.lines);
  const align = el.textAlign || 'center';
  const x = align === 'left' ? el.x : align === 'right' ? el.x + el.w : el.x + el.w / 2;
  const dir = textDirection(el);
  const base = fontFor(el);
  const c = ctx;
  c.save();
  c.font = base;
  c.textBaseline = 'top';
  c.direction = dir;
  c.textAlign = align;
  let cy = el.y;
  m.lines.forEach((line, i) => {
    const rg = ranges[i];
    const lineW = c.measureText(line).width;
    const leftX = align === 'left' ? x : align === 'right' ? x - lineW : x - lineW / 2;
    normalize(el.rich).forEach((run) => {
      const from = Math.max(run.from, rg[0]);
      const to = Math.min(run.to, rg[1]);
      if (to <= from) return;
      const pre = line.slice(0, from - rg[0]);
      const seg = line.slice(from - rg[0], to - rg[0]);
      if (!seg) return;
      const wPre = c.measureText(pre).width;
      const wSeg = c.measureText(seg).width;
      const sx = dir === 'rtl' ? leftX + lineW - wPre - wSeg : leftX + wPre;
      c.save();
      c.beginPath();
      c.rect(sx - 3, cy - 4, wSeg + 6, m.lh + 8);
      c.clip();
      const color = run.color || el.stroke || '#1f2430';
      c.fillStyle = color;
      c.fillText(line, x, cy);
      if (run.bold) {
        c.lineWidth = Math.max(1, (el.fontSize || 20) * 0.05);
        c.strokeStyle = color;
        c.lineJoin = 'round';
        c.strokeText(line, x, cy);
      }
      c.restore();
    });
    cy += m.lh;
  });
  c.restore();
};

function applyRun(el, from, to, style) {
  el.rich = normalize(el.rich || []);
  /* نشيل أي تداخل قديم في المدى */
  el.rich = el.rich.filter((r) => r.to <= from || r.from >= to);
  const run = Object.assign({ from: from, to: to }, style);
  if (run.bold || run.color) el.rich.push(run);
  el.rich = normalize(el.rich);
  if (!el.rich.length) delete el.rich;
  el._m = null;
  el.v = (el.v || 0) + 1;
  RT.afterChange(true);
}

function modal(bodyEl, title) {
  const old = document.getElementById('rtModal');
  if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.id = 'rtModal';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:85;background:rgba(15,20,35,.45);display:flex;align-items:center;justify-content:center';
  const card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:16px;padding:16px;width:min(620px,94vw);box-shadow:0 24px 60px rgba(10,15,30,.35);direction:rtl;font:14px/1.7 Cairo,system-ui,sans-serif';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px';
  const h = document.createElement('h3');
  h.textContent = title;
  h.style.cssText = 'margin:0;font:700 16px Cairo,system-ui';
  const x = document.createElement('button');
  x.textContent = '✕';
  x.style.cssText = 'border:0;background:#eef1f6;border-radius:8px;width:30px;height:30px;cursor:pointer';
  x.onclick = () => wrap.remove();
  head.appendChild(h); head.appendChild(x);
  card.appendChild(head); card.appendChild(bodyEl);
  wrap.appendChild(card);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.appendChild(wrap);
}

function openEditor() {
  const el = sel1();
  if (!el) { toast('اختار عنصر نص الأول'); return; }
  const body = document.createElement('div');
  const hint = document.createElement('p');
  hint.textContent = 'حدد كلمة أو جزء من النص تحت، وبعدين اختار التنسيق.';
  hint.style.cssText = 'margin:0 0 8px;color:#5c6270';
  body.appendChild(hint);
  const ta = document.createElement('textarea');
  ta.value = String(el.text || '');
  ta.style.cssText = 'width:100%;height:110px;border:1px solid #dfe3ea;border-radius:10px;padding:10px;font:16px/1.7 Cairo,system-ui;resize:vertical';
  body.appendChild(ta);
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap';
  const mk = (label, fn, style) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'border:0;border-radius:9px;padding:7px 12px;cursor:pointer;font:inherit;' + (style || 'background:#eef1f6');
    b.onclick = () => fn();
    return b;
  };
  const span = () => {
    const a = Math.min(ta.selectionStart, ta.selectionEnd);
    const b = Math.max(ta.selectionStart, ta.selectionEnd);
    return { from: a, to: b };
  };
  const need = (fn) => {
    const sp = span();
    if (sp.to <= sp.from) { toast('حدد جزء من النص الأول'); return; }
    History.push();
    fn(sp);
  };
  row.appendChild(mk('B عريض', () => need((sp) => applyRun(el, sp.from, sp.to, { bold: true })), 'background:#1f2430;color:#fff;font-weight:700'));
  COLORS.forEach((col) => {
    const b = document.createElement('button');
    b.title = col;
    b.style.cssText = 'width:26px;height:26px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #dfe3ea;cursor:pointer;background:' + col;
    b.onclick = () => need((sp) => applyRun(el, sp.from, sp.to, { color: col }));
    row.appendChild(b);
  });
  row.appendChild(mk('امسح التنسيق', () => need((sp) => {
    el.rich = normalize(el.rich || []).filter((r) => r.to <= sp.from || r.from >= sp.to);
    if (!el.rich.length) delete el.rich;
    el._m = null;
    RT.afterChange(true);
    toast('اتشال التنسيق من الجزء ده');
  }), 'background:#ffe3e3;color:#c92a2a'));
  body.appendChild(row);
  modal(body, '🅱 تنسيق جزئي جوه النص');
}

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
  menuAdd('🅱 تنسيق جزئي جوه النص…', openEditor);
  window.XMindRich = { openEditor, applyRun, lineRanges, normalize };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
