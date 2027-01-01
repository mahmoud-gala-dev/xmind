/* ui/save-chip.js — علامة الحفظ */
import { $ } from '../state.js';

let saveChipTimer = null;

function updateSaveChip(saved) {
  const chip = $('#saveChip');
  if (!chip) return;
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  chip.innerHTML = (saved === false ? '… جاري الحفظ' : '✓ اتحفظ') + ' <b>' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + '</b>';
  chip.classList.toggle('dirty', saved === false);
  clearTimeout(saveChipTimer);
  saveChipTimer = setTimeout(() => chip.classList.remove('flash'), 900);
  chip.classList.add('flash');
}

export { saveChipTimer, updateSaveChip };
