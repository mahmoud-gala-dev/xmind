/* render/canvas.js — تهيئة اللوحة والخلفية */
/* ctx is a single canvas context shared by every painter; other modules write it through setCtx(). */
import { RT } from '../runtime.js';
import { BG_PRESETS, S, canvas, setCtx } from '../state.js';
import { render } from './overlay.js';

let DPR = 1, VW = 0, VH = 0, renderQueued = false;

function resizeCanvas() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  VW = window.innerWidth;
  VH = window.innerHeight;
  canvas.width = Math.round(VW * DPR);
  canvas.height = Math.round(VH * DPR);
  canvas.style.width = VW + 'px';
  canvas.style.height = VH + 'px';
  requestRender();
}

function requestRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}

function currentBg() {
  const b = BG_PRESETS.find((x) => x.id === S.bg) || BG_PRESETS[0];
  return { preset: b, color: S.bgColor || b.color, grid: b.grid, dark: isDark(b.color) };
}

function isDark(hex) {
  if (!hex || hex[0] !== '#') return false;
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) < 120;
}

RT.bgImageEl = null;
RT.bgImageSrc = null;

let bgCache = null, bgCacheKey = '';

function bgCacheFor() {
  const bg = currentBg();
  const key = [VW, VH, DPR, S.bg, S.bgColor || '', bg.grid || '', Math.round(S.camera.x), Math.round(S.camera.y), Math.round(S.camera.zoom * 100), S.bgImage ? S.bgImage.length : 0].join('|');
  if (bgCache && bgCacheKey === key) return bgCache;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(VW * DPR));
  c.height = Math.max(1, Math.round(VH * DPR));
  const real = ctx;
  setCtx(c.getContext('2d'));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBackground();
  setCtx(real);
  bgCache = c;
  bgCacheKey = key;
  return c;
}

function drawBackground() {
  const bg = currentBg();
  ctx.fillStyle = bg.color;
  ctx.fillRect(0, 0, VW, VH);

  if (S.bgImage) {
    if (RT.bgImageSrc !== S.bgImage) {
      RT.bgImageSrc = S.bgImage;
      RT.bgImageEl = new Image();
      RT.bgImageEl.onload = () => requestRender();
      RT.bgImageEl.src = S.bgImage;
    }
    if (RT.bgImageEl && RT.bgImageEl.complete && RT.bgImageEl.naturalWidth) {
      const iw = RT.bgImageEl.naturalWidth, ih = RT.bgImageEl.naturalHeight;
      const scale = Math.max(VW / iw, VH / ih);
      const w = iw * scale, h = ih * scale;
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.drawImage(RT.bgImageEl, (VW - w) / 2, (VH - h) / 2, w, h);
      ctx.restore();
      ctx.fillStyle = isDark(bg.color) ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.28)';
      ctx.fillRect(0, 0, VW, VH);
    }
  }

  const cam = S.camera;
  const step = 28 * cam.zoom;
  if (bg.grid === 'none' || step < 9) {
    if (bg.preset.id === 'paper' || bg.preset.id === 'white') {
      const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.25, VW / 2, VH / 2, Math.max(VW, VH) * 0.78);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, isDark(bg.color) ? 'rgba(0,0,0,.22)' : 'rgba(120,105,80,.07)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
    }
    return;
  }

  const lineCol = isDark(bg.color) ? 'rgba(255,255,255,.10)' : 'rgba(40,50,70,.085)';
  const strongCol = isDark(bg.color) ? 'rgba(255,255,255,.16)' : 'rgba(40,50,70,.14)';
  const ox = ((cam.x % step) + step) % step;
  const oy = ((cam.y % step) + step) % step;

  ctx.save();
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 1;
  if (bg.grid === 'grid') {
    const major = step * 5;
    for (let x = ox; x < VW; x += step) {
      ctx.strokeStyle = lineCol;
      ctx.beginPath(); ctx.moveTo(Math.round(x) + .5, 0); ctx.lineTo(Math.round(x) + .5, VH); ctx.stroke();
    }
    for (let y = oy; y < VH; y += step) {
      ctx.beginPath(); ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(VW, Math.round(y) + .5); ctx.stroke();
    }
    if (major > 18) {
      ctx.strokeStyle = strongCol;
      const oxm = ((cam.x % major) + major) % major;
      const oym = ((cam.y % major) + major) % major;
      for (let x = oxm; x < VW; x += major) { ctx.beginPath(); ctx.moveTo(Math.round(x) + .5, 0); ctx.lineTo(Math.round(x) + .5, VH); ctx.stroke(); }
      for (let y = oym; y < VH; y += major) { ctx.beginPath(); ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(VW, Math.round(y) + .5); ctx.stroke(); }
    }
  } else if (bg.grid === 'dots') {
    const r = Math.max(1, Math.min(1.7, cam.zoom * 1.4));
    ctx.fillStyle = strongCol;
    for (let x = ox; x < VW; x += step) {
      for (let y = oy; y < VH; y += step) {
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (bg.grid === 'ruled') {
    const rs = 34 * cam.zoom;
    const oyr = ((cam.y % rs) + rs) % rs;
    ctx.strokeStyle = isDark(bg.color) ? 'rgba(255,255,255,.13)' : 'rgba(60,90,140,.13)';
    for (let y = oyr; y < VH; y += rs) { ctx.beginPath(); ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(VW, Math.round(y) + .5); ctx.stroke(); }
  }
  ctx.restore();
}

export { DPR, VH, VW, bgCache, bgCacheFor, bgCacheKey, currentBg, drawBackground, isDark, renderQueued, requestRender, resizeCanvas };
