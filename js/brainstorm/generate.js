/* brainstorm/generate.js — توليد أفكار وقوالب */
import { RT } from '../runtime.js';
import { $, S } from '../state.js';
import { History } from '../history.js';
import { elCenter } from '../geometry.js';
import { bumpAll, makeShape } from '../elements.js';
import { layoutText } from '../text-layout.js';
import { getEl, selectedEls } from '../hit.js';
import { requestRender } from '../render/canvas.js';
import { toast } from '../ui/toolbar.js';
import { closeModals, openModal } from '../ui/modals.js';
import { exportJSON } from '../storage.js';
import { fitToScreen } from '../ui/zoom.js';
import { importJSONText } from '../import/json.js';
import { copyText } from '../import/prompt.js';
import { esc } from '../projects/store.js';
import { exportPNG } from '../export/png.js';
import { BM, elText, linkEls } from './core.js';
import { addIdea, makeNode } from './draw.js';
import { toggleOutline } from './outline.js';
import { openFind } from './search.js';
import { timerStart } from './timer.js';
import { presentOn } from './present.js';
import { openComments, openCross, openMatrix, openSession, openSnapshots, openTop3, openTopFilter, openVoteImport, votingOn } from '../voting.js';
import { exportCSV, exportMd } from '../export/markdown.js';
import { exportSelectionPng, printBoard } from '../export/print.js';
import { copyPromptText, openPlan, openReport } from '../export/report.js';
import { copyShareLink, openQr, openShare } from '../share.js';
import { openMerge } from './merge.js';
import { duplicateBranch, frameSelection, groupSelection, linkSelection, openAlign, openLayout, openTags } from './organize.js';
import { saveUI, toggleQuickBar } from '../ui/theme.js';

function bmGen(title, en, body) {
  $('#bmGenTitle').innerHTML = esc(title) + ' <span>' + esc(en) + '</span>';
  $('#bmGenBody').innerHTML = body;
  openModal('#bmGenModal');
}

function bmAct(act) {
  const A = {
    quick: () => { closeModals(); const i = $('#qInput'); if (i) { i.focus(); } },
    generate: openGenerate,
    cards: openCards,
    timer: () => { closeModals(); toggleQuickBar(true); timerStart(); },
    combine: openCombine,
    tpls: openBmTemplates,
    split: openSplit,
    find: () => { closeModals(); openFind(); },
    align: openAlign,
    link: () => { closeModals(); linkSelection(); },
    outline: () => { closeModals(); toggleOutline(true); },
    group: () => { closeModals(); groupSelection(); },
    frame: () => { closeModals(); frameSelection(); },
    layout: openLayout,
    tags: openTags,
    branch: () => { closeModals(); duplicateBranch(); },
    detail: () => { BM.ui.detail = !BM.ui.detail; saveUI(); bumpAll(); requestRender(); toast(BM.ui.detail ? 'مستويات التفاصيل شغالة / Detail levels on' : 'مستويات التفاصيل مقفولة / Off'); },
    voteon: () => { closeModals(); votingOn(); },
    votefilter: openTopFilter,
    top3: openTop3,
    dots: openSession,
    matrix: openMatrix,
    session: openSession,
    voteimport: openVoteImport,
    md: () => { closeModals(); exportMd(); },
    csv: () => { closeModals(); exportCSV(); },
    print: () => { closeModals(); printBoard(false); },
    plan: () => { closeModals(); openPlan(); },
    report: () => { closeModals(); openReport(); },
    prompt: () => { closeModals(); copyPromptText(); },
    selpng: () => { closeModals(); exportSelectionPng(); },
    share: () => { closeModals(); openShare(); },
    qr: () => { closeModals(); openQr(); },
    sharefile: () => exportJSON(),
    sharepng: () => exportPNG(),
    sharelink: async () => { const l = await copyShareLink(); if (l) toast('الرابط اتنسخ / Link copied'); },
    shareqr: () => openQr(),
    sharemd: () => exportMd(),
    shareprint: () => printBoard(false),
    comment: () => { closeModals(); openComments(); },
    snap: () => { closeModals(); openSnapshots(); },
    present: () => { closeModals(); presentOn(); },
    merge: () => { closeModals(); openMerge(); },
    cross: openCross
  };
  const f = A[act];
  if (f) f();
}

