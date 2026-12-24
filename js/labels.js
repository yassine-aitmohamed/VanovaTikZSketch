/* labels.js: labels are LaTeX. They are drawn with MathJax, whose metrics are those of Computer Modern,
 * so a label takes the same room on the canvas as in the compiled figure. */
const FONT_PT = { small: 9, normal: 10, large: 12, Large: 14.4 };
const labelCache = new Map();
let mathReady = false;
const isPlainText = (s) => !/[$\\^_{}=<>]/.test(s) && (/[A-Za-zÀ-ÿ]{4,}/.test(s) || /[A-Za-zÀ-ÿ]{2,}\s+[A-Za-zÀ-ÿ]/.test(s));
/* label as typed -> LaTeX source of the node */
function labelSource(s) {
  s = s.trim();
  if (s.includes('$')) return s;
  return isPlainText(s) ? s.replace(/([&%#])/g, '\\$1') : `$${s}$`;
}
function typeset(raw) {
  if (labelCache.has(raw)) return labelCache.get(raw);
  let r = null;
  if (mathReady) {
    const src = labelSource(raw), math = /^\$[^$]*\$$/.test(src);
    const node = MathJax.tex2svg(math ? src.slice(1, -1) : `\\text{${src}}`, { display: false });
    const svg = node.querySelector('svg'), v = svg.getAttribute('viewBox').split(/\s+/).map(Number);
    r = { w: v[2] / 1000, h: v[3] / 1000, view: v.join(' '), inner: svg.innerHTML, error: !!node.querySelector('[data-mjx-error]') };
  } else {
    const t = latexToDisplay(raw.replace(/\$/g, '')), c = typeset.ctx || (typeset.ctx = document.createElement('canvas').getContext('2d'));
    c.font = '100px "Alegreya", serif';
    r = { w: c.measureText(t).width / 100, h: 0.7, text: t };
  }
  labelCache.set(raw, r);
  return r;
}
function measure(raw, font) {
  const m = typeset(raw), em = FONT_PT[font || 'normal'] * PT;
  return { w: m.w * em, h: m.h * em, em, m };
}
const escapeXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function labelMarkup(raw, cx, cy, color, font) {
  const { w, h, em, m } = measure(raw, font);
  if (m.text !== undefined) return `<text x="${cx}" y="${cy + h / 2}" text-anchor="middle" font-family="Alegreya, serif" font-style="${isPlainText(raw) ? 'normal' : 'italic'}" font-size="${em}" fill="${color}">${escapeXml(m.text)}</text>`;
  return `<svg x="${(cx - w / 2).toFixed(2)}" y="${(cy - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" viewBox="${m.view}" overflow="visible" style="color:${color}">${m.inner}</svg>`;
}
/* centre of a label placed at a point on a given side, as TikZ places "above", "left"... */
function placeLabel(p, side, raw, font, sep = 3.333) {
  const { w, h } = measure(raw, font), a = anchorAngle(side), s = sep * PT;
  const sx = Math.sign(Math.round(Math.cos(rad(a)) * 10)), sy = -Math.sign(Math.round(Math.sin(rad(a)) * 10));
  return [p[0] + sx * (w / 2 + s), p[1] + sy * (h / 2 + s)];
}
