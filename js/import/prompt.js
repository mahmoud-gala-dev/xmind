/* import/prompt.js — برومبت فحص المشروع */
import { $, $$ } from '../state.js';
import { toast } from '../ui/toolbar.js';
import { closeModals, openModal } from '../ui/modals.js';
import { download } from '../storage.js';
import { hideStart } from '../templates.js';
import { wireZoomPop } from '../extras/zoom.js';
import { importJSONText } from './json.js';
import { wireProjects } from '../projects/wire.js';

const PROMPT_LINES = [
  'أنت مهندس برمجيات أول وكبير مراجعين في نفس الوقت. مهمتك: تفحص المشروع البرمجي المرفق بالكامل، وتشرحه بالعربي المصري البسيط، وترجع النتيجة في صيغة JSON جاهزة للاستيراد في برنامج XMind (خريطة ذهنية + شرح كامل).',
  '',
  '## 1) قواعد الفحص',
  '- اقرأ كل الملفات المهمة: هيكل المجلدات، package.json أو requirements.txt أو composer.json أو pubspec.yaml، ملفات الإعدادات، المسارات (routes)، الصفحات، المكونات (components)، الخدمات، طبقة البيانات (models / schema / migrations)، الـ API، الاختبارات، سكربتات التشغيل، و README.',
  '- ممنوع تفترض أي حاجة مش مكتوبة في الملفات. لو حاجة مش واضحة اكتب: غير واضح في الكود.',
  '- متكتبش أي قيمة سرية (مفاتيح، كلمات مرور، توكنات). اذكر أسماء المتغيرات بس.',
  '- اربط كل وظيفة بالملف اللي فيها، واذكر رقم السطر لو قدرت.',
  '- الشرح بالعربي المصري، بسيط ومباشر، من غير حشو ومن غير كلام إنجليزي زايد.',
  '',
  '## 2) شكل الإخراج',
  'رجّع JSON فقط: من غير أي كلام قبله أو بعده، ومن غير علامات كود، وبالشكل ده بالظبط:',
  '{',
  '  "format": "xmind-explainer/v1",',
  '  "project": "اسم المشروع",',
  '  "summary": "من 3 لـ 6 أسطر: المشروع بيعمل إيه، لمين، وأهم حاجة فيه.",',
  '  "tech": ["React", "Node.js", "PostgreSQL"],',
  '  "tree": {',
  '    "title": "اسم المشروع",',
  '    "children": [',
  '      { "title": "المعمارية", "children": [ { "title": "الواجهة: React + Vite" }, { "title": "الباك إند: Express" } ] },',
  '      { "title": "أهم الملفات", "children": [ { "title": "src/App.jsx نقطة الدخول" } ] }',
  '    ]',
  '  },',
  '  "sections": [',
  '    { "title": "المعمارية والتدفق", "points": ["نقطة 1", "نقطة 2", "نقطة 3"] }',
  '  ],',
  '  "files": [ { "path": "src/App.jsx", "role": "نقطة الدخول وتركيب الصفحات" } ],',
  '  "flow": ["تنزيل المشروع", "تثبيت الحزم", "تجهيز ملف المتغيرات", "تشغيل المشروع محلياً"],',
  '  "glossary": [ { "term": "State", "meaning": "حالة الواجهة اللي بتتغير" } ],',
  '  "notes": ["ملاحظة أو تحذير أو مقترح تحسين"]',
  '}',
  '',
  '## 3) تفاصيل الحقول',
  '- project: اسم المشروع زي ما هو مكتوب.',
  '- summary: ملخص قصير يخلي أي حد يفهم المشروع من أول قراءة.',
  '- tech: أهم 3 لـ 12 تقنية أو مكتبة مستخدمة فعلاً في الكود.',
  '- tree: الخريطة الذهنية. الجذر اسم المشروع، وتحته من 5 لـ 8 فروع: المعمارية، أهم الملفات، الصفحات والمسارات، البيانات، التشغيل، نقاط القوة، المخاطر والديون الفنية. كل فرع تحته من 2 لـ 6 أبناء، وكل عنوان 6 كلمات كحد أقصى. أقصى عمق 3 مستويات وأقصى عدد عناصر 60.',
  '- sections: من 4 لـ 8 أقسام شرح تفصيلي، كل قسم عنوان ومن 5 لـ 10 نقاط، وكل نقطة جملة كاملة مفيدة.',
  '- files: من 5 لـ 15 ملف من الأهم للأقل أهمية، وكل ملف بدوره في المشروع.',
  '- flow: خطوات تشغيل المشروع من أول ما تنزّله لحد ما يشتغل على جهازك، خطوة واحدة في كل عنصر.',
  '- glossary: من 5 لـ 12 مصطلح تقني ورد في الكود، ومعناه بالعربي ببساطة.',
  '- notes: من 3 لـ 8 ملاحظات: مخاطر، أخطاء محتملة، ديون فنية، ومقترحات تحسين مرتبة بالأهمية.',
  '',
  '## 4) لو المشروع كبير',
  '- ابدأ بالملفات الأساسية، واذكر في notes إن فيه أجزاء اتفحصت بشكل أعمق من غيرها.',
  '- لو فيه أكثر من تطبيق (واجهة / باك إند / موبايل) اعمل قسم لكل واحد منهم.',
  '',
  'ابدأ الفحص دلوقتي، وارجع JSON بس.'
];

