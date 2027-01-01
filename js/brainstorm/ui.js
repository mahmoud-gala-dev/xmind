/* brainstorm/ui.js — واجهة أدوات العصف */
import { RT } from '../runtime.js';
import { $, S } from '../state.js';
import { openModal } from '../ui/modals.js';
import { BM } from './core.js';

function bmBuildUI() {
  const html = `
<div class="qbar" id="qbar">
  <input id="qInput" class="qinput" placeholder="اكتب فكرة واضغط Enter…" autocomplete="off">
  <button class="qbtn primary" id="qAdd" title="أضف فكرة / Add idea">+ فكرة</button>
  <span class="qcount" id="qCount">0</span>
  <button class="qbtn" id="qTimer" title="مؤقت عصف ٥ دقايق / 5-min timer">مؤقت <b id="qTimerLbl">5:00</b></button>
  <button class="qbtn" id="qVote" title="وضع التصويت / Voting mode">تصويت</button>
  <button class="qbtn" id="qMore" title="المزيد / More">المزيد</button>
</div>

<div class="bmbar" id="voteBar" hidden>
  <span>وضع التصويت · <b id="vbWho">أنا</b> · متبقي <b id="vbLeft">5</b> نقطة</span>
  <button class="qbtn" id="vbNext">تغيير الناخب</button>
  <button class="qbtn" id="vbOff">إيقاف</button>
</div>

<div class="vote-pop" id="votePop" hidden></div>

<aside class="side" id="outline" hidden>
  <div class="side-head">
    <h3>المخطط <span>Outline</span></h3>
    <button class="icon-btn" id="olClose">✕</button>
  </div>
  <div class="side-row">
    <input class="search" id="olSearch" placeholder="فلتر…">
    <button class="btn ghost sm" id="olTidy">رتّب</button>
  </div>
  <div class="ol-list" id="olList"></div>
  <div class="side-foot">
    <button class="btn ghost sm" id="olTree">تخطيط شجري</button>
    <button class="btn ghost sm" id="olRadial">حول المركز</button>
  </div>
</aside>

<div class="findbar" id="findBar" hidden>
  <input id="findInput" class="search" placeholder="ابحث في اللوحة… (Ctrl+F)">
  <span class="find-n" id="findN">0/0</span>
  <button class="qbtn" id="findPrev">↑</button>
  <button class="qbtn" id="findNext">↓</button>
  <button class="qbtn" id="findClose">✕</button>
</div>

<div class="modal" id="bmModal" hidden>
  <div class="modal-card wide">
    <div class="modal-head"><h2>أدوات العصف الذهني <span>Brainstorm</span></h2><button class="icon-btn" data-close>✕</button></div>
    <div class="bm-tabs" id="bmTabs"></div>
    <div class="bm-body" id="bmBody"></div>
  </div>
</div>

<div class="modal" id="cmdModal" hidden>
  <div class="modal-card">
    <div class="modal-head"><h2>لوحة الأوامر <span>Ctrl+K</span></h2><button class="icon-btn" data-close>✕</button></div>
    <input id="cmdInput" class="search" placeholder="اكتب اسم أمر…" autocomplete="off">
    <div class="cmd-list" id="cmdList"></div>
  </div>
</div>

<div class="modal" id="bmGenModal" hidden>
  <div class="modal-card wide">
    <div class="modal-head"><h2 id="bmGenTitle">ولّد أفكار <span>Generate</span></h2><button class="icon-btn" data-close>✕</button></div>
    <div id="bmGenBody"></div>
  </div>
</div>

<div class="present-bar" id="presentBar" hidden>
  <button class="qbtn" id="prPrev">→</button>
  <span id="prPos">1 / 1</span>
  <button class="qbtn" id="prNext">←</button>
  <button class="qbtn" id="prExit">خروج</button>
</div>
`;
  const host = document.createElement('div');
  host.id = 'bmHost';
  host.innerHTML = html;
  document.body.appendChild(host);
}

const BM_TABS = [
  { id: 'gen', label: 'توليد' },
  { id: 'org', label: 'تنظيم' },
  { id: 'vote', label: 'تصويت' },
  { id: 'out', label: 'تحويل' },
  { id: 'col', label: 'تعاون' }
];

RT.bmTab = 'gen';

function openBrainstorm(tab) {
  if (tab) RT.bmTab = tab;
  openModal('#bmModal');
  renderBrainstorm();
}

