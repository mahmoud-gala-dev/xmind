/* ui/panels.js — لوحة الخصائص (props) */
import { RT } from '../runtime.js';
import { $, $$, FILLS, FONTS, PALETTE, S, clamp } from '../state.js';
import { History } from '../history.js';
import { boundsOf, worldToScreen } from '../geometry.js';
import { bump } from '../elements.js';
import { layoutText } from '../text-layout.js';
import { selectedEls } from '../hit.js';
import { bringToFront, deleteSelection, duplicateSelection, sendToBack } from '../selection.js';
import { VW, requestRender } from '../render/canvas.js';
import { CELL_ALIGN_DEFAULT, cellAlignOf, cellSelRange, ensureCellAlign, setCellAlign } from '../render/elements.js';
import { svgIcon, toast } from './toolbar.js';
import { scheduleSave } from '../storage.js';
import { updateUndoUI } from './zoom.js';
import { TEXT_COLORS } from '../extras/zoom.js';
import { scaleTableTo } from '../extras/tables.js';

function refreshProps() {
  const panel = $('#props');
  const sel = selectedEls();
  if (!sel.length && RT.panelClosed) { panel.classList.remove('open'); panel.innerHTML = ''; return; }
  panel.classList.add('open');
  if (sel.length) {
    const b = boundsOf(sel);
    const c = worldToScreen(b.x + b.w / 2, b.y + b.h / 2);
    panel.classList.toggle('right', c.x < VW / 2);
  } else {
    panel.classList.remove('right');
  }
  panel.innerHTML = sel.length ? selectionPanel(sel) : defaultsPanel();
}

function swatchRow(colors, current, k) {
  return `<div class="swatches">${colors.map((c) => {
    const isNone = c === 'transparent';
    return `<button class="sw ${isNone ? 'none' : ''} ${c === current ? 'sel' : ''}" data-k="${k}" data-v="${c}" style="${isNone ? '' : 'background:' + c}" title="${c}"></button>`;
  }).join('')}</div>`;
}

function defaultsPanel() {
  return `
  <div class="row" style="justify-content:space-between;align-items:center">
    <h3 style="margin:0">افتراضي / Defaults</h3>
    <button class="icon-btn sm" data-act="closePanel" title="إغلاق">${svgIcon('x')}</button>
  </div>
  <h3>لون القلم / Ink</h3>${swatchRow(PALETTE, S.ink, 'ink')}
  <h3>لون التعبئة / Fill</h3>${swatchRow(FILLS, S.fill, 'fill')}
  <h3>سماكة الخط / Stroke <b class="mini" id="swVal">${S.strokeWidth}</b></h3>
  <input type="range" min="1" max="8" step="0.5" value="${S.strokeWidth}" data-k="strokeWidth">
  <h3>خشونة الرسم / Roughness <b class="mini" id="rgVal">${S.roughness}</b></h3>
  <input type="range" min="0" max="3" step="0.1" value="${S.roughness}" data-k="roughness">
  <h3>لون الكتابة / Text color</h3>${swatchRow(TEXT_COLORS, S.ink, 'ink')}
  <h3>الخط / Font</h3>
  <select data-k="fontFamily">${FONTS.map((f) => `<option value="${f.id}" ${f.id === S.fontFamily ? 'selected' : ''}>${f.ar}</option>`).join('')}</select>
  <h3>حجم الخط / Font size <b class="mini" id="fsVal">${S.fontSize}px</b></h3>
  <div class="stepper">
    <button data-act="fsDown" title="أصغر / Smaller">A−</button>
    <input type="number" min="8" max="240" step="1" value="${S.fontSize}" data-k="fontSize" aria-label="حجم الخط">
    <button data-act="fsUp" title="أكبر / Bigger">A+</button>
    <span class="unit">px</span>
  </div>
  <input type="range" min="8" max="200" step="1" value="${S.fontSize}" data-k="fontSize" style="margin-top:8px">
  <p class="mini" style="margin-top:14px;line-height:1.7">دبل كليك على اللوحة يكتب نص حر، أو اضغط <b>T</b> واكتب في أي مكان.<br>Double-click the board for free text, or press T.</p>`;
}

