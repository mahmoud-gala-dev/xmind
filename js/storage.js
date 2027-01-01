/* storage.js — الحفظ التلقائي وتصدير/استيراد JSON */
import { RT } from './runtime.js';
import { $, S } from './state.js';
import { strip } from './history.js';
import { toast } from './ui/toolbar.js';
import { importJSONText } from './import/json.js';
import { activeProject, applyProject, loadProjects, slug, snapshotBoard } from './projects/store.js';
import { updateSaveChip } from './ui/save-chip.js';
import { exportAllProjects } from './projects/browser.js';

function scheduleSave() {
  clearTimeout(RT.saveTimer);
  RT.saveTimer = setTimeout(saveNow, 350);
}

function saveNow() {
  RT.saveActiveProject();
}

let saveErrOn = false;

function saveFail(err) {
  saveErrOn = true;
  try { console.warn('save failed', err); } catch (e) { /* ignore */ }
  const quota = !!(err && (err.name === 'QuotaExceededError' || err.code === 22 || /quota|exceed/i.test(String((err && err.message) || ''))));
  showSaveBanner(quota);
  if (typeof updateSaveChip === 'function') updateSaveChip(false);
  const chip = $('#saveChip');
  if (chip) { chip.classList.add('dirty'); chip.innerHTML = '⚠ مش اتحفظ'; }
}

function saveOk() {
  if (!saveErrOn) return;
  saveErrOn = false;
  hideSaveBanner();
  if (typeof updateSaveChip === 'function') updateSaveChip(true);
}

function showSaveBanner(quota) {
  let b = $('#saveBanner');
  if (!b) {
    b = document.createElement('div');
    b.id = 'saveBanner';
    b.className = 'save-banner';
    b.setAttribute('role', 'alert');
    b.setAttribute('aria-live', 'assertive');
    b.innerHTML = '<b></b><span></span>' +
      '<button class="btn sm" type="button" data-sb="export">نزّل نسخة احتياطية</button>' +
      '<button class="btn ghost sm" type="button" data-sb="close">إخفاء</button>';
    document.body.appendChild(b);
    b.addEventListener('click', (e) => {
      const t = e.target.closest('[data-sb]');
      if (!t) return;
      if (t.dataset.sb === 'close') { hideSaveBanner(); return; }
      try {
        if (typeof exportAllProjects === 'function') exportAllProjects();
        else if (typeof exportJSON === 'function') exportJSON();
      } catch (err) { /* ignore */ }
    });
  }
  b.querySelector('b').textContent = quota
    ? 'مساحة المتصفح اتملت — اللوحة مش بتتحفظ'
    : 'الحفظ فشل — آخر تغييرات مش متحفظة';
  b.querySelector('span').textContent = quota
    ? 'نزّل نسخة احتياطية أو امسح مشاريع قديمة، وبعدين جرّب تاني.'
    : 'نزّل نسخة احتياطية عشان متضيعش الشغل.';
  b.hidden = false;
}

function hideSaveBanner() {
  const b = $('#saveBanner');
  if (b) b.hidden = true;
}

function loadSaved() {
  loadProjects();
  const p = activeProject();
  if (!p) return false;
  applyProject(p);
  return S.elements.length > 0;
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function exportJSON() {
  const p = activeProject();
  if (p) Object.assign(p, snapshotBoard());
  const data = {
    app: 'xmind', version: 1, project: p ? p.name : 'board', exportedAt: new Date().toISOString(),
    elements: S.elements.map(strip), bg: S.bg, bgColor: S.bgColor, bgImage: S.bgImage
  };
  download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), slug(p ? p.name : 'board') + '.json');
  toast('تم حفظ الملف / JSON saved');
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = () => { importJSONText(reader.result, 'replace'); };
  reader.readAsText(file);
}

export { download, exportJSON, hideSaveBanner, importJSON, loadSaved, saveErrOn, saveFail, saveNow, saveOk, scheduleSave, showSaveBanner };
