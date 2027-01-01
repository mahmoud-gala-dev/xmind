/* brainstorm/app.js — تهيئة أدوات العصف */
import { RT } from '../runtime.js';
import { $ } from '../state.js';
import { toast } from '../ui/toolbar.js';
import { PROJECTS, PROJECTS_KEY, activeProject, applyProject } from '../projects/store.js';
import { BM } from './core.js';
import { bmBuildUI } from './ui.js';
import { renderOutline } from './outline.js';
import { renderTimer } from './timer.js';
import { openFromHash } from '../share.js';
import { loadUI, saveUI, toggleQuickBar } from '../ui/theme.js';
import { updateSaveChip } from '../ui/save-chip.js';
import { autoBackup } from '../backup.js';
import { buildStartScreen } from '../ui/start-screen.js';
import { bmWire } from '../ui/wire-bm.js';
import { bmShortcuts } from '../shortcuts.js';
import { bmPwa, bmPwaReady } from '../pwa.js';
import { bmWireProjects } from '../projects/browser.js';
import { applySavedTemplate, renderSavedTemplates } from '../projects/templates.js';

function bmTabSync() {
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key !== PROJECTS_KEY) return;
    try {
      const incoming = e.newValue ? JSON.parse(e.newValue) : null;
      if (!incoming || !Array.isArray(incoming.items)) return;
      const active = PROJECTS.activeId;
      PROJECTS.items = incoming.items;
      PROJECTS.activeId = incoming.activeId || active;
      if (!PROJECTS.items.some((p) => p.id === PROJECTS.activeId)) PROJECTS.activeId = active;
      const p = activeProject();
      if (p) applyProject(p);
      if (typeof RT.renderProjects === 'function') RT.renderProjects();
      if (typeof renderOutline === 'function') renderOutline();
      updateSaveChip(true);
      toast('اللوحة اتحدّثت من تبويب تاني / Updated from another tab');
    } catch (err) { console.warn('tab sync failed', err); }
  });
}

function bmInit() {
  loadUI();
  bmBuildUI();
  buildStartScreen();
  bmWire();
  bmShortcuts();
  bmPwa();
  bmTabSync();
  document.body.classList.toggle('ui-dark', BM.ui.dark);
  toggleQuickBar(BM.ui.quick);
  if (BM.ui.quick) { const q = $('#qbar'); if (q) q.hidden = false; }
  renderTimer();
  if (!BM.voters.length) BM.voters = ['أنا'];
  if (!BM.voter) BM.voter = BM.voters[0];
  /* save indicator */
  const origSave = RT.saveActiveProject;
  RT.saveActiveProject = function () {
    origSave.apply(this, arguments);
    updateSaveChip(true);
    renderOutline();
  };
  const origAfter = RT.afterChange;
  RT.afterChange = function (save) {
    origAfter.apply(this, arguments);
    const ol = $('#outline');
    if (ol && !ol.hidden) renderOutline();
  };
  renderOutline();
  updateSaveChip(true);
  setInterval(autoBackup, 120000);
  window.addEventListener('beforeunload', () => { autoBackup(); saveUI(); });
  if (typeof bmWireProjects === 'function') bmWireProjects();
  if (typeof renderSavedTemplates === 'function') renderSavedTemplates();
  const card = $('.start-card');
  if (card) card.addEventListener('click', (e) => {
    const t = e.target.closest('[data-stpl]');
    if (t) applySavedTemplate(t.dataset.stpl);
  });
  if (location.hash && location.hash.indexOf('b=') > 0) openFromHash();
  bmPwaReady();
}

export { bmInit, bmTabSync };