function selectionPanel(sel) {
  const one = sel.length === 1 ? sel[0] : null;
  const typeName = {
    rect: 'مستطيل / Rectangle', ellipse: 'دائرة / Ellipse', diamond: 'معين / Diamond',
    line: 'خط / Line', arrow: 'سهم / Arrow', text: 'نص / Text', table: 'جدول / Table',
    checklist: 'قائمة / Checklist', icon: 'أيقونة / Icon', image: 'صورة / Image', freedraw: 'رسم حر / Drawing'
  }[one ? one.type : 'multi'] || (sel.length + ' عناصر / items');
  const showFill = !one || ['rect', 'ellipse', 'diamond', 'table', 'checklist', 'icon', 'image'].includes(one.type);
  const isText = sel.some((e) => e.type === 'text');
  const stroke = one ? one.stroke : S.ink;
  const fill = one ? one.fill : S.fill;
  let cellCur = { h: 'right', v: 'middle' };
  let cellLabel = 'كل الخلايا / all cells';
  if (one && one.type === 'table') {
    const rg = cellSelRange(one);
    if (rg) {
      cellCur = cellAlignOf(one, rg.r0, rg.c0);
      const n = (rg.r1 - rg.r0 + 1) * (rg.c1 - rg.c0 + 1);
      cellLabel = n > 1 ? (n + ' خلايا / cells') : (rg.r0 + 1) + '·' + (rg.c0 + 1);
    }
  }
  return `
  <div class="row" style="justify-content:space-between;align-items:center">
    <h3 style="margin:0">${typeName}</h3>
    <button class="icon-btn sm" data-act="closePanel" title="إغلاق">${svgIcon('x')}</button>
  </div>
  <h3>لون القلم / Color</h3>${swatchRow(PALETTE, stroke, 'stroke')}
  ${showFill ? `<h3>التعبئة / Fill</h3>${swatchRow(FILLS, fill, 'fill')}
  <div class="seg" style="margin-top:6px">
    <button class="chip ${(one ? one.fillStyle : S.fillStyle) === 'hachure' ? 'sel' : ''}" data-k="fillStyle" data-v="hachure">تظليل / Hachure</button>
    <button class="chip ${(one ? one.fillStyle : S.fillStyle) === 'solid' ? 'sel' : ''}" data-k="fillStyle" data-v="solid">صلب / Solid</button>
  </div>` : ''}
  <h3>سماكة الخط / Stroke <b class="mini" id="swVal">${one ? one.strokeWidth : S.strokeWidth}</b></h3>
  <input type="range" min="1" max="8" step="0.5" value="${one ? one.strokeWidth : S.strokeWidth}" data-k="strokeWidth">
  <h3>خشونة الرسم / Roughness <b class="mini" id="rgVal">${one ? (one.roughness == null ? S.roughness : one.roughness) : S.roughness}</b></h3>
  <input type="range" min="0" max="3" step="0.1" value="${one ? (one.roughness == null ? S.roughness : one.roughness) : S.roughness}" data-k="roughness">
  <button class="btn ghost sm" data-act="sketchify" style="margin-top:8px">خشونة افتراضية / Sketch style</button>
  <h3>الشفافية / Opacity</h3>
  <input type="range" min="0.15" max="1" step="0.05" value="${one ? (one.opacity == null ? 1 : one.opacity) : 1}" data-k="opacity">
  ${one && one.link ? `<h3>شكل السهم / Arrow style</h3>
  <div class="seg" style="margin-top:6px">
    <button class="chip ${(one.link.style || 'elbow') === 'elbow' ? 'sel' : ''}" data-act="linkStyle" data-v="elbow">زوايا / Elbow</button>
    <button class="chip ${one.link.style === 'wave' ? 'sel' : ''}" data-act="linkStyle" data-v="wave">تموجات دائرية / Round</button>
  </div>` : ''}
  ${isText ? `<h3>لون الكتابة / Text color</h3>${swatchRow(TEXT_COLORS, stroke, 'stroke')}
  <h3>الخط / Font</h3>
  <select data-k="fontFamily">${FONTS.map((f) => `<option value="${f.id}" ${one && one.fontFamily === f.id ? 'selected' : ''}>${f.ar}</option>`).join('')}</select>
  <h3>حجم الخط / Font size <b class="mini" id="fsVal">${(one && one.fontSize) || S.fontSize}px</b></h3>
  <div class="stepper">
    <button data-act="fsDown" title="أصغر / Smaller">A−</button>
    <input type="number" min="8" max="240" step="1" value="${(one && one.fontSize) || S.fontSize}" data-k="fontSize" aria-label="حجم الخط">
    <button data-act="fsUp" title="أكبر / Bigger">A+</button>
    <span class="unit">px</span>
  </div>
  <input type="range" min="8" max="200" step="1" value="${(one && one.fontSize) || S.fontSize}" data-k="fontSize" style="margin-top:8px">
  <div class="seg" style="margin-top:6px">
    <button class="chip ${one && one.fontWeight === 700 ? 'sel' : ''}" data-k="fontWeight" data-v="700"><b>B</b></button>
    <button class="chip ${one && one.fontStyle === 'italic' ? 'sel' : ''}" data-k="fontStyle" data-v="italic"><i>I</i></button>
    <button class="chip ${one && one.textAlign === 'right' ? 'sel' : ''}" data-k="textAlign" data-v="right">يمين</button>
    <button class="chip ${one && one.textAlign === 'center' ? 'sel' : ''}" data-k="textAlign" data-v="center">وسط</button>
    <button class="chip ${one && one.textAlign === 'left' ? 'sel' : ''}" data-k="textAlign" data-v="left">يسار</button>
  </div>` : ''}
  ${one && one.type === 'table' ? `  <h3>محاذاة الخلايا / Cell alignment <b class="mini">${cellLabel}</b></h3>
  <div class="seg" style="margin-top:6px">
    <button class="chip ${cellCur.h === 'right' ? 'sel' : ''}" data-act="cellAlignH" data-v="right">يمين</button>
    <button class="chip ${cellCur.h === 'center' ? 'sel' : ''}" data-act="cellAlignH" data-v="center">وسط</button>
    <button class="chip ${cellCur.h === 'left' ? 'sel' : ''}" data-act="cellAlignH" data-v="left">يسار</button>
  </div>
  <div class="seg" style="margin-top:6px">
    <button class="chip ${cellCur.v === 'top' ? 'sel' : ''}" data-act="cellAlignV" data-v="top">فوق</button>
    <button class="chip ${cellCur.v === 'middle' ? 'sel' : ''}" data-act="cellAlignV" data-v="middle">وسط</button>
    <button class="chip ${cellCur.v === 'bottom' ? 'sel' : ''}" data-act="cellAlignV" data-v="bottom">تحت</button>
  </div>
  <p class="mini" style="margin:6px 0 0;line-height:1.7">دوس على خلية تحددها · اسحب لتحديد أكتر من خلية · من غير تحديد = كل الخلايا</p>
<h3>حجم الجدول / Table size <b class="mini" id="tsVal">${one.tableScale || 100}%</b></h3>
  <div class="stepper">
    <button data-act="tblSmaller" title="تصغير الجدول / Smaller table">−</button>
    <input type="number" min="40" max="250" step="5" value="${one.tableScale || 100}" data-k="tableScale" aria-label="حجم الجدول">
    <button data-act="tblBigger" title="تكبير الجدول / Bigger table">+</button>
    <span class="unit">%</span>
  </div>
  <input type="range" min="40" max="250" step="5" value="${one.tableScale || 100}" data-k="tableScale" style="margin-top:8px">
  <h3>حجم كتابة الجدول / Table text <b class="mini" id="tfVal">${one.fontSize}px</b></h3>
  <div class="stepper">
    <button data-act="tfDown" title="خط أصغر / Smaller text">A−</button>
    <input type="number" min="8" max="64" step="1" value="${one.fontSize}" data-k="fontSize" aria-label="حجم خط الجدول">
    <button data-act="tfUp" title="خط أكبر / Bigger text">A+</button>
    <span class="unit">px</span>
  </div>
  <h3>الصفوف والأعمدة / Rows &amp; columns</h3>
  <div class="row wrap">
    <button class="btn ghost sm" data-act="addRow">+ صف</button>
    <button class="btn ghost sm" data-act="delRow">− صف</button>
    <button class="btn ghost sm" data-act="addCol">+ عمود</button>
    <button class="btn ghost sm" data-act="delCol">− عمود</button>
  </div>` : ''}
  ${one && one.type === 'checklist' ? `<h3>القائمة / Checklist</h3>
  <div class="row wrap">
    <button class="btn ghost sm" data-act="addItem">+ بند</button>
    <button class="btn ghost sm" data-act="delItem">− بند</button>
    <button class="btn ghost sm" data-act="clNumber">${one.numbered ? '✓ ' : ''}ترقيم تلقائي / Numbers</button>
  </div>
  <p class="mini" style="margin-top:8px;line-height:1.7">دبل كليك على بند = تعديل · Enter = بند جديد · Shift+Enter = سطر جوه البند · Tab / Shift+Tab = مستوى أعمق/أعلى · Backspace في بند فاضي = يشيله · اسحب البند لترتيبه · اضغط المربع = تعليم</p>` : ''}
  <h3>ترتيب / Order</h3>
  <div class="row wrap">
    <button class="btn ghost sm" data-act="front">للأمام</button>
    <button class="btn ghost sm" data-act="back">للخلف</button>
  </div>
  <div class="row-btns" style="margin-top:14px">
    <button class="btn ghost" data-act="duplicate">تكرار</button>
    <button class="btn danger" data-act="delete">حذف</button>
  </div>`;
}

