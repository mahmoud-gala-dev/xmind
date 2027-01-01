/* voting.js — التصويت والجلسات والتعليقات والنسخ السابقة */
import { RT } from './runtime.js';
import { $, $$, S, clamp, clone, uid } from './state.js';
import { History, revive, strip } from './history.js';
import { getEl, selectedEls } from './hit.js';
import { VH, VW, requestRender } from './render/canvas.js';
import { toast } from './ui/toolbar.js';
import { closeModals } from './ui/modals.js';
import { fitToScreen } from './ui/zoom.js';
import { activeProject, esc, saveProjects, slug } from './projects/store.js';
import { BM, BMK, addComment, addDot, addVote, allComments, applyTopFilter, bmx, dotUsed, elText, score, topRanked, voterName, votesExport, votesImport } from './brainstorm/core.js';
import { bmBtn } from './brainstorm/ui.js';
import { boardName, dlText } from './export/markdown.js';
import { bmGen } from './brainstorm/generate.js';

function votingOn(on) {
  BM.votingOn = on == null ? !BM.votingOn : !!on;
  const bar = $('#voteBar');
  if (bar) bar.hidden = !BM.votingOn;
  if (BM.votingOn && !BM.voters.length) BM.voters = ['أنا'];
  updateVoteBar();
  requestRender();
  toast(BM.votingOn ? 'وضع التصويت شغّال / Voting on' : 'وضع التصويت اتقفل / Voting off');
}

function updateVoteBar() {
  const w = $('#vbWho'), l = $('#vbLeft');
  if (w) w.textContent = voterName();
  if (l) l.textContent = String(Math.max(0, BM.budget - dotUsed(voterName())));
}

function votePopup(el, sx, sy) {
  const pop = $('#votePop');
  if (!pop) return;
  pop.innerHTML = '<div class="vp-head">' + esc((elText(el) || 'شكل').slice(0, 40)) + '</div>' +
    '<div class="vp-row">' +
    '<button data-v="1" title="موافق +1">موافق +1</button>' +
    '<button data-v="-1" title="مش موافق −1">مش موافق −1</button>' +
    '<button data-v="dot" title="نقطة">نقطة</button>' +
    '</div><div class="vp-row">' +
    [1, 2, 3, 4, 5].map((n) => '<button data-v="' + n + '" title="' + n + ' نجوم">' + n + '★</button>').join('') +
    '</div><div class="vp-foot">الناخب: <b>' + esc(voterName()) + '</b> · متبقي ' + Math.max(0, BM.budget - dotUsed(voterName())) + ' نقطة</div>';
  pop.hidden = false;
  pop.style.left = Math.min(sx, VW - 210) + 'px';
  pop.style.top = Math.min(sy, VH - 190) + 'px';
  pop.dataset.id = el.id;
}

function closeVotePop() {
  const pop = $('#votePop');
  if (pop) pop.hidden = true;
}

function applyVote(kind) {
  const pop = $('#votePop');
  const el = getEl(pop && pop.dataset.id);
  if (!el) return;
  History.push();
  if (kind === 'dot') addDot(el);
  else addVote(el, Number(kind) || 0);
  closeVotePop();
  RT.afterChange(true);
  updateVoteBar();
  toast('صوت: ' + score(el) + ' / Voted');
}

function openTopFilter() {
  const ranked = topRanked(20);
  const body = '<p class="hintline">اعرض الأعلى تصويتًا بس. الباقي بيتخفي من اللوحة (من غير حذف).</p>' +
    '<div class="row"><label class="muted">عدد العناصر</label><input type="number" id="topN" min="1" max="50" value="' + (BM.topN || 5) + '"></div>' +
    '<div class="top-list">' + ranked.map((el, i) => '<div class="top-row"><b>' + (i + 1) + '</b><span>' + esc((elText(el) || 'شكل').slice(0, 60)) + '</span><em>' + score(el) + '</em></div>').join('') + '</div>' +
    '<div class="modal-foot"><button class="btn" id="topApply">اعرض الأعلى بس</button>' +
    '<button class="btn ghost" id="topClear">اعرض الكل</button></div>';
  bmGen('الأعلى تصويتًا', 'Top voted', body);
  $('#topApply').onclick = () => { BM.topN = clamp(parseInt($('#topN').value, 10) || 5, 1, 50); applyTopFilter(); closeModals(); toast('الفلتر شغّال / Filter on'); };
  $('#topClear').onclick = () => { BM.topN = 0; applyTopFilter(); closeModals(); toast('الفلتر اتقفل / Filter off'); };
}

