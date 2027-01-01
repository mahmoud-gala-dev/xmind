/* projects/browser.js — متصفح المشاريع والمجلدات والبحث */
import { RT } from '../runtime.js';
import { $, S, uid } from '../state.js';
import { getEl } from '../hit.js';
import { setSel } from '../selection.js';
import { requestRender } from '../render/canvas.js';
import { toast } from '../ui/toolbar.js';
import { closeModals } from '../ui/modals.js';
import { download } from '../storage.js';
import { resetZoom } from '../ui/zoom.js';
import { hideStart } from '../templates.js';
import { PROJECTS, activeProject, createProject, esc, openProject, saveProjects, snapshotBoard } from './store.js';
import { elText, norm } from '../brainstorm/core.js';
import { centerOn } from '../brainstorm/outline.js';

function projState() {
  const p = activeProject();
  if (p && !p.folder) p.folder = '';
  return p;
}

function ensureProjControls() {
  const modal = $('#projectsModal');
  if (!modal || modal.dataset.bmCtl) return;
  modal.dataset.bmCtl = '1';
  const list = $('#projList');
  if (!list) return;
  const box = document.createElement('div');
  box.className = 'proj-ctl';
  box.innerHTML =
    '<input class="search" id="projSearch" placeholder="ابحث باسم المشروع…">' +
    '<input class="search" id="projContent" placeholder="ابحث في محتوى كل اللوحات…">' +
    '<select id="projSort"><option value="updated">الأحدث تعديلًا</option><option value="created">الأقدم</option><option value="name">بالاسم</option><option value="folder">بالمجلد</option></select>' +
    '<select id="projFolder"><option value="">كل المجلدات</option></select>' +
    '<button class="btn ghost sm" id="projAllBackup">نسخة لكل المشاريع</button>' +
    '<button class="btn ghost sm" id="projAllRestore">استرجاع نسخة</button>';
  list.parentNode.insertBefore(box, list);
  const search = $('#projSearch'), content = $('#projContent');
  if (search) search.addEventListener('input', () => RT.renderProjects());
  if (content) content.addEventListener('input', () => renderProjectSearch());
  if ($('#projSort')) $('#projSort').addEventListener('change', () => RT.renderProjects());
  if ($('#projFolder')) $('#projFolder').addEventListener('change', () => RT.renderProjects());
  if ($('#projAllBackup')) $('#projAllBackup').onclick = exportAllProjects;
  if ($('#projAllRestore')) $('#projAllRestore').onclick = importAllProjects;
  const setFolder = (f) => {
    const p = PROJECTS.items.find((x) => x.id === f.dataset.id);
    if (p && (p.folder || '') !== f.value.trim()) {
      p.folder = f.value.trim();
      p.updatedAt = Date.now();
      saveProjects();
      RT.renderProjects();
    }
  };
  list.addEventListener('change', (e) => {
    const f = e.target.closest('.proj-folder');
    if (f) setFolder(f);
  });
  list.addEventListener('focusout', (e) => {
    const f = e.target.closest('.proj-folder');
    if (f) setFolder(f);
  });
}

function folderList() {
  return Array.from(new Set(PROJECTS.items.map((p) => (p.folder || '').trim()).filter(Boolean)));
}

function renderProjectSearch() {
  const q = norm($('#projContent').value || '');
  const box = $('#projResults');
  if (!box) return;
  if (!q) { box.innerHTML = ''; box.hidden = true; return; }
  const hits = [];
  for (const p of PROJECTS.items) {
    const list = p.id === PROJECTS.activeId ? S.elements : (p.elements || []);
    for (const el of list) {
      const t = elText(el);
      if (t && norm(t).indexOf(q) >= 0) hits.push({ p, id: el.id, t });
      if (hits.length > 120) break;
    }
  }
  box.hidden = false;
  box.innerHTML = '<div class="muted">' + hits.length + ' نتيجة</div>' + hits.map((h) =>
    '<button class="res-row" data-pid="' + h.p.id + '" data-eid="' + h.id + '"><b>' + esc(h.p.name) + '</b><span>' + esc(h.t.slice(0, 70)) + '</span></button>').join('');
}

function exportAllProjects() {
  if (PROJECTS.activeId) Object.assign(activeProject() || {}, snapshotBoard());
  const data = { app: 'xmind-all', version: 1, exportedAt: new Date().toISOString(), projects: PROJECTS.items, activeId: PROJECTS.activeId };
  download(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'xmind-all-projects.json');
  toast('اتصدّر كل المشاريع / All projects exported');
}

