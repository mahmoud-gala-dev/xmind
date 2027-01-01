/* nodes.js — زر + لإضافة عقدة متصلة */
import { RT } from './runtime.js';
import { S } from './state.js';
import { worldToScreen } from './geometry.js';
import { getEl } from './hit.js';
import { VH, VW } from './render/canvas.js';
import { elBounds } from './render/overlay.js';
import { startOpen } from './shapes.js';
import { anyModalOpen } from './templates.js';
import { elVisible } from './brainstorm/core.js';
import { addChildNode } from './brainstorm/quick-add.js';

(function () {
  var btn = null;
  /* hidden بتتغلب عليها display:flex المضمّنة، فبنخفي/نظهر بالـdisplay نفسه */
  function hideBtn(b) { b.hidden = true; b.style.display = 'none'; }
  function showBtn(b) { b.hidden = false; b.style.display = 'flex'; }
  function ensureBtn() {
    if (btn && document.body.contains(btn)) return btn;
    btn = document.createElement('button');
    btn.id = 'nodeAddBtn';
    btn.type = 'button';
    hideBtn(btn);
    btn.title = 'عقدة جديدة متصلة / Add connected node';
    btn.setAttribute('aria-label', 'إضافة عقدة متصلة');
    btn.textContent = '+';
    btn.style.cssText = [
      'position:fixed', 'z-index:26', 'width:30px', 'height:30px', 'padding:0',
      'border-radius:50%', 'border:1.5px solid #2f6feb', 'background:#fff',
      'color:#2f6feb', 'font:700 19px/1 Cairo, system-ui, sans-serif',
      'display:flex', 'align-items:center', 'justify-content:center',
      'box-shadow:0 3px 10px rgba(20,30,60,.18)', 'cursor:pointer',
      'transition:transform .12s ease, background .12s ease', 'transform:translate(-50%,-50%)'
    ].join(';');
    btn.addEventListener('mouseenter', function () { btn.style.background = '#eaf1ff'; btn.style.transform = 'translate(-50%,-50%) scale(1.08)'; });
    btn.addEventListener('mouseleave', function () { btn.style.background = '#fff'; btn.style.transform = 'translate(-50%,-50%)'; });
    btn.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var sel = (typeof S !== 'undefined' && S.selection) ? S.selection : [];
      if (sel.length !== 1 || typeof addChildNode !== 'function') return;
      var el = getEl(sel[0]);
      if (!el) return;
      addChildNode(el);
      RT.updateNodeAddBtn();
    });
    document.body.appendChild(btn);
    return btn;
  }
  RT.updateNodeAddBtn = function updateNodeAddBtn() {
    var b = ensureBtn();
    try {
      var sel = (S && S.selection) || [];
      var show = sel.length === 1;
      if (typeof RT.editing !== 'undefined' && RT.editing) show = false;
      var el = show ? getEl(sel[0]) : null;
      if (el && S.elements.indexOf(el) < 0) el = null;
      if (el && (el.link || el.type === 'line' || el.type === 'arrow' || el.type === 'image')) show = false;
      if (el && typeof elVisible === 'function' && !elVisible(el)) show = false;
      if (typeof startOpen === 'function' && startOpen()) show = false;
      if (typeof anyModalOpen === 'function' && anyModalOpen()) show = false;
      if (!el) show = false;
      if (!show) { hideBtn(b); return; }
      var bb = elBounds(el);
      if (el.type === 'text' && el.bm && el.bm.box) {
        var pad = el.bm.pad == null ? 13 : el.bm.pad;
        bb = { x: bb.x - pad, y: bb.y - pad * 0.85, w: bb.w + pad * 2, h: bb.h + pad * 1.7 };
      }
      var p = worldToScreen(bb.x + bb.w, bb.y + bb.h / 2);
      var x = p.x + 22, y = p.y;
      if (x > VW - 18) x = worldToScreen(bb.x, bb.y + bb.h / 2).x - 22;
      if (y < 22) y = 22;
      if (y > VH - 22) y = VH - 22;
      b.style.left = Math.round(x) + 'px';
      b.style.top = Math.round(y) + 'px';
      showBtn(b);
    } catch (err) { hideBtn(b); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { ensureBtn(); });
  else ensureBtn();
})();
