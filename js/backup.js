/* backup.js — النسخ الاحتياطية التلقائية */
import { RT } from './runtime.js';
import { $, S } from './state.js';
import { History, revive, strip } from './history.js';
import { toast } from './ui/toolbar.js';
import { closeModals } from './ui/modals.js';
import { fitToScreen } from './ui/zoom.js';
import { activeProject, esc } from './projects/store.js';
import { BMK } from './brainstorm/core.js';
import { bmGen } from './brainstorm/generate.js';

function autoBackup() {
  if (!S.elements.length) return;
  try {
    let arr = JSON.parse(localStorage.getItem(BMK.bak) || '[]');
    if (!Array.isArray(arr)) arr = [];
    const sig = S.elements.map((e) => e.id + ':' + (e.v || 0)).join('|') + ':' + S.elements.length;
    if (arr[0] && arr[0].sig === sig) return;
    const p = activeProject();
    arr.unshift({ at: Date.now(), sig, projectId: p && p.id, name: (p && p.name) || 'لوحة', n: S.elements.length, elements: S.elements.map(strip), bg: S.bg, bgColor: S.bgColor });
    arr = arr.slice(0, 6);
    localStorage.setItem(BMK.bak, JSON.stringify(arr));
  } catch (e) { /* storage full: ignore */ }
}

function openBackups() {
  let arr = [];
  try { arr = JSON.parse(localStorage.getItem(BMK.bak) || '[]'); } catch (e) { arr = []; }
  const fmt = (t) => {
    const d = new Date(t), pad = (n) => String(n).padStart(2, '0');
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  };
  bmGen('نسخ احتياطية تلقائية', 'Backups', '<p class="hintline">البرنامج بياخد نسخة كل شوية من غير ما تطلب. تقدر ترجع لأي نسخة.</p>' +
    '<div class="snap-list">' + (arr.length ? arr.map((b, i) => '<div class="snap-row"><div><b>' + esc(b.name) + '</b><span class="muted">' + fmt(b.at) + ' · ' + b.n + ' عنصر</span></div>' +
      '<button class="btn ghost sm" data-bak="' + i + '">استرجاع</button></div>').join('') : '<p class="muted">مفيش نسخ بعد.</p>') + '</div>');
  $('#bmGenBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bak]');
    if (!b) return;
    const item = arr[Number(b.dataset.bak)];
    if (!item) return;
    History.push();
    S.elements = (item.elements || []).map(revive);
    S.bg = item.bg || 'paper';
    S.bgColor = item.bgColor || null;
    S.selection = [];
    RT.afterChange(true);
    closeModals();
    fitToScreen();
    toast('اتسترجع من النسخة / Restored');
  });
}

export { autoBackup, openBackups };
