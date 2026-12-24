/* geometry.js: geometry of nodes, edges and paths.
 * World unit: 40 px = 1 cm, y pointing down. Angles are in degrees, counterclockwise, as in TikZ. */
const CM = 40, PT = CM / 28.45274;
const rad = (d) => d * Math.PI / 180;
const deg = (r) => r * 180 / Math.PI;
const dir = (a) => [Math.cos(rad(a)), -Math.sin(rad(a))];
const angleOf = (p, q) => deg(Math.atan2(-(q[1] - p[1]), q[0] - p[0]));
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
const ANCHORS = ['right', 'above right', 'above', 'above left', 'left', 'below left', 'below', 'below right'];
const anchorName = (a) => ANCHORS[((Math.round(a / 45) % 8) + 8) % 8];
const anchorAngle = (name) => ANCHORS.indexOf(name) * 45;

/* half sizes (px) of a node, outer separation included */
function nodeExtent(n) {
  if (n.shape === 'dot') { const r = (n.size + 2) * PT; return { round: true, r, draw: n.size * PT }; }
  const m = n.label ? measure(n.label, fontKey(n)) : { w: 0, h: 0 };
  if (n.shape === 'circle') {
    const s = 2 * PT, r = Math.max(n.size * PT, Math.hypot(m.w / 2 + s, m.h / 2 + s));
    return { round: true, r: r + PT, draw: r };
  }
  if (n.shape === 'square' || n.shape === 'box') {
    const s = 3 * PT, w = Math.max(n.size * PT, m.w / 2 + s), h = Math.max(n.size * PT, m.h / 2 + s);
    return { round: false, w: w + PT, h: h + PT, dw: w, dh: h };
  }
  const s = 3.333 * PT;
  return { round: false, w: m.w / 2 + s, h: m.h / 2 + s };
}
function nodeBorder(n, a) {
  if (n.rot) { const r = n.rot, q = nodeBorder({ ...n, rot: 0, x: 0, y: 0 }, a - r), c = Math.cos(rad(r)), s = Math.sin(rad(r)); return [n.x + q[0] * c + q[1] * s, n.y - q[0] * s + q[1] * c]; }
  const e = nodeExtent(n), d = dir(a);
  if (e.round) return [n.x + d[0] * e.r, n.y + d[1] * e.r];
  const t = Math.min(Math.abs(d[0]) > 1e-9 ? e.w / Math.abs(d[0]) : 1e9, Math.abs(d[1]) > 1e-9 ? e.h / Math.abs(d[1]) : 1e9);
  return [n.x + d[0] * t, n.y + d[1] * t];
}

/* The curve of an edge as one cubic [p0,c1,c2,p3], with the formulas of TikZ's "to" paths. */
function edgeCurve(e, byId) {
  const A = e.a.node ? byId(e.a.node) : null, B = e.b.node ? byId(e.b.node) : null;
  const ca = A ? [A.x, A.y] : [e.a.x, e.a.y], cb = B ? [B.x, B.y] : [e.b.x, e.b.y];
  if (A && A === B) {
    const o = e.loop ?? 90, a1 = o + 28, a2 = o - 28, k = (e.loopSize ?? 1.1) * CM;
    const p0 = nodeBorder(A, a1), p3 = nodeBorder(A, a2), d1 = dir(a1), d2 = dir(a2);
    return { seg: [p0, [p0[0] + d1[0] * k, p0[1] + d1[1] * k], [p3[0] + d2[0] * k, p3[1] + d2[1] * k], p3], loop: [a1, a2] };
  }
  const base = angleOf(ca, cb), bend = e.bend || 0;
  const p0 = A ? nodeBorder(A, base + bend) : ca, p3 = B ? nodeBorder(B, base + 180 - bend) : cb;
  if (!bend) {
    const s = (e.offset || 0) * PT, n = dir(base + 90), v = [n[0] * s, n[1] * s];
    const q0 = [p0[0] + v[0], p0[1] + v[1]], q3 = [p3[0] + v[0], p3[1] + v[1]];
    return { seg: [q0, lerp(q0, q3, 1 / 3), lerp(q0, q3, 2 / 3), q3], straight: true, angles: [base, base + 180], shift: v };
  }
  const k = 0.3915 * dist(p0, p3), d1 = dir(base + bend), d2 = dir(base + 180 - bend);
  return { seg: [p0, [p0[0] + d1[0] * k, p0[1] + d1[1] * k], [p3[0] + d2[0] * k, p3[1] + d2[1] * k], p3] };
}

