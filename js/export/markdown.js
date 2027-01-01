/* export/markdown.js — Markdown و TXT و CSV */
import { toast } from '../ui/toolbar.js';
import { download } from '../storage.js';
import { activeProject, slug } from '../projects/store.js';
import { allComments, elText, score } from '../brainstorm/core.js';
import { outlineRows, outlineText } from '../brainstorm/draw.js';

function dlText(text, name, mime) {
  download(new Blob([text], { type: mime || 'text/plain;charset=utf-8' }), name);
}

function boardName() { const p = activeProject(); return (p && p.name) || 'board'; }

function toMarkdown() {
  const rows = outlineRows();
  const lines = ['# ' + boardName(), ''];
  if (!rows.length) lines.push('_(اللوحة فاضية)_');
  for (const r of rows) {
    const t = elText(r.el) || '(بدون نص)';
    const m = r.el.bm || {};
    const bits = [];
    if (score(r.el)) bits.push('تصويت ' + (score(r.el) > 0 ? '+' : '') + score(r.el));
    if (m.tags && m.tags.length) bits.push(m.tags.join('/'));
    if (m.owner) bits.push('مالك: ' + m.owner);
    if (m.due) bits.push('تاريخ: ' + m.due);
    if (m.rank) bits.push('مركز ' + m.rank);
    lines.push('  '.repeat(r.depth) + '- ' + t + (bits.length ? '  _(' + bits.join(' · ') + ')_' : ''));
  }
  const cm = allComments();
  if (cm.length) {
    lines.push('', '## تعليقات');
    for (const { el, c } of cm) lines.push('- **' + c.who + '** على «' + (elText(el) || 'شكل').slice(0, 40) + '»: ' + c.text);
  }
  return lines.join('\n');
}

function exportMd() {
  dlText(toMarkdown(), slug(boardName()) + '.md', 'text/markdown;charset=utf-8');
  toast('تم تصدير Markdown / Markdown exported');
}

function exportTxt() {
  dlText(outlineText(), slug(boardName()) + '.txt');
  toast('تم تصدير النص / Text exported');
}

function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function toTasksCSV() {
  const rows = [['المهمة', 'المالك', 'التاريخ', 'الوسوم', 'التصويت', 'الحالة', 'المركز']];
  for (const r of outlineRows()) {
    const m = r.el.bm || {};
    const t = elText(r.el);
    if (!t) continue;
    rows.push([t, m.owner || '', m.due || '', (m.tags || []).join(' '), score(r.el), m.status || '', m.rank || '']);
  }
  return '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

function exportCSV() {
  dlText(toTasksCSV(), slug(boardName()) + '-tasks.csv', 'text/csv;charset=utf-8');
  toast('تم تصدير CSV / CSV exported');
}

export { boardName, csvCell, dlText, exportCSV, exportMd, exportTxt, toMarkdown, toTasksCSV };
