// Project-card images. Each shows in full at rest; painting after onHover(b) is the highlight hover adds.
import { FULL, MID, box, fill, frame, line, onHover, paint, rect, ring, seeded, setCell } from './draw.js';
import { noise } from './dither.js';

// EchoFind: a voice note's waveform over a timeline. Hover finds a phrase: the match turns accent, the playhead jumps to it.
function echofind(b) {
  const [left, right] = [0.06 * b.aspect, 0.94 * b.aspect];
  const [from, to] = [left + 0.56 * (right - left), left + 0.7 * (right - left)];
  const bars = [];
  for (let i = Math.floor(left * b.h); i <= right * b.h; i += 2) {
    const x = (i + 0.5) / b.h;
    const amp = 0.03 + 0.24 * noise(x * 2.4, 0.5, 2) ** 1.4 + 0.16 * noise(x * 16, 1.5, 4) ** 2;
    bars.push([i, x, amp]);
    for (let j = Math.round((0.48 - amp) * b.h); j <= Math.round((0.48 + amp) * b.h); j += 1) setCell(b, i, j, MID);
  }
  for (let t = 0; t <= 1; t += 0.125) line(b, left + t * (right - left), 0.88, left + t * (right - left), 0.92, FULL);
  line(b, left, 0.9, right, 0.9, MID);
  onHover(b);
  for (const [i, x, amp] of bars) {
    if (x < from || x > to) continue;
    for (let j = Math.round((0.48 - amp) * b.h); j <= Math.round((0.48 + amp) * b.h); j += 1) setCell(b, i, j, FULL, true);
  }
  line(b, from, 0.06, from, 0.9, FULL);
  rect(b, from, 0.06, 5, FULL);
}

// VAIP / NetScout-RS: a subnet of hosts. Hover runs the scan: hosts it has passed turn ink, open ports show, one is flagged.
function netscout(b) {
  const columns = Math.max(6, Math.min(24, Math.floor((0.88 * b.aspect) / 0.2)));
  const step = (0.88 * b.aspect) / columns;
  const scan = 0.06 * b.aspect + step * Math.floor(columns * 0.62) + step / 2;
  const random = seeded(23);
  const hosts = [];
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < columns; col += 1) hosts.push([0.06 * b.aspect + step * (col + 0.5), 0.2 + row * 0.2, random()]);
  }
  for (const [x, y] of hosts) frame(b, x, y, 7, MID);
  onHover(b);
  line(b, scan, 0.06, scan, 0.94, FULL);
  for (const [x, y, roll] of hosts) {
    if (x > scan) continue;
    frame(b, x, y, 7, FULL);
    if (roll > 0.62) rect(b, x, y, 3, FULL);
  }
  const flagged = hosts.filter(([x, , roll]) => x < scan && roll > 0.62).at(-1);
  if (flagged) rect(b, flagged[0], flagged[1], 7, FULL, true);
}

// Ferrite: a fingerprint, for the biometric devices it drives. Hover scans it: a frame closes in and the match point lights.
function ferrite(b) {
  const [cx, cy, rx, ry] = [b.aspect / 2, 0.5, 0.34, 0.45];
  paint(b, (x, y) => {
    const [u, v] = [(x - cx) / rx, (y - cy) / ry];
    const r = Math.hypot(u, v * (1 + 0.15 * u));
    if (r > 1) return 0;
    const ridge = (r * 5 + 0.3 * noise(x * 5, y * 5, 3) + 0.08 * Math.atan2(v, u)) % 1;
    return ridge < 0.2 ? MID : 0;
  });
  onHover(b);
  const [fx, fy, half] = [cx + 0.06, cy - 0.04, 0.2];
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    line(b, fx + sx * half, fy + sy * half, fx + sx * (half - 0.07), fy + sy * half, FULL);
    line(b, fx + sx * half, fy + sy * half, fx + sx * half, fy + sy * (half - 0.07), FULL);
  }
  rect(b, fx, fy, 5, FULL, true);
}

