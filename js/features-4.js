/* features-4.js — الدفعة ٤: سلة محذوفات · سجل تراجع مرئي · جولة تعريفية ·
   مفضلة اللوحات · شاشة مصغرات اللوحات · ضغط الصور */
import { RT } from './runtime.js';
import { S, clamp, setCtx } from './state.js';
import { History, revive } from './history.js';
import { boundsOf } from './geometry.js';
import { drawElement } from './render/elements.js';
import { layoutText } from './text-layout.js';
import { toast } from './ui/toolbar.js';

const TRASH_KEY = 'xmind.trash.v1';
const FAV_KEY = 'xmind.favs.v1';
const TOUR_KEY = 'xmind.tour.v1';
const PROJECTS_KEY = 'xmind.projects.v1';

/* ---------- helpers ---------- */
function modal(title, bodyEl) {
  const old = document.getElementById('f4Modal');
  if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.id = 'f4Modal';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(15,20,35,.45);display:flex;align-items:center;justify-content:center';
  const card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:16px;padding:16px;width:min(760px,94vw);max-height:82vh;overflow:auto;box-shadow:0 24px 60px rgba(10,15,30,.35);direction:rtl;font:14px/1.6 Cairo,system-ui,sans-serif';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px';
  const h = document.createElement('h3');
  h.textContent = title;
  h.style.cssText = 'margin:0;font:700 16px Cairo,system-ui';
  const x = document.createElement('button');
  x.textContent = '✕';
  x.style.cssText = 'border:0;background:#eef1f6;border-radius:8px;width:30px;height:30px;cursor:pointer;font:16px/1 Cairo';
  x.onclick = () => wrap.remove();
  head.appendChild(h); head.appendChild(x);
  card.appendChild(head); card.appendChild(bodyEl);
  wrap.appendChild(card);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.appendChild(wrap);
  return wrap;
}

function btn(label, fn, style) {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = 'border:0;border-radius:9px;padding:7px 12px;cursor:pointer;font:inherit;background:' + (style || '#eef1f6') + ';color:' + (style ? '#fff' : '#1f2430');
  b.onclick = fn;
  return b;
}

function loadJSON(key, def) {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? def : v; } catch (e) { return def; }
}
function saveJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* ignore */ } }

/* ---------- ١) سلة محذوفات ---------- */
function trashList() { return loadJSON(TRASH_KEY, []); }

function pushTrash(items) {
  if (!items || !items.length) return;
  const list = trashList();
  const at = Date.now();
  items.forEach((el) => {
    const copy = {};
    for (const k in el) if (!k.startsWith('_')) copy[k] = el[k];
    list.unshift({ at: at, el: copy, label: String((el.bm && el.bm.label) || el.text || el.type || '') .slice(0, 40) });
  });
  saveJSON(TRASH_KEY, list.slice(0, 60));
}

function captureDeleted(before) {
  const ids = before.map((e) => e.id);
  const gone = before.filter((e) => !S.elements.some((x) => x.id === e.id));
  if (gone.length) pushTrash(gone);
}

function withTrashCapture(fn) {
  const before = S.selection.map((id) => S.elements.find((e) => e.id === id)).filter(Boolean).map((e) => JSON.parse(JSON.stringify(e)));
  setTimeout(() => captureDeleted(before), 60);
  return fn;
}

