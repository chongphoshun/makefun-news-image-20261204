// news-image-20261204 v2.3 — "THE WORLD IN ONE DAY"
// Breadth revision attempt of v2.2, Node 22, zero dependencies. Renders 30
// verified stories (3 leads + 12 mains + 15 briefs) to /output/entry.png.
// v2.3: Phase-1 verification of the judge-named missing stories (F-16,
// Sarov, Shiveluch, Cuba, Austria, Uzbekistan) was NOT completed, so NO
// new story was added — breadth stays 30 (verify-or-drop). Changes vs v2.2:
// Kyiv toll reframed (13/14/+2 triple number removed — the "13" is gone,
// strip shows one toll number "KYIV 14"); glyph fixes for chars missing
// from the atlases (curly quotes/apostrophe/Á rendered as gaps).
// Text is drawn from embedded DejaVu Serif/Sans glyph atlases in ./fonts
// (generated from system fonts at build time; no font dependency at run).
// Deterministic: no clock, no randomness, fixed palettes.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const W = 1024;
const H = 1024;
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// ---------------------------------------------------------------- palette
const PAPER = [247, 243, 234];
const INK = [26, 23, 18];
const MUTED = [107, 98, 87];
const FAINT = [214, 206, 192];
const RED = [179, 39, 30];
const BLUE = [29, 78, 137];
const GREEN = [30, 107, 52];
const AMBER = [154, 106, 0];
const WHITE = [255, 255, 255];
const SKY = [214, 228, 240];
const NIGHT = [24, 32, 54];

function rgb(c: number[]): [number, number, number] {
  return [c[0], c[1], c[2]];
}

// ---------------------------------------------------------------- canvas
const buf = new Uint8Array(W * H * 3);
function fill(c: number[]): void {
  for (let i = 0; i < W * H; i++) {
    buf[i * 3] = c[0];
    buf[i * 3 + 1] = c[1];
    buf[i * 3 + 2] = c[2];
  }
}
function setPx(x: number, y: number, c: number[]): void {
  x = Math.floor(x);
  y = Math.floor(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPx(xx, yy, c);
  }
}
function hline(x: number, y: number, w: number, c: number[]): void {
  rect(x, y, w, 1, c);
}
function vline(x: number, y: number, h: number, c: number[]): void {
  rect(x, y, 1, h, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
  // Bresenham needs integer endpoints: fractional starts never hit the
  // exact end coordinate and spin forever.
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPx(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}
function circle(cx: number, cy: number, r: number, c: number[]): void {
  cx = Math.round(cx);
  cy = Math.round(cy);
  r = Math.round(r);
  for (let y = -r; y <= r; y++) {
    const dx = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -dx; x <= dx; x++) setPx(cx + x, cy + y, c);
  }
}
function ring(cx: number, cy: number, r: number, c: number[]): void {
  cx = Math.round(cx);
  cy = Math.round(cy);
  r = Math.round(r);
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    setPx(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
  }
}
function poly(points: [number, number][], c: number[]): void {
  // scanline fill
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) setPx(x, y, c);
    }
  }
}
function tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: number[]): void {
  poly(
    [
      [x1, y1],
      [x2, y2],
      [x3, y3],
    ],
    c
  );
}

// ---------------------------------------------------------------- PNG decode (atlas files, RGBA8, non-interlaced)
interface PngImage {
  w: number;
  h: number;
  data: Buffer;
}
function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}
function decodePng(file: string): PngImage {
  const raw = fs.readFileSync(file);
  if (raw.readUInt32BE(0) !== 0x89504e47) throw new Error("not a png: " + file);
  let pos = 8;
  let w = 0;
  let h = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idat: Buffer[] = [];
  while (pos < raw.length) {
    const len = raw.readUInt32BE(pos);
    const type = raw.toString("ascii", pos + 4, pos + 8);
    const data = raw.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      if (data[12] !== 0) throw new Error("interlaced png unsupported");
    } else if (type === "IDAT") {
      idat.push(Buffer.from(data));
    } else if (type === "IEND") {
      break;
    }
    pos += 12 + len;
  }
  if (bitDepth !== 8 || colorType !== 6) {
    throw new Error(`unsupported png format depth=${bitDepth} type=${colorType} in ${file}`);
  }
  const inflated = zlib.inflateSync(Buffer.concat(idat));
  const bpp = 4;
  const stride = w * bpp;
  const out = Buffer.alloc(w * h * bpp);
  let src = 0;
  for (let y = 0; y < h; y++) {
    const filter = inflated[src++];
    const row = out.subarray(y * stride, (y + 1) * stride);
    const rawRow = inflated.subarray(src, src + stride);
    src += stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] : 0;
      const b = y > 0 ? out[(y - 1) * stride + i] : 0;
      const c = i >= bpp && y > 0 ? out[(y - 1) * stride + i - bpp] : 0;
      let v = rawRow[i];
      if (filter === 1) v = (v + a) & 0xff;
      else if (filter === 2) v = (v + b) & 0xff;
      else if (filter === 3) v = (v + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) v = (v + paeth(a, b, c)) & 0xff;
      row[i] = v;
    }
  }
  return { w, h, data: out };
}

