/* ui/context-menu.js — قائمة كليك يمين / ضغط مطوّل */
import { RT } from '../runtime.js';
import { S, canvas, randInt, uid } from '../state.js';
import { History, strip } from '../history.js';
import { screenToWorld } from '../geometry.js';
import { bump, makeChecklist, makeLine, makeShape, makeTable, makeText } from '../elements.js';
import { layoutText } from '../text-layout.js';
import { getEl, hitTop, selectedEls } from '../hit.js';
import { bringToFront, deleteSelection, duplicateSelection, sendToBack } from '../selection.js';
import { requestRender } from '../render/canvas.js';
import { tableX, tableY } from '../render/elements.js';
import { elBounds, syncAttached } from '../render/overlay.js';
import { UI, pointers, setTool } from '../interact/pointer.js';
import { commitEdit, createTextAt } from '../editor/text.js';
import { addLabelToLine, tableCellAt } from '../editor/targets.js';
import { svgIcon, toast } from './toolbar.js';
import { applyProp } from './panels.js';
import { buildBgGrid, openIconModal, openModal } from './modals.js';
import { exportJSON } from '../storage.js';
import { fitToScreen, resetZoom } from './zoom.js';
import { SHAPES, startOpen } from '../shapes.js';
import { anyModalOpen } from '../templates.js';
import { exportPNG } from '../export/png.js';

