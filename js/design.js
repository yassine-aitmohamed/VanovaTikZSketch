/* design.js: shapes, frames, ornaments, layouts and colour themes. Coordinates in cm, y pointing up. */
const ngon = (n, r, a = 90, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((a + i * 360 / n) * Math.PI / 180), y + r * Math.sin((a + i * 360 / n) * Math.PI / 180)]);
const starPts = (n, r, q, a = 90, x = 0, y = 0) => Array.from({ length: 2 * n }, (_, i) => { const t = (a + i * 180 / n) * Math.PI / 180, s = i % 2 ? q : r; return [x + s * Math.cos(t), y + s * Math.sin(t)]; });
const mirror = (s, sx, sy) => s.map((g) => g.map(([x, y]) => [x * sx, y * sy]));
const FILL = { color: 'royal', fill: 'sky', opacity: 0.25 }, SOLID = { color: '', opacity: 1 };
const box = (f, x, y, w, h, o = {}) => f.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true, o);
/* a flourish going to the right from the origin */
const FLOURISH = [[[0, 0], [0.6, 0.42], [1.5, 0.4], [2.1, 0]], [[2.1, 0], [2.45, -0.24], [2.95, -0.16], [2.95, 0.12]], [[2.95, 0.12], [2.95, 0.34], [2.6, 0.36], [2.58, 0.14]]];
const SPRIG = [[[0.7, 0.24], [0.9, 0.55], [1.25, 0.66], [1.5, 0.58]], [[1.5, 0.58], [1.4, 0.36], [1.05, 0.26], [0.7, 0.24]]];
const leafAt = (f, x, y, a, l, w, o) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), P = ([u, v]) => [x + u * c - v * s, y + u * s + v * c]; f.bez([[[0, 0], [l * 0.3, w], [l * 0.7, w], [l, 0]].map(P), [[l, 0], [l * 0.7, -w], [l * 0.3, -w], [0, 0]].map(P)], { closed: true, ...o }); };
const corner = (f, x, y, sx, sy, o) => { const M = (s) => mirror(s, sx, sy).map((g) => g.map(([u, v]) => [u + x, v + y]));
  f.bez(M([[[0, -1.3], [0, -0.45], [0.45, 0], [1.3, 0]]]), o); f.bez(M([[[0.18, -0.95], [0.1, -0.35], [0.35, -0.1], [0.95, -0.18]], [[0.95, -0.18], [1.2, -0.22], [1.18, -0.5], [0.95, -0.46]]]), o); f.bez(M([[[0.18, -0.95], [0.22, -1.2], [0.5, -1.18], [0.46, -0.95]]]), o); f.dot(x + sx * 0.2, y - sy * 0.2, { color: o.color, size: 1.6 }); };

