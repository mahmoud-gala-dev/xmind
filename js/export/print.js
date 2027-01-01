/* export/print.js — الطباعة وتصدير المحدد */
import { S, clamp, setCtx } from '../state.js';
import { boundsOf } from '../geometry.js';
import { layoutText } from '../text-layout.js';
import { selectedEls } from '../hit.js';
import { currentBg } from '../render/canvas.js';
import { drawElement } from '../render/elements.js';
import { syncAttached } from '../render/overlay.js';
import { commitEdit } from '../editor/text.js';
import { toast } from '../ui/toolbar.js';
import { download } from '../storage.js';
import { esc, slug } from '../projects/store.js';
import { elVisible } from '../brainstorm/core.js';
import { drawFx } from '../brainstorm/draw.js';
import { boardName } from './markdown.js';

function printBoard(onlySel) {
  if (typeof commitEdit === 'function') commitEdit();
  const list = onlySel && S.selection.length ? selectedEls() : S.elements.filter(elVisible);
  if (!list.length) { toast('مفيش حاجة تتطبع / Nothing to print'); return; }
  const b = boundsOf(list);
  const pad = 60;
  const w = Math.max(600, b.w + pad * 2), h = Math.max(400, b.h + pad * 2);
  const scale = clamp(Math.min(2.5, 4000 / Math.max(w, h)), 0.4, 2.5);
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const cx = c.getContext('2d');
  const bg = currentBg();
  cx.fillStyle = bg.color;
  cx.fillRect(0, 0, c.width, c.height);
  cx.setTransform(scale, 0, 0, scale, 0, 0);
  cx.translate(-b.x + pad, -b.y + pad);
  const prev = ctx;
  setCtx(cx);
  for (const el of list) {
    if (el.type === 'text') { layoutText(el); if (el.attachedTo) syncAttached(el); }
    drawElement(el);
    drawFx(el);
  }
  setCtx(prev);
  const img = c.toDataURL('image/png');
  const host = document.createElement('div');
  host.id = 'printHost';
  host.innerHTML = '<h1>' + esc(boardName()) + '</h1><img src="' + img + '">';
  document.body.appendChild(host);
  document.body.classList.add('printing');
  setTimeout(() => {
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing');
      host.remove();
    }, 800);
  }, 120);
  toast('اطبع أو احفظ PDF / Print or save as PDF');
}

function exportSelectionPng() {
  if (!S.selection.length) { toast('اختار عناصر الأول / Select something first'); return; }
  if (typeof commitEdit === 'function') commitEdit();
  const list = selectedEls();
  const b = boundsOf(list);
  const pad = 50;
  const w = Math.max(200, b.w + pad * 2), h = Math.max(150, b.h + pad * 2);
  const scale = clamp(Math.min(3, 4000 / Math.max(w, h)), 0.4, 3);
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const cx = c.getContext('2d');
  cx.fillStyle = '#ffffff';
  cx.fillRect(0, 0, c.width, c.height);
  cx.setTransform(scale, 0, 0, scale, 0, 0);
  cx.translate(-b.x + pad, -b.y + pad);
  const prev = ctx;
  setCtx(cx);
  for (const el of list) {
    if (el.type === 'text') { layoutText(el); if (el.attachedTo) syncAttached(el); }
    drawElement(el);
    drawFx(el);
  }
  setCtx(prev);
  c.toBlob((blob) => { download(blob, slug(boardName()) + '-selection.png'); toast('تم تصدير صورة المحدد / Selection exported'); }, 'image/png');
}

export { exportSelectionPng, printBoard };
