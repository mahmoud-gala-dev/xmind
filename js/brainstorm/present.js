/* brainstorm/present.js — وضع العرض */
import { $, S, clamp } from '../state.js';
import { requestRender } from '../render/canvas.js';
import { toast } from '../ui/toolbar.js';
import { BM } from './core.js';
import { outlineRows } from './draw.js';
import { centerOn } from './outline.js';

function presentOn() {
  const rows = outlineRows();
  if (!rows.length) { toast('مفيش أفكار تعرضها / Nothing to present'); return; }
  BM.present = true;
  BM.presentIdx = 0;
  const bar = $('#presentBar');
  if (bar) bar.hidden = false;
  document.body.classList.add('presenting');
  presentGo(0);
}

function presentGo(i) {
  const rows = outlineRows();
  if (!rows.length) return;
  BM.presentIdx = clamp(i, 0, rows.length - 1);
  const el = rows[BM.presentIdx].el;
  centerOn(el);
  S.selection = [el.id];
  requestRender();
  const pos = $('#prPos');
  if (pos) pos.textContent = (BM.presentIdx + 1) + ' / ' + rows.length;
}

function presentOff() {
  BM.present = false;
  const bar = $('#presentBar');
  if (bar) bar.hidden = true;
  document.body.classList.remove('presenting');
  requestRender();
}

export { presentGo, presentOff, presentOn };
