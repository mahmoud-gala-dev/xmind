/* render/sketch.js — أسلوب الرسم المرسوم باليد (rough) */


function roughOpts(el) {
  const sw = el.strokeWidth || 2;
  const rgh = el.roughness == null ? 1.7 : el.roughness;
  const o = {
    stroke: el.stroke || '#1f2430',
    strokeWidth: sw,
    roughness: rgh,
    bowing: 1.7,
    maxRandomnessOffset: 2.6,
    curveTightness: 0.2,
    curveFitting: 0.95,
    seed: el.seed || 1,
    preserveVertices: false
  };
  if (el.dash) o.strokeLineDash = el.dash === 'dot' ? [2, 6] : [10, 8];
  if (el.fill && el.fill !== 'transparent') {
    o.fill = el.fill;
    o.fillStyle = el.fillStyle || 'hachure';
    o.hachureGap = Math.max(5, Math.round(sw * 3.4));
    o.hachureAngle = -41;
    o.fillWeight = Math.max(1, sw * 0.6);
  }
  return o;
}

function roughWobblePts(pts, amp, seed) {
  const out = [];
  if (!pts || pts.length < 2) return out;
  let k = 0;
  const rnd = () => {
    k++;
    let h = Math.abs(Math.imul((seed || 1) + 7, 9301) + Math.imul(k, 49297) + 233280) % 233280;
    return (h / 233280) * 2 - 1;
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const n = 5; /* عدد ثابت لكل ضلع: الخربشة تفضل بنفس الشكل أثناء السحب والتحجيم وبعد reload */
    if (!i) out.push({ x: a.x, y: a.y });
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      const nx = -dy / len, ny = dx / len;
      const off = j === n ? 0 : rnd() * amp;
      out.push({ x: a.x + dx * t + nx * off, y: a.y + dy * t + ny * off });
    }
  }
  return out;
}

function roughWobbleSmooth(pts, amp, seed, wav, endsOnly) {
  const out = [];
  if (!pts || pts.length < 2) return out;
  const ph = (((seed || 1) * 2654435761) % 1000) / 1000 * Math.PI * 2;
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 0.0001;
    segs.push({ a, b, len, s0: total });
    total += len;
  }
  const verts = [0];
  for (const sg of segs) verts.push(sg.s0 + sg.len);
  if (endsOnly) verts.length = 0, verts.push(0, total);
  const fade = Math.min(24, Math.max(8, total * 0.16));
  const wl = wav || 1;
  const wob = (sv) => {
    const w = Math.sin(2 * Math.PI * sv / (150 * wl) + ph) * 0.68 + Math.sin(2 * Math.PI * sv / (62 * wl) + ph * 2.1) * 0.32;
    let dmin = Infinity;
    for (const v of verts) dmin = Math.min(dmin, Math.abs(sv - v));
    const t = Math.min(1, dmin / fade);
    return w * amp * (t * t * (3 - 2 * t));
  };
  out.push({ x: segs[0].a.x, y: segs[0].a.y });
  const lastSeg = segs.length - 1;
  for (let si = 0; si < segs.length; si++) {
    const sg = segs[si];
    const n = Math.max(2, Math.ceil(sg.len / 8));
    const nx = -(sg.b.y - sg.a.y) / sg.len, ny = (sg.b.x - sg.a.x) / sg.len;
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      const sv = sg.s0 + sg.len * t;
      /* نقط الرأس بتتثبت على المسار الأصلي، والباقي بيتموج (من غير سنّة منشار) */
      const pin = j === n && (!endsOnly || si === lastSeg);
      const off = pin ? 0 : wob(sv);
      out.push({ x: sg.a.x + (sg.b.x - sg.a.x) * t + nx * off, y: sg.a.y + (sg.b.y - sg.a.y) * t + ny * off });
    }
  }
  return out;
}

function roughOutline(gen, pts, o, seed) {
  const amp = Math.min(5, (o.roughness || 0) * 1.4);
  const loop = pts.concat([pts[0]]);
  const wob = roughWobblePts(loop.map((q) => ({ x: q[0], y: q[1] })), amp, seed);
  return gen.linearPath(wob.map((q) => [q.x, q.y]), o);
}

function opsToPath(c, ops, ox, oy) {
  ox = ox || 0; oy = oy || 0;
  for (const op of ops) {
    const k = op.op || op[0];
    const d = op.data || op.slice(1);
    if (k === 'move') c.moveTo(d[0] + ox, d[1] + oy);
    else if (k === 'lineTo') c.lineTo(d[0] + ox, d[1] + oy);
    else if (k === 'bcurveTo') c.bezierCurveTo(d[0] + ox, d[1] + oy, d[2] + ox, d[3] + oy, d[4] + ox, d[5] + oy);
  }
}

function drawDrawable(c, d, o, ox, oy) {
  o = o || {};
  if (!d || !d.sets) return;
  for (const set of d.sets) {
    c.beginPath();
    opsToPath(c, set.ops, ox, oy);
    if (set.type === 'fillPath') {
      c.fillStyle = set.fill || o.fill || 'transparent';
      c.fill();
      if (set.stroke) { c.strokeStyle = set.stroke; c.lineWidth = set.strokeWidth || 1; c.stroke(); }
    } else if (set.type === 'fillSketch') {
      c.strokeStyle = set.stroke || o.fill || o.stroke || '#1f2430';
      c.lineWidth = set.strokeWidth || o.fillWeight || 1;
      c.stroke();
    } else {
      c.strokeStyle = set.stroke || o.stroke || '#1f2430';
      c.lineWidth = set.strokeWidth || o.strokeWidth || 1;
      c.stroke();
    }
  }
}

export { drawDrawable, opsToPath, roughOpts, roughOutline, roughWobblePts, roughWobbleSmooth };
