/* Math Notebook: tiny canvas plotting helper, theme-aware, HiDPI, resizes itself.
 *
 *   const p = new MN.Plot(canvas, { x: [0, 10], y: [-1, 5], pan: true, zoom: true,
 *                                   xlabel: 'n', ylabel: 'S_n', draw(g) { ... } });
 *   p.render();            // call again whenever your data changes
 *
 * Inside draw(g), with world coordinates:
 *   g.fn(x => Math.sin(x), {color: 'blue', width: 2, dash: [4, 4]})
 *   g.path([[x, y], ...], opts)       g.points([[x, y], ...], {r: 3, color})
 *   g.segment(x1, y1, x2, y2, opts)   g.hline(y, opts)   g.vline(x, opts)
 *   g.rect(x, y, w, h, {fill, stroke, alpha})   g.circle(x, y, rPx, opts)
 *   g.text(x, y, 'label', {color, align, baseline, dx, dy, size, bold})
 *   g.sx(x), g.sy(y) world -> pixels;  g.ctx is the raw 2D context (pixel units)
 * Colors: 'ink','muted','accent','blue','green','pink','violet','axis','grid','panel'
 * or any CSS color. Opts may include alpha (0..1).
 */
(function () {
  'use strict';
  const MN = (window.MN = window.MN || {});
  const NAMED = ['ink', 'muted', 'accent', 'blue', 'green', 'pink', 'violet', 'axis', 'grid', 'panel', 'line', 'bg'];

  function niceStep(span, px, minPx) {
    const raw = span * minPx / Math.max(px, 1);
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    for (const m of [1, 2, 5, 10]) if (m * p >= raw) return m * p;
    return 10 * p;
  }
  function fmtTick(v, step) {
    if (Math.abs(v) < step * 1e-9) return '0';
    const d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    const s = v.toFixed(Math.min(d, 10));
    return Math.abs(v) >= 1e6 || (Math.abs(v) < 1e-4) ? v.toExponential(1) : s;
  }

  class Plot {
    constructor(canvas, opts) {
      this.c = canvas; this.ctx = canvas.getContext('2d');
      this.o = Object.assign({ x: [-1, 1], y: [-1, 1], grid: true, axes: true, pan: false, zoom: false, xlabel: '', ylabel: '', xticks: true, yticks: true }, opts || {});
      this.home = { x0: this.o.x[0], x1: this.o.x[1], y0: this.o.y[0], y1: this.o.y[1] };
      this.v = Object.assign({}, this.home);
      this.draw = this.o.draw || null;
      this.w = 0; this.h = 0; this.colors = {};
      new ResizeObserver(() => this.resize()).observe(canvas);
      if (MN.on) MN.on('theme', () => this.render());
      if (this.o.pan || this.o.zoom) this.interact();
    }
    setView(x, y) { if (x) { this.v.x0 = x[0]; this.v.x1 = x[1]; } if (y) { this.v.y0 = y[0]; this.v.y1 = y[1]; } this.render(); }
    reset() { this.v = Object.assign({}, this.home); this.render(); }
    resize() {
      const r = this.c.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = window.devicePixelRatio || 1;
      this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
      this.w = r.width; this.h = r.height; this.dpr = dpr;
      this.render();
    }
    sx(x) { return (x - this.v.x0) / (this.v.x1 - this.v.x0) * this.w; }
    sy(y) { return this.h - (y - this.v.y0) / (this.v.y1 - this.v.y0) * this.h; }
    wx(px) { return this.v.x0 + px / this.w * (this.v.x1 - this.v.x0); }
    wy(py) { return this.v.y0 + (this.h - py) / this.h * (this.v.y1 - this.v.y0); }
    col(name) {
      if (!name) return this.colors.ink;
      if (NAMED.includes(name)) return this.colors[name];
      return name;
    }
    render() {
      if (!this.w) return;
      const cs = getComputedStyle(document.documentElement);
      for (const n of NAMED) this.colors[n] = cs.getPropertyValue('--' + n).trim() || '#888';
      const g = this.ctx;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.w, this.h);
      g.fillStyle = this.colors.panel; g.fillRect(0, 0, this.w, this.h);
      g.font = '12px system-ui, sans-serif';
      if (this.o.grid || this.o.axes) this.drawAxes();
      if (this.draw) { g.save(); try { this.draw(this); } finally { g.restore(); } }
    }
    drawAxes() {
      const g = this.ctx, v = this.v;
      const xs = niceStep(v.x1 - v.x0, this.w, 70), ys = niceStep(v.y1 - v.y0, this.h, 45);
      g.lineWidth = 1;
      if (this.o.grid) {
        g.strokeStyle = this.colors.grid; g.beginPath();
        for (let x = Math.ceil(v.x0 / xs) * xs; x <= v.x1; x += xs) { const p = Math.round(this.sx(x)) + 0.5; g.moveTo(p, 0); g.lineTo(p, this.h); }
        for (let y = Math.ceil(v.y0 / ys) * ys; y <= v.y1; y += ys) { const p = Math.round(this.sy(y)) + 0.5; g.moveTo(0, p); g.lineTo(this.w, p); }
        g.stroke();
      }
      if (!this.o.axes) return;
      const ax = Math.min(Math.max(this.sy(0), 0), this.h - 1), ay = Math.min(Math.max(this.sx(0), 0), this.w - 1);
      g.strokeStyle = this.colors.axis; g.beginPath();
      g.moveTo(0, Math.round(ax) + 0.5); g.lineTo(this.w, Math.round(ax) + 0.5);
      g.moveTo(Math.round(ay) + 0.5, 0); g.lineTo(Math.round(ay) + 0.5, this.h);
      g.stroke();
      g.fillStyle = this.colors.muted;
      if (this.o.xticks) {
        g.textAlign = 'center'; g.textBaseline = ax > this.h - 18 ? 'bottom' : 'top';
        for (let x = Math.ceil(v.x0 / xs) * xs; x <= v.x1; x += xs) {
          if (Math.abs(x) < xs / 2) continue;
          g.fillText(fmtTick(x, xs), this.sx(x), ax > this.h - 18 ? ax - 3 : ax + 3);
        }
      }
      if (this.o.yticks) {
        const left = ay < 40;
        g.textAlign = left ? 'left' : 'right'; g.textBaseline = 'middle';
        for (let y = Math.ceil(v.y0 / ys) * ys; y <= v.y1; y += ys) {
          if (Math.abs(y) < ys / 2) continue;
          g.fillText(fmtTick(y, ys), left ? ay + 4 : ay - 4, this.sy(y));
        }
      }
      g.font = 'italic 13px Georgia, serif';
      if (this.o.xlabel) { g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(this.o.xlabel, this.w - 6, ax - 4); }
      if (this.o.ylabel) { g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(this.o.ylabel, ay + 6, 6); }
      g.font = '12px system-ui, sans-serif';
    }
    style(o, defColor) {
      const g = this.ctx;
      const c = this.col(o.color || defColor);
      g.strokeStyle = c; g.fillStyle = o.fill ? this.col(o.fill) : c;
      g.lineWidth = o.width || 2; g.setLineDash(o.dash || []);
      g.globalAlpha = o.alpha == null ? 1 : o.alpha;
    }
    fn(f, o = {}) {
      const g = this.ctx; g.save(); this.style(o, 'blue');
      const n = Math.ceil(this.w * (o.samples || 1));
      let pen = false, lastY = 0;
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const x = this.wx(i / n * this.w), y = f(x), py = this.sy(y);
        if (!isFinite(y) || (pen && Math.abs(py - lastY) > this.h * 2)) { pen = false; continue; }
        if (pen) g.lineTo(i / n * this.w, py); else g.moveTo(i / n * this.w, py);
        pen = true; lastY = py;
      }
      g.stroke(); g.restore();
    }
    path(pts, o = {}) {
      const g = this.ctx; g.save(); this.style(o, 'blue'); g.beginPath();
      let pen = false;
      for (const [x, y] of pts) {
        if (!isFinite(y)) { pen = false; continue; }
        if (pen) g.lineTo(this.sx(x), this.sy(y)); else g.moveTo(this.sx(x), this.sy(y));
        pen = true;
      }
      if (o.close) g.closePath();
      if (o.fill) { g.fill(); }
      if (!o.fill || o.stroke) g.stroke();
      g.restore();
    }
    points(pts, o = {}) {
      const g = this.ctx; g.save(); this.style(o, 'accent');
      const r = o.r || 3;
      for (const [x, y] of pts) { if (!isFinite(y)) continue; g.beginPath(); g.arc(this.sx(x), this.sy(y), r, 0, 2 * Math.PI); o.hollow ? g.stroke() : g.fill(); }
      g.restore();
    }
    circle(x, y, r, o = {}) { this.points([[x, y]], Object.assign({ r }, o)); }
    segment(x1, y1, x2, y2, o = {}) { this.path([[x1, y1], [x2, y2]], Object.assign({ color: 'muted', width: 1.5 }, o)); }
    hline(y, o = {}) { this.segment(this.v.x0, y, this.v.x1, y, o); }
    vline(x, o = {}) { this.segment(x, this.v.y0, x, this.v.y1, o); }
    rect(x, y, w, hgt, o = {}) {
      const g = this.ctx; g.save(); this.style(o, 'blue');
      const X = this.sx(Math.min(x, x + w)), Y = this.sy(Math.max(y, y + hgt));
      const W = Math.abs(this.sx(x + w) - this.sx(x)), H = Math.abs(this.sy(y + hgt) - this.sy(y));
      if (o.fill !== false) { g.globalAlpha = o.alpha == null ? 0.35 : o.alpha; g.fillStyle = this.col(o.fill || o.color || 'blue'); g.fillRect(X, Y, W, H); }
      if (o.stroke) { g.globalAlpha = 1; g.strokeStyle = this.col(o.stroke); g.lineWidth = o.width || 1; g.strokeRect(X + 0.5, Y + 0.5, W - 1, H - 1); }
      g.restore();
    }
    text(x, y, s, o = {}) {
      const g = this.ctx; g.save();
      g.fillStyle = this.col(o.color || 'ink'); g.globalAlpha = o.alpha == null ? 1 : o.alpha;
      g.font = `${o.italic ? 'italic ' : ''}${o.bold ? '600 ' : ''}${o.size || 13}px ${o.serif ? 'Georgia, serif' : 'system-ui, sans-serif'}`;
      g.textAlign = o.align || 'left'; g.textBaseline = o.baseline || 'middle';
      g.fillText(s, this.sx(x) + (o.dx || 0), this.sy(y) + (o.dy || 0));
      g.restore();
    }
    interact() {
      const c = this.c;
      if (this.o.pan) {
        c.style.cursor = 'grab'; c.style.touchAction = 'none';
        let drag = null;
        c.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, v: Object.assign({}, this.v) }; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; });
        c.addEventListener('pointermove', e => {
          if (!drag) return;
          const dx = (e.clientX - drag.x) / this.w * (drag.v.x1 - drag.v.x0), dy = (e.clientY - drag.y) / this.h * (drag.v.y1 - drag.v.y0);
          this.v = { x0: drag.v.x0 - dx, x1: drag.v.x1 - dx, y0: drag.v.y0 + dy, y1: drag.v.y1 + dy };
          this.render();
        });
        const end = () => { drag = null; c.style.cursor = 'grab'; };
        c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
        c.addEventListener('dblclick', () => this.reset());
      }
      if (this.o.zoom) {
        c.addEventListener('wheel', e => {
          e.preventDefault();
          const r = c.getBoundingClientRect(), k = Math.exp(e.deltaY * 0.0015);
          const mx = this.wx(e.clientX - r.left), my = this.wy(e.clientY - r.top);
          const zy = this.o.zoom === 'x' ? 1 : k;
          this.v = { x0: mx + (this.v.x0 - mx) * k, x1: mx + (this.v.x1 - mx) * k, y0: my + (this.v.y0 - my) * zy, y1: my + (this.v.y1 - my) * zy };
          this.render();
        }, { passive: false });
      }
    }
  }
  MN.Plot = Plot;

  /* Wire a range input to an <output> and a callback:  MN.slider('#n', v => {...}, x => x.toFixed(2)) */
  MN.slider = function (sel, onchange, format) {
    const inp = typeof sel === 'string' ? document.querySelector(sel) : sel;
    const out = inp.id ? document.querySelector(`output[for="${inp.id}"]`) : null;
    const upd = () => { const v = parseFloat(inp.value); if (out) out.textContent = format ? format(v) : v; onchange(v); };
    inp.addEventListener('input', upd);
    upd();
    return inp;
  };
})();
