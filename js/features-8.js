/* features-8.js — الدفعة ٨: رفع خط مخصص · تخصيص الاختصارات */
import { RT } from './runtime.js';
import { S, FONTS } from './state.js';
import { toast } from './ui/toolbar.js';

const FONTS_KEY = 'xmind.fonts.v1';
const KEYS_KEY = 'xmind.keys.v1';
const MAX_FONT_BYTES = 400 * 1024;

function loadJSON(key, def) {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? def : v; } catch (e) { return def; }
}
function saveJSON(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; }
}

function modal(title, bodyEl) {
  const old = document.getElementById('f8Modal');
  if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.id = 'f8Modal';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(15,20,35,.45);display:flex;align-items:center;justify-content:center';
  const card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:16px;padding:16px;width:min(680px,94vw);max-height:82vh;overflow:auto;box-shadow:0 24px 60px rgba(10,15,30,.35);direction:rtl;font:14px/1.6 Cairo,system-ui,sans-serif';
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
  return wrap;
}

/* ---------- ١) رفع خط مخصص ---------- */
function registerFont(name, base64) {
  try {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const face = new FontFace(name, bytes.buffer);
    return face.load().then((f) => {
      document.fonts.add(f);
      return true;
    }).catch(() => false);
  } catch (e) {
    return Promise.resolve(false);
  }
}

function hydrateFonts() {
  const list = loadJSON(FONTS_KEY, []);
  list.forEach((row) => {
    registerFont(row.name, row.data).then((ok) => {
      if (!ok) return;
      if (!FONTS.some((f) => f.id === row.name)) FONTS.push({ id: row.name, ar: row.name + ' (مخصص)', rtl: false });
    });
  });
}

function uploadFont() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2';
  input.onchange = () => {
    const file = input.files && input.files[0];
    if (!file) return;
    if (file.size > MAX_FONT_BYTES) { toast('الخط كبير — الحد 400KB'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const name = (file.name || 'MyFont').replace(/\.[^.]+$/, '').replace(/[^\w\u0600-\u06FF -]/g, '') || 'MyFont';
      registerFont(name, base64).then((ok) => {
        if (!ok) { toast('الخط مش صالح / Font not usable'); return; }
        const list = loadJSON(FONTS_KEY, []).filter((f) => f.name !== name);
        list.push({ name: name, data: base64, at: Date.now() });
        if (!saveJSON(FONTS_KEY, list)) { toast('مساحة التخزين ضيقة — الخط اشتغل في الجلسة بس'); }
        if (!FONTS.some((f) => f.id === name)) FONTS.push({ id: name, ar: name + ' (مخصص)', rtl: false });
        S.fontFamily = name;
        RT.afterChange(true);
        toast('اتضاف الخط ' + name + ' واتطبق');
      });
    };
    reader.readAsDataURL(file);
  };
  input.click();
}

function listFonts() {
  const body = document.createElement('div');
  const custom = loadJSON(FONTS_KEY, []);
  const p = document.createElement('p');
  p.textContent = custom.length ? 'خطوط مخصصة: ' + custom.map((f) => f.name).join(' · ') : 'مفيش خطوط مخصصة بعد';
  body.appendChild(p);
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:8px';
  custom.forEach((f) => {
    const b = document.createElement('button');
    b.textContent = 'استخدم ' + f.name;
    b.style.cssText = 'border:0;border-radius:9px;padding:6px 12px;cursor:pointer;font:inherit;background:#eef1f6';
    b.onclick = () => { S.fontFamily = f.name; RT.afterChange(true); toast('اتطبق ' + f.name); };
    row.appendChild(b);
    const d = document.createElement('button');
    d.textContent = 'احذف';
    d.style.cssText = 'border:0;border-radius:9px;padding:6px 12px;cursor:pointer;font:inherit;background:#ffe3e3;color:#c92a2a';
    d.onclick = () => {
      const rest = loadJSON(FONTS_KEY, []).filter((x) => x.name !== f.name);
      saveJSON(FONTS_KEY, rest);
      const i = FONTS.findIndex((x) => x.id === f.name);
      if (i >= 0) FONTS.splice(i, 1);
      const m = document.getElementById('f8Modal');
      if (m) m.remove();
      toast('اتحذف ' + f.name + ' (بعد إعادة التحميل)');
    };
    row.appendChild(d);
  });
  const add = document.createElement('button');
  add.textContent = '⬆ ارفع خط جديد';
  add.style.cssText = 'border:0;border-radius:9px;padding:6px 12px;cursor:pointer;font:inherit;background:#1f2430;color:#fff';
  add.onclick = () => { const m = document.getElementById('f8Modal'); if (m) m.remove(); uploadFont(); };
  row.appendChild(add);
  body.appendChild(row);
  modal('🔤 الخطوط', body);
}