// ---------------------------------------------------------------- fonts
interface Glyph {
  x: number;
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  adv: number;
}
interface Font {
  name: string;
  size: number;
  ascent: number;
  lineHeight: number;
  img: PngImage;
  glyphs: Record<string, Glyph>;
}
const fontCache = new Map<string, Font>();
function loadFont(name: string): Font {
  const hit = fontCache.get(name);
  if (hit) return hit;
  const dir = path.join(SCRIPT_DIR, "fonts");
  const meta = JSON.parse(fs.readFileSync(path.join(dir, name + ".json"), "utf8"));
  const img = decodePng(path.join(dir, name + ".png"));
  const f: Font = {
    name,
    size: meta.size,
    ascent: meta.ascent,
    lineHeight: meta.lineHeight,
    img,
    glyphs: meta.glyphs,
  };
  fontCache.set(name, f);
  return f;
}
const F_TITLE = () => loadFont("serif-bold-40");
const F_LEAD = () => loadFont("serif-bold-28");
const F_MAIN = () => loadFont("serif-bold-16");
const F_BRIEF = () => loadFont("serif-bold-14");
const F_DECK = () => loadFont("serif-14");
const F_SMALL = () => loadFont("serif-12");
const F_KICK = () => loadFont("sans-bold-10");
const F_BADGE = () => loadFont("sans-bold-12");

function textWidth(font: Font, text: string): number {
  let w = 0;
  for (const ch of text) {
    const g = font.glyphs[ch];
    if (g) w += g.adv;
    else if (ch === " ") w += font.size * 0.28;
  }
  return w;
}
function drawText(font: Font, x: number, baselineY: number, text: string, color: number[]): void {
  let pen = x;
  const img = font.img;
  for (const ch of text) {
    const g = font.glyphs[ch];
    if (!g) {
      pen += font.size * 0.28;
      continue;
    }
    if (g.w > 0 && g.h > 0) {
      const dx = Math.round(pen) + g.ox;
      const dy = Math.round(baselineY) - font.ascent + g.oy;
      for (let gy = 0; gy < g.h; gy++) {
        for (let gx = 0; gx < g.w; gx++) {
          const a = img.data[((g.y + gy) * img.w + (g.x + gx)) * 4 + 3];
          if (a === 0) continue;
          const px = dx + gx;
          const py = dy + gy;
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const i = (py * W + px) * 3;
          const alpha = a / 255;
          buf[i] = Math.round(color[0] * alpha + buf[i] * (1 - alpha));
          buf[i + 1] = Math.round(color[1] * alpha + buf[i + 1] * (1 - alpha));
          buf[i + 2] = Math.round(color[2] * alpha + buf[i + 2] * (1 - alpha));
        }
      }
    }
    pen += g.adv;
  }
}
function drawTextCentered(font: Font, cx: number, baselineY: number, text: string, color: number[]): void {
  drawText(font, cx - textWidth(font, text) / 2, baselineY, text, color);
}

// Word-wrap: greedy, max lines; drops trailing words rather than shrinking.
// Returns lines + whether anything was cut (fatal for headlines).
function wrapText(font: Font, text: string, maxW: number, maxLines: number): { lines: string[]; cut: boolean } {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  let cut = false;
  for (const word of words) {
    const trial = cur ? cur + " " + word : word;
    if (textWidth(font, trial) <= maxW) {
      cur = trial;
    } else {
      if (cur) lines.push(cur);
      if (lines.length >= maxLines) {
        cut = true;
        break;
      }
      // word itself too long for one line: hard-trim chars
      let w = word;
      while (w.length > 1 && textWidth(font, w) > maxW) w = w.slice(0, -1);
      if (textWidth(font, w) > maxW) {
        cut = true;
        cur = "";
        continue;
      }
      cur = w;
    }
  }
  if (!cut && cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    cut = true;
  }
  return { lines, cut };
}
const warnings: string[] = [];
function drawWrapped(font: Font, x: number, firstBaseline: number, lineH: number, text: string, maxW: number, maxLines: number, color: number[], label: string): void {
  const r = wrapText(font, text, maxW, maxLines);
  if (r.cut) warnings.push(`CUT TEXT [${label}]: "${text}"`);
  r.lines.forEach((ln, i) => drawText(font, x, firstBaseline + i * lineH, ln, color));
}

// Badge: filled tag with white caps text, right-aligned at xRight.
function badgeColor(kind: string): number[] {
  if (kind === "CONFIRMED") return BLUE;
  if (kind === "OFFICIAL") return GREEN;
  if (kind === "CLAIM") return RED;
  if (kind === "REPORTED") return AMBER;
  return MUTED;
}
function drawBadge(xRight: number, yTop: number, kind: string): number {
  const f = F_BADGE();
  const w = Math.ceil(textWidth(f, kind)) + 12;
  const x = xRight - w;
  rect(x, yTop, w, 16, badgeColor(kind));
  drawText(f, x + 6, yTop + 12, kind, WHITE);
  return w;
}