const SHAPES = [
  ['Shapes', [
    ['Rounded box', (f) => box(f, 0, 0, 3, 1.8, { ...FILL, round: 8 })],
    ['Triangle', (f) => f.poly(ngon(3, 1.2), true, FILL)],
    ['Diamond', (f) => f.poly([[0, 1.2], [0.9, 0], [0, -1.2], [-0.9, 0]], true, FILL)],
    ['Pentagon', (f) => f.poly(ngon(5, 1.2), true, FILL)],
    ['Hexagon', (f) => f.poly(ngon(6, 1.2, 0), true, FILL)],
    ['Octagon', (f) => f.poly(ngon(8, 1.2, 22.5), true, FILL)],
    ['Parallelogram', (f) => f.poly([[0.6, 0], [3.4, 0], [2.8, -1.5], [0, -1.5]], true, FILL)],
    ['Trapezium', (f) => f.poly([[0.6, 0], [2.4, 0], [3, -1.5], [0, -1.5]], true, FILL)],
    ['Star', (f) => f.poly(starPts(5, 1.3, 0.5), true, { ...FILL, color: 'orange', fill: 'orange' })],
    ['Six-point star', (f) => f.poly(starPts(6, 1.3, 0.75), true, { ...FILL, color: 'orange', fill: 'orange' })],
    ['Burst', (f) => f.poly(starPts(16, 1.4, 1.1), true, { ...FILL, color: 'orange', fill: 'orange' })],
    ['Block arrow', (f) => f.poly([[0, 0.4], [1.8, 0.4], [1.8, 0.9], [3, 0], [1.8, -0.9], [1.8, -0.4], [0, -0.4]], true, FILL)],
    ['Two-way arrow', (f) => f.poly([[0, 0], [0.9, 0.8], [0.9, 0.35], [2.5, 0.35], [2.5, 0.8], [3.4, 0], [2.5, -0.8], [2.5, -0.35], [0.9, -0.35], [0.9, -0.8]], true, FILL)],
    ['Step', (f) => f.poly([[0, 0.7], [2.4, 0.7], [3, 0], [2.4, -0.7], [0, -0.7], [0.6, 0]], true, FILL)],
    ['Cross', (f) => f.poly([[-0.4, 1.2], [0.4, 1.2], [0.4, 0.4], [1.2, 0.4], [1.2, -0.4], [0.4, -0.4], [0.4, -1.2], [-0.4, -1.2], [-0.4, -0.4], [-1.2, -0.4], [-1.2, 0.4], [-0.4, 0.4]], true, FILL)],
    ['Heart', (f) => f.bez([[[0, -1.1], [-0.5, -0.6], [-1.35, -0.1], [-1.35, 0.5]], [[-1.35, 0.5], [-1.35, 1.25], [-0.3, 1.3], [0, 0.55]], [[0, 0.55], [0.3, 1.3], [1.35, 1.25], [1.35, 0.5]], [[1.35, 0.5], [1.35, -0.1], [0.5, -0.6], [0, -1.1]]], { closed: true, ...FILL, color: 'garnet', fill: 'garnet' })],
    ['Drop', (f) => f.bez([[[0, 1.4], [0.2, 0.8], [0.9, 0.2], [0.9, -0.4]], [[0.9, -0.4], [0.9, -1.6], [-0.9, -1.6], [-0.9, -0.4]], [[-0.9, -0.4], [-0.9, 0.2], [-0.2, 0.8], [0, 1.4]]], { closed: true, ...FILL })],
    ['Crescent', (f) => f.bez([[[0.5, 1.2], [-1.4, 1.5], [-1.4, -1.5], [0.5, -1.2]], [[0.5, -1.2], [-0.5, -0.7], [-0.5, 0.7], [0.5, 1.2]]], { closed: true, ...FILL, color: 'gold', fill: 'gold' })],
    ['Cloud', (f) => f.bez([[[-1.2, -0.6], [-2.1, -0.6], [-2.1, 0.5], [-1.3, 0.45]], [[-1.3, 0.45], [-1.3, 1.25], [-0.2, 1.35], [0, 0.75]], [[0, 0.75], [0.4, 1.2], [1.3, 0.95], [1.15, 0.35]], [[1.15, 0.35], [1.95, 0.3], [1.9, -0.6], [1.1, -0.6]], [[1.1, -0.6], [0.4, -0.6], [-0.5, -0.6], [-1.2, -0.6]]], { closed: true, ...FILL })],
    ['Speech bubble', (f) => { const K = 0.18; f.bez([[[0.4, 0], [1, 0], [2.4, 0], [3, 0]], [[3, 0], [3 + 0.4 - K, 0], [3.4, -K], [3.4, -0.4]], [[3.4, -0.4], [3.4, -0.7], [3.4, -1], [3.4, -1.3]], [[3.4, -1.3], [3.4, -1.7 + K], [3.4 - K, -1.7], [3, -1.7]], [[3, -1.7], [2.5, -1.7], [1.9, -1.7], [1.5, -1.7]], [[1.5, -1.7], [1.2, -1.95], [0.9, -2.25], [0.6, -2.4]], [[0.6, -2.4], [0.8, -2.15], [0.85, -1.95], [0.8, -1.7]], [[0.8, -1.7], [0.65, -1.7], [0.55, -1.7], [0.4, -1.7]], [[0.4, -1.7], [K, -1.7], [0, -1.7 + K], [0, -1.3]], [[0, -1.3], [0, -1], [0, -0.7], [0, -0.4]], [[0, -0.4], [0, -K], [K, 0], [0.4, 0]]], { closed: true, ...FILL }); }],
    ['Cylinder', (f) => { f.bez([[[-1, 1], [-1, 1.45], [1, 1.45], [1, 1]], [[1, 1], [1, 0.3], [1, -0.3], [1, -1]], [[1, -1], [1, -1.45], [-1, -1.45], [-1, -1]], [[-1, -1], [-1, -0.3], [-1, 0.3], [-1, 1]]], { closed: true, ...FILL }); f.half(0, 1, 1, 0.34, false, { color: 'royal' }); }],
    ['Cube', (f) => { box(f, 0, 0, 1.8, 1.8, FILL); f.poly([[0, 1.8], [0.7, 2.4], [2.5, 2.4], [1.8, 1.8]], true, { ...FILL, opacity: 0.12 }); f.poly([[1.8, 0], [2.5, 0.6], [2.5, 2.4], [1.8, 1.8]], true, { ...FILL, opacity: 0.45 }); }],
    ['Gear', (f) => { const p = []; for (let i = 0; i < 10; i++) for (const [d, r] of [[-11, 1], [-7, 1.3], [7, 1.3], [11, 1]]) { const t = (i * 36 + d) * Math.PI / 180; p.push([r * Math.cos(t), r * Math.sin(t)]); } f.poly(p, true, { color: 'gray', fill: 'gray', opacity: 0.25 }); f.ell(0, 0, 0.42, 0.42, { color: 'gray', fill: 'white', opacity: 1 }); }],
    ['Leaf', (f) => { leafAt(f, 0, 0, 40, 2.4, 0.95, { color: 'green', fill: 'green', opacity: 0.25 }); f.curve([[-0.35, -0.35], [0.6, 0.45], [1.6, 1.32]], false, { color: 'green' }); }],
    ['Brace', (f) => f.edge([0, 0], [4, 0], { arrow: 'none', deco: 'brace', label: 'n', side: 'left' })],
    ['Wavy arrow', (f) => f.edge([0, 0], [3, 0], { deco: 'wave', tip: 'to' })],
  ]],
  ['Frames and titles', [
    ['Double frame', (f) => { box(f, 0, 0, 7, 4.4, { color: 'royal', w: 1.6 }); box(f, 0.15, 0.15, 6.7, 4.1, { color: 'royal', w: 0.5 }); }],
    ['Ornate frame', (f) => { const o = { color: 'garnet', w: 0.9 }; corner(f, 0, 4.6, 1, 1, o); corner(f, 7.4, 4.6, -1, 1, o); corner(f, 0, 0, 1, -1, o); corner(f, 7.4, 0, -1, -1, o); for (const [a, b] of [[[1.3, 4.6], [6.1, 4.6]], [[1.3, 0], [6.1, 0]], [[0, 1.3], [0, 3.3]], [[7.4, 1.3], [7.4, 3.3]]]) f.poly([a, b], false, o); }],
    ['Notched frame', (f) => { const g = (d, w) => f.poly([[0.6 + d * 0.4, d], [7 - 0.6 - d * 0.4, d], [7 - 0.6 - d * 0.4, 0.6 + d * 0.4], [7 - d, 0.6 + d * 0.4], [7 - d, 4 - 0.6 - d * 0.4], [6.4 - d * 0.4, 3.4 - d * 0.4], [6.4 - d * 0.4, 4 - d], [0.6 + d * 0.4, 4 - d], [0.6 + d * 0.4, 3.4 - d * 0.4], [d, 3.4 - d * 0.4], [d, 0.6 + d * 0.4], [0.6 + d * 0.4, 0.6 + d * 0.4]], true, { color: 'gold', w }); g(0, 1.4); g(0.16, 0.5); }],
    ['Ribbon', (f) => { const d = { color: '', opacity: 1, fill: 'royal' }; f.poly([[-0.9, -0.3], [0.5, -0.3], [0.5, 0.7], [-0.9, 0.7], [-0.45, 0.2]], true, { ...d, fill: 'sky' }); f.poly([[6.9, -0.3], [5.5, -0.3], [5.5, 0.7], [6.9, 0.7], [6.45, 0.2]], true, { ...d, fill: 'sky' }); f.poly([[0, 0], [0.5, 0], [0.5, -0.3]], true, { ...d, fill: 'black', opacity: 0.55 }); f.poly([[6, 0], [5.5, 0], [5.5, -0.3]], true, { ...d, fill: 'black', opacity: 0.55 }); box(f, 0, 0, 6, 1, d); f.text(3, 0.5, 'Your title', { color: 'white', font: 'Large', style: 'bf', kind: 'text' }); }],
    ['Title with rules', (f) => { f.text(3, 0, 'Your title', { font: 'LARGE', style: 'bf', kind: 'text' }); for (const s of [-1, 1]) f.poly([[3 + s * 2.1, 0], [3 + s * 3.8, 0]], false, { color: 'orange', w: 1.2 }); }],
    ['Arched text', (f) => f.bez([[[0, 0], [1.4, 1.7], [4.6, 1.7], [6, 0]]], { color: '', along: 'Text on a curve', font: 'LARGE', style: 'bf', textColor: 'royal' })],
    ['Label tag', (f) => { f.poly([[0, 0.5], [0.6, 1], [3.6, 1], [3.6, 0], [0.6, 0]], true, { color: 'orange', fill: 'orange', opacity: 0.2, w: 1 }); f.ell(0.65, 0.5, 0.11, 0.11, { color: 'orange', fill: 'white', opacity: 1 }); f.text(2.2, 0.5, 'label', { color: 'black', kind: 'text' }); }],
  ]],
  ['Ornaments', [
    ['Flourish', (f) => { const o = { color: 'garnet', w: 1.1 }; for (const s of [1, -1]) { f.bez(mirror(FLOURISH, s, 1).map((g) => g.map(([x, y]) => [x + s * 0.35, y])), o); f.bez(mirror(SPRIG, s, 1).map((g) => g.map(([x, y]) => [x + s * 0.35, y])), { ...o, closed: true, fill: 'garnet', opacity: 0.8 }); } f.poly([[0, 0.2], [0.14, 0], [0, -0.2], [-0.14, 0]], true, { color: 'garnet', fill: 'garnet', opacity: 1 }); }],
    ['Divider', (f) => { for (const s of [1, -1]) f.poly([[s * 0.35, 0], [s * 3, 0]], false, { color: 'gray' }); f.poly([[0, 0.2], [0.2, 0], [0, -0.2], [-0.2, 0]], true, { color: 'orange', fill: 'orange', opacity: 1 }); }],
    ['Dotted divider', (f) => { for (let i = -6; i <= 6; i++) f.dot(i * 0.45, 0, { color: i % 2 ? 'sky' : 'royal', size: i % 2 ? 1.6 : 2.6 }); }],
    ['Waves', (f) => { for (let k = 0; k < 3; k++) { const p = []; for (let i = 0; i <= 32; i++) p.push([i * 0.2, 0.2 * Math.sin(i * Math.PI / 4) - k * 0.36]); f.curve(p, false, { color: ['royal', 'sky', 'teal'][k], w: 1.2 }); } }],
    ['Laurel', (f) => { for (const s of [1, -1]) { const p = []; for (let i = 0; i <= 8; i++) { const t = (-90 + s * (18 + i * 15.5)) * Math.PI / 180; p.push([1.9 * Math.cos(t), 1.9 * Math.sin(t)]); } f.curve(p, false, { color: 'green' }); p.slice(0, 8).forEach(([x, y], i) => { const a = -90 + s * (18 + i * 15.5) + s * 90; leafAt(f, x, y, a - s * 38, 0.72, 0.17, { color: 'green', fill: 'green', opacity: 0.55, w: 0.5 }); leafAt(f, x, y, a + s * 38, 0.72, 0.17, { color: 'green', fill: 'green', opacity: 0.55, w: 0.5 }); }); } }],
    ['Branch', (f) => { f.curve([[0, 0], [1.4, 0.35], [2.8, 0.4], [4.2, 0.2]], false, { color: 'brown', w: 1.1 }); [[0.7, 0.2], [1.5, 0.36], [2.3, 0.42], [3.1, 0.38]].forEach(([x, y]) => { leafAt(f, x, y, 52, 0.95, 0.24, { color: 'orange', fill: 'orange', opacity: 0.6, w: 0.6 }); leafAt(f, x, y, -38, 0.95, 0.24, { color: 'gold', fill: 'gold', opacity: 0.6, w: 0.6 }); }); leafAt(f, 4.2, 0.2, -10, 0.95, 0.24, { color: 'garnet', fill: 'garnet', opacity: 0.6, w: 0.6 }); }],
    ['Spiral', (f) => { const p = []; for (let i = 0; i <= 40; i++) { const t = i * Math.PI / 8, r = 0.08 * t; p.push([r * Math.cos(t), r * Math.sin(t)]); } f.curve(p, false, { color: 'royal', w: 1.1 }); }],
    ['Snowflake', (f) => { for (let k = 0; k < 6; k++) { const R = (x, y) => { const t = k * Math.PI / 3; return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]; }; f.poly([R(0, 0), R(1.6, 0)], false, { color: 'sky', w: 1.3 }); for (const x of [0.65, 1.1]) { const l = x === 0.65 ? 0.5 : 0.36; f.poly([R(x + l * 0.6, l), R(x, 0), R(x + l * 0.6, -l)], false, { color: 'sky', w: 1.3 }); } } }],
    ['Rosette', (f) => { for (let k = 0; k < 12; k++) f.ell(0.75 * Math.cos(k * Math.PI / 6), 0.75 * Math.sin(k * Math.PI / 6), 0.75, 0.75, { color: k % 2 ? 'royal' : 'orange', w: 0.6 }); }],
    ['Petals', (f) => { for (let k = 0; k < 8; k++) { const t = k * 45, a = t * Math.PI / 180; leafAt(f, 0.25 * Math.cos(a), 0.25 * Math.sin(a), t, 1.35, 0.36, { color: 'garnet', fill: k % 2 ? 'garnet' : 'orange', opacity: 0.45, w: 0.7 }); } f.ell(0, 0, 0.22, 0.22, { color: 'gold', fill: 'gold', opacity: 1 }); }],
  ]],
  ['Tiles', [
    ['Eight-point star', (f) => { f.poly(starPts(8, 1.5, 1.1481, 90), true, { color: 'royal', fill: 'sky', opacity: 0.35, w: 1 }); f.poly(starPts(8, 0.95, 0.7271, 90), true, { color: 'orange', fill: 'white', opacity: 1, w: 1 }); }],
    ['Stars and crosses', (f) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) f.poly(starPts(8, 1, 0.76537, 0, 2 * i, 2 * j), true, { color: 'white', fill: (i + j) % 2 ? 'royal' : 'teal', opacity: 1, w: 1.2 }); }],
    ['Hexagon tiles', (f) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) f.poly(ngon(6, 0.7, 90, i * 1.2124 + (j % 2) * 0.6062, j * 1.05), true, { color: 'white', fill: ['royal', 'sky', 'orange'][(i + 2 * j + (j > 1 ? 2 : 0)) % 3], opacity: 0.85, w: 1.4 }); }],
    ['Triangle tiles', (f) => { const h = Math.sqrt(3) / 2; for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) { const x = i * 0.5, y = j * h, up = (i + j) % 2 === 0; f.poly(up ? [[x, y], [x + 1, y], [x + 0.5, y + h]] : [[x, y + h], [x + 1, y + h], [x + 0.5, y]], true, { color: 'white', fill: ['royal', 'sky', 'teal', 'gold'][(i * 2 + j * 3) % 4], opacity: 0.8, w: 1 }); } }],
    ['Checkerboard', (f) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) box(f, i * 0.7, j * 0.7, 0.7, 0.7, { color: '', fill: (i + j) % 2 ? 'royal' : 'sky', opacity: (i + j) % 2 ? 0.85 : 0.25 }); }],
  ]],
  ['Layouts', [
    ['Flowchart', (f) => { const b = { shape: 'box', size: 16, color: 'royal', fill: 'sky', opacity: 0.18, textColor: 'black', kind: 'text' }, a = f.text(0, 0, 'Start', b), c = f.text(0, -1.9, 'Compute', b), e = f.text(4, -3.9, 'Correct', b), g = f.text(0, -5.8, 'Result', { ...b, color: 'orange', fill: 'orange' }); f.poly([[0, -3.1], [1.35, -3.9], [0, -4.7], [-1.35, -3.9]], true, { color: 'garnet', fill: 'garnet', opacity: 0.14 }); f.text(0, -3.9, 'Good?', { kind: 'text' }); f.edge(a, c); f.edge(c, [0, -3.1]); f.edge([1.35, -3.9], e, { label: 'no', side: 'left' }); f.edge([0, -4.7], g, { label: 'yes', side: 'left' }); f.edge(e, c, { bend: -30 }); }],
    ['Timeline', (f) => { f.edge([-0.5, 0], [9.5, 0], { color: 'gray', w: 1.4 }); [['2024', 'Start'], ['2025', 'First paper'], ['2026', 'Second paper'], ['2027', 'Thesis']].forEach(([y, t], i) => { const c = ['royal', 'sky', 'orange', 'garnet'][i], x = 0.6 + i * 2.6; f.dot(x, 0, { color: c, size: 4 }); f.text(x, i % 2 ? -0.6 : 0.6, y, { color: c, style: 'bf', kind: 'text' }); f.text(x, i % 2 ? -1.15 : 1.15, t, { kind: 'text' }); }); }],
    ['Mind map', (f) => { const c = f.text(0, 0, 'Main\nidea', { shape: 'circle', size: 26, color: 'royal', fill: 'royal', opacity: 1, textColor: 'white', style: 'bf', kind: 'text' }); [['Question', 2.9, 1.5, 'sky'], ['Example', 2.9, -1.5, 'orange'], ['Method', -2.9, 1.5, 'garnet'], ['Result', -2.9, -1.5, 'green']].forEach(([t, x, y, k]) => { const n = f.text(x, y, t, { shape: 'box', size: 14, color: k, fill: k, opacity: 0.15, textColor: 'black', kind: 'text' }); f.edge(c, n, { color: k, arrow: 'none', w: 1.6, bend: x * y > 0 ? 14 : -14 }); }); }],
    ['Theorem box', (f) => { box(f, 0, 0, 9, 2.7, { color: 'royal', fill: 'sky', opacity: 0.1, round: 6, w: 1 }); box(f, 0.45, 2.38, 2.6, 0.64, { color: '', fill: 'royal', opacity: 1, round: 4 }); f.text(1.75, 2.7, 'Theorem', { color: 'white', style: 'bf', kind: 'text' }); f.text(4.5, 1.25, 'Every symplectic leaf of a Poisson\nmanifold is an immersed submanifold.', { kind: 'text', style: 'it', align: 'left' }); }],
    ['Poster title', (f) => { box(f, 0, 0, 12, 7.2, { color: '', fill: 'royal', fill2: 'sky', fillKind: 'down', opacity: 1 }); for (let k = 0; k < 5; k++) f.ell(10.2, 1.4, 0.7 + k * 0.45, 0.7 + k * 0.45, { color: 'white', w: 0.6 }); f.text(6, 5.2, 'Title of the poster', { color: 'white', font: 'Huge', style: 'bf', kind: 'text' }); f.text(6, 4.1, 'A short line that explains the topic', { color: 'white', font: 'large', kind: 'text' }); f.poly([[4.6, 3.4], [7.4, 3.4]], false, { color: 'gold', w: 2 }); f.text(2.6, 0.8, 'Place, date', { color: 'white', kind: 'text' }); }],
    ['Invitation', (f) => { const o = { color: 'garnet', w: 0.9 }; box(f, 0, 0, 8, 5.6, { color: '', fill: 'gold', opacity: 0.1 }); for (const [x, y, a, b] of [[0.3, 5.3, 1, 1], [7.7, 5.3, -1, 1], [0.3, 0.3, 1, -1], [7.7, 0.3, -1, -1]]) corner(f, x, y, a, b, o); f.text(4, 4.1, 'Invitation', { color: 'garnet', font: 'huge', style: 'it', kind: 'text' }); f.poly([[3, 3.45], [5, 3.45]], false, { color: 'gold', w: 1 }); f.text(4, 2.45, 'Seminar of geometry\nMonday at 10 a.m.', { font: 'large', kind: 'text' }); f.text(4, 1.15, 'Everyone is welcome', { style: 'it', kind: 'text' }); }],
    ['Four steps', (f) => { ['Read', 'Try', 'Prove', 'Write'].forEach((t, i) => { const x = i * 2.75, c = ['royal', 'sky', 'orange', 'garnet'][i]; f.poly([[x, 0.7], [x + 2.4, 0.7], [x + 3, 0], [x + 2.4, -0.7], [x, -0.7], [x + 0.6, 0]], true, { color: '', fill: c, opacity: 1 }); f.text(x + 1.55, 0, t, { color: 'white', style: 'bf', kind: 'text' }); }); }],
  ]],
];

