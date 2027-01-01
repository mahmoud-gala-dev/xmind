/* arrows.js — مسار الأسهم حوالين الصناديق */
import { RT } from './runtime.js';
import { S } from './state.js';
import { elBounds } from './render/overlay.js';
import { childrenOf, elText } from './brainstorm/core.js';

(function () {
  function segRect(p1, p2, r, pad) {
    pad = pad || 0;
    const x1 = p1.x, y1 = p1.y, x2 = p2.x, y2 = p2.y;
    const rx = r.x - pad, ry = r.y - pad, rw = r.w + pad * 2, rh = r.h + pad * 2;
    const dx = x2 - x1, dy = y2 - y1;
    let t0 = 0, t1 = 1;
    const ps = [-dx, dx, -dy, dy];
    const qs = [x1 - rx, rx + rw - x1, y1 - ry, ry + rh - y1];
    for (let i = 0; i < 4; i++) {
      if (Math.abs(ps[i]) < 1e-9) { if (qs[i] < 0) return false; }
      else {
        const t = qs[i] / ps[i];
        if (ps[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
        else { if (t < t0) return false; if (t < t1) t1 = t; }
      }
    }
    return true;
  }
  function linkBounds(el) {
    const b = elBounds(el);
    if (el.type === 'text' && el.bm && el.bm.box) {
      const pad = el.bm.pad == null ? 13 : el.bm.pad;
      return { x: b.x - pad, y: b.y - pad * 0.85, w: b.w + pad * 2, h: b.h + pad * 1.7 };
    }
    return b;
  }
  function obstacles(a, b) {
    const out = [];
    for (const e of S.elements) {
      if (e === a || e === b) continue;
      if (e.link) continue;
      if (e.bm && e.bm.frame) continue;
      if (e.type === 'line' || e.type === 'arrow' || e.type === 'freedraw' || e.type === 'image') continue;
      if (!elText(e) && e.type !== 'rect' && e.type !== 'ellipse' && e.type !== 'diamond' && e.type !== 'table' && e.type !== 'checklist' && e.type !== 'icon') continue;
      out.push(linkBounds(e));
    }
    return out;
  }
  function clear(pts, obs, pad) {
    for (let i = 0; i < pts.length - 1; i++) {
      for (const r of obs) if (segRect(pts[i], pts[i + 1], r, pad)) return false;
    }
    return true;
  }
  RT.linkPathPoints = function (a, b, ar, opt) {
    const noStraight = !!(opt && opt.noStraight);   /* نمط الأقواس: ممنوع الاختصار القطري — ممر زوايا دايماً */
    const A = linkBounds(a), B = linkBounds(b);
    const ac = { x: A.x + A.w / 2, y: A.y + A.h / 2 };
    const bc = { x: B.x + B.w / 2, y: B.y + B.h / 2 };
    const obs = obstacles(a, b);
    const right = bc.x >= ac.x;
    let sibs = (typeof childrenOf === 'function') ? childrenOf(a.id).slice() : [];
    sibs.sort((p, q) => linkBounds(p).y - linkBounds(q).y);
    if (sibs.indexOf(b) < 0) sibs.push(b);
    if (sibs.length <= 1) {
      const band = [];
      for (const e of S.elements) {
        if (e.link || e === a || e === b) continue;
        const r = linkBounds(e);
        if (right ? (r.x > A.x + A.w - 4 && Math.abs(r.x - B.x) < 46) : (r.x + r.w < A.x + 4 && Math.abs(r.x + r.w - (B.x + B.w)) < 46)) band.push(e);
      }
      band.push(b);
      band.sort((p, q) => linkBounds(p).y - linkBounds(q).y);
      sibs = band;
    }
    const idx = Math.max(0, sibs.indexOf(b));
    const n = Math.max(1, sibs.length);
    const frac = (idx + 1) / (n + 1);
    const exitAt = (y) => (right ? { x: A.x + A.w, y: y } : { x: A.x, y: y });
    const entryAt = (y) => (right ? { x: B.x, y: y } : { x: B.x + B.w, y: y });
    const exY = A.y + Math.max(5, Math.min(A.h - 5, A.h * frac));
    const enY = bc.y;
    const straight = [exitAt(ac.y), entryAt(enY)];
    const isNode = (a.type === 'text' && a.bm && a.bm.box) || (b.type === 'text' && b.bm && b.bm.box);
    if (!noStraight && !isNode && clear(straight, obs, 7)) return straight;
    const gapLo = right ? A.x + A.w : B.x + B.w;
    const gapHi = right ? B.x : A.x;
    const gap = Math.max(20, gapHi - gapLo);
    const own = n > 1 ? idx / (n - 1) : 0.5;
    const fracs = [0.08 + 0.84 * own, 0.5, 0.34, 0.66, 0.2, 0.8, 0.1, 0.9];
    let first = null;
    for (const f of fracs) {
      const busX = gapLo + gap * f;
      const pts = [exitAt(exY), { x: busX, y: exY }, { x: busX, y: enY }, entryAt(enY)];
      if (!first) first = pts;
      if (clear(pts, obs, 6)) return pts;
    }
    const outX = right ? B.x + B.w + 44 : B.x - 44;
    const detour = [exitAt(exY), { x: outX, y: exY }, { x: outX, y: enY }, entryAt(enY)];
    if (clear(detour, obs, 4)) return detour;
    if (isNode && clear(straight, obs, 5)) return straight;
    const below = B.y + B.h + 34;
    const under = [exitAt(exY), { x: exitAt(exY).x + (right ? 28 : -28), y: exY }, { x: exitAt(exY).x + (right ? 28 : -28), y: below }, { x: bc.x, y: below }, entryAt(enY)];
    if (clear(under, obs, 4)) return under;
    /* قناة فوق أو تحت كل الصناديق اللي في الطريق */
    const allR = obs.concat([A, B]);
    const topY = Math.min.apply(null, allR.map((r) => r.y)) - 30;
    const botY = Math.max.apply(null, allR.map((r) => r.y + r.h)) + 30;
    for (const off of [12, 30, 48]) {
      const exX = right ? A.x + A.w + off : A.x - off;
      const enX = right ? B.x - off : B.x + B.w + off;
      for (const chY of [topY, botY]) {
        const chan = [exitAt(exY), { x: exX, y: exY }, { x: exX, y: chY }, { x: enX, y: chY }, { x: enX, y: enY }, entryAt(enY)];
        if (clear(chan, obs, 4)) return chan;
      }
    }
    return first || straight;
  };

  /* تقويس الزوايا (Chaikin) — منحنى ناعم جوه نفس ممر الزوايا بدون تجاوز */
  function chaikin(pts, iters) {
    let p = (pts || []).slice();
    for (let it = 0; it < (iters || 3); it++) {
      if (p.length < 3) break;
      const q = [p[0]];
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1];
        q.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
        q.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
      }
      q.push(p[p.length - 1]);
      p = q;
    }
    return p;
  }

  /* نمط «تموجات دائرية»: كل زاوية في ممر الزوايا تتحول لقوس دائري حقيقي بنص قطر ثابت
     (24px، ويصغر لو الضلع أقصر من إنه يستحمل القوس) — مفيش تمويج عشوائي ولا خربشة */
  const ARC_R = 24;
  function roundCornerPath(pts, R) {
    if (!pts || pts.length < 3) return (pts || []).map((q) => ({ x: q.x, y: q.y }));
    const out = [{ x: pts[0].x, y: pts[0].y }];
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i - 1], c = pts[i], n = pts[i + 1];
      const d1x = c.x - p.x, d1y = c.y - p.y;
      const d2x = n.x - c.x, d2y = n.y - c.y;
      const l1 = Math.hypot(d1x, d1y), l2 = Math.hypot(d2x, d2y);
      if (l1 < 0.01 || l2 < 0.01) { out.push({ x: c.x, y: c.y }); continue; }
      const u1 = { x: d1x / l1, y: d1y / l1 }, u2 = { x: d2x / l2, y: d2y / l2 };
      const cross = u1.x * u2.y - u1.y * u2.x;
      const dot = Math.max(-1, Math.min(1, u1.x * u2.x + u1.y * u2.y));
      /* على استقامة (مفيش لف) → نقطة عادية بدون قوس */
      if (Math.abs(cross) < 1e-4 || dot > 0.99995) { out.push({ x: c.x, y: c.y }); continue; }
      const turn = Math.acos(dot);                       /* مقدار اللف في الزاوية */
      const half = turn / 2;
      /* مسافة نقطة التماس على كل ضلع، مقصوصة على نص الضلع عشان الأقواس ما تتقاطعش */
      const t = Math.min(R * Math.tan(half), l1 * 0.48, l2 * 0.48);
      const r = t / Math.tan(half);                      /* نص القطر الفعلي بعد القص */
      const s = { x: c.x - u1.x * t, y: c.y - u1.y * t };
      const e = { x: c.x + u2.x * t, y: c.y + u2.y * t };
      out.push(s);
      /* مركز القوس: عمودي على اتجاه الدخول من نقطة التماس، ناحية اللف */
      const sgn = cross > 0 ? 1 : -1;
      const ctr = { x: s.x - u1.y * sgn * r, y: s.y + u1.x * sgn * r };
      const a0 = Math.atan2(s.y - ctr.y, s.x - ctr.x);
      let da = Math.atan2(e.y - ctr.y, e.x - ctr.x) - a0;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da <= -Math.PI) da += Math.PI * 2;
      const steps = Math.max(3, Math.ceil(Math.abs(da) / (Math.PI / 30)));  /* ~6° لكل نقطة = قوس ناعم */
      for (let k = 1; k <= steps; k++) {
        const a = a0 + da * (k / steps);
        out.push({ x: ctr.x + Math.cos(a) * r, y: ctr.y + Math.sin(a) * r });
      }
    }
    out.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
    return out;
  }

  /* تبسيط المسار: بيشيل الالتفافات الصغيرة (أقل من tol) اللي بتطلع شكلها سنّة */
  function simplifyPath(pts, tol) {
    if (!pts || pts.length < 3) return (pts || []).slice();
    const keep = new Array(pts.length).fill(false);
    keep[0] = keep[pts.length - 1] = true;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const seg = stack.pop();
      const i0 = seg[0], i1 = seg[1];
      const a = pts[i0], b = pts[i1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const L = Math.hypot(dx, dy) || 1;
      let best = -1, bi = -1;
      for (let i = i0 + 1; i < i1; i++) {
        const d = Math.abs((pts[i].x - a.x) * dy - (pts[i].y - a.y) * dx) / L;
        if (d > best) { best = d; bi = i; }
      }
      if (best > tol && bi > 0) { keep[bi] = true; stack.push([i0, bi], [bi, i1]); }
    }
    return pts.filter((q, i) => keep[i]);
  }

  /* منحنى S من قوسين دائريين متعاكسين: بيخرج أفقي من نقطة البداية ويدخل أفقي عند النهاية
     — ده اللي بيخلي السهم المستقيم يبان «موجة دائرية» ناعمة بدل خط مائل جاف */
  function arcSCurve(s, e) {
    const dx = e.x - s.x, dy = e.y - s.y;
    const adx = Math.abs(dx), ady = Math.abs(dy);
    if (adx < 2) return null;
    if (ady < 1.2) return [{ x: s.x, y: s.y }, { x: e.x, y: e.y }];
    const sx = dx >= 0 ? 1 : -1, sy = dy >= 0 ? 1 : -1;
    /* زاوية كل قوس + نص قطره + طول الضلع المستقيم في النص */
    let phi, r, Lm;
    if (ady <= adx) {
      phi = 2 * Math.atan(ady / adx);            /* منحنى S خالص: قوسين متلاصقين */
      r = adx / (2 * Math.sin(phi));
      Lm = 0;
    } else {
      phi = Math.PI / 2;                          /* فرق رأسي كبير: قوس ربع دايرة + ضلع رأسي + قوس */
      r = adx / 2;
      Lm = ady - adx;
    }
    if (!(r > 1) || !(Lm >= 0)) return null;
    const steps = Math.max(3, Math.ceil(phi / (Math.PI / 30)));
    const P = (x, y) => ({ x: s.x + sx * x, y: s.y + sy * y });
    const out = [{ x: s.x, y: s.y }];
    /* القوس الأول: مركزه (0, r) — من -90° لـ -90°+phi */
    for (let k = 1; k <= steps; k++) {
      const a = -Math.PI / 2 + phi * (k / steps);
      out.push(P(r * Math.cos(a), r + r * Math.sin(a)));
    }
    const ex = r * Math.sin(phi), ey = r * (1 - Math.cos(phi));   /* نهاية القوس الأول */
    if (Lm > 0.5) {
      out.push(P(ex + Math.cos(phi) * Lm, ey + Math.sin(phi) * Lm));
    }
    /* القوس الثاني: مركزه (ex+Lm·cosφ+r·sinφ, ey+Lm·sinφ-r·cosφ) — من 90°+phi لـ 90° */
    const c2x = ex + Math.cos(phi) * Lm + r * Math.sin(phi);
    const c2y = ey + Math.sin(phi) * Lm - r * Math.cos(phi);
    for (let k = 1; k <= steps; k++) {
      const a = Math.PI / 2 + phi - phi * (k / steps);
      out.push(P(c2x + r * Math.cos(a), c2y + r * Math.sin(a)));
    }
    out[out.length - 1] = { x: e.x, y: e.y };
    return out;
  }

  /* يجرّب أقواس بنص قطر متناقص لحد ما المسار يفضل خالي من الصناديق */
  function arcRoundPath(base, obs) {
    if (!base || base.length < 3) return null;
    for (const R of [ARC_R, ARC_R * 0.62, ARC_R * 0.36]) {
      const arc = roundCornerPath(base, R);
      if (clear(arc, obs, 2.5)) return arc;
    }
    return clear(base, obs, 2.5) ? base : null;
  }

  /* نمط «تموجات دائرية»: أقواس دائرية ناعمة على نفس ممر الزوايا — بدون أي تعرّج عشوائي */
  RT.linkWavePoints = function (a, b, ar) {
    if (typeof RT.linkPathPoints !== 'function') return null;
    const obs = obstacles(a, b);
    const base = simplifyPath(RT.linkPathPoints(a, b, ar), 7);
    if (!base || base.length < 2) return base;
    if (base.length === 2) {
      const sCurve = arcSCurve(base[0], base[1]);
      if (sCurve && clear(sCurve, obs, 2.5)) return sCurve;
      const alt = simplifyPath(RT.linkPathPoints(a, b, ar, { noStraight: true }), 7);
      if (alt && alt.length > 2) {
        const altArc = arcRoundPath(alt, obs);
        if (altArc) return altArc;
      }
      return base;
    }
    return arcRoundPath(base, obs) || base;
  };
})();
