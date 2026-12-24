#!/usr/bin/env node
/**
 * Generates RepTrack's app icon, Android adaptive icon layers and splash icon as PNGs.
 * Dependency-free: shapes are rasterised from signed-distance functions with 4×4
 * supersampling and encoded with Node's zlib. Run: `npm run icons`.
 *
 * Design: a lime dumbbell on the app's near-black background (theme tokens).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'images');

const BG = [0x0a, 0x0a, 0x0b];
const ACCENT = [0xc6, 0xf4, 0x32];
const WHITE = [0xff, 0xff, 0xff];

// ───────── PNG encoding ─────────
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ───────── Shapes (unit square coordinates, 0..1) ─────────
/** Signed distance to a rounded rectangle centred at (cx, cy). */
function roundedRect(px, py, cx, cy, w, h, r) {
  const qx = Math.abs(px - cx) - w / 2 + r;
  const qy = Math.abs(py - cy) - h / 2 + r;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

/** Dumbbell glyph centred at (0.5, 0.5), `scale` = fraction of the canvas it spans. */
function dumbbell(px, py, scale) {
  // Map to glyph space where the glyph spans -0.5..0.5 horizontally.
  const x = (px - 0.5) / scale;
  const y = (py - 0.5) / scale;
  const shapes = [
    roundedRect(x, y, 0, 0, 0.56, 0.085, 0.04), // bar
    roundedRect(x, y, -0.25, 0, 0.11, 0.5, 0.05), // inner plates
    roundedRect(x, y, 0.25, 0, 0.11, 0.5, 0.05),
    roundedRect(x, y, -0.4, 0, 0.1, 0.34, 0.045), // outer plates
    roundedRect(x, y, 0.4, 0, 0.1, 0.34, 0.045),
  ];
  return Math.min(...shapes) * scale;
}

/**
 * Renders a layer: `background` RGB or null (transparent), glyph color and scale.
 * `cornerRadius` (0..0.5) rounds the background square (0 = full bleed).
 */
function render(size, { background, glyph, scale, cornerRadius = 0 }) {
  const out = Buffer.alloc(size * size * 4);
  const S = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let bgCov = 0;
      let glyphCov = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const u = (px + (sx + 0.5) / S) / size;
          const v = (py + (sy + 0.5) / S) / size;
          if (background) {
            const inBg =
              cornerRadius > 0 ? roundedRect(u, v, 0.5, 0.5, 1, 1, cornerRadius) <= 0 : true;
            if (inBg) bgCov++;
          }
          if (glyph && dumbbell(u, v, scale) <= 0) glyphCov++;
        }
      }
      const total = S * S;
      const g = glyphCov / total;
      const b = background ? bgCov / total : 0;
      const alpha = Math.max(g, b);
      const i = (py * size + px) * 4;
      if (alpha === 0) continue;
      // Glyph over background ("over" compositing with premultiplied coverage).
      const color = [0, 1, 2].map((c) => {
        const base = background ? background[c] * b : 0;
        const top = glyph ? glyph[c] * g : 0;
        return Math.round((top + base * (1 - g)) / alpha);
      });
      out[i] = color[0];
      out[i + 1] = color[1];
      out[i + 2] = color[2];
      out[i + 3] = Math.round(alpha * 255);
    }
  }
  return encodePng(size, out);
}

function save(name, png) {
  const path = join(OUT, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, png);
  console.log(`✓ ${name} (${Math.round(png.length / 1024)} KB)`);
}

// Legacy/store icon: full bleed, glyph at ~62 %.
save('icon.png', render(1024, { background: BG, glyph: ACCENT, scale: 0.62 }));
// Adaptive icon: glyph inside the 66 % safe zone of the foreground layer.
save('android-icon-foreground.png', render(1024, { background: null, glyph: ACCENT, scale: 0.5 }));
save('android-icon-background.png', render(1024, { background: BG, glyph: null, scale: 0 }));
save('android-icon-monochrome.png', render(1024, { background: null, glyph: WHITE, scale: 0.5 }));
// Splash: glyph only, the background color comes from app.json.
save('splash-icon.png', render(512, { background: null, glyph: ACCENT, scale: 0.9 }));