/* a theme gives a colour to each name of the palette */
const THEMES = {
  Original: {}, Ink: { royal: '#1C2B4A', sky: '#5B6F8F', orange: '#8C2F39', garnet: '#4A1D2B', green: '#33473B', teal: '#3C5A64', purple: '#40385C', gold: '#A98B4C' },
  Autumn: { royal: '#8A3B12', sky: '#D98E3A', orange: '#C4511D', garnet: '#7D1F2B', green: '#6B7A2E', teal: '#4E6E58', purple: '#6D3B52', gold: '#E0B040' },
  Winter: { royal: '#24476B', sky: '#8DB8D8', orange: '#5E8FA8', garnet: '#3E5C8A', green: '#4F7F83', teal: '#6FA7B5', purple: '#6A6FA5', gold: '#B9C4CF' },
  Forest: { royal: '#1F5A44', sky: '#7DAE7A', orange: '#B7791F', garnet: '#7A3E22', green: '#2E6B3A', teal: '#3E8578', purple: '#5B5A3C', gold: '#C9A640' },
  Pastel: { royal: '#5B7DB8', sky: '#A9CBE8', orange: '#F0AE7A', garnet: '#D08BA2', green: '#8FBF9F', teal: '#86C5C1', purple: '#AC9BD0', gold: '#EBCF86' },
  Greys: { royal: '#333333', sky: '#999999', orange: '#666666', garnet: '#222222', green: '#555555', teal: '#777777', purple: '#444444', gold: '#AAAAAA' },
};
function recolour(objs, theme) {
  const back = new Map(); for (const t of Object.values(THEMES)) for (const [n, h] of Object.entries(t)) back.set(h, n);
  const T = THEMES[theme] || {}, f = (c) => { const n = PALETTE[c] ? c : back.get(c); return n ? T[n] || n : c; };
  for (const o of objs) for (const k of ['color', 'fill', 'fill2', 'textColor']) if (o[k]) o[k] = f(o[k]);
}