function setPropOn(el, k, v) {
  if (k === 'tableScale') { if (el.type === 'table') scaleTableTo(el, v); return; }
  if (k === 'fontSize') v = Number(v);
  if (k === 'strokeWidth' || k === 'roughness' || k === 'opacity') v = Number(v);
  if (k === 'fontWeight') v = Number(v);
  el[k] = v;
  if (k === 'fontFamily' || k === 'fontSize' || k === 'fontWeight' || k === 'fontStyle') {
    if (el.type === 'text') layoutText(el);
    if (el.type === 'table' || el.type === 'checklist') el._m = null;
  }
  if (k === 'textAlign' && el.type === 'text') layoutText(el);
  bump(el);
}

function syncPanelSel(k, v) {
  $$('#props [data-k]').forEach((el) => {
    if (el.dataset.k !== k) return;
    if (el.classList.contains('sw') || el.classList.contains('chip')) el.classList.toggle('sel', String(el.dataset.v) === String(v));
  });
}

function applyProp(k, v) {
  const sel = selectedEls();
  if (!sel.length) {
    S[k] = (k === 'fontSize' || k === 'strokeWidth' || k === 'roughness') ? Number(v) : v;
    if (k === 'stroke') S.ink = v;
    if (k === 'fill') S.fill = v;
    syncPanelSel(k, v);
    requestRender();
    scheduleSave();
    return;
  }
  const now = Date.now();
  if (now - RT.lastPropPush > 700) { History.push(); RT.lastPropPush = now; }
  sel.forEach((el) => setPropOn(el, k, v));
  syncPanelSel(k, v);
  requestRender();
  updateUndoUI();
  scheduleSave();
}

