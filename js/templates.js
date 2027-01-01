/* templates.js — القوالب وشاشة البداية */
import { RT } from './runtime.js';
import { $, $$, S, clamp } from './state.js';
import { History } from './history.js';
import { boundsOf, screenToWorld } from './geometry.js';
import { bump, makeChecklist, makeLine, makeShape, makeTable, makeText } from './elements.js';
import { layoutText } from './text-layout.js';
import { VH, VW, requestRender } from './render/canvas.js';
import { lastPointerScreen, setTool } from './interact/pointer.js';
import { hideHintSoon, svgIcon, toast } from './ui/toolbar.js';
import { fitToScreen, resetZoom, updateZoomLabel } from './ui/zoom.js';
import { TEMPLATES } from './shapes.js';
import { closePalette } from './actions.js';

function anyModalOpen() { return $$('.modal').some((m) => !m.hidden); }

function tplPreview(kind) {
  const R = (l, t, w, h) => `<i style="left:${l}%;top:${t}%;width:${w}%;height:${h}%"></i>`;
  const L = (l, t, w) => `<b style="left:${l}%;top:${t}%;width:${w}%"></b>`;
  if (kind === 'mind') return R(37, 38, 26, 22) + R(6, 8, 24, 17) + R(70, 8, 24, 17) + R(6, 72, 24, 17) + R(70, 72, 24, 17) + L(31, 46, 8) + L(63, 46, 8);
  if (kind === 'plan') return R(6, 10, 46, 80) + L(60, 18, 34) + L(60, 34, 34) + L(60, 50, 34) + L(60, 66, 22);
  if (kind === 'quad') return R(6, 8, 42, 40) + R(52, 8, 42, 40) + R(6, 52, 42, 40) + R(52, 52, 42, 40);
  if (kind === 'notes') return R(6, 8, 88, 12) + R(6, 26, 52, 64) + L(62, 30, 32) + L(62, 44, 32) + L(62, 58, 32);
  if (kind === 'cols') return R(4, 12, 28, 78) + R(36, 12, 28, 78) + R(68, 12, 28, 78);
  return R(8, 10, 84, 78) + L(16, 24, 10) + L(32, 22, 52) + L(16, 44, 10) + L(32, 42, 52) + L(16, 64, 10) + L(32, 62, 44);
}

function spot(w, h) {
  let p = null;
  const lp = lastPointerScreen;
  if (lp && Date.now() - lp.t < 4000 && lp.x > 8 && lp.y > 8 && lp.x < VW - 8 && lp.y < VH - 8) p = screenToWorld(lp.x, lp.y);
  if (!p) p = screenToWorld(VW / 2, VH / 2);
  const k = RT.insertCascade++ % 6;
  return { x: Math.round(p.x - w / 2 + k * 34), y: Math.round(p.y - h / 2 + k * 34) };
}

function addText(text, x, y, o) {
  o = o || {};
  const t = makeText(0, 0, text);
  t.fontFamily = o.font || 'Aref Ruqaa';
  t.fontSize = o.size || 24;
  t.fontWeight = o.weight || 400;
  t.stroke = o.color || S.ink;
  t.fill = 'transparent';
  t.maxW = o.maxW || 640;
  t.textAlign = o.align || 'center';
  layoutText(t);
  if (o.cx !== undefined) t.x = o.cx - t.w / 2; else t.x = x;
  if (o.cy !== undefined) t.y = o.cy - t.h / 2; else t.y = y;
  S.elements.push(t);
  return t;
}

function addBox(label, x, y, w, h, fill, o) {
  o = o || {};
  const r = makeShape('rect', x, y, w, h);
  if (fill) { r.fill = fill; r.fillStyle = o.fillStyle || 'hachure'; }
  S.elements.push(r);
  if (label) {
    const t = makeText(0, 0, label);
    t.fontFamily = o.font || 'Aref Ruqaa';
    t.fontSize = o.size || 24;
    t.fontWeight = o.weight || 400;
    t.maxW = Math.max(110, w - 30);
    layoutText(t);
    t.x = x + (w - t.w) / 2;
    t.y = y + (h - t.h) / 2;
    S.elements.push(t);
  }
  return r;
}

