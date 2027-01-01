/* ui/wire-bm.js — ربط واجهة العصف */
import { RT } from '../runtime.js';
import { $ } from '../state.js';
import { getEl } from '../hit.js';
import { svgIcon, toast } from './toolbar.js';
import { closeModals } from './modals.js';
import { BM, voterName } from '../brainstorm/core.js';
import { autoLayout, tidyLayout } from '../brainstorm/draw.js';
import { openBrainstorm, renderBrainstorm } from '../brainstorm/ui.js';
import { olJump, renderOutline, toggleOutline } from '../brainstorm/outline.js';
import { closeFind, doSearch, gotoHit, openFind } from '../brainstorm/search.js';
import { renderCmd, runCmd } from '../brainstorm/commands.js';
import { timerStart, timerStop } from '../brainstorm/timer.js';
import { presentGo, presentOff } from '../brainstorm/present.js';
import { applyVote, closeVotePop, updateVoteBar, votingOn } from '../voting.js';
import { openShare } from '../share.js';
import { bmAct } from '../brainstorm/generate.js';
import { toggleCollapse } from '../brainstorm/organize.js';
import { toggleDark, toggleQuickBar } from './theme.js';
import { openBackups } from '../backup.js';
import { quickAdd } from '../brainstorm/quick-add.js';
import { saveAsTemplate } from '../projects/templates.js';