function openTrash() {
  const list = trashList();
  const body = document.createElement('div');
  if (!list.length) {
    const p = document.createElement('p');
    p.textContent = 'السلة فاضية / Trash is empty';
    body.appendChild(p);
  }
  list.forEach((row, i) => {
    const line = document.createElement('div');
    line.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 6px;border-bottom:1px solid #eef1f6';
    const t = document.createElement('span');
    t.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    t.textContent = (row.label || row.el.type) + ' — ' + new Date(row.at).toLocaleString('ar-EG');
    line.appendChild(t);
    line.appendChild(btn('استرجاع', () => {
      History.push();
      S.elements.push(revive(JSON.parse(JSON.stringify(row.el))));
      const l = trashList(); l.splice(i, 1); saveJSON(TRASH_KEY, l);
      RT.afterChange(true);
      document.getElementById('f4Modal').remove();
      toast('اتسترجع العنصر');
    }, '#1f2430'));
    body.appendChild(line);
  });
  const foot = document.createElement('div');
  foot.style.cssText = 'margin-top:12px;display:flex;gap:8px';
  foot.appendChild(btn('تفريغ السلة', () => { saveJSON(TRASH_KEY, []); document.getElementById('f4Modal').remove(); toast('اتفرّغت السلة'); }, '#e03131'));
  body.appendChild(foot);
  modal('🗑 سلة المحذوفات', body);
}

/* ---------- ٢) سجل تراجع مرئي ---------- */
function openUndoHistory() {
  const body = document.createElement('div');
  const list = History.undo.slice().reverse().slice(0, 25);
  if (!list.length) { const p = document.createElement('p'); p.textContent = 'مفيش خطوات بعد'; body.appendChild(p); }
  list.forEach((snap, idx) => {
    let n = 0, t = '';
    try { const d = JSON.parse(snap); n = d.elements.length; } catch (e) { n = 0; }
    const line = document.createElement('div');
    line.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 6px;border-bottom:1px solid #eef1f6';
    const s = document.createElement('span');
    s.style.cssText = 'flex:1';
    s.textContent = 'خطوة ' + (History.undo.length - idx) + ' — ' + n + ' عنصر';
    line.appendChild(s);
    line.appendChild(btn('رجوع لهنا', () => {
      const target = History.undo.length - 1 - idx;
      while (History.undo.length - 1 > target) { History.doUndo(); }
      document.getElementById('f4Modal').remove();
    }));
    body.appendChild(line);
  });
  modal('🕘 سجل التراجع', body);
}

/* ---------- ٣) جولة تعريفية ---------- */
const TOUR = [
  ['شريط الأدوات', 'من هنا تختار الأداة: تحديد، يد، قلم، أشكال، نص، جدول. الاختصار في العنوان.', '#tools'],
  ['السبورة', 'اسحب لرسم الشكل. دبل كليك على أي مكان = نص جديد. Alt + الأسهم للتنقل بين العقد.', '#board'],
  ['الميزات الإضافية', 'الزرار ⋯ تحت على الشمال فيه الترقيم الهرمي، الطي، الفرع الواحد، CSV، والتصدير.', '#featMore'],
  ['الحفظ والمشاركة', 'كل حاجة بتتحفظ تلقائيًا في المتصفح. من القائمة الجانبية تصدّر صورة أو JSON أو رابط مشاركة.', '#saveChip']
];