function openTop3() {
  const cands = S.elements.filter((e) => elText(e) && !(e.bm && e.bm.frame));
  const slots = [1, 2, 3].map((n) => {
    const el = cands.find((e) => e.bm && e.bm.rank === n);
    return '<div class="slot" data-slot="' + n + '"><b>المركز ' + n + '</b><span>' + esc(el ? (elText(el) || '').slice(0, 40) : 'اسحب فكرة هنا') + '</span></div>';
  }).join('');
  const body = '<p class="hintline">اسحب الفكرة لخانة المركز، أو اضغط الفكرة وبعدها اضغط الخانة.</p>' +
    '<div class="slots">' + slots + '</div>' +
    '<div class="cand-list">' + cands.map((el) => '<div class="cand" draggable="true" data-id="' + el.id + '"><span>' + esc((elText(el) || '').slice(0, 70)) + '</span><em>' + score(el) + '</em></div>').join('') + '</div>' +
    '<div class="modal-foot"><button class="btn ghost" id="top3Clear">مسح المراكز</button></div>';
  bmGen('أهم ٣', 'Top 3', body);
  let picked = null;
  const bodyEl = $('#bmGenBody');
  bodyEl.addEventListener('click', (e) => {
    const cand = e.target.closest('.cand');
    if (cand) { picked = cand.dataset.id; $$('.cand').forEach((c) => c.classList.toggle('sel', c === cand)); return; }
    const slot = e.target.closest('[data-slot]');
    if (slot && picked) { assignRank(picked, Number(slot.dataset.slot)); openTop3(); }
  });
  bodyEl.addEventListener('dragstart', (e) => {
    const c = e.target.closest('.cand');
    if (c) { e.dataTransfer.setData('text/plain', c.dataset.id); picked = c.dataset.id; }
  });
  bodyEl.addEventListener('dragover', (e) => { if (e.target.closest('[data-slot]')) e.preventDefault(); });
  bodyEl.addEventListener('drop', (e) => {
    const slot = e.target.closest('[data-slot]');
    if (!slot) return;
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || picked;
    if (id) { assignRank(id, Number(slot.dataset.slot)); openTop3(); }
  });
  $('#top3Clear').onclick = () => {
    History.push();
    S.elements.forEach((el) => { if (el.bm) delete el.bm.rank; });
    RT.afterChange(true);
    openTop3();
  };
}

function assignRank(id, rank) {
  History.push();
  S.elements.forEach((el) => { if (el.bm && el.bm.rank === rank && el.id !== id) delete el.bm.rank; });
  const el = getEl(id);
  if (el) bmx(el).rank = rank;
  RT.afterChange(true);
  toast('المركز ' + rank + ' / Ranked');
}

const QUADS = [
  { id: 'qw', label: 'مكسب سريع (أثر عالي / مجهود قليل)', color: '#2f9e44' },
  { id: 'bb', label: 'رهان كبير (أثر عالي / مجهود عالي)', color: '#1c7ed6' },
  { id: 'fi', label: 'حشو (أثر قليل / مجهود قليل)', color: '#f08c00' },
  { id: 'th', label: 'مش مستاهل (أثر قليل / مجهود عالي)', color: '#e03131' }
];

