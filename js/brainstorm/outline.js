/* brainstorm/outline.js — المخطط الجانبي */
import { RT } from '../runtime.js';
import { $, S } from '../state.js';
import { getEl } from '../hit.js';
import { setSel } from '../selection.js';
import { VH, VW, requestRender } from '../render/canvas.js';
import { elBounds } from '../render/overlay.js';
import { updateZoomLabel } from '../ui/zoom.js';
import { esc } from '../projects/store.js';
import { childrenOf, elText, norm, score } from './core.js';
import { outlineRows } from './draw.js';

function toggleOutline(force) {
  const p = $('#outline');
  if (!p) return;
  const show = force == null ? p.hidden : !!force;
  p.hidden = !show;
  if (show) renderOutline();
}

function renderOutline() {
  const list = $('#olList');
  if (!list) return;
  const rows = outlineRows();
  const q = norm($('#olSearch') ? $('#olSearch').value : '');
  list.innerHTML = rows.map((r) => {
    const t = elText(r.el) || '(بدون نص)';
    if (q && norm(t).indexOf(q) < 0) return '';
    const kids = childrenOf(r.el.id).length;
    const collapsed = r.el.bm && r.el.bm.collapsed;
    return '<div class="ol-row d' + r.depth + '" data-id="' + r.el.id + '">' +
      '<span class="ol-t" style="border-inline-start:3px solid ' + (r.el.stroke || '#1f2430') + '">' + esc(t.slice(0, 90)) + '</span>' +
      (score(r.el) ? '<span class="ol-v">' + (score(r.el) > 0 ? '+' : '') + score(r.el) + '</span>' : '') +
      (kids ? '<button class="ol-tog" data-tog="' + r.el.id + '">' + (collapsed ? '+' : '−') + '</button>' : '') +
      '</div>';
  }).join('');
}

function olJump(id) {
  const el = getEl(id);
  if (!el) return;
  setSel([id]);
  centerOn(el);
  RT.afterChange(true);
}

function centerOn(el) {
  const b = elBounds(el);
  const z = Math.max(S.camera.zoom, 0.85);
  S.camera.zoom = z;
  S.camera.x = VW / 2 - (b.x + b.w / 2) * z;
  S.camera.y = VH / 2 - (b.y + b.h / 2) * z;
  requestRender();
  updateZoomLabel();
}

export { centerOn, olJump, renderOutline, toggleOutline };