function importAllProjects() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let d;
      try { d = JSON.parse(String(rd.result)); } catch (e) { toast('ملف غير صالح / Invalid'); return; }
      if (!d || !Array.isArray(d.projects)) { toast('مش ملف نسخة لكل المشاريع / Wrong file'); return; }
      let added = 0;
      d.projects.forEach((p) => {
        if (!p || !p.id) return;
        if (PROJECTS.items.some((x) => x.id === p.id)) p.id = 'p' + uid();
        p.name = (p.name || 'مشروع') + ' (مستورد)';
        PROJECTS.items.push(p);
        added++;
      });
      saveProjects();
      RT.renderProjects();
      toast('اتضاف ' + added + ' مشروع / Projects imported');
    };
    rd.readAsText(f);
  };
  inp.click();
}

function bmRenderProjects() {
  const list = $('#projList');
  if (!list) return;
  ensureProjControls();
  const fsel = $('#projFolder');
  if (fsel) {
    const cur = fsel.value;
    fsel.innerHTML = '<option value="">كل المجلدات</option>' + folderList().map((f) => '<option' + (f === cur ? ' selected' : '') + '>' + esc(f) + '</option>').join('');
  }
  const q = norm(($('#projSearch') || {}).value || '');
  const sort = ($('#projSort') || {}).value || 'updated';
  const folder = ($('#projFolder') || {}).value || '';
  let items = PROJECTS.items.slice();
  if (q) items = items.filter((p) => norm(p.name).indexOf(q) >= 0);
  if (folder) items = items.filter((p) => (p.folder || '') === folder);
  items.sort((a, b) => {
    if (sort === 'name') return String(a.name).localeCompare(String(b.name), 'ar');
    if (sort === 'created') return (a.updatedAt || 0) - (b.updatedAt || 0);
    if (sort === 'folder') return String(a.folder || '').localeCompare(String(b.folder || ''), 'ar');
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
  const fmt = (t) => {
    if (!t) return '';
    const d = new Date(t), pad = (n) => String(n).padStart(2, '0');
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  };
  list.innerHTML = items.map((p) => {
    const active = p.id === PROJECTS.activeId;
    const n = (p.elements || []).length;
    return '<div class="proj-row' + (active ? ' active' : '') + '" data-id="' + p.id + '">' +
      '<span class="proj-ico">✎</span>' +
      '<input class="proj-name" data-id="' + p.id + '" value="' + esc(p.name) + '" aria-label="اسم المشروع">' +
      '<input class="proj-folder" data-id="' + p.id + '" value="' + esc(p.folder || '') + '" placeholder="مجلد" aria-label="مجلد">' +
      '<span class="proj-meta">' + n + ' عنصر · ' + fmt(p.updatedAt) + (active ? ' · مفتوح' : '') + '</span>' +
      '<div class="proj-acts">' +
      '<button class="btn ghost sm" data-pact="open">' + (active ? 'مفتوح' : 'فتح') + '</button>' +
      '<button class="btn ghost sm" data-pact="dup">تكرار</button>' +
      '<button class="btn ghost sm" data-pact="export">تصدير</button>' +
      '<button class="btn danger sm" data-pact="del">حذف</button>' +
      '</div></div>';
  }).join('') || '<p class="muted">مفيش مشاريع بالفلتر ده.</p>';
  const res = document.createElement('div');
  res.id = 'projResults';
  res.className = 'proj-results';
  res.hidden = true;
  const ctl = $('.proj-ctl');
  if (ctl && !$('#projResults')) ctl.parentNode.insertBefore(res, ctl.nextSibling);
}

function bmWireProjects() {
  ensureProjControls();
  const list = $('#projList');
  if (!list || list.dataset.bmSearch) return;
  list.dataset.bmSearch = '1';
  document.addEventListener('click', (e) => {
    const r = e.target.closest('.res-row');
    if (!r) return;
    const pid = r.dataset.pid, eid = r.dataset.eid;
    if (pid !== PROJECTS.activeId) openProject(pid);
    const el = getEl(eid);
    if (el) { setSel([eid]); centerOn(el); }
    closeModals();
  });
}

export function installProjectsPatch() {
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

}

export { bmRenderProjects, bmWireProjects, ensureProjControls, exportAllProjects, folderList, importAllProjects, projState, renderProjectSearch };
