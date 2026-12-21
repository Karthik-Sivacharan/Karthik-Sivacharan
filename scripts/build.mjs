// Builds the SVGs used by the profile README into ../assets.
// Run with: cd scripts && npm install && npm run build
//
// All text is converted to outlines, so nothing depends on the viewer's fonts.
// All motion is CSS keyframes inside each SVG, which GitHub keeps when the SVG
// is loaded through an <img> tag. Scripts and external files would be dropped.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', 'assets');
fs.mkdirSync(out, { recursive: true });

const font = (pkg, file) =>
  opentype.loadSync(path.join(here, 'node_modules', '@fontsource', pkg, 'files', file));

const F = {
  serif: font('instrument-serif', 'instrument-serif-latin-400-normal.woff'),
  sans: font('geist-sans', 'geist-sans-latin-400-normal.woff'),
  sansM: font('geist-sans', 'geist-sans-latin-500-normal.woff'),
  mono: font('geist-mono', 'geist-mono-latin-400-normal.woff'),
};

// Colours from the portfolio's DESIGN.md.
const C = {
  page: '#0f0f0f',
  surface: '#1a1a1a',
  line: '#292929',
  lineHi: '#3a3a3a',
  white: '#ffffff',
  t100: '#f2f2f2',
  t300: '#a3a3a3',
  t400: '#858585',
  t500: '#525252',
  green: '#12a588',
  greenHi: '#0ac7b4',
  purple: '#772af4',
  purpleHi: '#d16eff',
  red: '#f24f36',
};

const n = (v) => +v.toFixed(2);
const width = (f, s, size, ls = 0) => f.getAdvanceWidth(s, size, { letterSpacing: ls });

/** Text as an outlined <path>. anchor: 'start' | 'middle' | 'end'. */
function text(f, s, x, y, size, { fill = C.white, anchor = 'start', ls = 0, cls, style } = {}) {
  const w = width(f, s, size, ls);
  const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  const d = f.getPath(s, x0, y, size, { letterSpacing: ls }).toPathData(2);
  return `<path${cls ? ` class="${cls}"` : ''}${style ? ` style="${style}"` : ''} fill="${fill}" d="${d}"/>`;
}

