/* editor/lists.js — محرر القوائم (بنود متداخلة، سحب، ترقيم) */
import { RT } from '../runtime.js';
import { S, canvas, isArabic } from '../state.js';
import { History } from '../history.js';
import { screenToWorld, worldToScreen } from '../geometry.js';
import { bump } from '../elements.js';
import { fontStack, fontString } from '../text-layout.js';
import { hitTop, selectedEls } from '../hit.js';
import { DPR, requestRender } from '../render/canvas.js';
import { wrapInWidth } from '../render/elements.js';
import { autoGrow, commitEdit, editorHost } from './text.js';
import { startOpen } from '../shapes.js';
import { anyModalOpen } from '../templates.js';

export function installListsEditor() {
  const CL_FS = (el) => el.fontSize || 22;
  const CL_FONT = (el) => fontString(CL_FS(el), el.fontFamily, 400, false);

  function clNorm(el) {
    if (!Array.isArray(el.items)) el.items = [];
    el.items.forEach((it) => {
      if (typeof it.level !== 'number' || !isFinite(it.level)) it.level = 0;
      if (typeof it.text !== 'string') it.text = it.text == null ? '' : String(it.text);
    });
    return el.items;
  }

  function clLayout(el) {
    clNorm(el);
    const F = CL_FS(el);
    const key = [el.v, el.x, el.y, el.w, F, el.rtl ? 1 : 0, el.numbered ? 1 : 0, el.items.length].join('|');
    if (el._m && el._m.key === key) return el._m;
    const font = CL_FONT(el);
    const box = Math.round(F * 0.95);
    const gap = Math.round(F * 0.5);
    const unit = Math.round(F * 1.25);
    const numW = el.numbered ? Math.round(F * 1.45) : 0;
    const lh = Math.round(F * 1.35);
    const rows = [];
    const counters = [];
    let y = 0;
    el.items.forEach((it, i) => {
      const lvl = Math.max(0, Math.min(6, it.level || 0));
      counters[lvl] = (counters[lvl] || 0) + 1;
      counters.length = lvl + 1;
      const indent = lvl * unit;
      const textW = Math.max(60, el.w - indent - box - gap - numW - 10);
      const lines = wrapInWidth(it.text === '' ? ' ' : it.text, textW, font);
      const top = el.y + y;
      const bx = el.rtl ? (el.x + el.w - box - numW - indent) : (el.x + indent + numW);
      const numX = el.rtl ? (el.x + el.w - numW - indent) : (el.x + indent);
      const textX = el.rtl ? bx - gap : bx + box + gap;
      const rowH = Math.max(box, lines.length * lh);
      rows.push({
        i: i, lvl: lvl, lines: lines, textW: textW, indent: indent,
        box: { x: bx, y: top, s: box }, numX: numX, num: counters.slice(0, lvl + 1).map((c) => (c == null ? 1 : c)).join('.'),
        textX: textX, top: top, h: rowH
      });
      y += rowH + Math.round(F * 0.42);
    });
    el.h = Math.max(y - F * 0.42, box);
    el._m = { key: key, v: el.v, boxSize: box, gap: gap, lh: lh, rows: rows, total: y, numW: numW, unit: unit, font: font };
    return el._m;
  }

  function clDelSpot(el, row) {
    const m = clLayout(el);
    const wx = el.rtl ? el.x + 11 : el.x + el.w - 11;
    return worldToScreen(wx, row.top + Math.min(row.h, m.boxSize) / 2);
  }

  function clDrawText(el) {
    const m = clLayout(el);
    const F = CL_FS(el);
    ctx.save();
    ctx.textBaseline = 'top';
    el.items.forEach((it, i) => {
      const r = m.rows[i];
      if (!r) return;
      if (el.numbered) {
        ctx.save();
        ctx.font = '700 ' + Math.round(F * 0.82) + 'px "Cairo", "Aref Ruqaa", sans-serif';
        ctx.fillStyle = el.stroke;
        ctx.globalAlpha = (it.checked ? 0.5 : 0.85) * (el.opacity == null ? 1 : el.opacity);
        ctx.direction = 'ltr';
        ctx.textAlign = el.rtl ? 'left' : 'right';
        ctx.fillText(r.num, el.rtl ? r.numX + 3 : r.numX + m.numW - 3, r.top + 2);
        ctx.restore();
      }
      if (typeof RT.editing !== 'undefined' && RT.editing && RT.editing.cl && RT.editing.el === el && RT.editing.item === i) return;
      const dir = isArabic(it.text) ? 'rtl' : 'ltr';
      const align = el.rtl ? 'right' : 'left';
      ctx.save();
      ctx.font = m.font;
      ctx.fillStyle = el.stroke;
      ctx.globalAlpha = (it.checked ? 0.55 : 1) * (el.opacity == null ? 1 : el.opacity);
      ctx.direction = dir;
      ctx.textAlign = align;
      let cy = r.top + 1;
      for (const line of r.lines) {
        ctx.fillText(line, r.textX, cy);
        if (it.checked) {
          const w = ctx.measureText(line).width;
          const sx = align === 'right' ? r.textX - w : r.textX;
          ctx.save();
          ctx.globalAlpha = 0.5 * (el.opacity == null ? 1 : el.opacity);
          ctx.fillRect(sx, cy + m.lh * 0.52, w, Math.max(1, Math.round(F * 0.06)));
          ctx.restore();
        }
        cy += m.lh;
      }
      ctx.restore();
    });
    ctx.restore();
  }

  /* ---------- hook the renderer ---------- */
  RT.layoutChecklist = clLayout;
  RT.drawChecklistText = clDrawText;
  RT.checkboxHit = function (el, x, y) {
    const m = clLayout(el);
    for (let i = 0; i < m.rows.length; i++) {
      const b = m.rows[i].box;
      if (x >= b.x - 5 && x <= b.x + b.s + 5 && y >= b.y - 5 && y <= b.y + b.s + 5) return i;
    }
    return -1;
  };
  RT.checklistItemAt = function (el, x, y) {
    const m = clLayout(el);
    for (let i = 0; i < m.rows.length; i++) {
      const r = m.rows[i];
      if (y >= r.top - 4 && y <= r.top + r.h + 8) return i;
    }
    return -1;
  };

  /* ---------- item editor ---------- */
  function clFinish(save) {
    const cur = RT.editing;
    if (!cur || !cur.cl) return false;
    const el = cur.el, i = cur.item, ta = cur.ta;
    if (save && el.items[i]) {
      el.items[i].text = ta.value.replace(/\r\n?/g, '\n');
      if (!el.items[i].text.trim() && el.items.length > 1) el.items.splice(i, 1);
    }
    RT.editing = null;
    el._editing = false;
    ta.remove();
    bump(el);
    return true;
  }
  window.clFinish = clFinish;

  function editItem(el, i, opts) {
    opts = opts || {};
    clNorm(el);
    if (!el.items.length) el.items.push({ text: '', checked: false, level: 0 });
    i = Math.max(0, Math.min(el.items.length - 1, i));
    if (RT.editing) { if (RT.editing.cl) clFinish(true); else if (typeof commitEdit === 'function') commitEdit(); }
    const m = clLayout(el);
    const r = m.rows[i];
    if (!r) return;
    const z = Math.max(S.camera.zoom, 0.15);
    const ta = document.createElement('textarea');
    ta.className = 'inline-editor';
    ta.value = opts.value != null ? opts.value : (el.items[i].text || '');
    const arabic = isArabic(ta.value);
    ta.dir = arabic ? 'rtl' : 'ltr';
    ta.style.color = el.stroke || S.ink;
    ta.style.caretColor = el.stroke || S.ink;
    const left = el.rtl ? r.textX - r.textW : r.textX;
    const p = worldToScreen(left, r.top);
    ta.style.left = Math.round(p.x) + 'px';
    ta.style.top = Math.round(p.y) + 'px';
    ta.style.width = Math.max(90, r.textW * z + 16) + 'px';
    ta.style.fontSize = (CL_FS(el) * z) + 'px';
    ta.style.fontFamily = fontStack(el.fontFamily);
    ta.style.fontWeight = el.fontWeight || 400;
    ta.style.lineHeight = '1.3';
    ta.style.textAlign = el.rtl ? 'right' : 'left';
    ta.style.padding = '0 2px';
    editorHost.appendChild(ta);
    RT.editing = { el: el, item: i, cl: true, ta: ta };
    el._editing = true;
    requestRender();
    ta.focus();
    autoGrow(ta);
    const caret = opts.caret != null ? opts.caret : (opts.caretEnd ? ta.value.length : ta.value.length);
    try { ta.setSelectionRange(caret, caret); } catch (err) { /* ignore */ }

    ta.addEventListener('input', () => {
      autoGrow(ta);
      el.items[i].text = ta.value.replace(/\r\n?/g, '\n');
      bump(el);
      requestRender();
    });

    ta.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      const val = ta.value;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        clFinish(true);
        RT.afterChange(true);
        return;
      }
      if (ev.key === 'Enter' && !ev.shiftKey && !ev.altKey) {
        ev.preventDefault();
        const pos = ta.selectionStart == null ? val.length : ta.selectionStart;
        const before = val.slice(0, pos), after = val.slice(pos);
        el.items[i].text = before;
        const lvl = el.items[i].level || 0;
        clFinish(false);
        el.items.splice(i + 1, 0, { text: after, checked: false, level: lvl });
        bump(el);
        RT.afterChange(true);
        editItem(el, i + 1, { caret: 0 });
        return;
      }
      if (ev.key === 'Tab') {
        ev.preventDefault();
        const delta = ev.shiftKey ? -1 : 1;
        el.items[i].level = Math.max(0, Math.min(6, (el.items[i].level || 0) + delta));
        el.items[i].text = val;
        const pos = ta.selectionStart;
        bump(el);
        clFinish(false);
        RT.afterChange(true);
        editItem(el, i, { caret: pos });
        return;
      }
      if (ev.key === 'Backspace' || ev.key === 'Delete') {
        const pos = ta.selectionStart, pos2 = ta.selectionEnd;
        const atStart = ev.key === 'Backspace' && pos === 0 && pos2 === 0;
        const atEnd = ev.key === 'Delete' && pos === val.length && pos2 === val.length;
        if (!atStart && !atEnd) return;
        ev.preventDefault();
        el.items[i].text = val;
        if (!val.trim()) {
          if (el.items.length > 1) {
            clFinish(false);
            el.items.splice(i, 1);
            bump(el);
            RT.afterChange(true);
            editItem(el, i > 0 ? i - 1 : 0, { caretEnd: true });
          } else if ((el.items[i].level || 0) > 0) {
            el.items[i].level--;
            bump(el);
            RT.afterChange(true);
            editItem(el, i, { caret: 0 });
          }
          return;
        }
        if (i > 0) {
          const prev = el.items[i - 1];
          const joinAt = (prev.text || '').length;
          prev.text = (prev.text || '') + val;
          clFinish(false);
          el.items.splice(i, 1);
          bump(el);
          RT.afterChange(true);
          editItem(el, i - 1, { caret: joinAt });
        }
        return;
      }
      if (ev.key === 'ArrowUp' && ta.selectionStart === 0 && i > 0) {
        ev.preventDefault();
        el.items[i].text = val;
        clFinish(false);
        editItem(el, i - 1, { caretEnd: true });
        return;
      }
      if (ev.key === 'ArrowDown' && ta.selectionStart === val.length && i < el.items.length - 1) {
        ev.preventDefault();
        el.items[i].text = val;
        clFinish(false);
        editItem(el, i + 1, { caretEnd: true });
      }
    }, true);

    ta.addEventListener('paste', (ev) => {
      const dt = ev.clipboardData || window.clipboardData;
      const txt = dt ? dt.getData('text') : '';
      if (!txt || !/[\r\n]/.test(txt)) return;
      ev.preventDefault();
      const clean = txt.replace(/\r\n?/g, '\n').split('\n')
        .map((s) => s.replace(/^\s*(?:[-*•+]|\d+[.)\-]|[a-zA-Z][.)])\s+/, '').replace(/\s+$/, ''))
        .filter((s) => s.trim().length);
      if (!clean.length) return;
      const pos = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
      const head = ta.value.slice(0, pos) + clean[0];
      el.items[i].text = head;
      const lvl = el.items[i].level || 0;
      clFinish(false);
      const extra = clean.slice(1).map((t) => ({ text: t, checked: false, level: lvl }));
      el.items.splice.apply(el.items, [i + 1, 0].concat(extra));
      bump(el);
      RT.afterChange(true);
      editItem(el, i + extra.length, { caretEnd: true });
    });

    ta.addEventListener('blur', () => { if (RT.editing && RT.editing.ta === ta) { clFinish(true); RT.afterChange(true); } });
  }
  RT.editChecklistItem = editItem;

  const _startTextEdit = RT.startTextEdit;
  RT.startTextEdit = function (el, opts) {
    if (el && el.type === 'checklist' && opts && opts.item != null) {
      editItem(el, opts.item, { value: opts.value });
      return;
    }
    return _startTextEdit(el, opts);
  };

  /* ---------- delete buttons + drag reorder ---------- */
  const _drawSelection = RT.drawSelection;
  RT.drawSelection = function () {
    _drawSelection();
    const sel = selectedEls();
    if (sel.length !== 1) return;
    const el = sel[0];
    if (!el || el.type !== 'checklist') return;
    const m = clLayout(el);
    ctx.save();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    m.rows.forEach((r) => {
      const p = clDelSpot(el, r);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(224,49,49,.85)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - 3.4, p.y - 3.4); ctx.lineTo(p.x + 3.4, p.y + 3.4);
      ctx.moveTo(p.x + 3.4, p.y - 3.4); ctx.lineTo(p.x - 3.4, p.y + 3.4);
      ctx.strokeStyle = '#e03131';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });
    ctx.restore();
  };

  let clDrag = null;
  function clIndexAtY(el, wy) {
    const m = clLayout(el);
    let best = 0, bestD = Infinity;
    m.rows.forEach((r, k) => {
      const c = r.top + r.h / 2;
      const d = Math.abs(c - wy);
      if (d < bestD) { bestD = d; best = k; }
    });
    return best;
  }

  window.addEventListener('pointerdown', (ev) => {
    if (ev.target !== canvas) return;
    if (S.tool !== 'select' || ev.button !== 0) return;
    if (typeof RT.editing !== 'undefined' && RT.editing) return;
    if (typeof anyModalOpen === 'function' && anyModalOpen()) return;
    if (typeof startOpen === 'function' && startOpen()) return;
    const w = screenToWorld(ev.clientX, ev.clientY);
    const el = hitTop(w.x, w.y, 9 / S.camera.zoom);
    if (!el || el.type !== 'checklist') return;
    const selectedOne = S.selection.length === 1 && S.selection[0] === el.id;
    if (selectedOne) {
      const m = clLayout(el);
      for (let i = 0; i < m.rows.length; i++) {
        const p = clDelSpot(el, m.rows[i]);
        if (Math.hypot(p.x - ev.clientX, p.y - ev.clientY) < 12) {
          ev.preventDefault(); ev.stopPropagation();
          History.push();
          el.items.splice(i, 1);
          if (!el.items.length) el.items.push({ text: '', checked: false, level: 0 });
          bump(el);
          RT.afterChange(true);
          return;
        }
      }
    }
    if (!selectedOne) return;
    if (RT.checkboxHit(el, w.x, w.y) >= 0) return;
    const idx = RT.checklistItemAt(el, w.x, w.y);
    if (idx < 0) return;
    ev.preventDefault(); ev.stopPropagation();
    History.push();
    clDrag = { el: el, cur: idx, y: ev.clientY };
    canvas.style.cursor = 'grabbing';
  }, true);

  window.addEventListener('pointermove', (ev) => {
    if (!clDrag) return;
    ev.preventDefault();
    ev.stopPropagation();
    const el = clDrag.el;
    const w = screenToWorld(ev.clientX, ev.clientY);
    const to = clIndexAtY(el, w.y);
    if (to !== clDrag.cur && to >= 0 && to < el.items.length) {
      const it = el.items.splice(clDrag.cur, 1)[0];
      el.items.splice(to, 0, it);
      clDrag.cur = to;
      bump(el);
      RT.afterChange(false);
    }
  }, true);

  window.addEventListener('pointerup', (ev) => {
    if (!clDrag) return;
    ev.preventDefault();
    ev.stopPropagation();
    clDrag = null;
    canvas.style.cursor = 'default';
    requestRender();
    RT.afterChange(true);
  }, true);

}