// TraceGraph: events in a causal graph, each chain sealed into a ledger block. Hover traces one incident to its record.
function tracegraph(b) {
  // Blocks are sized and spaced in height units, so they keep their gaps on narrow cards; the graph fills what is left.
  const size = Math.max(7, Math.round(b.h * 0.2) | 1);
  const blocks = [0, 1, 2].map((k) => [0.94 * b.aspect - size / b.h / 2 - (2 - k) * 0.34, 0.5]);
  const [left, right] = [0.06 * b.aspect, blocks[0][0] - size / b.h / 2 - 0.22];
  const graph = [[[0, 0.28], [0, 0.72]], [[0.5, 0.18], [0.5, 0.5], [0.5, 0.82]], [[1, 0.34], [1, 0.66]]];
  const at = ([f, y]) => [left + f * (right - left), y];
  const edges = [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 2], [1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 2, 1]];
  for (const [layer, a, c] of edges) line(b, ...at(graph[layer][a]), ...at(graph[layer + 1][c]), MID);
  for (const [x, y] of graph[2].map(at)) line(b, x, y, blocks[0][0], 0.5, MID);
  for (let k = 0; k < blocks.length - 1; k += 1) line(b, blocks[k][0], 0.5, blocks[k + 1][0], 0.5, FULL);
  for (const [x, y] of blocks) frame(b, x, y, size, FULL);
  for (const column of graph) for (const point of column) rect(b, ...at(point), 5, FULL);
  onHover(b);
  const path = [graph[0][1], graph[1][1], graph[2][0]].map(at);
  for (let k = 0; k < path.length - 1; k += 1) line(b, ...path[k], ...path[k + 1], FULL, true);
  line(b, ...path.at(-1), blocks[0][0], 0.5, FULL, true);
  for (const point of path) rect(b, ...point, 5, FULL, true);
  rect(b, ...blocks[0], size - 6, FULL, true);
}

function person(b, x, y, value) {
  ring(b, x, y - 0.08, 0.045, value);
  line(b, x - 0.08, y + 0.1, x - 0.05, y + 0.01, value);
  line(b, x - 0.05, y + 0.01, x + 0.05, y + 0.01, value);
  line(b, x + 0.05, y + 0.01, x + 0.08, y + 0.1, value);
}

// Chat Insights: a chat beside its active-hours chart. Hover reads the messages and marks the peak hour.
function chatinsights(b) {
  const cx = b.aspect / 2;
  const bubbles = [[cx - 1.05, 0.16, 0.5], [cx - 0.55, 0.38, 0.45], [cx - 1.05, 0.6, 0.4], [cx - 0.42, 0.82, 0.32]];
  for (const [x, y, w] of bubbles) box(b, x, y - 0.08, x + w, y + 0.08, FULL);
  const heights = [0.1, 0.06, 0.05, 0.09, 0.18, 0.3, 0.42, 0.36, 0.52, 0.7, 0.48, 0.28];
  const [x0, step, base] = [cx + 0.12, 0.08, 0.86];
  heights.forEach((h, k) => fill(b, x0 + k * step, base - h, x0 + k * step + 0.04, base, MID));
  line(b, x0 - 0.03, base + 0.03, x0 + heights.length * step, base + 0.03, FULL);
  onHover(b);
  for (const [x, y, w] of bubbles) line(b, x + 0.05, y, x + w - 0.08, y, FULL);
  fill(b, x0 + 9 * step, base - heights[9], x0 + 9 * step + 0.04, base, FULL, true);
}

// Falcon 9 simulator: the flight from launch to a booster above its landing pad. Hover firms up the descent and
// lights the landing burn.
function falcon9(b) {
  const cx = b.aspect / 2;
  const [launch, apex, pad] = [cx - 0.95, cx - 0.1, cx + 0.75];
  const arc = (x) => (x < apex ? 0.1 + 0.8 * ((x - apex) / (launch - apex)) ** 2 : 0.1 + 0.46 * ((x - apex) / (pad - apex)) ** 2);
  for (let x = launch; x <= pad; x += 0.5 / b.h) if (Math.floor(x * b.h) % 6 < 3) setCell(b, Math.floor(x * b.h), Math.floor(arc(x) * b.h), MID);
  line(b, cx - 1.1, 0.92, cx + 1.1, 0.92, MID);
  line(b, pad - 0.14, 0.9, pad + 0.14, 0.9, FULL);
  fill(b, pad - 0.02, 0.56, pad + 0.02, 0.78, FULL);
  for (const side of [-1, 1]) line(b, pad + side * 0.02, 0.74, pad + side * 0.07, 0.84, FULL);
  line(b, launch, 0.92, launch, 0.7, MID);
  onHover(b);
  for (let x = apex; x <= pad; x += 0.5 / b.h) setCell(b, Math.floor(x * b.h), Math.floor(arc(x) * b.h), FULL);
  for (let y = 0.79; y < 0.88; y += 0.5 / b.h) line(b, pad - 0.018 * (0.88 - y) / 0.09, y, pad + 0.018 * (0.88 - y) / 0.09, y, FULL, true);
}

