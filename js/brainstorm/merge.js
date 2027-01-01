/* brainstorm/merge.js — دمج لوحة */
import { RT } from '../runtime.js';
import { $, S, clone, uid } from '../state.js';
import { History, revive, strip } from '../history.js';
import { toast } from '../ui/toolbar.js';
import { closeModals } from '../ui/modals.js';
import { sanitizeEls } from '../import/json.js';
import { esc } from '../projects/store.js';
import { elText } from './core.js';
import { bmGen } from './generate.js';

function openMerge() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'application/json,.json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let data;
      try { data = JSON.parse(rd.result); } catch (e) { toast('ملف غير صالح / Invalid file'); return; }
      if (Array.isArray(data)) data = { elements: data };
      const inc = sanitizeEls(data.elements || []).map(revive);
      if (!inc.length) { toast('مفيش عناصر في الملف / No elements'); return; }
      mergeBoard(inc, data.name || data.project || 'لوحة');
    };
    rd.readAsText(f);
  };
  inp.click();
}

function mergeBoard(incoming, label) {
  const mine = new Map(S.elements.map((e) => [e.id, e]));
  const conflicts = [];
  const adds = [];
  for (const el of incoming) {
    const cur = mine.get(el.id);
    if (!cur) { adds.push(el); continue; }
    if (JSON.stringify(strip(cur)) !== JSON.stringify(strip(el))) conflicts.push({ mine: cur, theirs: el });
  }
  const apply = (policy) => {
    History.push();
    for (const el of adds) S.elements.push(el);
    for (const c of conflicts) {
      if (policy === 'theirs') {
        Object.keys(c.mine).forEach((k) => { if (k !== 'id') delete c.mine[k]; });
        Object.assign(c.mine, c.theirs);
      } else if (policy === 'both') {
        const copy = clone(c.theirs);
        copy.id = uid();
        copy.x += 40; copy.y += 40;
        S.elements.push(copy);
      }
    }
    RT.afterChange(true);
    closeModals();
    toast('تم الدمج: ' + adds.length + ' جديد، ' + conflicts.length + ' تعارض / Merged');
  };
  const body = '<p class="hintline">لوحة «' + esc(label) + '»: ' + adds.length + ' عنصر جديد، ' + conflicts.length + ' عنصر موجود عندك واتغير عند الطرف التاني.</p>' +
    (conflicts.length ? '<div class="conf-list">' + conflicts.slice(0, 40).map((c) => '<div class="conf-row"><b>' + esc((elText(c.theirs) || elText(c.mine) || 'شكل').slice(0, 50)) + '</b><span class="muted">نفس العنصر بنسختين</span></div>').join('') + '</div>' : '') +
    '<div class="modal-foot"><button class="btn" id="mrgMine">خلّي نسختي (أضف الجديد بس)</button>' +
    '<button class="btn ghost" id="mrgTheirs">خد نسختهم</button>' +
    '<button class="btn ghost" id="mrgBoth">خد الاتنين</button></div>';
  bmGen('دمج لوحة', 'Merge', body);
  $('#mrgMine').onclick = () => apply('mine');
  $('#mrgTheirs').onclick = () => apply('theirs');
  $('#mrgBoth').onclick = () => apply('both');
}

export { mergeBoard, openMerge };
