/* brainstorm/organize.js — تنظيم: ربط، تجميع، إطارات، وسوم، محاذاة */
import { RT } from '../runtime.js';
import { $, S, clone, uid } from '../state.js';
import { History, revive, strip } from '../history.js';
import { boundsOf } from '../geometry.js';
import { getEl, selectedEls } from '../hit.js';
import { toast } from '../ui/toolbar.js';
import { closeModals } from '../ui/modals.js';
import { esc } from '../projects/store.js';
import { BM, bmx, descendants, linkEls } from './core.js';
import { alignSel, autoLayout, distributeSel, gridArrange, tidyLayout } from './draw.js';
import { bmBtn } from './ui.js';
import { renderOutline } from './outline.js';
import { bmGen, frameAt } from './generate.js';

function linkSelection() {
  const sel = selectedEls().filter((e) => !e.link);
  if (sel.length !== 2) { toast('اختار شكلين بالظبط / Select exactly two'); return; }
  History.push();
  linkEls(sel[0], sel[1]);
  RT.afterChange(true);
  toast('اتربطوا بسهم متحرك / Linked');
}

function groupSelection() {
  const sel = selectedEls().filter((e) => !e.link);
  if (sel.length < 2) { toast('اختار عنصرين على الأقل / Select two or more'); return; }
  History.push();
  const b = boundsOf(sel);
  const f = frameAt('مجموعة', b.x - 30, b.y - 50, b.w + 60, b.h + 90);
  sel.forEach((el) => { bmx(el).group = f.id; });
  S.selection = [f.id];
  RT.afterChange(true);
  toast('اتجمعوا — اضغط على إطار المجموعة عشان تطويها / Grouped');
}

function frameSelection() {
  const sel = selectedEls().filter((e) => !e.link);
  const name = prompt('اسم الإطار / Frame name', 'إطار ١');
  if (name == null) return;
  History.push();
  const b = sel.length ? boundsOf(sel) : { x: 200, y: 150, w: 700, h: 500 };
  const f = frameAt(name || 'إطار', b.x - 40, b.y - 60, b.w + 80, b.h + 110);
  RT.afterChange(true);
  toast('الإطار اتعمل / Frame created');
}

function toggleCollapse(el) {
  if (!el) return;
  const m = bmx(el);
  m.collapsed = !m.collapsed;
  RT.afterChange(true);
  toast(m.collapsed ? 'اتطوى / Collapsed' : 'اتفتح / Expanded');
}

function duplicateBranch() {
  const sel = selectedEls().filter((e) => !e.link);
  const root = sel[0] || getEl(S.selection[0]);
  if (!root) { toast('اختار عقدة الأول / Select a node'); return; }
  History.push();
  const group = [root, ...descendants(root.id)];
  const map = new Map();
  const copies = group.map((el) => {
    const c = clone(strip(el));
    c.id = uid();
    c.x += 60; c.y += 60;
    map.set(el.id, c.id);
    return c;
  });
  copies.forEach((c) => {
    if (c.bm && c.bm.parent && map.has(c.bm.parent)) c.bm.parent = map.get(c.bm.parent);
    if (c.link) c.link = { a: map.get(c.link.a) || c.link.a, b: map.get(c.link.b) || c.link.b };
    S.elements.push(revive(c));
  });
  S.selection = copies.map((c) => c.id);
  RT.afterChange(true);
  toast('اتنسخ الفرع (' + copies.length + ') / Branch duplicated');
}