function runTour() {
  let i = 0;
  const old = document.getElementById('tourBox');
  if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'tourBox';
  box.style.cssText = 'position:fixed;z-index:90;left:50%;transform:translateX(-50%);bottom:26px;width:min(560px,92vw);background:#1f2430;color:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 20px 50px rgba(0,0,0,.35);direction:rtl;font:14px/1.7 Cairo,system-ui,sans-serif';
  document.body.appendChild(box);
  const mark = document.createElement('div');
  mark.style.cssText = 'position:fixed;z-index:89;border:3px solid #4c8dff;border-radius:12px;pointer-events:none;transition:all .25s ease';
  document.body.appendChild(mark);
  const step = () => {
    const [title, text, sel] = TOUR[i];
    box.innerHTML = '';
    const h = document.createElement('div');
    h.textContent = (i + 1) + '/' + TOUR.length + ' — ' + title;
    h.style.cssText = 'font-weight:700;margin-bottom:4px';
    const p = document.createElement('div');
    p.textContent = text;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:10px;justify-content:flex-start';
    const next = document.createElement('button');
    next.textContent = i === TOUR.length - 1 ? 'خلصنا' : 'التالي';
    next.style.cssText = 'background:#4c8dff;color:#fff;border:0;border-radius:9px;padding:7px 14px;cursor:pointer;font:inherit';
    next.onclick = () => { i += 1; if (i >= TOUR.length) { box.remove(); mark.remove(); localStorage.setItem(TOUR_KEY, '1'); } else step(); };
    const skip = document.createElement('button');
    skip.textContent = 'تخطي';
    skip.style.cssText = 'background:rgba(255,255,255,.14);color:#fff;border:0;border-radius:9px;padding:7px 14px;cursor:pointer;font:inherit';
    skip.onclick = () => { box.remove(); mark.remove(); localStorage.setItem(TOUR_KEY, '1'); };
    row.appendChild(next); row.appendChild(skip);
    box.appendChild(h); box.appendChild(p); box.appendChild(row);
    const target = document.querySelector(sel);
    if (target) {
      const r = target.getBoundingClientRect();
      mark.style.left = (r.left - 6) + 'px';
      mark.style.top = (r.top - 6) + 'px';
      mark.style.width = (r.width + 12) + 'px';
      mark.style.height = (r.height + 12) + 'px';
      mark.style.display = 'block';
    } else mark.style.display = 'none';
  };
  step();
}

/* ---------- ٤) مفضلة اللوحات ---------- */
function projects() {
  const raw = loadJSON(PROJECTS_KEY, null);
  let list = [];
  if (Array.isArray(raw)) list = raw;
  else if (raw) list = raw.items || raw.list || raw.projects || [];
  if (!list.length) list = [{ id: 'current', name: 'اللوحة الحالية', active: true, elements: S.elements }];
  return list.map((p) => {
    if (p && p.elements) return p;
    const board = p && (p.board || p.snapshot);
    return Object.assign({}, p, { elements: (p && p.elements) || (board && board.elements) || [] });
  });
}

function favs() { return loadJSON(FAV_KEY, []); }

function toggleFavorite() {
  const list = projects();
  const cur = list.find((p) => p.active) || list[0];
  if (!cur) { toast('مفيش لوحة مفتوحة'); return; }
  const f = favs();
  const i = f.indexOf(cur.id);
  if (i >= 0) f.splice(i, 1); else f.push(cur.id);
  saveJSON(FAV_KEY, f);
  toast(i >= 0 ? 'اتشالت من المفضلة' : 'اتضافت للمفضلة');
}

function openFavorite() {
  const list = projects();
  const f = favs();
  const body = document.createElement('div');
  const items = list.filter((p) => f.indexOf(p.id) >= 0);
  if (!items.length) { const p = document.createElement('p'); p.textContent = 'مفيش لوحات في المفضلة'; body.appendChild(p); }
  items.forEach((p) => {
    const line = document.createElement('div');
    line.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 6px;border-bottom:1px solid #eef1f6';
    const s = document.createElement('span');
    s.style.cssText = 'flex:1';
    s.textContent = '★ ' + (p.name || 'لوحة');
    line.appendChild(s);
    line.appendChild(btn('افتح', () => {
      if (typeof window.openProject === 'function') window.openProject(p.id);
      document.getElementById('f4Modal').remove();
    }, '#1f2430'));
    body.appendChild(line);
  });
  modal('★ المفضلة', body);
}

/* ---------- ٥) شاشة مصغرات اللوحات ---------- */
function thumbFor(p) {
  const c = document.createElement('canvas');
  const W = 220, H = 140;
  c.width = W * 2; c.height = H * 2;
  c.style.cssText = 'width:' + W + 'px;height:' + H + 'px;border-radius:10px;border:1px solid #e6eaf1;background:#fbf9f4;display:block';
  const cx = c.getContext('2d');
  cx.fillStyle = '#fbf9f4';
  cx.fillRect(0, 0, c.width, c.height);
  const els = (p.elements || p.board && p.board.elements || []).filter((e) => e && e.type);
  if (!els.length) return c;
  const b = boundsOf(els);
  const pad = 12;
  const z = Math.min((W * 2 - pad * 2) / Math.max(b.w, 1), (H * 2 - pad * 2) / Math.max(b.h, 1));
  cx.setTransform(z, 0, 0, z, 0, 0);
  cx.translate(-b.x + pad / z, -b.y + pad / z);
  const prevCtx = document.getElementById('board') ? document.getElementById('board').getContext('2d') : null;
  setCtx(cx);
  try {
    els.forEach((el) => { try { if (el.type === 'text') layoutText(el); drawElement(el); } catch (e) { /* skip */ } });
  } finally {
    if (prevCtx) setCtx(prevCtx);
  }
  return c;
}

