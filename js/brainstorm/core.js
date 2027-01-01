/* brainstorm/core.js — نموذج العصف، التصويت، الروابط، الظهور */
import { RT } from '../runtime.js';
import { S, uid } from '../state.js';
import { elCenter } from '../geometry.js';
import { makeLine } from '../elements.js';
import { getEl } from '../hit.js';
import { elBounds } from '../render/overlay.js';
import { toast } from '../ui/toolbar.js';
import { activeProject } from '../projects/store.js';

const BMK = { tpl: 'xmind.templates.v1', bak: 'xmind.autobak.v1', clip: 'xmind.clip.v1', ui: 'xmind.ui.v1' };

const BM = {
  voters: [], voter: '', budget: 5, mode: 'dots', votingOn: false,
  filterTags: [], topN: 0, keepSet: null,
  search: '', hits: [], hitIdx: -1,
  present: false, presentIdx: 0, camStack: [],
  ui: { dark: false, quick: true, detail: true },
  timer: { end: 0, left: 300, running: false, count: 0, base: 0 },
  tags: ['قرار', 'مهمة', 'سؤال', 'خطر', 'فكرة قوية'],
  tagColors: { 'قرار': '#7048e8', 'مهمة': '#1c7ed6', 'سؤال': '#f08c00', 'خطر': '#e03131', 'فكرة قوية': '#2f9e44' }
};

window.BM = BM;

function bmx(el) { if (!el.bm) el.bm = {}; return el.bm; }

function hexA(hex, a) {
  const h = String(hex || '#1f2430').replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(n.slice(0, 2), 16) || 0, g = parseInt(n.slice(2, 4), 16) || 0, b = parseInt(n.slice(4, 6), 16) || 0;
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}

function norm(s) {
  return String(s == null ? '' : s).toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^\w\u0600-\u06FF]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function elText(el) {
  if (!el) return '';
  if (el.type === 'text') return el.text || '';
  if (el.type === 'checklist') return (el.items || []).map((i) => i.text).join(' · ');
  if (el.type === 'table') return (el.cells || []).map((r) => r.join(' | ')).join(' · ');
  if (el.type === 'icon') return el.name || '';
  return (el.bm && el.bm.label) || '';
}

function rrPath(c, x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  c.beginPath();
  if (c.roundRect) { c.roundRect(x, y, w, h, r); return; }
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function bmMeta() {
  const p = activeProject();
  if (!p) return {};
  if (!p.meta) p.meta = {};
  return p.meta;
}

function saveBm() { RT.saveActiveProject(); }

function score(el) {
  const m = el && el.bm;
  if (!m) return 0;
  let s = 0;
  if (m.votes) for (const k in m.votes) s += Number(m.votes[k]) || 0;
  if (m.dots) for (const k in m.dots) s += Number(m.dots[k]) || 0;
  return s;
}

function voterName() { return BM.voter || BM.voters[0] || 'أنا'; }

function addVote(el, delta, who) {
  if (!el) return;
  const m = bmx(el);
  who = who || voterName();
  if (!m.votes) m.votes = {};
  m.votes[who] = (Number(m.votes[who]) || 0) + delta;
  if (!m.votes[who]) delete m.votes[who];
}

function addDot(el, who) {
  const m = bmx(el);
  who = who || voterName();
  if (!m.dots) m.dots = {};
  const used = dotUsed(who);
  if (used >= BM.budget) { toast('خلصت نقاط ' + who + ' (' + BM.budget + ') / Out of points'); return false; }
  m.dots[who] = (Number(m.dots[who]) || 0) + 1;
  return true;
}

function dotUsed(who) {
  let n = 0;
  for (const el of S.elements) {
    const m = el.bm;
    if (m && m.dots && m.dots[who]) n += Number(m.dots[who]) || 0;
  }
  return n;
}

function votesExport() {
  return {
    app: 'xmind-votes', version: 1, board: (activeProject() || {}).name || 'board',
    exportedAt: new Date().toISOString(), budget: BM.budget, voters: BM.voters.slice(),
    votes: S.elements.filter((el) => el.bm && (el.bm.votes || el.bm.dots)).map((el) => ({
      id: el.id, text: elText(el).slice(0, 200), votes: el.bm.votes || {}, dots: el.bm.dots || {}, score: score(el)
    }))
  };
}

function votesImport(data) {
  const list = (data && data.votes) || [];
  let merged = 0, missed = 0;
  for (const v of list) {
    let el = getEl(v.id);
    if (!el && v.text) {
      const t = norm(v.text).slice(0, 40);
      el = S.elements.find((e) => norm(elText(e)).slice(0, 40) === t);
    }
    if (!el) { missed++; continue; }
    const m = bmx(el);
    for (const k in (v.votes || {})) { m.votes = m.votes || {}; m.votes[k] = (Number(m.votes[k]) || 0) + (Number(v.votes[k]) || 0); }
    for (const k in (v.dots || {})) { m.dots = m.dots || {}; m.dots[k] = (Number(m.dots[k]) || 0) + (Number(v.dots[k]) || 0); }
    merged++;
  }
  return { merged, missed };
}

function applyTopFilter() {
  if (!BM.topN) { BM.keepSet = null; RT.afterChange(true); return; }
  const ranked = S.elements.slice().sort((a, b) => score(b) - score(a));
  BM.keepSet = new Set(ranked.slice(0, BM.topN).map((e) => e.id));
  RT.afterChange(true);
}

function topRanked(n) {
  return S.elements.filter((e) => elText(e) || (e.bm && e.bm.box))
    .slice().sort((a, b) => score(b) - score(a)).slice(0, n || 5);
}

function addComment(el, text, who) {
  if (!el || !String(text || '').trim()) return null;
  const m = bmx(el);
  if (!m.comments) m.comments = [];
  const c = { id: uid(), text: String(text).trim(), who: who || voterName(), at: Date.now() };
  m.comments.push(c);
  return c;
}

function allComments() {
  const out = [];
  for (const el of S.elements) {
    const cs = el.bm && el.bm.comments;
    if (cs && cs.length) cs.forEach((c) => out.push({ el, c }));
  }
  return out.sort((a, b) => b.c.at - a.c.at);
}

function linkEls(a, b, opts) {
  opts = opts || {};
  if (!a || !b || a === b) return null;
  const pa = elCenter(a), pb = elCenter(b);
  const ar = makeLine(pa.x, pa.y, pb.x, pb.y, true);
  ar.link = { a: a.id, b: b.id, style: (opts.style || 'elbow') };
  ar.strokeWidth = opts.strokeWidth || 1.8;
  ar.roughness = opts.roughness || 1.6;
  if (!ar.points) ar.points = [{ x: pa.x, y: pa.y }, { x: pb.x, y: pb.y }];
  S.elements.push(ar);
  bmx(b).parent = a.id;
  return ar;
}

function childrenOf(id) {
  const out = [];
  for (const el of S.elements) {
    if (el.link && el.link.a === id) { const t = getEl(el.link.b); if (t) out.push(t); continue; }
    if (el.bm && el.bm.parent === id) out.push(el);
  }
  return out.filter((e, i, arr) => arr.indexOf(e) === i);
}

function descendants(id, seen) {
  seen = seen || new Set();
  const out = [];
  for (const c of childrenOf(id)) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    out.push(c, ...descendants(c.id, seen));
  }
  return out;
}