const tangentAt = (seg, t) => {
  const v = bezierDeriv(t, seg);
  return Math.hypot(v[0], v[1]) > 1e-6 ? v : [seg[3][0] - seg[0][0], seg[3][1] - seg[0][1]];
};
function splitCubic(s, t) {
  const a = lerp(s[0], s[1], t), b = lerp(s[1], s[2], t), c = lerp(s[2], s[3], t), d = lerp(a, b, t), e = lerp(b, c, t), f = lerp(d, e, t);
  return [[s[0], a, d, f], [f, e, c, s[3]]];
}
function paramAtLength(segs, target) { /* returns [segment index, t] at a given arc length */
  let L = 0;
  for (let i = 0; i < segs.length; i++) {
    let p = segs[i][0];
    for (let k = 1; k <= 40; k++) {
      const q = bezierPoint(k / 40, segs[i]), l = dist(p, q);
      if (L + l >= target) return [i, (k - 1 + (l ? (target - L) / l : 0)) / 40];
      L += l; p = q;
    }
  }
  return [segs.length - 1, 1];
}
function lengthOf(segs) {
  let L = 0;
  for (const s of segs) { let p = s[0]; for (let k = 1; k <= 40; k++) { const q = bezierPoint(k / 40, s); L += dist(p, q); p = q; } }
  return L;
}
function trimEnds(segs, a, b) {
  let out = segs.map((s) => s.slice());
  const L = lengthOf(out);
  if (a + b > L * 0.8) return out;
  if (b > 0) { const [i, t] = paramAtLength(out, L - b); out = out.slice(0, i + 1); out[i] = splitCubic(out[i], t)[0]; }
  if (a > 0) { const [i, t] = paramAtLength(out, a); out = out.slice(i); out[0] = splitCubic(out[0], t)[1]; }
  return out;
}
const pathD = (segs, closed) => {
  if (!segs.length) return '';
  const f = (p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2);
  return 'M' + f(segs[0][0]) + segs.map((s) => `C${f(s[1])} ${f(s[2])} ${f(s[3])}`).join('') + (closed ? 'Z' : '');
};

/* Builders of cubic paths */
const lineSeg = (p, q) => [p, p, q, q];
const isLine = (s) => dist(s[0], s[1]) < 1e-3 && dist(s[2], s[3]) < 1e-3;
function polygonSegs(pts, closed) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) out.push(lineSeg(pts[i], pts[i + 1]));
  if (closed) out.push(lineSeg(pts[pts.length - 1], pts[0]));
  return out;
}
function smoothSegs(pts, closed) { /* Catmull-Rom spline through the points */
  const n = pts.length;
  if (n < 3) return polygonSegs(pts, false);
  const at = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))], out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    out.push([b, [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6], c]);
  }
  return out;
}

