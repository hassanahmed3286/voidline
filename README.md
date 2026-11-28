# VOIDLINE — `voidline.dev`

> // code with a *pulse*.

**Live:** https://hassanahmed3286.github.io/voidline/

A terminal-native portfolio site. No framework and no build step: plain HTML, CSS and JS.

## What it does

**Boot sequence (intro)**
1. A shell prompt types `nvim`.
2. A vim-style editor opens and types out a source file (INSERT → NORMAL modes, line numbers, status line).
3. `:!./eye --track` spawns an ASCII eye built from code characters. It follows your mouse, wanders when idle and blinks.
4. `:colorscheme <name>` re-skins the whole page with a real palette taken from the theme repos.
5. Wireframe hands press keys on an ASCII keyboard as the code is typed. Your own keystrokes, clicks and scrolls light it up too.
6. `enter ↩` (or the Enter key) plays a glitch transition: code-rain swells, the giant eye opens, and the folio appears.

**Folio**
- **Project wheel**: cards ride an arc beside a living, branching vine. Scroll, drag, or use ↑/↓.
- **fish-style terminal**: each project gets `fetch` (stars bar, forks, language, license, topics, dates), `ls shots/` (README screenshots, ←/→ to page, click to zoom) and `open`.
- **themes/**: a `git log --graph` of all 29 themes with their real swatches. Click a row to apply it to the site.
- **stack/** and **forks/** sections, plus a contour-ridge "VL" logo on `whoami`.
- **Stats bar**: per-section numbers and a stars-per-repo sparkline you can click.
- **Command line**: press `:` and try `help`, `ls`, `cd rumb`, `theme sapphire`, `theme reset`, `open`, `clear`, `intro`.
- Deep links: `index.html#OmaQ`, `#themes`, `#stack` (these skip the intro).
- Responsive: on phones the wheel becomes a swipeable strip.

## Run it

```powershell
node tools/serve.mjs
```
Then open http://localhost:5173. Any static host works too (GitHub Pages, Netlify, Cloudflare Pages); just upload the folder.

## Customize

- **Brand, bio and links**: the `BRAND` object at the top of `js/app.js`.
- **Featured projects and wheel order**: `FEATURED` in `js/app.js`.
- **Default colours**: `DEFAULT_PALETTE` in `js/app.js` and `:root` in `css/style.css`.
- **Intro code samples**: `js/snippets.js`.
- **Refresh GitHub data** (stars, screenshots, palettes): `node tools/sync.mjs`. It reads the account in `SOURCE` (currently `hassanahmed3286`). `ALIAS` in that file maps a GitHub repo name to the name shown on the site.
- **Colorschemes**: `js/colorschemes.js` holds the built-in palettes for `:theme`. Theme repos in your own account are added on top automatically.

## Credits

The site shows the public repos of [hassanahmed3286](https://github.com/hassanahmed3286). Most showcased projects
there are copies of open-source work by [**HANCORE-linux**](https://github.com/HANCORE-linux) (MIT; OmaQ is GPL-3.0),
kept with their licenses and full commit history. Each copy's README has a Credits section, and the site links every
copy to its original. The built-in colorschemes come from HANCORE-linux's theme repos. The layout and interaction ideas
were inspired by hancore.dev. All site code and the intro code samples are original.