function rootNodes() {
  const hasParent = new Set();
  for (const el of S.elements) {
    if (el.link) hasParent.add(el.link.b);
    if (el.bm && el.bm.parent) hasParent.add(el.id);
  }
  return S.elements.filter((el) => !el.link && !(el.bm && el.bm.parent) && elText(el) && !(el.bm && el.bm.frame));
}

function edgePoint(from, to) {
  const fb = elBounds(from), tb = elBounds(to);
  const a = { x: fb.x + fb.w / 2, y: fb.y + fb.h / 2 };
  const b = { x: tb.x + tb.w / 2, y: tb.y + tb.h / 2 };
  const dx = b.x - a.x, dy = b.y - a.y;
  const hw = Math.max(fb.w / 2, 1), hh = Math.max(fb.h / 2, 1);
  const len = Math.hypot(dx, dy) || 1;
  const tx = dx ? hw / Math.abs(dx / len) : Infinity;
  const ty = dy ? hh / Math.abs(dy / len) : Infinity;
  const t = Math.min(tx, ty, len);
  return { x: a.x + (dx / len) * t, y: a.y + (dy / len) * t };
}

function inFrame(el, f) {
  const b = elBounds(el);
  return b.x >= f.x - 2 && b.y >= f.y - 2 && b.x + b.w <= f.x + f.w + 2 && b.y + b.h <= f.y + f.h + 2;
}

function hiddenByCollapse(el, depth) {
  depth = depth || 0;
  if (depth > 24) return false;
  const m = el.bm;
  if (m && m.parent) {
    const p = getEl(m.parent);
    if (p) {
      if (p.bm && p.bm.collapsed) return true;
      if (hiddenByCollapse(p, depth + 1)) return true;
    }
  }
  if (el.link) {
    const a = getEl(el.link.a), b = getEl(el.link.b);
    if (a && a.bm && a.bm.collapsed) return true;
    if (a && hiddenByCollapse(a, depth + 1)) return true;
    if (b && b.bm && b.bm.collapsed) return true;
  }
  for (const f of S.elements) {
    if (f === el || !f.bm || !f.bm.frame || !f.bm.collapsed) continue;
    if (inFrame(el, f)) return true;
  }
  return false;
}

function elVisible(el) {
  if (!el) return false;
  const m = el.bm;
  if (hiddenByCollapse(el)) return false;
  if (BM.filterTags.length) {
    const t = (m && m.tags) || [];
    if (!BM.filterTags.some((x) => t.indexOf(x) >= 0)) return false;
  }
  if (BM.keepSet && !BM.keepSet.has(el.id)) return false;
  return true;
}

function visibleEls() { return S.elements.filter(elVisible); }

export { BM, BMK, addComment, addDot, addVote, allComments, applyTopFilter, bmMeta, bmx, childrenOf, descendants, dotUsed, edgePoint, elText, elVisible, hexA, hiddenByCollapse, inFrame, linkEls, norm, rootNodes, rrPath, saveBm, score, topRanked, visibleEls, voterName, votesExport, votesImport };
