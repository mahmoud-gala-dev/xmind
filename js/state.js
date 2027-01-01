/* state.js — الحالة العامة (S)، الثوابت، والدوال المساعدة */


const $ = (s, r = document) => r.querySelector(s);

const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const canvas = $('#board');

if (canvas) {
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', 'سبورة الأفكار — ارسم بالماوس، Tab لإضافة شكل، Alt + الأسهم للتنقل بين العقد');
  canvas.tabIndex = 0;
}

let ctx = canvas.getContext('2d');

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

const clone = (o) => JSON.parse(JSON.stringify(o));

const isArabic = (t) => /[\u0600-\u06FF\u0750-\u077F]/.test(t || '');

const PALETTE = ['#1f2430', '#e03131', '#f08c00', '#2f9e44', '#1c7ed6', '#7048e8', '#c2255c', '#868e96'];

const FILLS = ['transparent', '#ffec99', '#b2f2bb', '#a5d8ff', '#ffc9c9', '#d0bfff', '#ffd8a8', '#e9ecef'];

const FONTS = [
  { id: 'Caveat', ar: 'كيف — Caveat', rtl: false },
  { id: 'Patrick Hand', ar: 'كيف — Patrick', rtl: false },
  { id: 'Architects Daughter', ar: 'معماري — Architects', rtl: false },
  { id: 'Gloria Hallelujah', ar: 'ماركر — Gloria', rtl: false },
  { id: 'Aref Ruqaa', ar: 'عربي — عارف رقعة', rtl: true },
  { id: 'Alkalami', ar: 'عربي — قلم', rtl: true },
  { id: 'Noto Nastaliq Urdu', ar: 'عربي — نستعليق', rtl: true },
  { id: 'Marhey', ar: 'عربي — مرحي', rtl: true },
  { id: 'Cairo', ar: 'عربي — كايرو', rtl: true }
];

const BG_PRESETS = [
  { id: 'paper', ar: 'ورق / Paper', color: '#fbf9f4', grid: 'none', ink: '#1f2430' },
  { id: 'white', ar: 'سبورة / White', color: '#ffffff', grid: 'none', ink: '#1f2430' },
  { id: 'grid', ar: 'مربعات / Grid', color: '#fcfbf7', grid: 'grid', ink: '#1f2430' },
  { id: 'dots', ar: 'نقاط / Dots', color: '#fcfbf7', grid: 'dots', ink: '#1f2430' },
  { id: 'ruled', ar: 'سطور / Ruled', color: '#fffdf6', grid: 'ruled', ink: '#1f2430' },
  { id: 'chalk', ar: 'طباشير / Chalkboard', color: '#20302a', grid: 'none', ink: '#f6f5ee' },
  { id: 'chalkGrid', ar: 'طباشير مربع / Chalk grid', color: '#1d2b26', grid: 'grid', ink: '#f6f5ee' },
  { id: 'blueprint', ar: 'مخطط / Blueprint', color: '#12315c', grid: 'grid', ink: '#eaf2ff' },
  { id: 'kraft', ar: 'كرافت / Kraft', color: '#e8dcc4', grid: 'dots', ink: '#3b2f22' },
  { id: 'night', ar: 'ليلي / Night', color: '#14161c', grid: 'dots', ink: '#f1f3f5' }
];

const S = {
  elements: [],
  camera: { x: 0, y: 0, zoom: 1 },
  selection: [],
  tool: 'select',
  bg: 'paper',
  bgColor: null,          // custom override
  bgImage: null,          // dataURL
  ink: '#1f2430',
  fill: 'transparent',
  fillStyle: 'hachure',
  strokeWidth: 2,
  roughness: 1.7,
  opacity: 1,
  fontSize: 28,
  fontFamily: 'Caveat',
  fontWeight: 400,
  fontStyle: 'normal',
  textAlign: 'center',
  spaceDown: false
};

export { $, $$, BG_PRESETS, FILLS, FONTS, PALETTE, S, canvas, clamp, clone, ctx, dist, isArabic, randInt, uid };

export function setCtx(v) { ctx = v; }
