/* brainstorm/timer.js — مؤقت العصف */
import { $ } from '../state.js';
import { toast } from '../ui/toolbar.js';
import { BM } from './core.js';

let bmTimerTick = null;

function timerLabel(sec) {
  const m = Math.floor(sec / 60), s = Math.max(0, sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function renderTimer() {
  const l = $('#qTimerLbl');
  if (l) l.textContent = timerLabel(BM.timer.left);
  const c = $('#qCount');
  if (c) c.textContent = String(BM.timer.count || 0);
}

function timerStart() {
  BM.timer.left = BM.timer.left > 0 ? BM.timer.left : 300;
  BM.timer.count = 0;
  BM.timer.running = true;
  BM.timer.end = Date.now() + BM.timer.left * 1000;
  clearInterval(bmTimerTick);
  bmTimerTick = setInterval(() => {
    BM.timer.left = Math.max(0, Math.round((BM.timer.end - Date.now()) / 1000));
    renderTimer();
    if (BM.timer.left <= 0) { timerStop(); toast('خلصت الـ٥ دقايق — ' + BM.timer.count + ' فكرة / Time is up'); beep(); }
  }, 400);
  toast('المؤقت بدأ / Timer started');
}

function timerStop() {
  BM.timer.running = false;
  clearInterval(bmTimerTick);
  bmTimerTick = null;
}

function beep() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = 660;
    g.gain.value = 0.08;
    o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + 0.35);
  } catch (e) { /* silent */ }
}

export { beep, bmTimerTick, renderTimer, timerLabel, timerStart, timerStop };