const GEN_PROMPT = 'أنت مساعد عصف ذهني. الموضوع: «{IDEA}».\n' +
  'اقترح ١٢ فكرة متنوعة (عملية، جريئة، وغير متوقعة) وكل فكرة ليها ٢–٣ أفكار فرعية.\n' +
  'رجّع JSON فقط بالشكل ده:\n' +
  '{"ideas":[{"text":"الفكرة","children":["فرع ١","فرع ٢"]}]}\n' +
  'بدون أي كلام قبل أو بعد الـ JSON.';

function openGenerate() {
  const seed = (S.selection.length === 1 ? elText(getEl(S.selection[0])) : '') || '';
  const prompt = GEN_PROMPT.replace('{IDEA}', seed || 'اكتب موضوعك هنا');
  bmGen('ولّد أفكار', 'Generate', 
    '<p class="hintline">١) انسخ البرومبت وشغّله في أي مساعد ذكي. ٢) الصق نتيجة الـ JSON تحت واضغط استيراد — الأفكار تبقى أشكال على اللوحة.</p>' +
    '<textarea class="ta" id="genPrompt" readonly style="min-height:130px">' + esc(prompt) + '</textarea>' +
    '<div class="modal-foot"><button class="btn ghost" id="genCopy">نسخ البرومبت</button></div>' +
    '<textarea class="ta" id="genJson" placeholder=\'{"ideas":[{"text":"فكرة","children":["فرع"]}]}\' style="min-height:110px;margin-top:10px"></textarea>' +
    '<div class="modal-foot"><button class="btn" id="genImport">استيراد النتيجة</button>' +
    '<button class="btn ghost" id="genFile">من ملف</button></div>');
  $('#genCopy').onclick = () => { copyText(prompt); toast('اتنسخ / Copied'); };
  $('#genImport').onclick = () => importIdeas($('#genJson').value);
  $('#genFile').onclick = () => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => importIdeas(String(rd.result));
      rd.readAsText(f);
    };
    inp.click();
  };
}

function importIdeas(raw) {
  let data;
  try { data = JSON.parse(raw); } catch (e) { toast('JSON غير صالح / Invalid JSON'); return; }
  let ideas = [];
  if (Array.isArray(data)) ideas = data;
  else if (data && Array.isArray(data.ideas)) ideas = data.ideas;
  else if (data && Array.isArray(data.elements)) { importJSONText(raw, 'merge'); closeModals(); return; }
  const list = ideas.map((it) => (typeof it === 'string' ? { text: it } : it)).filter((it) => it && it.text);
  if (!list.length) { toast('مفيش أفكار في الـ JSON / No ideas found'); return; }
  History.push();
  const rootSel = S.selection.length === 1 ? getEl(S.selection[0]) : null;
  const cols = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(list.length))));
  const x0 = rootSel ? elCenter(rootSel).x + 380 : 100;
  const y0 = rootSel ? elCenter(rootSel).y - ((list.length - 1) * 110) / 2 : 100;
  list.forEach((it, i) => {
    const el = makeNode(it.text, { size: 20, maxW: 220 });
    el.x = x0 + (i % cols) * 300;
    el.y = y0 + Math.floor(i / cols) * 150;
    S.elements.push(el);
    if (rootSel) linkEls(rootSel, el);
    (it.children || []).forEach((c, j) => {
      const kid = makeNode(typeof c === 'string' ? c : (c && c.text) || '', { size: 17, maxW: 190, fill: '#f8f9fa' });
      kid.x = el.x + 60 + j * 0;
      kid.y = el.y + 110 + j * 60;
      S.elements.push(kid);
      linkEls(el, kid);
    });
  });
  RT.afterChange(true);
  closeModals();
  fitToScreen();
  toast('اتضافت ' + list.length + ' فكرة / Ideas added');
}

const CARD_DECKS = {
  scamper: { label: 'SCAMPER', items: ['استبدل: إيه اللي ممكن نستبدله؟', 'اجمع: إيه اللي ممكن ندمجه؟', 'كيّف: إيه اللي نعدله؟', 'كبّر: إيه اللي نضخمه؟', 'صغّر: إيه اللي نشيله؟', 'استخدم غير كده: إيه استخدام تاني؟', 'اعكس: إيه اللي يحصل لو عكسنا؟'] },
  why: { label: '٥ ليه', items: ['ليه المشكلة دي موجودة؟', 'وليه ده بيحصل؟', 'وليه ده أصلاً؟', 'وليه ماحدش حللها قبل كده؟', 'وليه الحل ده هيفرق؟'] },
  reverse: { label: 'اعكس المشكلة', items: ['إزاي نعمل المشكلة أسوأ حاجة ممكنة؟', 'إيه اللي لو عملناه هيفشل أكيد؟', 'إيه اللي بيخلي الناس تسيبنا؟', 'إيه اللي منعملهوش وبيلومنا عليه العميل؟'] },
  starburst: { label: 'Starbursting', items: ['مين المستفيد؟', 'إيه بالظبط اللي بيحصل؟', 'إمتى؟', 'فين؟', 'ليه مهم؟', 'إزاي نعمله؟'] }
};

