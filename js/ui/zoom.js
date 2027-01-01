/* ui/zoom.js — التكبير والملاءمة وزر التراجع */
import { RT } from '../runtime.js';
import { $, S, clamp } from '../state.js';
import { History } from '../history.js';
import { boundsOf } from '../geometry.js';
import { VH, VW, requestRender } from '../render/canvas.js';
import { refreshPropsSoon } from './toolbar.js';
import { scheduleSave } from '../storage.js';

function updateZoomLabel() {
  const v = $('#zoomVal');
  if (v) v.textContent = Math.round(S.camera.zoom * 100) + '%';
}

function resetZoom() {
  S.camera.zoom = 1;
  S.camera.x = VW / 2;
  S.camera.y = VH / 2;
  requestRender();
  updateZoomLabel();
}

function fitToScreen() {
  if (!S.elements.length) { resetZoom(); return; }
  const b = boundsOf(S.elements);
  const pad = 90;
  const z = clamp(Math.min((VW - pad * 2) / Math.max(b.w, 1), (VH - pad * 2) / Math.max(b.h, 1)), 0.1, 2);
  S.camera.zoom = z;
  S.camera.x = VW / 2 - (b.x + b.w / 2) * z;
  S.camera.y = VH / 2 - (b.y + b.h / 2) * z;
  requestRender();
  updateZoomLabel();
}

function afterChange(save) {
  requestRender();
  /* البانل بيتبني تاني بأقصى سرعة مرة واحدة لكل فريم، وبس لما يكون مفتوح أو فيه تحديد */
  const panel = $('#props');
  if (S.selection.length || (panel && !panel.classList.contains('closed'))) refreshPropsSoon();
  updateUndoUI();
  if (save !== false) scheduleSave();
}
RT.afterChange = afterChange;

function updateUndoUI() {
  const u = $('#undoBtn'), r = $('#redoBtn');
  if (u) u.disabled = !History.undo.length;
  if (r) r.disabled = !History.redo.length;
}

export { fitToScreen, resetZoom, updateUndoUI, updateZoomLabel };
