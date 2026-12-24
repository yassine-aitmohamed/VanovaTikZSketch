/* render.js: figure -> SVG markup. The same markup is used on the canvas, in the gallery and in the exports. */
const PALETTE = { black: '#000000', royal: '#1F4FAE', sky: '#3FA3DD', orange: '#E07B24', garnet: '#9C2C4E', green: '#2F6B4F', gray: '#7A7F88', red: '#C8322B', gold: '#C99A2E', teal: '#1F8A8A', purple: '#6B4BA3', brown: '#7A4E2D', white: '#FFFFFF' };
const hex = (c) => PALETTE[c] || c || 'none';

/* ---------- fills: plain, gradient or pattern, drawn as TikZ draws them ---------- */
let defCount = 0;
const PATTERNS = { 'north east lines': 'M0 3L3 0M-.5 .5L.5 -.5M2.5 3.5L3.5 2.5', 'north west lines': 'M0 0L3 3M-.5 2.5L.5 3.5M2.5 -.5L3.5 .5', 'horizontal lines': 'M0 2.8H3', grid: 'M0 0V3M0 0H3', crosshatch: 'M0 3L3 0M0 0L3 3', dots: '', 'crosshatch dots': '' };
function paint(o) { /* returns [definitions, attributes] */
  if (!o.fill) return ['', 'fill="none"'];
  const c = hex(o.fill), a = `fill-opacity="${o.opacity ?? 0.12}"`, kind = o.fillKind || '';
  if (!kind) return ['', `fill="${c}" ${a}`];
  const id = 'd' + (++defCount), d = hex(o.fill2 || 'white');
  if (PATTERNS[kind] !== undefined) {
    const t = 3 * PT, dot = (x, y) => `<circle cx="${x}" cy="${y}" r=".5" fill="${c}"/>`;
    const body = kind === 'dots' ? dot(1.5, 1.5) : kind === 'crosshatch dots' ? dot(0.75, 0.75) + dot(2.25, 2.25) : `<path d="${PATTERNS[kind]}" stroke="${c}" stroke-width=".4" fill="none"/>`;
    return [`<defs><pattern id="${id}" width="${t}" height="${t}" patternUnits="userSpaceOnUse"><g transform="scale(${PT})">${body}</g></pattern></defs>`, `fill="url(#${id})"`];
  }
  const stops = `<stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${d}"/>`;
  return [`<defs>${kind === 'radial' ? `<radialGradient id="${id}">${stops}</radialGradient>` : `<linearGradient id="${id}" x1="0" y1="0" ${kind === 'down' ? 'x2="0" y2="1"' : 'x2="1" y2="0"'}>${stops}</linearGradient>`}</defs>`, `fill="url(#${id})" ${a}`];
}
const SHADOW = 2; /* pt */
const shadowOf = (o, d) => o.shadow ? `<path d="${d}" transform="translate(${SHADOW * PT} ${SHADOW * PT})" fill="#000" fill-opacity=".2"/>` : '';
/* an ellipse as four cubics, and a box with round corners */
function ellipseSegs(o) {
  const K = 0.5522847, u = dir(o.rot || 0), v = dir((o.rot || 0) + 90), P = (a, b) => [o.x + u[0] * a * o.rx + v[0] * b * o.ry, o.y + u[1] * a * o.rx + v[1] * b * o.ry];
  return [[P(1, 0), P(1, K), P(K, 1), P(0, 1)], [P(0, 1), P(-K, 1), P(-1, K), P(-1, 0)], [P(-1, 0), P(-1, -K), P(-K, -1), P(0, -1)], [P(0, -1), P(K, -1), P(1, -K), P(1, 0)]];
}
function roundSegs(segs, closed, r) { /* "rounded corners" on straight lines */
  const n = segs.length, K = 0.5522847; if (!r || n < 2 || !segs.every(isLine)) return segs;
  const out = [], cut = (a, b) => { const l = dist(a, b); return l ? lerp(a, b, Math.min(0.5, r / l)) : a; };
  for (let i = 0; i < n; i++) {
    const [a, , , b] = segs[i], first = !closed && i === 0, last = !closed && i === n - 1;
    const p = first ? a : cut(a, b), q = last ? b : cut(b, a);
    out.push(lineSeg(p, q)); if (last) break;
    const s = segs[(i + 1) % n], t = cut(s[0], s[3]); out.push([q, lerp(q, b, K), lerp(t, b, K), t]);
  }
  return out;
}

