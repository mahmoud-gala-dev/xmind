/* brainstorm/search.js — البحث Ctrl+F */
import { $, S } from '../state.js';
import { getEl } from '../hit.js';
import { requestRender } from '../render/canvas.js';
import { BM, elText, norm } from './core.js';
import { centerOn } from './outline.js';

function openFind() {
  const f = $('#findBar');
  if (!f) return;
  f.hidden = false;
  const i = $('#findInput');
  i.focus();
  i.select();
}

function closeFind() {
  const f = $('#findBar');
  if (f) f.hidden = true;
  BM.search = ''; BM.hits = []; BM.hitIdx = -1;
  requestRender();
}

function doSearch(term) {
  BM.search = String(term || '');
  const q = norm(BM.search);
  BM.hits = [];
  BM.hitIdx = -1;
  if (q) {
    for (const el of S.elements) {
      const t = norm(elText(el));
      if (t && t.indexOf(q) >= 0) BM.hits.push(el.id);
    }
  }
  requestRender();
  const n = $('#findN');
  if (n) n.textContent = (BM.hits.length ? 0 : 0) + '/' + BM.hits.length;
  if (BM.hits.length) gotoHit(0);
}

function gotoHit(i) {
  if (!BM.hits.length) return;
  BM.hitIdx = ((i % BM.hits.length) + BM.hits.length) % BM.hits.length;
  const el = getEl(BM.hits[BM.hitIdx]);
  if (el) centerOn(el);
  requestRender();
  const n = $('#findN');
  if (n) n.textContent = (BM.hitIdx + 1) + '/' + BM.hits.length;
}

export { closeFind, doSearch, gotoHit, openFind };