function openCards() {
  const body = Object.keys(CARD_DECKS).map((k) => {
    const d = CARD_DECKS[k];
    return '<div class="deck"><div class="deck-h"><b>' + esc(d.label) + '</b><button class="btn ghost sm" data-deck="' + k + '">أضف الكل</button></div>' +
      '<div class="cards">' + d.items.map((q) => '<button class="card" data-card="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div></div>';
  }).join('');
  bmGen('بطاقات أسئلة إبداعية', 'Creative cards', '<p class="hintline">اضغط أي بطاقة تبقى ملاحظة على اللوحة. «أضف الكل» يحط المجموعة كلها مرتبة.</p>' + body);
  $('#bmGenBody').addEventListener('click', (e) => {
    const card = e.target.closest('[data-card]');
    if (card) {
      addIdea(card.dataset.card, { fill: '#fff3bf', size: 19 });
      toast('اتضافت البطاقة / Card added');
      return;
    }
    const deck = e.target.closest('[data-deck]');
    if (deck) {
      const items = CARD_DECKS[deck.dataset.deck].items;
      items.forEach((q, i) => addIdea(q, { fill: '#fff3bf', size: 19, pos: { x: 80 + (i % 2) * 320, y: 80 + Math.floor(i / 2) * 150 } }));
      toast('اتضافت ' + items.length + ' بطاقة / Cards added');
    }
  });
}

function openCombine() {
  const sel = selectedEls().filter((e) => elText(e));
  if (sel.length !== 2) { toast('اختار فكرتين بالظبط / Select exactly two ideas'); return; }
  const a = elText(sel[0]), b = elText(sel[1]);
  const prompt = 'عندي فكرتين عصف ذهني:\n١) ' + a + '\n٢) ' + b + '\n\nادمجهم في فكرة واحدة جديدة أقوى، واقترح ٣ أشكال للدمج (منتج/خدمة/عملية) وكل واحد بجملة تنفيذ.';
  bmGen('دمج فكرتين', 'Combine', '<p class="hintline">«' + esc(a.slice(0, 60)) + '» + «' + esc(b.slice(0, 60)) + '»</p>' +
    '<textarea class="ta" id="cmbPrompt" readonly style="min-height:150px">' + esc(prompt) + '</textarea>' +
    '<div class="modal-foot"><button class="btn" id="cmbCopy">نسخ البرومبت</button>' +
    '<button class="btn ghost" id="cmbAdd">أضف شكل الدمج على اللوحة</button></div>');
  $('#cmbCopy').onclick = () => { copyText(prompt); toast('اتنسخ / Copied'); };
  $('#cmbAdd').onclick = () => {
    History.push();
    const el = makeNode('دمج: ' + a.slice(0, 40) + ' + ' + b.slice(0, 40), { fill: '#d0bfff', size: 20 });
    el.x = (elCenter(sel[0]).x + elCenter(sel[1]).x) / 2 - el.w / 2;
    el.y = Math.max(elCenter(sel[0]).y, elCenter(sel[1]).y) + 200;
    S.elements.push(el);
    linkEls(sel[0], el); linkEls(sel[1], el);
    RT.afterChange(true);
    closeModals();
    toast('اتضاف شكل الدمج / Merge node added');
  };
}

function openSplit() {
  bmGen('تفكيك نص طويل', 'Split text', '<p class="hintline">الصق نص أو نقاط، وكل سطر/نقطة تبقى فكرة لوحدها على اللوحة.</p>' +
    '<textarea class="ta" id="splText" style="min-height:200px" placeholder="نقطة في كل سطر…"></textarea>' +
    '<div class="modal-foot"><button class="btn" id="splGo">فكّك لأفكار</button>' +
    '<label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="splLink" checked> اربطهم بفكرة مركزية</label></div>');
  $('#splGo').onclick = () => {
    const raw = $('#splText').value || '';
    const parts = raw.split(/\n|•|·|؛|;|\.\s/).map((s) => s.trim()).filter((s) => s.length > 1);
    if (!parts.length) { toast('مفيش نص / Nothing to split'); return; }
    History.push();
    const root = $('#splLink').checked ? makeNode('النص الأصلي', { size: 18, fill: '#e7f5ff' }) : null;
    if (root) { root.x = 80; root.y = 60; S.elements.push(root); }
    parts.forEach((p, i) => {
      const el = makeNode(p, { size: 18, maxW: 240 });
      el.x = 400 + (i % 3) * 300;
      el.y = 60 + Math.floor(i / 3) * 130;
      S.elements.push(el);
      if (root) linkEls(root, el);
    });
    RT.afterChange(true);
    closeModals();
    fitToScreen();
    toast('اتفككت لـ ' + parts.length + ' فكرة / Split done');
  };
}

const BM_TEMPLATES = [
  { id: 'starburst', ar: 'Starbursting', build: () => starBurst() },
  { id: 'crazy8', ar: 'Crazy 8s', build: () => crazy8() },
  { id: 'six35', ar: '6-3-5', build: () => sixThreeFive() }
];

function openBmTemplates() {
  bmGen('قوالب عصف إضافية', 'Templates', '<p class="hintline">قوالب جاهزة بترسم على اللوحة الحالية.</p><div class="bm-grid">' +
    BM_TEMPLATES.map((t) => '<button class="bm-act" data-tpl-bm="' + t.id + '"><b>' + t.ar + '</b><span>' + (t.id === 'starburst' ? '٦ أسئلة حول الفكرة' : t.id === 'crazy8' ? '٨ مربعات سريعة' : '٦ أفكار × ٣ جولات') + '</span></button>').join('') + '</div>');
  $('#bmGenBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tpl-bm]');
    if (!b) return;
    const t = BM_TEMPLATES.find((x) => x.id === b.dataset.tplBm);
    closeModals();
    if (t) t.build();
  });
}

