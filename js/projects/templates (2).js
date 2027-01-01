import { RT } from '../runtime.js';
import { $, S, uid } from '../state.js';
import { History, revive, strip } from '../history.js';
import { requestRender } from '../render/canvas.js';
import { toast } from '../ui/toolbar.js';
import { closeModals } from '../ui/modals.js';
import { fitToScreen, resetZoom } from '../ui/zoom.js';
import { hideStart } from '../templates.js';
import { activeProject, createProject, esc } from './store.js';
import { BMK } from '../brainstorm/core.js';
import { bmRenderProjects } from './browser.js';

function savedTemplates() {
  try { return JSON.parse(localStorage.getItem(BMK.tpl) || '[]') || []; } catch (e) { return []; }
}

function saveAsTemplate() {
  if (!S.elements.length) { toast('اللوحة فاضية / Board is empty'); return; }
  const name = prompt('اسم القالب / Template name', (activeProject() || {}).name || 'قالبي');
  if (name == null) return;
  const arr = savedTemplates();
  arr.unshift({ id: uid(), name: name || 'قالب', at: Date.now(), elements: S.elements.map(strip), bg: S.bg, bgColor: S.bgColor });
  try { localStorage.setItem(BMK.tpl, JSON.stringify(arr.slice(0, 30))); } catch (e) { toast('مساحة التخزين امتلت / Storage full'); return; }
  renderSavedTemplates();
  toast('اتحفظ كقالب / Saved as template');
}

function applySavedTemplate(id) {
  const t = savedTemplates().find((x) => x.id === id);
  if (!t) return;
  History.push();
  S.elements = (t.elements || []).map(revive);
  S.bg = t.bg || 'paper';
  S.bgColor = t.bgColor || null;
  S.selection = [];
  RT.afterChange(true);
  hideStart();
  closeModals();
  fitToScreen();
  toast('القالب اتطبق / Template applied');
}

function renderSavedTemplates() {
  const box = $('#startSavedTpls');
  if (!box) return;
  const arr = savedTemplates();
  box.innerHTML = arr.length ? '<h2 class="start-sec">قوالبي / My templates</h2><div class="start-tpls">' +
    arr.map((t) => '<button class="start-tpl" data-stpl="' + t.id + '"><span class="nm">' + esc(t.name) + '</span><span class="en">' + t.elements.length + ' عنصر</span></button>').join('') + '</div>' : '';
}

(function bmWrap() {
  if (typeof RT.startAction === 'function') {
    const _sa = RT.startAction;
    RT.startAction = function (kind) {
      if (kind === 'blank') {
        createProject('لوحة جديدة');
        hideStart();
        resetZoom();
        requestRender();
        return;
      }
      return _sa.apply(this, arguments);
    };
  }
  if (typeof RT.renderProjects === 'function') {
    const _rp = RT.renderProjects;
    RT.renderProjects = function () {
      try { _rp.apply(this, arguments); } catch (e) { console.warn('projects render', e); }
      try { bmRenderProjects(); } catch (e) { console.warn('projects render2', e); }
    };
  }
})();

export { applySavedTemplate, renderSavedTemplates, saveAsTemplate, savedTemplates };
