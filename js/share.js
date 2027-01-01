/* share.js — رابط المشاركة و QR */
import { RT } from './runtime.js';
import { $, S } from './state.js';
import { revive, strip } from './history.js';
import { toast } from './ui/toolbar.js';
import { hideStart } from './templates.js';
import { sanitizeEls } from './import/json.js';
import { copyText } from './import/prompt.js';
import { PROJECTS, applyProject, newProject, saveProjects } from './projects/store.js';
import { BM, elVisible } from './brainstorm/core.js';
import { bmBtn } from './brainstorm/ui.js';
import { boardName } from './export/markdown.js';
import { bmGen } from './brainstorm/generate.js';

function b64url(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unb64url(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = s + '==='.slice((s.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function compressStr(str) {
  if (!('CompressionStream' in window)) return 'r' + b64url(new TextEncoder().encode(str));
  const cs = new CompressionStream('deflate-raw');
  const w = cs.writable.getWriter();
  w.write(new TextEncoder().encode(str));
  w.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return 'z' + b64url(new Uint8Array(buf));
}

async function decompressStr(code) {
  const kind = code[0], data = unb64url(code.slice(1));
  if (kind === 'r') return new TextDecoder().decode(data);
  const ds = new DecompressionStream('deflate-raw');
  const w = ds.writable.getWriter();
  w.write(data);
  w.close();
  const buf = await new Response(ds.readable).arrayBuffer();
  return new TextDecoder().decode(new Uint8Array(buf));
}

let shareDropped = { images: 0, bg: 0 };

function boardPayload() {
  shareDropped = { images: 0, bg: 0 };
  const payload = JSON.stringify({
    v: 1, n: boardName(),
    e: S.elements.filter(elVisible).map((el) => {
      const o = strip(el);
      if (o.type === 'image' && o.src && o.src.length > 40000) { o.src = ''; shareDropped.images++; }
      if (o.bgImage) { delete o.bgImage; shareDropped.bg++; }
      return o;
    }),
    bg: S.bg, bgColor: S.bgColor
  });
  return payload;
}

function shareInfo() {
  boardPayload();
  const total = shareDropped.images + shareDropped.bg;
  return {
    droppedImages: shareDropped.images,
    droppedBackground: shareDropped.bg,
    total: total,
    message: total
      ? (shareDropped.images ? shareDropped.images + ' صورة كبيرة ' : '') +
        (shareDropped.bg ? 'وخلفية ' : '') + 'اتشالوا من الرابط عشان الحجم. اللوحة هتفتح عند غيرك من غيرهم.'
      : ''
  };
}

function payloadKey(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = (h * 31 + str.charCodeAt(i)) | 0; }
  return 'k' + (h >>> 0).toString(36) + '-' + str.length;
}

async function shareLink() {
  const code = await compressStr(boardPayload());
  const base = location.origin + location.pathname;
  return base + '#b=' + code;
}

async function copyShareLink() {
  const info = shareInfo();
  if (info.total) toast('تحذير: ' + info.message);
  const link = await shareLink();
  if (link.length > 60000) { toast('اللوحة كبيرة على الرابط — استخدم الملف / Too big for a link'); return null; }
  copyText(link);
  return link;
}

async function openFromHash() {
  const m = (location.hash || '').match(/[#&]b=([^&]+)/);
  if (!m) return false;
  try {
    const json = await decompressStr(m[1]);
    const data = JSON.parse(json);
    const key = payloadKey(json);
    /* نفس الرابط لو اتفتح تاني بيفتح نفس المشروع بدل ما يعمل نسخة جديدة كل مرة */
    const existing = (PROJECTS.items || []).find((p) => p.sharedKey === key);
    if (existing) {
      RT.saveActiveProject();
      PROJECTS.activeId = existing.id;
      saveProjects();
      applyProject(existing);
      BM.readOnly = true;
      bmShowReadOnly(true);
      history.replaceState(null, '', location.pathname);
      hideStart();
      toast('اللوحة دي كانت مفتوحة قبل كده — فتحتها زي ما هي / Already imported');
      return true;
    }
    RT.saveActiveProject();
    const p = newProject((data.n || 'لوحة مشتركة') + ' (رابط)');
    p.elements = sanitizeEls((data.e || []).map(revive));
    p.bg = data.bg || 'paper';
    p.bgColor = data.bgColor || null;
    p.sharedKey = key;
    PROJECTS.items.push(p);
    PROJECTS.activeId = p.id;
    saveProjects();
    applyProject(p);
    BM.readOnly = true;
    bmShowReadOnly(true);
    history.replaceState(null, '', location.pathname);
    hideStart();
    toast('اللوحة اتفتحت من الرابط (قراءة فقط) / Opened read-only');
    return true;
  } catch (err) {
    console.warn('bad link', err);
    toast('الرابط مش سليم / Bad link');
    return false;
  }
}

function bmShowReadOnly(on) {
  let chip = $('#readOnlyChip');
  if (!on) { if (chip) chip.remove(); return; }
  if (!chip) {
    chip = document.createElement('div');
    chip.id = 'readOnlyChip';
    chip.className = 'ro-chip';
    chip.setAttribute('role', 'status');
    chip.innerHTML = '<span>👁 قراءة فقط / Read-only</span><button class="btn sm" type="button" id="roUnlock">فعّل التحرير</button>';
    document.body.appendChild(chip);
    chip.querySelector('#roUnlock').addEventListener('click', () => {
      BM.readOnly = false;
      bmShowReadOnly(false);
      toast('التحرير اتفعّل / Editing on');
    });
  }
  chip.hidden = false;
}

function qrCanvas(text, size) {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    const c = document.createElement('canvas');
    const px = Math.max(2, Math.floor(size / (n + 8)));
    c.width = c.height = (n + 8) * px;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#111';
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
      if (qr.isDark(r, col)) g.fillRect((col + 4) * px, (r + 4) * px, px, px);
    }
    return c;
  } catch (err) { return null; }
}

async function openQr() {
  const link = await shareLink();
  const host = '<div id="qrHost" style="display:grid;place-items:center;gap:10px"></div>' +
    '<p class="hintline">امسح الكود من الموبايل تفتح نفس اللوحة بدون سيرفر. لو اللوحة كبيرة أوي الرابط بيبقى طويل — ساعتها استخدم ملف JSON.</p>' +
    '<div class="modal-foot"><button class="btn" id="qrCopy">نسخ الرابط</button></div>';
  bmGen('QR للوحة', 'QR', host);
  const box = $('#qrHost');
  const c = qrCanvas(link, 260);
  if (c) box.appendChild(c); else box.innerHTML = '<p class="muted">الرابط طويل جدًا للـ QR — انسخ الرابط بدلًا منه.</p>';
  const small = document.createElement('div');
  small.className = 'muted';
  small.style.fontSize = '11px';
  small.textContent = link.length + ' حرف';
  box.appendChild(small);
  $('#qrCopy').onclick = () => { copyText(link); toast('اتنسخ / Copied'); };
}

function openShare() {
  const body = '<p class="hintline">كل طرق المشاركة في مكان واحد. الملف والصورة بيتنزلوا على جهازك، والرابط بيفتح اللوحة من غير سيرفر.</p>' +
    '<div class="bm-grid">' +
    bmBtn('sharefile', 'ملف JSON', 'نسخة كاملة من اللوحة') +
    bmBtn('sharepng', 'صورة PNG', 'صورة اللوحة كاملة') +
    bmBtn('sharelink', 'رابط اللوحة', 'مضغوط جوه الرابط') +
    bmBtn('shareqr', 'QR', 'امسحه بالموبايل') +
    bmBtn('sharemd', 'Markdown', 'نص منظم') +
    bmBtn('shareprint', 'PDF / طباعة', 'اطبع أو احفظ PDF') +
    '</div>';
  bmGen('شارك اللوحة', 'Share', body);
}

export { b64url, bmShowReadOnly, boardPayload, compressStr, copyShareLink, decompressStr, openFromHash, openQr, openShare, payloadKey, qrCanvas, shareDropped, shareInfo, shareLink, unb64url };