// ---------------------------------------------------------------- scenes
// Each scene draws INSIDE the art box (x, y, w, h). No text except big
// numerals that are part of the scene. Headlines live BELOW the art box.
function sceneJobs(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [43, 30, 28]);
  const bars = [0.85, 0.72, 0.78, 0.6, 0.66, 0.42, 0.18];
  const bw = Math.floor(w / bars.length);
  for (let i = 0; i < bars.length; i++) {
    const bh = Math.floor(bars[i] * (h - 22));
    rect(x + i * bw + 3, y + h - 8 - bh, bw - 6, bh, i === bars.length - 1 ? RED : [196, 84, 72]);
  }
  line(x + 4, y + 24, x + w - 6, y + h - 12, [247, 243, 234]);
  tri(x + w - 14, y + h - 18, x + w - 4, y + h - 12, x + w - 14, y + h - 6, [247, 243, 234]);
  drawText(loadFont("serif-bold-28"), x + 10, y + 44, "-6,000", WHITE);
}
function scenePapua(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [96, 104, 110]);
  poly(
    [
      [x, y + h],
      [x + w * 0.25, y + h * 0.35],
      [x + w * 0.5, y + h],
    ],
    [58, 66, 72]
  );
  poly(
    [
      [x + w * 0.4, y + h],
      [x + w * 0.72, y + h * 0.28],
      [x + w, y + h],
    ],
    [70, 78, 84]
  );
  circle(x + w * 0.3, y + h * 0.3, 9, [210, 208, 200]);
  circle(x + w * 0.36, y + h * 0.2, 12, [226, 223, 214]);
  circle(x + w * 0.68, y + h * 0.24, 10, [210, 208, 200]);
  tri(x + w * 0.12, y + h - 8, x + w * 0.22, y + h - 34, x + w * 0.32, y + h - 8, [196, 150, 90]);
  tri(x + w * 0.58, y + h - 8, x + w * 0.68, y + h - 30, x + w * 0.78, y + h - 8, [150, 120, 80]);
  rect(x, y + h - 8, w, 8, [40, 44, 48]);
}
function sceneKyiv(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, NIGHT);
  for (let i = 0; i < 14; i++) {
    const sx = x + 8 + ((i * 37) % (w - 16));
    const sy = y + 6 + ((i * 23) % Math.max(1, Math.floor(h * 0.4)));
    setPx(sx, sy, WHITE);
    setPx(sx + 1, sy, WHITE);
  }
  rect(x + w * 0.1, y + h * 0.55, w * 0.8, h * 0.45, [16, 20, 36]);
  tri(x + w * 0.3, y + h * 0.55, x + w * 0.5, y + h * 0.3, x + w * 0.7, y + h * 0.55, [16, 20, 36]);
  vline(x + w * 0.82, y + h * 0.12, Math.floor(h * 0.55), [200, 200, 200]);
  rect(x + w * 0.82, y + h * 0.16, 26, 7, [36, 90, 170]);
  rect(x + w * 0.82, y + h * 0.16 + 7, 26, 7, [240, 200, 60]);
  for (let i = 0; i < 3; i++) {
    const cx = x + w * (0.2 + i * 0.14);
    rect(cx, y + h - 22, 5, 14, [240, 236, 224]);
    circle(cx + 2, y + h - 26, 3, [250, 190, 60]);
  }
}
function sceneWallSt(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [28, 28, 30]);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      const rw = Math.floor(w / 8) - 4;
      rect(x + c * Math.floor(w / 8) + 2, y + 5 + r * 12, rw, 8, (r + c) % 3 === 0 ? [120, 30, 26] : RED);
    }
  }
  line(x + 6, y + 6, x + w - 8, y + h - 6, [255, 90, 70]);
  tri(x + w - 16, y + h - 12, x + w - 6, y + h - 6, x + w - 16, y + h - 2, [255, 90, 70]);
}
function sceneTsmc(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  circle(x + w - 16, y + 12, 9, [250, 200, 60]);
  rect(x + w * 0.08, y + h * 0.3, w * 0.6, h * 0.7, [240, 240, 236]);
  rect(x + w * 0.08, y + h * 0.3, w * 0.6, 6, [29, 78, 137]);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 5; c++) rect(x + w * 0.12 + c * 22, y + h * 0.42 + r * 8, 14, 6, [120, 170, 210]);
  line(x + w * 0.72, y + h * 0.15, x + w * 0.9, y + h * 0.75, [200, 160, 40]);
  tri(x + w * 0.88, y + h * 0.7, x + w * 0.96, y + h * 0.82, x + w * 0.82, y + h * 0.86, [220, 180, 50]);
  rect(x, y + h - 5, w, 5, [90, 120, 70]);
}
function sceneTunisia(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [214, 228, 240]);
  circle(x + w * 0.8, y + h * 0.22, 8, [250, 200, 60]);
  rect(x, y + h * 0.55, w, h * 0.45, [22, 80, 120]);
  poly(
    [
      [x + w * 0.2, y + h * 0.62],
      [x + w * 0.72, y + h * 0.62],
      [x + w * 0.62, y + h * 0.78],
      [x + w * 0.3, y + h * 0.78],
    ],
    [90, 60, 40]
  );
  vline(x + w * 0.46, y + h * 0.3, Math.floor(h * 0.32), [60, 45, 30]);
  tri(x + w * 0.46, y + h * 0.32, x + w * 0.46, y + h * 0.6, x + w * 0.68, y + h * 0.6, [240, 236, 224]);
  for (let i = 0; i < 3; i++) {
    const wx = x + w * (0.1 + i * 0.3);
    line(wx, y + h * 0.88, wx + 12, y + h * 0.88, [240, 240, 236]);
  }
  ring(x + w * 0.82, y + h * 0.7, 5, [250, 200, 60]);
}
function sceneHormuz(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [22, 80, 120]);
  rect(x, y + h * 0.62, w, h * 0.38, [14, 56, 92]);
  rect(x + w * 0.12, y + h * 0.42, w * 0.6, 12, [30, 30, 32]);
  rect(x + w * 0.62, y + h * 0.28, 14, 10, [220, 220, 214]);
  circle(x + w * 0.82, y + h * 0.5, 6, [40, 40, 40]);
  for (let a = 0; a < 8; a++) {
    const rad = (a * Math.PI) / 4;
    line(x + w * 0.82, y + h * 0.5, Math.round(x + w * 0.82 + 10 * Math.cos(rad)), Math.round(y + h * 0.5 + 10 * Math.sin(rad)), [40, 40, 40]);
  }
  for (let a = 0; a < 8; a++) {
    const rad = (a * Math.PI) / 4 + 0.4;
    line(x + w * 0.3, y + h * 0.3, Math.round(x + w * 0.3 + 12 * Math.cos(rad)), Math.round(y + h * 0.3 + 12 * Math.sin(rad)), [250, 190, 60]);
  }
  circle(x + w * 0.3, y + h * 0.3, 5, [250, 120, 40]);
}
function sceneRbi(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [232, 220, 196]);
  rect(x + w * 0.15, y + h * 0.25, w * 0.7, h * 0.75, [250, 246, 236]);
  tri(x + w * 0.1, y + h * 0.25, x + w * 0.5, y + h * 0.05, x + w * 0.9, y + h * 0.25, [150, 120, 80]);
  for (let i = 0; i < 4; i++) rect(x + w * (0.2 + i * 0.16), y + h * 0.35, 8, h * 0.55, [150, 120, 80]);
  drawText(loadFont("serif-bold-20"), x + w * 0.36, y + h * 0.68, "6.00%", INK);
}
function sceneWoolies(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [22, 120, 60]);
  rect(x, y + h * 0.35, w, h * 0.65, [240, 240, 236]);
  rect(x, y + h * 0.35, w, 6, [200, 200, 196]);
  for (let c = 0; c < 4; c++) rect(x + 8 + c * Math.floor(w / 4), y + h * 0.48, Math.floor(w / 4) - 12, h * 0.4, [140, 190, 150]);
  ring(x + w * 0.78, y + h * 0.22, 8, [250, 200, 60]);
  rect(x + w * 0.78 - 9, y + h * 0.22, 18, 14, [60, 60, 64]);
  circle(x + w * 0.78, y + h * 0.22 + 6, 2, [250, 200, 60]);
}
function sceneKospi(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [250, 244, 236]);
  const tops = [0.2, 0.3, 0.42, 0.55, 0.68];
  for (let i = 0; i < tops.length; i++) {
    const cx = x + 10 + i * Math.floor((w - 20) / tops.length);
    vline(cx + 4, y + Math.floor(tops[i] * h), 12, RED);
    rect(cx, y + Math.floor(tops[i] * h) + 3, 9, 7, RED);
  }
  line(x + 6, y + 22, x + w - 6, y + h - 8, RED);
  drawText(loadFont("serif-bold-20"), x + 8, y + 18, "-5.01%", RED);
}
function sceneSydney(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [250, 210, 140]);
  circle(x + w * 0.78, y + h * 0.26, 11, [250, 120, 30]);
  const hs = [0.5, 0.65, 0.45, 0.7, 0.55];
  for (let i = 0; i < hs.length; i++) {
    rect(x + 6 + i * Math.floor((w - 12) / hs.length), y + h - Math.floor(hs[i] * h) - 6, Math.floor((w - 12) / hs.length) - 4, Math.floor(hs[i] * h), [120, 90, 70]);
  }
  for (let i = 0; i < 3; i++) {
    const wx = x + w * (0.25 + i * 0.22);
    for (let t = 0; t < 10; t++) setPx(Math.round(wx + 3 * Math.sin(t)), y + 8 + t * 2, [200, 90, 30]);
  }
  rect(x, y + h - 6, w, 6, [90, 70, 55]);
}
function sceneOecd(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [226, 236, 228]);
  circle(x + w * 0.32, y + h * 0.5, Math.floor(h * 0.38), [70, 130, 180]);
  ring(x + w * 0.32, y + h * 0.5, Math.floor(h * 0.38), [30, 90, 140]);
  hline(x + w * 0.32 - Math.floor(h * 0.38), y + h * 0.5, Math.floor(h * 0.76), [30, 90, 140]);
  vline(x + w * 0.32, y + h * 0.12, Math.floor(h * 0.76), [30, 90, 140]);
  line(x + w * 0.62, y + h * 0.75, x + w * 0.88, y + h * 0.25, GREEN);
  tri(x + w * 0.88, y + h * 0.25, x + w * 0.8, y + h * 0.3, x + w * 0.88, y + h * 0.38, GREEN);
  drawText(loadFont("serif-bold-20"), x + w * 0.58, y + h * 0.88, "3.2%", GREEN);
}
function sceneFtse(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [24, 40, 56]);
  const bars = [0.35, 0.5, 0.45, 0.62, 0.58, 0.75, 0.9];
  const bw = Math.floor(w / bars.length);
  for (let i = 0; i < bars.length; i++) {
    const bh = Math.floor(bars[i] * (h - 16));
    rect(x + i * bw + 3, y + h - 6 - bh, bw - 6, bh, i === bars.length - 1 ? [80, 200, 110] : [60, 140, 90]);
  }
  drawText(loadFont("serif-bold-20"), x + 8, y + 16, "11,000", WHITE);
}
function sceneParis(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [240, 228, 210]);
  poly(
    [
      [x + w * 0.3, y + h],
      [x + w * 0.42, y + h * 0.15],
      [x + w * 0.5, y + h * 0.05],
      [x + w * 0.58, y + h * 0.15],
      [x + w * 0.7, y + h],
      [x + w * 0.6, y + h],
      [x + w * 0.55, y + h * 0.6],
      [x + w * 0.45, y + h * 0.6],
      [x + w * 0.4, y + h],
    ],
    [70, 60, 55]
  );
  rect(x + w * 0.68, y + h * 0.72, w * 0.26, 8, [30, 40, 55]);
  rect(x + w * 0.74, y + h * 0.58, 10, 8, [30, 40, 55]);
  rect(x, y + h - 5, w, 5, [90, 110, 130]);
}
function sceneChess(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [240, 230, 214]);
  const cs = Math.floor(Math.min(w, h) / 4.4);
  const ox = x + Math.floor((w - cs * 4) / 2);
  const oy = y + Math.floor((h - cs * 4) / 2);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) rect(ox + c * cs, oy + r * cs, cs, cs, (r + c) % 2 === 0 ? [240, 230, 214] : [60, 48, 38]);
  circle(ox + cs * 1 + cs / 2, oy + cs * 1 + cs / 2, Math.floor(cs * 0.32), WHITE);
  circle(ox + cs * 2 + cs / 2, oy + cs * 2 + cs / 2, Math.floor(cs * 0.32), [30, 30, 30]);
  circle(ox + cs * 3 + cs / 2, oy + cs * 0 + cs / 2, Math.floor(cs * 0.28), [30, 30, 30]);
}