function bmWire() {
  /* top actions */
  const actions = $('.top-actions');
  if (actions && !$('#bmBtn')) {
    const mk = (id, label, title, fn) => {
      const b = document.createElement('button');
      b.className = 'icon-btn';
      b.id = id;
      b.title = title;
      b.innerHTML = label;
      b.onclick = fn;
      actions.insertBefore(b, actions.firstChild);
      return b;
    };
    mk('bmBtn', svgIcon('brain'), 'أدوات العصف الذهني / Brainstorm tools', () => openBrainstorm());
    mk('bmFind', svgIcon('search'), 'بحث Ctrl+F', () => openFind());
    mk('bmOl', svgIcon('list'), 'المخطط الجانبي / Outline', () => toggleOutline());
    const chip = document.createElement('span');
    chip.className = 'savechip';
    chip.id = 'saveChip';
    chip.textContent = '✓ اتحفظ';
    actions.insertBefore(chip, actions.firstChild);
  }
  /* menu additions */
  const menuCard = $('#menuModal .modal-card');
  if (menuCard && !$('#bmMenuSec')) {
    const sec = document.createElement('div');
    sec.id = 'bmMenuSec';
    sec.innerHTML = '<h3 class="sec">عصف وتنظيم / Brainstorm</h3><div class="row wrap">' +
      '<button class="btn ghost" id="bmMenuOpen">أدوات العصف</button>' +
      '<button class="btn ghost" id="bmMenuOutline">المخطط الجانبي</button>' +
      '<button class="btn ghost" id="bmMenuTpl">حفظ كقالب</button>' +
      '<button class="btn ghost" id="bmMenuBackup">نسخ احتياطية</button>' +
      '<button class="btn ghost" id="bmMenuShare">شارك</button>' +
      '<button class="btn ghost" id="bmMenuDark">وضع ليلي</button>' +
      '<button class="btn ghost" id="bmMenuQuick">شريط الفكرة السريعة</button>' +
      '<button class="btn ghost" id="bmMenuTidy">رتّب اللوحة</button>' +
      '</div>';
    const keys = menuCard.querySelector('#keysList');
    const anchor = keys ? (keys.previousElementSibling || keys) : null;
    if (anchor) menuCard.insertBefore(sec, anchor); else menuCard.appendChild(sec);
    $('#bmMenuOpen').onclick = () => { closeModals(); openBrainstorm(); };
    $('#bmMenuOutline').onclick = () => { closeModals(); toggleOutline(true); };
    $('#bmMenuTpl').onclick = () => { closeModals(); saveAsTemplate(); };
    $('#bmMenuBackup').onclick = () => { closeModals(); openBackups(); };
    $('#bmMenuShare').onclick = () => { closeModals(); openShare(); };
    $('#bmMenuDark').onclick = () => toggleDark();
    $('#bmMenuQuick').onclick = () => toggleQuickBar();
    $('#bmMenuTidy').onclick = () => { closeModals(); tidyLayout(); };
  }
  const keysList = $('#keysList');
  if (keysList && !keysList.dataset.bm) {
    keysList.dataset.bm = '1';
    keysList.insertAdjacentHTML('beforeend', [['Enter', 'ابن متصل بسهم'], ['Ctrl+F', 'بحث'], ['Ctrl+K', 'لوحة أوامر'], ['Alt+سحب', 'نسخة'], ['F2', 'تحرير النص'], ['Ctrl+Enter', 'تحرير النص']].map(([k, v]) => '<div><b>' + k + '</b> — ' + v + '</div>').join(''));
  }

  /* mobile more button in the tool bar */
  const tools = $('#tools');
  if (tools && actions && !$('#toolsMore')) {
    const b = document.createElement('button');
    b.className = 'icon-btn mob-more';
    b.id = 'toolsMore';
    b.title = 'المزيد / More';
    b.textContent = '⋯';
    b.onclick = (e) => { e.stopPropagation(); tools.classList.toggle('open'); };
    actions.insertBefore(b, actions.firstChild);
  }
  if (tools) tools.addEventListener('click', () => { if (window.innerWidth <= 760) tools.classList.remove('open'); });

  /* quick bar */
  const q = $('#qInput');
  if (q) q.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); quickAdd(); }
    if (e.key === 'Escape') { q.blur(); }
  });
  const qa = $('#qAdd');
  if (qa) qa.onclick = quickAdd;
  const qt = $('#qTimer');
  if (qt) qt.onclick = () => { if (BM.timer.running) { timerStop(); toast('المؤقت اتوقف / Paused'); } else timerStart(); };
  const qv = $('#qVote');
  if (qv) qv.onclick = () => votingOn();
  const qm = $('#qMore');
  if (qm) qm.onclick = () => openBrainstorm();

  /* brainstorm modal */
  const bm = $('#bmModal');
  if (bm) {
    bm.addEventListener('click', (e) => {
      if (e.target === bm) { closeModals(); return; }
      const tab = e.target.closest('[data-tab]');
      if (tab) { RT.bmTab = tab.dataset.tab; renderBrainstorm(); return; }
      const act = e.target.closest('[data-bm]');
      if (act) { bmAct(act.dataset.bm); return; }
      if (e.target.closest('[data-close]')) closeModals();
    });
  }
  /* vote bar */
  const vbNext = $('#vbNext');
  if (vbNext) vbNext.onclick = () => {
    if (!BM.voters.length) BM.voters = ['أنا'];
    const i = BM.voters.indexOf(voterName());
    BM.voter = BM.voters[(i + 1) % BM.voters.length];
    updateVoteBar();
    toast('الناخب: ' + BM.voter);
  };
  const vbOff = $('#vbOff');
  if (vbOff) vbOff.onclick = () => votingOn(false);
  const pop = $('#votePop');
  if (pop) {
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]');
      if (b) applyVote(b.dataset.v);
    });
  }
  document.addEventListener('pointerdown', (e) => {
    const p = $('#votePop');
    if (p && !p.hidden && !p.contains(e.target)) closeVotePop();
  }, true);

  /* outline */
  const olClose = $('#olClose');
  if (olClose) olClose.onclick = () => toggleOutline(false);
  const olSearch = $('#olSearch');
  if (olSearch) olSearch.addEventListener('input', renderOutline);
  const olTidy = $('#olTidy');
  if (olTidy) olTidy.onclick = () => tidyLayout();
  const olTree = $('#olTree');
  if (olTree) olTree.onclick = () => autoLayout('tree');
  const olRadial = $('#olRadial');
  if (olRadial) olRadial.onclick = () => autoLayout('radial');
  const olList = $('#olList');
  if (olList) olList.addEventListener('click', (e) => {
    const tog = e.target.closest('[data-tog]');
    if (tog) { e.stopPropagation(); toggleCollapse(getEl(tog.dataset.tog)); renderOutline(); return; }
    const row = e.target.closest('[data-id]');
    if (row) olJump(row.dataset.id);
  });

  /* find bar */
  const fi = $('#findInput');
  if (fi) fi.addEventListener('input', () => doSearch(fi.value));
  if (fi) fi.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); gotoHit(BM.hitIdx + (e.shiftKey ? -1 : 1)); }
    if (e.key === 'Escape') closeFind();
  });
  const fprev = $('#findPrev');
  if (fprev) fprev.onclick = () => gotoHit(BM.hitIdx - 1);
  const fnext = $('#findNext');
  if (fnext) fnext.onclick = () => gotoHit(BM.hitIdx + 1);
  const fclose = $('#findClose');
  if (fclose) fclose.onclick = closeFind;

  /* command palette */
  const ci = $('#cmdInput');
  if (ci) ci.addEventListener('input', () => renderCmd(ci.value));
  if (ci) ci.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = $('#cmdList .cmd-item');
      if (first) runCmd(first.dataset.cmd);
    }
    if (e.key === 'Escape') closeModals();
  });
  const cl = $('#cmdList');
  if (cl) cl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cmd]');
    if (b) runCmd(b.dataset.cmd);
  });

  /* present */
  const pp = $('#prPrev');
  if (pp) pp.onclick = () => presentGo(BM.presentIdx - 1);
  const pn = $('#prNext');
  if (pn) pn.onclick = () => presentGo(BM.presentIdx + 1);
  const pe = $('#prExit');
  if (pe) pe.onclick = () => presentOff();
}

export { bmWire };