/* ---------- decorated lines: wave, zigzag, brace ---------- */
const DECO = { wave: { a: 2, l: 9 }, zigzag: { a: 2, l: 6 }, brace: { a: 6 } }; /* pt, as in the exported decoration */
function decoSegs(segs, kind, arrow) {
  const T = lengthOf(segs), pre = 2 * PT, post = (arrow === 'end' || arrow === 'both' ? 9 : 2) * PT;
  const frame = (s) => { const [i, t] = paramAtLength(segs, Math.max(0, Math.min(T, s))), v = tangentAt(segs[i], t), l = Math.hypot(...v) || 1; return [bezierPoint(t, segs[i]), [v[0] / l, v[1] / l]]; };
  const at = (s, h) => { const [p, u] = frame(s); return [p[0] + u[1] * h, p[1] - u[0] * h]; };
  if (kind === 'brace') {
    const A = DECO.brace.a * PT, a = segs[0][0], b = segs[segs.length - 1][3], L = dist(a, b) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], P = (x, y) => [a[0] + u[0] * x + u[1] * y, a[1] + u[1] * x - u[0] * y], h = L / 2;
    if (h < A) return segs;
    return [[P(0, 0), P(0.15 * A, 0.3 * A), P(0.5 * A, 0.5 * A), P(A, 0.5 * A)], lineSeg(P(A, 0.5 * A), P(h - A, 0.5 * A)), [P(h - A, 0.5 * A), P(h - 0.5 * A, 0.5 * A), P(h - 0.15 * A, 0.7 * A), P(h, A)],
      [P(h, A), P(h + 0.15 * A, 0.7 * A), P(h + 0.5 * A, 0.5 * A), P(h + A, 0.5 * A)], lineSeg(P(h + A, 0.5 * A), P(L - A, 0.5 * A)), [P(L - A, 0.5 * A), P(L - 0.5 * A, 0.5 * A), P(L - 0.15 * A, 0.3 * A), P(L, 0)]];
  }
  const A = DECO[kind].a * PT, l = DECO[kind].l * PT, n = Math.floor((T - pre - post) / l + 1e-6); if (n < 1) return segs;
  const pts = [at(0, 0), at(pre, 0)];
  if (kind === 'zigzag') for (let k = 0; k < n; k++) pts.push(at(pre + (k + 0.25) * l, A), at(pre + (k + 0.75) * l, -A), at(pre + (k + 1) * l, 0));
  else for (let k = 1; k <= n * 12; k++) pts.push(at(pre + k * l / 12, A * Math.sin(k * Math.PI / 6)));
  const e = pre + n * l, m = Math.max(2, Math.round((T - e) / (3 * PT))); for (let k = 1; k <= m; k++) pts.push(at(e + (T - e) * k / m, 0));
  return polygonSegs(pts, false);
}

/* ---------- text along a curve, one letter after the other ---------- */
function curveText(o, segs) {
  if (!o.along) return '';
  const T = lengthOf(segs), font = [o.font || 'normal', o.style || '', 'text'].join('|'), em = FONT_PT[o.font || 'normal'] * PT;
  const w = [...o.along].map((c) => c === ' ' ? 0.333 * em : typeset(c, o.style || '', 'text').w * em), W = w.reduce((a, b) => a + b, 0);
  let s = Math.max(0, (T - W) / 2), out = ''; const c = hex(o.textColor || 'black');
  [...o.along].forEach((ch, k) => {
    if (s + w[k] > T + 0.5) return;
    if (ch !== ' ') { const [i, t] = paramAtLength(segs, s + w[k] / 2), p = bezierPoint(t, segs[i]), v = tangentAt(segs[i], t), m = typeset(ch, o.style || '', 'text'), top = (m.up - m.h / 2) * em + 3 * PT;
      out += `<g transform="translate(${p[0].toFixed(2)} ${p[1].toFixed(2)}) rotate(${deg(Math.atan2(v[1], v[0])).toFixed(2)})">${labelMarkup(ch, 0, -top, c, font)}</g>`; }
    s += w[k];
  });
  return out;
}
const dashOf = (o) => o.dash === 'dashed' ? `stroke-dasharray="${3 * PT} ${3 * PT}"` : o.dash === 'dotted' ? `stroke-dasharray="${o.w * PT} ${2 * PT}"` : '';
const TIPS = { stealth: { len: 6, half: 2.4 }, latex: { len: 6, half: 2 }, to: { len: 3.2, half: 3 } };