function onPanelClick(e) {
  const b = e.target.closest('[data-act]');
  if (b) {
    const act = b.dataset.act;
    if (act === 'closePanel') { RT.panelClosed = true; refreshProps(); return; }
    if (act === 'delete') return deleteSelection();
    if (act === 'duplicate') return duplicateSelection();
    if (act === 'sketchify') {
      History.push();
      const list = selectedEls();
      (list.length ? list : S.elements).forEach((el) => {
        el.roughness = 1.7;
        if (el.fill && el.fill !== 'transparent') el.fillStyle = 'hachure';
        if (el.type === 'text' && el.bm && el.bm.box) el.bm.rough = 1.7;
        bump(el);
      });
      RT.afterChange(true);
      refreshProps();
      toast('رجع ستايل الخربشة / Sketch style restored');
      return;
    }
    if (act === 'linkStyle') {
      History.push();
      const st = b.dataset.v;
      selectedEls().forEach((el) => { if (el.link) { el.link.style = st; el._cache = null; } });
      RT.afterChange(true);
      refreshProps();
      toast(st === 'wave' ? 'شكل السهم: تموجات دائرية / Round' : 'شكل السهم: زوايا / Elbow');
      return;
    }
    if (act === 'front') { History.push(); return bringToFront(); }
    if (act === 'back') { History.push(); return sendToBack(); }
    if (act === 'fsUp' || act === 'fsDown') {
      const targets = selectedEls().filter((e) => e.type === 'text' || e.type === 'table' || e.type === 'checklist');
      if (!targets.length) return;
      History.push();
      targets.forEach((e) => {
        const step = act === 'fsUp' ? 2 : -2;
        setPropOn(e, 'fontSize', clamp(Math.round((e.fontSize || S.fontSize) + step), 8, 240));
      });
      RT.afterChange(true);
      return;
    }
    if (act === 'tblBigger' || act === 'tblSmaller') {
      const tbl = selectedEls().filter((e) => e.type === 'table')[0];
      if (!tbl) return;
      History.push();
      scaleTableTo(tbl, (tbl.tableScale || 100) + (act === 'tblBigger' ? 10 : -10));
      RT.afterChange(true);
      return;
    }
    if (act === 'tfUp' || act === 'tfDown') {
      const tbl = selectedEls().filter((e) => e.type === 'table')[0];
      if (!tbl) return;
      History.push();
      setPropOn(tbl, 'fontSize', clamp(Math.round(tbl.fontSize + (act === 'tfUp' ? 1 : -1)), 8, 64));
      RT.afterChange(true);
      return;
    }
    const el = selectedEls()[0];
    if (!el) return;
    History.push();
    if (act === 'cellAlignH' || act === 'cellAlignV') {
      if (el.type !== 'table') return;
      const v = b.dataset.v;
      const rg = cellSelRange(el);
      const r0 = rg ? rg.r0 : 0, r1 = rg ? rg.r1 : el.rows - 1;
      const c0 = rg ? rg.c0 : 0, c1 = rg ? rg.c1 : el.cols - 1;
      ensureCellAlign(el);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) setCellAlign(el, r, c, act === 'cellAlignH' ? v : null, act === 'cellAlignV' ? v : null);
      }
      bump(el);
      RT.afterChange(true);
      refreshProps();
      return;
    }
    if (act === 'addRow') {
      el.rows++; el.rowH.push(el.rowH[el.rowH.length - 1] || 50);
      el.cells.push(Array.from({ length: el.cols }, () => ''));
      el.h += el.rowH[el.rowH.length - 1];
      if (el.type === 'table') { ensureCellAlign(el); el.cellAlign.push(Array.from({ length: el.cols }, () => CELL_ALIGN_DEFAULT)); }
      bump(el);
    }
    if (act === 'delRow' && el.rows > 1) {
      el.rows--; el.h -= el.rowH.pop(); el.cells.pop();
      if (Array.isArray(el.cellAlign)) el.cellAlign.splice(el.rows, 1);
      bump(el);
    }
    if (act === 'addCol') {
      el.cols++; el.colW.push(el.colW[el.colW.length - 1] || 100);
      el.cells.forEach((r) => r.push(''));
      el.w += el.colW[el.colW.length - 1];
      if (Array.isArray(el.cellAlign)) el.cellAlign.forEach((row) => row.push(CELL_ALIGN_DEFAULT));
      bump(el);
    }
    if (act === 'delCol' && el.cols > 1) {
      el.cols--; el.w -= el.colW.pop(); el.cells.forEach((r) => r.pop());
      if (Array.isArray(el.cellAlign)) el.cellAlign.forEach((row) => row.length = el.cols);
      bump(el);
    }
    if (act === 'addItem') {
      const lvl = el.items.length ? (el.items[el.items.length - 1].level || 0) : 0;
      el.items.push({ text: '', checked: false, level: lvl });
      bump(el);
      RT.afterChange(true);
      if (typeof RT.editChecklistItem === 'function') RT.editChecklistItem(el, el.items.length - 1, {});
      return;
    }
    if (act === 'clNumber') { el.numbered = !el.numbered; bump(el); }
    if (act === 'delItem' && el.items.length > 1) { el.items.pop(); bump(el); }
    RT.afterChange(true);
    return;
  }
  const sw = e.target.closest('[data-k][data-v]');
  if (sw) applyProp(sw.dataset.k, sw.dataset.v);
}

