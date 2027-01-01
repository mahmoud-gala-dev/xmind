/* features-5.js — الدفعة ٥: تصدير SVG · صفحة HTML مستقلة · خريطة مصغرة · مكتبة برومبتات ·
   حزمة سياق للفرع · فحص تكرار · حفظ نسخة على الجهاز */
import { RT } from './runtime.js';
import { S, clamp } from './state.js';
import { History } from './history.js';
import { boundsOf, screenToWorld, worldToScreen } from './geometry.js';
import { VH, VW } from './render/canvas.js';
import { toast } from './ui/toolbar.js';
import { childrenOf, elText, elVisible, rootNodes } from './brainstorm/core.js';

const PROMPTS_KEY = 'xmind.prompts.v1';

function download(text, name, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function modal(title, bodyEl) {
  const old = document.getElementById('f5Modal');
  if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.id = 'f5Modal';
  wrap.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(15,20,35,.45);display:flex;align-items:center;justify-content:center';
  const card = document.createElement('div');
  card.style.cssText = 'background:#fff;border-radius:16px;padding:16px;width:min(720px,94vw);max-height:82vh;overflow:auto;box-shadow:0 24px 60px rgba(10,15,30,.35);direction:rtl;font:14px/1.6 Cairo,system-ui,sans-serif';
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

function btn(label, fn, dark) {
  const b = document.createElement('button');
  b.textContent = label;
  b.style.cssText = 'border:0;border-radius:9px;padding:7px 12px;cursor:pointer;font:inherit;background:' + (dark ? '#1f2430' : '#eef1f6') + ';color:' + (dark ? '#fff' : '#1f2430');
  b.onclick = fn;
  return b;
}

/* ---------- ١) تصدير SVG ---------- */
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function elToSvg(el) {
  const stroke = el.stroke || '#1f2430';
  const sw = el.strokeWidth || 2;
  const fill = el.fill && el.fill !== 'transparent' ? el.fill : 'none';
  const rot = el.angle ? ' transform="rotate(' + (el.angle * 180 / Math.PI).toFixed(2) + ' ' + (el.x + el.w / 2) + ' ' + (el.y + el.h / 2) + ')"' : '';
  const common = ' stroke="' + stroke + '" stroke-width="' + sw + '" opacity="' + (el.opacity == null ? 1 : el.opacity) + '"' + rot;
  const txt = elText(el);
  switch (el.type) {
    case 'rect':
      return '<rect x="' + el.x + '" y="' + el.y + '" width="' + el.w + '" height="' + el.h + '" fill="' + fill + '"' + common + '/>' + textSvg(el, txt);
    case 'ellipse':
      return '<ellipse cx="' + (el.x + el.w / 2) + '" cy="' + (el.y + el.h / 2) + '" rx="' + (el.w / 2) + '" ry="' + (el.h / 2) + '" fill="' + fill + '"' + common + '/>' + textSvg(el, txt);
    case 'diamond': {
      const pts = [[el.x + el.w / 2, el.y], [el.x + el.w, el.y + el.h / 2], [el.x + el.w / 2, el.y + el.h], [el.x, el.y + el.h / 2]].map((p) => p[0] + ',' + p[1]).join(' ');
      return '<polygon points="' + pts + '" fill="' + fill + '"' + common + '/>' + textSvg(el, txt);
    }
    case 'line': case 'arrow': {
      const p = (el.points || []).map((q) => q.x + ',' + q.y).join(' ');
      let out = '<polyline points="' + p + '" fill="none"' + common + (el.dash ? ' stroke-dasharray="' + (el.dash === 'dot' ? '2 6' : '10 8') + '"' : '') + '/>';
      if (el.type === 'arrow' && el.points && el.points.length > 1) {
        const a = el.points[el.points.length - 2], b = el.points[el.points.length - 1];
        const ang = Math.atan2(b.y - a.y, b.x - a.x), len = Math.max(13, sw * 7), sp = 0.42;
        out += '<polyline points="' + [b.x - len * Math.cos(ang - sp), b.y - len * Math.sin(ang - sp)].join(',') + ' ' + b.x + ',' + b.y + ' ' + [b.x - len * Math.cos(ang + sp), b.y - len * Math.sin(ang + sp)].join(',') + '" fill="none"' + common + '/>';
      }
      return out;
    }
    case 'text':
      return textSvg(el, el.text || '');
    case 'table': {
      let out = '<rect x="' + el.x + '" y="' + el.y + '" width="' + el.w + '" height="' + el.h + '" fill="none"' + common + '/>';
      let x = el.x;
      for (let i = 0; i < el.cols; i++) { x += el.colW[i]; if (i < el.cols - 1) out += '<line x1="' + x + '" y1="' + el.y + '" x2="' + x + '" y2="' + (el.y + el.h) + '"' + common + '/>'; }
      let y = el.y;
      for (let j = 0; j < el.rows; j++) { y += el.rowH[j]; if (j < el.rows - 1) out += '<line x1="' + el.x + '" y1="' + y + '" x2="' + (el.x + el.w) + '" y2="' + y + '"' + common + '/>'; }
      let cy = el.y;
      for (let r = 0; r < el.rows; r++) {
        let cx = el.x;
        for (let c = 0; c < el.cols; c++) {
          const cell = (el.cells[r] || [])[c] || '';
          if (cell) out += '<text x="' + (cx + el.colW[c] / 2) + '" y="' + (cy + el.rowH[r] / 2) + '" font-size="' + Math.round((el.fontSize || 16) * 0.72) + '" font-family="Cairo, sans-serif" fill="' + stroke + '" text-anchor="middle" dominant-baseline="middle">' + esc(cell) + '</text>';
          cx += el.colW[c];
        }
        cy += el.rowH[r];
      }
      return out;
    }
    case 'image':
      return el.src ? '<image x="' + el.x + '" y="' + el.y + '" width="' + el.w + '" height="' + el.h + '" href="' + esc(el.src) + '"' + rot + '/>' : '';
    case 'checklist': {
      let out = '';
      let y = el.y + 18;
      (el.items || []).forEach((it) => {
        out += '<text x="' + (el.x + 6) + '" y="' + y + '" font-size="' + Math.round((el.fontSize || 16) * 0.8) + '" font-family="Cairo, sans-serif" fill="' + stroke + '">' + esc((it.checked ? '☑ ' : '☐ ') + it.text) + '</text>';
        y += (el.fontSize || 16) * 1.5;
      });
      return out;
    }
    default:
      return txt ? textSvg(el, txt) : '';
  }
}

function textSvg(el, txt) {
  if (!txt) return '';
  const size = el.fontSize || 24;
  const lines = String(txt).split('\n');
  const cx = el.x + el.w / 2;
  const startY = el.y + el.h / 2 - ((lines.length - 1) * size * 1.25) / 2;
  return lines.map((line, i) => '<text x="' + cx + '" y="' + (startY + i * size * 1.25) + '" font-size="' + size + '" font-family="' + esc(el.fontFamily || 'Cairo') + ', Caveat, sans-serif" fill="' + (el.stroke || '#1f2430') + '" text-anchor="middle" dominant-baseline="middle">' + esc(line) + '</text>').join('');
}

function exportSVG() {
  const list = S.elements.filter(elVisible);
  if (!list.length) { toast('مفيش عناصر للتصدير'); return; }
  const b = boundsOf(list);
  const pad = 40;
  const w = Math.max(200, b.w + pad * 2), h = Math.max(150, b.h + pad * 2);
  const bg = (S.bgColor || '#fbf9f4');
  const body = list.map(elToSvg).join('\n');
  const svg = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.round(w) + '" height="' + Math.round(h) + '" viewBox="' + (b.x - pad) + ' ' + (b.y - pad) + ' ' + Math.round(w) + ' ' + Math.round(h) + '">\n<rect x="' + (b.x - pad) + '" y="' + (b.y - pad) + '" width="' + Math.round(w) + '" height="' + Math.round(h) + '" fill="' + bg + '"/>\n' + body + '\n</svg>\n';
  download(svg, 'xmind-board.svg', 'image/svg+xml;charset=utf-8');
  toast('اتصدّر SVG');
}

/* ---------- ٢) صفحة HTML مستقلة ---------- */
function exportStandalone() {
  const list = S.elements.filter(elVisible);
  if (!list.length) { toast('مفيش عناصر للتصدير'); return; }
  const b = boundsOf(list);
  const pad = 60;
  const w = Math.max(320, b.w + pad * 2), h = Math.max(240, b.h + pad * 2);
  const body = list.map(elToSvg).join('\n');
  const html = '<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<title>XMind — لوحة</title>\n<style>body{margin:0;background:#f4f2ec;font-family:Cairo,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh}svg{max-width:96vw;height:auto;background:#fff;border-radius:14px;box-shadow:0 18px 50px rgba(20,30,60,.16)}</style></head>\n<body>\n<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.round(w) + '" height="' + Math.round(h) + '" viewBox="' + (b.x - pad) + ' ' + (b.y - pad) + ' ' + Math.round(w) + ' ' + Math.round(h) + '">\n<rect x="' + (b.x - pad) + '" y="' + (b.y - pad) + '" width="' + Math.round(w) + '" height="' + Math.round(h) + '" fill="' + (S.bgColor || '#fbf9f4') + '"/>\n' + body + '\n</svg>\n</body></html>\n';
  download(html, 'xmind-board.html', 'text/html;charset=utf-8');
  toast('اتصدّرت صفحة HTML مستقلة');
}

/* ---------- ٣) خريطة مصغرة ---------- */
let mini = null, miniTimer = null;

function buildMini() {
  if (mini) return mini;
  const box = document.createElement('div');
  box.id = 'miniMap';
  box.style.cssText = 'position:fixed;right:12px;bottom:88px;z-index:52;background:#fff;border:1px solid #e3e6ec;border-radius:10px;box-shadow:0 6px 18px rgba(20,30,60,.14);padding:4px;cursor:pointer;display:none';
  const c = document.createElement('canvas');
  c.width = 176; c.height = 120;
  c.style.cssText = 'width:176px;height:120px;display:block;border-radius:7px';
  box.appendChild(c);
  box.addEventListener('click', (e) => {
    const r = c.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    const b = miniBounds();
    const wx = b.x + fx * b.w, wy = b.y + fy * b.h;
    S.camera.x = VW / 2 - wx * S.camera.zoom;
    S.camera.y = VH / 2 - wy * S.camera.zoom;
    RT.afterChange(false);
  });
  document.body.appendChild(box);
  mini = { box: box, c: c };
  return mini;
}

function miniBounds() {
  const list = S.elements.filter(elVisible);
  const b = list.length ? boundsOf(list) : { x: -400, y: -300, w: 800, h: 600 };
  const vx = screenToWorld(0, 0), vx2 = screenToWorld(VW, VH);
  const x1 = Math.min(b.x, vx.x), y1 = Math.min(b.y, vx.y);
  const x2 = Math.max(b.x + b.w, vx2.x), y2 = Math.max(b.y + b.h, vx2.y);
  return { x: x1 - 40, y: y1 - 40, w: (x2 - x1) + 80, h: (y2 - y1) + 80 };
}

function drawMini() {
  const m = buildMini();
  const list = S.elements.filter(elVisible);
  if (!list.length) { m.box.style.display = 'none'; return; }
  m.box.style.display = 'block';
  const ctx = m.c.getContext('2d');
  const W = m.c.width, H = m.c.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fbf9f4';
  ctx.fillRect(0, 0, W, H);
  const b = miniBounds();
  const z = Math.min(W / b.w, H / b.h);
  const ox = (W - b.w * z) / 2, oy = (H - b.h * z) / 2;
  const tx = (x) => ox + (x - b.x) * z, ty = (y) => oy + (y - b.y) * z;
  ctx.strokeStyle = '#c9d1de';
  ctx.lineWidth = 1;
  list.forEach((el) => {
    if (el.type === 'line' || el.type === 'arrow') {
      const p = el.points || [];
      if (p.length > 1) {
        ctx.beginPath();
        ctx.moveTo(tx(p[0].x), ty(p[0].y));
        for (let i = 1; i < p.length; i++) ctx.lineTo(tx(p[i].x), ty(p[i].y));
        ctx.stroke();
      }
      return;
    }
    ctx.fillStyle = el.fill && el.fill !== 'transparent' ? el.fill : '#dfe5ee';
    ctx.fillRect(tx(el.x), ty(el.y), Math.max(1, el.w * z), Math.max(1, el.h * z));
  });
  const v1 = screenToWorld(0, 0), v2 = screenToWorld(VW, VH);
  ctx.strokeStyle = '#2f6feb';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(tx(v1.x), ty(v1.y), (v2.x - v1.x) * z, (v2.y - v1.y) * z);
}

function startMini() {
  buildMini();
  if (miniTimer) return;
  miniTimer = setInterval(drawMini, 700);
  window.addEventListener('pointerup', () => setTimeout(drawMini, 60), true);
  window.addEventListener('keyup', () => setTimeout(drawMini, 60));
  drawMini();
}

/* ---------- ٤) مكتبة برومبتات ---------- */
function promptList() {
  try { return JSON.parse(localStorage.getItem(PROMPTS_KEY) || '[]'); } catch (e) { return []; }
}
function savePromptList(l) { try { localStorage.setItem(PROMPTS_KEY, JSON.stringify(l)); } catch (e) { /* ignore */ } }

function openPrompts() {
  const body = document.createElement('div');
  const ta = document.createElement('textarea');
  ta.placeholder = 'اكتب برومبت جديد…';
  ta.style.cssText = 'width:100%;height:70px;border:1px solid #dfe3ea;border-radius:10px;padding:8px;font:13px/1.5 Cairo,system-ui;direction:rtl;resize:vertical';
  const add = btn('أضف', () => {
    const v = ta.value.trim();
    if (!v) return;
    const l = promptList();
    l.unshift({ text: v, at: Date.now() });
    savePromptList(l);
    ta.value = '';
    render();
  }, true);
  body.appendChild(ta);
  body.appendChild(add);
  const list = document.createElement('div');
  list.style.cssText = 'margin-top:12px';
  body.appendChild(list);
  function render() {
    list.innerHTML = '';
    const l = promptList();
    if (!l.length) { const p = document.createElement('p'); p.textContent = 'مفيش برومبتات محفوظة'; list.appendChild(p); }
    l.forEach((row, i) => {
      const line = document.createElement('div');
      line.style.cssText = 'display:flex;gap:8px;align-items:center;padding:8px 4px;border-bottom:1px solid #eef1f6';
      const s = document.createElement('span');
      s.style.cssText = 'flex:1;min-width:0;white-space:pre-wrap';
      s.textContent = row.text.slice(0, 160);
      line.appendChild(s);
      line.appendChild(btn('أضف كعقدة', () => {
        if (window.XMindFeatures && window.XMindFeatures.pasteTextAsNodes) window.XMindFeatures.pasteTextAsNodes(row.text);
        document.getElementById('f5Modal').remove();
      }, true));
      line.appendChild(btn('حذف', () => { const l2 = promptList(); l2.splice(i, 1); savePromptList(l2); render(); }));
      list.appendChild(line);
    });
  }
  render();
  modal('📚 مكتبة البرومبتات', body);
}

/* ---------- ٥) حزمة سياق للفرع ---------- */
function contextPack() {
  const sel = S.selection.map((id) => S.elements.find((e) => e.id === id)).filter(Boolean);
  const roots = sel.length ? sel : rootNodes();
  if (!roots.length) { toast('اختار عقدة الأول'); return; }
  const lines = [];
  const walk = (el, d, guard) => {
    if (!el || guard > 20) return;
    lines.push('  '.repeat(d) + '- ' + String(elText(el) || '').replace(/\n/g, ' '));
    childrenOf(el.id).forEach((c) => walk(c, d + 1, guard + 1));
  };
  roots.forEach((r) => walk(r, 0, 0));
  const text = lines.join('\n');
  const copy = (navigator.clipboard && navigator.clipboard.writeText) ? navigator.clipboard.writeText(text) : Promise.reject(new Error('no clipboard'));
  copy.then(() => toast('اتنسخت حزمة السياق (' + lines.length + ' سطر)')).catch(() => download(text, 'xmind-context.md', 'text/markdown;charset=utf-8'));
}

/* ---------- ٦) فحص تكرار وتناقض ---------- */
function normText(t) {
  return String(t || '').toLowerCase().replace(/[ًٌٍَُِّْ.,،؛;:!?؟\-_/\\()[\]{}"'«»]/g, ' ').replace(/\s+/g, ' ').trim();
}

function checkDuplicates() {
  const nodes = S.elements.filter((e) => elVisible(e) && elText(e));
  const map = new Map();
  nodes.forEach((el) => {
    const k = normText(elText(el));
    if (!k) return;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(el);
  });
  const dups = Array.from(map.values()).filter((g) => g.length > 1);
  const near = [];
  const keys = Array.from(map.keys());
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const a = keys[i], b = keys[j];
      if (a.length < 6 || b.length < 6) continue;
      if (a.indexOf(b) >= 0 || b.indexOf(a) >= 0) near.push([a, b]);
    }
  }
  const body = document.createElement('div');
  const h1 = document.createElement('h4');
  h1.textContent = 'مكرر حرفيًا: ' + dups.length;
  h1.style.cssText = 'margin:6px 0';
  body.appendChild(h1);
  dups.slice(0, 20).forEach((g) => {
    const line = document.createElement('div');
    line.style.cssText = 'display:flex;gap:8px;align-items:center;padding:6px 4px;border-bottom:1px solid #eef1f6';
    const s = document.createElement('span');
    s.style.cssText = 'flex:1';
    s.textContent = '×' + g.length + ' — ' + elText(g[0]).slice(0, 70);
    line.appendChild(s);
    line.appendChild(btn('حددهم', () => {
      S.selection = g.map((e) => e.id);
      RT.afterChange(true);
      document.getElementById('f5Modal').remove();
    }));
    body.appendChild(line);
  });
  const h2 = document.createElement('h4');
  h2.textContent = 'متشابه (احتمال تناقض): ' + near.length;
  h2.style.cssText = 'margin:14px 0 6px';
  body.appendChild(h2);
  near.slice(0, 15).forEach((pair) => {
    const line = document.createElement('div');
    line.style.cssText = 'padding:6px 4px;border-bottom:1px solid #eef1f6;font-size:13px';
    line.textContent = '«' + pair[0].slice(0, 50) + '» ↔ «' + pair[1].slice(0, 50) + '»';
    body.appendChild(line);
  });
  modal('🔍 فحص التكرار والتناقض', body);
}

/* ---------- ٧) حفظ نسخة على الجهاز ---------- */
async function saveToDevice() {
  const data = JSON.stringify({ v: 1, app: 'xmind', savedAt: new Date().toISOString(), bg: S.bg, bgColor: S.bgColor, elements: S.elements.map((e) => { const o = {}; for (const k in e) if (!k.startsWith('_')) o[k] = e[k]; return o; }) }, null, 1);
  try {
    if (window.showSaveFilePicker) {
      const handle = await window.showSaveFilePicker({ suggestedName: 'xmind-board.json', types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }] });
      const w = await handle.createWritable();
      await w.write(data);
      await w.close();
      toast('اتحفظ على الجهاز');
      return;
    }
  } catch (e) { /* fall through */ }
  download(data, 'xmind-board.json', 'application/json');
  toast('اتنزّل ملف اللوحة');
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
  menuAdd('⬇ تصدير SVG', exportSVG);
  menuAdd('🌐 صفحة HTML مستقلة', exportStandalone);
  menuAdd('🗺 خريطة مصغرة (تشغيل/إيقاف)', () => {
    const m = document.getElementById('miniMap');
    if (m) { m.remove(); mini = null; clearInterval(miniTimer); miniTimer = null; toast('اتقفلت الخريطة'); return; }
    startMini(); toast('اتفتحت الخريطة المصغرة');
  });
  menuAdd('📚 مكتبة البرومبتات', openPrompts);
  menuAdd('📦 حزمة سياق للفرع', contextPack);
  menuAdd('🔍 فحص التكرار', checkDuplicates);
  menuAdd('💾 حفظ نسخة على الجهاز', saveToDevice);
  window.XMindFeatures5 = { exportSVG, exportStandalone, startMini, openPrompts, contextPack, checkDuplicates, saveToDevice, elToSvg };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