/** Greedy word wrap to a pixel width. */
function wrap(f, s, size, max, ls = 0) {
  const lines = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && width(f, next, size, ls) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const para = (f, s, x, y, size, lh, max, opts = {}) =>
  wrap(f, s, size, max, opts.ls)
    .map((l, i) => text(f, l, x, y + i * lh, size, opts))
    .join('');

const REDUCED = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';

const svg = (w, h, label, css, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}"><style>${css}${REDUCED}</style>${body}</svg>\n`;

/** A surface with a lighter line on its top edge, like the cards on the site. */
function card(id, x, y, w, h, r, fill = C.surface) {
  return (
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.lineHi}"/><stop offset=".35" stop-color="${C.line}"/><stop offset="1" stop-color="#1c1c1c"/></linearGradient></defs>` +
    `<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${h - 1}" rx="${r}" fill="${fill}" stroke="url(#${id})"/>`
  );
}

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------
function hero() {
  const W = 846;
  const H = 360;
  const loop = 9; // seconds, the canvas animation on the right

  // Headline, one <path> per word so the words can come in one after another.
  const size = 40;
  const lines = [
    [['I’m', 0], ['Karthik,', 0], ['a', 0], ['product', 0]],
    [['design', 1], ['engineer', 1], ['and', 0]],
    [['I', 0], ['ship', 0], ['products', 1]],
  ];
  const space = width(F.serif, ' ', size);
  let words = '';
  let k = 0;
  lines.forEach((line, li) => {
    let x = 40;
    for (const [w, accent] of line) {
      words += text(F.serif, w, x, 136 + li * 47, size, {
        fill: accent ? C.green : C.t100,
        ls: -0.01,
        cls: 'w',
        style: `animation-delay:${n(0.25 + k * 0.07)}s`,
      });
      x += width(F.serif, w, size, -0.01) + space;
      k += 1;
    }
  });

  const sub = para(
    F.sans,
    'I’m an IC designer at Trainwell, where I led design for our partnership with Peloton. On the side I tinker with agents.',
    40, 274, 14.5, 22, 400,
    { fill: C.t300, ls: -0.006 },
  );

  // The canvas: a button whose corner radius is dragged from 8 to pill.
  const px = 500, py = 60, pw = 306, ph = 240; // panel
  const bw = 196, bh = 52;
  const bx = px + (pw - bw) / 2, by = py + 62; // button
  const h0 = [bx + 12, by + 12]; // radius handle at 8px
  const h1 = [bx + 21, by + 21]; // radius handle at pill
  const rest = [px + pw - 40, py + ph - 34]; // where the cursor waits
  const cy = by + bh + 48; // token chip
  const tr = (p) => `translate(${p[0]}px,${p[1]}px)`;

  const css = [
    `.w{animation:w .8s cubic-bezier(.2,.8,.2,1) both}`,
    `@keyframes w{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}`,
    `.fade{animation:f .8s ease-out both}`,
    `@keyframes f{from{opacity:0}to{opacity:1}}`,
    `.dot{animation:dot 2.4s ease-out infinite;transform-origin:45px 51px}`,
    `@keyframes dot{0%{opacity:.7;transform:scale(1)}70%,100%{opacity:0;transform:scale(2.8)}}`,
    // canvas loop
    `.btn{animation:btn ${loop}s linear infinite}`,
    `@keyframes btn{0%{opacity:0}5%,94%{opacity:1}100%{opacity:0}}`,
    `.face{rx:26px;animation:rx ${loop}s cubic-bezier(.3,0,.2,1) infinite}`,
    `@keyframes rx{0%,22%{rx:8px}42%,100%{rx:26px}}`,
    `.sel{opacity:0;animation:sel ${loop}s linear infinite}`,
    `@keyframes sel{0%,15%{opacity:0}18%,60%{opacity:1}66%,100%{opacity:0}}`,
    `.hdl{transform:${tr(h1)};animation:hdl ${loop}s cubic-bezier(.3,0,.2,1) infinite}`,
    `@keyframes hdl{0%,22%{transform:${tr(h0)}}42%,100%{transform:${tr(h1)}}}`,
    `.cur{transform:${tr(rest)};animation:cur ${loop}s cubic-bezier(.4,0,.2,1) infinite}`,
    `@keyframes cur{0%,5%{transform:${tr(rest)}}17%,22%{transform:${tr(h0)}}42%,47%{transform:${tr(h1)}}60%,100%{transform:${tr(rest)}}}`,
    `.v0{opacity:0;animation:v0 ${loop}s linear infinite}`,
    `@keyframes v0{0%{opacity:0}5%,40%{opacity:1}44%,100%{opacity:0}}`,
    `.v1{animation:v1 ${loop}s linear infinite}`,
    `@keyframes v1{0%,42%{opacity:0;transform:translateY(4px)}47%,94%{opacity:1;transform:none}100%{opacity:0}}`,
    `.ring{opacity:0;animation:ring ${loop}s ease-out infinite}`,
    `@keyframes ring{0%,42%{opacity:0}46%{opacity:1}62%,100%{opacity:0}}`,
  ].join('');

  const keyX = bx + 16;
  const valX = keyX + width(F.mono, 'radius  ', 12.5);

  const body =
    `<defs>` +
    `<pattern id="g" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#2c2c2c"/></pattern>` +
    `<radialGradient id="gm" cx="${px + pw / 2}" cy="${py + ph / 2}" r="330" gradientUnits="userSpaceOnUse"><stop offset=".25" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<mask id="m"><rect width="${W}" height="${H}" fill="url(#gm)"/></mask>` +
    `<radialGradient id="glow" cx="${px + pw / 2}" cy="${py + ph / 2 + 20}" r="210" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${C.purple}" stop-opacity=".3"/><stop offset="1" stop-color="${C.purple}" stop-opacity="0"/></radialGradient>` +
    `<clipPath id="c"><rect width="${W}" height="${H}" rx="20"/></clipPath>` +
    `</defs>` +
    card('hb', 0, 0, W, H, 20, C.page) +
    `<g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="url(#g)" mask="url(#m)"/><rect width="${W}" height="${H}" fill="url(#glow)"/></g>` +
    // wordmark
    `<g class="fade"><circle class="dot" cx="45" cy="51" r="4" fill="${C.green}"/><circle cx="45" cy="51" r="4" fill="${C.green}"/>` +
    text(F.sans, 'karthik sivacharan', 58, 56, 15, { fill: C.white, ls: -0.015 }) +
    `</g>` +
    words +
    `<g class="fade" style="animation-delay:1s">${sub}` +
    text(F.mono, 'designing products since 2020', 40, 326, 11.5, { fill: C.t500 }) +
    `</g>` +
    // canvas panel
    `<g class="fade" style="animation-delay:.5s">` +
    card('pb', px, py, pw, ph, 16) +
    text(F.mono, 'Button', px + 18, py + 28, 11.5, { fill: C.t400 }) +
    text(F.mono, 'canvas', px + pw - 18, py + 28, 11.5, { fill: C.t500, anchor: 'end' }) +
    `<g class="btn">` +
    `<rect class="face" x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="26" fill="${C.purple}"/>` +
    text(F.sansM, 'Let’s work together', bx + bw / 2, by + 31.5, 15, { anchor: 'middle', ls: -0.01 }) +
    `</g>` +
    // selection
    `<g class="sel"><rect x="${bx - 0.5}" y="${by - 0.5}" width="${bw + 1}" height="${bh + 1}" fill="none" stroke="${C.greenHi}"/>` +
    [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]]
      .map(([x, y]) => `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" fill="${C.page}" stroke="${C.greenHi}"/>`)
      .join('') +
    `<rect x="${bx + bw / 2 - 31}" y="${by + bh + 8}" width="62" height="18" rx="4" fill="${C.green}"/>` +
    text(F.mono, '196 × 52', bx + bw / 2, by + bh + 20.5, 10.5, { anchor: 'middle' }) +
    `<g class="hdl"><circle r="4.5" fill="${C.white}" stroke="${C.green}" stroke-width="1.5"/></g>` +
    `</g>` +
    // token chip
    `<rect x="${bx}" y="${cy}" width="${bw}" height="36" rx="8" fill="${C.page}" stroke="${C.line}"/>` +
    `<rect class="ring" x="${bx}" y="${cy}" width="${bw}" height="36" rx="8" fill="none" stroke="${C.green}"/>` +
    text(F.mono, 'radius', keyX, cy + 22.5, 12.5, { fill: C.t400 }) +
    text(F.mono, '8px', valX, cy + 22.5, 12.5, { fill: C.t300, cls: 'v0' }) +
    `<g class="v1">` +
    text(F.mono, 'pill', valX, cy + 22.5, 12.5, { fill: C.greenHi }) +
    `<path d="M${bx + bw - 28} ${cy + 18.5}l4 4 7.5-8.5" fill="none" stroke="${C.greenHi}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</g>` +
    // cursor
    `<g class="cur"><path d="M0 0v16.5l4.4-4.1 3 6.9 2.8-1.2-3-6.8h6.1z" fill="${C.white}" stroke="${C.page}" stroke-width="1.2" stroke-linejoin="round"/></g>` +
    `</g>`;

  return svg(
    W, H,
    'Karthik Sivacharan. I’m Karthik, a product design engineer and I ship products. Next to the text, a cursor drags the corner radius of a button until it becomes a pill.',
    css, body,
  );
}