function openMatrix() {
  const cands = S.elements.filter((e) => elText(e) && !(e.bm && e.bm.frame));
  const body = '<p class="hintline">اسحب الفكرة على الخانة المناسبة (أو اضغطها وبعدين اضغط الخانة).</p>' +
    '<div class="matrix">' + QUADS.map((q) => {
      const items = cands.filter((e) => e.bm && e.bm.quad === q.id);
      return '<div class="quad" data-quad="' + q.id + '" style="--qc:' + q.color + '"><b>' + esc(q.label) + '</b>' +
        items.map((e) => '<div class="qitem">' + esc((elText(e) || '').slice(0, 40)) + '</div>').join('') + '</div>';
    }).join('') + '</div>' +
    '<div class="cand-list">' + cands.map((el) => '<div class="cand" draggable="true" data-id="' + el.id + '"><span>' + esc((elText(el) || '').slice(0, 70)) + '</span><em>' + score(el) + '</em></div>').join('') + '</div>' +
    '<div class="modal-foot"><button class="btn ghost" id="matClear">مسح المصفوفة</button></div>';
  bmGen('مصفوفة أثر / مجهود', 'Impact / Effort', body);
  let picked = null;
  const bodyEl = $('#bmGenBody');
  bodyEl.addEventListener('click', (e) => {
    const cand = e.target.closest('.cand');
    if (cand) { picked = cand.dataset.id; $$('.cand').forEach((c) => c.classList.toggle('sel', c === cand)); return; }
    const quad = e.target.closest('[data-quad]');
    if (quad && picked) { setQuad(picked, quad.dataset.quad); openMatrix(); }
  });
  bodyEl.addEventListener('dragstart', (e) => {
    const c = e.target.closest('.cand');
    if (c) { e.dataTransfer.setData('text/plain', c.dataset.id); picked = c.dataset.id; }
  });
  bodyEl.addEventListener('dragover', (e) => { if (e.target.closest('[data-quad]')) e.preventDefault(); });
  bodyEl.addEventListener('drop', (e) => {
    const quad = e.target.closest('[data-quad]');
    if (!quad) return;
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || picked;
    if (id) { setQuad(id, quad.dataset.quad); openMatrix(); }
  });
  $('#matClear').onclick = () => {
    History.push();
    S.elements.forEach((el) => { if (el.bm) delete el.bm.quad; });
    RT.afterChange(true);
    openMatrix();
  };
}

function setQuad(id, quad) {
  History.push();
  const el = getEl(id);
  if (el) bmx(el).quad = quad;
  RT.afterChange(true);
}

function openSession() {
  if (!BM.voters.length) BM.voters = ['أنا'];
  if (!BM.voter) BM.voter = BM.voters[0];
  const body = '<p class="hintline">جلسة تصويت على جهاز واحد: ضيف أسماء المشاركين، حدد نقاط كل واحد، وبدّل الناخب وانت بتصوّت.</p>' +
    '<div class="row wrap"><label class="muted">حد النقاط لكل مشارك</label><input type="number" id="sessBudget" min="1" max="50" value="' + BM.budget + '" style="max-width:90px"></div>' +
    '<div class="sess-list" id="sessList">' + BM.voters.map((v) => '<div class="sess-row"><b>' + esc(v) + '</b><span class="muted">متبقي ' + Math.max(0, BM.budget - dotUsed(v)) + '</span>' +
      '<button class="btn ghost sm" data-pick="' + esc(v) + '">' + (BM.voter === v ? 'الحالي' : 'اختاره') + '</button>' +
      '<button class="btn danger sm" data-del="' + esc(v) + '">حذف</button></div>').join('') + '</div>' +
    '<div class="row" style="margin-top:10px"><input class="search" id="sessName" placeholder="اسم مشارك جديد…"><button class="btn ghost sm" id="sessAdd">إضافة</button></div>' +
    '<div class="modal-foot"><button class="btn" id="sessVote">ابدأ التصويت</button>' +
    '<button class="btn ghost" id="sessExport">تصدير نتيجة التصويت</button></div>';
  bmGen('جلسة تصويت', 'Voting session', body);
  const bodyEl = $('#bmGenBody');
  bodyEl.addEventListener('click', (e) => {
    const p = e.target.closest('[data-pick]');
    if (p) { BM.voter = p.dataset.pick; updateVoteBar(); openSession(); return; }
    const d = e.target.closest('[data-del]');
    if (d) { BM.voters = BM.voters.filter((v) => v !== d.dataset.del); if (BM.voter === d.dataset.del) BM.voter = BM.voters[0] || 'أنا'; openSession(); }
  });
  $('#sessAdd').onclick = () => {
    const v = ($('#sessName').value || '').trim();
    if (!v) return;
    if (BM.voters.indexOf(v) < 0) BM.voters.push(v);
    if (!BM.voter) BM.voter = v;
    openSession();
  };
  $('#sessBudget').onchange = () => { BM.budget = clamp(parseInt($('#sessBudget').value, 10) || 5, 1, 50); updateVoteBar(); };
  $('#sessVote').onclick = () => { closeModals(); votingOn(true); };
  $('#sessExport').onclick = () => {
    dlText(JSON.stringify(votesExport(), null, 2), slug(boardName()) + '-votes.json', 'application/json');
    toast('تم تصدير التصويت / Votes exported');
  };
}