function tipMarkup(p, v, tip, color, w) { /* arrow tip whose end is p, pointing along v */
  const L = Math.hypot(v[0], v[1]) || 1, u = [v[0] / L, v[1] / L], n = [-u[1], u[0]], { len, half } = TIPS[tip] || TIPS.stealth;
  const q = (a, b) => `${(p[0] - u[0] * a * PT + n[0] * b * PT).toFixed(2)} ${(p[1] - u[1] * a * PT + n[1] * b * PT).toFixed(2)}`;
  if (tip === 'to') return `<path d="M${q(len, half)}Q${q(len * 0.3, half * 0.25)} ${q(0, 0)}Q${q(len * 0.3, -half * 0.25)} ${q(len, -half)}" fill="none" stroke="${color}" stroke-width="${w * PT}" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (tip === 'latex') return `<path d="M${q(0, 0)}Q${q(len * 0.55, half * 0.3)} ${q(len, half)}L${q(len, -half)}Q${q(len * 0.55, -half * 0.3)} ${q(0, 0)}Z" fill="${color}"/>`;
  return `<path d="M${q(0, 0)}L${q(len, half)}L${q(len * 0.675, 0)}L${q(len, -half)}Z" fill="${color}"/>`;
}
const back = (tip) => (tip === 'to' ? 0.4 : (TIPS[tip] || TIPS.stealth).len * 0.65) * PT;

/* a stroke with its arrows; segs is a list of cubics */
function strokeMarkup(o, segs, closed) {
  const c = hex(o.color), a = o.arrow || 'none', w = o.w * PT, tip = o.tip || 'stealth';
  if (o.round) segs = roundSegs(segs, closed, o.round * PT);
  const base = segs;
  if (o.deco && !closed) segs = decoSegs(segs, o.deco, a);
  let body = segs, out = '';
  if (o.double) {
    const g = 1.8 * PT, body2 = trimEnds(segs, 0, a === 'end' ? 2.6 * PT : 0), d = pathD(body2, closed);
    out = `<path d="${d}" fill="none" stroke="${c}" stroke-width="${2 * w + g}" ${dashOf(o)}/><path d="${d}" fill="none" stroke="#fff" stroke-width="${g}"/>`;
    if (a === 'end' || a === 'both') out += tipMarkup(segs[segs.length - 1][3], tangentAt(segs[segs.length - 1], 1), 'to', c, o.w * 1.1);
    return out;
  }
  const e = a === 'end' || a === 'both' ? back(tip) : 0, s = a === 'both' ? back(tip) : 0;
  if (e || s) body = trimEnds(segs, s, e);
  const [defs, fill] = paint(o), d = pathD(body, closed);
  out = `${shadowOf(o, d)}${defs}<path d="${d}" ${fill} stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${dashOf(o)}/>`;
  if (!segs.length) return out;
  if (o.along) out += curveText(o, base);
  if (c === 'none') return out;
  const last = segs[segs.length - 1], first = segs[0];
  if (e) out += tipMarkup(last[3], tangentAt(last, 1), tip, c, o.w);
  if (s) { const t = tangentAt(first, 0); out += tipMarkup(first[0], [-t[0], -t[1]], tip, c, o.w); }
  if (a === 'mid') {
    const L = lengthOf(segs), [i, t] = paramAtLength(segs, L / 2 + (TIPS[tip] || TIPS.stealth).len / 2 * PT);
    const [j, r] = paramAtLength(segs, L / 2);
    out += tipMarkup(bezierPoint(t, segs[i]), tangentAt(segs[j], r), tip, c, o.w);
  }
  if (o.tail === 'bar' || o.tail === 'hook') {
    const t = tangentAt(first, 0), l = Math.hypot(...t) || 1, u = [t[0] / l, t[1] / l], n = [-u[1], u[0]], p = first[0], h = 2.6 * PT;
    out += o.tail === 'bar' ? `<path d="M${p[0] + n[0] * h} ${p[1] + n[1] * h}L${p[0] - n[0] * h} ${p[1] - n[1] * h}" stroke="${c}" stroke-width="${w}"/>`
      : `<path d="M${p[0]} ${p[1]}C${p[0] - u[0] * h * 1.3} ${p[1] - u[1] * h * 1.3} ${p[0] - u[0] * h * 1.3 - n[0] * h * 1.5} ${p[1] - u[1] * h * 1.3 - n[1] * h * 1.5} ${p[0] - n[0] * h * 1.5} ${p[1] - n[1] * h * 1.5}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
  }
  return out;
}