// ---------------------------------------------------------------- data
interface Lead {
  kicker: string;
  badge: string;
  headline: string;
  deck: string;
  scene: (x: number, y: number, w: number, h: number) => void;
}
const LEADS: Lead[] = [
  {
    kicker: "WASHINGTON · 4 DEC 2026",
    badge: "CONFIRMED",
    headline: "US JOBS SHOCK",
    deck: "US economy lost 6,000 jobs in November — first negative print. Jobless 4.0%.",
    scene: sceneJobs,
  },
  {
    kicker: "WAMENA, PAPUA · 4 DEC 2026",
    badge: "OFFICIAL",
    headline: "PAPUA TOLL 62",
    deck: "Police say at least 62 dead, 69 hurt, 11,111 displaced; order \"gradually returning\".",
    scene: scenePapua,
  },
  {
    kicker: "KYIV · 4 DEC 2026",
    badge: "CONFIRMED",
    headline: "KYIV MOURNS",
    deck: "Day of mourning in Kyiv for the 2–3 Dec strikes — then fresh evening missiles hit homes: 2 killed, 11+ wounded.",
    scene: sceneKyiv,
  },
];
interface Main {
  kicker: string;
  badge: string;
  headline: string;
  deck: string;
  why: string;
  scene: (x: number, y: number, w: number, h: number) => void;
}
const MAINS: Main[] = [
  { kicker: "NEW YORK · 4 DEC 2026", badge: "CONFIRMED", headline: "WALL ST SINKS ON JOBS SHOCK", deck: "Nasdaq −2.37% · Bitcoin <$50,000", why: "The jobs shock plus AI doubts erased a week of gains in one day.", scene: sceneWallSt },
  { kicker: "PHOENIX · 4 DEC 2026", badge: "CLAIM", headline: "TRUMP AT TSMC: \"$365BN\" CLAIM", deck: "Trump: $365bn. TSMC: $265bn.", why: "The $100bn gap between the claim and the company line became the day's fact-check.", scene: sceneTsmc },
  { kicker: "TUNIS · 4 DEC 2026", badge: "CONFIRMED", headline: "TUNISIA: MIGRANT BOAT SINKS, 23+ DEAD", deck: "23+ dead incl. 4 children; 14+ rescued.", why: "The deadliest Mediterranean crossing of the week — four of the dead were children.", scene: sceneTunisia },
  { kicker: "HORMUZ · 4 DEC 2026", badge: "CLAIM", headline: "THREE TANKERS HIT IN HORMUZ", deck: "IRGC claims 3 tankers mined.", why: "Three tankers mined in the world's key oil chokepoint — Brent spiked.", scene: sceneHormuz },
  { kicker: "MUMBAI · 4 DEC 2026", badge: "OFFICIAL", headline: "RBI HIKES TO 6.00%", deck: "Repo +50bps; GDP forecast 7.5%.", why: "India's biggest hike in four years — inflation broke the 6% ceiling.", scene: sceneRbi },
  { kicker: "SYDNEY · 4 DEC 2026", badge: "CONFIRMED", headline: "WOOLWORTHS BREACH: 14M RECORDS", deck: "Database holding ~14m records.", why: "One of Australia's biggest-ever customer-data breaches — on the day a court ruled its discounts misleading.", scene: sceneWoolies },
  { kicker: "SEOUL · 4 DEC 2026", badge: "CONFIRMED", headline: "KOSPI CRASHES 5.01%", deck: "Samsung −6.07%, Hynix −6.28%.", why: "The AI sell-off went global — Seoul's chip giants led the fall.", scene: sceneKospi },
  { kicker: "SYDNEY · 4 DEC 2026", badge: "CONFIRMED", headline: "SYDNEY SWELTERS PAST 41°C", deck: "41.1°C at airport; night 25.5°C.", why: "The season's first major heatwave, with total fire bans across the city.", scene: sceneSydney },
  { kicker: "PARIS · 4 DEC 2026", badge: "CONFIRMED", headline: "OECD LIFTS GROWTH TO 3.2%", deck: "Growth raised to 3.2%; AI cited.", why: "The world economy is growing faster than expected — despite the energy-shock warning.", scene: sceneOecd },
  { kicker: "LONDON · 4 DEC 2026", badge: "CONFIRMED", headline: "FTSE 100 BREAKS 11,000", deck: "First time past 11,000.", why: "London's index crossed 11,000 for the first time ever.", scene: sceneFtse },
  { kicker: "PARIS · 4 DEC 2026", badge: "CONFIRMED", headline: "40 NATIONS TARGET SHADOW FLEET", deck: "600+ ships; boarding to tighten.", why: "Forty nations agreed to choke the fleet funding Russia's war.", scene: sceneParis },
  { kicker: "GENEVA · 4 DEC 2026", badge: "CONFIRMED", headline: "CHESS GAME 9: DRAW", deck: "Draw in 41 moves; lead 5.5–3.5.", why: "The challenger let a win slip — the title race stays open with five games left.", scene: sceneChess },
];
interface Brief {
  kicker: string;
  badge: string;
  headline: string;
}
const BRIEFS: Brief[] = [
  { kicker: "NEW YORK · 4 DEC 2026", badge: "REPORTED", headline: "OPENAI MISS SPOOKS AI" },
  { kicker: "RIYADH · 4 DEC 2026", badge: "CONFIRMED", headline: "SAUDI STOPS HOUTHI MISSILE" },
  { kicker: "WASHINGTON · 4 DEC 2026", badge: "CONFIRMED", headline: "TRUMP BACKS ISRAEL STRIKES" },
  { kicker: "KYIV · 4 DEC 2026", badge: "CONFIRMED", headline: "KYIV TOLL 14, 88 HURT" },
  { kicker: "BLACK SEA · 4 DEC 2026", badge: "CLAIM", headline: "RUSSIA CLAIMS SHIP HIT" },
  { kicker: "GREENBELT · 4 DEC 2026", badge: "CONFIRMED", headline: "BOLTON: 6 MONTHS, $2.25M FINE" },
  { kicker: "SEOUL · 4 DEC 2026", badge: "CONFIRMED", headline: "YOON SENTENCE CUT TO 23 YEARS" },
  { kicker: "TEHRAN · 4 DEC 2026", badge: "CONFIRMED", headline: "PAKISTAN PM IN TEHRAN" },
  { kicker: "NYALA, SUDAN · 4 DEC 2026", badge: "CONFIRMED", headline: "WORLD VISION SITE HIT" },
  { kicker: "YORK · 4 DEC 2026", badge: "CONFIRMED", headline: "TRUMP BEATS O'SULLIVAN 6–4" },
  { kicker: "FRANKFURT · 4 DEC 2026", badge: "CONFIRMED", headline: "ECB: DECEMBER HIKE PRUDENT" },
  { kicker: "ROME · 4 DEC 2026", badge: "CONFIRMED", headline: "ITALY STRIKE HALTS FLIGHTS" },
  { kicker: "THE HAGUE · 4 DEC 2026", badge: "CONFIRMED", headline: "DUTERTE TRIAL: ALSTON TESTIFIES" },
  { kicker: "BEIRUT · 4 DEC 2026", badge: "CONFIRMED", headline: "HEZBOLLAH 'DAY OF RAGE'" },
  { kicker: "MONTEVIDEO · 4 DEC 2026", badge: "CONFIRMED", headline: "MILEI TAKES MERCOSUR HELM" },
];

