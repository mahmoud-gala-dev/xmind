/* features-2.js — الدفعة ٢: ملاحظات مخفية · روابط خارجية · أنماط أسهم (متقطع/مزدوج) · تنقل كيبورد بين العقد */
import { RT } from './runtime.js';
import { S } from './state.js';
import { History } from './history.js';
import { getEl } from './hit.js';
import { toast } from './ui/toolbar.js';
import { childrenOf, elText } from './brainstorm/core.js';

function sel1() {
  const els = S.selection.map(getEl).filter(Boolean);
  return els.length === 1 ? els[0] : null;
}

/* ---------- ١) ملاحظات مخفية لكل عقدة ---------- */
function noteBadge() {
  let b = document.getElementById('noteBadge');
  if (b) return b;
  b = document.createElement('div');
  b.id = 'noteBadge';
  b.style.cssText = 'position:fixed;z-index:54;left:12px;bottom:136px;max-width:260px;background:#fffbe6;border:1px solid #f0d98c;border-radius:12px;padding:8px 10px;font:13px/1.5 Cairo,system-ui,sans-serif;color:#3b3418;box-shadow:0 8px 22px rgba(20,30,60,.14);direction:rtl;display:none;white-space:pre-wrap';
  document.body.appendChild(b);
  return b;
}

function refreshNoteBadge() {
  const b = noteBadge();
  const el = sel1();
  const note = el && el.bm && el.bm.note;
  const url = el && el.bm && el.bm.url;
  if (!note && !url) { b.style.display = 'none'; return; }
  b.innerHTML = '';
  if (note) {
    const t = document.createElement('div');
    t.textContent = '📝 ' + note;
    b.appendChild(t);
  }
  if (url) {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = '🔗 ' + url.replace(/^https?:\/\//, '').slice(0, 40);
    a.style.cssText = 'display:block;margin-top:4px;color:#1c7ed6;text-decoration:underline;word-break:break-all';
    b.appendChild(a);
  }
  b.style.display = 'block';
}

function setNote() {
  const el = sel1();
  if (!el) { toast('اختار عقدة الأول'); return; }
  const cur = (el.bm && el.bm.note) || '';
  const v = window.prompt('ملاحظة مخفية للعقدة (فاضية = حذف):', cur);
  if (v === null) return;
  History.push();
  el.bm = el.bm || {};
  if (String(v).trim()) el.bm.note = String(v).trim(); else delete el.bm.note;
  RT.afterChange(true);
  refreshNoteBadge();
  toast(String(v).trim() ? 'اتحفظت الملاحظة' : 'اتشالت الملاحظة');
}

/* ---------- ٢) روابط خارجية على العقد ---------- */
function setLink() {
  const el = sel1();
  if (!el) { toast('اختار عقدة الأول'); return; }
  const cur = (el.bm && el.bm.url) || '';
  const v = window.prompt('رابط خارجي للعقدة (فاضي = حذف):', cur);
  if (v === null) return;
  let u = String(v).trim();
  if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
  History.push();
  el.bm = el.bm || {};
  if (u) el.bm.url = u; else delete el.bm.url;
  RT.afterChange(true);
  refreshNoteBadge();
  toast(u ? 'اتحفظ الرابط' : 'اتشال الرابط');
}

function openLink() {
  const el = sel1();
  const u = el && el.bm && el.bm.url;
  if (!u) { toast('مفيش رابط على العقدة دي'); return; }
  window.open(u, '_blank', 'noopener');
}

/* ---------- ٣) أنماط أسهم ---------- */
function arrowSel() {
  return S.selection.map(getEl).filter((e) => e && (e.type === 'arrow' || e.type === 'line' || e.link));
}

function styleArrows(kind) {
  const list = arrowSel();
  if (!list.length) { toast('اختار سهم الأول'); return; }
  History.push();
  list.forEach((el) => {
    el.link = el.link || { a: null, b: null, style: 'elbow' };
    if (kind === 'dashed') { el.dash = el.dash ? null : 'dash'; }
    else if (kind === 'dotted') { el.dash = el.dash === 'dot' ? null : 'dot'; }
    else if (kind === 'double') { el.link.double = !el.link.double; }
    else { el.link.style = kind; el.dash = null; el.link.double = false; }
    el._cache = null;
  });
  RT.afterChange(true);
  toast('اتغير نمط السهم / Arrow style: ' + kind);
}

/* ---------- ٤) تنقل كيبورد بين العقد ---------- */
function siblingsOf(el) {
  const parent = el.bm && el.bm.parent ? getEl(el.bm.parent) : null;
  if (parent) return childrenOf(parent.id);
  const link = S.elements.find((x) => x.link && x.link.b === el.id);
  if (link) { const p = getEl(link.link.a); if (p) return childrenOf(p.id); }
  return S.elements.filter((e) => !e.link && !(e.bm && e.bm.parent));
}

function focusEl(el) {
  if (!el) return;
  S.selection = [el.id];
  RT.afterChange(true);
  if (typeof window.centerOn === 'function') window.centerOn(el);
  refreshNoteBadge();
}

function wireNav() {
  window.addEventListener('keydown', (e) => {
    if (RT.editing) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    const el = sel1();
    if (!el) return;
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const sib = siblingsOf(el);
      const i = sib.findIndex((x) => x.id === el.id);
      if (i < 0 || sib.length < 2) return;
      e.preventDefault();
      const next = sib[(i + (e.shiftKey ? -1 : 1) + sib.length) % sib.length];
      focusEl(next);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const kids = childrenOf(el.id);
      if (e.key === 'ArrowDown' && kids.length) { e.preventDefault(); focusEl(kids[0]); return; }
      if (e.key === 'ArrowUp') {
        const p = siblingsOf(el).length ? (el.bm && el.bm.parent ? getEl(el.bm.parent) : null) : null;
        const link = S.elements.find((x) => x.link && x.link.b === el.id);
        const par = p || (link ? getEl(link.link.a) : null);
        if (par) { e.preventDefault(); focusEl(par); }
      }
    }
  }, true);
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
  const add = (l, f) => menuAdd(l, f);
  const rows = [
    ['📝 ملاحظة العقدة…', setNote],
    ['🔗 رابط العقدة…', setLink],
    ['↗ افتح رابط العقدة', openLink],
    ['سهم: زوايا / Elbow', () => styleArrows('elbow')],
    ['سهم: متموج / Wave', () => styleArrows('wave')],
    ['سهم: متقطع / Dashed', () => styleArrows('dashed')],
    ['سهم: منقط / Dotted', () => styleArrows('dotted')],
    ['سهم: رأس مزدوج / Double', () => styleArrows('double')]
  ];
  rows.forEach(([l, f]) => add(l, f));
  wireNav();
  document.addEventListener('pointerup', () => setTimeout(refreshNoteBadge, 30), true);
  window.addEventListener('keyup', () => setTimeout(refreshNoteBadge, 30));
  window.XMindFeatures2 = { setNote, setLink, openLink, styleArrows, refreshNoteBadge };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
