/* app.js: state, tools, properties, files */
(() => {
  const $ = (id) => document.getElementById(id), svg = $('canvas'), world = $('world'), fig = $('figure'), over = $('overlay');
  const KEY = 'vanovatikzsketch.v2';
  let objs = [], sel = new Set(), tool = 'select', view = { x: 0, y: 0, k: 1.5 }, undoS = [], redoS = [], clip = [], painter = null, guides = [], act = null, draft = null, space = false, lastTag = '', lastTime = 0, uid = 1, last = { t: -1e9, p: [0, 0] };
  const def = { node: { shape: 'dot', size: 2.6, color: 'royal' }, edge: { color: 'black', w: 0.8, arrow: 'end', tip: 'stealth', dash: 'solid' }, path: { color: 'black', w: 0.8, dash: 'solid', arrow: 'none' } }, pen = { level: 3, shapes: true };
  const byId = (id) => objs.find((o) => o.id === id), newId = () => { while (objs.some((o) => o.id === 'o' + uid)) uid++; return 'o' + uid++; };
  const TOOLS = [
    ['select', 'Select', 'v', '<path d="M5 3l5 14 2-6 6-2z"/>'], ['pen', 'Pen', 'p', '<path d="M3 17c3-1 3-8 6-8s2 6 4 6 2-4 4-5"/>'],
    ['node', 'Vertex', 'n', '<circle cx="10" cy="10" r="3.4" fill="currentColor"/>'], ['edge', 'Arrow', 'a', '<path d="M3 15L16 5M10 5h6v6"/>'],
    ['line', 'Line', 'l', '<path d="M3 16L17 4"/>'], ['text', 'Text', 't', '<path d="M4 5h12M10 5v11"/>'],
    ['curve', 'Curve', 'c', '<path d="M3 15C7 2 12 19 17 5"/><circle cx="3" cy="15" r="1.4"/><circle cx="17" cy="5" r="1.4"/>'],
    ['ellipse', 'Ellipse', 'o', '<ellipse cx="10" cy="10" rx="7.5" ry="5"/>'], ['rect', 'Rectangle', 'r', '<path d="M3 5h14v10H3z"/>'],
    ['erase', 'Eraser', 'e', '<path d="M7.5 16.5L3 12l8.5-8.5 5.5 5.5-7.5 7.5zM7 8l5.5 5.5M7.5 16.5H17"/>'],
  ];
  $('tools').innerHTML = TOOLS.map(([t, n, k, i]) => `<button data-tool="${t}" title="${n} (${k.toUpperCase()})"><svg viewBox="0 0 20 20" aria-hidden="true">${i}</svg>${n}</button>`).join('');

  /* ---------- history ---------- */
  const snapNow = () => JSON.stringify(objs);
  function commit(tag = '') {
    const now = Date.now();
    if (!tag || tag !== lastTag || now - lastTime > 1200) { undoS.push(snapNow()); if (undoS.length > 300) undoS.shift(); }
    redoS = []; lastTag = tag; lastTime = now;
  }
  function travel(from, to) { if (!from.length) return; to.push(snapNow()); objs = JSON.parse(from.pop()); sel = new Set([...sel].filter(byId)); lastTag = ''; draft = null; refresh(); }
  const expand = () => { const g = new Set([...sel].map((id) => (byId(id) || {}).g).filter(Boolean)); if (g.size) for (const o of objs) if (g.has(o.g)) sel.add(o.id); };
  const say = (t) => { const s = $('status'); s.textContent = t; s.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => s.classList.remove('on'), 2200); };

  /* ---------- drawing ---------- */
  function hitMarkup(o) {
    if (o.type === 'node') { const e = nodeExtent(o), w = Math.max(e.round ? e.r : e.w, 9), h = Math.max(e.round ? e.r : e.h, 9); return `<rect class="hit area" x="${o.x - w}" y="${o.y - h}" width="${2 * w}" height="${2 * h}"/>`; }
    if (o.type === 'edge') return `<path class="hit" stroke-width="${12 / Math.sqrt(view.k)}" d="${pathD([edgeCurve(o, byId).seg])}"/>`;
    const area = o.fill ? 'hit area' : 'hit';
    if (o.type === 'ellipse') return `<ellipse class="${area}" stroke-width="${12 / view.k}" cx="${o.x}" cy="${o.y}" rx="${o.rx}" ry="${o.ry}" ${o.rot ? `transform="rotate(${-o.rot} ${o.x} ${o.y})"` : ''}/>`;
    return `<path class="${area}" stroke-width="${12 / view.k}" d="${pathD(o.segs, o.closed)}"/>`;
  }
  function draw() {
    fig.innerHTML = drawOrder(objs).map((o) => `<g data-id="${o.id}">${shapeMarkup(o, byId)}${hitMarkup(o)}</g>`).join('');
    drawOverlay(); $('empty').hidden = objs.length > 0 || !!draft;
  }
  function drawOverlay() {
    const r = 5 / view.k, lw = 1.4 / view.k; let s = '';
    const H = (p, h, cls = '') => `<circle class="handle ${cls}" data-h="${h}" cx="${p[0]}" cy="${p[1]}" r="${cls ? r * 1.25 : r}" stroke-width="${lw}"/>`;
    for (const id of sel) {
      const o = byId(id); if (!o) continue;
      if (o.type === 'node') { const e = nodeExtent(o), w = (e.round ? e.r : e.w) + 2, h = (e.round ? e.r : e.h) + 2; s += `<rect class="sel" x="${o.x - w}" y="${o.y - h}" width="${2 * w}" height="${2 * h}" rx="3" stroke-width="${lw * 1.6}"/>`; }
      else if (o.type === 'edge') s += `<path class="sel" stroke-width="${7 / view.k}" d="${pathD([edgeCurve(o, byId).seg])}"/>`;
      else if (o.type === 'path') s += `<path class="sel" stroke-width="${6 / view.k}" d="${pathD(o.segs, o.closed)}"/>`;
      else s += `<ellipse class="sel" stroke-width="${6 / view.k}" cx="${o.x}" cy="${o.y}" rx="${o.rx}" ry="${o.ry}" ${o.rot ? `transform="rotate(${-o.rot} ${o.x} ${o.y})"` : ''}/>`;
    }
    if (sel.size === 1 && tool === 'select') {
      const o = byId([...sel][0]);
      if (o && o.type === 'edge') { const c = edgeCurve(o, byId).seg; s += H(c[0], 'a') + H(c[3], 'b') + H(bezierPoint(0.5, c), 'bend', 'bend'); }
      if (o && o.type === 'ellipse') { const d = dir(o.rot || 0), n = dir((o.rot || 0) + 90); s += H([o.x + d[0] * o.rx, o.y + d[1] * o.rx], 'rx') + H([o.x + n[0] * o.ry, o.y + n[1] * o.ry], 'ry'); }
      if (o && o.type === 'path' && o.segs.length <= 40) o.segs.forEach((g, i) => { s += H(g[0], 'p' + i); if (i === o.segs.length - 1 && !o.closed) s += H(g[3], 'p' + (i + 1)); });
    }
    const fr = tool === 'select' && !(act && act.nobox) ? frame() : null;
    if (fr) {
      const [x0, y0, x1, y1] = fr.b, m = (x0 + x1) / 2, w = `stroke-width="${lw / 1.4}"`;
      s += `<rect class="frame" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" ${w} stroke-dasharray="${4 / view.k} ${3 / view.k}"/>`;
      if (fr.turn) s += `<path class="frame" ${w} d="M${m} ${y0}V${y0 - 22 / view.k}"/>` + H([m, y0 - 22 / view.k], 'turn', 'turn');
      if (fr.scale) [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach((q, i) => { s += `<rect class="handle corner c${i % 2}" data-h="s${i}" x="${q[0] - r}" y="${q[1] - r}" width="${2 * r}" height="${2 * r}" stroke-width="${lw}"/>`; });
    }
    for (const g of guides) s += `<path class="guide" stroke-width="${lw / 1.6}" d="${g}"/>`;
    if (act && act.live) s += act.live(lw * 1.4);
    if (draft) { const p = draft.pts.concat(draft.cur ? [draft.cur] : []); s += `<path class="live" stroke-width="${lw * 1.4}" d="${pathD(smoothSegs(p, false))}"/>` + draft.pts.map((q) => H(q, 'none')).join(''); }
    over.innerHTML = s;
  }
  /* box around the selection, with handles to turn and scale it */
  function frame() {
    const l = [...sel].map(byId).filter(Boolean); if (!l.length) return null;
    const one = l.length === 1, o = l[0]; if (one && (o.type === 'edge' || (o.type === 'node' && o.shape !== 'text'))) return null;
    const b = union(l.map((q) => boundsOf(q, byId))), p = 9 / view.k; if (!isFinite(b[0])) return null;
    return { b: [b[0] - p, b[1] - p, b[2] + p, b[3] + p], raw: b, turn: true, scale: !(one && o.type === 'node') };
  }
  function applyView() {
    world.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
    const b = svg.getBoundingClientRect(), g = $('gridrect'), x = Math.floor(-view.x / view.k / 20) * 20 - 20, y = Math.floor(-view.y / view.k / 20) * 20 - 20;
    g.setAttribute('x', x); g.setAttribute('y', y); g.setAttribute('width', b.width / view.k + 60); g.setAttribute('height', b.height / view.k + 60);
    $('zoom').textContent = Math.round(view.k / 1.5 * 100) + '%'; drawOverlay();
  }
  function zoomAt(f, cx, cy) { const b = svg.getBoundingClientRect(); cx ??= b.width / 2; cy ??= b.height / 2; const k = Math.min(9, Math.max(0.3, view.k * f)), q = k / view.k; view = { x: cx - (cx - view.x) * q, y: cy - (cy - view.y) * q, k }; applyView(); }
  function fit() {
    const b = svg.getBoundingClientRect(); if (!objs.length) { view = { x: b.width / 2, y: b.height / 2, k: 1.5 }; return applyView(); }
    fig.innerHTML = figureMarkup(objs); const g = fig.getBBox(); draw();
    const k = Math.min(2.4, Math.max(0.3, Math.min((b.width - 80) / (g.width || 1), (b.height - 130) / (g.height || 1)))); view = { k, x: b.width / 2 - (g.x + g.width / 2) * k, y: (b.height - 40) / 2 - (g.y + g.height / 2) * k }; applyView();
  }
  function code() { $('code').value = toTikz(objs, !!document.querySelector('[name=full]:checked').value); }
  function store() {
    try { localStorage.setItem(KEY, snapNow()); } catch (e) { return; /* storage unavailable */ }
    clearTimeout(store.t); store.t = setTimeout(() => { const keep = (l, n) => { let size = 0; const out = []; for (const x of l.slice(-n).reverse()) { size += x.length; if (size > 6e5) break; out.unshift(x); } return out; }; try { localStorage.setItem(KEY + '.steps', JSON.stringify([keep(undoS, 60), keep(redoS, 30)])); } catch (e) { try { localStorage.removeItem(KEY + '.steps'); } catch (x) { /* nothing to keep */ } } }, 500);
  }
  function refresh(props = true) { draw(); code(); store(); if (props) panel(); for (const [d, l] of [['undo', undoS], ['redo', redoS]]) document.querySelectorAll(`[data-do=${d}]`).forEach((b) => { b.disabled = !l.length; }); }

  /* ---------- pointer ---------- */
  const at = (e) => { const b = svg.getBoundingClientRect(); return [(e.clientX - b.left - view.x) / view.k, (e.clientY - b.top - view.y) / view.k]; };
  const snapV = (v) => $('snap').checked ? Math.round(v / 10) * 10 : v, snapP = (p) => [snapV(p[0]), snapV(p[1])];
  const nodeNear = (p, pad = 9) => { let best = null, bd = 1e9; for (const o of objs) if (o.type === 'node') { const e = nodeExtent(o), w = (e.round ? e.r : e.w) + pad, h = (e.round ? e.r : e.h) + pad; if (Math.abs(p[0] - o.x) <= w && Math.abs(p[1] - o.y) <= h) { const d = dist(p, [o.x, o.y]); if (d < bd) { bd = d; best = o; } } } return best; };
  const add = (o) => { const n = { id: newId(), ...o }; objs.push(n); return n; };
  const pick = (o) => { sel = new Set(o ? [o.id] : []); };
  const target = (n, lw) => n ? (() => { const e = nodeExtent(n), w = (e.round ? e.r : e.w) + 4, h = (e.round ? e.r : e.h) + 4; return `<rect class="target" x="${n.x - w}" y="${n.y - h}" width="${2 * w}" height="${2 * h}" rx="4" stroke-width="${lw * 1.4}"/>`; })() : '';
  function shift(o, dx, dy) {
    if (o.type === 'node' || o.type === 'ellipse') { o.x += dx; o.y += dy; }
    else if (o.type === 'edge') for (const e of [o.a, o.b]) { if (!e.node) { e.x += dx; e.y += dy; } }
    else o.segs = o.segs.map((s) => s.map((p) => [p[0] + dx, p[1] + dy]));
  }
  const refPoint = (o) => o.type === 'edge' ? (o.a.node ? (o.b.node ? null : [o.b.x, o.b.y]) : [o.a.x, o.a.y]) : o.type === 'path' ? o.segs[0][0] : [o.x, o.y];

  /* lines that appear when a moved object is level with another one */
  function magnet(b, others, d) {
    guides = []; const out = d.slice(), reach = 5 / view.k;
    for (const i of [0, 1]) {
      let best = null; const own = [(b[i] + b[i + 2]) / 2, b[i], b[i + 2]];
      for (const o of others) { const t = [(o[i] + o[i + 2]) / 2, o[i], o[i + 2]]; for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) { if ((a === 0) !== (c === 0)) continue; const e = t[c] - own[a] - d[i]; if (Math.abs(e) < reach && (!best || Math.abs(e) < Math.abs(best.e) - 0.01)) best = { e, v: t[c], o }; } }
      if (best) { out[i] = d[i] + best.e; const j = 1 - i, lo = Math.min(b[j] + d[j], best.o[j]) - 6, hi = Math.max(b[j + 2] + d[j], best.o[j + 2]) + 6; guides.push(i ? `M${lo} ${best.v}H${hi}` : `M${best.v} ${lo}V${hi}`); }
    }
    return out;
  }
  svg.addEventListener('pointerdown', (e) => {
    if (act) return;
    svg.focus({ preventScroll: true }); svg.setPointerCapture(e.pointerId);
    const p = at(e), q = snapP(p);
    if (space || e.button === 1) { act = { move: (_, ev) => { view.x += ev.movementX; view.y += ev.movementY; applyView(); }, up() {} }; return; }
    if (e.button) return;
    const h = e.target.dataset && e.target.dataset.h, g = e.target.closest('[data-id]'), hit = g && byId(g.dataset.id);
    const again = last.id === (hit ? hit.id : '') && e.timeStamp - last.t < 420 && dist(last.p, p) * view.k < 6; last = { id: hit ? hit.id : '', t: e.timeStamp, p };
    if (tool === 'select') {
      if (again && hit && sel.size < 2) { pick(hit); refresh(); act = { up: focusLabel }; return; }
      if (h) return dragHandle(h, byId([...sel][0]));
      if (painter && hit) { commit(); applyStyle(hit, painter); painter = null; svg.classList.remove('paint'); pick(hit); refresh(); say('Style applied'); return; }
      if (!hit) {
        const keep = e.shiftKey ? new Set(sel) : new Set(); sel = new Set(keep); let r = null; panel(); draw();
        act = { move(m) { r = [Math.min(p[0], m[0]), Math.min(p[1], m[1]), Math.max(p[0], m[0]), Math.max(p[1], m[1])]; sel = new Set(keep);
          for (const o of objs) { const pts = o.type === 'node' ? [[o.x, o.y]] : o.type === 'ellipse' ? [[o.x - o.rx, o.y - o.ry], [o.x + o.rx, o.y + o.ry]] : o.type === 'edge' ? [edgeCurve(o, byId).seg[0], edgeCurve(o, byId).seg[3]] : o.segs.flatMap((s) => [s[0], s[3]]); if (pts.every((t) => t[0] >= r[0] && t[0] <= r[2] && t[1] >= r[1] && t[1] <= r[3])) sel.add(o.id); } },
          live: (lw) => r ? `<rect class="marquee" x="${r[0]}" y="${r[1]}" width="${r[2] - r[0]}" height="${r[3] - r[1]}" stroke-width="${lw / 2}"/>` : '', up() { expand(); panel(); draw(); } };
        return;
      }
      if (e.shiftKey) { const l = hit.g ? objs.filter((o) => o.g === hit.g) : [hit], on = sel.has(hit.id); for (const o of l) on ? sel.delete(o.id) : sel.add(o.id); panel(); draw(); return; }
      if (!sel.has(hit.id)) { pick(hit); expand(); panel(); }
      draw(); let started = false, acc = [0, 0]; const ref = refPoint(hit), base = ref && ref.slice(), mine = union([...sel].map(byId).map((o) => boundsOf(o, byId))), others = objs.filter((o) => !sel.has(o.id) && o.type !== 'edge' && !(o.g && [...sel].some((id) => byId(id).g === o.g))).slice(0, 150).map((o) => boundsOf(o, byId));
      act = { move(m) { let d = [m[0] - p[0], m[1] - p[1]]; if (!started) { if (Math.hypot(...d) * view.k < 3) return; commit(); started = true; }
        if (base) { const t = snapP([base[0] + d[0], base[1] + d[1]]); d = [t[0] - base[0], t[1] - base[1]]; }
        d = magnet(mine, others, d); for (const id of sel) shift(byId(id), d[0] - acc[0], d[1] - acc[1]); acc = d; draw(); }, up() { guides = []; if (started) refresh(); } };
      return;
    }
    if (tool === 'erase') {
      let started = false; const wipe = (t) => { const g = t && t.closest && t.closest('#figure [data-id]'), o = g && byId(g.dataset.id); if (!o) return; if (!started) { commit(); started = true; } const gone = o.g ? new Set(objs.filter((q) => q.g === o.g).map((q) => q.id)) : new Set([o.id]); objs = objs.filter((q) => !gone.has(q.id) && !(q.type === 'edge' && (gone.has(q.a.node) || gone.has(q.b.node)))); draw(); };
      wipe(e.target); act = { move(_, ev) { wipe(document.elementFromPoint(ev.clientX, ev.clientY)); }, up() { if (started) refresh(); } }; return;
    }
    if (tool === 'node' || tool === 'text') {
      if (hit && hit.type === 'node') { pick(hit); setTool('select'); refresh(); return; }
      commit(); const n = add(tool === 'text' ? { type: 'node', shape: 'text', size: 9, color: 'black', x: q[0], y: q[1], label: 'A' } : { type: 'node', ...def.node, x: q[0], y: q[1] });
      pick(n); if (tool === 'text') { setTool('select'); pick(n); refresh(); act = { up: focusLabel }; } else refresh();
      return;
    }
    if (tool === 'edge' || tool === 'line') {
      const A = nodeNear(p); let m = p, B = null, moved = false;
      act = { move(t) { m = t; if (dist(t, p) * view.k > 6) moved = true; B = nodeNear(t); }, live: (lw) => { const s = A ? [A.x, A.y] : q, t = B ? [B.x, B.y] : snapP(m); return target(A, lw) + target(B, lw) + (moved ? `<path class="live" stroke-width="${lw}" d="M${s[0]} ${s[1]}L${t[0]} ${t[1]}"/>` : ''); },
        up() { const end = snapP(m); if (!moved || (!B && dist(end, q) < 4)) return; commit();
          const o = add({ type: 'edge', ...def.edge, ...(tool === 'line' ? { arrow: 'none' } : {}), a: A ? { node: A.id } : { x: q[0], y: q[1] }, b: B ? { node: B.id } : { x: end[0], y: end[1] } });
          if (A && A === B) o.loop = 90; pick(o); refresh(); } };
      return;
    }
    if (tool === 'ellipse' || tool === 'rect') {
      let m = q; act = { move(t, ev) { m = snapP(t); if (ev.shiftKey) { const s = Math.max(Math.abs(m[0] - q[0]), Math.abs(m[1] - q[1])); m = [q[0] + Math.sign(m[0] - q[0] || 1) * s, q[1] + Math.sign(m[1] - q[1] || 1) * s]; } },
        live: (lw) => tool === 'rect' ? `<rect class="live" stroke-width="${lw}" x="${Math.min(q[0], m[0])}" y="${Math.min(q[1], m[1])}" width="${Math.abs(m[0] - q[0])}" height="${Math.abs(m[1] - q[1])}"/>` : `<ellipse class="live" stroke-width="${lw}" cx="${(q[0] + m[0]) / 2}" cy="${(q[1] + m[1]) / 2}" rx="${Math.abs(m[0] - q[0]) / 2}" ry="${Math.abs(m[1] - q[1]) / 2}"/>`,
        up() { if (Math.abs(m[0] - q[0]) < 4 || Math.abs(m[1] - q[1]) < 4) return; commit(); const s = { ...def.path, arrow: 'none' };
          pick(add(tool === 'rect' ? { type: 'path', ...s, closed: true, segs: polygonSegs([q, [m[0], q[1]], m, [q[0], m[1]]], true) } : { type: 'ellipse', ...s, x: (q[0] + m[0]) / 2, y: (q[1] + m[1]) / 2, rx: Math.abs(m[0] - q[0]) / 2, ry: Math.abs(m[1] - q[1]) / 2 })); refresh(); } };
      return;
    }
    if (tool === 'curve') {
      if (!draft) draft = { pts: [] };
      if (draft.pts.length > 2 && dist(p, draft.pts[0]) * view.k < 12) return finishCurve(true);
      if (again && draft.pts.length > 1) return finishCurve(false);
      const l = draft.pts[draft.pts.length - 1]; if (!l || dist(l, q) > 2) draft.pts.push(q); draw(); return;
    }
    if (tool === 'pen') {
      const pts = [p]; act = { move(m, ev) { const evs = ev.getCoalescedEvents ? ev.getCoalescedEvents() : []; for (const t of (evs.length ? evs.map(at) : [m])) if (dist(t, pts[pts.length - 1]) > 0.8) pts.push(t); }, live: (lw) => `<path class="live" stroke-width="${lw}" d="M${pts.map((t) => t.join(' ')).join('L')}"/>`, up() { finishPen(pts); } };
    }
  });
  svg.addEventListener('pointermove', (e) => {
    if (act) { act.move && act.move(at(e), e); drawOverlay(); }
    else if (draft) { draft.cur = snapP(at(e)); drawOverlay(); }
  });
  const end = () => { if (!act) return; const a = act; act = null; a.up && a.up(); drawOverlay(); };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const b = svg.getBoundingClientRect(); if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX - b.left, e.clientY - b.top); else { view.x -= e.deltaX; view.y -= e.deltaY; applyView(); } }, { passive: false });

  function dragHandle(h, o) {
    if (!o || h === 'none') return; let started = false; const go = () => { if (!started) { commit(); started = true; } }; let B = null;
    const mv = {
      bend(m) { go(); const c = edgeCurve(o, byId);
        if (c.loop) { const n = byId(o.a.node); o.loop = Math.round(angleOf([n.x, n.y], m) / 15) * 15; o.loopSize = Math.max(0.5, Math.min(4, (dist(m, [n.x, n.y]) / CM - 0.1) * 1.45)); return; }
        const P = (e) => e.node ? [byId(e.node).x, byId(e.node).y] : [e.x, e.y], a = P(o.a), b = P(o.b), d = dist(a, b) || 1, hgt = ((b[0] - a[0]) * (a[1] - m[1]) + (m[0] - a[0]) * (b[1] - a[1])) / d;
        let v = deg(Math.asin(Math.max(-1, Math.min(1, hgt / (d * 0.2936 + 1e-6))))); v = Math.round(v / 2) * 2; o.bend = Math.abs(v) < 5 ? 0 : v; if (o.bend) o.offset = 0; },
      a(m) { go(); B = nodeNear(m); const q = snapP(m); o.a = B ? { node: B.id } : { x: q[0], y: q[1] }; }, b(m) { go(); B = nodeNear(m); const q = snapP(m); o.b = B ? { node: B.id } : { x: q[0], y: q[1] }; },
      rx(m) { go(); o.rx = Math.max(3, snapV(dist(m, [o.x, o.y]))); }, ry(m) { go(); o.ry = Math.max(3, snapV(dist(m, [o.x, o.y]))); },
    };
    if (h === 'turn' || /^s\d$/.test(h)) {
      const l = [...sel].map(byId), F = frame(), b = F.raw, old = JSON.stringify(l), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      const redo = (f, how) => { go(); JSON.parse(old).forEach((q, i) => { for (const k of Object.keys(l[i])) delete l[i][k]; Object.assign(l[i], q); transform(l[i], f, how); }); };
      if (h === 'turn') { act = { nobox: true, move(m, ev) { let a = angleOf(c, m) - 90; a = ev.shiftKey ? Math.round(a) : Math.round(a / 15) * 15; const u = Math.cos(rad(a)), v = Math.sin(rad(a)); redo((p) => [c[0] + (p[0] - c[0]) * u + (p[1] - c[1]) * v, c[1] - (p[0] - c[0]) * v + (p[1] - c[1]) * u], { turn: a }); draw(); }, up() { if (started) refresh(); } }; return; }
      const i = +h[1], X = i === 0 || i === 3 ? 0 : 2, Y = i < 2 ? 1 : 3, o0 = [b[2 - X], b[4 - Y]], from = [b[X], b[Y]];
      act = { nobox: false, move(m, ev) { const q = snapP(m); let sx = Math.abs(from[0] - o0[0]) < 1 ? 1 : (q[0] - o0[0]) / (from[0] - o0[0]), sy = Math.abs(from[1] - o0[1]) < 1 ? 1 : (q[1] - o0[1]) / (from[1] - o0[1]);
        if (!ev.shiftKey) sx = sy = Math.max(sx, sy); sx = Math.max(0.05, sx); sy = Math.max(0.05, sy); redo((p) => [o0[0] + (p[0] - o0[0]) * sx, o0[1] + (p[1] - o0[1]) * sy], { sx, sy }); draw(); }, up() { if (started) refresh(); } }; return;
    }
    const f = mv[h] || ((m) => { go(); const i = +h.slice(1), n = o.segs.length, q = snapP(m), next = i < n ? i : -1, prev = i > 0 ? i - 1 : o.closed ? n - 1 : -1, old = next >= 0 ? o.segs[next][0] : o.segs[prev][3], d = [q[0] - old[0], q[1] - old[1]], mvp = (p) => [p[0] + d[0], p[1] + d[1]];
      if (next >= 0) { o.segs[next][0] = q; o.segs[next][1] = mvp(o.segs[next][1]); } if (prev >= 0) { o.segs[prev][3] = q; o.segs[prev][2] = mvp(o.segs[prev][2]); } });
    act = { move(m) { f(m); draw(); }, live: (lw) => target(B, lw), up() { if (started) refresh(); } };
  }
  function finishCurve(closed) {
    const pts = draft ? draft.pts : []; draft = null;
    if (pts.length > 1) { commit(); pick(add({ type: 'path', ...def.path, closed: closed && pts.length > 2, segs: smoothSegs(pts, closed && pts.length > 2) })); }
    refresh();
  }
  function finishPen(pts) {
    if (pts.length < 2) return; const len = pts.reduce((s, p, i) => i ? s + dist(p, pts[i - 1]) : 0, 0), A = nodeNear(pts[0], 7), B = nodeNear(pts[pts.length - 1], 7);
    const r = pen.shapes ? recognise(pts) : { kind: 'curve', closed: recognise(pts).kind !== 'line' && pts.length > 7 && dist(pts[0], pts[pts.length - 1]) < Math.max(10, diagOf(pts) * 0.16) };
    if (!A && r.kind === 'ellipse' && r.diag * view.k < 46) { commit(); const c = snapP(r.c); pick(add({ type: 'node', ...def.node, x: c[0], y: c[1] })); return refresh(); }
    if (pen.shapes && A && B && len > 20) {
      const o = { type: 'edge', ...def.edge, a: { node: A.id }, b: { node: B.id } };
      if (A === B) { const f = pts.reduce((m, p) => dist(p, [A.x, A.y]) > dist(m, [A.x, A.y]) ? p : m, pts[0]); o.loop = Math.round(angleOf([A.x, A.y], f) / 45) * 45; o.loopSize = Math.max(0.7, Math.min(3, dist(f, [A.x, A.y]) / CM * 1.35)); }
      else { const a = [A.x, A.y], b = [B.x, B.y], d = dist(a, b); let hgt = 0; for (const m of pts) { const v = ((b[0] - a[0]) * (a[1] - m[1]) + (m[0] - a[0]) * (b[1] - a[1])) / d; if (Math.abs(v) > Math.abs(hgt)) hgt = v; }
        const v = Math.round(deg(Math.asin(Math.max(-0.95, Math.min(0.95, hgt / (d * 0.2936))))) / 5) * 5; o.bend = Math.abs(v) < 10 ? 0 : v; }
      commit(); pick(add(o)); return refresh();
    }
    if (len < 5) return; commit(); let o;
    if (r.kind === 'line') { const a = snapP(r.a), b = snapP(r.b); o = { type: 'edge', ...def.edge, arrow: 'none', a: A ? { node: A.id } : { x: a[0], y: a[1] }, b: B ? { node: B.id } : { x: b[0], y: b[1] } }; }
    else if (r.kind === 'ellipse') { const c = snapP(r.c); o = { type: 'ellipse', ...def.path, arrow: 'none', x: c[0], y: c[1], rx: snapV(r.rx) || r.rx, ry: snapV(r.ry) || r.ry }; }
    else if (r.kind === 'polygon') o = { type: 'path', ...def.path, closed: true, segs: polygonSegs(r.corners.map(snapP), true) };
    else { const src = r.closed ? pts.concat([pts[0]]) : pts, c = cleanStroke(src, { closed: r.closed, nSamples: Math.min(140, Math.max(24, pts.length >> 1)), passes: [0, 1, r.closed ? 4 : 3, 10, 24][pen.level - 1] }); o = { type: 'path', ...def.path, closed: r.closed, segs: fitCurveSafe(c, adaptiveMaxError(c, [0.002, 0.008, 0.02, 0.024, 0.03][pen.level - 1], [0.4, 1, 2, 2, 2][pen.level - 1], 14)) }; }
    pick(add(o)); refresh();
  }

  /* ---------- properties ---------- */
  function focusLabel() { const i = document.querySelector('#props [data-k=label]'); if (i) { i.focus(); i.select(); } }
  const field = (name, html) => `<div class="f"><span>${name}</span>${html}</div>`;
  const text = (k, v, ph = '') => `<input type="text" data-k="${k}" value="${escapeXml(v || '')}" placeholder="${ph}" aria-label="${k}" autocomplete="off">`;
  const range = (k, v, a, b, s) => `<input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${v}" aria-label="${k}">`;
  const choose = (k, v, list) => `<select data-k="${k}" aria-label="${k}">${list.map(([a, b]) => `<option value="${a}" ${String(v) === String(a) ? 'selected' : ''}>${b}</option>`).join('')}</select>`;
  const swatches = (k, v, none) => `<div class="sw">${none ? `<button class="no" data-c="${k}" data-v="" aria-label="No fill" aria-pressed="${!v}"></button>` : ''}${Object.entries(PALETTE).map(([n, h]) => `<button data-c="${k}" data-v="${n}" style="background:${h}" aria-label="${n}" title="${n}" aria-pressed="${v === n}"></button>`).join('')}<input type="color" data-k="${k}" value="${hex(v || 'royal').toLowerCase()}" aria-label="Other colour" title="Other colour"></div>`;
  const POS = ANCHORS.map((a) => [a, a[0].toUpperCase() + a.slice(1)]), FONTS = [['footnotesize', 'Tiny'], ['small', 'Small'], ['normal', 'Normal'], ['large', 'Large'], ['Large', 'Larger'], ['LARGE', 'Title'], ['huge', 'Big title'], ['Huge', 'Poster title']], STYLES = [['', 'Regular'], ['bf', 'Bold'], ['it', 'Italic'], ['sf', 'Sans serif'], ['tt', 'Typewriter']], KINDS = [['', 'Automatic'], ['text', 'Text'], ['math', 'Formula']], DASH = [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']], SHAPE_OF_LINE = [['', 'Plain'], ['wave', 'Wavy'], ['zigzag', 'Zigzag'], ['brace', 'Brace']];
  const FILLS = [['', 'Plain'], ['down', 'Gradient, downwards'], ['right', 'Gradient, to the right'], ['radial', 'Gradient, from the centre'], ['north east lines', 'Hatching ///'], ['north west lines', 'Hatching \\\\\\'], ['horizontal lines', 'Horizontal lines'], ['crosshatch', 'Crosshatch'], ['grid', 'Grid'], ['dots', 'Dots'], ['crosshatch dots', 'Dense dots']];
  const check = (k, v, t) => `<label><input type="checkbox" data-k="${k}" ${v ? 'checked' : ''}> ${t}</label>`, btn = (d, t, x = '') => `<button data-do="${d}" ${x}>${t}</button>`;
  const icon = (d, t) => `<button data-do="${d}" class="ic" title="${t}" aria-label="${t}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${ICONS[d]}"/></svg></button>`;
  const ICONS = { 'al-left': 'M3 2v16M6 5h10v3H6zM6 12h6v3H6z', 'al-centre': 'M10 2v16M4 5h12v3H4zM6.5 12h7v3h-7z', 'al-right': 'M17 2v16M4 5h10v3H4zM8 12h6v3H8z', 'al-top': 'M2 3h16M5 6v10h3V6zM12 6v6h3V6z', 'al-middle': 'M2 10h16M5 4v12h3V4zM12 6.5v7h3v-7z', 'al-bottom': 'M2 17h16M5 4v10h3V4zM12 8v6h3V8z', 'al-hspace': 'M2.5 3v14M17.5 3v14M8 6h4v8H8z', 'al-vspace': 'M3 2.5h14M3 17.5h14M6 8v4h8V8z', fliph: 'M10 2v16M7.5 5v10H2zM12.500 5v10H18z', flipv: 'M2 10h16M5 7.500h10V2zM5 12.500h10V18z', left90: 'M5 8a6 6 0 1 1 .5 6M5 3v5h5', right90: 'M15 8a6 6 0 1 0-.5 6M15 3v5h-5' };
  const arrangeBlock = (s) => { const n = unitsOf(s, byId).length; return '<h3>Arrange</h3><div class="ics">' + (n > 1 ? ['al-left:Align left', 'al-centre:Centre on a vertical line', 'al-right:Align right', 'al-top:Align top', 'al-middle:Centre on a horizontal line', 'al-bottom:Align bottom'].map((x) => icon(...x.split(':'))).join('') : '') + (n > 2 ? icon('al-hspace', 'Equal horizontal spaces') + icon('al-vspace', 'Equal vertical spaces') : '') + icon('fliph', 'Flip left to right') + icon('flipv', 'Flip top to bottom') + icon('left90', 'Turn left') + icon('right90', 'Turn right') + '</div>'; };
  const correctBlock = (s) => s.some((o) => o.type === 'path' || o.type === 'ellipse') ? '<h3>Correct</h3><div class="bar">' + btn('smooth', 'Smooth', 'title="Remove the shaking of the hand. Click again for more."') + btn('straighten', 'Straighten', 'title="Straight sides between the corners"') + btn('perfect', 'Perfect shape', 'title="Exact circle, rectangle or polygon"') + btn('symmetry', 'Symmetric', 'title="Same left and right sides"') + '</div>' : '';
  const targets = () => { const s = [...sel].map(byId).filter(Boolean); return s.length ? s : null; };
  function panel() {
    const s = targets(), kind = s ? s[0].type : tool === 'node' ? 'node' : tool === 'edge' || tool === 'line' ? 'edge' : tool === 'select' || tool === 'text' || tool === 'erase' ? null : 'path';
    const o = s ? s[0] : def[kind]; let h = '';
    if (!kind) { $('props').innerHTML = '<h2>Figure</h2>' + field('Colours', choose('theme', '', [['', 'Choose a theme'], ...Object.keys(THEMES).map((t) => [t, t])])) + `<div class="bar">${btn('tidy', 'Tidy the figure')}${btn('smoothall', 'Smooth all curves')}</div><p class="hint">Tidy puts vertices in rows and columns, makes spaces and sizes equal, and joins ends that nearly meet.</p><p class="hint">Select an object to change its label, colour or shape.</p>`; return; }
    const isText = kind === 'node' && o.shape === 'text', loop = kind === 'edge' && s && o.a.node && o.a.node === o.b.node;
    h += `<h2>${s ? (s.length > 1 ? s.length + ' objects' : { node: isText ? 'Text' : 'Vertex', edge: 'Arrow', ellipse: 'Ellipse', path: 'Curve' }[kind]) : 'Next ' + ({ node: 'vertex', edge: 'arrow', path: 'curve' }[kind])}</h2>`;
    if (kind === 'node') {
      if (s && s.length < 2) h += field('Label', isText || o.shape !== 'dot' ? `<textarea data-k="label" rows="${Math.min(5, (o.label || '').split('\n').length + 1)}" aria-label="label">${escapeXml(o.label || '')}</textarea>` : text('label', o.label, 'V_1'));
      if (o.shape === 'dot') h += field('Side', choose('pos', o.pos || 'above', POS));
      if (s && s.length < 2 && !isText) { h += field('Name', text('label2', o.label2, 'second label, in grey')); if (o.label2) h += field('Side', choose('pos2', o.pos2 || 'below', POS)); }
      h += field('Shape', choose('shape', o.shape, [['dot', 'Dot'], ['circle', 'Circle'], ['square', 'Square'], ['box', 'Rounded box'], ['text', 'Text only']])) + field('Colour', swatches('color', o.color, o.shape !== 'text' && o.shape !== 'dot'));
      if (o.shape === 'dot') h += field('Size', range('size', o.size, 1.2, 6, 0.2)); else if (!isText) h += field('Size', range('size', o.size, 5, 30, 0.5)) + field('Fill', swatches('fill', o.fill, true)) + (o.fill ? field('Strength', range('opacity', o.opacity ?? 0.12, 0.04, 1, 0.02)) : '') + field('Shadow', check('shadow', o.shadow, 'drop shadow'));
      if (!isText) h += field('Text', swatches('textColor', o.textColor || o.color));
      h += field('Text size', choose('font', o.font || 'normal', FONTS)) + field('Style', choose('style', o.style || '', STYLES)) + field('Written', choose('kind', o.kind || '', KINDS)); if ((o.label || '').includes('\n')) h += field('Lines', choose('align', o.align || 'center', [['left', 'Left'], ['center', 'Centred'], ['right', 'Right']]));
      if (isText) h += field('Rotation', range('rot', o.rot || 0, -180, 180, 5));
    } else if (kind === 'edge') {
      if (s && s.length < 2) { h += field('Label', text('label', o.label, 'f')); if (o.label) h += field('Side', choose('side', o.side || 'left', [['left', 'Left of the arrow'], ['right', 'Right of the arrow'], ['on', 'On the arrow']])) + field('Position', range('at', o.at ?? 0.5, 0.1, 0.9, 0.05)); }
      h += field('Arrow', choose('arrow', o.arrow, [['end', 'At the end'], ['mid', 'In the middle'], ['both', 'At both ends'], ['none', 'None']])) + field('Tip', choose('tip', o.tip || 'stealth', [['stealth', 'Stealth'], ['to', 'Diagram (→)'], ['latex', 'Latex']])) + field('Tail', choose('tail', o.tail || '', [['', 'Plain'], ['bar', 'Maps to (↦)'], ['hook', 'Inclusion (↪)']]));
      if (loop) h += field('Direction', range('loop', o.loop ?? 90, -180, 180, 15)) + field('Size', range('loopSize', o.loopSize ?? 1.1, 0.5, 4, 0.1)); else if (s) h += field('Bend', range('bend', o.bend || 0, -80, 80, 2)) + (o.bend ? '' : field('Shift', range('offset', o.offset || 0, -8, 8, 0.2)));
      h += field('Colour', swatches('color', o.color)) + field('Line', choose('dash', o.dash || 'solid', DASH)) + (loop ? '' : field('Form', choose('deco', o.deco || '', SHAPE_OF_LINE))) + field('Width', range('w', o.w, 0.3, 5, 0.1)) + field('Double', check('double', o.double, 'two parallel lines'));
      if (s && s.length < 2 && o.label) h += field('Text size', choose('font', o.font || 'normal', FONTS)) + field('Text', swatches('textColor', o.textColor || 'black'));
    } else {
      const lines = kind === 'path' && s && o.segs.length > 1 && o.segs.every(isLine);
      if (!s && tool === 'pen') h += field('Smooth', range('penlevel', pen.level, 1, 5, 1)) + field('Shapes', check('penshapes', pen.shapes, 'recognise circles, lines, polygons'));
      h += field('Colour', swatches('color', o.color, true)); if (o.color) h += field('Line', choose('dash', o.dash || 'solid', DASH)) + field('Width', range('w', o.w, 0.3, 5, 0.1));
      if (kind === 'path' && !o.closed) h += field('Form', choose('deco', o.deco || '', SHAPE_OF_LINE)) + field('Arrow', choose('arrow', o.arrow || 'none', [['none', 'None'], ['end', 'At the end'], ['mid', 'In the middle'], ['both', 'At both ends']]));
      if (lines) h += field('Corners', range('round', o.round || 0, 0, 30, 1));
      h += field('Fill', swatches('fill', o.fill, true)); if (o.fill) { h += field('Filling', choose('fillKind', o.fillKind || '', FILLS)); if (['down', 'right', 'radial'].includes(o.fillKind)) h += field('Second', swatches('fill2', o.fill2 || 'white')); if (!(PATTERNS[o.fillKind] !== undefined)) h += field('Strength', range('opacity', o.opacity ?? 0.12, 0.04, 1, 0.02)); }
      h += field('Shadow', check('shadow', o.shadow, 'drop shadow'));
      if (kind === 'ellipse') h += field('Rotation', range('rot', o.rot || 0, -90, 90, 5));
      if (kind === 'path' && s && s.length < 2 && !o.closed) { h += field('Text', text('along', o.along, 'text along the curve')); if (o.along) h += field('Text size', choose('font', o.font || 'normal', FONTS)) + field('Style', choose('style', o.style || '', STYLES)) + field('Text colour', swatches('textColor', o.textColor || 'black')); }
    }
    if (s) h += correctBlock(s) + arrangeBlock(s) + `<div class="bar" style="margin-top:10px">${kind === 'edge' && s.length < 2 ? btn('reverse', 'Reverse') : ''}${s.length > 1 && !s.every((q) => q.g && q.g === o.g) ? btn('group', 'Group') : ''}${s.some((q) => q.g) ? btn('ungroup', 'Ungroup') : ''}${btn('style', 'Copy style', 'title="Then click the object that takes this style"')}${btn('duplicate', 'Duplicate')}${s.some((q) => q.type !== 'edge') ? btn('front', 'Front') + btn('back', 'Back') : ''}${btn('delete', 'Delete')}</div>`;
    $('props').innerHTML = h;
  }
  const NUM = new Set(['round', 'size', 'w', 'bend', 'offset', 'loop', 'loopSize', 'at', 'opacity', 'rot']);
  const STYLE_KEYS = ['color', 'fill', 'fill2', 'fillKind', 'opacity', 'w', 'dash', 'shadow', 'textColor', 'font', 'style'];
  function applyStyle(o, from) { for (const k of STYLE_KEYS) { if (from[k] === undefined) { if (k !== 'color' && k !== 'w') delete o[k]; } else if (!(k === 'w' && o.type === 'node')) o[k] = from[k]; } if (!o.color && (o.type === 'edge' || (o.type === 'node' && /dot|text/.test(o.shape)))) o.color = from.textColor || from.fill || 'black'; if (o.type !== 'node' && !o.w) o.w = 0.8; }
  function setProp(k, v) {
    if (k === 'penlevel') { pen.level = +v; return; } if (k === 'penshapes') { pen.shapes = v; return; }
    if (k === 'theme') { if (v && objs.length) { commit(); recolour(objs, v); } return; }
    const s = targets(); if (NUM.has(k)) v = +v;
    if (s) { commit('prop:' + k + [...sel].join()); const t = s[0].type, solid = (o) => o.type === 'path' || o.type === 'ellipse'; for (const o of s) if (o.type === t || k === 'color' || (solid(o) && solid(s[0])) || (k !== 'fill' && k in o)) { if (k === 'color' && !v && !solid(o) && !(o.type === 'node' && /circle|square|box/.test(o.shape))) continue; if (k === 'color' && !v && !o.fill) { o.fill = o.color || 'royal'; o.opacity = 1; } if (k === 'fill' && !v && !o.color) o.color = 'black'; if (k === 'shape' && o.shape !== v) { o.size = v === 'dot' ? 2.6 : 9; if (v === 'text' && !o.label) o.label = 'A'; } o[k] = v; } }
    const d = s ? null : def[tool === 'node' ? 'node' : tool === 'edge' || tool === 'line' ? 'edge' : 'path']; if (d && !(k === 'color' && !v && !d.fill)) { if (k === 'shape') d.size = v === 'dot' ? 2.6 : 9; d[k] = v; }
  }
  $('props').addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k || e.target.type === 'checkbox' || e.target.tagName === 'SELECT') return; setProp(k, e.target.value); refresh(false); });
  $('props').addEventListener('focusin', (e) => { if (e.target.tagName === 'TEXTAREA' && e.target.value === 'A') e.target.select(); });
  $('props').addEventListener('change', (e) => { const k = e.target.dataset.k; if (!k) return; if (e.target.type === 'checkbox') setProp(k, e.target.checked); else if (e.target.tagName === 'SELECT') setProp(k, e.target.value); else if (e.target.type === 'range') return; const to = e.relatedTarget; setTimeout(() => { if (!$('props').contains(document.activeElement) || e.target.tagName === 'SELECT' || e.target.type === 'checkbox') refresh(); }); });
  $('props').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { setProp(b.dataset.c, b.dataset.v); refresh(); } });
  $('props').addEventListener('keydown', (e) => { if (e.key === 'Escape' && /text/.test(e.target.type) || e.key === 'Enter' && e.target.type === 'text') { e.preventDefault(); e.stopPropagation(); e.target.blur(); svg.focus(); refresh(); } });

  /* ---------- commands ---------- */
  function setTool(t) { if (draft) finishCurve(false); tool = t; svg.dataset.tool = t; document.querySelectorAll('[data-tool]').forEach((b) => b.tagName === 'BUTTON' && b.setAttribute('aria-pressed', b.dataset.tool === t)); if (t !== 'select') sel.clear(); panel(); draw(); }
  function remove() { if (!sel.size) return; commit(); objs = objs.filter((o) => !sel.has(o.id) && !(o.type === 'edge' && (sel.has(o.a.node) || sel.has(o.b.node)))); sel.clear(); refresh(); }
  function insert(list, dx, dy) {
    const ids = new Map(), out = JSON.parse(JSON.stringify(list)); for (const o of out) { const n = newId(); ids.set(o.id, n); o.id = n; }
    for (const o of out) if (o.type === 'edge') for (const k of ['a', 'b']) if (o[k].node) { if (ids.has(o[k].node)) o[k].node = ids.get(o[k].node); else { const n = byId(o[k].node); o[k] = n ? { x: n.x, y: n.y } : { x: 0, y: 0 }; } }
    const gs = new Map(); for (const o of out) if (o.g) { if (!gs.has(o.g)) gs.set(o.g, 'g' + newId()); o.g = gs.get(o.g); }
    for (const o of out) shift(o, dx, dy); objs.push(...out); sel = new Set(out.map((o) => o.id));
  }
  const save = (name, data, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say(name + ' saved'); };
  function convertOld(list) { /* figures saved by version 1 */
    return list.map((s, i) => { const c = Object.entries(PALETTE).find(([, h]) => h.toLowerCase() === (s.color || '').toLowerCase()), base = { id: 'o' + (i + 1), color: c ? c[0] : s.color || 'black', w: (s.width || 2) / 2, dash: s.lineStyle || 'solid', ...(s.filled ? { fill: s.fillColor || s.color, opacity: 1 } : {}) };
      if (s.type === 'text') return { id: base.id, type: 'node', shape: 'text', size: 9, color: base.color, x: s.x, y: s.y, label: s.text };
      if (s.type === 'ellipse') return { ...base, type: 'ellipse', x: s.cx, y: s.cy, rx: s.rx, ry: s.ry };
      if (s.type === 'stroke') return { ...base, type: 'path', segs: s.segments, closed: s.closed, arrow: 'none' };
      if (s.type === 'polygon') return { ...base, type: 'path', segs: polygonSegs(s.points, s.closed), closed: s.closed, arrow: 'none' };
      return { ...base, type: 'edge', a: { x: s.p0[0], y: s.p0[1] }, b: { x: s.p1[0], y: s.p1[1] }, arrow: s.type === 'arrow' && s.headStyle !== 'none' ? 'end' : 'none', tip: s.headStyle === 'classical' ? 'to' : 'stealth', bend: s.bend ? Math.round(deg(Math.asin(Math.max(-0.9, Math.min(0.9, -s.bend / 2 / (dist(s.p0, s.p1) * 0.2936)))))) : 0 }; });
  }
  function cards(box, sets) {
    box.innerHTML = sets.map(([g, list], i) => `<h3>${g}</h3><div class="cards">${list.map(([n], j) => `<button data-t="${i},${j}"><svg aria-hidden="true"></svg>${n}</button>`).join('')}</div>`).join('');
    box.closest('dialog').showModal();
    box.querySelectorAll('[data-t]').forEach((b) => { const [i, j] = b.dataset.t.split(','), s = b.firstChild; s.innerHTML = `<g>${figureMarkup(sketch(sets[i][1][j][1]))}</g>`; const r = s.firstChild.getBBox(), m = 6; s.setAttribute('viewBox', `${r.x - m} ${r.y - m} ${r.width + 2 * m} ${r.height + 2 * m}`); });
  }
  const gallery = () => cards($('cards'), TEMPLATES), shapes = () => cards($('shapecards'), SHAPES);
  $('cards').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; const [i, j] = b.dataset.t.split(','), empty = !objs.length; commit(); setTool('select');
    let dx = 0, dy = 0; if (!empty) { const g = fig.getBBox(); dx = Math.round((g.x + g.width + 60) / 10) * 10; } insert(sketch(TEMPLATES[i][1][j][1]), dx, dy); $('gallery').close(); refresh(); fit(); });
  /* a shape goes to the middle of the view; a layout or a big shape shows the whole figure */
  $('shapecards').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; const [i, j] = b.dataset.t.split(',').map(Number), empty = !objs.length, l = sketch(SHAPES[i][1][j][1]); commit(); setTool('select');
    if (l.length > 1 && SHAPES[i][0] !== 'Layouts') { const g = 'g' + newId(); for (const o of l) o.g = g; }
    const v = svg.getBoundingClientRect(), get = (id) => l.find((o) => o.id === id), B = union(l.map((o) => boundsOf(o, get))), c = [(v.width / 2 - view.x) / view.k, (v.height / 2 - 20 - view.y) / view.k], r = (x) => Math.round(x / 10) * 10;
    insert(l, r(c[0] - (B[0] + B[2]) / 2), r(c[1] - (B[1] + B[3]) / 2)); $('shapes').close(); refresh(); if (empty || (B[2] - B[0]) * view.k > v.width - 60 || (B[3] - B[1]) * view.k > v.height - 80) fit(); });
  /* earlier states of the figure, the latest first */
  function history() {
    const now = snapNow(), all = undoS.concat([now]), l = all.map((x, i) => [x, i]).filter(([x, i]) => i === 0 || x !== all[i - 1]).reverse().slice(0, 40);
    $('steps').innerHTML = l.map(([, i]) => `<button data-step="${i}" ${i === all.length - 1 ? 'disabled' : ''}><svg aria-hidden="true"></svg>${i === all.length - 1 ? 'Now' : all.length - 1 - i + (all.length - 1 - i === 1 ? ' step back' : ' steps back')}</button>`).join('');
    $('history').showModal();
    $('steps').querySelectorAll('[data-step]').forEach((b) => { const s = b.firstChild, x = JSON.parse(all[+b.dataset.step]); if (!x.length) return; s.innerHTML = `<g>${figureMarkup(x)}</g>`; const r = s.firstChild.getBBox(), m = 6; s.setAttribute('viewBox', `${r.x - m} ${r.y - m} ${r.width + 2 * m} ${r.height + 2 * m}`); });
  }
  $('steps').addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (!b) return; const all = undoS.concat([snapNow()], redoS.slice().reverse()), k = +b.dataset.step, n = undoS.length - k;
    objs = JSON.parse(all[k]); undoS = all.slice(0, k); redoS = all.slice(k + 1).reverse(); sel.clear(); lastTag = ''; draft = null; $('history').close(); refresh(); fit(); say('Went back ' + n + (n === 1 ? ' step' : ' steps')); });
  const onCurves = (f, all) => { const s = (all ? objs : targets() || []).filter((o) => o.type === 'path' || (!all && o.type === 'ellipse')); if (!s.length) return say('There is no curve to correct'); commit(); let n = 0; for (const o of s) if (f(o) !== false) n++; refresh(); if (!n) say(all ? 'The curves are already smooth' : 'This drawing has no simple shape'); };
  const turnSel = (f, how) => { const s = targets(); if (!s) return; commit(); const b = union(s.map((o) => boundsOf(o, byId))), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; for (const o of s) transform(o, (p) => { const q = f([p[0] - c[0], p[1] - c[1]]); return [c[0] + q[0], c[1] + q[1]]; }, how); refresh(); };
  const line = (how) => { const s = targets(); if (!s) return; commit(); arrange(how, unitsOf(s, byId)); refresh(); };
  const DO = {
    undo: () => travel(undoS, redoS), redo: () => travel(redoS, undoS), delete: remove, gallery, closegallery: () => $('gallery').close(), shapes, closeshapes: () => $('shapes').close(), history, closehistory: () => $('history').close(),
    smooth: () => onCurves((o) => o.type === 'path' ? smoothPath(o, 3) : false), smoothall: () => onCurves((o) => o.g || (o.segs.length < 13 && o.segs.every(isLine)) ? false : smoothPath(o, 2), true), straighten: () => onCurves((o) => o.type === 'path' ? straightenPath(o) : false), perfect: () => onCurves(perfectShape), symmetry: () => onCurves(symmetrise),
    tidy() { if (!objs.length) return; commit(); tidy(objs); refresh(); say('Figure tidied'); },
    'al-left': () => line('left'), 'al-centre': () => line('centre'), 'al-right': () => line('right'), 'al-top': () => line('top'), 'al-middle': () => line('middle'), 'al-bottom': () => line('bottom'), 'al-hspace': () => line('hspace'), 'al-vspace': () => line('vspace'),
    fliph: () => turnSel(([x, y]) => [-x, y], { sx: -1 }), flipv: () => turnSel(([x, y]) => [x, -y], { sy: -1 }), left90: () => turnSel(([x, y]) => [y, -x], { turn: 90 }), right90: () => turnSel(([x, y]) => [-y, x], { turn: -90 }),
    group() { const s = targets(); if (!s || s.length < 2) return; commit(); const g = 'g' + newId(); for (const o of s) o.g = g; refresh(); }, ungroup() { const s = targets(); if (!s) return; commit(); for (const o of s) delete o.g; refresh(); },
    style() { painter = JSON.parse(JSON.stringify(targets()[0])); svg.classList.add('paint'); say('Click the object that takes this style'); }, help: () => $('help').showModal(), closehelp: () => $('help').close(),
    new() { if (!objs.length) return; commit(); objs = []; sel.clear(); refresh(); fit(); say('New figure. Undo brings the previous one back.'); },
    open: () => $('file').click(), save: () => save('figure.json', JSON.stringify({ version: 2, objects: objs }), 'application/json'),
    copy: () => navigator.clipboard.writeText($('code').value).then(() => say('Code copied'), () => { $('code').select(); say('Press Ctrl/Cmd C to copy'); }),
    tex: () => save('figure.tex', toTikz(objs, true), 'text/plain'), svg: () => objs.length && save('figure.svg', toSvg(objs).text, 'image/svg+xml'), png: () => objs.length && toPng(objs).then((b) => save('figure.png', b), () => say('The PNG could not be made')),
    zoomin: () => zoomAt(1.25), zoomout: () => zoomAt(0.8), fit, duplicate() { const s = targets(); if (s) { commit(); insert(s, 20, 20); refresh(); } },
    reverse() { const o = targets()[0]; commit(); [o.a, o.b] = [o.b, o.a]; o.bend = -(o.bend || 0); if (o.side !== 'on' && o.label) o.side = o.side === 'right' ? 'left' : 'right'; refresh(); },
    front() { commit(); const s = targets(); objs = objs.filter((o) => !sel.has(o.id)).concat(s); refresh(); }, back() { commit(); const s = targets(); objs = s.concat(objs.filter((o) => !sel.has(o.id))); refresh(); },
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) DO[b.dataset.do](); const t = e.target.closest('button[data-tool]'); if (t) setTool(t.dataset.tool); });
  document.querySelectorAll('[name=full]').forEach((r) => r.addEventListener('change', code));
  $('file').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(await f.text()), list = d.objects || (d.shapes && convertOld(d.shapes)); if (!Array.isArray(list)) throw 0; commit(); objs = list; sel.clear(); refresh(); fit(); } catch (x) { say('This file is not a figure'); } });
  addEventListener('keydown', (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox' || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) { const f = { z: () => e.shiftKey ? DO.redo() : DO.undo(), y: DO.redo, d: DO.duplicate, g: () => e.shiftKey ? DO.ungroup() : DO.group(), a: () => { setTool('select'); sel = new Set(objs.map((o) => o.id)); panel(); draw(); }, c: () => { clip = JSON.parse(JSON.stringify(targets() || [])); if (clip.length) say('Copied'); }, v: () => { if (clip.length) { commit(); insert(clip, 20, 20); clip = JSON.parse(JSON.stringify(targets())); refresh(); } } }[k]; if (f) { e.preventDefault(); f(); } return; }
    if (e.key === ' ') { if (document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); space = true; svg.classList.add('pan'); } }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); if (draft) { draft.pts.pop(); if (!draft.pts.length) draft = null; draw(); } else remove(); }
    else if (e.key === 'Enter') { if (draft) finishCurve(false); else if (sel.size === 1 && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); focusLabel(); } }
    else if (e.key === 'Escape') { if (painter) { painter = null; svg.classList.remove('paint'); } else if (draft) { draft = null; draw(); } else if (tool !== 'select') setTool('select'); else { sel.clear(); panel(); draw(); } }
    else if (/^Arrow/.test(e.key) && sel.size) { e.preventDefault(); commit('nudge'); const s = e.shiftKey ? 20 : 2, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; for (const o of targets()) shift(o, ...d); refresh(false); }
    else { const t = TOOLS.find((x) => x[2] === k); if (t) setTool(t[0]); }
  });
  addEventListener('keyup', (e) => { if (e.key === ' ') { space = false; svg.classList.remove('pan'); } });
  window.mathJaxReady = () => { mathReady = true; labelCache.clear(); refresh(false); fit(); };
  new ResizeObserver(() => applyView()).observe(svg);
  try { objs = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { objs = []; }
  try { [undoS, redoS] = JSON.parse(localStorage.getItem(KEY + '.steps')) || [[], []]; } catch (e) { undoS = []; redoS = []; }
  setTool('select'); refresh(); fit();
  if (document.fonts) document.fonts.ready.then(() => { if (!mathReady) { labelCache.clear(); refresh(false); } });
  window.vts = { get objects() { return objs; }, load(l) { commit(); objs = l; sel.clear(); refresh(); fit(); } };
})();
