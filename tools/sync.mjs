// Re-generates js/data.js from the public GitHub API.
// Usage:  node tools/sync.mjs            (run from the voidline/ folder)
// Optional: set GITHUB_TOKEN to avoid the 60 req/h anonymous rate limit.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const SOURCE = 'hassanahmed3286';         // GitHub account whose projects are showcased
// Display names for repos whose GitHub name differs from how the site should show them.
// (Safe to leave in place after the repo is renamed on GitHub.)
const ALIAS = {
  'OmaQ-must-stay-GPL-3.0-': 'OmaQ',
  '-mechanoonna-': 'omarchy-mechanoonna-theme',
  '-batou-': 'omarchy-batou-theme',
};
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const H = { 'User-Agent': 'voidline-sync', Accept: 'application/vnd.github+json' };
if (process.env.GITHUB_TOKEN) H.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const retry = async (fn, n = 4) => {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) { if (i >= n) throw e; await new Promise((r) => setTimeout(r, 800 * (i + 1))); }
  }
};
const json = (u) => retry(async () => {
  const r = await fetch(u, { headers: H });
  if (!r.ok) throw new Error(`${u} → ${r.status}`);
  return r.json();
});
const text = (u) => retry(async () => {
  const r = await fetch(u, { headers: { 'User-Agent': H['User-Agent'] } });
  return r.ok ? r.text() : null;
});

const SKIP_IMG = /shields\.io|badge|star-history|api\.star|komarev|visitor|ko-fi|buymeacoffee|discord|wordmark|bio-narrow|label-subtitle|logo-light|icon\.svg/i;

function readmeImages(md, repo, branch) {
  const found = new Set();
  for (const m of md.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)) found.add(m[1]);
  for (const m of md.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) found.add(m[1]);
  return [...found]
    .filter((u) => !SKIP_IMG.test(u))
    .map((u) => /^https?:/.test(u)
      ? u.replace(`github.com/${SOURCE}/${repo}/blob/`, `raw.githubusercontent.com/${SOURCE}/${repo}/`).replace(/\?raw=true$/, '')
      : `https://raw.githubusercontent.com/${SOURCE}/${repo}/${branch}/${u.replace(/^\.?\//, '')}`)
    .slice(0, 6);
}

// --- colour helpers for theme palettes -------------------------------------
const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
const lum = (h) => { const [r, g, b] = hex(h).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const sat = (h) => { const c = hex(h); const mx = Math.max(...c), mn = Math.min(...c); return mx === 0 ? 0 : (mx - mn) / mx; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

function palette(toml) {
  const kv = {};
  for (const m of toml.matchAll(/^\s*([a-z_0-9]+)\s*=\s*"(#[0-9a-fA-F]{3,8})"/gm)) kv[m[1]] = m[2].slice(0, 7);
  const bg = kv.background, fg = kv.foreground;
  if (!bg || !fg) return null;
  const cands = [kv.accent, kv.cursor, kv.color5, kv.color4, kv.color6, kv.color2, kv.color3].filter(Boolean);
  const acc = cands.map((c) => [c, sat(c) * 0.6 + Math.min(contrast(c, bg), 7) / 7]).sort((a, b) => b[1] - a[1])[0]?.[0] || fg;
  const hotC = [kv.color1, kv.red, kv.color9, kv.color5].filter(Boolean).filter((c) => contrast(c, bg) > 2.2);
  return {
    bg, fg,
    dim: kv.muted || kv.color8 || fg,
    acc,
    hot: hotC[0] || acc,
    c2: kv.color2 || acc, c4: kv.color4 || acc, c5: kv.color5 || acc, c6: kv.color6 || acc,
    mode: (kv.mode || (lum(bg) > 0.4 ? 'light' : 'dark')),
    swatch: [kv.color1, kv.color2, kv.color3, kv.color4, kv.color5, kv.color6].filter(Boolean),
  };
}

// --- main -------------------------------------------------------------------
const user = await json(`https://api.github.com/users/${SOURCE}`);
const list = await json(`https://api.github.com/users/${SOURCE}/repos?per_page=100`);
const repos = [];
const palettes = {};

for (const r of list) {
  const o = {
    name: ALIAS[r.name] || r.name, desc: r.description || '', lang: r.language, stars: r.stargazers_count, forks: r.forks_count,
    fork: r.fork, topics: r.topics || [], created: r.created_at.slice(0, 10), pushed: r.pushed_at.slice(0, 10),
    url: r.html_url, homepage: r.homepage || '', license: r.license?.spdx_id || null, images: [],
  };
  if (!r.fork) {
    const md = await text(`https://raw.githubusercontent.com/${SOURCE}/${r.name}/${r.default_branch}/README.md`);
    if (md) {
      o.images = readmeImages(md, r.name, r.default_branch);
      // copies carry a "## Credits" section naming the original: "a copy of [**owner/repo**](…)"
      const up = md.match(/copy of \[\*\*([\w.-]+\/[\w.-]+)\*\*\]\((https:\/\/github\.com\/[^)\s]+)\)/);
      if (up) {
        o.upstream = { name: up[1], url: up[2] };
        if (!o.desc || !o.lang || !o.topics.length) {   // empty "About" on the copy → borrow from the original
          const u = await json(`https://api.github.com/repos/${up[1]}`).catch(() => null);
          if (u) { o.desc ||= u.description || ''; o.lang ||= u.language; if (!o.topics.length) o.topics = u.topics || []; }
        }
      }
    }
    if (/-theme$/.test(o.name)) {
      const t = await text(`https://raw.githubusercontent.com/${SOURCE}/${r.name}/${r.default_branch}/colors.toml`);
      const p = t && palette(t);
      if (p) { const key = o.name.replace(/^omarchy-/, '').replace(/-theme$/, ''); palettes[key] = { ...p, repo: `${SOURCE}/${r.name}` }; o.palette = key; }
    }
  }
  repos.push(o);
  process.stdout.write('.');
}

const data = {
  generated: new Date().toISOString().slice(0, 10),
  source: { login: user.login, name: user.name, bio: user.bio, followers: user.followers, public_repos: user.public_repos, url: user.html_url },
  repos,
  palettes,
};
fs.writeFileSync(path.join(root, 'js', 'data.js'), `/* generated by tools/sync.mjs — do not edit by hand */\nwindow.VL_DATA = ${JSON.stringify(data, null, 1)};\n`);
console.log(`\nwrote js/data.js · ${repos.length} repos · ${Object.keys(palettes).length} palettes · ${user.followers} followers`);
