/* features-7.js — الدفعة ٧: مجلدات متداخلة في المشاريع */
import { RT } from './runtime.js';
import { toast } from './ui/toolbar.js';

const PROJECTS_KEY = 'xmind.projects.v1';

function readProjects() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROJECTS_KEY) || 'null');
    if (raw && Array.isArray(raw.items)) return raw;
  } catch (e) { /* ignore */ }
  return { items: [], activeId: null };
}

function writeProjects(data) {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    toast('مقدرتش أحفظ المجلد — المساحة اتملّت');
    return false;
  }
}

function activeId() {
  const d = readProjects();
  return d.activeId || (d.items[0] && d.items[0].id) || null;
}

function setFolder(path) {
  const d = readProjects();
  const id = activeId();
  const p = d.items.find((x) => x.id === id);
  if (!p) { toast('مفيش لوحة مفتوحة'); return false; }
  p.folder = String(path || '').trim();
  if (!writeProjects(d)) return false;
  return true;
}

function promptFolder() {
  const d = readProjects();
  const p = d.items.find((x) => x.id === activeId());
  const cur = (p && p.folder) || '';
  const v = window.prompt('مجلد اللوحة (اكتب مسار متداخل بشرطة مائلة، فاضي = بدون مجلد):', cur);
  if (v === null) return;
  if (setFolder(v)) toast(v ? 'اتنقلت لمجلد ' + v : 'اتشال المجلد');
}

function tree() {
  const d = readProjects();
  const root = { name: '', children: new Map(), boards: [] };
  d.items.forEach((p) => {
    const parts = String(p.folder || '').split('/').map((x) => x.trim()).filter(Boolean);
    let node = root;
    parts.forEach((part) => {
      if (!node.children.has(part)) node.children.set(part, { name: part, children: new Map(), boards: [] });
      node = node.children.get(part);
    });
    node.boards.push(p);
  });
  return root;
}

function renderNode(node, depth, host) {
  const pad = 10 + depth * 16;
  node.boards.forEach((p) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;align-items:center;padding:6px 6px;border-bottom:1px solid #eef1f6;padding-right:' + pad + 'px';
    const s = document.createElement('span');
    s.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    s.textContent = '📄 ' + (p.name || 'لوحة') + (p.id === readProjects().activeId ? ' •' : '');
    const open = document.createElement('button');
    open.textContent = 'افتح';
    open.style.cssText = 'border:0;border-radius:8px;padding:5px 10px;cursor:pointer;font:inherit;background:#1f2430;color:#fff';
    open.onclick = () => {
      try { if (typeof window.openProject === 'function') window.openProject(p.id); } catch (e) { toast('تعذر فتح اللوحة'); }
      const m = document.getElementById('f7Modal');
      if (m) m.remove();
    };
    row.appendChild(s); row.appendChild(open);
    host.appendChild(row);
  });
  node.children.forEach((child) => {
    const head = document.createElement('div');
    head.style.cssText = 'margin-top:8px;font-weight:700;padding-right:' + pad + 'px;color:#2f3a4d';
    head.textContent = '📁 ' + child.name;
    host.appendChild(head);
    renderNode(child, depth + 1, host);
  });
}

function openFolders() {
  const old = document.getElementById('f7Modal');
  if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.id = 'f7Modal';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(15,20,35,.45);display:flex;align-items:center;justify-content:center';
  const card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:16px;padding:16px;width:min(680px,94vw);max-height:82vh;overflow:auto;box-shadow:0 24px 60px rgba(10,15,30,.35);direction:rtl;font:14px/1.6 Cairo,system-ui,sans-serif';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px';
  const h = document.createElement('h3');
  h.textContent = '📁 مجلدات اللوحات';
  h.style.cssText = 'margin:0;font:700 16px Cairo,system-ui';
  const x = document.createElement('button');
  x.textContent = '✕';
  x.style.cssText = 'border:0;background:#eef1f6;border-radius:8px;width:30px;height:30px;cursor:pointer';
  x.onclick = () => wrap.remove();
  head.appendChild(h); head.appendChild(x);
  card.appendChild(head);
  const body = document.createElement('div');
  const root = tree();
  if (!root.boards.length && !root.children.size) {
    const p = document.createElement('p');
    p.textContent = 'مفيش لوحات لسه';
    body.appendChild(p);
  }
  renderNode(root, 0, body);
  card.appendChild(body);
  const foot = document.createElement('div');
  foot.style.cssText = 'margin-top:12px;display:flex;gap:8px';
  const add = document.createElement('button');
  add.textContent = '📁 مجلد للوحة الحالية…';
  add.style.cssText = 'border:0;border-radius:9px;padding:7px 12px;cursor:pointer;font:inherit;background:#1f2430;color:#fff';
  add.onclick = () => { wrap.remove(); promptFolder(); };
  foot.appendChild(add);
  card.appendChild(foot);
  wrap.appendChild(card);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  document.body.appendChild(wrap);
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
  menuAdd('📁 مجلدات اللوحات (متداخلة)', openFolders);
  menuAdd('📁 مجلد للوحة الحالية…', promptFolder);
  window.XMindFeatures7 = { openFolders, promptFolder, setFolder, tree };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
