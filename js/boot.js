/* boot.js — الإقلاع */
import { $, FONTS, S } from './state.js';
import { elCenter } from './geometry.js';
import { layoutText } from './text-layout.js';
import { requestRender, resizeCanvas } from './render/canvas.js';
import { refreshEditingLayout } from './editor/text.js';
import { refreshProps } from './ui/panels.js';
import { loadSaved } from './storage.js';
import { fitToScreen } from './ui/zoom.js';
import { relayoutDemo } from './demo.js';
import { showStart } from './templates.js';
import { wireUI } from './ui/wire.js';

function reflowTexts() {
  for (const el of S.elements) {
    if (el.type !== 'text' || el.attachedTo || el._editing) continue;
    const c = elCenter(el);
    el._m = null;
    layoutText(el);
    el.x = c.x - el.w / 2;
    el.y = c.y - el.h / 2;
  }
}

function canvasFontFaces() {
  if (!document.fonts || typeof document.fonts[Symbol.iterator] !== 'function') return [];
  const want = FONTS.map((f) => f.id.toLowerCase());
  const out = [];
  for (const face of document.fonts) {
    const fam = String(face.family || '').replace(/["']/g, '').toLowerCase();
    if (want.indexOf(fam) >= 0) out.push(face);
  }
  return out;
}

function ensureCanvasFonts(tries) {
  if (!document.fonts || !document.fonts.load) return;
  const faces = canvasFontFaces();
  const have = new Set(faces.map((f) => String(f.family).replace(/["']/g, '').toLowerCase()));
  const missing = FONTS.filter((f) => !have.has(f.id.toLowerCase()));
  if (missing.length && (tries || 0) < 40) {
    /* الـCSS بتاع خطوط جوجل لسه ما وصلش — بنستنى شوية ونحاول تاني */
    setTimeout(() => ensureCanvasFonts((tries || 0) + 1), 250);
    return;
  }
  const jobs = faces.map((f) => f.load().catch(() => {}));
  for (const f of FONTS) for (const w of [400, 700]) jobs.push(document.fonts.load(`${w} 28px "${f.id}"`, 'أبجد هوز').catch(() => {}));
  Promise.all(jobs).then(() => {
    reflowTexts();
    if (typeof refreshEditingLayout === 'function') refreshEditingLayout();
    requestRender();
    const still = FONTS.filter((f) => !canvasFontFaces().some((x) => x.status === 'loaded' && String(x.family).replace(/["']/g, '').toLowerCase() === f.id.toLowerCase()));
    if (still.length && (tries || 0) < 40) setTimeout(() => ensureCanvasFonts((tries || 0) + 1), 300);
  }).catch(() => {});
}

function boot() {
  resizeCanvas();
  wireUI();
  const had = loadSaved();
  if (had) { S.selection = []; refreshProps(); requestRender(); }

  const ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
  ensureCanvasFonts(0);
  ready.then(() => {
    if (typeof relayoutDemo === 'function') relayoutDemo();
    reflowTexts();
    if (!had) fitToScreen();
    requestRender();
  }).catch(() => {});
  document.fonts && document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', () => { reflowTexts(); requestRender(); });

  if (!had) showStart();
  setTimeout(() => { const h = $('#hint'); if (h) h.classList.add('hide'); }, 9000);
}

export { boot, canvasFontFaces, ensureCanvasFonts, reflowTexts };
