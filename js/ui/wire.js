/* ui/wire.js — ربط أزرار الواجهة */
import { RT } from '../runtime.js';
import { $, $$, S } from '../state.js';
import { History } from '../history.js';
import { VH, VW, requestRender, resizeCanvas } from '../render/canvas.js';
import { zoomAt } from '../interact/pointer.js';
import { buildToolbar, toast } from './toolbar.js';
import { onPanelClick, onPanelInput, refreshProps } from './panels.js';
import { buildBgGrid, buildIconGrid, closeModals, insertIcon, insertImageFile, openModal, setBackground, setBgImage } from './modals.js';
import { exportJSON } from '../storage.js';
import { fitToScreen } from './zoom.js';
import { demoBoard } from '../demo.js';
import { buildTemplate, hideStart, showStart } from '../templates.js';
import { closePalette, insertShape } from '../actions.js';
import { wireExtras } from '../import/prompt.js';
import { handleJsonFile } from '../projects/store.js';
import { exportPNG } from '../export/png.js';

function wireUI() {
  buildToolbar();
  buildBgGrid();
  refreshProps();

  $('#props').addEventListener('click', onPanelClick);
  $('#props').addEventListener('input', onPanelInput);
  $('#props').addEventListener('change', onPanelInput);

  $('#styleBtn').addEventListener('click', () => { RT.panelClosed = !RT.panelClosed; refreshProps(); });
  $('#undoBtn').addEventListener('click', () => History.doUndo());
  $('#redoBtn').addEventListener('click', () => History.doRedo());
  $('#menuBtn').addEventListener('click', () => { buildBgGrid(); openModal('#menuModal'); });
  $('#zoomIn').addEventListener('click', () => zoomAt(VW / 2, VH / 2, 1.2));
  $('#zoomOut').addEventListener('click', () => zoomAt(VW / 2, VH / 2, 1 / 1.2));
  wireExtras();
  $('#fitBtn').addEventListener('click', fitToScreen);

  $('#startScreen').addEventListener('click', (e) => {
    const b = e.target.closest('[data-start]');
    if (b) RT.startAction(b.dataset.start);
  });
  $('#startTpls').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tpl]');
    if (b) buildTemplate(b.dataset.tpl);
  });
  $('#shapePalette').addEventListener('click', (e) => {
    if (e.target === $('#shapePalette') || e.target.closest('[data-pclose]')) { closePalette(); return; }
    const b = e.target.closest('[data-shape]');
    if (b) insertShape(b.dataset.shape);
  });
  $('#startBtn').addEventListener('click', () => showStart());
  $('.brand').addEventListener('click', () => showStart());
  $('#menuStart').addEventListener('click', () => { closeModals(); showStart(); });

  $$('.modal').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target === m) closeModals(); });
    const btn = m.querySelector('[data-close]');
    if (btn) btn.addEventListener('click', closeModals);
  });

  $('#iconSearch').addEventListener('input', (e) => buildIconGrid(e.target.value));
  $('#iconGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-icon]');
    if (b) insertIcon(b.dataset.icon);
  });
  $('#customSvgBtn').addEventListener('click', () => { $('#iconModal').hidden = true; openModal('#svgModal'); });
  $('#svgAdd').addEventListener('click', () => {
    const raw = $('#svgInput').value.trim();
    if (!raw) return;
    const m = raw.match(/<svg[^>]*>([\s\S]*)<\/svg>/i);
    const inner = m ? m[1] : raw;
    const name = 'custom-' + Date.now();
    ICONS[name] = { cat: 'custom', svg: inner };
    $('#svgInput').value = '';
    insertIcon(name);
  });
  $('#imageBtn').addEventListener('click', () => $('#imageInput').click());
  $('#imageInput').addEventListener('change', (e) => { if (e.target.files[0]) insertImageFile(e.target.files[0]); e.target.value = ''; });

  $('#bgGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bg]');
    if (b) { setBackground(b.dataset.bg); toast('تم تغيير الخلفية / Background changed'); }
  });
  let bgColorPushed = false;
  $('#bgColor').addEventListener('focus', () => { bgColorPushed = false; });
  $('#bgColor').addEventListener('input', (e) => {
    /* نسخة التراجع بتتاخد قبل أول تغيير، مش بعده، عشان ضغطة تراجع واحدة ترجّع اللون القديم */
    if (!bgColorPushed) { History.push(); bgColorPushed = true; }
    S.bgColor = e.target.value;
    requestRender();
  });
  $('#bgColor').addEventListener('change', () => { bgColorPushed = false; RT.afterChange(true); });
  $('#bgImageBtn').addEventListener('click', () => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => { if (inp.files[0]) setBgImage(inp.files[0]); };
    inp.click();
  });

  $('#exportPng').addEventListener('click', exportPNG);
  $('#exportJson').addEventListener('click', exportJSON);
  $('#importJson').addEventListener('click', () => $('#fileInput').click());
  $('#fileInput').addEventListener('change', (e) => { if (e.target.files[0]) { handleJsonFile(e.target.files[0]); hideStart(); } e.target.value = ''; });
  $('#demoBtn').addEventListener('click', () => { demoBoard(); closeModals(); toast('لوحة تجريبية / Demo board'); });
  $('#clearBtn').addEventListener('click', () => {
    History.push();
    S.elements = []; S.selection = []; S.bgImage = null;
    RT.afterChange(true); closeModals(); toast('تم مسح اللوحة / Board cleared');
  });

  $('#keysList').innerHTML = [
    ['V', 'تحديد'], ['H', 'تحريك'], ['P', 'قلم'], ['R', 'مستطيل'], ['D', 'معين'],
    ['O', 'دائرة'], ['A', 'سهم'], ['L', 'خط'], ['T', 'كتابة'], ['B', 'جدول'],
    ['C', 'قائمة'], ['I', 'أيقونات'], ['Ctrl+Z', 'تراجع'], ['Ctrl+Y', 'إعادة'],
    ['Tab', 'إضافة شكل'], ['1–9', 'اختيار سريع'], ['Ctrl+D', 'تكرار'], ['Del', 'حذف'],
    ['Space', 'تحريك اللوحة'], ['Ctrl+Wheel', 'تكبير'], ['Ctrl + / −', 'تكبير / تصغير'],
    ['Ctrl+0', 'تكبير 100%'], ['A+ / A−', 'حجم الخط'], ['المشاريع', 'أكتر من لوحة']
  ].map(([k, v]) => `<div><b>${k}</b> — ${v}</div>`).join('');

  // paste image
  window.addEventListener('paste', (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const it of items) {
      if (it.type.startsWith('image/')) { insertImageFile(it.getAsFile()); e.preventDefault(); return; }
    }
  });
  window.addEventListener('resize', resizeCanvas);
}

export { wireUI };