function renderBrainstorm() {
  const tabs = $('#bmTabs');
  if (!tabs) return;
  tabs.innerHTML = BM_TABS.map((t) => '<button class="bm-tab' + (t.id === RT.bmTab ? ' sel' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>').join('');
  const body = $('#bmBody');
  body.innerHTML = BM_TABS.find((t) => t.id === RT.bmTab) ? bmBodyHTML(RT.bmTab) : '';
  body.scrollTop = 0;
}

function bmBtn(act, label, hint) {
  return '<button class="bm-act" data-bm="' + act + '"><b>' + label + '</b>' + (hint ? '<span>' + hint + '</span>' : '') + '</button>';
}

function bmBodyHTML(tab) {
  const sel = S.selection.length;
  if (tab === 'gen') {
    return '<div class="bm-sec">توليد الأفكار</div><div class="bm-grid">' +
      bmBtn('quick', 'خانة فكرة سريعة', 'اكتب في الشريط تحت واضغط Enter') +
      bmBtn('generate', 'ولّد أفكار (برومبت + استيراد)', 'برومبت جاهز، وتستورد النتيجة أشكال على اللوحة') +
      bmBtn('cards', 'بطاقات أسئلة إبداعية', 'SCAMPER · ٥ ليه · اعكس المشكلة') +
      bmBtn('timer', 'مؤقت عصف ٥ دقايق', 'عدّاد أفكار مع الوقت') +
      bmBtn('combine', 'دمج فكرتين', 'اختار فكرتين → برومبت دمج') +
      bmBtn('tpls', 'قوالب عصف إضافية', 'Starbursting · Crazy 8s · 6-3-5') +
      bmBtn('split', 'تفكيك نص طويل', 'كل نقطة تبقى فكرة') +
      '</div>';
  }
  if (tab === 'org') {
    return '<div class="bm-sec">تنظيم اللوحة · محدد: ' + sel + '</div><div class="bm-grid">' +
      bmBtn('find', 'بحث في اللوحة', 'Ctrl+F بتمييز النتائج') +
      bmBtn('align', 'محاذاة وتوزيع وترتيب شبكي', 'يشتغل على المحدد أو اللوحة كلها') +
      bmBtn('link', 'ربط شكلين بسهم متحرك', 'اختار شكلين') +
      bmBtn('outline', 'المخطط الجانبي', 'شجرة الأفكار') +
      bmBtn('group', 'تجميع / فك تجميع', 'تجميع + طي وفتح') +
      bmBtn('frame', 'إطار مسمّى', 'Frames') +
      bmBtn('layout', 'تخطيط تلقائي', 'حول المركز / شجري') +
      bmBtn('tags', 'وسوم وألوان دلالية', 'وفلتر بالوسم') +
      bmBtn('branch', 'نسخ فرع بكل أبنائه', 'اختار عقدة') +
      bmBtn('detail', 'مستويات تفاصيل عند التكبير', 'نص أقل عند التصغير') +
      '</div>';
  }
  if (tab === 'vote') {
    return '<div class="bm-sec">التصويت والاختيار</div><div class="bm-grid">' +
      bmBtn('voteon', 'وضع التصويت (👍/👎 أو نجوم)', BM.votingOn ? 'شغّال دلوقتي' : 'اضغط على أي شكل وتحط صوتك') +
      bmBtn('votefilter', 'الأعلى تصويتًا فقط', 'إخفاء الباقي') +
      bmBtn('top3', 'أهم ٣ (بالسحب)', 'ترتيب المراكز') +
      bmBtn('dots', 'نقاط (Dot voting)', 'حد نقاط لكل مشارك') +
      bmBtn('matrix', 'مصفوفة أثر / مجهود', 'أربع خانات') +
      bmBtn('session', 'جلسة تصويت بأسماء', 'أسماء المشاركين + تصدير') +
      bmBtn('voteimport', 'تجميع تصويت من ملفات', 'استورد نتيجة تصويت وجمّعها') +
      '</div>';
  }
  if (tab === 'out') {
    return '<div class="bm-sec">تحويل اللوحة لمخرجات</div><div class="bm-grid">' +
      bmBtn('md', 'تصدير Markdown / نص', 'نسخة نصية منظمة') +
      bmBtn('csv', 'تصدير مهام CSV', 'خطوة، مالك، تاريخ') +
      bmBtn('print', 'طباعة / PDF', 'اطبع اللوحة أو المحدد') +
      bmBtn('plan', 'حوّل لخطة', 'خطوة / مالك / تاريخ') +
      bmBtn('report', 'تقرير اجتماع', 'محضر + قرارات + مهام') +
      bmBtn('prompt', 'نسخ اللوحة كنص لبرومبت', 'يلزق في أي مساعد') +
      bmBtn('selpng', 'تصدير صورة للمحدد بس', 'PNG للتحديد') +
      '</div>';
  }
  return '<div class="bm-sec">التعاون والمراجعة</div><div class="bm-grid">' +
    bmBtn('share', 'شارك (ملف + صورة + رابط)', 'زر واحد') +
    bmBtn('qr', 'QR للوحة', 'امسحه من الموبايل') +
    bmBtn('comment', 'تعليقات بدبوس', 'على الأشكال + تصدير') +
    bmBtn('snap', 'نسخ سابقة (Snapshots)', 'لقطات واسترجاع') +
    bmBtn('present', 'وضع عرض / مراجعة', 'قفل تحرير + تنقل') +
    bmBtn('merge', 'دمج لوحة حد تاني', 'مع كشف تعارض') +
    bmBtn('cross', 'نسخ عناصر بين لوحتين', 'نسخ هنا ولصق في لوحة تانية') +
    '</div>';
}

export { BM_TABS, bmBodyHTML, bmBtn, bmBuildUI, openBrainstorm, renderBrainstorm };