// FinePrint: a contract page. Hover finds the clause that matters: bracketed in the margin and marked in the accent.
function fineprint(b) {
  const cx = b.aspect / 2;
  const [x0, x1, y0, y1] = [cx - 0.42, cx + 0.42, 0.06, 0.94];
  box(b, x0, y0, x1, y1, FULL);
  const random = seeded(31);
  const rows = [];
  for (let k = 0; k < 10; k += 1) {
    const y = 0.17 + k * 0.074 + (k > 4 ? 0.03 : 0);
    const end = x1 - 0.08 - (k === 4 || k === 9 ? 0.3 : random() * 0.14);
    rows.push([y, end]);
    line(b, x0 + 0.1, y, end, y, MID);
  }
  onHover(b);
  for (const [y, end] of rows.slice(5, 8)) line(b, x0 + 0.1, y, end, y, FULL, true);
  line(b, x0 + 0.05, rows[5][0] - 0.02, x0 + 0.05, rows[7][0] + 0.02, FULL);
}

// Hawkeye: a store camera's view. Hover runs detection: boxes on each shopper, one flagged with its track.
function hawkeye(b) {
  const cx = b.aspect / 2;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [x, y] = [cx + sx * 1.05, 0.5 + sy * 0.42];
    line(b, x, y, x - sx * 0.12, y, FULL);
    line(b, x, y, x, y - sy * 0.12, FULL);
  }
  for (const y of [0.3, 0.84]) line(b, cx - 0.95, y, cx + 0.95, y, MID);
  const shoppers = [cx - 0.55, cx + 0.05, cx + 0.6];
  for (const x of shoppers) person(b, x, 0.6, MID);
  onHover(b);
  shoppers.forEach((x, k) => box(b, x - 0.12, 0.42, x + 0.12, 0.76, FULL, k === 1));
  for (let k = 1; k <= 4; k += 1) rect(b, shoppers[1] - 0.12 - k * 0.09, 0.72, 3, FULL);
}

// Lumina: a health question and its answer. Hover writes the reply and lights the cross.
function lumina(b) {
  const cx = b.aspect / 2;
  box(b, cx - 0.95, 0.08, cx - 0.15, 0.36, FULL);
  for (const y of [0.17, 0.27]) line(b, cx - 0.87, y, cx - 0.3, y, MID);
  box(b, cx - 0.35, 0.46, cx + 0.95, 0.92, FULL);
  const [px, py] = [cx - 0.2, 0.69];
  fill(b, px - 0.025, py - 0.09, px + 0.025, py + 0.09, MID);
  fill(b, px - 0.09, py - 0.025, px + 0.09, py + 0.025, MID);
  onHover(b);
  fill(b, px - 0.025, py - 0.09, px + 0.025, py + 0.09, FULL, true);
  fill(b, px - 0.09, py - 0.025, px + 0.09, py + 0.025, FULL, true);
  for (const [y, end] of [[0.58, cx + 0.85], [0.69, cx + 0.7], [0.8, cx + 0.5]]) line(b, cx + 0.02, y, end, y, FULL);
}

// Project Atlas: three offices of tables and seats. Hover places people: seats fill, one new starter in the accent.
function atlas(b) {
  const [left, gap] = [0.06 * b.aspect, 0.08];
  const width = (0.88 * b.aspect - 2 * gap) / 3;
  // Each seat needs about ten cells across, so narrow rooms get fewer seats.
  const count = Math.max(2, Math.min(4, Math.floor((width * 0.5 * b.h) / 10) + 1));
  const random = seeded(5);
  let first = true;
  const seats = [];
  for (let room = 0; room < 3; room += 1) {
    const x0 = left + room * (width + gap);
    box(b, x0, 0.08, x0 + width, 0.92, FULL);
    for (const y of [0.3, 0.7]) {
      fill(b, x0 + width * 0.18, y - 0.03, x0 + width * 0.82, y + 0.03, MID);
      for (let k = 0; k < count; k += 1) {
        const x = x0 + width * (0.25 + (k * 0.5) / (count - 1));
        for (const dy of [-0.12, 0.12]) { frame(b, x, y + dy, 5, MID); seats.push([x, y + dy, random()]); }
      }
    }
  }
  onHover(b);
  for (const [x, y, roll] of seats) {
    if (roll > 0.68) continue;
    const accent = first && roll < 0.05;
    first = first && !accent;
    rect(b, x, y, 5, FULL, accent);
  }
}

