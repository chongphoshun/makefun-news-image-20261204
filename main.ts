// THE WORLD IN ONE DAY — make.fun news-image-20261204
// One-file Node (stdlib only) front-page renderer.
// Writes /output/entry.png : 1024x1024 PNG, deterministic, no network.
// All copy is compiled from verified 4 Dec 2026 reporting (see README).

import { mkdirSync, readdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";

const W = 1024;
const H = 1024;
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// ---------------------------------------------------------------- palette
const INK    = [26, 26, 26];     // near-black text
const PAPER  = [250, 248, 242];  // warm newsprint
const RED    = [178, 34, 34];    // accent red
const NAVY   = [18, 38, 66];     // masthead / numbers strip
const BLUE   = [38, 84, 138];    // links / charts
const GREY   = [110, 110, 105];  // rules, kicker grey
const LGREY  = [228, 226, 219];  // hairlines / card fill
const GOLD   = [196, 148, 44];   // numbers strip accents
const SKY    = [186, 214, 235];  // scene skies
const GREEN  = [34, 120, 66];
const ORANGE = [214, 120, 30];

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows of 5 bits, "#" = on. Uppercase + digits + punctuation.
// Text is uppercased before drawing, so only these glyphs are needed.
const FONT = {
  "A": [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  "B": ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
  "C": [" ####", "#    ", "#    ", "#    ", "#    ", "#    ", " ####"],
  "D": ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
  "E": ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
  "F": ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
  "G": [" ####", "#    ", "#    ", "# ###", "#   #", "#   #", " ### "],
  "H": ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  "I": ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "#####"],
  "J": ["  ###", "   # ", "   # ", "   # ", "   # ", "#  # ", " ##  "],
  "K": ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
  "L": ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
  "M": ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
  "N": ["#   #", "##  #", "##  #", "# # #", "#  ##", "#  ##", "#   #"],
  "O": [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  "P": ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
  "Q": [" ### ", "#   #", "#   #", "#   #", "# # #", "#  # ", " ## #"],
  "R": ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
  "S": [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "],
  "T": ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  "U": ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  "V": ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
  "W": ["#   #", "#   #", "#   #", "# # #", "# # #", "## ##", "#   #"],
  "X": ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
  "Y": ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "],
  "Z": ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
  "0": [" ### ", "#  ##", "# # #", "##  #", "#   #", "#   #", " ### "],
  "1": ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
  "2": [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"],
  "3": ["#### ", "    #", "    #", " ### ", "    #", "    #", "#### "],
  "4": ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
  "5": ["#####", "#    ", "#### ", "    #", "    #", "#   #", " ### "],
  "6": [" ### ", "#    ", "#    ", "#### ", "#   #", "#   #", " ### "],
  "7": ["#####", "    #", "   # ", "   # ", "  #  ", "  #  ", "  #  "],
  "8": [" ### ", "#   #", "#   #", " ### ", "#   #", "#   #", " ### "],
  "9": [" ### ", "#   #", "#   #", " ####", "    #", "    #", " ### "],
  " ": ["     ", "     ", "     ", "     ", "     ", "     ", "     "],
  ".": ["     ", "     ", "     ", "     ", "     ", " ##  ", " ##  "],
  ",": ["     ", "     ", "     ", "     ", " ##  ", " ##  ", " #   "],
  ":": ["     ", " ##  ", " ##  ", "     ", " ##  ", " ##  ", "     "],
  ";": ["     ", " ##  ", " ##  ", "     ", " ##  ", " ##  ", " #   "],
  "!": ["  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "     ", "  #  "],
  "?": [" ### ", "#   #", "    #", "   # ", "  #  ", "     ", "  #  "],
  "'": ["  #  ", "  #  ", " #   ", "     ", "     ", "     ", "     "],
  '"': [" # # ", " # # ", "     ", "     ", "     ", "     ", "     "],
  "-": ["     ", "     ", "     ", " ### ", "     ", "     ", "     "],
  "/": ["    #", "    #", "   # ", "  #  ", " #   ", "#    ", "#    "],
  "(": ["   ##", "  #  ", " #   ", " #   ", " #   ", "  #  ", "   ##"],
  ")": ["##   ", "  #  ", "   # ", "   # ", "   # ", "  #  ", "##   "],
  "%": ["##  #", "## # ", "   # ", "  #  ", " #   ", "# ## ", "#  ##"],
  "$": ["  #  ", " ####", "# # #", " ### ", "  # #", "#### ", "  #  "],
  "&": [" ##  ", "#  # ", "#  # ", " #   ", "# # #", "#  # ", " ## #"],
  "+": ["     ", "  #  ", "  #  ", " ### ", "  #  ", "  #  ", "     "],
  "=": ["     ", "     ", " ### ", "     ", " ### ", "     ", "     "],
  "*": ["     ", " # # ", " ### ", "#####", " ### ", " # # ", "     "],
  "|": ["  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  "~": ["     ", "     ", " ## #", "# # #", "     ", "     ", "     "],
};

// ---------------------------------------------------------------- canvas
const buf = Buffer.alloc(W * H * 3);
function px(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w)), y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++)
    for (let xx = x0; xx < x1; xx++) px(xx, yy, c);
}
function hline(x, y, w, c, th = 1) { fillRect(x, y, w, th, c); }
function vline(x, y, h, c, th = 1) { fillRect(x, y, th, h, c); }
function rect(x, y, w, h, c, th = 1) {
  hline(x, y, w, c, th); hline(x, y + h - th, w, c, th);
  vline(x, y, h, c, th); vline(x + w - th, y, h, c, th);
}
// Bresenham line
function line(x0, y0, x1, y1, c, th = 1) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    fillRect(x - Math.floor(th / 2), y - Math.floor(th / 2), th, th, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function circle(cx, cy, r, c) {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++)
      if (x * x + y * y <= r * r) px(cx + x, cy + y, c);
}
function ring(cx, cy, r, c, th = 2) {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    for (let t = 0; t < th; t++)
      px(Math.round(cx + (r + t) * Math.cos(rad)), Math.round(cy + (r + t) * Math.sin(rad)), c);
  }
}
// Filled polygon (scanline, even-odd)
function poly(points, c) {
  let minY = Infinity, maxY = -Infinity;
  for (const [, y] of points) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs = [];
    for (let i = 0; i < points.length; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[(i + 1) % points.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) px(x, y, c);
  }
}
function triangle(x0, y0, x1, y1, x2, y2, c) { poly([[x0, y0], [x1, y1], [x2, y2]], c); }

// ---------------------------------------------------------------- text
// scale s: glyph cell is 6*s wide (5*s glyph + 1*s gap), 7*s tall.
// 1pt ~ 1.333px at 96dpi, so scale 4 -> 28px cap height ~= 21pt (lead),
// scale 3 -> 21px ~= 15.75pt (main, min 13pt), scale 2.2 -> 15.4px ~= 11.5pt (brief).
function charW(s) { return 6 * s; }
function textW(str, s) {
  let w = 0;
  for (const ch of str.toUpperCase()) w += charW(s);
  return w - s; // no trailing gap
}
function drawChar(x, y, ch, s, c) {
  const g = FONT[ch] || FONT[" "];
  for (let r = 0; r < 7; r++)
    for (let col = 0; col < 5; col++)
      if (g[r][col] === "#") fillRect(x + col * s, y + r * s, s, s, c);
}
function drawText(x, y, str, s, c) {
  let cx = x;
  for (const ch of str.toUpperCase()) { drawChar(cx, y, ch, s, c); cx += charW(s); }
  return cx;
}
function drawTextCentered(cx, y, str, s, c) {
  drawText(Math.round(cx - textW(str, s) / 2), y, str, s, c);
}
// Greedy word wrap. Returns lines; never more than maxLines (last line gets "...").
function wrapText(str, s, maxW, maxLines) {
  const words = str.toUpperCase().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textW(t, s) <= maxW || !cur) cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last.length > 1 && textW(last + "...", s) > maxW) last = last.slice(0, -1);
    lines[maxLines - 1] = last + "...";
  }
  return lines;
}
function drawWrapped(x, y, str, s, c, maxW, maxLines, lineH) {
  const lines = wrapText(str, s, maxW, maxLines);
  lines.forEach((ln, i) => drawText(x, y + i * lineH, ln, s, c));
  return lines.length;
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG() {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    buf.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- scenes
// Lead scenes: drawn inside each lead card's picture box (x, y, w, h).

function sceneJobs(x, y, w, h) {
  fillRect(x, y, w, h, [238, 240, 244]);
  drawText(x + 12, y + 8, "US PAYROLLS (THOUSANDS)", 1.6, INK);
  // chart panel
  const px0 = x + 12, py0 = y + 24, pw = w - 24, ph = 96;
  fillRect(px0, py0, pw, ph, PAPER);
  rect(px0, py0, pw, ph, INK, 2);
  // bars: SEP +120k, OCT +144k, NOV -6k (negative print, below axis)
  const base = py0 + ph - 26;
  const bh = (v) => Math.abs(v) / 160 * 56;
  fillRect(px0 + 30, base - bh(120), 36, bh(120), BLUE);
  fillRect(px0 + 96, base - bh(144), 36, bh(144), BLUE);
  fillRect(px0 + 162, base, 36, bh(6) + 12, RED); // below axis, red
  hline(px0 + 8, base, pw - 16, INK, 2);
  drawText(px0 + 34, base + 5, "SEP", 1.4, INK);
  drawText(px0 + 100, base + 5, "OCT", 1.4, INK);
  drawText(px0 + 208, base + 5, "NOV", 1.4, RED);
  drawText(px0 + 26, py0 + 4, "+120K", 1.4, BLUE);
  drawText(px0 + 92, py0 + 4, "+144K", 1.4, BLUE);
  drawText(px0 + 208, py0 + 4, "-6,000", 1.8, RED);
  // big red down arrow, right side below the -6,000 label
  const ax = x + w - 58, ay = y + 50;
  line(ax + 12, ay, ax + 12, ay + 30, RED, 7);
  line(ax + 12, ay + 30, ax, ay + 21, RED, 7);
  line(ax + 12, ay + 30, ax + 24, ay + 21, RED, 7);
}

function sceneWamena(x, y, w, h) {
  fillRect(x, y, w, h, [232, 214, 182]); // hazy sky
  circle(x + w - 42, y + 26, 20, [240, 226, 190]); // pale sun
  // distant hills
  poly([[x, y + 62], [x + 70, y + 34], [x + 150, y + 60], [x + 220, y + 38], [x + w, y + 58], [x + w, y + 84], [x, y + 84]], [120, 132, 96]);
  // street
  fillRect(x, y + h - 34, w, 34, [96, 92, 86]);
  hline(x, y + h - 18, w, [220, 210, 180], 3);
  // buildings left
  fillRect(x + 12, y + 66, 52, 62, [150, 138, 122]);
  fillRect(x + 20, y + 76, 10, 10, [60, 56, 50]);
  fillRect(x + 44, y + 76, 10, 10, [60, 56, 50]);
  fillRect(x + 20, y + 96, 10, 10, [60, 56, 50]);
  fillRect(x + 44, y + 96, 10, 10, [60, 56, 50]);
  // smoke columns
  circle(x + 96, y + 52, 10, [120, 116, 110]);
  circle(x + 104, y + 40, 13, [132, 128, 122]);
  circle(x + 116, y + 28, 15, [146, 142, 136]);
  // shelter tents (white triangles) right
  triangle(x + 150, y + 128, x + 186, y + 96, x + 222, y + 128, [244, 242, 236]);
  triangle(x + 190, y + 128, x + 224, y + 100, x + 258, y + 128, [226, 222, 212]);
  triangle(x + 232, y + 128, x + 262, y + 102, x + 292, y + 128, [244, 242, 236]);
  line(x + 186, y + 96, x + 186, y + 128, [120, 116, 108], 2);
  line(x + 224, y + 100, x + 224, y + 128, [120, 116, 108], 2);
  // people dots near tents
  circle(x + 170, y + 122, 3, INK); circle(x + 200, y + 124, 3, INK); circle(x + 246, y + 124, 3, INK);
}

function sceneKyiv(x, y, w, h) {
  fillRect(x, y, w, h, [44, 56, 84]); // dusk navy sky
  // stars
  const stars = [[30, 18], [90, 12], [150, 22], [210, 10], [260, 26], [60, 40], [180, 36], [240, 44]];
  for (const [sx, sy] of stars) fillRect(x + sx, y + sy, 2, 2, [220, 220, 200]);
  // opera house silhouette
  fillRect(x + 16, y + h - 52, w - 32, 52, [30, 34, 46]);
  for (let i = 0; i < 7; i++) fillRect(x + 30 + i * 36, y + h - 44, 8, 44, [52, 56, 72]);
  triangle(x + 16, y + h - 52, x + w / 2, y + h - 84, x + w - 16, y + h - 52, [52, 56, 72]);
  // lit windows
  for (let i = 0; i < 6; i++) fillRect(x + 46 + i * 36, y + h - 30, 6, 8, GOLD);
  // flagpole, flag at half-mast (blue over yellow)
  const fx = x + w - 44, fy = y + 14;
  vline(fx, fy, h - 60, [200, 200, 190], 3);
  fillRect(fx + 3, fy + 26, 34, 11, [0, 91, 172]); // blue half
  fillRect(fx + 3, fy + 37, 34, 11, [255, 213, 0]); // yellow half
  // candle glow bottom left
  circle(x + 34, y + h - 14, 6, GOLD);
  circle(x + 52, y + h - 12, 5, [230, 180, 80]);
  circle(x + 70, y + h - 14, 6, GOLD);
}

// Mini scenes for the 8 main cards (strip w x 34).
function miniScene(kind, x, y, w, h) {
  fillRect(x, y, w, h, SKY);
  if (kind === "tanker") {
    fillRect(x, y + h - 12, w, 12, [28, 68, 110]); // sea
    fillRect(x + 18, y + 12, 74, 10, [140, 40, 36]); // hull
    triangle(x + 70, y + 2, x + 82, y + 12, x + 76, y + 12, [140, 40, 36]);
    fillRect(x + 30, y + 4, 6, 8, INK);
    // explosion star
    for (let a = 0; a < 8; a++) {
      const r0 = (a * Math.PI) / 4;
      line(x + 116, y + 10, Math.round(x + 116 + 10 * Math.cos(r0)), Math.round(y + 10 + 10 * Math.sin(r0)), ORANGE, 3);
    }
    circle(x + 116, y + 10, 5, GOLD);
  } else if (kind === "globe") {
    circle(x + w / 2, y + h / 2, 13, BLUE);
    ring(x + w / 2, y + h / 2, 13, PAPER, 2);
    line(x + w / 2 - 13, y + h / 2, x + w / 2 + 13, y + h / 2, PAPER, 1);
    line(x + w / 2, y + h / 2 - 13, x + w / 2, y + h / 2 + 13, PAPER, 1);
    drawText(x + w - 58, y + h - 16, "+3.2%", 1.8, GREEN);
  } else if (kind === "ftse") {
    hline(x + 6, y + h - 8, w - 12, INK, 1);
    line(x + 8, y + 24, x + 34, y + 20, GREEN, 3);
    line(x + 34, y + 20, x + 58, y + 22, GREEN, 3);
    line(x + 58, y + 22, x + 84, y + 10, GREEN, 3);
    line(x + 84, y + 10, x + 108, y + 4, GREEN, 3);
    line(x + 108, y + 4, x + 100, y + 6, GREEN, 3);
    line(x + 108, y + 4, x + 104, y + 12, GREEN, 3);
  } else if (kind === "chip") {
    fillRect(x + w / 2 - 16, y + 6, 32, 22, INK);
    fillRect(x + w / 2 - 9, y + 13, 18, 8, [60, 200, 120]);
    for (let i = 0; i < 4; i++) {
      vline(x + w / 2 - 12 + i * 8, y + 2, 4, INK, 2);
      vline(x + w / 2 - 12 + i * 8, y + 26, 4, INK, 2);
    }
    line(x + w - 34, y + 6, x + w - 16, y + 26, RED, 3);
    line(x + w - 16, y + 26, x + w - 24, y + 20, RED, 3);
    line(x + w - 16, y + 26, x + w - 10, y + 20, RED, 3);
  } else if (kind === "coin") {
    circle(x + 26, y + h / 2, 12, GOLD);
    ring(x + 26, y + h / 2, 12, [140, 100, 20], 2);
    drawText(x + 20, y + h / 2 - 7, "B", 2, [140, 100, 20]);
    line(x + 48, y + 10, x + 74, y + 8, GREEN, 3);
    line(x + 74, y + 8, x + 100, y + 12, GREEN, 3);
    drawText(x + 78, y + h - 14, "$52,300", 1.5, INK);
  } else if (kind === "missile") {
    line(x + 8, y + h - 6, x + 56, y + 8, INK, 3); // incoming
    line(x + w - 8, y + h - 6, x + 62, y + 10, BLUE, 3); // interceptor
    for (let a = 0; a < 8; a++) {
      const r0 = (a * Math.PI) / 4;
      line(x + 59, y + 9, Math.round(x + 59 + 9 * Math.cos(r0)), Math.round(y + 9 + 9 * Math.sin(r0)), ORANGE, 3);
    }
    circle(x + 59, y + 9, 4, GOLD);
  } else if (kind === "podium") {
    fillRect(x + 14, y + h - 16, w - 28, 16, [120, 118, 110]);
    fillRect(x + 20, y + 8, 8, 12, [0, 91, 172]);
    fillRect(x + 34, y + 8, 8, 12, [200, 200, 190]);
    drawText(x + 52, y + 2, "TRUMP", 1.8, INK); // fully on sky, clear of the podium bar (starts y+16)
  } else if (kind === "skyline") {
    fillRect(x, y + h - 8, w, 8, [60, 60, 60]);
    fillRect(x + 10, y + 10, 18, 20, [52, 52, 52]);
    fillRect(x + 32, y + 4, 22, 26, [40, 40, 40]);
    fillRect(x + 58, y + 14, 16, 16, [52, 52, 52]);
    fillRect(x + 78, y + 8, 20, 22, [40, 40, 40]);
    circle(x + 88, y + 6, 4, [150, 150, 150]);
    // v1.1: "14 DEAD" label removed — it sat on the ground-bar edge, half-illegible.
    // The card headline ("KYIV TOLL: 14 DEAD") carries the figure now.
  }
}

// ---------------------------------------------------------------- world map
// Schematic continents as rough polygons on a pale panel, with story dots.
function drawMap(x, y, w, h) {
  fillRect(x, y, w, h, [214, 228, 240]);
  rect(x, y, w, h, INK, 2);
  drawText(x + 10, y + 8, "WHERE THE NEWS IS", 1.8, NAVY);
  const LAND = [168, 178, 164];
  // North America
  poly([[x + 18, y + 44], [x + 52, y + 34], [x + 92, y + 36], [x + 104, y + 50], [x + 84, y + 66], [x + 56, y + 78], [x + 30, y + 70], [x + 16, y + 56]], LAND);
  // South America
  poly([[x + 66, y + 92], [x + 92, y + 88], [x + 100, y + 108], [x + 88, y + 138], [x + 74, y + 128], [x + 62, y + 108]], LAND);
  // Europe
  poly([[x + 158, y + 40], [x + 186, y + 34], [x + 204, y + 42], [x + 196, y + 58], [x + 172, y + 62], [x + 156, y + 52]], LAND);
  // Africa
  poly([[x + 162, y + 74], [x + 196, y + 70], [x + 212, y + 88], [x + 200, y + 118], [x + 180, y + 126], [x + 166, y + 100]], LAND);
  // Asia (big block)
  poly([[x + 212, y + 36], [x + 268, y + 32], [x + 306, y + 44], [x + 300, y + 72], [x + 268, y + 88], [x + 232, y + 78], [x + 212, y + 56]], LAND);
  // SE Asia / Indonesia islands
  poly([[x + 268, y + 96], [x + 292, y + 92], [x + 300, y + 104], [x + 276, y + 110]], LAND);
  fillRect(x + 306, y + 100, 10, 4, LAND);
  // Australia
  poly([[x + 276, y + 132], [x + 306, y + 130], [x + 312, y + 144], [x + 288, y + 150], [x + 274, y + 142]], LAND);
  // story dots: [mx, my, n] in map coords — n MUST match the tally below (one region per story, total 23)
  const dots = [
    [52, 52, 3],   // USA
    [188, 48, 5],  // Ukraine
    [206, 62, 4],  // Middle East
    [282, 108, 1], // Papua
    [232, 62, 1],  // South Asia
    [186, 96, 1],  // Sudan / Africa
    [168, 44, 2],  // UK
    [170, 60, 3],  // Europe
    [120, 110, 3], // Markets (Atlantic — global market stories)
  ];
  for (const [dx, dy, n] of dots) {
    circle(x + dx, y + dy, 7, RED);
    drawText(x + dx - 2, y + dy - 5, String(n), 1.4, PAPER);
  }
  // region tally — v1.1: each story counted in exactly ONE region (M4 counted under MARKETS, not double-counted); total 23
  const tally = [
    ["UKRAINE", "5"], ["MIDDLE EAST", "4"], ["USA", "3"], ["EUROPE", "3"], ["MARKETS", "3"],
    ["UK", "2"], ["PAPUA", "1"], ["S. ASIA", "1"], ["AFRICA", "1"],
  ];
  let ty = y + 162;
  for (let i = 0; i < tally.length; i += 2) {
    const row = tally.slice(i, i + 2);
    let tx = x + 10;
    for (const [name, n] of row) {
      circle(tx + 4, ty + 5, 4, RED);
      drawText(tx + 12, ty, name, 1.5, INK);
      drawText(tx + 12 + textW(name, 1.5) + 6, ty, n, 1.8, RED);
      tx += 160;
    }
    ty += 20;
  }
}

// ---------------------------------------------------------------- content
// All copy verified 4 Dec 2026 (Reuters/BLS/AFP/Al Jazeera/UN/WSJ/BBC).
const LEADS = [
  {
    kicker: "WASHINGTON - 4 DEC 2026",
    headline: "US JOBS SHOCK",
    deck: "NOVEMBER PAYROLLS -6,000 VS +90,000 EXPECTED - FIRST NEGATIVE PRINT - JOBLESS 4.0%",
    scene: sceneJobs,
  },
  {
    kicker: "WAMENA, PAPUA - 4 DEC 2026",
    headline: "PAPUA TOLL 62",
    deck: "POLICE SAY 62 DEAD, 69 HURT, 11,111 DISPLACED AFTER UNREST - ORDER RETURNING TO NORMAL",
    scene: sceneWamena,
  },
  {
    kicker: "KYIV - 4 DEC 2026",
    headline: "KYIV MOURNS",
    deck: "DAY OF MOURNING FOR 13 KILLED IN 2-3 DEC STRIKES - FLAGS HALF-MAST - TOLL NOW 14 DEAD, 88 HURT",
    scene: sceneKyiv,
  },
];
const MAINS = [
  { kicker: "HORMUZ - 4 DEC 2026", headline: "TANKERS HIT IN HORMUZ", deck: "IRGC CLAIMS 3 HIT MINES", scene: "tanker" },
  { kicker: "PARIS - 4 DEC 2026", headline: "OECD LIFTS GROWTH", deck: "GLOBAL 3.2% FROM 2.9%", scene: "globe" },
  { kicker: "LONDON - 4 DEC 2026", headline: "FTSE 100 TOPS 11,000", deck: "FIRST TIME - STOXX +0.3%", scene: "ftse" },
  { kicker: "NEW YORK - 4 DEC 2026", headline: "OPENAI MISS SPOOKS AI", deck: "KOSPI -5% - NASDAQ -2.2%", scene: "chip" },
  { kicker: "GLOBAL - 4 DEC 2026", headline: "BITCOIN STEADIES", deck: "AFTER 3 DEC CRASH -12%", scene: "coin" },
  { kicker: "RIYADH - 4 DEC 2026", headline: "SAUDI STOPS MISSILE", deck: "HOUTHI MISSILE AT RIYADH", scene: "missile" },
  { kicker: "WASHINGTON - 4 DEC 2026", headline: "TRUMP BACKS STRIKES", deck: "ON IRAN - MAKE SENSE", scene: "podium" },
  { kicker: "KYIV - 4 DEC 2026", headline: "KYIV TOLL: 14 DEAD", deck: "33 DEAD IN 3 DAYS", scene: "skyline" },
];
const BRIEFS = [
  { n: "01", kicker: "BLACK SEA - 4 DEC 2026", headline: "RUSSIA CLAIMS BLACK SEA SHIP HIT" },
  { n: "02", kicker: "MOSCOW - 4 DEC 2026", headline: "MOSCOW SUMMONS UK, FRENCH ENVOYS" },
  { n: "03", kicker: "RUSSIA - 4 DEC 2026", headline: "RUSSIA CLAIMS 918 DRONES DOWNED" },
  { n: "04", kicker: "TEHRAN - 4 DEC 2026", headline: "PAKISTAN PM IN TEHRAN FOR ECO SUMMIT" },
  { n: "05", kicker: "UNITED NATIONS - 4 DEC 2026", headline: "IRAN BLAMES US FOR HORMUZ DISRUPTION" },
  { n: "06", kicker: "GENEVA - 4 DEC 2026", headline: "CHESS GAME 9 IN PLAY: SINDAROV LEADS 5-3" },
  { n: "07", kicker: "NYALA, SUDAN - 4 DEC 2026", headline: "SUDAN: WORLD VISION COMPOUND HIT" },
  { n: "08", kicker: "YORK - 4 DEC 2026", headline: "SNOOKER QUARTERS BEGIN FRIDAY" },
  { n: "09", kicker: "FRANKFURT - 4 DEC 2026", headline: "ECB: DECEMBER HIKE PRUDENT - 25BP" },
  { n: "10", kicker: "LONDON - 4 DEC 2026", headline: "GOLD -2.5% AS DOLLAR SOARS" },
  { n: "11", kicker: "ARIZONA - 4 DEC 2026", headline: "DUE FRIDAY: TRUMP AT TSMC ARIZONA" },
  { n: "12", kicker: "SIMI VALLEY - 4 DEC 2026", headline: "DUE FRIDAY: TRUMP AT REAGAN FORUM" },
];
const NUMBERS = [
  ["-6,000", "US JOBS"],
  ["62", "PAPUA DEAD"],
  ["14", "KYIV DEAD"],
  ["11,000", "FTSE 100"],
  ["$92.10", "BRENT"],
  ["$52,300", "BITCOIN"],
];

// ---------------------------------------------------------------- layout
function drawMasthead() {
  drawTextCentered(W / 2, 10, "THE WORLD IN ONE DAY", 6, NAVY);
  drawTextCentered(W / 2, 60, "FRIDAY 4 DECEMBER 2026 | 23 DATED STORIES | 9 REGIONS", 2, INK);
  hline(24, 82, W - 48, NAVY, 3);
  hline(24, 87, W - 48, NAVY, 1);
}

function drawLeads() {
  const y0 = 96, colW = 320, gap = 8;
  for (let i = 0; i < 3; i++) {
    const x = 24 + i * (colW + gap);
    const L = LEADS[i];
    // scene box
    L.scene(x, y0, colW, 128);
    rect(x, y0, colW, 128, INK, 2);
    // kicker
    drawText(x, y0 + 134, L.kicker, 1.6, RED);
    // headline, max 2 lines, scale 4 (28px ~= 21pt)
    drawWrapped(x, y0 + 150, L.headline, 4, INK, colW, 2, 30);
    // deck, max 4 lines, scale 2 (14px)
    drawWrapped(x, y0 + 216, L.deck, 2, [60, 60, 58], colW, 4, 17);
    // divider under lead (deck 4th line ends y0+281)
    hline(x, y0 + 286, colW, LGREY, 1);
  }
}

function drawMains() {
  drawText(24, 390, "MORE TOP STORIES", 1.6, RED);
  hline(24 + textW("MORE TOP STORIES", 1.6) + 10, 394, W - 48 - textW("MORE TOP STORIES", 1.6) - 10, LGREY, 1);
  const colW = 236, rowH = 107, gap = 8;
  for (let i = 0; i < 8; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 24 + col * (colW + gap);
    const y = 406 + row * (rowH + 10);
    const M = MAINS[i];
    rect(x, y, colW, rowH, INK, 1);
    fillRect(x + 1, y + 1, colW - 2, 32, SKY);
    miniScene(M.scene, x + 1, y + 1, colW - 2, 32);
    drawText(x + 8, y + 38, M.kicker, 1.4, RED);
    drawWrapped(x + 8, y + 50, M.headline, 3, INK, colW - 16, 2, 21);
    drawText(x + 8, y + 95, M.deck, 1.5, [60, 60, 58]);
  }
}

function drawBriefs() {
  drawText(24, 636, "IN BRIEF", 1.8, RED);
  hline(24 + textW("IN BRIEF", 1.8) + 10, 641, 636 - textW("IN BRIEF", 1.8) - 10, LGREY, 1);
  const colW = 312, rowH = 48;
  for (let i = 0; i < 12; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 24 + col * (colW + 12);
    const y = 654 + row * rowH;
    const B = BRIEFS[i];
    drawText(x, y + 2, B.n, 2.2, RED);
    drawText(x + 32, y + 2, B.kicker, 1.3, GREY);
    drawWrapped(x + 32, y + 14, B.headline, 2.2, INK, colW - 32, 2, 16);
  }
  // world map panel, right of briefs
  drawMap(672, 636, 328, 306);
  drawText(682, 636 + 306 - 16, "COUNTS = STORIES IN THIS ISSUE", 1.3, GREY);
}

function drawNumbers() {
  const y0 = 950, h = 66;
  fillRect(24, y0, W - 48, h, NAVY);
  drawText(40, y0 + 10, "BY THE", 2, PAPER);
  drawText(40, y0 + 28, "NUMBERS", 2, GOLD);
  const x0 = 200;
  for (let i = 0; i < NUMBERS.length; i++) {
    const x = x0 + i * 132;
    drawText(x, y0 + 8, NUMBERS[i][0], 2.4, GOLD);
    drawText(x, y0 + 28, NUMBERS[i][1], 1.4, PAPER);
  }
  drawTextCentered(W / 2, y0 + 48, "OECD GLOBAL GROWTH 3.2% (FROM 2.9%) - GOLD -2.5% - DOLLAR INDEX 105.26, 21-MONTH HIGH", 1.3, [200, 205, 215]);
}

// ---------------------------------------------------------------- main
function main() {
  fillRect(0, 0, W, H, PAPER);
  drawMasthead();
  drawLeads();
  drawMains();
  drawBriefs();
  drawNumbers();
  const png = encodePNG();
  // Rule 36: never remove /output itself — only clear its contents.
  if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });
  else for (const f of readdirSync(OUT_DIR)) rmSync(join(OUT_DIR, f), { recursive: true, force: true });
  writeFileSync(join(OUT_DIR, "entry.png"), png);
}

main();
