/* idb-images.js — تخزين الصور في IndexedDB مع ترحيل آمن و fallback كامل */
import { RT } from './runtime.js';
import { S } from './state.js';
import { toast } from './ui/toolbar.js';

const DB_NAME = 'xmind-media';
const STORE = 'images';
const PROJECTS_KEY = 'xmind.projects.v1';
const MIN_BYTES = 16 * 1024;   /* الصور الأصغر من كده مش مستهلة ترحيل */

let dbPromise = null;
let failed = false;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined' || !indexedDB) { reject(new Error('no-idb')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('idb-open-failed'));
    req.onblocked = () => reject(new Error('idb-blocked'));
  });
  return dbPromise;
}

function put(id, dataUrl) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ id: id, data: dataUrl, at: Date.now() });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error('idb-put-failed'));
    tx.onabort = () => reject(tx.error || new Error('idb-put-aborted'));
  }));
}

function get(id) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const r = tx.objectStore(STORE).get(id);
    r.onsuccess = () => resolve(r.result ? r.result.data : null);
    r.onerror = () => reject(r.error || new Error('idb-get-failed'));
  }));
}

function del(id) {
  return openDB().then((db) => new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => resolve(false);
  }));
}

function makeId() {
  return 'img-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-6);
}

function isDataUrl(s) {
  return typeof s === 'string' && s.indexOf('data:image') === 0;
}

function projectsData() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROJECTS_KEY) || 'null');
    if (raw && Array.isArray(raw.items)) return raw;
  } catch (e) { /* ignore */ }
  return null;
}

/* كل عناصر الصور في اللوحة الحالية + كل اللوحات المحفوظة */
function allImageEls() {
  const out = [];
  (S.elements || []).forEach((el) => { if (el && el.type === 'image') out.push(el); });
  const d = projectsData();
  if (d) d.items.forEach((p) => { (p.elements || []).forEach((el) => { if (el && el.type === 'image') out.push(el); }); });
  return out;
}

