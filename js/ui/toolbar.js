/* ui/toolbar.js — الشريط العلوي والتنبيهات */
import { RT } from '../runtime.js';
import { $, $$, S } from '../state.js';
import { setTool } from '../interact/pointer.js';
import { refreshProps } from './panels.js';

const STORE_KEY = 'xmind.board.v1';

RT.saveTimer = null;

RT.lastPropPush = 0;

RT.panelClosed = true;

let toastTimer = null;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
}

function hideHintSoon() {
  const h = $('#hint');
  if (h) { h.classList.add('hide'); }
}

const TOOLS = [
  { id: 'select', icon: 'pointer', ar: 'تحديد', en: 'Select', key: 'V' },
  { id: 'hand', icon: 'hand', ar: 'تحريك اللوحة', en: 'Pan', key: 'H' },
  { id: 'pen', icon: 'pen-line', ar: 'قلم حر', en: 'Pen', key: 'P' },
  { id: 'eraser', icon: 'eraser', ar: 'ممحاة', en: 'Eraser', key: 'E' },
  { sep: true },
  { id: 'rect', icon: 'square', ar: 'مستطيل', en: 'Rectangle', key: 'R' },
  { id: 'diamond', icon: 'diamond', ar: 'معين', en: 'Diamond', key: 'D' },
  { id: 'ellipse', icon: 'circle', ar: 'دائرة', en: 'Ellipse', key: 'O' },
  { sep: true },
  { id: 'arrow', icon: 'arrow-up-right', ar: 'سهم', en: 'Arrow', key: 'A' },
  { id: 'line', icon: 'minus', ar: 'خط', en: 'Line', key: 'L' },
  { sep: true },
  { id: 'text', icon: 'type', ar: 'كتابة حرة', en: 'Free text', key: 'T' },
  { id: 'table', icon: 'grid-2x2', ar: 'جدول', en: 'Table', key: 'B' },
  { id: 'checklist', icon: 'list-checks', ar: 'قائمة', en: 'Checklist', key: 'C' },
  { id: 'icon', icon: 'sparkles', ar: 'أيقونات', en: 'Icons', key: 'I' }
];

function svgIcon(name, cls) {
  const ic = ICONS[name];
  const inner = ic ? ic.svg : '<circle cx="12" cy="12" r="9"/>';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="${cls || ''}">${inner}</svg>`;
}

function buildToolbar() {
  const box = $('#tools');
  box.innerHTML = TOOLS.map((t) => {
    if (t.sep) return '<span class="tool-sep"></span>';
    return `<button class="tool-btn" data-tool="${t.id}" aria-label="${t.ar} / ${t.en}" aria-pressed="false" title="${t.ar} / ${t.en} (${t.key})">${svgIcon(t.icon)}</button>`;
  }).join('');
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tool]');
    if (b) setTool(b.dataset.tool);
  });
  $('#undoBtn').innerHTML = svgIcon('undo-2');
  $('#undoBtn').setAttribute('aria-label', 'تراجع / Undo');
  $('#redoBtn').setAttribute('aria-label', 'إعادة / Redo');
  $('#menuBtn').setAttribute('aria-label', 'القائمة / Menu');
  $('#startBtn').setAttribute('aria-label', 'شاشة البداية / Start screen');
  $('#styleBtn').setAttribute('aria-label', 'الأنماط / Styles');
  $('#fitBtn').setAttribute('aria-label', 'ملاءمة الشاشة / Fit to screen');
  $('#redoBtn').innerHTML = svgIcon('redo-2');
  $('#menuBtn').innerHTML = svgIcon('sliders-horizontal');
  $('#startBtn').innerHTML = svgIcon('compass');
  $('#styleBtn').innerHTML = svgIcon('droplet');
  $('#fitBtn').innerHTML = svgIcon('frame');
  $$('.modal .icon-btn[data-close]').forEach((b) => (b.innerHTML = svgIcon('x')));
  updateToolButtons();
}

function updateToolButtons() {
  $$('#tools [data-tool]').forEach((b) => b.classList.toggle('active', b.dataset.tool === S.tool));
  $$('#tools [data-tool]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === S.tool ? 'true' : 'false'));
}

let propsQueued = false;

function refreshPropsSoon() {
  if (propsQueued) return;
  propsQueued = true;
  requestAnimationFrame(() => { propsQueued = false; refreshProps(); });
}

export { STORE_KEY, TOOLS, buildToolbar, hideHintSoon, propsQueued, refreshPropsSoon, svgIcon, toast, toastTimer, updateToolButtons };
