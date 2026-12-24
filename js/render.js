/* render.js: figure -> SVG markup. The same markup is used on the canvas, in the gallery and in the exports. */
const PALETTE = { black: '#000000', royal: '#1F4FAE', sky: '#3FA3DD', orange: '#E07B24', garnet: '#9C2C4E', green: '#2F6B4F', gray: '#7A7F88' };
const hex = (c) => PALETTE[c] || c;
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
  let body = segs, out = '';
  if (o.double) {
    const g = 1.8 * PT, body2 = trimEnds(segs, 0, a === 'end' ? 2.6 * PT : 0), d = pathD(body2, closed);
    out = `<path d="${d}" fill="none" stroke="${c}" stroke-width="${2 * w + g}" ${dashOf(o)}/><path d="${d}" fill="none" stroke="#fff" stroke-width="${g}"/>`;
    if (a === 'end' || a === 'both') out += tipMarkup(segs[segs.length - 1][3], tangentAt(segs[segs.length - 1], 1), 'to', c, o.w * 1.1);
    return out;
  }
  const e = a === 'end' || a === 'both' ? back(tip) : 0, s = a === 'both' ? back(tip) : 0;
  if (e || s) body = trimEnds(segs, s, e);
  out = `<path d="${pathD(body, closed)}" fill="${o.fill ? hex(o.fill) : 'none'}" fill-opacity="${o.opacity ?? 0.12}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${dashOf(o)}/>`;
  if (!segs.length) return out;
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
    const e = nodeExtent(o), c = hex(o.color); let s = '';
    if (o.shape === 'dot') s = `<circle cx="${o.x}" cy="${o.y}" r="${e.draw}" fill="${c}"/>`;
    if (o.shape === 'circle') s = `<circle cx="${o.x}" cy="${o.y}" r="${e.draw}" fill="${o.fill ? hex(o.fill) : '#fff'}" ${o.fill ? `fill-opacity="${o.opacity ?? 0.12}"` : ''} stroke="${c}" stroke-width="${0.8 * PT}"/>`;
    if (o.shape === 'square') s = `<rect x="${o.x - e.dw}" y="${o.y - e.dh}" width="${2 * e.dw}" height="${2 * e.dh}" fill="${o.fill ? hex(o.fill) : '#fff'}" ${o.fill ? `fill-opacity="${o.opacity ?? 0.12}"` : ''} stroke="${c}" stroke-width="${0.8 * PT}"/>`;
    if (o.label) {
      const at = o.shape === 'dot' ? placeLabel(nodeBorder(o, anchorAngle(o.pos || 'above')), o.pos || 'above', o.label, o.font, 1.5) : [o.x, o.y];
      s += labelMarkup(o.label, at[0], at[1], c, o.font);
    }
    if (o.label2) { const q = o.pos2 || 'below', at = placeLabel(nodeBorder(o, anchorAngle(q)), q, o.label2, o.font, 1.5); s += labelMarkup(o.label2, at[0], at[1], hex('gray'), o.font); }
    return s;
  }
  if (o.type === 'edge') {
    const { seg } = edgeCurve(o, byId); let s = strokeMarkup(o, [seg], false);
    if (o.label) {
      const t = o.at ?? 0.5, p = bezierPoint(t, seg), c = o.labelColor === 'edge' ? hex(o.color) : '#000000';
      if (o.side === 'on') { const m = measure(o.label, o.font), g = 1.5 * PT; s += `<rect x="${p[0] - m.w / 2 - g}" y="${p[1] - m.h / 2 - g}" width="${m.w + 2 * g}" height="${m.h + 2 * g}" fill="#fff"/>` + labelMarkup(o.label, p[0], p[1], c, o.font); }
      else { const q = placeLabel(p, edgeLabelSide(o, seg, t), o.label, o.font, 2.5); s += labelMarkup(o.label, q[0], q[1], c, o.font); }
    }
    return s;
  }
  if (o.type === 'ellipse') return `<ellipse cx="${o.x}" cy="${o.y}" rx="${o.rx}" ry="${o.ry}" ${o.rot ? `transform="rotate(${-o.rot} ${o.x} ${o.y})"` : ''} fill="${o.fill ? hex(o.fill) : 'none'}" fill-opacity="${o.opacity ?? 0.12}" stroke="${hex(o.color)}" stroke-width="${o.w * PT}" ${dashOf(o)}/>`;
  return strokeMarkup(o, o.segs, o.closed);
}
/* drawing order, the same as in the exported code: shapes, then nodes, then edges */
const RANK = { path: 0, ellipse: 0, node: 1, edge: 2 };
const drawOrder = (objs) => objs.map((o, i) => [o, i]).sort((a, b) => RANK[a[0].type] - RANK[b[0].type] || a[1] - b[1]).map((x) => x[0]);
function figureMarkup(objs) {
  const m = new Map(objs.map((o) => [o.id, o]));
  return drawOrder(objs).map((o) => shapeMarkup(o, (id) => m.get(id))).join('');
}
