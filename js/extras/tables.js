/* extras/tables.js — تحجيم الجدول */
import { clamp } from '../state.js';
import { bump } from '../elements.js';

function scaleTableTo(el, pct) {
  pct = clamp(Number(pct) || 100, 40, 250);
  const cur = el.tableScale || 100;
  const k = pct / cur;
  el.tableScale = pct;
  if (!isFinite(k) || Math.abs(k - 1) < 0.001) return;
  el.w = Math.max(60, el.w * k);
  el.h = Math.max(40, el.h * k);
  el.colW = (el.colW || []).map((c) => c * k);
  el.rowH = (el.rowH || []).map((r) => r * k);
  el.fontSize = clamp(Math.round((el.fontSize || 16) * k), 8, 72);
  bump(el);
}

export { scaleTableTo };
