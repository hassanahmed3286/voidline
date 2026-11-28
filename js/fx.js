/* =====================================================================
   VOIDLINE · fx.js — eye, hands + keyboard, vine, contour art, glitch
   ===================================================================== */
(() => {
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const C = {};
  const KEYS = ['bg', 'fg', 'dim', 'acc', 'hot', 'c2', 'c4', 'c5', 'c6'];
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    for (const k of KEYS) C[k] = cs.getPropertyValue('--' + k).trim() || '#888';
  }
  readColors();

  function rgba(hex, a) {
    let h = (hex || '#888').replace('#', '');
    if (h.length === 3) h = [...h].map((c) => c + c).join('');
    const n = parseInt(h.slice(0, 6), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function mulberry(seed) {
    return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function sizeCanvas(cv, w, h) {
    cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
    const ctx = cv.getContext('2d'); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); return ctx;
  }

  // shared pointer state
  const pointer = { x: innerWidth / 2, y: innerHeight / 2, last: 0 };
  addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.last = performance.now(); }, { passive: true });

  /* ---------------------------------------------------------------
     ASCII eye sampler — returns [char, alpha, colourKey] for a cell
     u in [-1,1], v in [-ry, ry]
     --------------------------------------------------------------- */
  const RAMP = ' .:-=+*#%@';
  const FILL = 'voidline::code-with-a-pulse//fn.let.mut.local.return.import.struct.match.async.await.const.int.char.void.'.replace(/\s/g, '');
  function eyeCell(u, v, px, py, lid, t, x, y) {
    const halfH = 0.5 * lid * Math.pow(Math.max(0, 1 - u * u), 1.05);
    const av = Math.abs(v);
    if (av > halfH) {
      // lid crease + face halo made of code characters
      const edge = av - halfH;
      if (edge < 0.05 && Math.abs(u) < 0.985) return [v < 0 ? '=' : '-', lid > 0.1 ? 0.95 : 0.7, 'fg'];
      if (v < 0 && Math.abs(v + halfH + 0.13) < 0.03 && Math.abs(u) < 0.78) return ['~', 0.45, 'fg'];
      const e = (u * u) / 1.2 + (v * v) / 0.45;
      if (e < 1.35) {
        const flick = Math.abs((Math.sin(x * 12.9898 + y * 78.233 + Math.floor(t * 3)) * 43758.5453) % 1);
        const a = (1.35 - e) * 0.5 * (0.5 + 0.5 * flick);
        return [FILL[(x * 7 + y * 13 + Math.floor(t * 2)) % FILL.length], a, 'fg'];
      }
      return null;
    }
    const dx = u - px * 0.42, dy = v - py * 0.16;
    const d = Math.hypot(dx * 1.0, dy * 1.18);
    const irisR = 0.31, pupilR = 0.115 + Math.sin(t * 0.7) * 0.012;
    // specular highlight
    if (Math.hypot(dx + 0.07, dy + 0.06) < 0.035) return ['o', 1, 'fg'];
    if (d < pupilR) return ['█', 0.08, 'fg'];
    if (d < irisR) {
      const ang = Math.atan2(dy, dx);
      const k = (d - pupilR) / (irisR - pupilR);
      let I = 0.5 + 0.3 * Math.sin(ang * 19 + k * 7 + t * 0.4) + 0.2 * Math.sin(ang * 7 - t);
      if (k > 0.82) I = 1; // limbal ring
      if (k < 0.12) I = 0.95;
      return [RAMP[clamp(Math.round(I * (RAMP.length - 1)), 1, RAMP.length - 1)], 0.6 + 0.4 * I, k > 0.82 ? 'fg' : 'acc'];
    }
    // sclera
    const s = Math.sin(u * 9 + v * 31 + t * 0.3);
    const shade = 1 - Math.min(1, (av / Math.max(halfH, 0.001)) * 0.75);
    return [s > 0.4 ? ':' : s > -0.3 ? '.' : '·', 0.3 + 0.4 * shade, 'fg'];
  }

  class Eye {
    constructor(canvas, readout) {
      this.cv = canvas; this.read = readout;
      this.cols = 60; this.rows = 25;
      this.px = 0; this.py = 0; this.tx = 0; this.ty = 0;
      this.lid = 1; this.blinkAt = performance.now() + 2500; this.blinking = 0;
      this.mode = 'idle'; this.focus = null; this.saccadeAt = 0;
      this.resize();
      addEventListener('resize', () => this.resize());
    }
    resize() {
      const w = this.cv.clientWidth || 300;
      this.cw = w / this.cols; this.ch = this.cw * 1.55;
      this.ctx = sizeCanvas(this.cv, w, this.ch * this.rows);
      this.cv.style.height = this.ch * this.rows + 'px';
      this.ry = (this.rows * this.ch) / (this.cols * this.cw);
    }
    lookAt(x, y) { this.focus = { x, y }; }
    center() { const r = this.cv.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; }
    pupilScreen() {
      const { r } = this.center();
      return { x: r.left + r.width / 2 + this.px * 0.42 * r.width / 2, y: r.top + r.height / 2 + this.py * 0.16 * r.width / 2 };
    }
    tick(now) {
      const t = now / 1000;
      const { x: cx, y: cy } = this.center();
      const idle = now - pointer.last > 3500;
      let gx = pointer.x, gy = pointer.y;
      if (this.focus && (idle || this.mode === 'focus')) { gx = this.focus.x; gy = this.focus.y; this.mode = 'focus'; }
      if (!this.focus && idle) {
        if (now > this.saccadeAt) { this.sx = (Math.random() * 2 - 1) * innerWidth * .4 + cx; this.sy = (Math.random() * 2 - 1) * innerHeight * .3 + cy; this.saccadeAt = now + 900 + Math.random() * 2200; }
        gx = this.sx ?? cx; gy = this.sy ?? cy; this.mode = 'wander';
      } else if (!idle) this.mode = 'track';
      this.tx = clamp((gx - cx) / (innerWidth * 0.38), -1, 1);
      this.ty = clamp((gy - cy) / (innerHeight * 0.32), -1, 1);
      const k = this.mode === 'wander' ? 0.22 : 0.12;
      this.px = lerp(this.px, this.tx, k); this.py = lerp(this.py, this.ty, k);
      // blink
      if (now > this.blinkAt && !this.blinking) { this.blinking = now; }
      if (this.blinking) {
        const p = (now - this.blinking) / 230;
        this.lid = p < 0.5 ? 1 - p * 2 * 0.95 : 0.05 + (p - 0.5) * 2 * 0.95;
        if (p >= 1) { this.lid = 1; this.blinking = 0; this.blinkAt = now + 2200 + Math.random() * 4200; }
      }
      this.draw(t);
    }
    draw(t) {
      const { ctx, cols, rows, cw, ch } = this;
      ctx.clearRect(0, 0, cols * cw, rows * ch);
      ctx.font = `${Math.round(ch * 0.82)}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'top';
      for (let y = 0; y < rows; y++) {
        const v = (((y + 0.5) / rows) * 2 - 1) * this.ry;
        for (let x = 0; x < cols; x++) {
          const u = ((x + 0.5) / cols) * 2 - 1;
          const cell = eyeCell(u, v, this.px, this.py, this.lid, t, x, y);
          if (!cell) continue;
          ctx.fillStyle = rgba(C[cell[2]], cell[1]);
          ctx.fillText(cell[0], x * cw, y * ch);
        }
      }
      if (this.read) {
        const f = (n) => (n * 0.5 + 0.5).toFixed(4);
        this.read.textContent = `['pupil:u'] ${f(this.px)}\n            ${f(this.py)}\n['lid']     ${this.lid.toFixed(4)}\n${this.mode}`;
      }
    }
  }

  /* ---------------------------------------------------------------
     Keyboard + hands + mouse deck
     --------------------------------------------------------------- */
  const ROWS = [
    ['esc', '`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', '←'],
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", '↵'],
    ['⇧', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', '⇧'],
  ];
  // [hand(0 L,1 R), finger(0 pinky..3 index, 4 thumb), row(-2..1), col offset from home]
  const FINGER = {};
  const setF = (keys, h, f, row, col) => keys.split(' ').forEach((k) => (FINGER[k] = [h, f, row, col]));
  setF('esc `', 0, 0, -2, -1); setF('1', 0, 0, -2, 0); setF('q', 0, 0, -1, 0); setF('a', 0, 0, 0, 0); setF('z ⇧L', 0, 0, 1, 0);
  setF('2', 0, 1, -2, 0); setF('w', 0, 1, -1, 0); setF('s', 0, 1, 0, 0); setF('x', 0, 1, 1, 0);
  setF('3', 0, 2, -2, 0); setF('e', 0, 2, -1, 0); setF('d', 0, 2, 0, 0); setF('c', 0, 2, 1, 0);
  setF('4', 0, 3, -2, 0); setF('r', 0, 3, -1, 0); setF('f', 0, 3, 0, 0); setF('v', 0, 3, 1, 0);
  setF('5', 0, 3, -2, 1); setF('t', 0, 3, -1, 1); setF('g', 0, 3, 0, 1); setF('b', 0, 3, 1, 1);
  setF('6', 1, 3, -2, -1); setF('y', 1, 3, -1, -1); setF('h', 1, 3, 0, -1); setF('n', 1, 3, 1, -1);
  setF('7', 1, 3, -2, 0); setF('u', 1, 3, -1, 0); setF('j', 1, 3, 0, 0); setF('m', 1, 3, 1, 0);
  setF('8', 1, 2, -2, 0); setF('i', 1, 2, -1, 0); setF('k', 1, 2, 0, 0); setF(',', 1, 2, 1, 0);
  setF('9', 1, 1, -2, 0); setF('o', 1, 1, -1, 0); setF('l', 1, 1, 0, 0); setF('.', 1, 1, 1, 0);
  setF('0', 1, 0, -2, 0); setF('p', 1, 0, -1, 0); setF(';', 1, 0, 0, 0); setF('/ ⇧R', 1, 0, 1, 0);
  setF('- [ \'', 1, 0, -1, 1); setF('= ] ↵ \\ ←', 1, 0, -1, 2);
  setF('space', 0, 4, 1, 0);

  const KEYALIAS = { Escape: 'esc', Backspace: '←', Enter: '↵', Shift: '⇧', ' ': 'space' };

  class Deck {
    constructor(kbdEl, handsCv, mouseEl) {
      this.kbd = kbdEl; this.cv = handsCv; this.mouse = mouseEl; this.spans = {};
      this.kbd.innerHTML = '';
      ROWS.forEach((row, ri) => {
        const line = document.createElement('div');
        row.forEach((k, ci) => {
          const s = document.createElement('span'); s.textContent = k;
          let id = k; if (k === '⇧') id = ci === 0 ? '⇧L' : '⇧R';
          this.spans[id] = s; line.appendChild(s); line.appendChild(document.createTextNode(' '));
        });
        this.kbd.appendChild(line);
      });
      this.ctx = sizeCanvas(this.cv, 360, 120);
      this.hands = [0, 1].map((h) => ({ fingers: [0, 1, 2, 3, 4].map(() => ({ p: 0, row: 0, col: 0 })), reach: 0 }));
      this.space = 0;
      addEventListener('keydown', (e) => { if (!e.repeat) this.press(e.key); });
      addEventListener('pointerdown', (e) => this.click(e.button === 2 ? 'r' : 'l'));
      addEventListener('wheel', () => this.scroll(), { passive: true });
    }
    press(key) {
      let k = KEYALIAS[key] ?? String(key).toLowerCase();
      if (k === '⇧') k = '⇧L';
      if (k.length === 1 && /[A-Z!@#$%^&*()_+{}|:"<>?~]/.test(key)) {
        const shifted = { '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0', '_': '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/', '~': '`' };
        k = shifted[key] || key.toLowerCase();
      }
      const span = this.spans[k];
      if (span) { span.classList.add('lit'); clearTimeout(span._t); span._t = setTimeout(() => span.classList.remove('lit'), 150); }
      const f = FINGER[k];
      if (!f) return;
      if (f[1] === 4) { this.space = 1; this.hands[0].fingers[4].p = 1; this.hands[1].fingers[4].p = 1; return; }
      const fg = this.hands[f[0]].fingers[f[1]];
      fg.p = 1; fg.row = f[2]; fg.col = f[3];
    }
    click(b) { const el = this.mouse?.querySelector(b === 'r' ? '.btn-r' : '.btn-l'); if (!el) return; el.classList.add('on'); setTimeout(() => el.classList.remove('on'), 160); }
    scroll() { const el = this.mouse?.querySelector('.wheel-ind'); if (!el) return; el.classList.add('on'); clearTimeout(this._w); this._w = setTimeout(() => el.classList.remove('on'), 140); }
    tick(now) {
      const t = now / 1000, ctx = this.ctx;
      ctx.clearRect(0, 0, 360, 120);
      ctx.font = '9.5px "JetBrains Mono", monospace';
      // spacebar
      this.space *= 0.86;
      ctx.strokeStyle = rgba(this.space > 0.1 ? C.acc : C.fg, 0.35 + this.space * 0.6);
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(118, 76); ctx.lineTo(242, 76); ctx.stroke();
      for (let h = 0; h < 2; h++) {
        const ox = h === 0 ? 20 : 196, oy = 18, W = 144, Hh = 98;
        const hand = this.hands[h];
        let reach = 0;
        hand.fingers.forEach((f) => { f.p *= 0.88; reach += f.p; });
        hand.reach = lerp(hand.reach, reach / 5, 0.2);
        ctx.strokeStyle = rgba(C.fg, 0.28); ctx.lineWidth = 1;
        ctx.strokeRect(ox + 0.5, oy + 0.5, W, Hh);
        ctx.fillStyle = rgba(C.fg, 0.85);
        ctx.fillText(`['hand${h}:u'] ${(0.38 + hand.reach * 0.5 + Math.sin(t * 0.8 + h) * 0.004).toFixed(4)}`, ox + (h ? 12 : 4), oy - 5);
        const mir = h === 0 ? 1 : -1;
        const cx = ox + W / 2;
        const wrist = [cx, oy + Hh - 6];
        const breathe = Math.sin(t * 1.3 + h * 2) * 1.2;
        // finger definitions for a left hand (mirror for right): base x offset, base y, angle, segments
        const defs = [
          [-40, 50, -0.26, [11, 9, 7]],
          [-20, 44, -0.1, [14, 11, 8]],
          [0, 42, 0.0, [15, 12, 9]],
          [20, 45, 0.12, [14, 11, 8]],
          [36, 66, 0.95, [11, 10]],
        ];
        const pts = [];
        defs.forEach((d, fi) => {
          const f = hand.fingers[fi];
          const bx = cx + d[0] * mir, by = oy + d[1] + breathe * 0.4;
          let ang = d[2] + f.col * 0.17 * f.p;
          let ext = 1 + (f.row < 0 ? -f.row * 0.22 : -f.row * 0.3) * f.p;
          if (fi === 4) { ext = 1 - 0.25 * f.p; }
          let x = bx, y = by; const chain = [[x, y]];
          d[3].forEach((len, si) => {
            const bend = fi === 4 ? 0.25 * si : (si * 0.08 + f.p * 0.25 * si) * (f.row > 0 ? 1.6 : 1);
            const a = ang + (fi === 4 ? -bend : 0);
            const L = len * ext;
            x += Math.sin(a) * L * mir; y -= Math.cos(a) * L * (fi === 4 ? 0.7 : 1) - (fi === 4 ? 0 : bend * 3);
            chain.push([x, y]);
          });
          pts.push({ chain, p: f.p });
        });
        // palm outline
        ctx.strokeStyle = rgba(C.fg, 0.4);
        ctx.beginPath();
        ctx.moveTo(wrist[0] - 22 * mir, wrist[1]);
        [0, 1, 2, 3].forEach((i) => ctx.lineTo(pts[i].chain[0][0], pts[i].chain[0][1]));
        ctx.lineTo(pts[4].chain[0][0], pts[4].chain[0][1]);
        ctx.lineTo(wrist[0] + 18 * mir, wrist[1]);
        ctx.stroke();
        // metacarpals
        pts.forEach((p) => { ctx.beginPath(); ctx.moveTo(wrist[0], wrist[1]); ctx.lineTo(p.chain[0][0], p.chain[0][1]); ctx.strokeStyle = rgba(C.fg, 0.16); ctx.stroke(); });
        // fingers
        pts.forEach((p) => {
          ctx.strokeStyle = rgba(C.fg, 0.55 + p.p * 0.4); ctx.lineWidth = 1;
          ctx.beginPath(); p.chain.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
          p.chain.forEach(([x, y], i) => {
            const tip = i === p.chain.length - 1;
            ctx.fillStyle = tip && p.p > 0.15 ? C.acc : rgba(C.fg, 0.9);
            ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
            if (tip && p.p > 0.3) { ctx.strokeStyle = rgba(C.acc, p.p); ctx.strokeRect(x - 4, y - 4, 8, 8); }
          });
        });
        ctx.fillStyle = rgba(C.fg, 0.9); ctx.fillRect(wrist[0] - 1.5, wrist[1] - 1.5, 3, 3);
      }
    }
  }

  /* ---------------------------------------------------------------
     Vine — organic stem with branching twigs that turns with the wheel
     --------------------------------------------------------------- */
  class Vine {
    constructor(canvas) { this.cv = canvas; this.resize(); this.rot = 0; addEventListener('resize', () => this.resize()); }
    resize() { const r = this.cv.getBoundingClientRect(); this.w = r.width || 250; this.h = r.height || 500; this.ctx = sizeCanvas(this.cv, this.w, this.h); }
    branch(ctx, x, y, a, len, depth, rnd, t, sw) {
      const a2 = a + Math.sin(t * 0.9 + sw) * 0.06 * (4 - depth);
      const x2 = x + Math.cos(a2) * len, y2 = y + Math.sin(a2) * len;
      ctx.lineWidth = Math.max(0.5, depth * 0.8);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a2 + 0.3) * len * 0.5, y + Math.sin(a2 + 0.3) * len * 0.5, x2, y2); ctx.stroke();
      if (depth <= 0) { if (rnd() > 0.55) { ctx.beginPath(); ctx.arc(x2, y2, 1 + rnd() * 1.6, 0, 7); ctx.fill(); } return; }
      const n = 1 + Math.floor(rnd() * 2.4);
      for (let i = 0; i < n; i++) this.branch(ctx, x2, y2, a + (rnd() - 0.5) * 1.4, len * (0.55 + rnd() * 0.25), depth - 1, rnd, t, sw + i);
    }
    draw(now, rotDeg, R, cx) {
      const ctx = this.ctx, t = now / 1000, h = this.h;
      ctx.clearRect(0, 0, this.w, h);
      const cy = h / 2, r = R - 46, step = 4; // degrees per twig slot
      ctx.strokeStyle = rgba(C.fg, 0.75); ctx.fillStyle = rgba(C.fg, 0.85);
      // stem
      ctx.lineWidth = 2.2; ctx.beginPath();
      for (let d = -70; d <= 70; d += 2) {
        const th = (d * Math.PI) / 180;
        const wob = Math.sin((d + rotDeg) * 0.21) * 3 + Math.sin((d + rotDeg) * 0.07 + t * 0.4) * 2;
        const x = cx + (r + wob) * Math.cos(th), y = cy + (r + wob) * Math.sin(th);
        d === -70 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
      // twigs anchored to world slots so they rotate with the wheel
      const first = Math.floor((-70 + rotDeg) / step), last = Math.ceil((70 + rotDeg) / step);
      for (let s = first; s <= last; s++) {
        const rnd = mulberry(s * 977 + 13);
        if (rnd() < 0.15) continue;
        const d = s * step - rotDeg;
        const th = (d * Math.PI) / 180;
        const wob = Math.sin((d + rotDeg) * 0.21) * 3 + Math.sin((d + rotDeg) * 0.07 + t * 0.4) * 2;
        const x = cx + (r + wob) * Math.cos(th), y = cy + (r + wob) * Math.sin(th);
        const fade = 1 - Math.abs(d) / 72;
        ctx.globalAlpha = Math.max(0, fade) * 0.9;
        const outward = rnd() < 0.72;
        const base = th + (outward ? Math.PI : 0) + (rnd() - 0.5) * 0.9;
        const len = 10 + rnd() * (outward ? 28 : 14);
        this.branch(ctx, x, y, base, len, outward ? 3 : 2, rnd, t, s);
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------------------------------------------------------------
     Contour art — ridge lines lifted by a glyph mask (joy-division style)
     --------------------------------------------------------------- */
  function contour(canvas, word = 'VL') {
    const w = canvas.clientWidth || 520, h = canvas.clientHeight || 230;
    const ctx = sizeCanvas(canvas, w, h);
    const mask = document.createElement('canvas'); mask.width = w; mask.height = h;
    const m = mask.getContext('2d', { willReadFrequently: true });
    m.fillStyle = '#000'; m.fillRect(0, 0, w, h);
    m.filter = 'blur(3px)'; m.fillStyle = '#fff';
    m.font = `800 ${Math.round(h * 0.82)}px "JetBrains Mono", "Arial Black", sans-serif`;
    m.textAlign = 'center'; m.textBaseline = 'middle'; m.fillText(word, w / 2, h * 0.6);
    const data = m.getImageData(0, 0, w, h).data;
    const at = (x, y) => { x = clamp(x | 0, 0, w - 1); y = clamp(y | 0, 0, h - 1); return data[(y * w + x) * 4] / 255; };
    const lines = 46, top = 22, bottom = h - 10, step = 3;
    let raf = 0;
    const frame = (now) => {
      if (!canvas.isConnected) return cancelAnimationFrame(raf);
      const t = now / 1000;
      ctx.clearRect(0, 0, w, h);
      // axis
      ctx.setLineDash([6, 3, 1, 3]); ctx.strokeStyle = rgba(C.fg, 0.5); ctx.beginPath(); ctx.moveTo(8, h * 0.56); ctx.lineTo(w - 8, h * 0.56); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = rgba(C.fg, 0.9); ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText('A', 4, h * 0.56 - 18); ctx.fillText('A', w - 12, h * 0.56 - 18);
      for (let i = 0; i < lines; i++) {
        const y0 = top + ((bottom - top) * i) / (lines - 1);
        const pts = [];
        for (let x = 0; x <= w; x += step) {
          const mk = at(x, y0);
          const n = Math.sin(x * 0.045 + i * 0.7 + t * 0.9) * 0.5 + Math.sin(x * 0.013 - t * 0.6 + i * 0.31) * 0.5;
          const lift = mk * (13 + 4 * n) + Math.max(0, n) * 1.4 * (1 - mk);
          pts.push([x, y0 - lift]);
        }
        ctx.beginPath(); ctx.moveTo(0, h);
        pts.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.lineTo(w, h); ctx.closePath();
        ctx.fillStyle = C.bg; ctx.fill();
        ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        const hot = i % 9 === 4;
        ctx.strokeStyle = hot ? rgba(C.acc, 0.85) : rgba(C.fg, 0.62); ctx.lineWidth = hot ? 1.1 : 0.8; ctx.stroke();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------------
     Glitch transition — code-rain swells from the centre, the eye
     opens huge, the stage swaps underneath, then it all dissolves.
     --------------------------------------------------------------- */
  function glitch(cv, { onMid, onEnd, duration = 1500 } = {}) {
    const W = innerWidth, H = innerHeight;
    const ctx = sizeCanvas(cv, W, H);
    cv.style.display = 'block';
    const cw = 9, ch = 15, cols = Math.ceil(W / cw), rows = Math.ceil(H / ch);
    const GL = '01<>/\\|=+*#%&@$▓▒░{}[]();:.voidline';
    const thr = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const dx = (x - cols / 2) / cols, dy = (y - rows / 2) / rows;
      thr[y * cols + x] = Math.hypot(dx, dy * 1.3) * 1.25 + Math.random() * 0.35;
    }
    const start = performance.now(); let mid = false;
    const eyeCols = 80, eyeRows = 30;
    const step = (now) => {
      const p = (now - start) / duration;
      ctx.clearRect(0, 0, W, H);
      const swell = p < 0.45 ? p / 0.45 : 1 - (p - 0.45) / 0.55; // 0→1→0
      ctx.fillStyle = rgba(C.bg, clamp(swell * 1.6, 0, 1)); ctx.fillRect(0, 0, W, H);
      ctx.font = `${ch - 3}px "JetBrains Mono", monospace`; ctx.textBaseline = 'top';
      const reach = swell * 1.35;
      for (let y = 0; y < rows; y++) {
        const shift = Math.random() < 0.04 * swell ? (Math.random() * 40 - 20) | 0 : 0;
        for (let x = 0; x < cols; x++) {
          const th = thr[y * cols + x];
          if (th > reach) continue;
          const edge = reach - th;
          const r = Math.random();
          ctx.fillStyle = edge < 0.08 ? rgba(C.acc, 0.95) : r < 0.03 ? rgba(C.hot, 0.9) : rgba(C.fg, 0.12 + Math.min(edge, 0.5) * 0.7 * (0.4 + Math.random() * 0.6));
          ctx.fillText(GL[(Math.random() * GL.length) | 0], x * cw + shift, y * ch);
        }
      }
      // giant eye
      if (p > 0.18 && p < 0.92) {
        const ep = clamp((p - 0.18) / 0.3, 0, 1);
        const scale = 0.45 + ep * 0.4;
        const ew = W * scale, ecw = ew / eyeCols, ech = ecw * 1.6;
        const ox = (W - ew) / 2, oy = H / 2 - (eyeRows * ech) / 2;
        const ry = (eyeRows * ech) / ew;
        const lid = p < 0.75 ? Math.min(1, ep * 1.4) : Math.max(0, 1 - (p - 0.75) / 0.17);
        ctx.font = `${Math.round(ech * 0.8)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = rgba(C.bg, 0.85 * lid); ctx.beginPath(); ctx.ellipse(W / 2, H / 2, ew * 0.52, eyeRows * ech * 0.32, 0, 0, 7); ctx.fill();
        for (let y = 0; y < eyeRows; y++) {
          const v = ((y + 0.5) / eyeRows * 2 - 1) * ry;
          for (let x = 0; x < eyeCols; x++) {
            const u = ((x + 0.5) / eyeCols) * 2 - 1;
            const c = eyeCell(u, v, Math.sin(now / 300) * 0.25, 0, lid, now / 1000, x, y);
            if (!c || c[1] < 0.15) continue;
            ctx.fillStyle = rgba(C[c[2]], c[1] * lid);
            ctx.fillText(c[0], ox + x * ecw, oy + y * ech);
          }
        }
      }
      if (!mid && p >= 0.47) { mid = true; onMid && onMid(); }
      if (p < 1) requestAnimationFrame(step);
      else { ctx.clearRect(0, 0, W, H); cv.style.display = 'none'; onEnd && onEnd(); }
    };
    requestAnimationFrame(step);
  }

  window.VLFX = { C, readColors, rgba, clamp, lerp, mulberry, Eye, Deck, Vine, contour, glitch, pointer };
})();
