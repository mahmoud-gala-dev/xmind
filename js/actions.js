/* actions.js — إضافة العناصر من الشريط والقائمة */
import { RT } from './runtime.js';
import { $, $$, S } from './state.js';
import { History } from './history.js';
import { makeChecklist, makeLine, makeShape, makeTable, makeText } from './elements.js';
import { layoutText } from './text-layout.js';
import { requestRender } from './render/canvas.js';
import { setTool } from './interact/pointer.js';
import { createTextAt } from './editor/text.js';
import { hideHintSoon, svgIcon, toast } from './ui/toolbar.js';
import { refreshProps } from './ui/panels.js';
import { openIconModal } from './ui/modals.js';
import { resetZoom } from './ui/zoom.js';
import { demoBoard } from './demo.js';
import { SHAPES } from './shapes.js';
import { hideStart, spot } from './templates.js';

function startAction(kind) {
  if (kind === 'close') { hideStart(); refreshProps(); requestRender(); return; }
  if (kind === 'resume') { hideStart(); refreshProps(); requestRender(); return; }
  if (kind === 'demo') { hideStart(); demoBoard(); toast('لوحة تجريبية / Demo board'); return; }
  if (kind === 'open') { RT.importAsProject = true; $('#fileInput').click(); return; }
  if (kind === 'blank') {
    History.push();
    S.elements = []; S.selection = []; S.bgImage = null; S.bg = 'paper'; S.bgColor = null;
    resetZoom();
    hideStart();
    RT.afterChange(true);
    toast('لوحة فاضية — اضغط Tab لإضافة شكل / Blank board');
  }
}
RT.startAction = startAction;

function buildShapeGrid() {
  const grid = $('#shapeGrid');
  if (!grid || grid.dataset.built) return;
  grid.dataset.built = '1';
  const GROUPS = [['أشكال / Shapes', 0, 4], ['ملاحظات وربط / Notes & links', 5, 8], ['صور وأيقونات / Images & icons', 9, 10]];
  grid.innerHTML = GROUPS.map((g) => '<div class="sg-head">' + g[0] + '</div>' +
    SHAPES.slice(g[1], g[2] + 1).map((s) => {
      const i = SHAPES.indexOf(s);
      return '<button class="shape-tile" data-shape="' + s.id + '" title="' + s.ar + ' / ' + s.en + '">' +
        '<span class="thumb">' + svgIcon(s.icon) + '</span>' +
        '<span class="nm">' + s.ar + '</span><span class="en">' + s.en + '</span>' +
        (i < 9 ? '<span class="kbd">' + (i + 1) + '</span>' : '') + '</button>';
    }).join('')).join('');
}

function syncPaletteSel() {
  const tiles = $$('#shapeGrid .shape-tile');
  tiles.forEach((t, i) => t.classList.toggle('sel', i === RT.paletteIdx));
  if (tiles[RT.paletteIdx]) tiles[RT.paletteIdx].focus({ preventScroll: true });
}

function paletteMove(d) {
  const n = SHAPES.length;
  RT.paletteIdx = (RT.paletteIdx + d + n) % n;
  syncPaletteSel();
}

function openPalette() {
  buildShapeGrid();
  const p = $('#shapePalette');
  if (!p) return;
  if (!p.hidden) { closePalette(); return; }
  p.hidden = false;
  RT.paletteOpen = true;
  RT.paletteIdx = 0;
  syncPaletteSel();
  hideHintSoon();
}

function closePalette() {
  const p = $('#shapePalette');
  if (p) p.hidden = true;
  RT.paletteOpen = false;
}

function insertShape(id) {
  closePalette();
  if (id === 'icon') { setTool('icon'); openIconModal(); return; }
  if (id === 'image') { $('#imageInput').click(); return; }
  History.push();
  let els = [];
  if (id === 'text') {
    const p = spot(320, 70);
    createTextAt({ x: p.x + 160, y: p.y + 35 }, '');
    toast('اكتب النص / Type your text');
    return;
  }
  if (id === 'rect' || id === 'ellipse' || id === 'diamond') {
    const w = id === 'ellipse' ? 220 : 260;
    const h = id === 'diamond' ? 180 : 160;
    const p = spot(w, h);
    els = [makeShape(id, p.x, p.y, w, h)];
  } else if (id === 'arrow' || id === 'line') {
    const len = 280;
    const p = spot(len, 40);
    els = [makeLine(p.x, p.y + 20, p.x + len, p.y + 20, id === 'arrow')];
  } else if (id === 'table') {
    const p = spot(480, 250);
    const tb = makeTable(p.x, p.y, 480, 250, 3, 3);
    tb.fontSize = 17; tb.fontFamily = 'Aref Ruqaa'; tb.rtl = true;
    els = [tb];
  } else if (id === 'checklist') {
    const p = spot(380, 160);
    const cl = makeChecklist(p.x, p.y);
    cl.w = 380; cl.fontFamily = 'Aref Ruqaa'; cl.fontSize = 22;
    cl.items = [
      { text: 'بند جديد / New item', checked: false },
      { text: 'بند تاني / Second item', checked: false },
      { text: 'بند تالت / Third item', checked: false }
    ];
    els = [cl];
  } else if (id === 'sticky') {
    const p = spot(280, 220);
    const note = makeShape('rect', p.x, p.y, 280, 220);
    note.fill = '#ffec99'; note.fillStyle = 'solid';
    const t = makeText(0, 0, 'ملاحظة / Note');
    t.fontFamily = 'Aref Ruqaa'; t.fontSize = 22; t.maxW = 240;
    layoutText(t);
    t.x = p.x + (280 - t.w) / 2; t.y = p.y + 24;
    els = [note, t];
  }
  for (const el of els) S.elements.push(el);
  S.selection = els.map((e) => e.id);
  setTool('select');
  RT.afterChange(true);
  const s = SHAPES.find((x) => x.id === id);
  toast('تمت الإضافة: ' + (s ? s.ar : '') + ' / Added');
}

export { buildShapeGrid, closePalette, insertShape, openPalette, paletteMove, syncPaletteSel };
