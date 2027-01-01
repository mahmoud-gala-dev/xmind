/* import/explainer.js — تحويل شرح مشروع إلى خريطة */
import { RT } from '../runtime.js';
import { clamp } from '../state.js';
import { boundsOf } from '../geometry.js';
import { bump, makeChecklist, makeLine, makeShape, makeTable, makeText } from '../elements.js';
import { layoutText } from '../text-layout.js';
import { measureTextBox, shiftEls } from './json.js';

function normalizeTree(data) {
  let count = 0;
  const norm = (n, depth) => {
    if (!n || count > 90) return null;
    if (typeof n === 'string') { count++; return { title: n, children: [] }; }
    const title = String(n.title || n.name || n.label || n.text || '').trim();
    if (!title) return null;
    count++;
    const kids = depth >= 3 ? [] : (Array.isArray(n.children) ? n.children : []).map((c) => norm(c, depth + 1)).filter(Boolean).slice(0, 8);
    return { title, children: kids };
  };
  const src = data.tree || data.map;
  if (src) { const t = norm(src, 0); if (t) return t; }
  if (Array.isArray(data.sections) && data.sections.length) {
    return {
      title: String(data.project || data.name || 'المشروع'),
      children: data.sections.map((s) => ({
        title: String(s.title || ''),
        children: (s.points || s.items || []).slice(0, 5).map((p) => ({ title: String(p), children: [] }))
      }))
    };
  }
  return null;
}

