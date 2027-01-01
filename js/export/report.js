/* export/report.js — الخطة وتقرير الاجتماع */
import { RT } from '../runtime.js';
import { $, $$ } from '../state.js';
import { History } from '../history.js';
import { getEl } from '../hit.js';
import { toast } from '../ui/toolbar.js';
import { closeModals } from '../ui/modals.js';
import { copyText } from '../import/prompt.js';
import { esc, slug } from '../projects/store.js';
import { BM, allComments, bmx, elText, score, topRanked } from '../brainstorm/core.js';
import { outlineRows } from '../brainstorm/draw.js';
import { boardName, dlText, exportCSV, exportMd, toMarkdown } from './markdown.js';
import { bmGen } from '../brainstorm/generate.js';

function planRows() {
  return outlineRows().filter((r) => elText(r.el)).map((r) => {
    const m = r.el.bm || {};
    return { el: r.el, step: elText(r.el), owner: m.owner || '', due: m.due || '', status: m.status || 'مفتوح' };
  });
}

function openPlan() {
  const rows = planRows();
  if (!rows.length) { toast('مفيش أفكار تحولها لخطة / Nothing to plan'); return; }
  const body = '<p class="hintline">كل فكرة بقت خطوة. املا المالك والتاريخ والحالة، وبعدين احفظ — البيانات بتتخزن على الأشكال نفسها.</p>' +
    '<div class="plan-wrap"><table class="plan"><thead><tr><th>#</th><th>الخطوة</th><th>المالك</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>' +
    rows.map((r, i) => '<tr data-id="' + r.el.id + '"><td>' + (i + 1) + '</td><td>' + esc(r.step.slice(0, 80)) + '</td>' +
      '<td><input class="pin" data-f="owner" value="' + esc(r.owner) + '"></td>' +
      '<td><input class="pin" data-f="due" type="date" value="' + esc(r.due) + '"></td>' +
      '<td><select class="pin" data-f="status"><option' + (r.status === 'مفتوح' ? ' selected' : '') + '>مفتوح</option><option' + (r.status === 'شغال' ? ' selected' : '') + '>شغال</option><option' + (r.status === 'خلص' ? ' selected' : '') + '>خلص</option></select></td></tr>').join('') +
    '</tbody></table></div>' +
    '<div class="modal-foot"><button class="btn" id="planSave">حفظ على الأشكال</button>' +
    '<button class="btn ghost" id="planCsv">تنزيل CSV</button>' +
    '<button class="btn ghost" id="planMd">تنزيل Markdown</button></div>';
  bmGen('حوّل لخطة', 'Plan', body);
  const save = $('#planSave');
  if (save) save.onclick = () => {
    History.push();
    $$('#bmGenBody tr[data-id]').forEach((tr) => {
      const el = getEl(tr.dataset.id);
      if (!el) return;
      const m = bmx(el);
      $$('.pin', tr).forEach((inp) => { m[inp.dataset.f] = inp.value; });
    });
    RT.afterChange(true);
    toast('الخطة اتحفظت / Plan saved');
    closeModals();
  };
  const csv = $('#planCsv');
  if (csv) csv.onclick = () => exportCSV();
  const md = $('#planMd');
  if (md) md.onclick = () => exportMd();
}

function toReport() {
  const rows = outlineRows().filter((r) => elText(r.el));
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const when = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const out = ['# محضر اجتماع — ' + boardName(), '', '**التاريخ:** ' + when];
  if (BM.voters.length) out.push('**المشاركون:** ' + BM.voters.join('، '));
  out.push('', '## الأفكار المطروحة');
  for (const r of rows) out.push('- ' + elText(r.el) + (score(r.el) ? ' _(تصويت ' + score(r.el) + ')_' : ''));
  const decisions = rows.filter((r) => ((r.el.bm || {}).tags || []).indexOf('قرار') >= 0);
  const tasks = rows.filter((r) => ((r.el.bm || {}).tags || []).indexOf('مهمة') >= 0 || (r.el.bm || {}).owner);
  out.push('', '## القرارات');
  out.push(decisions.length ? decisions.map((r) => '- ' + elText(r.el)).join('\n') : '_لا قرارات موسومة بعد (وسم «قرار»)_');
  out.push('', '## المهام');
  out.push(tasks.length ? tasks.map((r) => {
    const m = r.el.bm || {};
    return '- ' + elText(r.el) + (m.owner ? ' — ' + m.owner : '') + (m.due ? ' — ' + m.due : '');
  }).join('\n') : '_لا مهام موسومة بعد (وسم «مهمة» أو مالك)_');
  const top = topRanked(3).filter((e) => score(e) > 0);
  if (top.length) {
    out.push('', '## الأعلى تصويتًا');
    top.forEach((e) => out.push('- ' + elText(e) + ' (' + score(e) + ')'));
  }
  const cm = allComments();
  if (cm.length) {
    out.push('', '## تعليقات');
    for (const { el, c } of cm) out.push('- **' + c.who + '** على «' + (elText(el) || 'شكل').slice(0, 40) + '»: ' + c.text);
  }
  return out.join('\n');
}

function openReport() {
  const md = toReport();
  bmGen('تقرير اجتماع', 'Report', '<textarea class="ta" id="repText" style="min-height:340px;direction:rtl">' + esc(md) + '</textarea>' +
    '<div class="modal-foot"><button class="btn" id="repCopy">نسخ</button><button class="btn ghost" id="repDl">تنزيل .md</button></div>');
  $('#repCopy').onclick = () => { copyText(md); toast('اتنسخ / Copied'); };
  $('#repDl').onclick = () => dlText(md, slug(boardName()) + '-report.md', 'text/markdown;charset=utf-8');
}

function copyPromptText() {
  const txt = 'اللوحة دي فيها أفكار عصف ذهني. ساعدني أطورها:\n\n' + toMarkdown() +
    '\n\nالمطلوب: رتّب الأفكار، اقترح أفكار جديدة مرتبطة بكل فرع، وحدد أهم ٣ خطوات عملية.';
  copyText(txt);
  toast('اتنسخ كنص لبرومبت / Copied as prompt');
}

export { copyPromptText, openPlan, openReport, planRows, toReport };
