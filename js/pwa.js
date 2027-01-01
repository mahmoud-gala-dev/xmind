/* pwa.js — تثبيت التطبيق (PWA) */
import { $ } from './state.js';

function bmPwa() {
  try {
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
    if (!$('link[rel="manifest"]')) {
      const l = document.createElement('link');
      l.rel = 'manifest';
      l.href = 'manifest.webmanifest';
      document.head.appendChild(l);
    }
  } catch (e) { /* ignore */ }
}

function bmPwaReady() {
  window.bmReady = true;
}

export { bmPwa, bmPwaReady };