// ---------------------------------------------------------------------------
// Tiles. Each one has a 5px transparent gutter so they sit in a grid.
// ---------------------------------------------------------------------------
const G = 5;

function tileText({ over, title, desc, w, descMax }) {
  const x = G + 28;
  return (
    text(F.sansM, over, x, G + 40, 10.5, { fill: C.t400, ls: 0.08 }) +
    text(F.serif, title, x, G + 78, 30, { fill: C.white, ls: -0.01 }) +
    para(F.sans, desc, x, G + 106, 13.5, 20, descMax ?? w - 2 * G - 56, { fill: C.t300, ls: -0.006 })
  );
}

function tileSeam() {
  const W = 846, H = 200;
  const loop = 8;
  const cx = 470, cyy = G + 26, cw = W - G - 28 - cx, ch = H - 2 * G - 52;
  const row = (y) => cyy + y + (y > 50 ? 9 : 0);
  const css = [
    `.r1{animation:r1 ${loop}s linear infinite}`,
    `@keyframes r1{0%,6%{opacity:0;transform:translateY(5px)}11%,92%{opacity:1;transform:none}100%{opacity:0}}`,
    `.r2{animation:r2 ${loop}s linear infinite}`,
    `@keyframes r2{0%,30%{opacity:0;transform:translateY(5px)}35%,92%{opacity:1;transform:none}100%{opacity:0}}`,
    `.st{opacity:0;animation:st ${loop}s linear infinite}`,
    `@keyframes st{0%,54%{opacity:0}59%,92%{opacity:1}100%{opacity:0}}`,
    `.dim{animation:dim ${loop}s linear infinite}`,
    `@keyframes dim{0%,54%{opacity:1}59%,100%{opacity:.45}}`,
  ].join('');
  const body =
    card('b', G, G, W - 2 * G, H - 2 * G, 16) +
    tileText({
      over: 'OPEN SOURCE · GITHUB ACTION',
      title: 'Seam',
      desc: 'A design engineer on every pull request. It reviews UI changes against your own design system and posts the exact fix.',
      w: W,
      descMax: 380,
    }) +
    // review comment
    `<rect x="${cx + 0.5}" y="${cyy + 0.5}" width="${cw - 1}" height="${ch - 1}" rx="12" fill="${C.page}" stroke="${C.line}"/>` +
    text(F.mono, 'seam · design review', cx + 18, row(27), 11, { fill: C.t400 }) +
    `<path d="M${cx} ${row(42.5)}h${cw}" stroke="${C.line}"/>` +
    `<g class="r1"><g class="dim">` +
    `<circle cx="${cx + 26}" cy="${row(66)}" r="8" fill="#2a0f0a"/><path d="M${cx + 22.8} ${row(62.8)}l6.4 6.4m0-6.4l-6.4 6.4" stroke="${C.red}" stroke-width="1.5" stroke-linecap="round"/>` +
    text(F.sans, 'Save button fails contrast', cx + 44, row(70.5), 13, { fill: C.t100, ls: -0.006 }) +
    `</g><path class="st" d="M${cx + 44} ${row(66.5)}h${n(width(F.sans, 'Save button fails contrast', 13, -0.006))}" stroke="${C.t400}"/></g>` +
    `<g class="r2">` +
    `<circle cx="${cx + 26}" cy="${row(96)}" r="8" fill="#04201b"/><path d="M${cx + 22.2} ${row(96.2)}l2.7 2.8 5-5.7" fill="none" stroke="${C.greenHi}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>` +
    text(F.sans, 'Use the existing', cx + 44, row(100.5), 13, { fill: C.t100, ls: -0.006 }) +
    (() => {
      const x = cx + 44 + width(F.sans, 'Use the existing ', 13, -0.006);
      const w = width(F.mono, '<Button>', 12) + 12;
      return `<rect x="${n(x)}" y="${row(86)}" width="${n(w)}" height="20" rx="5" fill="#04201b"/>` +
        text(F.mono, '<Button>', x + 6, row(100), 12, { fill: C.greenHi });
    })() +
    `</g>`;
  return svg(W, H, 'Seam, an open source GitHub Action that reviews UI changes in a pull request against your design system.', css, body);
}

