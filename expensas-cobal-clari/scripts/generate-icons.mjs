// Genera los íconos y pantallas de inicio (splash) de la app a partir de un SVG.
// Uso: npm run icons
import sharp from 'sharp';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const out = new URL('../public/', import.meta.url);
mkdirSync(new URL('icons/', out), { recursive: true });
mkdirSync(new URL('splash/', out), { recursive: true });

// Casa con el interior dividido en dos partes (Cobal azul, Clari rosa).
const mark = (s = 1, cx = 256, cy = 256) => `
  <g transform="translate(${cx - 256 * s} ${cy - 256 * s}) scale(${s})">
    <path d="M256 104 L410 222 Q420 230 420 243 V392 Q420 412 400 412 H112 Q92 412 92 392 V243 Q92 230 102 222 Z" fill="#ffffff"/>
    <rect x="150" y="250" width="98" height="126" rx="14" fill="#2f6fdb"/>
    <rect x="264" y="250" width="98" height="126" rx="14" fill="#d4537e"/>
  </g>`;

const bg = (w, h, r = 0) => `
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#1d2b4f"/><stop offset="1" stop-color="#2a5bb8"/></linearGradient></defs>
  <rect width="${w}" height="${h}" rx="${r}" fill="url(#g)"/>`;

const icon = (rounded) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg(512, 512, rounded ? 112 : 0)}${mark(0.86)}</svg>`;
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg(512, 512)}${mark(0.62)}</svg>`;

writeFileSync(new URL('favicon.svg', out), icon(true));
const png = (svg, size, file) => sharp(Buffer.from(svg)).resize(size, size).png().toFile(new URL(file, out).pathname);

await png(icon(false), 192, 'icons/icon-192.png');
await png(icon(false), 512, 'icons/icon-512.png');
await png(maskable, 512, 'icons/icon-maskable-512.png');
await png(icon(false), 180, 'icons/apple-touch-icon.png');
await png(icon(true), 64, 'icons/favicon-64.png');

// Pantallas de inicio para iPhone (iOS no las genera solo). [ancho, alto, escala] en puntos CSS.
const devices = [
  [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3], [375, 812, 3],
  [414, 896, 3], [414, 896, 2], [375, 667, 2], [440, 956, 3], [402, 874, 3], [320, 568, 2],
];
const links = [];
for (const [w, h, s] of devices) {
  const W = w * s, H = h * s;
  const size = Math.round(Math.min(W, H) * 0.32);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${bg(W, H)}
    <g transform="translate(${W / 2 - size / 2} ${H / 2 - size * 0.75})"><svg width="${size}" height="${size}" viewBox="0 0 512 512">${mark(1)}</svg></g>
    <text x="${W / 2}" y="${H / 2 + size * 0.55}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${Math.round(W * 0.07)}" fill="#ffffff">Expensas</text>
    <text x="${W / 2}" y="${H / 2 + size * 0.55 + W * 0.075}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${Math.round(W * 0.045)}" fill="#c9d6f2">Cobal &amp; Clari</text>
  </svg>`;
  const file = `splash/splash-${W}x${H}.png`;
  await sharp(Buffer.from(svg)).png().toFile(new URL(file, out).pathname);
  links.push(`<link rel="apple-touch-startup-image" href="/${file}" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${s}) and (orientation: portrait)" />`);
}

// Inserta los <link> de splash en index.html
const htmlPath = new URL('../index.html', import.meta.url);
let html = readFileSync(htmlPath, 'utf8');
html = html.replace(/<!--SPLASH-->[\s\S]*?<!--\/SPLASH-->|<!--SPLASH-->/, `<!--SPLASH-->\n    ${links.join('\n    ')}\n    <!--/SPLASH-->`);
writeFileSync(htmlPath, html);
console.log('Íconos y splash generados.');
