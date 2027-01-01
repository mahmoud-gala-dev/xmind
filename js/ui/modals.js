/* ui/modals.js — النوافذ: الأيقونات، الصور، الخلفيات */
import { RT } from '../runtime.js';
import { $, $$, BG_PRESETS, S } from '../state.js';
import { History } from '../history.js';
import { screenToWorld } from '../geometry.js';
import { bump, makeIcon, makeImage } from '../elements.js';
import { VH, VW, isDark } from '../render/canvas.js';
import { setTool } from '../interact/pointer.js';
import { svgIcon, toast } from './toolbar.js';

function openModal(id) { $(id).hidden = false; }

function closeModals() { $$('.modal').forEach((m) => (m.hidden = true)); }

function openIconModal() {
  buildIconGrid('');
  openModal('#iconModal');
}

let iconCat = 'all';

function buildIconGrid(q) {
  const grid = $('#iconGrid');
  const cats = $('#iconCats');
  if (!cats.dataset.built) {
    cats.dataset.built = '1';
    cats.innerHTML = `<button class="chip sel" data-cat="all">الكل / All</button>` +
      ICON_CATS.map((c) => `<button class="chip" data-cat="${c.id}">${c.label}</button>`).join('');
    cats.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      iconCat = b.dataset.cat;
      $$('#iconCats .chip').forEach((c) => c.classList.toggle('sel', c === b));
      buildIconGrid($('#iconSearch').value);
    });
  }
  const query = (q || '').toLowerCase().trim();
  const names = Object.keys(ICONS).filter((n) => {
    if (iconCat !== 'all' && ICONS[n].cat !== iconCat) return false;
    if (query && !n.includes(query)) return false;
    return true;
  });
  grid.innerHTML = names.map((n) => `<button class="icon-cell" data-icon="${n}" title="${n}">${svgIcon(n)}</button>`).join('') ||
    '<p class="muted" style="grid-column:1/-1;text-align:center">لا نتائج / No icons</p>';
  $('#iconCount').textContent = names.length + ' أيقونة / icons';
}

function insertIcon(name) {
  const c = window.CTX_INSERT_POINT || screenToWorld(VW / 2, VH / 2);
  window.CTX_INSERT_POINT = null;
  const size = 110;
  const el = makeIcon(name, c.x - size / 2, c.y - size / 2, size);
  el.stroke = S.ink;
  S.elements.push(el);
  S.selection = [el.id];
  History.push();
  closeModals();
  setTool('select');
  RT.afterChange(true);
}

function insertImageFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 460;
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      const c = window.CTX_INSERT_POINT || screenToWorld(VW / 2, VH / 2);
      window.CTX_INSERT_POINT = null;
      const el = makeImage(reader.result, c.x - w / 2, c.y - h / 2, w, h);
      S.elements.push(el);
      S.selection = [el.id];
      History.push();
      closeModals();
      RT.afterChange(true);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function buildBgGrid() {
  const grid = $('#bgGrid');
  grid.innerHTML = BG_PRESETS.map((b) => {
    const prev = bgPreviewStyle(b);
    return `<button class="bg-sw ${S.bg === b.id && !S.bgColor ? 'sel' : ''}" data-bg="${b.id}" title="${b.ar}">
      <span class="prev" style="${prev}"></span><span class="nm">${b.ar}</span></button>`;
  }).join('');
}

function bgPreviewStyle(b) {
  let s = `background-color:${b.color};`;
  if (b.grid === 'grid') s += 'background-image:linear-gradient(rgba(0,0,0,.14) 1px, transparent 1px),linear-gradient(90deg, rgba(0,0,0,.14) 1px, transparent 1px);background-size:10px 10px;';
  if (b.grid === 'dots') s += 'background-image:radial-gradient(rgba(0,0,0,.22) 1px, transparent 1px);background-size:9px 9px;';
  if (b.grid === 'ruled') s += 'background-image:linear-gradient(rgba(60,90,140,.35) 1px, transparent 1px);background-size:100% 12px;';
  if (b.grid === 'grid' && b.color === '#12315c') s += 'background-image:linear-gradient(rgba(255,255,255,.2) 1px, transparent 1px),linear-gradient(90deg, rgba(255,255,255,.2) 1px, transparent 1px);';
  return s;
}

function isGrayish(hex) {
  if (!hex || hex[0] !== '#' || hex.length < 7) return false;
  const n = parseInt(hex.slice(1, 7), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return Math.max(r, g, b) - Math.min(r, g, b) < 30;
}

function setBackground(id) {
  History.push();
  const old = BG_PRESETS.find((b) => b.id === S.bg) || BG_PRESETS[0];
  const next = BG_PRESETS.find((x) => x.id === id) || BG_PRESETS[0];
  const oldDark = isDark(S.bgColor || old.color);
  const newDark = isDark(next.color);
  if (oldDark !== newDark) {
    for (const el of S.elements) {
      if (isGrayish(el.stroke)) { el.stroke = newDark ? '#f6f5ee' : '#1f2430'; bump(el); }
    }
  }
  S.bg = id;
  S.bgColor = null;
  if (next.ink) S.ink = next.ink;
  buildBgGrid();
  RT.afterChange(true);
}

function setBgImage(file) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 1600;
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      History.push();
      S.bgImage = c.toDataURL('image/jpeg', 0.82);
      RT.afterChange(true);
      toast('تم تغيير الخلفية / Background set');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

export { bgPreviewStyle, buildBgGrid, buildIconGrid, closeModals, iconCat, insertIcon, insertImageFile, isGrayish, openIconModal, openModal, setBackground, setBgImage };