/* ---------- الترحيل الآمن ---------- */
async function migrate() {
  if (failed) return { ok: false, reason: 'idb-unavailable' };
  const d = projectsData();
  if (!d) return { ok: true, moved: 0 };
  const targets = [];
  d.items.forEach((p) => {
    (p.elements || []).forEach((el) => {
      if (el && el.type === 'image' && isDataUrl(el.src) && el.src.length > MIN_BYTES && !el.imgId) targets.push(el);
    });
  });
  if (!targets.length) { syncIds(); return { ok: true, moved: 0 }; }
  let moved = 0;
  try {
    for (const el of targets) {
      const data = el.src;
      const id = makeId();
      await put(id, data);
      const back = await get(id);
      if (!back || back.length !== data.length) throw new Error('verify-failed');
      el.imgId = id;
      el.src = '';
      moved += 1;
    }
  } catch (err) {
    failed = true;
    try { console.warn('idb migrate failed', err); } catch (e) { /* ignore */ }
    toast('ترحيل الصور فشل — هنشتغل بالنظام القديم (الصور في localStorage)');
    return { ok: false, reason: String((err && err.message) || err), moved: moved };
  }
  try { localStorage.setItem(PROJECTS_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
  syncIds();
  saveBoard();
  return { ok: true, moved: moved };
}

/* نربط عناصر اللوحة الحالية بنفس imgId بتاع نسختها المحفوظة */
function syncIds() {
  const d = projectsData();
  if (!d) return;
  const byId = {};
  d.items.forEach((p) => { (p.elements || []).forEach((el) => { if (el && el.id) byId[el.id] = el; }); });
  (S.elements || []).forEach((el) => {
    if (!el || el.type !== 'image') return;
    const saved = byId[el.id];
    if (saved && saved.imgId) el.imgId = saved.imgId;
  });
}

/* نسخة الحفظ بتتشال منها الـdataURL (الصورة بقت في IndexedDB) */
function slimSaved() {
  const d = projectsData();
  if (!d) return false;
  let changed = false;
  d.items.forEach((p) => {
    (p.elements || []).forEach((el) => {
      if (el && el.type === 'image' && el.imgId && el.src) { el.src = ''; changed = true; }
    });
  });
  if (!changed) return false;
  try { localStorage.setItem(PROJECTS_KEY, JSON.stringify(d)); return true; } catch (e) { return false; }
}

function saveBoard() {
  try { if (typeof RT.saveActiveProject === 'function') RT.saveActiveProject(); } catch (e) { /* ignore */ }
}

/* إرجاع الصور من IndexedDB للذاكرة */
async function hydrate() {
  if (failed) return 0;
  const els = allImageEls().filter((el) => el.imgId && !el.src);
  let n = 0;
  for (const el of els) {
    try {
      const data = await get(el.imgId);
      if (data) { el.src = data; n += 1; }
    } catch (e) { failed = true; break; }
  }
  if (n) { try { RT.afterChange(false); } catch (e) { /* ignore */ } }
  return n;
}

/* ---------- الحفظ: نشيل الـdataURL بعد كل حفظ ---------- */
function hookSave() {
  if (RT.__idbSaveHooked) return;
  const orig = RT.saveActiveProject;
  if (typeof orig !== 'function') { setTimeout(hookSave, 300); return; }
  RT.__idbSaveHooked = true;
  RT.saveActiveProject = function () {
    const r = orig.apply(this, arguments);
    try { slimSaved(); } catch (e) { /* ignore */ }
    return r;
  };
}

function hookOpenProject() {
  if (typeof window.openProject !== 'function' || window.openProject.__idbHooked) return;
  const orig = window.openProject;
  const wrapped = function () {
    const r = orig.apply(this, arguments);
    setTimeout(() => { hydrate().then(() => { try { RT.afterChange(false); } catch (e) { /* ignore */ } }); }, 60);
    return r;
  };
  wrapped.__idbHooked = true;
  window.openProject = wrapped;
}

/* ---------- حالة التخزين ---------- */
function status() {
  const els = allImageEls().filter((el) => el.type === 'image');
  const inIdb = els.filter((el) => el.imgId).length;
  let bytes = 0;
  try { bytes = (localStorage.getItem(PROJECTS_KEY) || '').length; } catch (e) { bytes = 0; }
  return { images: els.length, inIdb: inIdb, localBytes: bytes, failed: failed };
}

function statusModal() {
  const st = status();
  const wrap = document.createElement('div');
  const lines = [
    'صور في اللوحات: ' + st.images,
    'متخزنة في IndexedDB: ' + st.inIdb,
    'حجم بيانات المشاريع في localStorage: ' + Math.round(st.localBytes / 1024) + 'KB',
    st.failed ? 'الحالة: IndexedDB مش متاح — النظام القديم شغال' : 'الحالة: شغال'
  ];
  lines.forEach((t) => {
    const p = document.createElement('p');
    p.textContent = t;
    p.style.cssText = 'margin:4px 0';
    wrap.appendChild(p);
  });
  const old = document.getElementById('idbModal');
  if (old) old.remove();
  const m = document.createElement('div');
  m.id = 'idbModal';
  m.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(15,20,35,.45);display:flex;align-items:center;justify-content:center';
  const card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:16px;padding:16px;width:min(520px,92vw);direction:rtl;font:14px/1.7 Cairo,system-ui,sans-serif';
  const h = document.createElement('h3');
  h.textContent = '🖼 تخزين الصور';
  h.style.cssText = 'margin:0 0 8px;font:700 16px Cairo,system-ui';
  card.appendChild(h); card.appendChild(wrap);
  const close = document.createElement('button');
  close.textContent = 'تمام';
  close.style.cssText = 'margin-top:12px;border:0;border-radius:9px;padding:7px 16px;cursor:pointer;font:inherit;background:#1f2430;color:#fff';
  close.onclick = () => m.remove();
  card.appendChild(close);
  m.appendChild(card);
  m.addEventListener('click', (e) => { if (e.target === m) m.remove(); });
  document.body.appendChild(m);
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

async function init() {
  hookSave();
  hookOpenProject();
  menuAdd('🖼 حالة تخزين الصور', statusModal);
  menuAdd('🖼 ترحيل الصور لـIndexedDB', async () => {
    const r = await migrate();
    if (r.ok) toast(r.moved ? ('اترحّلت ' + r.moved + ' صورة لـIndexedDB') : 'مفيش صور محتاجة ترحيل');
    statusModal();
  });
  window.XMindIDB = { migrate, hydrate, status, slimSaved, get, put, del, allImageEls };
  /* البوت بيحمّل اللوحة بعد الموديولات، فبنرجع نحقن الصور كذا مرة بعد الإقلاع */
  [200, 600, 1400, 2600].forEach((ms) => setTimeout(() => { hydrate().catch(() => {}); }, ms));
  setTimeout(() => { migrate().catch(() => {}); }, 1500);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
