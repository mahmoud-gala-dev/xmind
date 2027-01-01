/* history.js — التراجع والإعادة (snapshots) */
import { RT } from './runtime.js';
import { S, randInt } from './state.js';
import { toast } from './ui/toolbar.js';
import { updateUndoUI } from './ui/zoom.js';

const History = {
  undo: [], redo: [], limit: 120, locked: false,
  snap() {
    return JSON.stringify({
      elements: S.elements.map((e) => strip(e)),
      bg: S.bg, bgColor: S.bgColor, bgImage: S.bgImage
    });
  },
  push() {
    if (this.locked) return;
    const s = this.snap();
    if (this.undo[this.undo.length - 1] === s) return;
    this.undo.push(s);
    if (this.undo.length > this.limit) this.undo.shift();
    this.redo.length = 0;
    updateUndoUI();
  },
  apply(str) {
    const data = JSON.parse(str);
    S.elements = data.elements.map((e) => revive(e));
    S.bg = data.bg || 'paper';
    S.bgColor = data.bgColor || null;
    S.bgImage = data.bgImage || null;
    S.selection = S.selection.filter((id) => S.elements.some((e) => e.id === id));
    RT.afterChange(true);
  },
  doUndo() {
    if (!this.undo.length) return;
    this.redo.push(this.snap());
    const s = this.undo.pop();
    this.locked = true; this.apply(s); this.locked = false;
    updateUndoUI(); toast('تراجع / Undo');
  },
  doRedo() {
    if (!this.redo.length) return;
    this.undo.push(this.snap());
    const s = this.redo.pop();
    this.locked = true; this.apply(s); this.locked = false;
    updateUndoUI(); toast('إعادة / Redo');
  }
};

function strip(el) {
  const o = {};
  for (const k in el) if (!k.startsWith('_')) o[k] = el[k];
  return o;
}

function revive(el) {
  el.v = el.v || 0;
  el.seed = el.seed || randInt(1, 999999);
  if (el.type === 'text') el.maxW = el.maxW || 620;
  return el;
}

export { History, revive, strip };
