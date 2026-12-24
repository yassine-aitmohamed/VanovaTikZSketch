/* correct.js: corrections of a drawing. Smooth, straighten, perfect shapes, symmetry, tidy, and alignment.
 * Every function changes the objects it receives. */
const samplePath = (o, step = 4) => {
  const pts = [o.segs[0][0]];
  for (const s of o.segs) { const n = isLine(s) ? Math.max(1, Math.ceil(dist(s[0], s[3]) / step)) : Math.max(4, Math.ceil(lengthOf([s]) / step)); for (let k = 1; k <= n; k++) pts.push(bezierPoint(k / n, s)); }
  if (o.closed && dist(pts[0], pts[pts.length - 1]) < 0.5) pts.pop();
  return pts;
};
const boxOf = (pts) => [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
const diagOf = (pts) => { const b = boxOf(pts); return Math.hypot(b[2] - b[0], b[3] - b[1]) || 1; };
const cornersOf = (o) => o.segs.every(isLine) ? o.segs.map((s) => s[0]).concat(o.closed ? [] : [o.segs[o.segs.length - 1][3]]) : null;

/* level 1 to 5 */
function smoothPath(o, level = 3) {
  const pts = samplePath(o, 3), d = diagOf(pts); if (pts.length < 4) return;
  const n = Math.min(160, Math.max(24, pts.length)), c = cleanStroke(o.closed ? pts.concat([pts[0]]) : pts, { closed: !!o.closed, nSamples: n, passes: Math.max(2, Math.round([2, 5, 12, 28, 60][level - 1] * (n / 90) ** 2)) });
  o.segs = fitCurveSafe(c, Math.min(12, Math.max(0.6, d * 0.012))); delete o.round;
}
/* corners joined by straight lines, with directions close to a multiple of 15 degrees made exact */
function straightenPath(o) {
  const pts = samplePath(o, 3), e = diagOf(pts) * 0.07; let c;
  if (o.closed) { const h = pts.reduce((k, p, i) => dist(p, pts[0]) > dist(pts[k], pts[0]) ? i : k, 0); c = simplify(pts.slice(0, h + 1), e).slice(0, -1).concat(simplify(pts.slice(h).concat([pts[0]]), e).slice(0, -1)); c = dropFlat(c); if (c.length < 3) return; }
  else c = simplify(pts, e);
  o.segs = polygonSegs(squareUp(c, o.closed), o.closed);
}
const dropFlat = (c) => c.length < 4 ? c : c.filter((p, i) => { const u = c[(i + c.length - 1) % c.length], v = c[(i + 1) % c.length]; return Math.abs(((angleOf(u, p) - angleOf(p, v)) % 360 + 540) % 360 - 180) > 14; });
function squareUp(c, closed) { /* sides close to horizontal or vertical become exact */
  c = c.map((p) => p.slice()); const n = c.length;
  for (let pass = 0; pass < 4; pass++) for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = c[i], b = c[(i + 1) % n], t = ((angleOf(a, b) % 180) + 180) % 180;
    if (t < 9 || t > 171) a[1] = b[1] = (a[1] + b[1]) / 2; else if (Math.abs(t - 90) < 9) a[0] = b[0] = (a[0] + b[0]) / 2;
  }
  return c;
}
/* the exact shape that the drawing looks like: circle, ellipse, rectangle, square, regular polygon, line */
function perfectShape(o) {
  if (o.type === 'ellipse') { const r = (o.rx + o.ry) / 2; o.rx = o.ry = r; o.rot = 0; return true; }
  const pts = samplePath(o, 3), b = boxOf(pts), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  if (!o.closed) { if (dist(pts[0], pts[pts.length - 1]) > diagOf(pts) * 0.25) { const dev = simplify(pts, diagOf(pts) * 0.09); if (dev.length > 2) return false; o.segs = polygonSegs(squareUp(dev), false); return true; } o.closed = true; o.arrow = 'none'; }
  const rx = (b[2] - b[0]) / 2 || 1, ry = (b[3] - b[1]) / 2 || 1, err = pts.reduce((s, p) => s + Math.abs(Math.hypot((p[0] - c[0]) / rx, (p[1] - c[1]) / ry) - 1), 0) / pts.length;
  if (err < 0.075) { const r = Math.abs(rx - ry) < 0.2 * Math.max(rx, ry) ? (rx + ry) / 2 : 0; o.type = 'ellipse'; Object.assign(o, { x: c[0], y: c[1], rx: r || rx, ry: r || ry, rot: 0 }); delete o.segs; delete o.closed; delete o.round; delete o.deco; delete o.along; return true; }
  const t = { ...o }; straightenPath(t); const v = cornersOf(t) || [], n = v.length; if (n < 3 || n > 8) return false;
  const g = [v.reduce((s, p) => s + p[0], 0) / n, v.reduce((s, p) => s + p[1], 0) / n], r = v.reduce((s, p) => s + dist(p, g), 0) / n;
  const turn = v.map((p, i) => { const u = v[(i + n - 1) % n], w = v[(i + 1) % n]; return Math.abs(((angleOf(p, u) - angleOf(p, w)) % 360 + 360) % 360); }).map((a) => Math.min(a, 360 - a));
  let q;
  if (n === 4 && turn.every((a) => Math.abs(a - 90) < 22)) { /* rectangle, turned or not */
    let a = angleOf(v[0], v[1]); const near = Math.round(a / 15) * 15; if (Math.abs(a - near) < 8) a = near;
    let w = (dist(v[0], v[1]) + dist(v[2], v[3])) / 4, h = (dist(v[1], v[2]) + dist(v[3], v[0])) / 4; if (Math.abs(w - h) < 0.12 * Math.max(w, h)) w = h = (w + h) / 2;
    const s = Math.sign((v[1][0] - v[0][0]) * (v[2][1] - v[1][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[1][0])) || 1, u = dir(a), m = [-u[1] * s, u[0] * s];
    q = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [g[0] + u[0] * x + m[0] * y, g[1] + u[1] * x + m[1] * y]);
  } else { /* regular polygon, when the sides and distances to the centre are nearly equal */
    const side = v.map((p, i) => dist(p, v[(i + 1) % n])), ms = side.reduce((a, x) => a + x, 0) / n;
    if (side.some((x) => Math.abs(x - ms) > 0.28 * ms) || v.some((p) => Math.abs(dist(p, g) - r) > 0.22 * r)) q = v;
    else { const s = angleOf(v[0], v[1]), cw = Math.sign((v[1][0] - v[0][0]) * (v[2][1] - v[1][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[1][0])); let a = angleOf(g, v[0]); void s; const base = v.map((p, i) => angleOf(g, p) + cw * i * 360 / n), un = base.map((x) => ((x - a + 540) % 360 + 360) % 360 - 180); a += un.reduce((k, x) => k + x, 0) / n;
      const up = 90 + 360 / n * Math.round((a - 90) / (360 / n)), flat = 90 + 180 / n + 360 / n * Math.round((a - 90 - 180 / n) / (360 / n)); if (Math.abs(a - up) < 9) a = up; else if (Math.abs(a - flat) < 9) a = flat;
      q = v.map((_, i) => { const d = dir(a - cw * i * 360 / n); return [g[0] + d[0] * r, g[1] + d[1] * r]; }); }
  }
  o.segs = polygonSegs(q, true); return true;
}
/* left-right symmetry about the vertical axis through the middle */
function symmetrise(o) {
  if (o.type === 'ellipse') { o.rot = Math.abs(o.rot || 0) > 45 ? 90 : 0; return; }
  const v = cornersOf(o), pts = v || samplePath(o, 3), b = boxOf(pts), m = (b[0] + b[2]) / 2, F = (p) => [2 * m - p[0], p[1]];
  if (v && o.closed) { const q = v.map((p) => { const f = F(p), z = v.reduce((k, x) => dist(x, f) < dist(k, f) ? x : k, v[0]), w = F(z); return [(p[0] + w[0]) / 2, (p[1] + w[1]) / 2]; }); o.segs = polygonSegs(q, true); return; }
  if (!o.closed) { const c = resampleEvenOpen(pts, 81), q = c.map((p, i) => { const w = F(c[80 - i]); return [(p[0] + w[0]) / 2, (p[1] + w[1]) / 2]; }); o.segs = fitCurveSafe(q, 1); return; }
  /* the axis meets the curve at the top: start there, then pair the two sides */
  let k = 0, best = 1e9; pts.forEach((p, i) => { const s = Math.abs(p[0] - m) * 3 + (p[1] - b[1]); if (s < best) { best = s; k = i; } });
  const c = resampleEvenClosed(pts.slice(k).concat(pts.slice(0, k)), 120), q = c.map((p, i) => { const w = F(c[(120 - i) % 120]); return [(p[0] + w[0]) / 2, (p[1] + w[1]) / 2]; });
  o.segs = fitCurveSafe(q.concat([q[0]]), Math.min(3, Math.max(0.6, diagOf(q) * 0.008)));
}

/* Tidy the whole figure: rows, columns, equal steps, equal sizes, joined ends */
function tidy(objs, grid = 10) {
  const byId = (id) => objs.find((o) => o.id === id), nodes = objs.filter((o) => o.type === 'node' && !o.g), snap = (v) => Math.round(v / grid) * grid;
  for (const k of ['x', 'y']) {
    const s = nodes.slice().sort((a, b) => a[k] - b[k]), rows = [];
    for (const n of s) { const r = rows[rows.length - 1]; if (r && n[k] - r.v / r.l.length < 14) { r.l.push(n); r.v += n[k]; } else rows.push({ l: [n], v: n[k] }); }
    const at = rows.map((r) => snap(r.v / r.l.length));
    if (at.length > 2) { const gaps = at.slice(1).map((v, i) => v - at[i]), g = gaps.reduce((a, b) => a + b, 0) / gaps.length; if (gaps.every((x) => Math.abs(x - g) < 0.2 * g)) { const step = snap(g) || grid, a0 = snap((at[0] + at[at.length - 1] - step * (at.length - 1)) / 2); at.forEach((_, i) => { at[i] = a0 + i * step; }); } }
    rows.forEach((r, i) => r.l.forEach((n) => { n[k] = at[i]; }));
  }
  for (const e of objs) if (e.type === 'edge') {
    for (const k of ['a', 'b']) if (!e[k].node) { const n = nodes.find((m) => { const x = nodeExtent(m); return dist([m.x, m.y], [e[k].x, e[k].y]) < (x.round ? x.r : Math.max(x.w, x.h)) + 7; }); if (n) e[k] = { node: n.id }; else if (!e.g) { e[k].x = snap(e[k].x); e[k].y = snap(e[k].y); } }
    if (e.a.node && e.a.node === e.b.node) { e.loop = Math.round((e.loop ?? 90) / 45) * 45; continue; }
    e.bend = Math.abs(e.bend || 0) < 8 ? 0 : Math.round(e.bend / 5) * 5; if (!e.bend) { e.offset = Math.abs(e.offset || 0) < 0.8 ? 0 : e.offset; }
  }
  /* two arrows between the same vertices bend by the same amount */
  const seen = new Map();
  for (const e of objs) if (e.type === 'edge' && e.a.node && e.b.node && e.a.node !== e.b.node && e.bend) { const key = [e.a.node, e.b.node].sort().join(); const f = seen.get(key); if (f) { const v = Math.round((Math.abs(f.bend) + Math.abs(e.bend)) / 10) * 5; f.bend = Math.sign(f.bend) * v; e.bend = Math.sign(e.bend) * v; } else seen.set(key, e); }
  const rs = objs.filter((o) => o.type === 'ellipse' && !o.g);
  for (const o of rs) { if (Math.abs(o.rx - o.ry) < 0.12 * Math.max(o.rx, o.ry)) { o.rx = o.ry = (o.rx + o.ry) / 2; o.rot = 0; } if (Math.abs(o.rot || 0) < 4) o.rot = 0; }
  for (const o of rs) for (const q of rs) if (q !== o && Math.abs(q.rx - o.rx) < 0.12 * o.rx && Math.abs(q.ry - o.ry) < 0.12 * o.ry) { q.rx = o.rx; q.ry = o.ry; }
  for (const o of rs) { o.x = snap(o.x); o.y = snap(o.y); }
  /* ends of curves that nearly meet are joined, and nearly closed curves are closed */
  const ends = []; for (const o of objs) if (o.type === 'path' && !o.closed && !o.g && o.segs.length) {
    const f = o.segs[0], l = o.segs[o.segs.length - 1];
    if ((o.arrow || 'none') === 'none' && !o.deco && !o.along && lengthOf(o.segs) > 60 && dist(f[0], l[3]) < 9) { const m = lerp(f[0], l[3], 0.5); moveEnd(f, 0, m); moveEnd(l, 3, m); o.closed = true; continue; }
    ends.push([f, 0], [l, 3]);
  }
  ends.forEach(([s, i], a) => ends.slice(a + 1).forEach(([t, j]) => { if (s !== t && dist(s[i], t[j]) < 8) { const m = lerp(s[i], t[j], 0.5); moveEnd(s, i, m); moveEnd(t, j, m); } }));
  void byId;
}
function moveEnd(s, i, m) { const d = [m[0] - s[i][0], m[1] - s[i][1]], k = i ? 2 : 1; s[k] = [s[k][0] + d[0], s[k][1] + d[1]]; s[i] = m.slice(); }

/* ---------- arrange ---------- */
function unitsOf(list, byId) { /* a group counts as one; attached arrows follow their vertices */
  const m = new Map(); for (const o of list) { if (o.type === 'edge' && o.a.node && o.b.node) continue; const k = o.g || o.id; if (!m.has(k)) m.set(k, []); m.get(k).push(o); }
  return [...m.values()].map((l) => ({ l, b: union(l.map((o) => boundsOf(o, byId))) }));
}
const shiftBy = (l, dx, dy) => l.forEach((o) => transform(o, (p) => [p[0] + dx, p[1] + dy]));
function arrange(how, units) {
  const B = union(units.map((u) => u.b)), c = (b, i) => (b[i] + b[i + 2]) / 2;
  if (how === 'hspace' || how === 'vspace') {
    const i = how === 'hspace' ? 0 : 1, s = units.slice().sort((a, b) => c(a.b, i) - c(b.b, i)); if (s.length < 3) return;
    const free = (s[s.length - 1].b[i + 2] - s[0].b[i] - s.reduce((t, u) => t + u.b[i + 2] - u.b[i], 0)) / (s.length - 1); let x = s[0].b[i];
    for (const u of s) { const d = x - u.b[i]; shiftBy(u.l, i ? 0 : d, i ? d : 0); x += u.b[i + 2] - u.b[i] + free; } return;
  }
  for (const u of units) { const b = u.b; const d = { left: [B[0] - b[0], 0], right: [B[2] - b[2], 0], centre: [c(B, 0) - c(b, 0), 0], top: [0, B[1] - b[1]], bottom: [0, B[3] - b[3]], middle: [0, c(B, 1) - c(b, 1)] }[how]; shiftBy(u.l, ...d); }
}
