/* export/png.js — تصدير صورة PNG للسبورة */
import { RT } from '../runtime.js';
import { S, clamp, setCtx } from '../state.js';
import { boundsOf } from '../geometry.js';
import { layoutText } from '../text-layout.js';
import { currentBg } from '../render/canvas.js';
import { drawElement, iconImage, imageCache } from '../render/elements.js';
import { syncAttached } from '../render/overlay.js';
import { commitEdit } from '../editor/text.js';
import { toast } from '../ui/toolbar.js';
import { download } from '../storage.js';
import { elVisible } from '../brainstorm/core.js';

function waitImage(img) {
  return new Promise((res) => {
    if (!img) return res();
    if (img.complete && img.naturalWidth) return res();
    let done = false;
    const fin = () => { if (!done) { done = true; res(); } };
    img.addEventListener('load', fin);
    img.addEventListener('error', fin);
    setTimeout(fin, 2500);
  });
}

function ensureImagesForExport() {
  const jobs = [];
  if (S.bgImage) {
    if (RT.bgImageSrc !== S.bgImage || !RT.bgImageEl) {
      RT.bgImageSrc = S.bgImage;
      RT.bgImageEl = new Image();
      RT.bgImageEl.src = S.bgImage;
    }
    jobs.push(waitImage(RT.bgImageEl));
  }
  for (const el of S.elements) {
    if (el.type === 'icon') jobs.push(waitImage(iconImage(el)));
    else if (el.type === 'image') {
      let img = imageCache.get(el.src);
      if (!img) { img = new Image(); img.src = el.src; imageCache.set(el.src, img); }
      jobs.push(waitImage(img));
    }
  }
  return Promise.all(jobs);
}

function exportPNG() {
  if (typeof commitEdit === 'function') commitEdit();
  if (!S.elements.filter(elVisible).length) { toast('مفيش عناصر ظاهرة تتصدّر / Nothing visible to export'); return; }
  toast('بنجهز الصورة… / Preparing image');
  ensureImagesForExport().then(() => drawBoardPng());
}

function drawBoardPng() {
  const list = S.elements.filter(elVisible);
  const b = boundsOf(list);
  const pad = 90;
  const w = Math.max(320, b.w + pad * 2);
  const h = Math.max(240, b.h + pad * 2);
  const scale = clamp(Math.min(3, 6000 / Math.max(w, h)), 0.4, 3);
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const cx = c.getContext('2d');
  const bg = currentBg();
  cx.fillStyle = bg.color;
  cx.fillRect(0, 0, c.width, c.height);
  if (S.bgImage && RT.bgImageEl && RT.bgImageEl.complete && RT.bgImageEl.naturalWidth) {
    const iw = RT.bgImageEl.naturalWidth, ih = RT.bgImageEl.naturalHeight;
    const k = Math.max(c.width / iw, c.height / ih);
    cx.save();
    cx.globalAlpha = 0.92;
    cx.drawImage(RT.bgImageEl, (c.width - iw * k) / 2, (c.height - ih * k) / 2, iw * k, ih * k);
    cx.restore();
  }
  cx.setTransform(scale, 0, 0, scale, 0, 0);
  cx.translate(-b.x + pad, -b.y + pad);
  const prev = ctx;
  setCtx(cx);
  for (const el of list) {
    if (el.type === 'text') { layoutText(el); if (el.attachedTo) syncAttached(el); }
    drawElement(el);
  }
  setCtx(prev);
  c.toBlob((blob) => {
    download(blob, 'xmind-board.png');
    toast('تم تصدير السبورة كاملة / Full board exported');
  }, 'image/png');
}

export { drawBoardPng, ensureImagesForExport, exportPNG, waitImage };