function edgeLabelSide(e, seg, t) {
  const v = tangentAt(seg, t), a = deg(Math.atan2(-v[1], v[0]));
  return anchorName(a + (e.side === 'right' ? -90 : 90));
}
function shapeMarkup(o, byId) {
  if (o.type === 'node') {
    const e = nodeExtent(o), c = hex(o.color), tc = hex(o.textColor || o.color || 'black'); let s = '';
    if (o.shape === 'dot') s = `<circle cx="${o.x}" cy="${o.y}" r="${e.draw}" fill="${c}"/>`;
    const st = `fill="${o.fill ? hex(o.fill) : '#fff'}" ${o.fill ? `fill-opacity="${o.opacity ?? 0.12}"` : ''} stroke="${c}" stroke-width="${0.8 * PT}"`;
    if (o.shape === 'circle') { const g = (dx, a) => `<circle cx="${o.x + dx}" cy="${o.y + dx}" r="${e.draw}" ${a}/>`; s = (o.shadow ? g(SHADOW * PT, 'fill="#000" fill-opacity=".2"') : '') + (o.fill ? g(0, 'fill="#fff"') : '') + g(0, st); }
    if (o.shape === 'square' || o.shape === 'box') { const g = (dx, a) => `<rect x="${o.x - e.dw + dx}" y="${o.y - e.dh + dx}" width="${2 * e.dw}" height="${2 * e.dh}" rx="${o.shape === 'box' ? 4 * PT : 0}" ${a}/>`; s = (o.shadow ? g(SHADOW * PT, 'fill="#000" fill-opacity=".2"') : '') + (o.fill ? g(0, 'fill="#fff"') : '') + g(0, st); }
    if (o.label) {
      const at = o.shape === 'dot' ? placeLabel(nodeBorder(o, anchorAngle(o.pos || 'above')), o.pos || 'above', o.label, fontKey(o), 1.5) : [o.x, o.y];
      const t = labelMarkup(o.label, at[0], at[1], tc, fontKey(o)); s += o.rot ? `<g transform="rotate(${-o.rot} ${o.x} ${o.y})">${t}</g>` : t;
    }
    if (o.label2) { const q = o.pos2 || 'below', f = o.font || 'normal', at = placeLabel(nodeBorder(o, anchorAngle(q)), q, o.label2, f, 1.5); s += labelMarkup(o.label2, at[0], at[1], hex('gray'), f); }
    return s;
  }
  if (o.type === 'edge') {
    const { seg } = edgeCurve(o, byId); let s = strokeMarkup(o, [seg], false);
    if (o.label) {
      const t = o.at ?? 0.5, p = bezierPoint(t, seg), c = o.labelColor === 'edge' ? hex(o.color) : hex(o.textColor || 'black'), f = fontKey(o), sep = 2.5 + (o.deco === 'brace' && o.side !== 'right' ? DECO.brace.a : 0);
      if (o.side === 'on') { const m = measure(o.label, f), g = 1.5 * PT; s += `<rect x="${p[0] - m.w / 2 - g}" y="${p[1] - m.h / 2 - g}" width="${m.w + 2 * g}" height="${m.h + 2 * g}" fill="#fff"/>` + labelMarkup(o.label, p[0], p[1], c, f); }
      else { const q = placeLabel(p, edgeLabelSide(o, seg, t), o.label, f, sep); s += labelMarkup(o.label, q[0], q[1], c, f); }
    }
    return s;
  }
  if (o.type === 'ellipse') return strokeMarkup({ ...o, arrow: 'none' }, ellipseSegs(o), true);
  return strokeMarkup(o, o.segs, o.closed);
}
/* drawing order, the same as in the exported code: shapes, then nodes, then edges */
const RANK = { path: 0, ellipse: 0, node: 1, edge: 2 };
const drawOrder = (objs) => objs.map((o, i) => [o, i]).sort((a, b) => RANK[a[0].type] - RANK[b[0].type] || a[1] - b[1]).map((x) => x[0]);
function figureMarkup(objs) {
  const m = new Map(objs.map((o) => [o.id, o]));
  return drawOrder(objs).map((o) => shapeMarkup(o, (id) => m.get(id))).join('');
}