function openThumbs() {
  const list = projects();
  const body = document.createElement('div');
  body.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px';
  if (!list.length) { const p = document.createElement('p'); p.textContent = 'مفيش لوحات محفوظة'; body.appendChild(p); }
  list.forEach((p) => {
    const card = document.createElement('div');
    card.style.cssText = 'border:1px solid #e6eaf1;border-radius:12px;padding:8px;background:#fff;cursor:pointer';
    card.appendChild(thumbFor(p));
    const name = document.createElement('div');
    name.style.cssText = 'margin-top:6px;font-weight:600;display:flex;justify-content:space-between;gap:6px';
    name.textContent = (p.name || 'لوحة') + (p.active ? ' •' : '');
    card.appendChild(name);
    card.onclick = () => {
      if (typeof window.openProject === 'function') window.openProject(p.id);
      document.getElementById('f4Modal').remove();
    };
    body.appendChild(card);
  });
  modal('🖼 مصغرات اللوحات', body);
}

/* ---------- ٦) ضغط الصور ---------- */
function compressImages() {
  const imgs = S.elements.filter((e) => e.type === 'image' && typeof e.src === 'string' && e.src.indexOf('data:image') === 0);
  if (!imgs.length) { toast('مفيش صور مدمجة في اللوحة'); return 0; }
  History.push();
  let done = 0;
  imgs.forEach((el) => {
    const img = new Image();
    img.onload = () => {
      const max = 1400;
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      if (k >= 1 && el.src.length < 220000) return;
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      try { el.src = c.toDataURL('image/jpeg', 0.82); el._cache = null; done += 1; } catch (e) { /* ignore */ }
      RT.afterChange(true);
    };
    img.src = el.src;
  });
  toast('بيتم ضغط الصور / Compressing');
  return imgs.length;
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
  menuAdd('🗑 سلة المحذوفات', openTrash);
  menuAdd('🕘 سجل التراجع', openUndoHistory);
  menuAdd('🖼 مصغرات اللوحات', openThumbs);
  menuAdd('★ مفضلة اللوحات', openFavorite);
  menuAdd('★ ضيف/شيل اللوحة من المفضلة', toggleFavorite);
  menuAdd('🗜 اضغط الصور', compressImages);
  menuAdd('🎬 الجولة التعريفية', runTour);

  /* تسجيل المحذوفات */
  window.addEventListener('keydown', (e) => {
    if (RT.editing) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea') return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && S.selection.length) {
      const before = S.selection.map((id) => S.elements.find((x) => x.id === id)).filter(Boolean).map((x) => JSON.parse(JSON.stringify(x)));
      setTimeout(() => captureDeleted(before), 80);
    }
  }, true);
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-act="delete"]');
    if (!b || !S.selection.length) return;
    const before = S.selection.map((id) => S.elements.find((x) => x.id === id)).filter(Boolean).map((x) => JSON.parse(JSON.stringify(x)));
    setTimeout(() => captureDeleted(before), 80);
  }, true);

  if (!localStorage.getItem(TOUR_KEY)) setTimeout(runTour, 1200);
  window.XMindFeatures4 = { openTrash, openUndoHistory, openThumbs, toggleFavorite, openFavorite, compressImages, runTour, trashList, projects, thumbFor };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
