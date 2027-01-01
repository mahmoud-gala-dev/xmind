/* projects/store.js — المشاريع: إنشاء، فتح، حفظ، استيراد */
import { RT } from '../runtime.js';
import { $, S, uid } from '../state.js';
import { History, revive, strip } from '../history.js';
import { requestRender } from '../render/canvas.js';
import { toast } from '../ui/toolbar.js';
import { refreshProps } from '../ui/panels.js';
import { closeModals, openModal } from '../ui/modals.js';
import { download, importJSON, saveFail, saveOk } from '../storage.js';
import { fitToScreen, resetZoom, updateUndoUI, updateZoomLabel } from '../ui/zoom.js';
import { hideStart } from '../templates.js';
import { boardIsExplainer, sanitizeEls } from '../import/json.js';
import { buildExplainerBoard } from '../import/explainer.js';

const PROJECTS_KEY = 'xmind.projects.v1';

const LEGACY_KEY = 'xmind.board.v1';

let PROJECTS = { items: [], activeId: null };

RT.importAsProject = false;

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function slug(name) {
  const s = String(name || 'board').trim().replace(/[^\w\u0600-\u06FF]+/g, '-').replace(/^-+|-+$/g, '');
  return s || 'board';
}

function newProject(name) {
  return {
    id: 'p' + uid(),
    name: name || 'لوحة جديدة',
    updatedAt: Date.now(),
    elements: [], bg: 'paper', bgColor: null, bgImage: null, camera: null
  };
}

function activeProject() {
  return PROJECTS.items.find((p) => p.id === PROJECTS.activeId) || PROJECTS.items[0] || null;
}

function saveProjects() {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(PROJECTS));
    if (typeof saveOk === 'function') saveOk();
  } catch (err) {
    console.warn('projects save failed', err);
    if (typeof saveFail === 'function') saveFail(err);
  }
}

function snapshotBoard() {
  return {
    elements: S.elements.map(strip),
    bg: S.bg, bgColor: S.bgColor, bgImage: S.bgImage,
    camera: { x: S.camera.x, y: S.camera.y, zoom: S.camera.zoom }
  };
}

function saveActiveProject() {
  const p = activeProject();
  if (!p) return;
  Object.assign(p, snapshotBoard());
  p.updatedAt = Date.now();
  saveProjects();
  updateProjLabel();
}
RT.saveActiveProject = saveActiveProject;

function loadProjects() {
  PROJECTS = { items: [], activeId: null };
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && Array.isArray(d.items)) PROJECTS = { items: d.items, activeId: d.activeId || null };
    }
  } catch (err) { console.warn('projects load failed', err); }

  if (!PROJECTS.items.length) {
    let legacy = null;
    try { legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null'); } catch (err) { legacy = null; }
    const p = newProject(legacy && Array.isArray(legacy.elements) && legacy.elements.length ? 'لوحتي' : 'لوحتي الأولى');
    if (legacy && Array.isArray(legacy.elements)) {
      p.elements = legacy.elements;
      p.bg = legacy.bg || 'paper';
      p.bgColor = legacy.bgColor || null;
      p.bgImage = legacy.bgImage || null;
      p.camera = legacy.camera || null;
    }
    PROJECTS.items = [p];
    PROJECTS.activeId = p.id;
  }
  if (!PROJECTS.activeId || !PROJECTS.items.some((p) => p.id === PROJECTS.activeId)) {
    PROJECTS.activeId = PROJECTS.items[0].id;
  }
  saveProjects();
  updateProjLabel();
}

function applyProject(p) {
  S.elements = (p.elements || []).map(revive);
  S.bg = p.bg || 'paper';
  S.bgColor = p.bgColor || null;
  S.bgImage = p.bgImage || null;
  S.selection = [];
  History.undo.length = 0;
  History.redo.length = 0;
  updateUndoUI();
  if (p.camera && p.camera.zoom) {
    S.camera = { x: p.camera.x, y: p.camera.y, zoom: p.camera.zoom };
    requestRender();
    updateZoomLabel();
  } else if (S.elements.length) {
    fitToScreen();
  } else {
    resetZoom();
  }
  refreshProps();
  requestRender();
  updateProjLabel();
}

function openProject(id) {
  if (id === PROJECTS.activeId) { closeModals(); return; }
  RT.saveActiveProject();
  PROJECTS.activeId = id;
  saveProjects();
  const p = activeProject();
  if (p) applyProject(p);
  RT.renderProjects();
  closeModals();
  hideStart();
  toast('تم فتح المشروع / Project opened');
}

function createProject(name) {
  RT.saveActiveProject();
  const p = newProject(name || 'لوحة جديدة');
  PROJECTS.items.push(p);
  PROJECTS.activeId = p.id;
  saveProjects();
  applyProject(p);
  RT.renderProjects();
  closeModals();
  hideStart();
  resetZoom();
  toast('مشروع جديد / New project');
  setTimeout(() => {
    const inp = $('#projList') && $('#projList').querySelector('.proj-row.active .proj-name');
    if (inp) { inp.focus(); inp.select(); }
  }, 80);
}

