/* brainstorm/commands.js — لوحة الأوامر Ctrl+K */
import { $ } from '../state.js';
import { closeModals, openModal } from '../ui/modals.js';
import { exportJSON } from '../storage.js';
import { showStart } from '../templates.js';
import { esc, openProjects } from '../projects/store.js';
import { exportPNG } from '../export/png.js';
import { norm } from './core.js';
import { gridArrange, tidyLayout } from './draw.js';
import { toggleOutline } from './outline.js';
import { openFind } from './search.js';
import { bmAct } from './generate.js';
import { toggleDark, toggleQuickBar } from '../ui/theme.js';

function bmCommands() {
  return [
    { id: 'addidea', label: 'فكرة سريعة', hint: 'focus', run: () => $('#qInput').focus() },
    { id: 'gen', label: 'ولّد أفكار (برومبت)', hint: '', run: () => bmAct('generate') },
    { id: 'cards', label: 'بطاقات أسئلة إبداعية', hint: '', run: () => bmAct('cards') },
    { id: 'timer', label: 'مؤقت عصف ٥ دقايق', hint: '', run: () => bmAct('timer') },
    { id: 'combine', label: 'دمج فكرتين', hint: '', run: () => bmAct('combine') },
    { id: 'split', label: 'تفكيك نص طويل', hint: '', run: () => bmAct('split') },
    { id: 'tidy', label: 'رتّب اللوحة', hint: '', run: () => tidyLayout() },
    { id: 'grid', label: 'ترتيب شبكي', hint: '', run: () => gridArrange(0) },
    { id: 'align', label: 'محاذاة وتوزيع', hint: '', run: () => bmAct('align') },
    { id: 'link', label: 'ربط شكلين بسهم', hint: '', run: () => bmAct('link') },
    { id: 'outline', label: 'المخطط الجانبي', hint: '', run: () => toggleOutline() },
    { id: 'find', label: 'بحث في اللوحة', hint: 'Ctrl+F', run: () => openFind() },
    { id: 'voteon', label: 'وضع التصويت', hint: '', run: () => bmAct('voteon') },
    { id: 'top3', label: 'أهم ٣', hint: '', run: () => bmAct('top3') },
    { id: 'matrix', label: 'مصفوفة أثر/مجهود', hint: '', run: () => bmAct('matrix') },
    { id: 'session', label: 'جلسة تصويت بأسماء', hint: '', run: () => bmAct('session') },
    { id: 'md', label: 'تصدير Markdown', hint: '', run: () => bmAct('md') },
    { id: 'csv', label: 'تصدير مهام CSV', hint: '', run: () => bmAct('csv') },
    { id: 'print', label: 'طباعة / PDF', hint: '', run: () => bmAct('print') },
    { id: 'plan', label: 'حوّل لخطة', hint: '', run: () => bmAct('plan') },
    { id: 'report', label: 'تقرير اجتماع', hint: '', run: () => bmAct('report') },
    { id: 'share', label: 'شارك اللوحة', hint: '', run: () => bmAct('share') },
    { id: 'qr', label: 'QR للوحة', hint: '', run: () => bmAct('qr') },
    { id: 'comment', label: 'تعليق على المحدد', hint: '', run: () => bmAct('comment') },
    { id: 'snap', label: 'نسخ سابقة', hint: '', run: () => bmAct('snap') },
    { id: 'present', label: 'وضع العرض', hint: '', run: () => bmAct('present') },
    { id: 'merge', label: 'دمج لوحة', hint: '', run: () => bmAct('merge') },
    { id: 'projects', label: 'المشاريع', hint: '', run: () => { closeModals(); openProjects(); } },
    { id: 'dark', label: 'وضع ليلي للواجهة', hint: '', run: () => toggleDark() },
    { id: 'quickbar', label: 'إظهار/إخفاء شريط الفكرة السريعة', hint: '', run: () => toggleQuickBar() },
    { id: 'start', label: 'شاشة البداية', hint: '', run: () => { closeModals(); showStart(); } },
    { id: 'png', label: 'تصدير صورة PNG كاملة', hint: '', run: () => exportPNG() },
    { id: 'json', label: 'حفظ JSON', hint: '', run: () => exportJSON() }
  ];
}

function openCmd() {
  openModal('#cmdModal');
  const i = $('#cmdInput');
  i.value = '';
  renderCmd('');
  setTimeout(() => i.focus(), 30);
}

function renderCmd(q) {
  const list = $('#cmdList');
  const nq = norm(q);
  const items = bmCommands().filter((c) => !nq || norm(c.label).indexOf(nq) >= 0 || norm(c.id).indexOf(nq) >= 0);
  list.innerHTML = items.map((c, i) => '<button class="cmd-item' + (i === 0 ? ' sel' : '') + '" data-cmd="' + c.id + '">' +
    '<span>' + esc(c.label) + '</span>' + (c.hint ? '<em>' + esc(c.hint) + '</em>' : '') + '</button>').join('') ||
    '<div class="cmd-empty">مفيش أمر بالاسم ده</div>';
}

function runCmd(id) {
  const c = bmCommands().find((x) => x.id === id);
  if (!c) return;
  closeModals();
  c.run();
}

export { bmCommands, openCmd, renderCmd, runCmd };