(function () {
  var STROKES = ['#1f2430', '#e03131', '#f08c00', '#2f9e44', '#1c7ed6', '#7048e8', '#c2255c', '#868e96'];
  var FILLCOLORS = ['transparent', '#ffec99', '#b2f2bb', '#a5d8ff', '#ffc9c9', '#d0bfff', '#ffd8a8', '#e9ecef'];
  var STYLE_KEYS = ['stroke', 'fill', 'fillStyle', 'strokeWidth', 'roughness', 'opacity', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'textAlign'];

  var menuEl = null;
  var clip = null;         // copied elements
  var styleClip = null;    // copied style
  var isOpen = false;
  var anchor = { x: 0, y: 0 };
  var targetEl = null;
  var openedAt = 0;

  function m() { return menuEl || (menuEl = document.getElementById('ctxMenu')); }
  function ic(n) { return (typeof svgIcon === 'function' && n) ? svgIcon(n) : ''; }
  function item(act, icon, label, kb, o) {
    o = o || {};
    return '<button type="button" class="citem' + (o.danger ? ' danger' : '') + '" role="menuitem" data-act="' + act + '"' +
      (o.disabled ? ' disabled' : '') + '><span class="ic">' + ic(icon) + '</span><span class="lb">' + label + '</span>' +
      (kb ? '<span class="kb">' + kb + '</span>' : '') + '</button>';
  }
  function sec(t) { return '<div class="csec">' + t + '</div>'; }
  function sep() { return '<div class="csep"></div>'; }
  function shapeBtn(act, val, icon, label) {
    return '<button type="button" class="cshape" data-act="' + act + '" data-val="' + val + '">' +
      '<span class="ic">' + ic(icon) + '</span><span class="lb">' + label + '</span></button>';
  }
  function toolItem(id, icon, label, kb) {
    var active = S.tool === id;
    return '<button type="button" class="citem ctool' + (active ? ' active' : '') + '" role="menuitemradio" aria-checked="' + active + '" aria-keyshortcuts="' + kb + '" data-act="tool" data-val="' + id + '">' +
      '<span class="ic">' + ic(icon) + '</span><span class="lb">' + label + '</span>' +
      '<span class="kb">' + (active ? '✓ ' : '') + kb + '</span></button>';
  }
  function swatches(act, colors, cur) {
    return '<div class="csw">' + colors.map(function (c) {
      var none = (c === 'transparent');
      return '<button type="button" class="sw' + (none ? ' none' : '') + (String(cur) === c ? ' sel' : '') +
        '" data-act="' + act + '" data-val="' + c + '" title="' + (none ? 'بدون لون / None' : c) + '"' +
        (none ? '' : ' style="background:' + c + '"') + '></button>';
    }).join('') + '</div>';
  }
  function stepper(label, minusAct, plusAct) {
    return '<div class="crow"><span class="clab">' + label + '</span>' +
      '<button type="button" class="cbtn" data-act="' + minusAct + '" title="أصغر">−</button>' +
      '<button type="button" class="cbtn" data-act="' + plusAct + '" title="أكبر">+</button></div>';
  }

  /* ------------------------------ menus ------------------------------- */
  function boardHTML() {
    var shapes = [
      ['rect', 'square', 'مستطيل'], ['ellipse', 'circle', 'دائرة'], ['diamond', 'diamond', 'معين'],
      ['arrow', 'arrow-up-right', 'سهم'], ['line', 'minus', 'خط'], ['text', 'type', 'نص'],
      ['table', 'grid-2x2', 'جدول'], ['checklist', 'list-checks', 'قائمة'], ['sticky', 'sticky-note', 'ملاحظة'],
      ['icon', 'sparkles', 'أيقونة'], ['image', 'frame', 'صورة']
    ];
    return '<div class="chead">اللوحة<span>Board</span></div>' +
      item('paste', 'clipboard-list', 'لصق', 'Ctrl+V', { disabled: !clip }) +
      sep() + sec('الأدوات / Tools') +
      toolItem('select', 'pointer', 'تحديد / Select', 'V') +
      toolItem('hand', 'hand', 'تحريك اللوحة / Pan', 'H') +
      sep() + sec('إضافة / Add') +
      '<div class="cgrid three">' + shapes.map(function (s) { return shapeBtn('insert', s[0], s[1], s[2]); }).join('') + '</div>' +
      sep() +
      '<div class="cgrid">' +
      shapeBtn('selectAll', '', 'square-check-big', 'تحديد الكل') +
      shapeBtn('fit', '', 'scan-line', 'ملاءمة الشاشة') +
      shapeBtn('zoomReset', '', 'locate', 'تكبير 100%') +
      shapeBtn('bg', '', 'grid-2x2', 'الخلفية') +
      '</div>' +
      sep() +
      '<div class="cgrid three">' +
      shapeBtn('exportPng', '', 'download', 'PNG') +
      shapeBtn('exportJson', '', 'save', 'JSON') +
      shapeBtn('importJson', '', 'upload', 'استيراد') +
      '</div>';
  }

  function elemHTML(el) {
    var n = S.selection.length;
    var locked = !!(el && el.locked);
    var names = { text: 'نص', table: 'جدول', checklist: 'قائمة', line: 'خط', arrow: 'سهم', icon: 'أيقونة', image: 'صورة', freedraw: 'رسم', rect: 'مستطيل', ellipse: 'دائرة', diamond: 'معين' };
    var head = '<div class="chead">' + (n > 1 ? n + ' عناصر محددة' : (names[el.type] || 'عنصر')) +
      '<span>' + (n > 1 ? n + ' selected' : 'element') + '</span></div>';
    if (locked) {
      return head +
        item('unlock', 'unlock', 'فتح القفل / Unlock') +
        sep() +
        '<div class="cgrid">' +
        shapeBtn('copy', '', 'file-text', 'نسخ') +
        shapeBtn('styleCopy', '', 'sliders-horizontal', 'نسخ التنسيق') +
        '</div>';
    }
    var editable = n === 1 && (el.type === 'text' || el.type === 'table' || el.type === 'checklist' || el.type === 'line' || el.type === 'arrow');
    var html = head;
    if (editable) html += item('edit', 'pencil', 'تحرير النص', 'Enter') + sep();
    html += '<div class="cgrid">' +
      shapeBtn('cut', '', 'scissors', 'قص') +
      shapeBtn('copy', '', 'file-text', 'نسخ') +
      shapeBtn('paste', '', 'clipboard-list', 'لصق') +
      shapeBtn('duplicate', '', 'repeat', 'تكرار') +
      '</div>' +
      item('delete', 'trash-2', 'حذف', 'Del', { danger: true }) +
      sep() + sec('ترتيب / Arrange') +
      '<div class="cgrid">' +
      shapeBtn('front', '', 'layers', 'للأمام') +
      shapeBtn('forward', '', 'arrow-up', 'لأعلى') +
      shapeBtn('backward', '', 'arrow-down', 'لأسفل') +
      shapeBtn('back', '', 'layers', 'للخلف') +
      '</div>' +
      sep() + sec('تنسيق سريع / Quick style') +
      swatches('stroke', STROKES, el.stroke) +
      swatches('fill', FILLCOLORS, el.fill) +
      stepper('حجم الخط / Font size', 'fs-', 'fs+') +
      stepper('سماكة الخط / Stroke', 'sw-', 'sw+') +
      sep() +
      '<div class="cgrid">' +
      shapeBtn('lock', '', 'lock', 'قفل العنصر') +
      shapeBtn('styleCopy', '', 'sliders-horizontal', 'نسخ التنسيق') +
      shapeBtn('stylePaste', '', 'highlighter', 'لصق التنسيق') +
      shapeBtn('icon', '', 'sparkles', 'إضافة أيقونة') +
      '</div>';
    return html;
  }

  /* ---------------------------- open / close --------------------------- */
  function place(cx, cy) {
    var me = m();
    me.style.maxHeight = '';
    me.style.left = '0px';
    me.style.top = '0px';
    var r = me.getBoundingClientRect();
    var pad = 8, vw = window.innerWidth, vh = window.innerHeight;
    var x = cx;
    if (x + r.width > vw - pad) x = cx - r.width;
    x = Math.max(pad, Math.min(x, vw - r.width - pad));
    var natural = r.height;
    var below = vh - pad - cy;
    var above = cy - pad;
    var h = natural, y = cy;
    if (natural > below) {
      if (natural <= above) { y = cy - natural; }
      else if (below >= above) { h = below; y = cy; }
      else { h = above; y = cy - h; }
    }
    if (h < natural) me.style.maxHeight = Math.max(150, h) + 'px';
    me.style.left = Math.round(x) + 'px';
    me.style.top = Math.round(y) + 'px';
  }

  function openAt(cx, cy) {
    if (typeof startOpen === 'function' && startOpen()) return;
    if (typeof anyModalOpen === 'function' && anyModalOpen()) return;
    var now = Date.now();
    if (isOpen && now - openedAt < 450) return;   // long press + native contextmenu double fire
    if (typeof commitEdit === 'function') commitEdit();
    if (isOpen) close();
    openedAt = now;
    anchor = screenToWorld(cx, cy);
    var el = hitTop(anchor.x, anchor.y, 9 / S.camera.zoom, true);
    targetEl = el;
    if (el) {
      if (!el.locked && !S.selection.includes(el.id)) { S.selection = [el.id]; RT.afterChange(true); }
    } else if (S.selection.length) {
      S.selection = [];
      RT.afterChange(true);
    }
    var me = m();
    me.innerHTML = el ? elemHTML(el) : boardHTML();
    me.hidden = false;
    me.scrollTop = 0;
    place(cx, cy);
    isOpen = true;
    var first = me.querySelector('.citem:not(:disabled), .cshape:not(:disabled)');
    if (first && !('ontouchstart' in window)) { try { first.focus({ preventScroll: true }); } catch (e) { } }
  }

  function close() {
    if (!isOpen) return;
    var me = m();
    me.hidden = true;
    me.innerHTML = '';
    isOpen = false;
  }
  window.closeContextMenu = close;

  /* ------------------------------ actions ----------------------------- */
  function stepOrder(dir) {
    if (!S.selection.length) return;
    History.push();
    var arr = S.elements;
    var i;
    if (dir > 0) {
      for (i = arr.length - 2; i >= 0; i--) {
        if (S.selection.includes(arr[i].id) && !S.selection.includes(arr[i + 1].id)) {
          var t = arr[i]; arr[i] = arr[i + 1]; arr[i + 1] = t;
        }
      }
    } else {
      for (i = 1; i < arr.length; i++) {
        if (S.selection.includes(arr[i].id) && !S.selection.includes(arr[i - 1].id)) {
          var t2 = arr[i]; arr[i] = arr[i - 1]; arr[i - 1] = t2;
        }
      }
    }
    RT.afterChange(true);
  }

  function setLocked(lock) {
    var sel;
    if (!lock && targetEl && targetEl.locked) sel = [targetEl];
    else { sel = selectedEls(); if (!sel.length && targetEl) sel = [targetEl]; }
    if (!sel.length) return;
    History.push();
    sel.forEach(function (el) {
      if (lock) el.locked = true; else delete el.locked;
      bump(el);
    });
    S.selection = lock ? [] : sel.map(function (el) { return el.id; });
    RT.afterChange(true);
    toast(lock ? 'اتقفل / Locked' : 'اتفتح / Unlocked');
  }

  function doEdit() {
    var el = targetEl || (S.selection.length === 1 ? getEl(S.selection[0]) : null);
    if (!el) return;
    if (el.type === 'text') { RT.startTextEdit(el); return; }
    if (el.type === 'table') {
      var cell = tableCellAt(el, anchor.x, anchor.y);
      if (!cell) cell = { r: 0, c: 0, x: tableX(el)[0], y: tableY(el)[0], w: el.colW[0], h: el.rowH[0] };
      RT.startTextEdit(el, { cell: { r: cell.r, c: cell.c, x: cell.x, y: cell.y, w: cell.w, h: cell.h }, value: el.cells[cell.r][cell.c] || '' });
      return;
    }
    if (el.type === 'checklist') {
      var i = RT.checklistItemAt(el, anchor.x, anchor.y);
      if (i < 0) i = 0;
      RT.startTextEdit(el, { item: i, value: el.items[i].text });
      return;
    }
    if (el.type === 'line' || el.type === 'arrow') { addLabelToLine(el); }
  }

  function copySel(cut) {
    var sel = selectedEls().filter(function (e) { return !e.locked; });
    if (!sel.length) return;
    clip = sel.map(function (e) { return JSON.parse(JSON.stringify(strip(e))); });
    if (cut) {
      History.push();
      var ids = sel.map(function (e) { return e.id; });
      S.elements = S.elements.filter(function (e) { return ids.indexOf(e.id) < 0; });
      S.elements = S.elements.filter(function (e) { return !(e.type === 'text' && e.attachedTo && !getEl(e.attachedTo)); });
      S.selection = [];
      RT.afterChange(true);
      toast('اتقص / Cut');
    } else {
      toast(clip.length > 1 ? ('اتنسخ ' + clip.length + ' عناصر / Copied') : 'اتنسخ / Copied');
    }
  }

  function pasteAt(pt, centered) {
    if (!clip || !clip.length) return;
    History.push();
    var b = null;
    clip.forEach(function (e) {
      var bb = elBounds(e);
      if (!b) b = { x1: bb.x, y1: bb.y, x2: bb.x + bb.w, y2: bb.y + bb.h };
      else {
        b.x1 = Math.min(b.x1, bb.x); b.y1 = Math.min(b.y1, bb.y);
        b.x2 = Math.max(b.x2, bb.x + bb.w); b.y2 = Math.max(b.y2, bb.y + bb.h);
      }
    });
    var dx = 26, dy = 26;
    if (centered && pt) { dx = pt.x - (b.x1 + b.x2) / 2; dy = pt.y - (b.y1 + b.y2) / 2; }
    var map = {};
    var copies = clip.map(function (src) {
      var c = JSON.parse(JSON.stringify(src));
      c.id = uid();
      map[src.id] = c.id;
      return c;
    });
    copies.forEach(function (c) {
      c.x += dx; c.y += dy;
      if (c.points) c.points = c.points.map(function (p) { return { x: p.x + dx, y: p.y + dy }; });
      if (c.attachedTo) c.attachedTo = map[c.attachedTo] || c.attachedTo;
      c.v = 0; c.seed = randInt(1, 999999); c._m = null; c._cache = null;
      S.elements.push(c);
      if (c.type === 'text' && c.attachedTo) syncAttached(c);
    });
    S.selection = copies.map(function (c) { return c.id; });
    RT.afterChange(true);
    toast('اتلزق / Pasted');
  }

  function copyStyle() {
    var sel = selectedEls();
    if (!sel.length) return;
    var s = {};
    STYLE_KEYS.forEach(function (k) { if (sel[0][k] !== undefined) s[k] = sel[0][k]; });
    styleClip = s;
    toast('اتنسخ التنسيق / Style copied');
  }

  function pasteStyle() {
    if (!styleClip) return;
    var sel = selectedEls();
    if (!sel.length) return;
    History.push();
    sel.forEach(function (el) {
      Object.keys(styleClip).forEach(function (k) { el[k] = styleClip[k]; });
      if (el.type === 'text') layoutText(el);
      if (el.type === 'table' || el.type === 'checklist') el._m = null;
      bump(el);
    });
    RT.afterChange(true);
    toast('اتلزق التنسيق / Style pasted');
  }

  function bumpFont(d) {
    var sel = selectedEls();
    if (!sel.length) return;
    History.push();
    sel.forEach(function (el) {
      if (el.type === 'text' || el.type === 'table' || el.type === 'checklist') {
        var step = el.type === 'text' ? 2 : 1;
        el.fontSize = Math.max(8, Math.min(240, (el.fontSize || 20) + d * step));
        if (el.type === 'text') layoutText(el); else el._m = null;
        bump(el);
      }
    });
    RT.afterChange(true);
  }

  function bumpStroke(d) {
    var sel = selectedEls();
    if (!sel.length) return;
    History.push();
    sel.forEach(function (el) {
      el.strokeWidth = Math.max(0.5, Math.min(24, Math.round(((el.strokeWidth || 2) + d) * 2) / 2));
      bump(el);
    });
    RT.afterChange(true);
  }

  function insertAt(id) {
    var pt = { x: anchor.x, y: anchor.y };
    if (id === 'text') { History.push(); createTextAt(pt, ''); return; }
    if (id === 'icon') { window.CTX_INSERT_POINT = pt; openIconModal(); return; }
    if (id === 'image') { window.CTX_INSERT_POINT = pt; document.getElementById('imageInput').click(); return; }
    History.push();
    var made = [];
    if (id === 'rect' || id === 'ellipse' || id === 'diamond') {
      var w = id === 'ellipse' ? 220 : 260, h = id === 'diamond' ? 180 : 160;
      made = [makeShape(id, Math.round(pt.x - w / 2), Math.round(pt.y - h / 2), w, h)];
    } else if (id === 'arrow' || id === 'line') {
      var len = 280;
      made = [makeLine(Math.round(pt.x - len / 2), Math.round(pt.y), Math.round(pt.x + len / 2), Math.round(pt.y), id === 'arrow')];
    } else if (id === 'table') {
      var tb = makeTable(Math.round(pt.x - 240), Math.round(pt.y - 125), 480, 250, 3, 3);
      tb.fontSize = 17; tb.fontFamily = 'Aref Ruqaa'; tb.rtl = true;
      made = [tb];
    } else if (id === 'checklist') {
      var cl = makeChecklist(Math.round(pt.x - 190), Math.round(pt.y - 60));
      cl.w = 380; cl.fontFamily = 'Aref Ruqaa'; cl.fontSize = 22;
      cl.items = [{ text: 'بند جديد / New item', checked: false }, { text: 'بند تاني / Second item', checked: false }, { text: 'بند تالت / Third item', checked: false }];
      made = [cl];
    } else if (id === 'sticky') {
      var note = makeShape('rect', Math.round(pt.x - 140), Math.round(pt.y - 110), 280, 220);
      note.fill = '#ffec99'; note.fillStyle = 'solid';
      var t = makeText(0, 0, 'ملاحظة / Note');
      t.fontFamily = 'Aref Ruqaa'; t.fontSize = 22; t.maxW = 240;
      layoutText(t);
      t.x = Math.round(pt.x - t.w / 2);
      t.y = Math.round(pt.y - 110 + 24);
      made = [note, t];
    }
    if (!made.length) return;
    made.forEach(function (e) { S.elements.push(e); });
    S.selection = made.map(function (e) { return e.id; });
    setTool('select');
    RT.afterChange(true);
    var sp = SHAPES.filter(function (x) { return x.id === id; })[0];
    toast('تمت الإضافة: ' + (sp ? sp.ar : '') + ' / Added');
  }

  function run(act, val) {
    switch (act) {
      case 'tool': setTool(val); break;
      case 'edit': doEdit(); break;
      case 'cut': copySel(true); break;
      case 'copy': copySel(false); break;
      case 'paste': pasteAt(anchor, true); break;
      case 'duplicate': duplicateSelection(); break;
      case 'delete': deleteSelection(); break;
      case 'selectAll': S.selection = S.elements.filter(function (e) { return !e.locked; }).map(function (e) { return e.id; }); RT.afterChange(true); break;
      case 'fit': fitToScreen(); break;
      case 'zoomReset': resetZoom(); break;
      case 'bg': buildBgGrid(); openModal('#menuModal'); break;
      case 'undo': History.doUndo(); break;
      case 'redo': History.doRedo(); break;
      case 'exportPng': exportPNG(); break;
      case 'exportJson': exportJSON(); break;
      case 'importJson': openModal('#jsonModal'); break;
      case 'front': History.push(); bringToFront(); break;
      case 'back': History.push(); sendToBack(); break;
      case 'forward': stepOrder(1); break;
      case 'backward': stepOrder(-1); break;
      case 'lock': setLocked(true); break;
      case 'unlock': setLocked(false); break;
      case 'styleCopy': copyStyle(); break;
      case 'stylePaste': pasteStyle(); break;
      case 'icon': window.CTX_INSERT_POINT = { x: anchor.x, y: anchor.y }; openIconModal(); break;
      case 'insert': insertAt(val); break;
      case 'stroke': applyProp('stroke', val); break;
      case 'fill': applyProp('fill', val); break;
      case 'fs+': bumpFont(1); break;
      case 'fs-': bumpFont(-1); break;
      case 'sw+': bumpStroke(0.5); break;
      case 'sw-': bumpStroke(-0.5); break;
      default: break;
    }
  }

  /* ------------------------------ wiring ------------------------------ */
  function onMenuClick(e) {
    var b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    var act = b.dataset.act, val = b.dataset.val;
    close();
    run(act, val);
  }

  document.addEventListener('pointerdown', function (e) {
    if (!isOpen) return;
    if (m().contains(e.target)) return;
    close();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (!isOpen) return;
    e.stopPropagation();
    var items = Array.prototype.slice.call(m().querySelectorAll('.citem:not(:disabled), .cshape:not(:disabled)'));
    var idx = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (!items.length) return;
      var next = items[(idx + (e.shiftKey ? -1 : 1) + items.length) % items.length];
      next.focus();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (items.length) items[(idx + 1 + items.length) % items.length].focus();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      if (items.length) items[(idx - 1 + items.length) % items.length].focus();
      return;
    }
    if (e.key === 'Home' && items.length) { e.preventDefault(); items[0].focus(); return; }
    if (e.key === 'End' && items.length) { e.preventDefault(); items[items.length - 1].focus(); return; }
  }, true);

  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    if (e.target !== canvas) return;
    openAt(e.clientX, e.clientY);
  });

  /* long press on touch devices */
  var lpTimer = null, lpStart = null, lpFired = false;
  function cancelLP() {
    if (lpTimer) clearTimeout(lpTimer);
    lpTimer = null;
    if (!lpFired) lpStart = null;
  }
  canvas.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    lpStart = { x: e.clientX, y: e.clientY };
    lpFired = false;
    if (lpTimer) clearTimeout(lpTimer);
    lpTimer = setTimeout(function () {
      lpTimer = null;
      if (!lpStart) return;
      if (typeof pointers !== 'undefined' && pointers && pointers.size > 1) return;
      lpFired = true;
      RT.drag = null;
      if (typeof UI !== 'undefined' && UI) UI.marquee = null;
      openAt(lpStart.x, lpStart.y);
      requestRender();
    }, 480);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!lpStart || lpFired) return;
    if (Math.hypot(e.clientX - lpStart.x, e.clientY - lpStart.y) > 12) cancelLP();
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) {
    canvas.addEventListener(ev, function () {
      if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
      lpStart = null;
      lpFired = false;
    });
  });
  canvas.addEventListener('wheel', function () { close(); }, { passive: true });
  window.addEventListener('resize', close);
  window.addEventListener('blur', close);

  /* keyboard clipboard */
  window.addEventListener('keydown', function (e) {
    if (isOpen) return;
    var mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (typeof RT.editing !== 'undefined' && RT.editing) return;
    var k = (e.key || '').toLowerCase();
    if (k === 'c') copySel(false);
    else if (k === 'x') copySel(true);
    else if (k === 'v') pasteAt(null, false);
  });

  /* lock badge, drawn from render() */
  RT.drawLockBadge = function (el) {
    var z = S.camera.zoom;
    var s = 20 / z;
    var x = el.x + el.w - s - 3 / z;
    var y = el.y - s - 3 / z;
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = 'rgba(255,255,255,.94)';
    ctx.strokeStyle = 'rgba(31,36,48,.32)';
    ctx.lineWidth = 1 / z;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, s, s, 5 / z);
    else ctx.rect(x, y, s, s);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#1f2430';
    ctx.lineWidth = 1.7 / z;
    ctx.beginPath();
    ctx.arc(x + s / 2, y + s * 0.44, s * 0.16, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#1f2430';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x + s * 0.29, y + s * 0.44, s * 0.42, s * 0.34, 2 / z);
    else ctx.rect(x + s * 0.29, y + s * 0.44, s * 0.42, s * 0.34);
    ctx.fill();
    ctx.restore();
  };

  function wire() {
    var me = m();
    if (!me || me.dataset.wired) return;
    me.dataset.wired = '1';
    me.addEventListener('click', onMenuClick);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
})();