function openVoteImport() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let data;
      try { data = JSON.parse(String(rd.result)); } catch (e) { toast('ملف غير صالح / Invalid file'); return; }
      if (!data || !Array.isArray(data.votes)) { toast('ده مش ملف تصويت / Not a votes file'); return; }
      History.push();
      const res = votesImport(data);
      if (data.voters) data.voters.forEach((v) => { if (BM.voters.indexOf(v) < 0) BM.voters.push(v); });
      RT.afterChange(true);
      toast('اتجمع: ' + res.merged + ' · مش لاقي: ' + res.missed + ' / Merged');
    };
    rd.readAsText(f);
  };
  inp.click();
}

function openComments() {
  const sel = selectedEls();
  const target = sel[0];
  const list = allComments();
  const body = '<p class="hintline">' + (target ? 'تعليق على: «' + esc((elText(target) || 'شكل').slice(0, 60)) + '»' : 'اختار شكل الأول عشان تضيف تعليق') + '</p>' +
    '<textarea class="ta" id="cmtText" style="min-height:80px" placeholder="اكتب تعليقك…"></textarea>' +
    '<div class="modal-foot"><button class="btn" id="cmtAdd"' + (target ? '' : ' disabled') + '>أضف تعليق</button>' +
    '<button class="btn ghost" id="cmtExport">تصدير التعليقات</button></div>' +
    '<div class="cmt-list">' + list.map(({ el, c }) => '<div class="cmt-row"><b>' + esc(c.who) + '</b> <span class="muted">على «' + esc((elText(el) || 'شكل').slice(0, 30)) + '»</span><p>' + esc(c.text) + '</p></div>').join('') || '<p class="muted">مفيش تعليقات لسه.</p>' + '</div>';
  bmGen('تعليقات', 'Comments', body);
  $('#cmtAdd').onclick = () => {
    const t = ($('#cmtText').value || '').trim();
    if (!t || !target) return;
    History.push();
    addComment(target, t, voterName());
    RT.afterChange(true);
    openComments();
    toast('التعليق اتضاف / Comment added');
  };
  $('#cmtExport').onclick = () => {
    const lines = ['# تعليقات — ' + boardName(), ''];
    list.forEach(({ el, c }) => lines.push('- **' + c.who + '** على «' + (elText(el) || 'شكل').slice(0, 40) + '»: ' + c.text));
    dlText(lines.join('\n'), slug(boardName()) + '-comments.md', 'text/markdown;charset=utf-8');
  };
}

function snapshotNow(label) {
  const p = activeProject();
  if (!p) return null;
  if (!p.snapshots) p.snapshots = [];
  const snap = {
    id: uid(), at: Date.now(), label: label || 'لقطة', n: S.elements.length,
    elements: S.elements.map(strip), bg: S.bg, bgColor: S.bgColor
  };
  p.snapshots.unshift(snap);
  while (p.snapshots.length > 10) p.snapshots.pop();
  saveProjects();
  return snap;
}