// ---------------------------------------------------------------- layout
const NUMBERS =
  "JOBS −6,000 · NASDAQ −2.37% · BITCOIN < $50,000 · PAPUA 62 · KYIV 14 · TUNISIA 23+ · FTSE 11,000 · KOSPI −5.01% · RBI 6.00% · SYDNEY 41.1°C";
const TIMELINE =
  "04:30 RBI HIKES 6.00% · 06:30 KOSPI −5.01% · 13:30 US JOBS −6,000 · 19:22 KYIV STRIKES · 21:00 WALL ST −1.47%";
const DATE_CHECKS = [
  "CUT — REAGAN FORUM KEYNOTE: 16:00 PST 4 DEC = 00:00 UTC 5 DEC.",
  "CUT — GAMBIA VOTE: election is Sat 5 Dec, not 4 Dec.",
  "CUT — GONZALEZ RETURNS: landed Thu 3 Dec, not 4 Dec.",
  "CUT — NEPAL TOLL 5,366: conflicts with 3,915 declared.",
];
const TALLY = "USA 6 · EUROPE 10 · MIDEAST 3 · ASIA 4 · OCEANIA 3 · AFRICA 2 · GLOBAL 1 · LATAM 1";

function render(): void {
  fill(PAPER);

  // ---- masthead
  drawTextCentered(F_TITLE(), W / 2, 40, "THE WORLD IN ONE DAY", INK);
  drawTextCentered(F_KICK(), W / 2, 56, "FRIDAY, 4 DECEMBER 2026  ·  30 DATED STORIES  ·  8 REGIONS", MUTED);
  rect(8, 62, W - 16, 2, INK);

  // ---- BY THE NUMBERS band
  rect(8, 68, W - 16, 28, INK);
  rect(8, 68, 120, 28, RED);
  drawTextCentered(F_KICK(), 8 + 60, 68 + 19, "BY THE NUMBERS", WHITE);
  const numFont = F_KICK();
  const numW = textWidth(numFont, NUMBERS);
  if (numW > W - 16 - 120 - 16) warnings.push(`NUMBERS STRIP OVERFLOW: ${Math.round(numW)}px`);
  drawText(numFont, 132, 68 + 19, NUMBERS, PAPER);

  // ---- UTC TIMELINE strip (only verified UTC anchors — never invent a time)
  rect(8, 100, W - 16, 22, WHITE);
  hline(8, 100, W - 16, INK);
  hline(8, 121, W - 16, INK);
  rect(8, 100, 110, 22, RED);
  drawTextCentered(F_KICK(), 8 + 55, 100 + 16, "UTC TIMELINE", WHITE);
  const tlW = textWidth(numFont, TIMELINE);
  if (tlW > W - 16 - 110 - 16) warnings.push(`TIMELINE STRIP OVERFLOW: ${Math.round(tlW)}px`);
  drawText(numFont, 128, 100 + 16, TIMELINE, INK);

  // ---- leads (3 columns)
  const leadXs = [8, 347, 686];
  const leadW = 330;
  const leadY = 128;
  const artH = 72;
  LEADS.forEach((ld, i) => {
    const x = leadXs[i];
    // art box, then a hard gap, then text — headline never touches art
    ld.scene(x, leadY, leadW, artH);
    rect(x, leadY, leadW, 1, INK);
    rect(x, leadY + artH - 1, leadW, 1, INK);
    const textY = leadY + artH + 6;
    drawText(F_KICK(), x, textY + 10, ld.kicker, RED);
    drawBadge(x + leadW, textY, ld.badge);
    drawWrapped(F_LEAD(), x, textY + 10 + 31, 31, ld.headline, leadW, 2, INK, "LEAD " + (i + 1));
    drawWrapped(F_DECK(), x, textY + 10 + 31 + 31 + 17, 17, ld.deck, leadW, 3, MUTED, "LEAD-DECK " + (i + 1));
  });

  // ---- mains (4 cols x 3 rows)
  const mainXs = [8, 262, 516, 770];
  const mainW = 246;
  const mainY0 = 338;
  const rowH = 151;
  const mainArtH = 38;
  MAINS.forEach((m, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = mainXs[col];
    const y = mainY0 + row * rowH;
    m.scene(x, y, mainW, mainArtH);
    rect(x, y, mainW, 1, INK);
    rect(x, y + mainArtH - 1, mainW, 1, INK);
    const textY = y + mainArtH + 4;
    drawText(F_KICK(), x, textY + 10, m.kicker, RED);
    drawBadge(x + mainW, textY, m.badge);
    drawWrapped(F_MAIN(), x, textY + 10 + 19, 19, m.headline, mainW, 2, INK, "MAIN " + (i + 1));
    drawWrapped(F_SMALL(), x, textY + 10 + 19 + 19 + 14, 14, m.deck, mainW, 1, MUTED, "MAIN-DECK " + (i + 1));
    drawWrapped(F_SMALL(), x, textY + 10 + 19 + 19 + 14 + 13, 13, "WHY: " + m.why, mainW, 3, INK, "MAIN-WHY " + (i + 1));
  });

  // ---- briefs (3 cols x 5 rows, one line each — no wrap overlap)
  const briefXs = [8, 347, 686];
  const briefW = 330;
  const briefY0 = 797;
  const briefRowH = 26;
  BRIEFS.forEach((b, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = briefXs[col];
    const y = briefY0 + row * briefRowH;
    const num = String(i + 4);
    drawText(F_KICK(), x, y + 9, b.kicker + " · ", MUTED);
    drawText(F_KICK(), x + textWidth(F_KICK(), b.kicker + " · "), y + 9, b.badge, badgeColor(b.badge));
    drawText(F_BRIEF(), x, y + 25, num + ".", RED);
    const numW = textWidth(F_BRIEF(), num + ". ");
    drawWrapped(F_BRIEF(), x + numW, y + 25, 16, b.headline, briefW - numW, 1, INK, "BRIEF " + (i + 4));
  });

  // ---- bottom: map (left) + DATE CHECK (right)
  const botY = 933;
  const botH = 88;
  rect(8, botY, 508, botH, WHITE);
  rect(8, botY, 508, 1, INK);
  rect(524, botY, 492, botH, WHITE);
  rect(524, botY, 492, 1, INK);
  drawText(F_BADGE(), 16, botY + 12, "30 STORIES · 8 REGIONS", INK);
  drawText(F_BADGE(), 532, botY + 12, "DATE CHECK — WHAT WE CUT (NOT 4 DEC)", RED);
  if (textWidth(F_KICK(), TALLY) > 492) warnings.push(`TALLY OVERFLOW: ${Math.round(textWidth(F_KICK(), TALLY))}px`);
  drawMap(16, botY + 18, 492, 42);
  drawText(F_KICK(), 16, botY + 74, TALLY, MUTED);
  drawText(F_KICK(), 16, botY + 83, "SOURCES: REUTERS · AP · WSJ · AL JAZEERA · AFP · BBC · CHESS.COM", MUTED);
  DATE_CHECKS.forEach((dc, i) => {
    if (textWidth(F_SMALL(), dc) > 492) warnings.push(`DATE CHECK OVERFLOW: "${dc}"`);
    drawText(F_SMALL(), 532, botY + 30 + i * 13, dc, INK);
  });
  drawText(F_KICK(), 532, botY + 83, "EVERY STORY ABOVE IS DATED 4 DEC 2026.", MUTED);
}

