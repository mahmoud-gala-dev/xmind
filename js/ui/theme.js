/* ui/theme.js — الوضع الليلي وشريط الأفكار السريع */
import { $ } from '../state.js';
import { toast } from './toolbar.js';
import { BM, BMK } from '../brainstorm/core.js';

function saveUI() {
  try { localStorage.setItem(BMK.ui, JSON.stringify({ dark: BM.ui.dark, quick: BM.ui.quick, detail: BM.ui.detail })); } catch (e) { /* ignore */ }
}

function loadUI() {
  try {
    const d = JSON.parse(localStorage.getItem(BMK.ui) || 'null');
    if (d) { BM.ui.dark = !!d.dark; BM.ui.quick = d.quick !== false; BM.ui.detail = d.detail !== false; }
  } catch (e) { /* ignore */ }
}

function toggleDark(force) {
  BM.ui.dark = force == null ? !BM.ui.dark : !!force;
  document.body.classList.toggle('ui-dark', BM.ui.dark);
  saveUI();
  toast(BM.ui.dark ? 'وضع ليلي / Dark UI' : 'وضع نهاري / Light UI');
}

function toggleQuickBar(force) {
  BM.ui.quick = force == null ? !BM.ui.quick : !!force;
  const q = $('#qbar');
  if (q) q.hidden = !BM.ui.quick;
  saveUI();
}

export { loadUI, saveUI, toggleDark, toggleQuickBar };
