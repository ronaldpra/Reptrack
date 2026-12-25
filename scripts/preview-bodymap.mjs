#!/usr/bin/env node
/**
 * Renders the body map geometry to an HTML/SVG preview (dev aid for tuning paths).
 * Usage: node scripts/preview-bodymap.mjs <out.html> — then screenshot it in a browser.
 * Mirrors the drawing rules of src/features/muscles/BodyMap.tsx.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const geo = JSON.parse(readFileSync(join(root, 'src/features/muscles/bodyGeometry.json'), 'utf8'));

function mirrorPath(d) {
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, (n) =>
    i++ % 2 === 0 ? String(+(100 - Number(n)).toFixed(2)) : n,
  );
}
const expand = (g) => [
  ...(g.single ?? []),
  ...(g.mirror ?? []),
  ...(g.mirror ?? []).map(mirrorPath),
];

// Sample intensities to preview every color step.
const LEVELS = {
  chest: 1,
  shoulders: 0.75,
  biceps: 0.5,
  abs: 0.25,
  quads: 1,
  back: 0.75,
  glutes: 0.5,
  hamstrings: 0.25,
  triceps: 0,
  forearms: 0.25,
  calves: 0,
};
const SELECTED = 'chest';

function figure(view) {
  // Two passes: outlines first, fills on top, so seams between parts disappear.
  const parts = expand(geo.silhouette);
  const sil =
    parts.map((d) => `<path d="${d}" fill="#3A3A40" stroke="#3A3A40" stroke-width="1"/>`).join('') +
    parts.map((d) => `<path d="${d}" fill="url(#body)"/>`).join('');
  const muscles = Object.entries(geo[view])
    .map(([m, g]) => {
      const lvl = LEVELS[m] ?? 0;
      const fill = lvl > 0 ? 'url(#trained)' : '#2C2C31';
      const op = lvl > 0 ? 0.3 + lvl * 0.7 : 1;
      const sel = m === SELECTED;
      return expand(g)
        .map(
          (d) =>
            (sel
              ? `<path d="${d}" fill="none" stroke="#C6F432" stroke-opacity="0.35" stroke-width="3"/>`
              : '') +
            `<path d="${d}" fill="${fill}" fill-opacity="${op}" stroke="${sel ? '#F5F5F7' : '#0A0A0B'}" stroke-width="${sel ? 0.9 : 0.6}" stroke-linejoin="round"/>`,
        )
        .join('');
    })
    .join('');
  return `<svg viewBox="${geo.viewBox}" width="300" height="642"><defs>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#202024"/><stop offset="1" stop-color="#18181B"/></linearGradient>
    <linearGradient id="trained" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D4FA5C"/><stop offset="1" stop-color="#A8D61A"/></linearGradient>
    </defs>${sil}${muscles}</svg>`;
}

const html = `<!doctype html><html><body style="margin:0;background:#141416;display:flex;gap:24px;padding:24px">${figure('front')}${figure('back')}</body></html>`;
writeFileSync(process.argv[2] ?? 'bodymap-preview.html', html);
console.log('written');
