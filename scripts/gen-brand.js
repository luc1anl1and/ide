// Generates the app's brand images from one SVG mark:
//   src/renderer/assets/logo.png   512x512  (title bar, welcome screen, installer)
//   src/renderer/assets/icon.png   256x256
//   src/renderer/assets/icon.ico   16..256  (window, taskbar, tray, exe)
//   src/renderer/assets/splash.png 600x600  (startup splash)
// Usage: node scripts/gen-brand.js        (needs the `sharp` package, which npm install already brings in)
'use strict';
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const OUT = path.join(__dirname, '..', 'src', 'renderer', 'assets');
const ACCENT = '#3ddc97', ACCENT2 = '#9cf5cf';

// The mark: a graphite tile with an "L" that reads as a horizon line, and a rising sun in its corner.
const mark = (size = 512, { tile = true } = {}) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b2026"/><stop offset="1" stop-color="#0b0d10"/>
    </linearGradient>
    <linearGradient id="ln" gradientUnits="userSpaceOnUse" x1="150" y1="130" x2="380" y2="390">
      <stop offset="0" stop-color="${ACCENT2}"/><stop offset="1" stop-color="${ACCENT}"/>
    </linearGradient>
    <radialGradient id="sun" cx=".4" cy=".35" r=".7">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${ACCENT2}"/>
    </radialGradient>
  </defs>
  ${tile ? `<rect x="16" y="16" width="480" height="480" rx="116" fill="url(#bg)"/>
  <rect x="17" y="17" width="478" height="478" rx="115" fill="none" stroke="#ffffff" stroke-opacity=".09" stroke-width="2"/>` : ''}
  <path d="M176 134 V350 H368" fill="none" stroke="url(#ln)" stroke-width="70" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="318" cy="200" r="46" fill="url(#sun)"/>
</svg>`;

const splash = () => `
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
  <defs>
    <radialGradient id="glow" cx=".5" cy=".38" r=".55">
      <stop offset="0" stop-color="${ACCENT}" stop-opacity=".16"/><stop offset="1" stop-color="${ACCENT}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="40" y="40" width="520" height="520" rx="64" fill="#0d0f12"/>
  <rect x="40" y="40" width="520" height="520" rx="64" fill="url(#glow)"/>
  <rect x="41" y="41" width="518" height="518" rx="63" fill="none" stroke="#ffffff" stroke-opacity=".08" stroke-width="2"/>
  <g transform="translate(172 110) scale(.5)">${mark(512, { tile: false }).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>
  <text x="300" y="440" text-anchor="middle" font-family="Segoe UI Variable Display, Segoe UI, Inter, sans-serif" font-size="44" font-weight="600" fill="#eef1f4" letter-spacing="-.5" xml:space="preserve">lucianland <tspan fill="${ACCENT}" font-weight="500">ide</tspan></text>
  <text x="300" y="484" text-anchor="middle" font-family="Cascadia Mono, Consolas, monospace" font-size="17" fill="#6b727c" letter-spacing="3">AGENT-NATIVE EDITOR</text>
</svg>`;

function ico(pngs) {
  // ICO container with PNG-compressed entries (supported since Windows Vista)
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let off = head.length;
  pngs.forEach(({ size, buf }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size >= 256 ? 0 : size, e); head.writeUInt8(size >= 256 ? 0 : size, e + 1);
    head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(buf.length, e + 8); head.writeUInt32LE(off, e + 12);
    off += buf.length;
  });
  return Buffer.concat([head, ...pngs.map((p) => p.buf)]);
}

(async () => {
  const png = (svg, size) => sharp(Buffer.from(svg), { density: 72 * Math.max(1, size / 512) * 2 }).resize(size, size).png().toBuffer();
  fs.writeFileSync(path.join(OUT, 'logo.png'), await png(mark(512), 512));
  fs.writeFileSync(path.join(OUT, 'icon.png'), await png(mark(512), 256));
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  fs.writeFileSync(path.join(OUT, 'icon.ico'), ico(await Promise.all(sizes.map(async (size) => ({ size, buf: await png(mark(512), size) })))));
  fs.writeFileSync(path.join(OUT, 'splash.png'), await sharp(Buffer.from(splash()), { density: 144 }).resize(600, 600).png().toBuffer());
  console.log('brand images written to', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