// Schematic world map with numbered pins for the 15 lead+main stories.
function drawMap(x0: number, y0: number, w: number, h: number): void {
  const land: [number, number][][] = [
    // North America
    [[28, 8], [95, 4], [150, 10], [148, 32], [120, 44], [95, 38], [60, 44], [30, 34], [18, 18]],
    // South America
    [[140, 52], [168, 50], [185, 62], [172, 82], [152, 80], [138, 64]],
    // Europe
    [[238, 6], [282, 4], [296, 14], [288, 30], [258, 34], [240, 26], [230, 14]],
    // Africa
    [[242, 40], [292, 38], [306, 52], [296, 76], [262, 80], [244, 62]],
    // Asia
    [[300, 6], [420, 4], [452, 16], [440, 38], [400, 48], [350, 44], [310, 34], [296, 18]],
    // Oceania
    [[408, 62], [448, 60], [458, 72], [430, 80], [408, 74]],
  ];
  const sx = w / 480;
  const sy = h / 88;
  for (const cont of land) {
    poly(
      cont.map(([px, py]): [number, number] => [x0 + px * sx, y0 + py * sy]),
      [196, 206, 196]
    );
  }
  const pins: [number, number, number][] = [
    [70, 22, 1], [438, 70, 2], [272, 10, 3], [84, 30, 4], [60, 28, 5],
    [236, 46, 6], [330, 44, 7], [366, 40, 8], [424, 62, 9], [416, 28, 10],
    [458, 82, 11], [212, 56, 12], [240, 8, 13], [256, 30, 14], [284, 26, 15],
  ];
  const f = F_KICK();
  for (const [px, py, n] of pins) {
    const cx = x0 + px * sx;
    const cy = y0 + py * sy;
    circle(cx, cy, 6, RED);
    ring(cx, cy, 6, WHITE);
    const label = String(n);
    drawText(f, cx - textWidth(f, label) / 2, cy + 3.5, label, WHITE);
  }
}

// ---------------------------------------------------------------- PNG encode
function crc32(data: Buffer): number {
  let table: number[] | undefined = (crc32 as unknown as { t?: number[] }).t;
  if (!table) {
    table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    (crc32 as unknown as { t: number[] }).t = table;
  }
  let crc = 0xffffffff;
  for (const b of data) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}
function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(buf.subarray(y * W * 3, (y + 1) * W * 3)).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- main
function main(): void {
  render();
  if (warnings.length > 0) {
    for (const w of warnings) console.error("WARN: " + w);
    process.exit(1);
  }
  const png = encodePng();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  // Rule 36: never remove /output itself — clear only its entries.
  for (const entry of fs.readdirSync(OUT_DIR)) {
    fs.rmSync(path.join(OUT_DIR, entry), { recursive: true, force: true });
  }
  const outPath = path.join(OUT_DIR, "entry.png");
  fs.writeFileSync(outPath, png);
  fs.chmodSync(outPath, 0o644);
  console.log(`wrote ${outPath} ${png.length} bytes ${W}x${H}`);
}

main();