function addNote(x, y, w, h, label, fill) {
  const note = makeShape('rect', x, y, w, h);
  note.fill = fill || '#ffec99';
  note.fillStyle = 'solid';
  S.elements.push(note);
  const t = addText(label, 0, 0, { size: 21, maxW: w - 34 });
  t.x = x + (w - t.w) / 2;
  t.y = y + 18;
  return note;
}

function addArrow(x1, y1, x2, y2) {
  const el = makeLine(x1, y1, x2, y2, true);
  el.stroke = S.ink;
  S.elements.push(el);
  return el;
}

function fitTemplateView() {
  if (!S.elements.length) { resetZoom(); return; }
  const b = boundsOf(S.elements);
  if (VW >= 760 || b.w <= 0) { fitToScreen(); return; }
  const z = clamp((VW - 40) / b.w, 0.4, 0.85);
  S.camera.zoom = z;
  S.camera.x = VW / 2 - (b.x + b.w / 2) * z;
  S.camera.y = 120 - b.y * z;
  requestRender();
  updateZoomLabel();
}

function buildTemplate(id) {
  History.push();
  S.elements = [];
  S.selection = [];
  S.bg = 'paper'; S.bgColor = null; S.bgImage = null; S.ink = '#1f2430';

  if (id === 'mindmap') {
    addText('خريطة ذهنية / Mind map', 0, -430, { size: 34, weight: 700, cx: 0 });
    addBox('الفكرة / Idea', -150, -70, 300, 140, '#ffec99', { size: 28, weight: 700 });
    const br = [
      ['مين العميل؟ / Who', -660, -260, 300, 100, '#a5d8ff'],
      ['إيه المشكلة؟ / Why', 360, -260, 300, 100, '#b2f2bb'],
      ['إزاي ننفّذ؟ / How', -660, 160, 300, 100, '#d0bfff'],
      ['النتيجة / Result', 360, 160, 300, 100, '#ffd8a8']
    ];
    for (const b of br) {
      addBox(b[0], b[1], b[2], b[3], b[4], b[5], { size: 21 });
      const left = b[1] < 0;
      addArrow(left ? b[1] + b[3] : b[1], b[2] + b[4] / 2, left ? -150 : 150, b[2] < 0 ? -30 : 30);
    }
  } else if (id === 'plan') {
    addText('خطة مشروع / Project plan', 0, -420, { size: 34, weight: 700, cx: 40 });
    const tb = makeTable(-520, -300, 660, 300, 4, 3);
    tb.fontSize = 17; tb.fontFamily = 'Aref Ruqaa'; tb.rtl = true;
    tb.cells = [['المهمة / Task', 'المسؤول', 'الحالة'], ['', '', ''], ['', '', ''], ['', '', '']];
    bump(tb); S.elements.push(tb);
    addText('قائمة التنفيذ / Checklist', 0, -300, { size: 20, weight: 700, cx: 400 });
    const cl = makeChecklist(200, -250);
    cl.w = 400; cl.fontSize = 22; cl.fontFamily = 'Aref Ruqaa';
    cl.items = [
      { text: 'تحديد النطاق / Scope', checked: true },
      { text: 'تنفيذ المرحلة الأولى / Phase 1', checked: false },
      { text: 'مراجعة وتسليم / Review & ship', checked: false }
    ];
    bump(cl); S.elements.push(cl);
  } else if (id === 'swot') {
    addText('تحليل SWOT', 0, -420, { size: 34, weight: 700, cx: 0 });
    addBox('قوة / Strengths', -420, -300, 400, 240, '#b2f2bb', { size: 26, weight: 700 });
    addBox('ضعف / Weaknesses', 20, -300, 400, 240, '#ffc9c9', { size: 26, weight: 700 });
    addBox('فرص / Opportunities', -420, 0, 400, 240, '#a5d8ff', { size: 26, weight: 700 });
    addBox('تهديدات / Threats', 20, 0, 400, 240, '#ffd8a8', { size: 26, weight: 700 });
  } else if (id === 'meeting') {
    addText('محضر اجتماع / Meeting notes', 0, -420, { size: 32, weight: 700, cx: 0 });
    addText('التاريخ: ____      الحاضرون: ____', 0, -345, { size: 19, color: '#5c6270', cx: 0 });
    const tb = makeTable(-560, -270, 700, 250, 3, 2);
    tb.fontSize = 17; tb.fontFamily = 'Aref Ruqaa'; tb.rtl = true;
    tb.cells = [['البند / Topic', 'القرار / Decision'], ['', ''], ['', '']];
    bump(tb); S.elements.push(tb);
    addText('مهام المتابعة / Follow-ups', 0, 20, { size: 20, weight: 700, cx: -330 });
    const cl = makeChecklist(-560, 70);
    cl.w = 460; cl.fontSize = 22; cl.fontFamily = 'Aref Ruqaa';
    cl.items = [
      { text: 'مين بيعمل إيه؟ / Owner', checked: false },
      { text: 'الموعد النهائي / Due date', checked: false }
    ];
    bump(cl); S.elements.push(cl);
    addNote(190, 20, 370, 230, 'ملاحظات / Notes', '#ffec99');
  } else if (id === 'kanban') {
    addText('كانبان / Kanban', 0, -420, { size: 32, weight: 700, cx: -20 });
    const cols = [['مطلوب / To do', -600, '#e9ecef'], ['جاري / Doing', -200, '#a5d8ff'], ['تم / Done', 200, '#b2f2bb']];
    for (const c of cols) {
      const r = makeShape('rect', c[1], -320, 360, 520);
      r.fill = c[2]; r.fillStyle = 'solid';
      S.elements.push(r);
      addText(c[0], 0, -300, { size: 22, weight: 700, cx: c[1] + 180 });
      addNote(c[1] + 20, -250, 320, 130, 'مهمة / Task', '#ffffff');
      addNote(c[1] + 20, -100, 320, 130, 'مهمة / Task', '#ffffff');
    }
  } else if (id === 'todo') {
    addText('قائمة مهام / To-do list', 0, -400, { size: 32, weight: 700, cx: 30 });
    const cl = makeChecklist(-460, -300);
    cl.w = 520; cl.fontSize = 24; cl.fontFamily = 'Aref Ruqaa';
    cl.items = [
      { text: 'المهمة الأولى / First task', checked: false },
      { text: 'المهمة التانية / Second task', checked: false },
      { text: 'المهمة التالتة / Third task', checked: false },
      { text: 'المهمة الرابعة / Fourth task', checked: false }
    ];
    bump(cl); S.elements.push(cl);
    addNote(180, -300, 340, 300, 'ملاحظة / Note', '#ffec99');
  }

  S.selection = [];
  fitTemplateView();
  closePalette();
  hideStart();
  setTool('select');
  RT.afterChange(true);
  const t = TEMPLATES.find((x) => x.id === id);
  toast('قالب جاهز: ' + (t ? t.ar : '') + ' / Template');
}

function buildStartTemplates() {
  const box = $('#startTpls');
  if (!box || box.dataset.built) return;
  box.dataset.built = '1';
  box.innerHTML = TEMPLATES.map((t) => '<button class="start-tpl" data-tpl="' + t.id + '">' +
    '<span class="prev">' + tplPreview(t.prev) + '</span>' +
    '<span class="nm">' + t.ar + '</span><span class="en">' + t.en + '</span></button>').join('');
}

function fillStartIcons() {
  $$('#startScreen [data-ico]').forEach((s) => { s.innerHTML = svgIcon(s.dataset.ico); });
}

function showStart() {
  buildStartTemplates();
  fillStartIcons();
  closePalette();
  const has = S.elements.length > 0;
  const resume = $('#startResume'), back = $('#startBack');
  if (resume) resume.hidden = !has;
  if (back) back.hidden = !has;
  $('#startScreen').hidden = false;
  hideHintSoon();
}

function hideStart() { $('#startScreen').hidden = true; }

export { addArrow, addBox, addNote, addText, anyModalOpen, buildStartTemplates, buildTemplate, fillStartIcons, fitTemplateView, hideStart, showStart, spot, tplPreview };
