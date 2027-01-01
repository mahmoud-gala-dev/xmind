/* interact/input.js — عجلة الماوس واختصارات الكيبورد */
import { RT } from '../runtime.js';
import { S, canvas } from '../state.js';
import { History } from '../history.js';
import { getEl, selectedEls } from '../hit.js';
import { deleteSelection, duplicateSelection, moveEl } from '../selection.js';
import { VH, VW, requestRender } from '../render/canvas.js';
import { setTool, zoomAt } from './pointer.js';
import { closeModals } from '../ui/modals.js';
import { exportJSON } from '../storage.js';
import { fitToScreen, resetZoom } from '../ui/zoom.js';
import { SHAPES, startOpen } from '../shapes.js';
import { anyModalOpen } from '../templates.js';
import { closePalette, insertShape, openPalette, paletteMove } from '../actions.js';
import { setZoom } from '../extras/zoom.js';
import { BM } from '../brainstorm/core.js';
import { presentGo, presentOff } from '../brainstorm/present.js';
import { addChildNode, paletteEnter, stepNode } from '../brainstorm/quick-add.js';

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) {
    zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0022));
  } else {
    S.camera.x -= e.deltaX;
    S.camera.y -= e.deltaY;
    requestRender();
  }
}, { passive: false });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  /* وضع العرض: الكيبورد بيتنقل بين العقد بس — مفيش تحرير */
  if (typeof BM !== 'undefined' && BM && BM.present) {
    if (e.key === 'Escape') { e.preventDefault(); presentOff(); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); presentGo(BM.presentIdx + 1); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); presentGo(BM.presentIdx - 1); return; }
    if (e.key === 'Tab' || e.key === 'Delete' || e.key === 'Backspace' || e.ctrlKey || e.metaKey) { e.preventDefault(); return; }
    return;
  }
  if (typeof BM !== 'undefined' && BM && BM.readOnly) {
    if (e.key === 'Escape') { e.preventDefault(); S.selection = []; RT.afterChange(true); return; }
  }
  if (e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    /* تنقّل بالكيبورد بين العقد */
    e.preventDefault();
    if (typeof stepNode === 'function') stepNode(e.key === 'ArrowRight' ? 1 : -1);
    return;
  }
  if (RT.editing) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  if (RT.paletteOpen) {
    if (e.key === 'Escape') { e.preventDefault(); closePalette(); return; }
    if (e.key === 'Tab') { e.preventDefault(); paletteMove(e.shiftKey ? -1 : 1); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); paletteMove(1); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); paletteMove(-1); return; }
    if (e.key === 'Enter') { e.preventDefault(); if (typeof paletteEnter === 'function') paletteEnter(); else insertShape(SHAPES[RT.paletteIdx].id); return; }
    if (/^[1-9]$/.test(e.key)) { const sp = SHAPES[Number(e.key) - 1]; if (sp) { e.preventDefault(); insertShape(sp.id); } return; }
    return;
  }
  if (e.key === 'Tab' && !startOpen() && !anyModalOpen()) { e.preventDefault(); openPalette(); return; }
  const mod = e.ctrlKey || e.metaKey;
  if (e.code === 'Space') { S.spaceDown = true; canvas.style.cursor = 'grab'; e.preventDefault(); return; }
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? History.doRedo() : History.doUndo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); History.doRedo(); return; }
  if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); S.selection = S.elements.filter((x) => !x.locked).map((x) => x.id); RT.afterChange(true); return; }
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelection(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); exportJSON(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelection(); return; }
  if (e.key === 'Escape') { S.selection = []; RT.afterChange(true); setTool('select'); closeModals(); return; }
  if (e.key === 'Enter' && S.selection.length === 1) {
    const el = getEl(S.selection[0]);
    if (el && !el.link && el.type !== 'line' && el.type !== 'arrow' && el.type !== 'image') {
      if (el.type === 'text') {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey || !String(el.text || '').trim()) { RT.startTextEdit(el); return; }
        if (typeof addChildNode === 'function') { addChildNode(el); return; }
        RT.startTextEdit(el); return;
      }
      if (typeof addChildNode === 'function') { e.preventDefault(); addChildNode(el); return; }
    }
  }
  if (e.key.startsWith('Arrow') && S.selection.length) {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
    History.push();
    selectedEls().forEach((el) => moveEl(el, dx, dy));
    RT.afterChange(true);
    return;
  }
  if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); setZoom(S.camera.zoom * 1.2); return; }
  if (mod && e.key === '-') { e.preventDefault(); setZoom(S.camera.zoom / 1.2); return; }
  if (mod && e.key === '0') { e.preventDefault(); resetZoom(); return; }
  if (mod) return;
  const k = e.key.toLowerCase();
  const map = { v: 'select', h: 'hand', p: 'pen', e: 'eraser', r: 'rect', o: 'ellipse', d: 'diamond', a: 'arrow', l: 'line', t: 'text', c: 'checklist', i: 'icon', b: 'table' };
  if (map[k]) { setTool(map[k]); return; }
  if (k === 'g') { setTool('table'); return; }
  if (k === '+' || k === '=') { zoomAt(VW / 2, VH / 2, 1.15); return; }
  if (k === '-') { zoomAt(VW / 2, VH / 2, 1 / 1.15); return; }
  if (k === '0') { resetZoom(); return; }
  if (k === '1') { fitToScreen(); return; }
  if (k === 'f') { fitToScreen(); return; }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') { S.spaceDown = false; canvas.style.cursor = ''; }
});