function openSnapshots() {
  const p = activeProject();
  if (!p.snapshots) p.snapshots = [];
  const fmt = (t) => {
    const d = new Date(t);
    const pad = (n) => String(n).padStart(2, '0');
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  };
  const body = '<p class="hintline">لقطات من اللوحة تقدر ترجعلها في أي وقت. آخر ١٠ لقطات بتتحفظ.</p>' +
    '<div class="snap-list">' + (p.snapshots.length ? p.snapshots.map((s) => '<div class="snap-row"><div><b>' + esc(s.label) + '</b><span class="muted">' + fmt(s.at) + ' · ' + s.n + ' عنصر</span></div>' +
      '<button class="btn ghost sm" data-restore="' + s.id + '">استرجاع</button>' +
      '<button class="btn danger sm" data-sdel="' + s.id + '">حذف</button></div>').join('') : '<p class="muted">مفيش لقطات بعد.</p>') + '</div>' +
    '<div class="modal-foot"><button class="btn" id="snapNow">خد لقطة دلوقتي</button></div>';
  bmGen('نسخ سابقة', 'Snapshots', body);
  const bodyEl = $('#bmGenBody');
  bodyEl.addEventListener('click', (e) => {
    const r = e.target.closest('[data-restore]');
    if (r) {
      const s = p.snapshots.find((x) => x.id === r.dataset.restore);
      if (!s) return;
      History.push();
      S.elements = (s.elements || []).map(revive);
      S.bg = s.bg || 'paper';
      S.bgColor = s.bgColor || null;
      S.selection = [];
      RT.afterChange(true);
      closeModals();
      fitToScreen();
      toast('اتسترجع / Restored');
      return;
    }
    const d = e.target.closest('[data-sdel]');
    if (d) { p.snapshots = p.snapshots.filter((x) => x.id !== d.dataset.sdel); saveProjects(); openSnapshots(); }
  });
  $('#snapNow').onclick = () => { snapshotNow('لقطة يدوية'); openSnapshots(); toast('اتخدت لقطة / Snapshot saved'); };
}

function copyToClipboardStore() {
  const sel = selectedEls();
  const list = (sel.length ? sel : S.elements).filter((e) => !e.link);
  if (!list.length) { toast('مفيش عناصر / Nothing to copy'); return; }
  const data = { at: Date.now(), elements: list.map(strip) };
  try { localStorage.setItem(BMK.clip, JSON.stringify(data)); toast('اتنسخوا (' + list.length + ') — الصقهم في أي لوحة / Copied'); }
  catch (e) { toast('مساحة التخزين امتلت / Storage full'); }
}

function pasteFromClipboardStore() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(BMK.clip) || 'null'); } catch (e) { data = null; }
  if (!data || !Array.isArray(data.elements) || !data.elements.length) { toast('مفيش عناصر منسوخة / Nothing copied'); return; }
  History.push();
  const ids = new Set(data.elements.map((e) => e.id));
  const map = new Map();
  const copies = data.elements.map((raw) => {
    const c = clone(raw);
    c.id = uid();
    map.set(raw.id, c.id);
    return c;
  });
  copies.forEach((c) => {
    if (c.bm && c.bm.parent && map.has(c.bm.parent)) c.bm.parent = map.get(c.bm.parent);
    if (c.link) c.link = { a: map.get(c.link.a) || c.link.a, b: map.get(c.link.b) || c.link.b };
    S.elements.push(revive(c));
  });
  S.selection = copies.map((c) => c.id);
  RT.afterChange(true);
  fitToScreen();
  toast('اتلصقوا (' + copies.length + ') / Pasted');
}

function openCross() {
  const has = (() => { try { return !!localStorage.getItem(BMK.clip); } catch (e) { return false; } })();
  bmGen('نسخ عناصر بين لوحتين', 'Cross-board', '<p class="hintline">انسخ العناصر المحددة من اللوحة دي، افتح لوحة تانية، والصقهم هناك.</p>' +
    '<div class="bm-grid">' + bmBtn('crosscopy', 'انسخ المحدد', '') + bmBtn('crosspaste', 'الصق في اللوحة دي', has ? '' : 'مفيش عناصر منسوخة') + '</div>');
  $('#bmGenBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bm]');
    if (!b) return;
    closeModals();
    if (b.dataset.bm === 'crosscopy') copyToClipboardStore(); else pasteFromClipboardStore();
  });
}

export { QUADS, applyVote, assignRank, closeVotePop, copyToClipboardStore, openComments, openCross, openMatrix, openSession, openSnapshots, openTop3, openTopFilter, openVoteImport, pasteFromClipboardStore, setQuad, snapshotNow, updateVoteBar, votePopup, votingOn };