function tilePeloton() {
  const W = 423, H = 200;
  const loop = 7;
  const x0 = G + 28, y0 = H - G - 26, cw = W - 2 * G - 56;
  // a small revenue line that draws itself
  const pts = [0, 2, 1, 4, 3, 7, 6, 12, 14, 22, 30].map((v, i, a) => [x0 + (i * cw) / (a.length - 1), y0 - v * 0.95]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`).join('');
  const last = pts.at(-1);
  const css = [
    `.ln{stroke-dasharray:1;animation:ln ${loop}s cubic-bezier(.5,0,.2,1) infinite}`,
    `@keyframes ln{0%,8%{stroke-dashoffset:1}45%,92%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}`,
    `.pt{animation:pt ${loop}s linear infinite}`,
    `@keyframes pt{0%,43%{opacity:0}48%,92%{opacity:1}100%{opacity:0}}`,
  ].join('');
  const badge = '+29% revenue';
  const bwid = width(F.sansM, badge, 11.5) + 18;
  const body =
    card('b', G, G, W - 2 * G, H - 2 * G, 16) +
    tileText({
      over: 'TRAINWELL × PELOTON',
      title: 'Peloton Partnership',
      desc: 'We shipped a white-labelled app with Peloton from scratch. I led the design.',
      w: W,
    }) +
    `<rect x="${n(W - G - 22 - bwid)}" y="${G + 22}" width="${n(bwid)}" height="24" rx="8" fill="${C.purple}"/>` +
    text(F.sansM, badge, W - G - 22 - bwid / 2, G + 38, 11.5, { anchor: 'middle' }) +
    `<path class="ln" d="${d}" pathLength="1" fill="none" stroke="${C.green}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle class="pt" cx="${n(last[0])}" cy="${n(last[1])}" r="3.5" fill="${C.greenHi}"/>`;
  return svg(W, H, 'Peloton Partnership. A white-labelled app shipped with Peloton, plus 29 percent revenue.', css, body);
}

function tileZeno() {
  const W = 423, H = 200;
  const loop = 7;
  const x0 = G + 28, y0 = H - G - 34, cw = W - 2 * G - 56;
  const css = [
    `.bar{transform-origin:${x0}px 0;animation:bar ${loop}s cubic-bezier(.5,0,.2,1) infinite}`,
    `@keyframes bar{0%,8%{transform:scaleX(.04)}50%,92%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1);opacity:0}}`,
    `.a{animation:a ${loop}s linear infinite}`,
    `@keyframes a{0%,8%{opacity:1}46%,100%{opacity:0}}`,
    `.z{opacity:0;animation:z ${loop}s linear infinite}`,
    `@keyframes z{0%,48%{opacity:0}53%,92%{opacity:1}100%{opacity:0}}`,
  ].join('');
  const body =
    card('b', G, G, W - 2 * G, H - 2 * G, 16) +
    tileText({
      over: 'IOS · HEALTHKIT · SCREEN TIME',
      title: 'Zeno',
      desc: 'A wellness app that cuts down doomscrolling by turning your daily steps into screen time.',
      w: W,
    }) +
    `<rect x="${x0}" y="${y0}" width="${cw}" height="6" rx="3" fill="${C.line}"/>` +
    `<rect class="bar" x="${x0}" y="${y0}" width="${cw}" height="6" rx="3" fill="${C.green}"/>` +
    text(F.mono, 'steps today', x0, y0 + 22, 10.5, { fill: C.t400 }) +
    text(F.mono, 'walking', x0 + cw, y0 + 22, 10.5, { fill: C.t500, anchor: 'end', cls: 'a' }) +
    text(F.mono, 'apps unlocked', x0 + cw, y0 + 22, 10.5, { fill: C.greenHi, anchor: 'end', cls: 'z' });
  return svg(W, H, 'Zeno, an iOS wellness app that turns daily steps into screen time.', css, body);
}

const files = {
  'hero.svg': hero(),
  'tile-seam.svg': tileSeam(),
  'tile-peloton.svg': tilePeloton(),
  'tile-zeno.svg': tileZeno(),
};
for (const [name, content] of Object.entries(files)) {
  fs.writeFileSync(path.join(out, name), content);
  console.log(`${name}  ${(content.length / 1024).toFixed(1)} KB`);
}