function frameAt(label, x, y, w, h) {
  const r = makeShape('rect', x, y, w, h);
  r.bm = { frame: label, frameColor: '#868e96' };
  r.fill = 'transparent';
  r.stroke = '#adb5bd';
  r.strokeWidth = 1.4;
  S.elements.unshift(r);
  return r;
}

function starBurst() {
  History.push();
  const root = makeNode('الفكرة', { size: 22, fill: '#e7f5ff' });
  root.x = 480; root.y = 320; S.elements.push(root);
  const qs = CARD_DECKS.starburst.items;
  qs.forEach((q, i) => {
    const a = (i / qs.length) * Math.PI * 2 - Math.PI / 2;
    const el = makeNode(q, { size: 18, maxW: 190, fill: '#fff3bf' });
    el.x = 480 + Math.cos(a) * 340 - el.w / 2;
    el.y = 320 + Math.sin(a) * 260 - el.h / 2;
    S.elements.push(el);
    linkEls(root, el);
  });
  RT.afterChange(true); fitToScreen(); toast('Starbursting / Template added');
}

function crazy8() {
  History.push();
  const f = frameAt('Crazy 8s', 60, 40, 1180, 620);
  for (let i = 0; i < 8; i++) {
    const el = makeNode('فكرة ' + (i + 1), { size: 18, fill: '#ffffff' });
    el.x = 110 + (i % 4) * 290;
    el.y = 120 + Math.floor(i / 4) * 280;
    S.elements.push(el);
  }
  RT.afterChange(true); fitToScreen(); toast('Crazy 8s / Template added');
}

function sixThreeFive() {
  History.push();
  frameAt('6-3-5', 40, 30, 1240, 720);
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 6; r++) {
      const el = makeNode('', { size: 16, fill: '#ffffff', maxW: 150 });
      el.text = '—';
      layoutText(el);
      el.x = 80 + c * 400 + (r % 2) * 180;
      el.y = 90 + Math.floor(r / 2) * 190;
      S.elements.push(el);
    }
  }
  RT.afterChange(true); fitToScreen(); toast('6-3-5 / Template added');
}

export { BM_TEMPLATES, CARD_DECKS, GEN_PROMPT, bmAct, bmGen, crazy8, frameAt, importIdeas, openBmTemplates, openCards, openCombine, openGenerate, openSplit, sixThreeFive, starBurst };
