/* text-layout.js — الخطوط ولفّ النص */
import { isArabic } from './state.js';
import { detailCap } from './brainstorm/draw.js';

const FONT_AR_FALLBACK = 'Aref Ruqaa';

function fontStack(family) {
  const fam = family || 'Caveat';
  if (fam === FONT_AR_FALLBACK) return `"${fam}", "Caveat", cursive`;
  return `"${fam}", "${FONT_AR_FALLBACK}", "Caveat", cursive`;
}

function fontString(size, family, weight, italic) {
  return `${italic ? 'italic ' : ''}${weight || 400} ${size}px ${fontStack(family)}`;
}

function fontFor(el) {
  return fontString(el.fontSize, el.fontFamily, el.fontWeight, el.fontStyle === 'italic');
}

function textDirection(el) { return isArabic(el.text) ? 'rtl' : 'ltr'; }

function layoutText(el) {
  if (el._m && el._m.v === el.v && el._m.cap === (typeof detailCap === 'function' ? detailCap(el) : 0)) return el._m;
  ctx.save();
  ctx.font = fontFor(el);
  const maxW = el.maxW || 640;
  const paras = String(el.text == null ? '' : el.text).split('\n');
  const lines = [];
  for (const p of paras) {
    if (!p) { lines.push(''); continue; }
    const words = p.split(/(\s+)/).filter((w) => w !== '');
    let line = '';
    for (const w of words) {
      const test = line + w;
      if (ctx.measureText(test).width > maxW && line.trim() !== '') {
        lines.push(line.replace(/\s+$/, ''));
        line = w.replace(/^\s+/, '');
      } else line = test;
    }
    lines.push(line);
  }
  let widest = 0;
  for (const l of lines) widest = Math.max(widest, ctx.measureText(l).width);
  ctx.restore();
  const lh = Math.round(el.fontSize * 1.3);
  const cap = (typeof detailCap === 'function') ? detailCap(el) : 0;
  if (cap && lines.length > cap) {
    lines.length = cap;
    lines[cap - 1] = String(lines[cap - 1]).replace(/\s+$/, '') + '…';
  }
  el._m = { v: el.v, cap, lines, lh, w: Math.min(maxW, Math.max(24, widest + 4)) };
  el.w = el._m.w;
  el.h = Math.max(lh, lines.length * lh);
  return el._m;
}

export { FONT_AR_FALLBACK, fontFor, fontStack, fontString, layoutText, textDirection };
