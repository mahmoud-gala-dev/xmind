/* extras/zoom.js — قائمة مستويات التكبير */
import { $, S, clamp } from '../state.js';
import { VH, VW } from '../render/canvas.js';
import { zoomAt } from '../interact/pointer.js';
import { fitToScreen, resetZoom } from '../ui/zoom.js';

const TEXT_COLORS = [
  '#1f2430', '#5c6270', '#e03131', '#f08c00', '#2f9e44', '#1c7ed6', '#7048e8', '#c2255c',
  '#0b7285', '#e8590c', '#ffffff', '#ffec99', '#b2f2bb', '#a5d8ff', '#ffc9c9', '#d0bfff'
];

function setZoom(z) {
  z = clamp(Number(z) || 1, 0.08, 8);
  zoomAt(VW / 2, VH / 2, z / S.camera.zoom);
}

function wireZoomPop() {
  const pop = $('#zoomPop'), val = $('#zoomVal');
  if (!pop || !val) return;
  val.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; });
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-zoom]');
    if (!b) return;
    const v = b.dataset.zoom;
    if (v === 'fit') fitToScreen();
    else if (v === 'reset') resetZoom();
    else setZoom(Number(v));
    pop.hidden = true;
  });
  document.addEventListener('click', (e) => {
    if (pop.hidden) return;
    if (e.target.closest('#zoomPop') || e.target.closest('#zoomVal')) return;
    pop.hidden = true;
  });
}

export { TEXT_COLORS, setZoom, wireZoomPop };
