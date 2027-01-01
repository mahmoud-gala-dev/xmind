/* demo.js — اللوحة التجريبية */
import { RT } from './runtime.js';
import { S } from './state.js';
import { History } from './history.js';
import { base, bump, makeChecklist, makeIcon, makeLine, makeShape, makeTable, makeText } from './elements.js';
import { layoutText } from './text-layout.js';
import { elBounds, syncAttached } from './render/overlay.js';
import { fitToScreen } from './ui/zoom.js';

var DEMO_REFS = null;

function demoBoard() {
  S.elements = [];
  const ink = '#1f2430';
  const add = (el) => { S.elements.push(el); return el; };

  DEMO_REFS = {};
  const title = add(makeText(0, 0, 'سبورة الأفكار'));
  title.fontFamily = 'Aref Ruqaa';
  title.fontSize = 62;
  title.fontWeight = 700;
  title.stroke = ink;
  title.maxW = 900;
  layoutText(title);
  title.x = -560; title.y = -345;
  DEMO_REFS.title = title;

  const sub = add(makeText(0, 0, 'XMind — كل حاجة مرسومة باليد: خطوط، أسهم، جداول، قوائم وأيقونات'));
  sub.fontFamily = 'Marhey';
  sub.fontSize = 20;
  sub.stroke = '#5c6270';
  sub.maxW = 820;
  layoutText(sub);
  sub.x = -556; sub.y = -250;
  DEMO_REFS.sub = sub;

  const r1 = add(makeShape('rect', -560, -180, 220, 116));
  r1.fill = '#ffec99'; r1.fillStyle = 'hachure';
  const t1 = add(makeText(0, 0, 'فكرة / Idea'));
  t1.fontFamily = 'Aref Ruqaa'; t1.fontSize = 26; layoutText(t1);
  t1.x = -560 + (220 - t1.w) / 2; t1.y = -180 + (116 - t1.h) / 2;

  const a1 = add(makeLine(-330, -122, -196, -122, true));
  const d1 = add(makeShape('diamond', -200, -196, 236, 148));
  d1.fill = '#a5d8ff'; d1.fillStyle = 'hachure';
  const t2 = add(makeText(0, 0, 'قرار / Decide'));
  t2.fontFamily = 'Aref Ruqaa'; t2.fontSize = 24; layoutText(t2);
  t2.x = -200 + (236 - t2.w) / 2; t2.y = -196 + (148 - t2.h) / 2;

  const a2 = add(makeLine(36, -122, 150, -122, true));
  const r2 = add(makeShape('rect', 156, -186, 210, 128));
  r2.fill = '#b2f2bb'; r2.fillStyle = 'hachure';
  const t3 = add(makeText(0, 0, 'تنفيذ / Build'));
  t3.fontFamily = 'Aref Ruqaa'; t3.fontSize = 26; layoutText(t3);
  t3.x = 156 + (210 - t3.w) / 2; t3.y = -186 + (128 - t3.h) / 2;

  const tb = add(makeTable(-560, 0, 470, 210, 3, 3));
  tb.fontSize = 17;
  tb.fontFamily = 'Aref Ruqaa';
  tb.cells = [
    ['المهمة / Task', 'المسؤول', 'الحالة'],
    ['رسم الواجهة', 'محمود', 'تم'],
    ['كتابة المحتوى', '—', 'جاري']
  ];
  bump(tb);

  const cl = add(makeChecklist(0, 0));
  cl.x = -20; cl.y = 6; cl.w = 400; cl.fontSize = 24; cl.rtl = true; cl.fontFamily = 'Aref Ruqaa';
  cl.items = [
    { text: 'مراجعة الفكرة / Review the idea', checked: true },
    { text: 'تجميع المراجع / Collect references', checked: false },
    { text: 'رسم أول نموذج / First sketch', checked: false }
  ];
  bump(cl);

  const ic1 = add(makeIcon('lightbulb', 470, -250, 92)); ic1.stroke = '#f08c00';
  const ic2 = add(makeIcon('rocket', 590, -250, 92)); ic2.stroke = '#7048e8';
  const ic3 = add(makeIcon('target', 470, -130, 92)); ic3.stroke = '#2f9e44';
  const ic4 = add(makeIcon('calendar', 590, -130, 92)); ic4.stroke = '#1c7ed6';

  const ln = add(makeLine(-20, 330, 300, 280, true));
  const lbl = add(makeText(0, 0, 'كتابة على الخط بنفس ميله'));
  lbl.fontFamily = 'Aref Ruqaa'; lbl.fontSize = 20; lbl.attachedTo = ln.id; lbl.attachT = 0.5;
  layoutText(lbl);
  syncAttached(lbl);

  const note = add(makeShape('rect', 340, 300, 260, 90));
  note.fill = '#ffd8a8'; note.fillStyle = 'solid';
  const t4 = add(makeText(0, 0, 'جرّب: دبل كليك للكتابة، اسحب للرسم'));
  t4.fontFamily = 'Marhey'; t4.fontSize = 16; layoutText(t4);
  t4.x = 340 + (260 - t4.w) / 2; t4.y = 300 + (90 - t4.h) / 2;

  const fh = base('freedraw', -560, -244, 1, 1);
  DEMO_REFS.squiggle = fh;
  fh.points = [];
  for (let i = 0; i <= 40; i++) fh.points.push({ x: -560 + i * 8.5, y: -244 + Math.sin(i / 2.6) * 4 });
  fh.stroke = '#e03131'; fh.strokeWidth = 2;
  add(fh);

  relayoutDemo();
  S.selection = [];
  S.bg = 'paper';
  S.bgColor = null;
  S.bgImage = null;
  fitToScreen();
  History.push();
  RT.afterChange(true);
}

function relayoutDemo() {
  const d = DEMO_REFS;
  if (!d || !d.title || !S.elements.includes(d.title)) return;
  const { title, sub, squiggle } = d;
  title._m = null; layoutText(title); title.x = -560; title.y = -345;
  sub._m = null; layoutText(sub); sub.x = -556; sub.y = title.y + title.h + 6;
  const y = sub.y + sub.h + 8;
  squiggle.points = [];
  for (let i = 0; i <= 40; i++) squiggle.points.push({ x: sub.x + i * (Math.max(sub.w, 200) / 40), y: y + Math.sin(i / 2.6) * 3.5 });
  const b = elBounds(squiggle);
  squiggle.x = b.x; squiggle.y = b.y; squiggle.w = Math.max(b.w, 1); squiggle.h = Math.max(b.h, 1);
  bump(squiggle);
}

export { DEMO_REFS, demoBoard, relayoutDemo };
