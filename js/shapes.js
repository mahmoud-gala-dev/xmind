/* shapes.js — الأشكال والقالب وقائمة Tab */
import { RT } from './runtime.js';
import { $ } from './state.js';

const SHAPES = [
  { id: 'rect', ar: 'مستطيل', en: 'Rectangle', icon: 'square' },
  { id: 'ellipse', ar: 'دائرة', en: 'Ellipse', icon: 'circle' },
  { id: 'diamond', ar: 'معين', en: 'Diamond', icon: 'diamond' },
  { id: 'arrow', ar: 'سهم', en: 'Arrow', icon: 'arrow-up-right' },
  { id: 'line', ar: 'خط', en: 'Line', icon: 'minus' },
  { id: 'text', ar: 'نص', en: 'Text', icon: 'type' },
  { id: 'table', ar: 'جدول', en: 'Table', icon: 'grid-2x2' },
  { id: 'checklist', ar: 'قائمة', en: 'Checklist', icon: 'list-checks' },
  { id: 'sticky', ar: 'ملاحظة لاصقة', en: 'Sticky note', icon: 'sticky-note' },
  { id: 'icon', ar: 'أيقونة', en: 'Icon', icon: 'sparkles' },
  { id: 'image', ar: 'صورة', en: 'Image', icon: 'frame' }
];

const TEMPLATES = [
  { id: 'mindmap', ar: 'خريطة ذهنية', en: 'Mind map', prev: 'mind' },
  { id: 'plan', ar: 'خطة مشروع', en: 'Project plan', prev: 'plan' },
  { id: 'swot', ar: 'تحليل SWOT', en: 'SWOT', prev: 'quad' },
  { id: 'meeting', ar: 'محضر اجتماع', en: 'Meeting notes', prev: 'notes' },
  { id: 'kanban', ar: 'كانبان', en: 'Kanban', prev: 'cols' },
  { id: 'todo', ar: 'قائمة مهام', en: 'To-do list', prev: 'list' }
];

RT.insertCascade = 0;

RT.paletteOpen = false;

RT.paletteIdx = 0;

function startOpen() { const s = $('#startScreen'); return !!s && !s.hidden; }

export { SHAPES, TEMPLATES, startOpen };
