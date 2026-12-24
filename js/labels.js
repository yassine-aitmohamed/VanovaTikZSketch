/* labels.js: labels are LaTeX. They are drawn with MathJax, whose metrics are those of Computer Modern,
 * so a label takes the same room on the canvas as in the compiled figure. */
const FONT_PT = { footnotesize: 8, small: 9, normal: 10, large: 12, Large: 14.4, LARGE: 17.28, huge: 20.74, Huge: 24.88 };
const TEXT_STYLE = { bf: ['\\textbf', '\\bfseries'], it: ['\\textit', '\\itshape'], sf: ['\\textsf', '\\sffamily'], tt: ['\\texttt', '\\ttfamily'] };
const labelCache = new Map();
let mathReady = false;
/* everything that changes the look of a label, as one key: size|style|kind|alignment */
const fontKey = (o) => [o.font || 'normal', o.style || '', o.kind || '', o.align || ''].join('|');
const isPlainText = (s, kind) => kind === 'text' || (kind !== 'math' && !/[$\\^_{}=<>]/.test(s) && (/[A-Za-zÀ-ÿ]{4,}/.test(s) || /[A-Za-zÀ-ÿ]{2,}\s+[A-Za-zÀ-ÿ]/.test(s)));
/* one line as typed -> LaTeX source */
function labelLine(s, kind) {
  s = s.trim();
  if (s.includes('$')) return s;
  return isPlainText(s, kind) ? s.replace(/([&%#_])/g, '\\$1') : s ? `$${s}$` : '';
}
const labelSource = (s, kind) => s.trim().split('\n').map((l) => labelLine(l, kind)).join(' \\\\ ');
function typeset(raw, style = '', kind = '') {
  const key = raw + '\u0001' + style + kind;
  if (labelCache.has(key)) return labelCache.get(key);
  let r = null;
  if (mathReady) {
    const src = labelLine(raw, kind), math = /^\$[^$]*\$$/.test(src);
    const node = MathJax.tex2svg(math ? src.slice(1, -1) : `${(TEXT_STYLE[style] || ['\\text'])[0]}{${src}}`, { display: false });
    const svg = node.querySelector('svg'), v = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    r = { w: v[2] / 1000, h: v[3] / 1000, up: -v[1] / 1000, view: v.join(' '), inner: svg.innerHTML, error: !!node.querySelector('[data-mjx-error]') };
  } else {
    const t = latexToDisplay(raw.replace(/\$/g, '')), c = typeset.ctx || (typeset.ctx = document.createElement('canvas').getContext('2d'));
    c.font = `${style === 'it' ? 'italic ' : ''}${style === 'bf' ? 'bold ' : ''}100px ${style === 'sf' ? 'sans-serif' : style === 'tt' ? 'monospace' : '"Alegreya", serif'}`;
    r = { w: c.measureText(t).width / 100, h: 0.7, up: 0.7, text: t };
  }
  labelCache.set(key, r);
  return r;
}
function measure(raw, font) {
  const [size, style, kind] = (font || 'normal').split('|'), em = FONT_PT[size || 'normal'] * PT, rows = raw.trim().split('\n').map((l) => typeset(l, style, kind));
  if (rows.length < 2) return { w: rows[0].w * em, h: rows[0].h * em, em, m: rows[0], rows };
  return { w: Math.max(...rows.map((r) => r.w)) * em, h: ((rows.length - 1) * 1.2 + rows[0].up + rows[rows.length - 1].h - rows[rows.length - 1].up) * em, em, m: rows[0], rows };
}
const escapeXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function labelMarkup(raw, cx, cy, color, font) {
  const { w, h, em, rows } = measure(raw, font), [, style, kind, align] = (font || 'normal').split('|'), n = rows.length;
  return rows.map((m, i) => {
    const rw = m.w * em, rh = m.h * em, x = align === 'left' ? cx - w / 2 : align === 'right' ? cx + w / 2 - rw : cx - rw / 2;
    const y = n < 2 ? cy - rh / 2 : cy - h / 2 + (rows[0].up + 1.2 * i - m.up) * em;
    if (m.text !== undefined) return `<text x="${x}" y="${y + m.up * em}" font-family="${style === 'sf' ? 'sans-serif' : style === 'tt' ? 'monospace' : 'Alegreya, serif'}" font-weight="${style === 'bf' ? 700 : 400}" font-style="${style === 'it' || !isPlainText(raw, kind) ? 'italic' : 'normal'}" font-size="${em}" fill="${color}">${escapeXml(m.text)}</text>`;
    return `<svg x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${rw.toFixed(2)}" height="${rh.toFixed(2)}" viewBox="${m.view}" overflow="visible" style="color:${color}">${m.inner}</svg>`;
  }).join('');
}
/* centre of a label placed at a point on a given side, as TikZ places "above", "left"... */
function placeLabel(p, side, raw, font, sep = 3.333) {
  const { w, h } = measure(raw, font), a = anchorAngle(side), s = sep * PT;
  const sx = Math.sign(Math.round(Math.cos(rad(a)) * 10)), sy = -Math.sign(Math.round(Math.sin(rad(a)) * 10));
  return [p[0] + sx * (w / 2 + s), p[1] + sy * (h / 2 + s)];
}
