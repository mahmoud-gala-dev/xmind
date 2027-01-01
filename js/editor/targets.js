/* editor/targets.js — أهداف التحرير: خلايا الجدول، بنود القائمة، تسميات الخطوط */
import { RT } from '../runtime.js';
import { S, isArabic } from '../state.js';
import { worldToScreen } from '../geometry.js';
import { makeText } from '../elements.js';
import { selectedEls } from '../hit.js';
import { cellSelRange, tableX, tableY, mergeRect } from '../render/elements.js';
import { syncAttached } from '../render/overlay.js';

function addLabelToLine(line) {
  const t = makeText(0, 0, '');
  t.attachedTo = line.id;
  t.attachT = 0.5;
  t.textAlign = 'center';
  t.fontSize = Math.max(16, S.fontSize * 0.75);
  t.fontFamily = isArabic(line.text || '') ? 'Aref Ruqaa' : S.fontFamily;
  S.elements.push(t);
  syncAttached(t);
  S.selection = [t.id];
  RT.startTextEdit(t, { isNew: true });
}

function tableCellAt(el, x, y) {
  const xs = tableX(el), ys = tableY(el);
  for (let r = 0; r < el.rows; r++) {
    for (let c = 0; c < el.cols; c++) {
      if (x >= xs[c] && x <= xs[c + 1] && y >= ys[r] && y <= ys[r + 1]) {
        const m = mergeRect(el, r, c);
        if (m) return { r: m.r, c: m.c, x: xs[m.c], y: ys[m.r], w: xs[m.c2 + 1] - xs[m.c], h: ys[m.r2 + 1] - ys[m.r] };
        return { r, c, x: xs[c], y: ys[r], w: el.colW[c], h: el.rowH[r] };
      }
    }
  }
  return null;
}

function checkboxHit(el, x, y) {
  RT.layoutChecklist(el);
  const box = el._m.boxSize;
  for (let i = 0; i < el.items.length; i++) {
    const top = el.y + el._m.offsets[i];
    const bx = el.rtl ? el.x + el.w - box : el.x;
    if (x >= bx - 4 && x <= bx + box + 4 && y >= top - 4 && y <= top + box + 4) return i;
  }
  return -1;
}
RT.checkboxHit = checkboxHit;

function checklistItemAt(el, x, y) {
  RT.layoutChecklist(el);
  const box = el._m.boxSize;
  for (let i = 0; i < el.items.length; i++) {
    const top = el.y + el._m.offsets[i];
    const h = Math.max(box, el._m.lines[i].length * el._m.lh);
    if (y >= top && y <= top + h + 6) return i;
  }
  return -1;
}
RT.checklistItemAt = checklistItemAt;

function drawEditOutline() {
  if (typeof RT.editing === 'undefined' || !RT.editing || !RT.editing.el) return;
  const el = RT.editing.el;
  if (RT.editing.cell || RT.editing.item != null) return;
  if (el.bm && el.bm.box) return;   /* العقدة ليها إطارها المرسوم خلاص */
  const z = S.camera.zoom;
  const p = worldToScreen(el.x, el.y);
  const w = Math.max(24, el.w) * z, h = Math.max(8, el.h) * z;
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(47,111,235,.75)';
  ctx.strokeRect(Math.round(p.x) - 2.5, Math.round(p.y) - 2.5, w + 5, h + 5);
  ctx.restore();
}

function drawCellSel() {
  if (!S.selection.length) return;
  const z = S.camera.zoom;
  for (const el of selectedEls()) {
    if (el.type !== 'table') continue;
    const rg = cellSelRange(el);
    if (!rg) continue;
    const xs = tableX(el), ys = tableY(el);
    if (!xs[rg.c1 + 1] && !ys[rg.r1 + 1]) continue;
    const x = xs[rg.c0], y = ys[rg.r0];
    const w = (xs[rg.c1 + 1] || el.x + el.w) - x, h = (ys[rg.r1 + 1] || el.y + el.h) - y;
    const p = worldToScreen(x, y);
    ctx.save();
    ctx.fillStyle = 'rgba(47,111,235,.13)';
    ctx.strokeStyle = 'rgba(47,111,235,.9)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(p.x, p.y, w * z, h * z);
    ctx.strokeRect(p.x, p.y, w * z, h * z);
    ctx.restore();
  }
}

export { addLabelToLine, drawCellSel, drawEditOutline, tableCellAt };