/* ---------- ٢) تخصيص الاختصارات ---------- */
const DEFAULT_KEYS = { select: 'v', hand: 'h', pen: 'p', rect: 'r', ellipse: 'o', diamond: 'd', arrow: 'a', line: 'l', text: 't', table: 'b', checklist: 'c' };

function keysMap() {
  const saved = loadJSON(KEYS_KEY, null);
  return Object.assign({}, DEFAULT_KEYS, saved || {});
}

function applyKeysToTitles() {
  const map = keysMap();
  document.querySelectorAll('#tools [data-tool]').forEach((b) => {
    const id = b.dataset.tool;
    const k = map[id];
    if (!k) return;
    const t = b.getAttribute('title') || '';
    b.setAttribute('title', t.replace(/\([^)]*\)\s*$/, '(' + k + ')'));
  });
}

function wireKeys() {
  window.addEventListener('keydown', (e) => {
    if (RT.editing) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = String(e.key || '').toLowerCase();
    if (!key || key.length !== 1) return;
    const map = keysMap();
    const toolId = Object.keys(map).find((id) => String(map[id]).toLowerCase() === key);
    if (!toolId) return;
    const btn = document.querySelector('#tools [data-tool="' + toolId + '"]');
    if (!btn) return;
    e.preventDefault();
    btn.click();
  }, true);
}

function editKeys() {
  const map = keysMap();
  const body = document.createElement('div');
  const hint = document.createElement('p');
  hint.textContent = 'دوس على الخانة واكتب حرف واحد لكل أداة (Esc للإلغاء).';
  hint.style.cssText = 'margin:0 0 10px;color:#5c6270';
  body.appendChild(hint);
  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:1fr 90px;gap:8px;align-items:center';
  const inputs = {};
  Object.keys(map).forEach((id) => {
    const label = document.createElement('div');
    const btn = document.querySelector('#tools [data-tool="' + id + '"]');
    label.textContent = (btn && btn.getAttribute('aria-label')) || id;
    const inp = document.createElement('input');
    inp.value = map[id] || '';
    inp.maxLength = 1;
    inp.style.cssText = 'width:64px;text-align:center;border:1px solid #dfe3ea;border-radius:8px;padding:5px;font:inherit';
    inputs[id] = inp;
    grid.appendChild(label); grid.appendChild(inp);
  });
  body.appendChild(grid);
  const foot = document.createElement('div');
  foot.style.cssText = 'display:flex;gap:8px;margin-top:12px';
  const save = document.createElement('button');
  save.textContent = 'حفظ';
  save.style.cssText = 'border:0;border-radius:9px;padding:7px 14px;cursor:pointer;font:inherit;background:#1f2430;color:#fff';
  save.onclick = () => {
    const out = {};
    Object.keys(inputs).forEach((id) => {
      const v = String(inputs[id].value || '').trim().toLowerCase().slice(0, 1);
      if (v) out[id] = v;
    });
    if (!saveJSON(KEYS_KEY, out)) { toast('مقدرتش أحفظ الاختصارات'); return; }
    applyKeysToTitles();
    document.getElementById('f8Modal').remove();
    toast('اتحفظت الاختصارات');
  };
  const reset = document.createElement('button');
  reset.textContent = 'رجّع الافتراضي';
  reset.style.cssText = 'border:0;border-radius:9px;padding:7px 14px;cursor:pointer;font:inherit;background:#eef1f6';
  reset.onclick = () => { saveJSON(KEYS_KEY, {}); applyKeysToTitles(); document.getElementById('f8Modal').remove(); toast('رجعت الافتراضي'); };
  foot.appendChild(save); foot.appendChild(reset);
  body.appendChild(foot);
  modal('⌨ تخصيص الاختصارات', body);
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
  hydrateFonts();
  wireKeys();
  setTimeout(applyKeysToTitles, 800);
  menuAdd('🔤 ارفع خط مخصص', uploadFont);
  menuAdd('🔤 الخطوط', listFonts);
  menuAdd('⌨ تخصيص الاختصارات', editKeys);
  window.XMindFeatures8 = { uploadFont, listFonts, editKeys, keysMap, applyKeysToTitles };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