function renameProject(id, name) {
  const p = PROJECTS.items.find((x) => x.id === id);
  if (!p) return;
  const clean = String(name || '').trim();
  p.name = clean || 'بدون اسم';
  p.updatedAt = Date.now();
  saveProjects();
  updateProjLabel();
}

function duplicateProject(id) {
  const src = PROJECTS.items.find((x) => x.id === id);
  if (!src) return;
  if (id === PROJECTS.activeId) Object.assign(src, snapshotBoard());
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = 'p' + uid();
  copy.name = src.name + ' (نسخة)';
  copy.updatedAt = Date.now();
  PROJECTS.items.push(copy);
  saveProjects();
  RT.renderProjects();
  toast('تم تكرار المشروع / Project duplicated');
}

function deleteProject(id) {
  if (PROJECTS.items.length <= 1) { toast('لازم يفضل مشروع واحد على الأقل / Keep at least one project'); return; }
  const wasActive = id === PROJECTS.activeId;
  PROJECTS.items = PROJECTS.items.filter((p) => p.id !== id);
  if (wasActive) {
    PROJECTS.activeId = PROJECTS.items[0].id;
    applyProject(activeProject());
  }
  saveProjects();
  RT.renderProjects();
  toast('تم حذف المشروع / Project deleted');
}

function exportProject(id) {
  const p = PROJECTS.items.find((x) => x.id === id) || activeProject();
  if (!p) return;
  if (id === PROJECTS.activeId) Object.assign(p, snapshotBoard());
  const data = {
    app: 'xmind', version: 1, project: p.name, exportedAt: new Date().toISOString(),
    elements: p.elements || [], bg: p.bg || 'paper', bgColor: p.bgColor || null, bgImage: p.bgImage || null
  };
  download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), slug(p.name) + '.json');
  toast('تم تصدير المشروع / Project exported');
}

function importProjectFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try { data = JSON.parse(reader.result); } catch (err) { toast('ملف غير صالح / Invalid file'); return; }
    if (Array.isArray(data)) data = { elements: data };
    if (!data || (!Array.isArray(data.elements) && !boardIsExplainer(data))) { toast('ملف غير معروف / Unknown file'); return; }
    RT.saveActiveProject();
    const p = newProject(data.project || data.name || String(file.name || '').replace(/\.json$/i, '') || 'مشروع مستورد');
    if (boardIsExplainer(data)) {
      p.elements = buildExplainerBoard(data).map(strip);
    } else {
      p.elements = sanitizeEls(data.elements).map(strip);
    }
    p.bg = data.bg || 'paper';
    p.bgColor = data.bgColor || null;
    p.bgImage = data.bgImage || null;
    PROJECTS.items.push(p);
    PROJECTS.activeId = p.id;
    saveProjects();
    applyProject(p);
    RT.renderProjects();
    closeModals();
    hideStart();
    toast('تم استيراد المشروع / Project imported');
  };
  reader.readAsText(file);
}

function handleJsonFile(file) {
  if (!file) return;
  if (RT.importAsProject) { RT.importAsProject = false; importProjectFile(file); return; }
  importJSON(file);
}

function when(t) {
  const d = new Date(t);
  const pad = (n) => String(n).padStart(2, '0');
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function renderProjects() {
  const list = $('#projList');
  if (!list) return;
  list.innerHTML = PROJECTS.items.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map((p) => {
    const active = p.id === PROJECTS.activeId;
    const n = (p.elements || []).length;
    return '<div class="proj-row' + (active ? ' active' : '') + '" data-id="' + p.id + '">' +
      '<span class="proj-ico">✎</span>' +
      '<input class="proj-name" data-id="' + p.id + '" value="' + esc(p.name) + '" aria-label="اسم المشروع / Project name">' +
      '<span class="proj-meta">' + n + ' عنصر · ' + when(p.updatedAt) + (active ? ' · مفتوح' : '') + '</span>' +
      '<div class="proj-acts">' +
      '<button class="btn ghost sm" data-pact="open">' + (active ? 'مفتوح' : 'فتح') + '</button>' +
      '<button class="btn ghost sm" data-pact="dup">تكرار</button>' +
      '<button class="btn ghost sm" data-pact="export">تصدير</button>' +
      '<button class="btn danger sm" data-pact="del">حذف</button>' +
      '</div></div>';
  }).join('');
}
RT.renderProjects = renderProjects;

function updateProjLabel() {
  const p = activeProject();
  const nm = $('#projName');
  if (nm) nm.textContent = p ? p.name : 'بدون اسم';
  const b = $('#projBtn');
  if (b) b.title = 'المشاريع / Projects — ' + (p ? p.name : '');
}

function openProjects() {
  RT.saveActiveProject();
  RT.renderProjects();
  openModal('#projectsModal');
}

export { LEGACY_KEY, PROJECTS, PROJECTS_KEY, activeProject, applyProject, createProject, deleteProject, duplicateProject, esc, exportProject, handleJsonFile, importProjectFile, loadProjects, newProject, openProject, openProjects, renameProject, saveProjects, slug, snapshotBoard, updateProjLabel, when };