function onPanelInput(e) {
  const t = e.target;
  if (t.dataset.k && t.type === 'range') {
    applyProp(t.dataset.k, t.value);
    const lbl = $('#swVal');
    if (lbl && t.dataset.k === 'strokeWidth') lbl.textContent = t.value;
    const rg = $('#rgVal');
    if (rg && t.dataset.k === 'roughness') rg.textContent = t.value;
    if (t.dataset.k === 'fontSize') {
      const fs = $('#fsVal'); if (fs) fs.textContent = t.value + 'px';
      const tf = $('#tfVal'); if (tf) tf.textContent = t.value + 'px';
    }
    if (t.dataset.k === 'tableScale') {
      const ts = $('#tsVal'); if (ts) ts.textContent = t.value + '%';
    }
  } else if (t.dataset.k && (t.tagName === 'SELECT' || t.tagName === 'INPUT')) {
    applyProp(t.dataset.k, t.value);
    if (t.dataset.k === 'fontSize') {
      const fs = $('#fsVal'); if (fs) fs.textContent = t.value + 'px';
      const tf = $('#tfVal'); if (tf) tf.textContent = t.value + 'px';
    }
    if (t.dataset.k === 'tableScale') {
      const ts = $('#tsVal'); if (ts) ts.textContent = t.value + '%';
    }
  }
}

export { applyProp, defaultsPanel, onPanelClick, onPanelInput, refreshProps, selectionPanel, setPropOn, swatchRow, syncPanelSel };