function buildExplainerBoard(data) {
  const out = [];
  const add = (el) => { out.push(el); return el; };
  const ink = '#1f2430';
  const muted = '#5c6270';
  const COLORS = ['#ffec99', '#a5d8ff', '#b2f2bb', '#d0bfff', '#ffd8a8', '#ffc9c9', '#e9ecef'];
  const project = String(data.project || data.name || 'شرح مشروع').trim();

  /* header */
  const title = add(makeText(0, 0, project));
  title.fontFamily = 'Aref Ruqaa'; title.fontSize = 40; title.fontWeight = 700;
  title.maxW = 1200; title.textAlign = 'right'; title.stroke = ink;
  layoutText(title);
  let y = 0;
  title.x = -title.w / 2; title.y = y;
  y += title.h + 10;

  if (data.tech) {
    const tech = Array.isArray(data.tech) ? data.tech.join(' · ') : String(data.tech);
    if (tech.trim()) {
      const tl = add(makeText(0, 0, 'التقنيات: ' + tech));
      tl.fontFamily = 'Marhey'; tl.fontSize = 17; tl.stroke = muted; tl.maxW = 1100; tl.textAlign = 'right';
      layoutText(tl);
      tl.x = -tl.w / 2; tl.y = y;
      y += tl.h + 10;
    }
  }
  if (data.summary) {
    const sum = add(makeText(0, 0, String(data.summary)));
    sum.fontFamily = 'Cairo'; sum.fontSize = 19; sum.maxW = 1100; sum.textAlign = 'right'; sum.stroke = ink;
    layoutText(sum);
    sum.x = -sum.w / 2; sum.y = y;
    y += sum.h + 40;
  }

  /* mind map */
  const tree = normalizeTree(data);
  if (tree) {
    const COL = 380, GAPY = 22;
    const nodes = [];
    let cursor = 0;
    const place = (n, depth) => {
      const m = measureTextBox(n.title, { size: depth === 0 ? 22 : 19, weight: depth === 0 ? 700 : 400, maxW: 280 });
      n.w = clamp(Math.round(m.w) + 34, 150, 330);
      n.h = Math.max(58, m.h + 26);
      const kids = (n.children || []).map((c) => place(c, depth + 1));
      if (!kids.length) { n.y = cursor; cursor += n.h + GAPY; }
      else {
        const last = kids[kids.length - 1];
        n.y = (kids[0].y + last.y + last.h) / 2 - n.h / 2;
      }
      n.x = -(depth * COL) - n.w;
      n.depth = depth;
      nodes.push(n);
      return n;
    };
    place(tree, 0);
    const startIdx = out.length;
    for (const n of nodes) {
      for (const c of (n.children || [])) {
        const ar = makeLine(n.x, n.y + n.h / 2, c.x + c.w, c.y + c.h / 2, true);
        ar.stroke = muted; ar.strokeWidth = 1.8; ar.roughness = 1.1;
        add(ar);
      }
    }
    for (const n of nodes) {
      const box = makeShape('rect', n.x, n.y, n.w, n.h);
      box.fill = n.depth === 0 ? '#ffec99' : COLORS[(n.depth + 1) % COLORS.length];
      box.fillStyle = n.depth === 0 ? 'solid' : 'hachure';
      box.roughness = 1.2;
      add(box);
      const label = makeText(0, 0, n.title);
      label.fontFamily = 'Aref Ruqaa';
      label.fontSize = n.depth === 0 ? 22 : 19;
      label.fontWeight = n.depth === 0 ? 700 : 400;
      label.maxW = n.w - 26;
      label.stroke = ink;
      layoutText(label);
      label.x = n.x + (n.w - label.w) / 2;
      label.y = n.y + (n.h - label.h) / 2;
      add(label);
    }
    const tb = boundsOf(nodes.map((n) => ({ x: n.x, y: n.y, w: n.w, h: n.h, angle: 0 })));
    shiftEls(out.slice(startIdx), -(tb.x + tb.w / 2), y - tb.y);
    y += tb.h + 56;
  }

  /* sections */
  const sections = Array.isArray(data.sections) ? data.sections : [];
  if (sections.length) {
    const W = 520, GAP = 26;
    let col = 0, rowTop = y, rowH = 0;
    for (const s of sections) {
      const points = (s.points || s.items || []).map((p) => '• ' + String(p));
      const bullets = points.join('\n');
      const bodyM = measureTextBox(bullets || ' ', { font: 'Cairo', size: 17, maxW: W - 44 });
      const titleM = measureTextBox(String(s.title || ''), { size: 21, weight: 700, maxW: W - 44 });
      const h = Math.max(100, 20 + titleM.h + 10 + bodyM.h + 20);
      if (col === 2) { col = 0; rowTop += rowH + GAP; rowH = 0; }
      const sx = -(2 * W + GAP) / 2 + col * (W + GAP);
      const box = makeShape('rect', sx, rowTop, W, h);
      box.fill = '#ffffff'; box.fillStyle = 'solid'; box.roughness = 0.9;
      add(box);
      const st = add(makeText(0, 0, String(s.title || '')));
      st.fontFamily = 'Aref Ruqaa'; st.fontSize = 21; st.fontWeight = 700; st.maxW = W - 44;
      st.textAlign = 'right'; st.stroke = ink;
      layoutText(st);
      st.x = sx + W - 22 - st.w; st.y = rowTop + 16;
      if (bullets) {
        const sb = add(makeText(0, 0, bullets));
        sb.fontFamily = 'Cairo'; sb.fontSize = 17; sb.maxW = W - 44; sb.textAlign = 'right'; sb.stroke = '#2b3040';
        layoutText(sb);
        sb.x = sx + W - 22 - sb.w; sb.y = rowTop + 16 + st.h + 10;
      }
      rowH = Math.max(rowH, h);
      col++;
    }
    y = rowTop + rowH + 52;
  }

  /* files table */
  if (Array.isArray(data.files) && data.files.length) {
    const cap = add(makeText(0, 0, 'أهم الملفات / Key files'));
    cap.fontFamily = 'Aref Ruqaa'; cap.fontSize = 24; cap.fontWeight = 700; cap.textAlign = 'right'; cap.stroke = ink;
    layoutText(cap); cap.x = 470 - cap.w; cap.y = y;
    y += cap.h + 14;
    const rows = data.files.length + 1;
    const tbl = makeTable(-470, y, 940, Math.max(120, rows * 46), rows, 2);
    tbl.fontSize = 16; tbl.fontFamily = 'Aref Ruqaa'; tbl.rtl = true;
    tbl.cells = [['الملف / File', 'دوره في المشروع / Role']].concat(
      data.files.map((f) => [String(f.path || f.file || ''), String(f.role || f.desc || '')])
    );
    bump(tbl); add(tbl);
    y += tbl.h + 52;
  }

  /* run flow */
  if (Array.isArray(data.flow) && data.flow.length) {
    const cap = add(makeText(0, 0, 'خطوات التشغيل / Run steps'));
    cap.fontFamily = 'Aref Ruqaa'; cap.fontSize = 24; cap.fontWeight = 700; cap.textAlign = 'right'; cap.stroke = ink;
    layoutText(cap); cap.x = 380 - cap.w; cap.y = y;
    y += cap.h + 14;
    const cl = makeChecklist(-380, y);
    cl.w = 760; cl.fontSize = 20; cl.fontFamily = 'Aref Ruqaa'; cl.rtl = true;
    cl.items = data.flow.map((f) => ({ text: String(f), checked: false }));
    bump(cl); RT.layoutChecklist(cl); add(cl);
    y += cl.h + 52;
  }

  /* glossary */
  if (Array.isArray(data.glossary) && data.glossary.length) {
    const cap = add(makeText(0, 0, 'مصطلحات / Glossary'));
    cap.fontFamily = 'Aref Ruqaa'; cap.fontSize = 24; cap.fontWeight = 700; cap.textAlign = 'right'; cap.stroke = ink;
    layoutText(cap); cap.x = 470 - cap.w; cap.y = y;
    y += cap.h + 14;
    const rows = data.glossary.length + 1;
    const tbl = makeTable(-470, y, 940, Math.max(110, rows * 42), rows, 2);
    tbl.fontSize = 16; tbl.fontFamily = 'Aref Ruqaa'; tbl.rtl = true;
    tbl.cells = [['المصطلح / Term', 'معناه بالعربي / Meaning']].concat(
      data.glossary.map((g) => [String(g.term || g.name || ''), String(g.meaning || g.desc || '')])
    );
    bump(tbl); add(tbl);
    y += tbl.h + 52;
  }

  /* notes */
  if (Array.isArray(data.notes) && data.notes.length) {
    const txt = data.notes.map((n) => '• ' + String(n)).join('\n');
    const m = measureTextBox(txt, { font: 'Cairo', size: 17, maxW: 800 });
    const note = makeShape('rect', -430, y, 860, Math.max(96, m.h + 44));
    note.fill = '#ffec99'; note.fillStyle = 'solid'; note.roughness = 1;
    add(note);
    const nt = add(makeText(0, 0, txt));
    nt.fontFamily = 'Cairo'; nt.fontSize = 17; nt.maxW = 800; nt.textAlign = 'right'; nt.stroke = ink;
    layoutText(nt);
    nt.x = 430 - 30 - nt.w; nt.y = y + 22;
    y += note.h + 30;
  }

  if (!out.length) return out;
  const b = boundsOf(out);
  shiftEls(out, -(b.x + b.w / 2), 0);
  return out;
}

export { buildExplainerBoard, normalizeTree };