const PROMPT_TEXT = PROMPT_LINES.join('\n');

let jsonMode = 'replace';

function copyText(str) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(str).then(() => true).catch(() => copyFallback(str));
  }
  return Promise.resolve(copyFallback(str));
}

function copyFallback(str) {
  try {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (err) { return false; }
}

function openPrompt() {
  const box = $('#promptText');
  if (box) box.value = PROMPT_TEXT;
  openModal('#promptModal');
}

function openJsonImport() {
  openModal('#jsonModal');
  setTimeout(() => { const t = $('#jsonInput'); if (t) t.focus(); }, 60);
}

function setJsonMode(m) {
  jsonMode = m === 'merge' ? 'merge' : 'replace';
  $$('#jsonModal [data-mode]').forEach((b) => b.classList.toggle('sel', b.dataset.mode === jsonMode));
}

function wireExtras() {
  wireZoomPop();

  const promptBtn = $('#promptBtn');
  if (promptBtn) promptBtn.addEventListener('click', () => { closeModals(); openPrompt(); });
  const pasteBtn = $('#pasteJsonBtn');
  if (pasteBtn) pasteBtn.addEventListener('click', () => { closeModals(); openJsonImport(); });

  const startTile = $('#startScreen');
  if (startTile) startTile.addEventListener('click', (e) => {
    const b = e.target.closest('[data-start="prompt"]');
    if (b) { e.preventDefault(); hideStart(); openPrompt(); }
  });

  $$('#jsonModal [data-mode]').forEach((b) => b.addEventListener('click', () => setJsonMode(b.dataset.mode)));
  const go = $('#jsonImportGo');
  if (go) go.addEventListener('click', () => {
    const raw = ($('#jsonInput') || {}).value || '';
    if (!raw.trim()) { toast('الصق JSON الأول / Paste JSON first'); return; }
    if (importJSONText(raw, jsonMode)) { closeModals(); const t = $('#jsonInput'); if (t) t.value = ''; }
  });
  const jsonFile = $('#jsonFileBtn');
  if (jsonFile) jsonFile.addEventListener('click', () => $('#fileInput').click());

  const copyBtn = $('#copyPrompt');
  if (copyBtn) copyBtn.addEventListener('click', () => {
    copyText(($('#promptText') || {}).value || PROMPT_TEXT).then((ok) => {
      toast(ok ? 'تم نسخ البرومبت / Prompt copied' : 'انسخ النص يدوي / Copy manually');
    });
  });
  const dlBtn = $('#downloadPrompt');
  if (dlBtn) dlBtn.addEventListener('click', () => {
    download(new Blob([PROMPT_TEXT], { type: 'text/plain;charset=utf-8' }), 'xmind-project-prompt.txt');
    toast('تم تحميل البرومبت / Prompt saved');
  });
  const toImport = $('#promptToImport');
  if (toImport) toImport.addEventListener('click', () => { closeModals(); openJsonImport(); });

  const box = $('#promptText');
  if (box && !box.value) box.value = PROMPT_TEXT;

  wireProjects();
}

export { PROMPT_LINES, PROMPT_TEXT, copyFallback, copyText, jsonMode, openJsonImport, openPrompt, setJsonMode, wireExtras };
