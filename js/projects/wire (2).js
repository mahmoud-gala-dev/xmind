/* projects/wire.js — ربط نوافذ المشاريع */
import { RT } from '../runtime.js';
import { $ } from '../state.js';
import { toast } from '../ui/toolbar.js';
import { closeModals } from '../ui/modals.js';
import { createProject, deleteProject, duplicateProject, exportProject, openProject, openProjects, renameProject } from './store.js';

function wireProjects() {
  const btn = $('#projBtn');
  if (btn) btn.addEventListener('click', openProjects);
  const menuBtn = $('#menuProjects');
  if (menuBtn) menuBtn.addEventListener('click', () => { closeModals(); openProjects(); });

  const list = $('#projList');
  if (list) {
    list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pact]');
      if (!b) return;
      const row = b.closest('[data-id]');
      if (!row) return;
      const id = row.dataset.id;
      const act = b.dataset.pact;
      if (act === 'open') return openProject(id);
      if (act === 'dup') return duplicateProject(id);
      if (act === 'export') return exportProject(id);
      if (act === 'del') {
        if (b.dataset.armed === '1') return deleteProject(id);
        b.dataset.armed = '1';
        b.textContent = 'تأكيد؟';
        setTimeout(() => {
          if (b.isConnected) { b.dataset.armed = ''; b.textContent = 'حذف'; }
        }, 2800);
        return;
      }
    });
    list.addEventListener('change', (e) => {
      const inp = e.target.closest('.proj-name');
      if (inp) renameProject(inp.dataset.id, inp.value);
    });
  }
  const nw = $('#projNew');
  if (nw) nw.addEventListener('click', () => createProject('لوحة جديدة'));
  const imp = $('#projImport');
  if (imp) imp.addEventListener('click', () => { RT.importAsProject = true; $('#fileInput').click(); });
  const sn = $('#projSaveNow');
  if (sn) sn.addEventListener('click', () => { RT.saveActiveProject(); RT.renderProjects(); toast('تم الحفظ / Saved'); });
}

export { wireProjects };
