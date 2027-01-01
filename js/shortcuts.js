/* shortcuts.js — اختصارات الكيبورد الإضافية */
import { RT } from './runtime.js';
import { $, S } from './state.js';
import { History } from './history.js';
import { screenToWorld } from './geometry.js';
import { getEl, hitTop } from './hit.js';
import { duplicateSelection, setSel } from './selection.js';
import { requestRender } from './render/canvas.js';
import { BM, applyTopFilter } from './brainstorm/core.js';
import { renderOutline, toggleOutline } from './brainstorm/outline.js';
import { closeFind, openFind } from './brainstorm/search.js';
import { openCmd } from './brainstorm/commands.js';
import { presentOff } from './brainstorm/present.js';
import { closeVotePop, votePopup, votingOn } from './voting.js';

function bmShortcuts() {
  window.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const inField = tag === 'input' || tag === 'textarea' || tag === 'select';
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'f') { e.preventDefault(); openFind(); return; }
    if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); return; }
    if (e.key === 'F2' && S.selection.length === 1) {
      const el = getEl(S.selection[0]);
      if (el && el.type === 'text') { e.preventDefault(); RT.startTextEdit(el); }
      return;
    }
    if (e.key === 'Escape') {
      if (BM.present) { presentOff(); return; }
      if (!$('#findBar').hidden) { closeFind(); return; }
      if (BM.votingOn) { votingOn(false); return; }
      const pop = $('#votePop');
      if (pop && !pop.hidden) { closeVotePop(); return; }
      if (!$('#outline').hidden) { toggleOutline(false); return; }
      if (BM.topN) { BM.topN = 0; applyTopFilter(); return; }
      if (BM.filterTags.length) { BM.filterTags = []; RT.afterChange(true); return; }
      if (BM.search) { closeFind(); return; }
    }
    if (inField) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { if (S.selection.length) setTimeout(renderOutline, 30); }
    if (!mod && (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      if (!$('#outline').hidden) setTimeout(renderOutline, 30);
    }
  });
  window.addEventListener('pointerdown', (e) => {
    if (!e.altKey || S.tool !== 'select' || BM.present || BM.votingOn) return;
    const w = screenToWorld(e.clientX, e.clientY);
    const hit = hitTop(w.x, w.y, 8 / S.camera.zoom, false);
    if (!hit) return;
    if (!S.selection.includes(hit.id)) setSel([hit.id]);
    History.push();
    duplicateSelection();
    requestRender();
  }, true);
  window.addEventListener('pointerdown', (e) => {
    if (BM.present) { e.stopPropagation(); e.preventDefault(); return; }
    if (!BM.votingOn || S.tool !== 'select') return;
    if (!e.target || e.target.id !== 'board') return;
    const w = screenToWorld(e.clientX, e.clientY);
    const hit = hitTop(w.x, w.y, 10 / S.camera.zoom, false);
    if (!hit) return;
    e.stopPropagation();
    e.preventDefault();
    votePopup(hit, e.clientX, e.clientY);
  }, true);
}

export { bmShortcuts };
