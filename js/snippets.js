/* Original sample code typed out by the intro editor.
   Each snippet is written for this site and loosely themed on a showcased project. */
window.VL_SNIPPETS = [
  {
    path: '~/Projects/nightrider/spectrum.lua', lang: 'lua',
    code: `-- spectrum.lua · centre-out bars that breathe with the track
-- when the room goes quiet, a slow scanner sweeps instead.

local viz = plugin.register({ name = "nightrider", kind = "visual" })

local QUIET   = 0.02   -- below this, we call it silence
local SWEEP_S = 1.40   -- seconds for one idle pass
local RAMP    = { "#2b2b2b", "#5f8f7a", "#9be8c4", "#f4f1de" }

local function shade(level)
  local i = math.min(#RAMP, math.floor(level * #RAMP) + 1)
  return RAMP[i]
end

function viz.draw(grid, bands, t)
  local mid = grid.cols // 2
  if bands.peak < QUIET then
    local x = math.floor((math.sin(t / SWEEP_S) * 0.5 + 0.5) * grid.cols)
    return grid:column(x, grid.rows * 0.25, RAMP[3])
  end
  for i, level in ipairs(bands) do
    local h = level * grid.rows
    grid:column(mid + i, h, shade(level))
    grid:column(mid - i, h, shade(level))
  end
end

return viz`,
  },
  {
    path: '~/Projects/rumb/src/scan.rs', lang: 'rust',
    code: `// scan.rs — walk the system, score each package's health
use std::time::{Duration, Instant};

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Pulse { Healthy, Drifting, Stale }

pub struct Report { pub name: String, pub age: Duration, pub pulse: Pulse }

const STALE_AFTER: u64 = 60 * 60 * 24 * 180; // half a year

pub fn score(age: Duration, orphaned: bool) -> Pulse {
    match (age.as_secs(), orphaned) {
        (_, true)                      => Pulse::Stale,
        (s, _) if s > STALE_AFTER      => Pulse::Drifting,
        _                              => Pulse::Healthy,
    }
}

pub fn scan(pkgs: &[Package]) -> Vec<Report> {
    let started = Instant::now();
    let mut out: Vec<Report> = pkgs.iter()
        .map(|p| Report { name: p.name.clone(), age: p.age(), pulse: score(p.age(), p.orphaned) })
        .collect();
    out.sort_by_key(|r| std::cmp::Reverse(r.age));
    eprintln!("scanned {} pkgs in {:?}", out.len(), started.elapsed());
    out
}`,
  },
  {
    path: '~/Projects/shibumi/bar/Clock.qml', lang: 'qml',
    code: `// Clock.qml — a quiet clock that only speaks when hovered
import QtQuick
import Quickshell

Item {
    id: root
    property bool expanded: hover.hovered
    property color ink: Theme.foreground
    implicitWidth: label.implicitWidth + 16
    implicitHeight: 28

    SystemClock { id: clock; precision: SystemClock.Seconds }

    Text {
        id: label
        anchors.centerIn: parent
        color: root.ink
        font.family: "JetBrains Mono"
        font.pixelSize: 13
        text: root.expanded
              ? Qt.formatDateTime(clock.date, "ddd dd MMM · hh:mm:ss")
              : Qt.formatDateTime(clock.date, "hh:mm")
        Behavior on text { SequentialAnimation { NumberAnimation { target: label; property: "opacity"; to: 0; duration: 90 } } }
    }

    HoverHandler { id: hover }
}`,
  },
  {
    path: '~/Projects/omaq/helper/relay.c', lang: 'c',
    code: `/* relay.c — tiny unix-socket relay between the panel and the chat core */
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <sys/socket.h>
#include <sys/un.h>

#define SOCK_PATH "/run/user/1000/omaq.sock"
#define MAX_FRAME 4096

static int open_socket(void) {
    int fd = socket(AF_UNIX, SOCK_STREAM, 0);
    struct sockaddr_un addr = { .sun_family = AF_UNIX };
    strncpy(addr.sun_path, SOCK_PATH, sizeof(addr.sun_path) - 1);
    if (connect(fd, (struct sockaddr *)&addr, sizeof(addr)) < 0) return -1;
    return fd;
}

int relay(const char *msg) {
    char frame[MAX_FRAME];
    int fd = open_socket();
    if (fd < 0) { perror("omaq: connect"); return 1; }
    int n = snprintf(frame, sizeof(frame), "%zu\\n%s", strlen(msg), msg);
    write(fd, frame, n);
    close(fd);
    return 0;
}`,
  },
  {
    path: '~/Projects/pchart/src/burndown.rs', lang: 'rust',
    code: `// burndown.rs — charts that check themselves before they draw
pub struct Point { pub day: u32, pub left: f32 }

pub fn ideal(total: f32, days: u32) -> Vec<Point> {
    (0..=days).map(|d| Point { day: d, left: total * (1.0 - d as f32 / days as f32) }).collect()
}

pub fn verify(points: &[Point]) -> Result<(), String> {
    for w in points.windows(2) {
        if w[1].day <= w[0].day {
            return Err(format!("day {} goes backwards", w[1].day));
        }
        if w[1].left < 0.0 {
            return Err(format!("negative work on day {}", w[1].day));
        }
    }
    Ok(())
}

pub fn render(points: &[Point], width: usize) -> String {
    let max = points.iter().map(|p| p.left).fold(0.0, f32::max);
    points.iter()
        .map(|p| "█".repeat(((p.left / max) * width as f32) as usize))
        .collect::<Vec<_>>()
        .join("\\n")
}`,
  },
  {
    path: '~/Projects/traffic-board/src/board.js', lang: 'js',
    code: `// board.js — one file, one fetch, a whole dashboard of quiet numbers
const API = "https://api.github.com";
const DAYS = 14;

async function traffic(repo, token) {
  const headers = { Authorization: \`Bearer \${token}\` };
  const [views, clones] = await Promise.all([
    fetch(\`\${API}/repos/\${repo}/traffic/views\`, { headers }).then(r => r.json()),
    fetch(\`\${API}/repos/\${repo}/traffic/clones\`, { headers }).then(r => r.json()),
  ]);
  return { repo, views: views.count, uniques: views.uniques, clones: clones.count };
}

function sparkline(values, glyphs = " ▁▂▃▄▅▆▇█") {
  const max = Math.max(...values, 1);
  return values.map(v => glyphs[Math.round((v / max) * (glyphs.length - 1))]).join("");
}

export async function render(el, repos, token) {
  const rows = await Promise.all(repos.map(r => traffic(r, token)));
  rows.sort((a, b) => b.views - a.views);
  el.innerHTML = rows
    .map(r => \`<tr><td>\${r.repo}</td><td>\${r.views}</td><td>\${sparkline([r.uniques, r.clones])}</td></tr>\`)
    .join("");
  return rows.length;
}`,
  },
];