// Restowa: a terminal after a restart, one tab left. Hover restores the sessions: their tabs come back, the active one in the accent.
function restowa(b) {
  const cx = b.aspect / 2;
  const [x0, x1] = [cx - 0.95, cx + 0.95];
  box(b, x0, 0.08, x1, 0.92, FULL);
  for (let k = 0; k < 3; k += 1) rect(b, x0 + 0.07 + k * 0.07, 0.15, 3, MID);
  line(b, x0, 0.32, x1, 0.32, FULL);
  const tab = 0.4;
  box(b, x0 + 0.04, 0.22, x0 + 0.04 + tab - 0.03, 0.32, FULL);
  for (const [y, end] of [[0.46, 0.9], [0.6, 0.6], [0.74, 1.1]]) {
    line(b, x0 + 0.08, y - 0.03, x0 + 0.12, y, MID);
    line(b, x0 + 0.12, y, x0 + 0.08, y + 0.03, MID);
    line(b, x0 + 0.18, y, x0 + 0.18 + end, y, MID);
  }
  onHover(b);
  for (let k = 1; k < 4; k += 1) box(b, x0 + 0.04 + k * tab, 0.22, x0 + 0.04 + (k + 1) * tab - 0.03, 0.32, FULL, k === 3);
}

// Rumi: thousands of postings and a shortlist. Hover makes the picks: four postings link to the list, the top one in the accent.
function rumi(b) {
  const cx = b.aspect / 2;
  const [fx0, fx1] = [cx - 1.05, cx + 0.05];
  const random = seeded(13);
  for (let y = 0.1; y < 0.92; y += 0.065) for (let x = fx0; x < fx1; x += 0.065) if (random() > 0.25) rect(b, x, y, 2, MID);
  const [lx0, lx1] = [cx + 0.35, cx + 1.05];
  box(b, lx0, 0.12, lx1, 0.88, FULL);
  const rows = [0.25, 0.42, 0.59, 0.76];
  for (const y of rows) { frame(b, lx0 + 0.08, y, 5, FULL); line(b, lx0 + 0.16, y, lx1 - 0.08, y, MID); }
  onHover(b);
  const picks = [[fx0 + 0.38, 0.3], [fx0 + 0.8, 0.16], [fx0 + 0.6, 0.62], [fx0 + 0.95, 0.8]];
  picks.forEach(([x, y], k) => {
    rect(b, x, y, 5, FULL, k === 0);
    line(b, x, y, lx0, rows[k], FULL, k === 0);
    line(b, lx0 + 0.16, rows[k], lx1 - 0.08, rows[k], FULL);
  });
  rect(b, lx0 + 0.08, rows[0], 3, FULL, true);
}

// Sentinel: repositories through a CI pipeline to a policy gate. Hover runs it: builds pass the gate, one is blocked in the accent.
function sentinel(b) {
  const cx = b.aspect / 2;
  const repos = [0.22, 0.5, 0.78];
  for (const y of repos) { box(b, cx - 1.05, y - 0.07, cx - 0.82, y + 0.07, FULL); line(b, cx - 0.82, y, cx - 0.62, 0.5, MID); }
  line(b, cx - 0.62, 0.5, cx + 1.05, 0.5, MID);
  const stages = [cx - 0.42, cx - 0.14, cx + 0.14];
  for (const x of stages) ring(b, x, 0.5, 0.06, MID);
  const gate = cx + 0.5;
  for (const dx of [-0.04, 0.04]) line(b, gate + dx, 0.2, gate + dx, 0.8, FULL);
  line(b, gate - 0.1, 0.2, gate + 0.1, 0.2, FULL);
  onHover(b);
  for (const x of stages) ring(b, x, 0.5, 0.06, FULL);
  for (const x of [cx + 0.72, cx + 0.9]) rect(b, x, 0.5, 7, FULL);
  rect(b, gate - 0.14, 0.5, 7, FULL, true);
}

// Spot On Rent: a home linked to its tenant, agent, and owner. Hover verifies the listing: links firm up, the door lights.
function spotonrent(b) {
  const cx = b.aspect / 2;
  const hx = cx - 0.4;
  box(b, hx - 0.26, 0.46, hx + 0.26, 0.88, FULL);
  line(b, hx - 0.32, 0.48, hx, 0.14, FULL);
  line(b, hx, 0.14, hx + 0.32, 0.48, FULL);
  box(b, hx - 0.06, 0.64, hx + 0.06, 0.88, MID);
  frame(b, hx + 0.15, 0.6, 7, MID);
  const people = [0.24, 0.52, 0.8].map((y) => [cx + 0.6, y]);
  for (const [x, y] of people) { person(b, x, y, MID); line(b, hx + 0.3, 0.6, x - 0.12, y, MID); }
  onHover(b);
  for (const [x, y] of people) { person(b, x, y, FULL); line(b, hx + 0.3, 0.6, x - 0.12, y, FULL); }
  fill(b, hx - 0.06, 0.64, hx + 0.06, 0.88, FULL, true);
}

export const PROJECTS = { echofind, netscout, ferrite, tracegraph, chatinsights, falcon9, fineprint, hawkeye, lumina, atlas, restowa, rumi, sentinel, spotonrent };
