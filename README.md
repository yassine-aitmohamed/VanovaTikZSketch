# VanovaTikZSketch

Draw quivers, commutative diagrams, surfaces and geometric figures in the browser, and get clean TikZ code.

**Open the editor: https://yassine-aitmohamed.github.io/VanovaTikZSketch/**

## What it does

- **Vertices and attached arrows.** Move a vertex and its arrows follow. Bends use the formulas of TikZ's `to[bend left=...]`, so the compiled figure matches the screen.
- **Drawing by hand.** With the pen, a small loop becomes a vertex and a stroke between two vertices becomes an arrow. Circles, segments and polygons are recognised, and other curves are smoothed.
- **LaTeX labels**, typeset on the canvas with MathJax.
- **Templates** for quivers (Jordan, Kronecker, framed, cyclic), diagrams (triangle, square, correspondence, groupoid) and geometry (torus, genus two, cobordism, foliation, reduction, charts).
- **Readable code** with named nodes and styles, as a `tikzpicture` or a full document. Export to `.tex`, SVG and PNG.
- Nothing is uploaded. The current figure is kept in your browser, and **Save** writes it to a file.

## Run it locally

There is no build step. Serve the folder and open it:

```
python3 -m http.server 8000
```

Labels need a connection the first time, to load MathJax.

## Files

| File | Role |
|---|---|
| `js/geometry.js` | nodes, edges, paths, recognition of strokes |
| `js/labels.js` | LaTeX labels |
| `js/render.js` | figure to SVG |
| `js/export.js` | figure to TikZ, SVG, PNG |
| `js/templates.js` | ready-made figures |
| `js/app.js` | tools and interface |
| `desktop/` | the earlier desktop version, in Python (PyQt) |

## Licence

MIT, see `LICENSE`. The fonts Alegreya and Vollkorn are under the SIL Open Font License, see `fonts/OFL.txt`.