function openTags() {
  const sel = selectedEls();
  const first = sel[0];
  const cur = (first && first.bm && first.bm.tags) || [];
  const all = Array.from(new Set([...BM.tags, ...S.elements.flatMap((e) => (e.bm && e.bm.tags) || [])]));
  const body = '<p class="hintline">' + (sel.length ? 'وسم على المحدد (' + sel.length + ')' : 'اختار عناصر الأول عشان توسمها') + '</p>' +
    '<div class="tag-list">' + all.map((t) => '<button class="tag' + (cur.indexOf(t) >= 0 ? ' sel' : '') + '" data-tag="' + esc(t) + '" style="--tc:' + (BM.tagColors[t] || '#868e96') + '">' + esc(t) + '</button>').join('') + '</div>' +
    '<div class="row" style="margin-top:10px"><input class="search" id="tagNew" placeholder="وسم جديد…"><button class="btn ghost sm" id="tagAdd">إضافة</button></div>' +
    '<h3 class="sec" style="margin-top:16px">فلتر اللوحة بالوسم</h3>' +
    '<div class="tag-list" id="tagFilter">' + all.map((t) => '<button class="tag' + (BM.filterTags.indexOf(t) >= 0 ? ' sel' : '') + '" data-ftag="' + esc(t) + '" style="--tc:' + (BM.tagColors[t] || '#868e96') + '">' + esc(t) + '</button>').join('') + '</div>' +
    '<div class="modal-foot"><button class="btn ghost" id="tagClear">مسح الفلتر</button></div>';
  bmGen('وسوم وألوان دلالية', 'Tags', body);
  $('#bmGenBody').addEventListener('click', (e) => {
    const tg = e.target.closest('[data-tag]');
    if (tg) {
      const t = tg.dataset.tag;
      History.push();
      const list = selectedEls();
      if (!list.length) { toast('اختار عنصر الأول / Select first'); return; }
      list.forEach((el) => {
        const m = bmx(el);
        m.tags = m.tags || [];
        const i = m.tags.indexOf(t);
        if (i >= 0) m.tags.splice(i, 1); else m.tags.push(t);
      });
      tg.classList.toggle('sel');
      RT.afterChange(true);
      return;
    }
    const ft = e.target.closest('[data-ftag]');
    if (ft) {
      const t = ft.dataset.ftag;
      const i = BM.filterTags.indexOf(t);
      if (i >= 0) BM.filterTags.splice(i, 1); else BM.filterTags.push(t);
      ft.classList.toggle('sel');
      RT.afterChange(true);
      renderOutline();
      return;
    }
  });
  $('#tagAdd').onclick = () => {
    const v = ($('#tagNew').value || '').trim();
    if (!v) return;
    if (BM.tags.indexOf(v) < 0) BM.tags.push(v);
    const list = selectedEls();
    list.forEach((el) => { const m = bmx(el); m.tags = m.tags || []; if (m.tags.indexOf(v) < 0) m.tags.push(v); });
    RT.afterChange(true);
    openTags();
  };
  $('#tagClear').onclick = () => { BM.filterTags = []; RT.afterChange(true); renderOutline(); openTags(); };
}

function openAlign() {
  const body = '<p class="hintline">المحاذاة والتوزيع بيشتغلوا على المحدد (لو فيه عنصرين أو أكتر)، وإلا على اللوحة كلها.</p>' +
    '<div class="bm-grid">' +
    bmBtn('al-left', 'محاذاة شمال', '') + bmBtn('al-right', 'محاذاة يمين', '') +
    bmBtn('al-top', 'محاذاة فوق', '') + bmBtn('al-bottom', 'محاذاة تحت', '') +
    bmBtn('al-cx', 'توسيط أفقي', '') + bmBtn('al-cy', 'توسيط رأسي', '') +
    bmBtn('al-dx', 'توزيع أفقي', '') + bmBtn('al-dy', 'توزيع رأسي', '') +
    bmBtn('al-grid', 'ترتيب شبكي', '') + bmBtn('al-tidy', 'رتّب الكل', '') +
    '</div>';
  bmGen('محاذاة وتوزيع', 'Align', body);
  $('#bmGenBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bm]');
    if (!b) return;
    const a = b.dataset.bm;
    if (a === 'al-grid') gridArrange(0);
    else if (a === 'al-tidy') tidyLayout();
    else if (a === 'al-dx') distributeSel('x');
    else if (a === 'al-dy') distributeSel('y');
    else alignSel(a.replace('al-', ''));
  });
}

function openLayout() {
  bmGen('تخطيط تلقائي', 'Auto layout', '<div class="bm-grid">' +
    bmBtn('lay-radial', 'حول المركز', 'الأبناء على دايرة') +
    bmBtn('lay-tree', 'شجري', 'مستويات تحت بعض') + '</div>');
  $('#bmGenBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bm]');
    if (!b) return;
    closeModals();
    autoLayout(b.dataset.bm === 'lay-radial' ? 'radial' : 'tree');
  });
}

export { duplicateBranch, frameSelection, groupSelection, linkSelection, openAlign, openLayout, openTags, toggleCollapse };
