/* export.js: figure -> TikZ, SVG, PNG */
const num = (v) => { const r = Math.round(v * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };
const STEALTH = 'Stealth[length=6pt,width=4.8pt]', TIKZ_TIP = { stealth: STEALTH, latex: 'Latex[length=6pt,width=4pt]', to: 'To[length=3.2pt,width=6pt]' };

function toTikz(objs, full) {
  const map = new Map(objs.map((o) => [o.id, o])), byId = (id) => map.get(id), order = drawOrder(objs);
  const colors = new Map(), libs = new Set();
  const col = (c) => { if (!c || c === 'black' || c.toLowerCase() === '#000000') return 'black';
    if (c === 'white' || c.toLowerCase() === '#ffffff') return 'white';
    const name = PALETTE[c] ? 'vano' + c : 'c' + c.replace('#', '').toUpperCase(); colors.set(name, hex(c).replace('#', '').toUpperCase()); return name; };
  let x0 = Infinity, y1 = -Infinity;
  const see = (x, y) => { x0 = Math.min(x0, x); y1 = Math.max(y1, y); };
  for (const o of objs) {
    if (o.type === 'node') see(o.x, o.y);
    else if (o.type === 'edge') for (const e of [o.a, o.b]) { if (!e.node) see(e.x, e.y); }
    else if (o.type === 'ellipse') see(o.x - o.rx, o.y + o.ry);
    else for (const s of o.segs) for (const p of s) see(p[0], p[1]);
  }
  const g = CM / 2; x0 = isFinite(x0) ? Math.floor(x0 / g + 1e-6) * g : 0; y1 = isFinite(y1) ? Math.ceil(y1 / g - 1e-6) * g : 0;
  const P = (p) => `(${num((p[0] - x0) / CM)},${num((y1 - p[1]) / CM)})`;
  const VS = `${num(SHADOW)}pt`, shadow = () => { libs.add('shadows'); return `drop shadow={shadow xshift=${VS}, shadow yshift=-${VS}, fill=black, opacity=0.2}`; };
  const names = new Map(); let k = 0;
  for (const o of order) if (o.type === 'node') names.set(o.id, 'v' + (++k));
  const used = { vertex: false, frame: false, circled: false, mid: false };
  const fontOpt = (o) => { const f = (o.font && o.font !== 'normal' ? '\\' + o.font : '') + (o.style ? TEXT_STYLE[o.style][1] : ''); return f ? 'font=' + f : ''; };
  const alignOpt = (o) => o.label && o.label.trim().includes('\n') ? `align=${o.align || 'center'}` : '';
  const line = (o) => {
    const s = []; const c = col(o.color); if (c !== 'black') s.push(c);
    if (o.color && Math.abs(o.w - 0.8) > 0.01) s.push(`line width=${num(o.w)}pt`);
    if (o.color && o.dash && o.dash !== 'solid') s.push(o.dash);
    if (o.fill) {
      const c1 = col(o.fill), c2 = col(o.fill2 || 'white'), K = o.fillKind || '', f = `fill opacity=${num(o.opacity ?? 0.12)}`;
      if (PATTERNS[K] !== undefined) { libs.add('patterns'); s.push(`pattern=${K}`, `pattern color=${c1}`); }
      else if (K) s.push(...(K === 'down' ? [`top color=${c1}`, `bottom color=${c2}`] : K === 'right' ? [`left color=${c1}`, `right color=${c2}`] : [`inner color=${c1}`, `outer color=${c2}`]), ...((o.opacity ?? 0.12) < 1 ? [f] : []));
      else s.push(`fill=${c1}`, ...((o.opacity ?? 0.12) < 1 ? [f] : []));
    }
    if (o.round && o.segs && o.segs.length > 1 && o.segs.every(isLine)) s.push(`rounded corners=${num(o.round)}pt`);
    if (o.shadow) s.push(shadow());
    if (o.deco && !o.closed && o.type !== 'ellipse') {
      const A = o.arrow === 'end' || o.arrow === 'both' ? 9 : 2, D = DECO[o.deco];
      libs.add(o.deco === 'brace' ? 'decorations.pathreplacing' : 'decorations.pathmorphing');
      s.push('decorate', o.deco === 'brace' ? `decoration={brace, amplitude=${D.a}pt}` : `decoration={${o.deco === 'wave' ? 'snake' : 'zigzag'}, amplitude=${D.a}pt, segment length=${D.l}pt, pre length=2pt, post length=${A}pt}`);
    }
    if (o.along) {
      libs.add('decorations.text'); const f = (o.font && o.font !== 'normal' ? '\\' + o.font : '') + (o.style ? TEXT_STYLE[o.style][1] : '') + (o.textColor && o.textColor !== 'black' ? `\\color{${col(o.textColor)}}` : '');
      s.push(`postaction={decorate, decoration={text along path, text align=center, raise=3pt, text={${f ? `|${f}|` : ''}${o.along.replace(/[&%#$_{}]/g, (c) => `{\\${c}}`)}}}}`);
    }
    const a = o.arrow || 'none', t = TIKZ_TIP[o.tip || 'stealth'];
    if (a !== 'none' || o.tail) libs.add('arrows.meta');
    if (o.double) { s.push('double', 'double distance=1.8pt'); if (a === 'end') s.push('-{Implies}'); return s; }
    const start = a === 'both' ? `{${t}}` : o.tail === 'bar' ? '{Bar[width=5.2pt]}' : o.tail === 'hook' ? '{Hooks[right]}' : '', end = a === 'end' || a === 'both' ? `{${t}}` : '';
    if (start || end) s.push(`${start}-${end}`);
    if (a === 'mid') { libs.add('decorations.markings'); used.mid = true; s.push(o.tip && o.tip !== 'stealth' ? `mid arrow={${t}}` : 'mid arrow'); }
    return s;
  };
  const verb = (o) => o.color ? '\\draw' : '\\path';
  const opt = (s) => s.length ? `[${s.join(', ')}]` : '';
  const curveCode = (segs, closed) => {
    let out = P(segs[0][0]);
    segs.forEach((s, i) => { const end = closed && i === segs.length - 1 && dist(s[3], segs[0][0]) < 0.5;
      out += isLine(s) ? (end ? ' -- cycle' : ` -- ${P(s[3])}`) : ` .. controls ${P(s[1])} and ${P(s[2])} .. ${end ? 'cycle' : P(s[3])}`; });
    return out;
  };
  const body = [];
  for (const o of order) {
    if (o.type === 'path') { if (o.segs.length) { body.push(`${verb(o)}${opt(line(o))} ${curveCode(o.segs, o.closed)};`); if (o.along) { const b = boundsOf(o, byId), h = (3 + FONT_PT[o.font || 'normal']) * PT; body.push(`\\path ${P([b[0], b[1] - h])} ${P([b[2], b[3]])}; % room for the text`); } } }
    else if (o.type === 'ellipse') {
      const r = Math.abs(o.rx - o.ry) < 0.2 ? `circle (${num(o.rx / CM)})` : `ellipse (${num(o.rx / CM)} and ${num(o.ry / CM)})`, s = line(o);
      if (o.rot) s.push(`rotate around={${num(o.rot)}:${P([o.x, o.y])}}`);
      body.push(`${verb(o)}${opt(s)} ${P([o.x, o.y])} ${r};`);
    } else if (o.type === 'node') {
      const s = [], c = col(o.color), f = fontOpt(o); al = alignOpt(o), tc = o.textColor && o.textColor !== o.color ? col(o.textColor) : ''; let text = o.label ? labelSource(o.label, o.kind) : '';
      if (o.shape === 'dot') {
        used.vertex = true; s.push('vertex'); if (c !== 'black') s.push(`fill=${c}`); if (Math.abs(o.size - 2.2) > 0.01) s.push(`minimum size=${num(2 * o.size)}pt`);
        if (text) { s.push(`label={[${[tc || (c !== 'black' ? c : ''), f, al].filter(Boolean).join(', ')}]${o.pos || 'above'}:${text}}`.replace('{[]', '{')); text = ''; }
      } else {
        if (o.shape === 'circle') { used.circled = true; s.push('circled'); } if (o.shape === 'square' || o.shape === 'box') { used.frame = true; s.push('framed'); } if (o.shape === 'box') s.push('rounded corners=4pt');
        if ((o.shape === 'circle' || o.shape === 'square' || o.shape === 'box') && Math.abs(o.size - 9) > 0.01) s.push(`minimum size=${num(2 * o.size)}pt`);
        if (o.color && c !== 'black') s.push(c); if (!o.color && o.shape !== 'text') s.push('draw=none'); if (tc) s.push(`text=${tc}`); if (f) s.push(f); if (al) s.push(al); if (o.rot) s.push(`rotate=${num(o.rot)}`); if (o.shadow && o.shape !== 'text') s.push(shadow());
        if (o.fill) s.push(`fill=${col(o.fill)}!${Math.round((o.opacity ?? 0.12) * 100)}`);
      }
      if (o.label2) s.push(`label={[${['', f].filter(Boolean).concat(col('gray')).join(', ')}]${o.pos2 || 'below'}:${labelSource(o.label2, '')}}`);
      body.push(`\\node${opt(s)} (${names.get(o.id)}) at ${P([o.x, o.y])} {${text}};`);
    } else if (o.type === 'edge') {
      const cv = edgeCurve(o, byId), a = o.a.node ? names.get(o.a.node) : null, b = o.b.node ? names.get(o.b.node) : null, s = line(o);
      const A = a ? `(${a})` : P([o.a.x, o.a.y]), B = b ? `(${b})` : P([o.b.x, o.b.y]);
      let lab = '';
      if (o.label) {
        const t = o.at ?? 0.5, q = [t === 0.5 ? 'midway' : `pos=${num(t)}`]; const f = fontOpt(o); if (f) q.push(f);
        if (o.labelColor !== 'edge') { const t = col(o.textColor || 'black'); if (col(o.color) !== t) q.push(t); }
        if (o.side === 'on') q.push('fill=white', 'inner sep=1.5pt'); else { q.push(edgeLabelSide(o, cv.seg, t), 'inner sep=2.5pt'); if (o.deco === 'brace' && o.side !== 'right') q.push(`outer sep=${DECO.brace.a}pt`); }
        if (alignOpt(o)) q.push(alignOpt(o));
        lab = ` node[${q.join(', ')}] {${labelSource(o.label, o.kind)}}`;
      }
      let code;
      if (cv.loop) { const [a1, a2] = cv.loop.map((v) => num(((v % 360) + 360) % 360)), z = num(o.loopSize ?? 1.1); code = `(${a}.${a1}) .. controls +(${a1}:${z}) and +(${a2}:${z}) ..${lab} (${a}.${a2})`; }
      else if (o.bend) code = `${A} to[bend ${o.bend > 0 ? 'left' : 'right'}=${num(Math.abs(o.bend))}]${lab} ${B}`;
      else if (o.offset) {
        const v = `shift={(${num(cv.shift[0] / PT)}pt,${num(-cv.shift[1] / PT)}pt)}`, an = cv.angles.map((u) => num(((u % 360) + 360) % 360));
        code = `([${v}]${a ? `${a}.${an[0]}` : P([o.a.x, o.a.y]).slice(1, -1)}) --${lab} ([${v}]${b ? `${b}.${an[1]}` : P([o.b.x, o.b.y]).slice(1, -1)})`;
      } else code = `${A} --${lab} ${B}`;
      body.push(`\\draw${opt(s)} ${code};`);
    }
  }
  const st = ['line width=0.8pt'];
  if (used.vertex) st.push('vertex/.style={circle, fill, inner sep=0pt, minimum size=4.4pt, outer sep=2pt, label distance=-1.83pt}');
  if (used.circled) st.push('circled/.style={circle, draw, inner sep=2pt, minimum size=18pt, outer sep=1pt}');
  if (used.frame) st.push('framed/.style={draw, inner sep=3pt, minimum size=18pt, outer sep=1pt}');
  if (used.mid) st.push(`mid arrow/.style={postaction={decorate, decoration={markings, mark=at position 0.5 with {\\arrow[xshift=3pt]{#1}}}}}`, `mid arrow/.default={${STEALTH}}`);
  const defs = [...colors].map(([n, h]) => `\\definecolor{${n}}{HTML}{${h}}`);
  const pic = `\\begin{tikzpicture}[\n  ${st.join(',\n  ')}\n]\n${body.map((l) => '  ' + l).join('\n')}\n\\end{tikzpicture}`;
  const lib = libs.size ? `\\usetikzlibrary{${[...libs].join(', ')}}` : '';
  if (full) return ['\\documentclass[tikz, border=4pt]{standalone}', '\\usepackage{amsmath, amssymb}', lib, ...defs, '\\begin{document}', pic, '\\end{document}', ''].filter((x, i, a) => x || i === a.length - 1).join('\n');
  const need = ['% Preamble: \\usepackage{tikz}' + (lib ? ' ' + lib : '')];
  return [...need, ...defs, pic, ''].join('\n');
}

function toSvg(objs, scale = 1, background = false) {
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  probe.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:10px;height:10px;overflow:visible');
  probe.innerHTML = `<g>${figureMarkup(objs)}</g>`; document.body.appendChild(probe);
  const b = probe.firstChild.getBBox(), m = 4 * PT; probe.remove();
  const x = b.x - m, y = b.y - m, w = b.width + 2 * m, h = b.height + 2 * m;
  return { w, h, text: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${(w * scale).toFixed(1)}" height="${(h * scale).toFixed(1)}" viewBox="${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}">${background ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>` : ''}${figureMarkup(objs)}</svg>` };
}
function toPng(objs, scale = 6) {
  const s = toSvg(objs, scale, true);
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = Math.round(s.w * scale); c.height = Math.round(s.h * scale); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob((b) => b ? ok(b) : no(new Error('PNG')), 'image/png'); };
    img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.text);
  });
}
