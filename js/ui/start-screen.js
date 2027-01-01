/* ui/start-screen.js — شاشة البداية */
import { RT } from '../runtime.js';
import { $ } from '../state.js';
import { toast } from './toolbar.js';
import { buildStartTemplates, buildTemplate, hideStart } from '../templates.js';
import { BM } from '../brainstorm/core.js';
import { addIdea } from '../brainstorm/draw.js';

function buildStartScreen() {
  const card = $('.start-card');
  if (!card || card.dataset.bmBuilt) return;
  card.dataset.bmBuilt = '1';
  card.innerHTML =
    '<div class="start-head">' +
    '<div class="start-mark">✎</div>' +
    '<h1 class="start-title">XMind — سبورة الأفكار <span>Idea board</span></h1>' +
    '</div>' +
    '<div class="start-capture">' +
    '<input id="startIdea" class="start-input" placeholder="اكتب فكرتك الأولى… واضغط Enter" autocomplete="off">' +
    '<button class="btn" id="startGo">ابدأ</button>' +
    '</div>' +
    '<div class="start-quick">' +
    '<button class="qlink" data-start="blank">لوحة فاضية</button><span class="dot">·</span>' +
    '<button class="qlink" data-start="tpls">قوالب</button><span class="dot">·</span>' +
    '<button class="qlink" data-start="open">افتح ملف</button><span class="dot">·</span>' +
    '<button class="qlink" data-start="resume" id="startResume" hidden>كمّل آخر لوحة</button>' +
    '<button class="qlink" data-start="demo">لوحة تجريبية</button>' +
    '</div>' +
    '<div class="start-tpls" id="startTpls" hidden></div>' +
    '<div id="startSavedTpls"></div>' +
    '<div class="start-foot">' +
    '<span class="muted">كل حاجة بتتحفظ تلقائي على جهازك — والأدوات المتقدمة (فحص مشروع، استيراد JSON، الخلفيات) في القائمة ⋯</span>' +
    '<button class="btn ghost sm" data-start="close" id="startBack" hidden>رجوع للوحة / Back</button>' +
    '</div>';
  const tpls = $('#startTpls');
  if (tpls) {
    tpls.dataset.built = '';
    tpls.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tpl]');
      if (b) buildTemplate(b.dataset.tpl);
    });
  }
  buildStartTemplates();
  wireStartScreen();
}

function wireStartScreen() {
  const card = $('.start-card');
  if (!card) return;
  const go = () => {
    const inp = $('#startIdea');
    const v = (inp && inp.value || '').trim();
    RT.startAction('blank');
    hideStart();
    if (v) {
      addIdea(v, { size: 24, maxW: 260 });
      toast('بدأنا — كمّل أفكارك من الشريط تحت / Started');
    }
    if (inp) inp.value = '';
    const q = $('#qInput');
    if (q && BM.ui.quick) setTimeout(() => q.focus(), 60);
  };
  $('#startGo').onclick = go;
  const inp = $('#startIdea');
  if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-start="tpls"]');
    if (b) {
      const box = $('#startTpls');
      if (box) box.hidden = !box.hidden;
    }
  });
}

export { buildStartScreen, wireStartScreen };
