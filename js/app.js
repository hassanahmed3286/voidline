/* =====================================================================
   VOIDLINE · app.js — intro sequencer, project wheel, terminal folio
   ===================================================================== */
(() => {
  /* ------------------------------------------------------------------
     CONFIG — change the brand here. Project data comes from js/data.js
     (regenerate with `node tools/sync.mjs`).
     ------------------------------------------------------------------ */
  const BRAND = {
    name: 'VOIDLINE',
    user: 'voidline',
    host: 'dev',
    word: 'VL',
    bio: 'Design-minded engineer building calm, keyboard-first interfaces for the Linux desktop: themes, shells and small terminal tools that feel good to live in.',
    links: [
      { label: 'github', url: 'https://github.com/hassanahmed3286' },
      { label: 'originals', url: 'https://github.com/HANCORE-linux' },
    ],
  };
  const FEATURED = ['Shibumi-Shell', 'quickshell-dots', 'waybar-themes', 'OmaQ', 'rumb', 'pChart', 'GitHub-Traffic-Board', 'cliamp-plugin-nightrider', 'omarchy-bongocat'];
  const DEFAULT_PALETTE = { bg: '#0a0b0d', fg: '#ddd8c4', dim: '#6e6c62', acc: '#9be8c4', hot: '#ff6f8e', c2: '#9be8c4', c4: '#8fb4ff', c5: '#d7a6ff', c6: '#7fd6d6', mode: 'dark' };

  const D = window.VL_DATA;
  const FX = window.VLFX;
  const SRC = D.source;
  const $ = (s, r = document) => r.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

  // ---------- data ----------
  const own = D.repos.filter((r) => !r.fork && r.name !== SRC.login);
  const forks = D.repos.filter((r) => r.fork);
  const FEAT = new Set(FEATURED.map((n) => n.toLowerCase()));
  const more = [...own.filter((r) => !r.palette && !FEAT.has(r.name.toLowerCase())), ...forks];
  const themes = own.filter((r) => r.palette).sort((a, b) => b.created.localeCompare(a.created) || b.stars - a.stars);
  const totalStars = own.reduce((s, r) => s + r.stars, 0);
  const themeStars = themes.reduce((s, r) => s + r.stars, 0);
  const byName = Object.fromEntries(D.repos.map((r) => [r.name.toLowerCase(), r]));
  const PALETTES = { voidline: DEFAULT_PALETTE, ...(window.VL_SCHEMES || {}), ...D.palettes };
  const shortTheme = (r) => r.palette || r.name;

  const ITEMS = [
    { id: 'whoami', label: 'whoami' },
    ...FEATURED.map((n) => byName[n.toLowerCase()]).filter(Boolean).map((r) => ({ id: r.name, label: r.name, repo: r })),
    { id: 'themes', label: 'themes/' },
    { id: 'more', label: 'more/' },
    { id: 'stack', label: 'stack/' },
  ];
  const N = ITEMS.length;

  // ---------- elements ----------
  const body = document.body;
  const el = {
    intro: $('#intro'), site: $('#site'), shell: $('#shell'), shellCmd: $('#shell-cmd'), editor: $('#editor'),
    edTab: $('#ed-tab'), edGutter: $('#ed-gutter'), edCode: $('#ed-code'), edMode: $('#ed-mode'), edFile: $('#ed-file'),
    edPos: $('#ed-pos'), edCmd: $('#ed-cmd'), btnEnter: $('#btn-enter'), btnTheme: $('#btn-theme'),
    eyeWrap: $('#eye-wrap'), eye: $('#eye'), eyeRead: $('#eye-read'), tether: $('#tether-line'),
    cards: $('#cards'), wheel: $('#wheel'), vine: $('#vine'), today: $('#today'), termTitle: $('#term-title'), termBody: $('#term-body'),
    sbName: $('#sb-name'), sbStats: $('#sb-stats'), spark: $('#spark'), sbTotal: $('#sb-total'), glitch: $('#glitch'), clock: $('#clock'),
  };

  const eye = new FX.Eye(el.eye, el.eyeRead);
  const deck = new FX.Deck($('#kbd'), $('#hands'), $('#mouse'));
  let vine = null;

  /* ==================================================================
     PALETTES
     ================================================================== */
  let currentPalette = 'voidline';
  function applyPalette(name, persist = false) {
    const p = PALETTES[name]; if (!p) return false;
    const root = document.documentElement.style;
    for (const k of ['bg', 'fg', 'dim', 'acc', 'hot', 'c2', 'c4', 'c5', 'c6']) root.setProperty('--' + k, p[k]);
    document.documentElement.dataset.mode = p.mode;
    $('meta[name="theme-color"]').setAttribute('content', p.bg);
    currentPalette = name;
    FX.readColors();
    if (persist) store.set('vl.palette', name);
    renderStats();
    return true;
  }
  const darkNames = Object.keys(PALETTES).filter((k) => k !== 'voidline' && PALETTES[k].mode === 'dark');
  let cycleIdx = Math.floor(Math.random() * darkNames.length);
  const nextDark = () => darkNames[(cycleIdx = (cycleIdx + 1) % darkNames.length)];

  /* ==================================================================
     SYNTAX HIGHLIGHT (tiny, good enough for the intro)
     ================================================================== */
  const KW = {
    lua: 'local function end if then else elseif return for in do while and or not nil true false',
    rust: 'use pub fn let mut struct enum match if else for in return impl const as Some None Ok Err Self self where move',
    qml: 'import property bool color int string real true false readonly signal',
    c: 'static int char void return if for while struct const sizeof unsigned long',
    js: 'const let var function async await return if else for of in new export import from true false null',
  };
  const KWS = Object.fromEntries(Object.entries(KW).map(([k, v]) => [k, new Set(v.split(' '))]));
  function tokenize(line, lang) {
    const out = [];
    const com = lang === 'lua' ? /^--.*/ : /^(\/\/.*|\/\*.*?\*\/|\/\*.*)/;
    let i = 0;
    while (i < line.length) {
      const rest = line.slice(i);
      let m;
      if ((m = rest.match(com))) { out.push(['c', m[0]]); break; }
      if (lang === 'c' && (m = rest.match(/^#\w+/))) { out.push(['p', m[0]]); i += m[0].length; continue; }
      if (lang === 'rust' && (m = rest.match(/^#\[[^\]]*\]/))) { out.push(['p', m[0]]); i += m[0].length; continue; }
      if ((m = rest.match(/^("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`[^`]*`?)/))) { out.push(['s', m[0]]); i += m[0].length; continue; }
      if ((m = rest.match(/^\d+(\.\d+)?/))) { out.push(['n', m[0]]); i += m[0].length; continue; }
      if ((m = rest.match(/^[A-Za-z_]\w*/))) {
        const w = m[0], after = rest.slice(w.length);
        const cls = KWS[lang]?.has(w) ? 'k' : /^\s*[({]/.test(after) && !/^[A-Z]/.test(w) ? 'f' : /^[A-Z]/.test(w) ? 'p' : '';
        out.push([cls, w]); i += w.length; continue;
      }
      out.push(['', line[i]]); i++;
    }
    return out;
  }
  function renderTokens(tokens, budget) {
    let html = '', used = 0;
    for (const [cls, text] of tokens) {
      if (used >= budget) break;
      const t = text.slice(0, budget - used); used += t.length;
      html += cls ? `<span class="tk-${cls}">${esc(t)}</span>` : esc(t);
    }
    return html;
  }

  /* ==================================================================
     INTRO
     ================================================================== */
  let introAlive = true;
  const alive = () => introAlive;

  async function typeInto(node, text, speed = 95) {
    for (const ch of text) {
      if (!alive()) return;
      node.textContent += ch; deck.press(ch);
      await sleep(speed + Math.random() * 60);
    }
  }

  let edState = { lines: [], tokens: [], shown: 0, lang: 'js', total: 0 };
  function drawEditor() {
    const { lines, tokens, shown } = edState;
    let left = shown, curLine = 0, curCol = 0;
    const htmlLines = [];
    for (let i = 0; i < lines.length; i++) {
      const len = lines[i].length + 1;
      if (left <= 0) break;
      const take = Math.min(left, lines[i].length);
      let h = renderTokens(tokens[i], take);
      left -= len;
      if (left < 0 || i === lines.length - 1) { curLine = i; curCol = take; h += '<span class="cur"> </span>'; }
      htmlLines.push(h);
    }
    if (!htmlLines.length) htmlLines.push('<span class="cur"> </span>');
    el.edCode.innerHTML = htmlLines.join('\n');
    el.edGutter.innerHTML = htmlLines.map((_, i) => (i === curLine ? `<span class="cl">${i + 1}</span>` : String(i + 1))).join('\n');
    const pct = lines.length ? Math.round(((curLine + 1) / lines.length) * 100) : 0;
    el.edPos.textContent = `${curLine + 1}:${curCol + 1}  ${curLine === 0 ? 'Top' : pct >= 100 ? 'Bot' : pct + '%'}`;
    const bodyEl = el.edCode.parentElement;
    bodyEl.scrollTop = bodyEl.scrollHeight;
    const cur = el.edCode.querySelector('.cur');
    if (cur) { const r = cur.getBoundingClientRect(); eye.lookAt(r.left, r.top); }
  }

  async function openFile(snip) {
    edState = { lines: snip.code.split('\n'), lang: snip.lang, shown: 0 };
    edState.tokens = edState.lines.map((l) => tokenize(l, snip.lang));
    edState.total = snip.code.length;
    el.edTab.textContent = `-- ${snip.path} --`;
    el.edFile.textContent = snip.path;
    el.edMode.textContent = 'INSERT'; el.edMode.className = 'mode ins';
    const dur = 2600, start = performance.now();
    let lastPress = 0;
    while (alive()) {
      const p = Math.min(1, (performance.now() - start) / dur);
      const eased = p < 1 ? p * (0.85 + 0.15 * Math.sin(p * 30)) : 1;
      const prev = edState.shown;
      edState.shown = Math.floor(eased * edState.total);
      if (edState.shown > prev && performance.now() - lastPress > 55) { deck.press(snip.code[edState.shown - 1] === ' ' ? ' ' : snip.code[edState.shown - 1]); lastPress = performance.now(); }
      drawEditor();
      if (p >= 1) break;
      await new Promise(requestAnimationFrame);
    }
    el.edMode.textContent = 'NORMAL'; el.edMode.className = 'mode';
  }

  async function edCommand(text, run) {
    if (!alive()) return;
    el.edMode.textContent = 'COMMAND'; el.edMode.className = 'mode cmd';
    el.edCmd.textContent = ':';
    deck.press(':');
    await typeInto(el.edCmd, text, 48);
    await sleep(260);
    if (!alive()) return;
    deck.press('Enter');
    run && run();
    el.edMode.textContent = 'NORMAL'; el.edMode.className = 'mode';
  }

  function spawnEye() {
    if (!el.eyeWrap.hidden) return;
    el.eyeWrap.hidden = false;
    el.eyeWrap.classList.add('spawn');
    eye.resize();
  }

  async function runIntro() {
    const snips = [...window.VL_SNIPPETS].sort(() => Math.random() - 0.5);
    await sleep(650);
    await typeInto(el.shellCmd, 'nvim', 120);
    await sleep(380);
    if (!alive()) return;
    deck.press('Enter');
    el.shell.hidden = true; el.editor.hidden = false;
    let i = 0;
    while (alive()) {
      await openFile(snips[i % snips.length]);
      await sleep(700);
      if (i === 0) { await edCommand('!./eye --track', spawnEye); await sleep(1500); }
      await edCommand('colorscheme ' + nextDark(), () => applyPalette(darkNames[cycleIdx]));
      if (i === 1) el.btnEnter.classList.add('pulse');
      await sleep(2600);
      if (!alive()) return;
      await edCommand('e ' + snips[(i + 1) % snips.length].path.replace('~/Projects/', ''), null);
      await sleep(250);
      i++;
    }
  }

  /* ==================================================================
     STAGE SWITCH
     ================================================================== */
  let siteBuilt = false;
  function showSite(initial) {
    introAlive = false;
    el.intro.hidden = true; el.site.hidden = false;
    body.dataset.stage = 'site';
    el.eyeWrap.hidden = false;
    el.site.classList.add('reveal');
    if (!siteBuilt) buildSite(initial);
    setTimeout(() => eye.resize(), 760);
    setTimeout(() => { eye.resize(); vine && vine.resize(); }, 50);
  }
  function goSite() {
    if (body.dataset.stage === 'site' || goSite.busy) return;
    goSite.busy = true;
    introAlive = false;
    FX.glitch(el.glitch, { onMid: () => showSite(), onEnd: () => (goSite.busy = false) });
  }

  /* ==================================================================
     SITE · WHEEL
     ================================================================== */
  const STEP = 7.6;            // degrees between cards
  const R = 560;               // wheel radius
  let pos = 0, target = 0, selected = -1, selTimer = 0;
  const wrap = (i) => ((i % N) + N) % N;
  const circ = (i, p) => { let d = i - p; d = ((d % N) + N) % N; if (d > N / 2) d -= N; return d; };
  const mobile = () => matchMedia('(max-width: 720px)').matches;

  function logoSVG() { return $('.logo').outerHTML.replace('class="logo"', ''); }
  function thumbFor(item) {
    if (item.id === 'whoami') return `<div class="th-logo">${logoSVG()}</div>`;
    if (item.id === 'themes') return `<div class="th-stripes">${themes.map((t) => `<i style="background:${PALETTES[t.palette].acc}"></i><i style="background:${PALETTES[t.palette].bg}"></i>`).join('')}</div>`;
    if (item.id === 'more') return `<div class="th-tree">${['o─┬─ ~/Projects', ...more.slice(0, 4).map((r, k, a) => '  ' + (k === a.length - 1 ? '└─ ' : '├─ ') + esc(r.name.slice(0, 18)))].join('\n')}</div>`;
    if (item.id === 'stack') return `<div class="th-grid">${['Rs', 'Go', 'Lua', 'C', 'Qml', 'Css', 'Js', 'Sh', 'Py', 'Hy', 'Ar', 'Wb'].map((g) => `<span>${g}</span>`).join('')}</div>`;
    const img = item.repo?.images?.[0];
    if (img) return `<img src="${esc(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'th-bar',innerHTML:'<b></b><b></b><b></b><b></b>'}))">`;
    return `<div class="th-bar"><b></b><b></b><b></b><b></b></div>`;
  }

  function buildWheel() {
    el.cards.innerHTML = ITEMS.map((it, i) => `<div class="card" role="option" data-i="${i}" title="${esc(it.label)}"><div class="thumb">${thumbFor(it)}</div><span class="lbl">${esc(it.label)}</span></div>`).join('');
    vine = new FX.Vine(el.vine);
    let drag = null;
    el.wheel.addEventListener('pointerdown', (e) => {
      if (mobile()) return;
      drag = { y: e.clientY, pos, moved: false, id: e.pointerId };
      el.wheel.setPointerCapture(e.pointerId);
      el.wheel.classList.add('drag');
    });
    el.wheel.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dy = e.clientY - drag.y;
      if (Math.abs(dy) > 4) drag.moved = true;
      pos = drag.pos - dy / 74; target = pos;
    });
    const end = (e) => {
      if (!drag) return;
      el.wheel.classList.remove('drag');
      if (!drag.moved) {
        const c = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.classList?.contains('card'));
        if (c) { const i = +c.dataset.i; target = pos + circ(i, pos); }
      } else target = Math.round(pos);
      drag = null;
    };
    el.wheel.addEventListener('pointerup', end);
    el.wheel.addEventListener('pointercancel', end);
    let acc = 0, accT = 0;
    el.wheel.addEventListener('wheel', (e) => {
      if (mobile()) return;
      e.preventDefault();
      acc += e.deltaY; clearTimeout(accT); accT = setTimeout(() => (acc = 0), 220);
      while (Math.abs(acc) >= 48) { target += Math.sign(acc); acc -= Math.sign(acc) * 48; }
    }, { passive: false });
    el.cards.addEventListener('click', (e) => {
      if (!mobile()) return;
      const c = e.target.closest('.card'); if (c) select(+c.dataset.i);
    });
  }

  function layoutWheel(now) {
    const cards = el.cards.children;
    if (mobile()) return;
    const h = el.wheel.clientHeight, cy = h / 2, cx = 74 - R;
    for (let i = 0; i < cards.length; i++) {
      const d = circ(i, pos);
      const th = (d * STEP * Math.PI) / 180;
      const c = cards[i];
      const ad = Math.abs(d);
      if (ad > 5.5) { c.style.opacity = 0; c.style.pointerEvents = 'none'; continue; }
      const ch = c.offsetHeight;
      const x = cx + R * Math.cos(th), y = cy + R * Math.sin(th) - ch / 2;
      c.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(d * STEP * 0.9).toFixed(2)}deg)`;
      c.style.opacity = Math.max(0, 1 - ad * 0.16).toFixed(3);
      c.style.pointerEvents = '';
      c.style.zIndex = 10 - Math.round(ad);
    }
    vine && vine.draw(now, pos * STEP, R, cx);
  }

  let pending = -1;
  function select(i, { immediate = false, fromHash = false } = {}) {
    i = wrap(i);
    if (mobile()) { target = pos = i; }
    if (immediate) { pos = target = i; }
    pending = i;
    clearTimeout(selTimer);
    const run = () => {
      if (selected === i && !immediate) return;
      selected = i;
      [...el.cards.children].forEach((c, k) => c.classList.toggle('sel', k === i));
      if (mobile()) el.cards.children[i]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      const it = ITEMS[i];
      if (!fromHash) history.replaceState(null, '', '#' + it.id);
      renderSection(it);
    };
    if (immediate || mobile()) run(); else selTimer = setTimeout(run, 170);
  }

  /* ==================================================================
     SITE · TERMINAL
     ================================================================== */
  let runId = 0;
  let shots = null;          // active shots viewer (for ←/→)
  let currentItem = null;

  const prompt = (path, branch) => `<div class="pr"><span class="u">${BRAND.user}</span>@${BRAND.host} <span class="p">${esc(path)}</span>${branch ? ` <span class="b">(${branch})</span>` : ''}</div>`;
  const pathFor = (it) => it.repo ? `~/P/${it.repo.name}` : it.id === 'whoami' ? '~' : `~/${it.id}`;

  function bar(frac, n = 15) {
    const on = frac > 0 ? Math.max(1, Math.round(frac * n)) : 0;
    return `<span class="bar-on">${'█'.repeat(on)}</span><span class="bar-off">${'░'.repeat(n - on)}</span>`;
  }
  const kv = (k, v, extra = '') => `<span class="k">${k.padEnd(8)}</span> <span class="v">${v}</span>${extra}`;

  function scrollTerm() { el.termBody.scrollTop = el.termBody.scrollHeight; }

  async function typeCmd(node, text, id) {
    node.innerHTML = '<span class="txt"></span><span class="typed-caret"></span>';
    const t = node.firstChild;
    for (const ch of text) {
      if (id !== runId) return false;
      t.textContent += ch; deck.press(ch);
      await sleep(16 + Math.random() * 30);
    }
    await sleep(120);
    node.lastChild.remove();
    deck.press('Enter');
    return id === runId;
  }
  function printLines(out, html) {
    html.split('\n').forEach((l, i) => {
      const s = document.createElement('span'); s.className = 'ln'; s.innerHTML = l || ' ';
      s.style.animationDelay = i * 16 + 'ms'; out.appendChild(s);
    });
  }

  async function runScript(item, blocks, { append = false } = {}) {
    const id = ++runId;
    if (!append) { el.termBody.innerHTML = ''; shots = null; }
    el.termBody.querySelector('.blk.live')?.remove();
    for (const b of blocks) {
      if (id !== runId) return;
      const blk = document.createElement('div'); blk.className = 'blk';
      blk.innerHTML = prompt(pathFor(item), item.repo ? 'main' : '') + '<div class="cmd"></div><div class="out"></div>';
      el.termBody.appendChild(blk); scrollTerm();
      if (!(await typeCmd(blk.querySelector('.cmd'), b.cmd, id))) return;
      const out = blk.querySelector('.out');
      if (typeof b.out === 'function') b.out(out); else if (b.out) printLines(out, b.out);
      scrollTerm();
      await sleep(b.wait ?? 160);
    }
    if (id !== runId) return;
    liveLine(item);
  }

  function liveLine(item) {
    const blk = document.createElement('div'); blk.className = 'blk live';
    blk.innerHTML = prompt(pathFor(item), item.repo ? 'main' : '') + '<label class="cmdline"><input id="cmd" autocomplete="off" spellcheck="false" placeholder="type help, or press :" aria-label="command"></label>';
    el.termBody.appendChild(blk); scrollTerm();
  }

  // ---------- shots viewer ----------
  function makeShots(images, label) {
    const wrapEl = document.createElement('div'); wrapEl.className = 'shots';
    let list = [...images], i = 0;
    wrapEl.innerHTML = `<div class="shots-head"><span class="t"></span><span class="d">←→ shot · click to zoom</span></div><div class="frame click"><div class="load">loading shot…</div></div><div class="pager"></div>`;
    const frame = wrapEl.querySelector('.frame'), pager = wrapEl.querySelector('.pager'), head = wrapEl.querySelector('.t');
    const imgs = list.map((src) => {
      const im = new Image(); im.alt = `${label} screenshot`; im.referrerPolicy = 'no-referrer'; im.decoding = 'async'; im.src = src;
      im.onload = () => { if (list[i] === src) frame.querySelector('.load')?.remove(); };
      im.onerror = () => { const k = list.indexOf(src); if (k < 0) return; list.splice(k, 1); imgs.splice(imgs.indexOf(im), 1); im.remove(); if (!list.length) { frame.innerHTML = '<div class="load">shots unavailable — open the repo ↗</div>'; pager.innerHTML = ''; head.textContent = ''; return; } go(Math.min(i, list.length - 1)); };
      frame.appendChild(im); return im;
    });
    function go(n) {
      if (!list.length) return;
      i = (n + list.length) % list.length;
      imgs.forEach((im, k) => im.classList.toggle('on', k === i));
      if (imgs[i]?.complete && imgs[i].naturalWidth) frame.querySelector('.load')?.remove();
      head.textContent = `${label}  ${i + 1}/${list.length}`;
      pager.innerHTML = list.map((_, k) => `<button class="${k === i ? 'on' : ''}" data-k="${k}">${k + 1}</button>`).join('');
    }
    pager.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go(+b.dataset.k); });
    frame.addEventListener('click', () => { const im = imgs[i]; if (im?.naturalWidth) lightbox(im.src); });
    go(0);
    return { el: wrapEl, next: () => go(i + 1), prev: () => go(i - 1) };
  }
  function lightbox(src) {
    const lb = document.createElement('div'); lb.className = 'lightbox';
    lb.innerHTML = `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer">`;
    lb.addEventListener('click', () => lb.remove());
    document.body.appendChild(lb);
  }

  // ---------- sections ----------
  function renderSection(it) {
    currentItem = it;
    renderStats();
    if (it.id === 'whoami') return secWhoami(it);
    if (it.id === 'themes') return secThemes(it);
    if (it.id === 'more') return secMore(it);
    if (it.id === 'stack') return secStack(it);
    return secProject(it);
  }

  function secWhoami(it) {
    el.termTitle.textContent = `fish — ~ · ${BRAND.user}`;
    const first = own.map((r) => r.created).sort()[0];
    const last = own.map((r) => r.pushed).sort().pop();
    const langs = new Set(own.map((r) => r.lang).filter(Boolean));
    runScript(it, [
      {
        cmd: `./ridge --word ${BRAND.word}`, wait: 260,
        out: (o) => {
          o.innerHTML = `<div class="art"><div class="art-head"><span><b>${BRAND.word}</b>  ${fmt(SRC.followers)} followers · ${own.length} repos · ${new Date().getFullYear()}</span><span>section A–A</span></div><canvas></canvas><div class="art-foot"><span>ridges 46 · peak 1.00 · lift ${fmt(totalStars)}★</span><span>scale 1:1</span></div></div>`;
          FX.contour(o.querySelector('canvas'), BRAND.word);
        },
      },
      { cmd: 'whoami', out: `${esc(BRAND.bio)}\n<span class="credit">Most projects on this wheel are copies of open-source work by <a href="https://github.com/HANCORE-linux" target="_blank" rel="noopener">HANCORE-linux</a>, kept with their licenses and full history; each one links to its original.</span>` },
      {
        cmd: `fetch ${SRC.login}`,
        out: [
          kv('followers', fmt(SRC.followers)),
          kv('stars', fmt(totalStars), `  <span class="d">themes ${fmt(themeStars)} · tools ${fmt(totalStars - themeStars)}</span>`),
          kv('repos', fmt(own.length), forks.length ? `  <span class="d">+ ${forks.length} forks</span>` : ''),
          kv('themes', themes.length, `  <span class="d">palettes live-loadable · try :theme</span>`),
          kv('langs', langs.size, `  <span class="d">${[...langs].join(' · ')}</span>`),
          `<span class="k">active  </span> <span class="t">${first}</span> <span class="d">→</span> <span class="t">${last}</span>`,
        ].join('\n'),
      },
      { cmd: 'ls links/', out: BRAND.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('   ') + `   <span class="d">·  :help for commands</span>` },
    ]);
  }

  function secProject(it) {
    const r = it.repo;
    el.termTitle.textContent = `fish — ~/Projects/${r.name}`;
    const pct = totalStars ? r.stars / totalStars : 0;
    const blocks = [
      {
        cmd: `fetch ${r.name}`,
        out: [
          `<span class="t">${esc(r.name)}</span>  ${credit(r)}`,
          esc(r.desc || 'no description'),
          '',
          kv('stars', String(r.stars).padStart(5), `  ${bar(pct)}  <span class="d">${Math.round(pct * 100)}% of all stars</span>`),
          kv('forks', String(r.forks).padStart(5)),
          `<span class="k">lang    </span> <span class="a">${esc(r.lang || '—')}</span>${r.license ? `  <span class="d">${esc(r.license === 'NOASSERTION' ? 'custom license' : r.license)}</span>` : ''}`,
          r.topics.length ? `<span class="k">topics  </span> ${r.topics.slice(0, 6).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}` : '',
          `<span class="k">since   </span> <span class="t">${r.created}</span>  <span class="d">pushed</span> <span class="t">${r.pushed}</span>`,
          r.homepage ? `<span class="k">home    </span> <a href="${esc(r.homepage)}" target="_blank" rel="noopener">${esc(r.homepage.replace(/^https?:\/\//, ''))}</a>` : '',
        ].filter((l) => l !== '' || true).join('\n').replace(/\n\n\n/g, '\n\n'),
      },
    ];
    if (r.images.length) blocks.push({ cmd: 'ls shots/', out: (o) => { shots = makeShots(r.images, r.name); o.appendChild(shots.el); } });
    else blocks.push({ cmd: 'ls shots/', out: '<span class="d">no screenshots in the README; the code speaks for itself ↓</span>' });
    blocks.push({ cmd: `open ${r.url.replace('https://', '')}`, out: `<a href="${esc(r.url)}" target="_blank" rel="noopener">↗ ${esc(r.url.replace('https://', ''))}</a>  <span class="d">(↩ enter)</span>${r.upstream ? `\n<a href="${esc(r.upstream.url)}" target="_blank" rel="noopener">↗ original: ${esc(r.upstream.url.replace('https://', ''))}</a>` : ''}` });
    runScript(it, blocks);
  }

  function themeRow(r, k) {
    const p = PALETTES[r.palette];
    return `<div class="row${currentPalette === r.palette ? ' on' : ''}" data-theme="${esc(r.palette)}" style="animation-delay:${k * 22}ms" title="apply ${esc(r.palette)}"><span class="g">*</span><span class="dt">${r.created}</span><span class="nm">${esc(r.palette)}</span><span class="sw">${p.swatch.slice(0, 6).map((c) => `<i style="background:${c}"></i>`).join('')}</span><span class="st">★${r.stars}</span></div>`;
  }
  function secThemes(it) {
    el.termTitle.textContent = `themes/ — ${themes.length} theme${themes.length === 1 ? '' : 's'} · palettes from colors.toml`;
    const first = (themes.map((r) => r.created).sort()[0] || '—').slice(0, 7);
    const last = (themes.map((r) => r.pushed).sort().pop() || '—').slice(0, 7);
    runScript(it, [
      { cmd: 'fetch themes/', out: [kv('stars', String(themeStars).padStart(5), `  ${bar(totalStars ? themeStars / totalStars : 0)}  <span class="d">${totalStars ? Math.round((themeStars / totalStars) * 100) : 0}% of all stars</span>`), kv('forks', String(themes.reduce((s, r) => s + r.forks, 0)).padStart(5)), `<span class="k">since   </span> <span class="t">${first}</span>  <span class="d">pushed</span> <span class="t">${last}</span>`].join('\n') },
      {
        cmd: 'git log --graph themes/', wait: 200,
        out: (o) => {
          o.innerHTML = `<div class="glog">${themes.map(themeRow).join('')}</div><div class="d" style="margin-top:6px">click a row to apply it to this site · <span class="a">:theme voidline</span> resets</div>`;
          o.querySelector('.glog').addEventListener('click', (e) => { const row = e.target.closest('.row'); if (row) previewTheme(row.dataset.theme, it); });
        },
      },
    ]);
  }
  function previewTheme(name, it) {
    const r = themes.find((t) => t.palette === name); if (!r) return;
    applyPalette(name, true);
    document.querySelectorAll('.glog .row').forEach((row) => row.classList.toggle('on', row.dataset.theme === name));
    const blocks = [{ cmd: `theme --apply ${name}`, out: `<span class="t">${esc(name)}</span>  ${credit(r)}\n${esc(r.desc || '')}` }];
    if (r.images.length) blocks.push({ cmd: 'ls shots/', out: (o) => { shots = makeShots(r.images, name); o.appendChild(shots.el); } });
    blocks.push({ cmd: `open ${r.url.replace('https://', '')}`, out: `<a href="${esc(r.url)}" target="_blank" rel="noopener">↗ ${esc(r.url.replace('https://', ''))}</a>` });
    el.termBody.querySelectorAll('.blk.theme-preview').forEach((b) => b.remove());
    const mark = el.termBody.children.length;
    runScript(it, blocks, { append: true }).then(() => {});
    // tag appended blocks so the next preview replaces them
    const tag = () => [...el.termBody.children].slice(mark).forEach((b) => b.classList.add('theme-preview'));
    const iv = setInterval(tag, 120); setTimeout(() => clearInterval(iv), 3000);
  }

  function secMore(it) {
    el.termTitle.textContent = `more/ — ${more.length} other repos`;
    runScript(it, [
      { cmd: 'ls -l ~/Projects/more/', out: more.length ? more.map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name.padEnd(26))}</a> <span class="d">${esc(r.desc || r.homepage || r.lang || '—')}${r.fork ? ' · fork' : ''}</span>`).join('\n') : '<span class="d">nothing here yet</span>' },
      { cmd: `open github.com/${SRC.login}`, out: `<a href="${esc(SRC.url)}" target="_blank" rel="noopener">↗ ${esc(SRC.url.replace('https://', ''))}</a>  <span class="d">every public repo</span>` },
    ]);
  }
  function credit(r) {
    return r.upstream
      ? `<span class="credit">original: <a href="${esc(r.upstream.url)}" target="_blank" rel="noopener">${esc(r.upstream.name)}</a></span>`
      : `<span class="credit">by ${esc(SRC.login)}</span>`;
  }

  function secStack(it) {
    el.termTitle.textContent = 'stack/ — what the projects are made of';
    const langs = {};
    own.forEach((r) => { if (!r.lang) return; (langs[r.lang] ||= { n: 0, s: 0 }); langs[r.lang].n++; langs[r.lang].s += r.stars; });
    const rows = Object.entries(langs).sort((a, b) => b[1].s - a[1].s);
    const maxS = Math.max(1, ...rows.map((r) => r[1].s));
    runScript(it, [
      {
        cmd: 'tokei --by-stars ~/Projects',
        out: (o) => { o.innerHTML = rows.map(([l, v], k) => `<div class="lang-row"><span class="a">${esc(l)}</span><span class="bar"><i style="width:${Math.max(2, (v.s / maxS) * 100)}%;animation-delay:${k * 70}ms"></i></span><span><span class="v">${fmt(v.s)}★</span> <span class="d">${v.n}r</span></span></div>`).join(''); },
      },
      { cmd: 'cat ~/.config/stack', out: ['Arch Linux', 'Omarchy', 'Hyprland', 'Quickshell', 'QML', 'Waybar', 'Rust', 'Go', 'Lua', 'C', 'CSS', 'JavaScript', 'Bubble Tea'].map((s) => `<span class="chip">${s}</span>`).join('') },
    ]);
  }

  // ---------- statbar ----------
  function stat(label, val, txt) { return `<div><small>${label}</small><b class="${txt ? 'txt' : ''}">${val}</b></div>`; }
  function renderStats() {
    const it = currentItem; if (!it) return;
    el.sbName.textContent = it.repo ? it.repo.name.toUpperCase() : it.id === 'whoami' ? BRAND.name : it.label.toUpperCase();
    let h = '';
    if (it.id === 'whoami') h = stat('REPOS', own.length) + stat('STARS', fmt(totalStars)) + stat('FOLLOWERS', fmt(SRC.followers));
    else if (it.id === 'themes') h = stat('THEMES', themes.length) + stat('STARS', fmt(themeStars)) + stat('APPLIED', esc(currentPalette), true);
    else if (it.id === 'more') h = stat('REPOS', more.length) + stat('FORKS', forks.length);
    else if (it.id === 'stack') h = stat('LANGS', new Set(own.map((r) => r.lang).filter(Boolean)).size) + stat('REPOS', own.length) + stat('PALETTE', esc(currentPalette), true);
    else h = stat('STARS', it.repo.stars) + stat('FORKS', it.repo.forks) + stat('LANG', esc(it.repo.lang || '—'), true);
    el.sbStats.innerHTML = h;
    [...el.spark.children].forEach((b) => b.classList.toggle('on', it.repo ? b.dataset.n === it.repo.name : it.id === 'themes' && !!byName[b.dataset.n.toLowerCase()]?.palette));
  }
  function buildSpark() {
    const list = [...own].sort((a, b) => a.created.localeCompare(b.created));
    const max = Math.sqrt(Math.max(1, ...list.map((r) => r.stars)));
    el.spark.innerHTML = list.map((r) => `<i data-n="${esc(r.name)}" title="${esc(r.name)} · ★${r.stars}" style="height:${Math.max(8, (Math.sqrt(r.stars) / max) * 100)}%"></i>`).join('');
    el.sbTotal.textContent = fmt(totalStars);
    el.spark.addEventListener('click', (e) => {
      const n = e.target.dataset?.n; if (!n) return;
      const i = ITEMS.findIndex((x) => x.id === n);
      if (i >= 0) return goto(i);
      const r = byName[n.toLowerCase()];
      if (r?.palette) { goto(ITEMS.findIndex((x) => x.id === 'themes')); setTimeout(() => previewTheme(r.palette, ITEMS.find((x) => x.id === 'themes')), 1400); }
      else if (r) window.open(r.url, '_blank', 'noopener');
    });
  }

  function goto(i) { target = pos + circ(wrap(i), pos); if (mobile()) select(i); }

  function buildSite(initialHash) {
    siteBuilt = true;
    buildWheel(); buildSpark();
    const h = decodeURIComponent((initialHash ?? location.hash).slice(1)).toLowerCase();
    let i = ITEMS.findIndex((x) => x.id.toLowerCase() === h);
    if (i < 0) i = 0;
    select(i, { immediate: true });
  }

  /* ==================================================================
     COMMANDS
     ================================================================== */
  function findItem(q) {
    q = q.toLowerCase().replace(/\/$/, '');
    return ITEMS.findIndex((x) => x.id.toLowerCase() === q) >= 0 ? ITEMS.findIndex((x) => x.id.toLowerCase() === q) : ITEMS.findIndex((x) => x.id.toLowerCase().includes(q));
  }
  function echo(cmd, html) {
    const live = el.termBody.querySelector('.blk.live');
    const blk = document.createElement('div'); blk.className = 'blk';
    blk.innerHTML = prompt(pathFor(currentItem), currentItem.repo ? 'main' : '') + `<div class="cmd">${esc(cmd)}</div><div class="out"></div>`;
    printLines(blk.querySelector('.out'), html);
    el.termBody.insertBefore(blk, live); scrollTerm();
  }
  function runCommand(raw) {
    const line = raw.trim().replace(/^:/, '');
    if (!line) return;
    const [cmd, ...args] = line.split(/\s+/);
    const arg = args.join(' ');
    switch (cmd.toLowerCase()) {
      case 'help': case '?':
        return echo(line, [
          '<span class="t">commands</span>',
          '<span class="a">ls</span>               list everything on the wheel',
          '<span class="a">cd</span> <span class="d">&lt;name&gt;</span>        jump to a project (fuzzy)',
          '<span class="a">open</span>             open the current repo on GitHub',
          '<span class="a">theme</span> <span class="d">[name]</span>     list / apply a colorscheme',
          '<span class="a">next</span> · <span class="a">prev</span>      turn the wheel',
          '<span class="a">clear</span>            clear the screen',
          '<span class="a">intro</span>            replay the boot sequence',
          '<span class="d">keys: ↑↓ project · ←→ shot · ↩ open · : focus · esc blur</span>',
        ].join('\n'));
      case 'ls': return echo(line, ITEMS.map((x) => (x.repo ? `<span class="t">${esc(x.id)}</span>  <span class="d">★${x.repo.stars}</span>` : `<span class="a">${esc(x.label)}</span>`)).join('\n'));
      case 'cd': case 'goto': case 'fetch': {
        if (!arg || arg === '~') return goto(0);
        const i = findItem(arg);
        if (i < 0) { const r = byName[arg.toLowerCase()] || D.repos.find((x) => x.name.toLowerCase().includes(arg.toLowerCase())); if (r) return echo(line, `<a href="${esc(r.url)}" target="_blank" rel="noopener">↗ ${esc(r.name)}</a> <span class="d">${esc(r.desc)}</span>`); return echo(line, `cd: no such project: ${esc(arg)}`); }
        return goto(i);
      }
      case 'open': {
        const r = arg ? (byName[arg.toLowerCase()] || D.repos.find((x) => x.name.toLowerCase().includes(arg.toLowerCase()))) : currentItem.repo;
        const url = r ? r.url : SRC.url;
        window.open(url, '_blank', 'noopener');
        return echo(line, `<span class="d">opening</span> <a href="${esc(url)}" target="_blank" rel="noopener">${esc(url.replace('https://', ''))}</a>`);
      }
      case 'theme': case 'colorscheme': {
        if (!arg) return echo(line, `<span class="d">current:</span> <span class="a">${esc(currentPalette)}</span>\n` + Object.keys(PALETTES).map((k) => (k === currentPalette ? `<span class="a">${k}</span>` : k)).join('  '));
        const name = arg === 'reset' ? 'voidline' : Object.keys(PALETTES).find((k) => k === arg.toLowerCase()) || Object.keys(PALETTES).find((k) => k.includes(arg.toLowerCase()));
        if (!name) return echo(line, `theme: unknown colorscheme ${esc(arg)}`);
        applyPalette(name, true);
        document.querySelectorAll('.glog .row').forEach((row) => row.classList.toggle('on', row.dataset.theme === name));
        return echo(line, `<span class="d">colorscheme →</span> <span class="a">${esc(name)}</span>${PALETTES[name]?.repo ? ` <span class="credit">(from ${esc(PALETTES[name].repo)})</span>` : ''}`);
      }
      case 'next': case 'j': target += 1; return;
      case 'prev': case 'k': target -= 1; return;
      case 'clear': case 'cls': el.termBody.querySelectorAll('.blk:not(.live)').forEach((b) => b.remove()); return;
      case 'intro': case 'exit': case 'q': case 'logout':
        history.replaceState(null, '', location.pathname); location.reload(); return;
      case 'whoami': case 'themes': case 'stack': case 'more': case 'forks': return goto(findItem(cmd === 'forks' ? 'more' : cmd));
      case 'sudo': return echo(line, `<span class="v">${BRAND.user} is not in the sudoers file. This incident will be reported.</span>`);
      case 'rm': return echo(line, '<span class="d">nice try.</span>');
      case 'date': return echo(line, new Date().toString());
      case 'pwd': return echo(line, pathFor(currentItem).replace('~/P/', '/home/' + BRAND.user + '/Projects/').replace(/^~/, '/home/' + BRAND.user));
      default: return echo(line, `fish: Unknown command: <span class="v">${esc(cmd)}</span>  <span class="d">try help</span>`);
    }
  }

  /* ==================================================================
     INPUT
     ================================================================== */
  addEventListener('keydown', (e) => {
    if (document.querySelector('.lightbox')) { if (e.key === 'Escape' || e.key === 'Enter') { document.querySelector('.lightbox').remove(); e.preventDefault(); } return; }
    if (body.dataset.stage === 'intro') {
      if (e.key === 'Enter') { e.preventDefault(); goSite(); }
      return;
    }
    const input = $('#cmd');
    const inInput = document.activeElement === input;
    if (inInput) {
      if (e.key === 'Enter') { e.preventDefault(); const v = input.value; input.value = ''; runCommand(v); setTimeout(() => $('#cmd')?.focus(), 0); return; }
      if (e.key === 'Escape') { input.blur(); return; }
      if (input.value) return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowDown': case 'j': if (inInput && e.key === 'j') return; e.preventDefault(); target += 1; break;
      case 'ArrowUp': case 'k': if (inInput && e.key === 'k') return; e.preventDefault(); target -= 1; break;
      case 'ArrowRight': if (shots) { e.preventDefault(); shots.next(); } break;
      case 'ArrowLeft': if (shots) { e.preventDefault(); shots.prev(); } break;
      case 'Enter': if (!inInput && currentItem?.repo) window.open(currentItem.repo.url, '_blank', 'noopener'); break;
      case ':': case '/': if (!inInput && input) { e.preventDefault(); input.focus(); } break;
    }
  });
  el.termBody.addEventListener('click', (e) => { if (e.target === el.termBody) $('#cmd')?.focus(); });

  el.btnEnter.addEventListener('click', goSite);
  el.btnTheme.addEventListener('click', () => { const n = nextDark(); applyPalette(n); el.edCmd.textContent = ':colorscheme ' + n; });
  $('#brand').addEventListener('click', (e) => { e.preventDefault(); if (body.dataset.stage === 'site') goto(0); else goSite(); });
  addEventListener('hashchange', () => {
    if (body.dataset.stage !== 'site') return showSite(location.hash);
    const i = ITEMS.findIndex((x) => x.id.toLowerCase() === decodeURIComponent(location.hash.slice(1)).toLowerCase());
    if (i >= 0 && i !== selected) goto(i);
  });
  addEventListener('resize', () => { vine && vine.resize(); });

  /* ==================================================================
     LOOP
     ================================================================== */
  function loop(now) {
    const eyeOn = !el.eyeWrap.hidden && getComputedStyle(el.eyeWrap).display !== 'none';
    if (eyeOn) eye.tick(now);
    if (getComputedStyle($('#deck')).display !== 'none') deck.tick(now);
    if (body.dataset.stage === 'site') {
      if (!mobile()) {
        pos += (target - pos) * 0.16;
        if (Math.abs(target - pos) < 0.001) pos = target;
        const idx = wrap(Math.round(target));
        if (idx !== selected && idx !== pending) select(idx);
      }
      layoutWheel(now);
      // tether + gaze: eye looks at the terminal caret
      const caret = el.termBody.querySelector('.typed-caret') || $('#cmd');
      if (caret && eyeOn) {
        const r = caret.getBoundingClientRect();
        const tx = r.left + (caret.id === 'cmd' ? Math.min(caret.value.length * 7.6, r.width) : 0), ty = r.top + r.height / 2;
        eye.lookAt(tx, ty);
        const p = eye.pupilScreen();
        el.tether.setAttribute('x1', p.x); el.tether.setAttribute('y1', p.y);
        el.tether.setAttribute('x2', tx); el.tether.setAttribute('y2', ty);
        el.tether.classList.toggle('on', r.top > 40 && r.bottom < innerHeight);
      }
    }
    requestAnimationFrame(loop);
  }

  // clock / date
  const tickClock = () => { const d = new Date(); el.clock.textContent = d.toTimeString().slice(0, 5); el.today.textContent = d.toISOString().slice(0, 10); };
  tickClock(); setInterval(tickClock, 15000);

  /* ==================================================================
     BOOT
     ================================================================== */
  requestAnimationFrame(loop);
  if (location.hash.length > 1) {
    const saved = store.get('vl.palette'); if (saved) applyPalette(saved);
    showSite(location.hash);
  } else {
    runIntro();
  }
  window.VOIDLINE = { goSite, applyPalette, runCommand, ITEMS };
})();