/* Recognition of a hand-drawn stroke */
function simplify(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const a = pts[0], b = pts[pts.length - 1], L = dist(a, b);
  let m = 0, k = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = L > 1e-6 ? Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L : dist(a, pts[i]);
    if (d > m) { m = d; k = i; }
  }
  return m > eps ? simplify(pts.slice(0, k + 1), eps).slice(0, -1).concat(simplify(pts.slice(k), eps)) : [a, b];
}
function recognise(pts) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), diag = Math.hypot(x1 - x0, y1 - y0);
  const a = pts[0], b = pts[pts.length - 1], chord = dist(a, b), closed = pts.length > 7 && chord < Math.max(10, diag * 0.16);
  if (!closed) {
    const dev = Math.max(...pts.map((p) => Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / (chord || 1)));
    return dev < chord * 0.045 ? { kind: 'line', a, b } : { kind: 'curve', closed: false };
  }
  const c = [(x0 + x1) / 2, (y0 + y1) / 2], rx = Math.max((x1 - x0) / 2, 1), ry = Math.max((y1 - y0) / 2, 1);
  const err = pts.reduce((s, p) => s + Math.abs(Math.hypot((p[0] - c[0]) / rx, (p[1] - c[1]) / ry) - 1), 0) / pts.length;
  if (err < 0.075) { const r = Math.abs(rx - ry) < 0.16 * Math.max(rx, ry) ? (rx + ry) / 2 : 0; return { kind: 'ellipse', c, rx: r || rx, ry: r || ry, diag }; }
  const half = pts.reduce((k, p, i) => dist(p, a) > dist(pts[k], a) ? i : k, 0);
  let corners = simplify(pts.slice(0, half + 1), diag * 0.07).slice(0, -1).concat(simplify(pts.slice(half), diag * 0.07).slice(0, -1));
  corners = corners.filter((p, i) => { const u = corners[(i + corners.length - 1) % corners.length], v = corners[(i + 1) % corners.length];
    const t = Math.abs(((angleOf(u, p) - angleOf(p, v)) % 360 + 540) % 360 - 180); return t > 28; });
  if (corners.length >= 3 && corners.length <= 5) return { kind: 'polygon', corners };
  return { kind: 'curve', closed: true };
}

/* Box around an object, [left, top, right, bottom] */
function boundsOf(o, byId) {
  let pts;
  if (o.type === 'node') { const e = nodeExtent(o); let w = e.round ? e.r : e.w, h = e.round ? e.r : e.h; if (o.rot) { const c = Math.abs(Math.cos(rad(o.rot))), s = Math.abs(Math.sin(rad(o.rot))); [w, h] = [w * c + h * s, w * s + h * c]; } return [o.x - w, o.y - h, o.x + w, o.y + h]; }
  if (o.type === 'ellipse') { const c = Math.cos(rad(o.rot || 0)), s = Math.sin(rad(o.rot || 0)), w = Math.hypot(o.rx * c, o.ry * s), h = Math.hypot(o.rx * s, o.ry * c); return [o.x - w, o.y - h, o.x + w, o.y + h]; }
  const segs = o.type === 'edge' ? [edgeCurve(o, byId).seg] : o.segs; pts = [];
  for (const g of segs) for (let k = 0; k <= 12; k++) pts.push(bezierPoint(k / 12, g));
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}
const union = (l) => l.length ? [Math.min(...l.map((b) => b[0])), Math.min(...l.map((b) => b[1])), Math.max(...l.map((b) => b[2])), Math.max(...l.map((b) => b[3]))] : null;

/* Moves, turns and scales an object. f maps points, turn is an angle in degrees, sx and sy are scale factors. */
function transform(o, f, { turn = 0, sx = 1, sy = 1 } = {}) {
  const flip = sx * sy < 0;
  if (o.type === 'edge') { for (const e of [o.a, o.b]) if (!e.node) [e.x, e.y] = f([e.x, e.y]); if (o.loop !== undefined) { const d = dir(o.loop); o.loop = Math.round(deg(Math.atan2(-d[1] * sy, d[0] * sx)) + turn); } if (flip) { o.bend = -(o.bend || 0); if (o.label && o.side !== 'on') o.side = o.side === 'right' ? 'left' : 'right'; } return; }
  if (o.type === 'path') { o.segs = o.segs.map((s) => s.map(f)); return; }
  [o.x, o.y] = f([o.x, o.y]);
  if (o.type === 'ellipse') {
    if (turn) o.rot = ((((o.rot || 0) + turn + 90) % 180) + 180) % 180 - 90;
    const t = rad(o.rot || 0), c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)), ax = Math.abs(sx), ay = Math.abs(sy);
    o.rx *= Math.hypot(ax * c, ay * s); o.ry *= Math.hypot(ax * s, ay * c); if (flip && o.rot) o.rot = -o.rot;
  } else if (turn && o.shape === 'text') o.rot = ((((o.rot || 0) + turn + 180) % 360) + 360) % 360 - 180;
}
