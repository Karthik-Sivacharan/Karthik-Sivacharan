// Builds the SVGs used by the profile README into ../assets.
// Run with: cd scripts && npm install && npm run build
//
// The banner is a small 8-bit road trip: a pixel Jeep driving into a sunset,
// picking up coffee, with an RPG dialog box underneath. The tiles are a quest log.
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

// Things that go out of date. Change them here and rebuild.
const STAGE = 'SAN FRANCISCO';
const LEVEL = new Date().getFullYear() - 2020; // designing products since 2020

const font = (pkg, file) =>
  opentype.loadSync(path.join(here, 'node_modules', '@fontsource', pkg, 'files', file));
const F = {
  px: font('press-start-2p', 'press-start-2p-latin-400-normal.woff'),
  term: font('vt323', 'vt323-latin-400-normal.woff'),
};

const C = {
  bezel: '#0f0f0f',
  panel: '#14102a',
  edge: '#3a3360',
  white: '#f2f2f2',
  text: '#c9c4e0',
  dim: '#7d76a3',
  green: '#12a588',
  greenHi: '#3fe0c0',
  greenLo: '#0b7862',
  purple: '#772af4',
  purpleHi: '#b58cff',
  gold: '#ffcf5a',
  red: '#f24f36',
  road: '#17121f',
};

const n = (v) => +v.toFixed(2);
const width = (f, s, size) => f.getAdvanceWidth(s, size);

/** Text as an outlined <path>. anchor: 'start' | 'middle' | 'end'. */
function text(f, s, x, y, size, { fill = C.white, anchor = 'start', cls, style } = {}) {
  for (const ch of s) {
    if (ch !== ' ' && f.charToGlyph(ch).index === 0) throw new Error(`No glyph for "${ch}" in "${s}"`);
  }
  const w = width(f, s, size);
  const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  const d = f.getPath(s, x0, y, size).toPathData(1);
  return `<path${cls ? ` class="${cls}"` : ''}${style ? ` style="${style}"` : ''} fill="${fill}" d="${d}"/>`;
}

function wrap(f, s, size, max) {
  const lines = [];
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && width(f, next, size) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const para = (f, s, x, y, size, lh, max, opts = {}) =>
  wrap(f, s, size, max).map((l, i) => text(f, l, x, y + i * lh, size, opts)).join('');

/** A tiny pixel canvas. Draw into it, then emit merged <rect> runs. */
class Px {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Array(w * h).fill(null);
  }
  set(x, y, c) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
    return this;
  }
  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
    return this;
  }
  disc(cx, cy, r, c) {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1) this.set(cx + i, cy + j, c);
    return this;
  }
  map(x, y, rows, pal) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => pal[ch] && this.set(x + i, y + j, pal[ch])));
    return this;
  }
  svg(ox, oy, u) {
    let s = '';
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const c = this.d[y * this.w + x];
        if (!c) { x++; continue; }
        let e = x;
        while (e < this.w && this.d[y * this.w + e] === c) e++;
        s += `<rect x="${ox + x * u}" y="${oy + y * u}" width="${(e - x) * u}" height="${u}" fill="${c}"/>`;
        x = e;
      }
    }
    return s;
  }
}

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const REDUCED = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}';
const svg = (w, h, label, css, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}" shape-rendering="crispEdges"><style>${css}${REDUCED}</style>${body}</svg>\n`;

/** A panel with a chunky pixel border and notched corners. */
function panel(x, y, w, h, { fill = C.panel, stroke = C.white, t = 4 } = {}) {
  return (
    `<rect x="${x + t}" y="${y + t}" width="${w - 2 * t}" height="${h - 2 * t}" fill="${fill}"/>` +
    `<rect x="${x + t}" y="${y}" width="${w - 2 * t}" height="${t}" fill="${stroke}"/>` +
    `<rect x="${x + t}" y="${y + h - t}" width="${w - 2 * t}" height="${t}" fill="${stroke}"/>` +
    `<rect x="${x}" y="${y + t}" width="${t}" height="${h - 2 * t}" fill="${stroke}"/>` +
    `<rect x="${x + w - t}" y="${y + t}" width="${t}" height="${h - 2 * t}" fill="${stroke}"/>`
  );
}

const CUP = ['.s.s...', '..s.s..', 'WWWWW..', 'BBBBBWW', 'WWWWW.W', 'WWWWWW.', '.WWW...'];
const CUP_PAL = { W: C.white, B: '#8b5a2b', s: '#ffffff66' };

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------
function hero() {
  const W = 848, H = 388;
  const u = 4, ox = 12, oy = 12; // scene pixel size and offset
  const SW = 206, SH = 62; // scene size in pixels
  const P = 208; // scroll period in pixels (832px)
  const HZ = 42; // horizon row
  const ROAD = 46;

  // --- sky, sun, stars (static) ---
  const sky = new Px(SW, SH);
  const bands = ['#150d2e', '#1f1140', '#2f1656', '#4a1d6b', '#742873', '#a8356f', '#d9575f', '#f08a4f', '#f7b25a'];
  const rows = [5, 5, 5, 5, 5, 5, 5, 4, 3];
  let yy = 0;
  bands.forEach((c, i) => { sky.rect(0, yy, SW, rows[i], c); yy += rows[i]; });
  const R = 17, sx = 150, SY = HZ - 5; // the sun sits a little above the horizon
  const sun = ['#ff5d8f', '#ff6b78', '#ff7f5f', '#ff9a52', '#ffb347', '#ffcf5a', '#ffe27a', '#fff3a0'];
  for (let dd = -5; dd <= R; dd++) {
    if ([-3, 0, 3, 6].includes(dd)) continue; // the gaps in the sun
    const hw = Math.floor(Math.sqrt(R * R - dd * dd));
    sky.rect(sx - hw, SY - dd, hw * 2 + 1, 1, sun[Math.min(sun.length - 1, Math.max(0, Math.floor(((dd + 5) / (R + 5)) * sun.length)))]);
  }
  const rand = rng(7);
  let stars = '';
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(rand() * SW), y = Math.floor(rand() * 17);
    stars += `<rect class="tw" style="animation-delay:-${n(rand() * 3)}s" x="${ox + x * u}" y="${oy + y * u}" width="${u}" height="${u}" fill="#fff"/>`;
  }

  // --- scrolling layers ---
  const mesa = (seed, base, amp, step, color, color2) => {
    const r = rng(seed);
    const p = new Px(P, SH);
    let h = base, run = 0;
    const hs = [];
    for (let x = 0; x < P; x++) {
      if (run-- <= 0) {
        h = base + Math.round((r() * amp) / step) * step;
        run = 4 + Math.floor(r() * 12);
      }
      hs.push(h);
    }
    for (let x = 0; x < 6; x++) hs[P - 1 - x] = hs[0]; // close the loop
    hs.forEach((hh, x) => {
      p.rect(x, HZ - hh, 1, hh, color);
      if (color2) p.set(x, HZ - hh, color2);
    });
    return p;
  };
  const far = mesa(3, 3, 10, 3, '#3b1a5c', '#57267a');
  const near = mesa(11, 1, 6, 2, '#22103d', '#331752');

  const ground = new Px(P, SH);
  ground.rect(0, HZ, P, ROAD - HZ, '#2a1538');
  ground.rect(0, ROAD, P, 12, C.road);
  ground.rect(0, ROAD, P, 1, '#4a3d5c');
  ground.rect(0, ROAD + 11, P, 1, '#4a3d5c');
  ground.rect(0, ROAD + 12, P, SH - ROAD - 12, '#1c0f2b');
  for (let x = 0; x < P; x += 16) ground.rect(x, ROAD + 9, 8, 1, '#e8d9a8');
  const CACTUS = ['..G....', '..G..G.', 'G.G..G.', 'G.GGGG.', 'GGG....', '..G....', '..G....', '..G....'];
  ground.map(70, HZ - 6, CACTUS, { G: '#0b5c4b' });
  ground.map(176, HZ - 5, CACTUS, { G: '#0b5c4b' });
  // road sign
  ground.rect(26, 27, 2, 19, '#5b5670').rect(48, 27, 2, 19, '#5b5670');
  ground.rect(22, 16, 32, 11, C.white).rect(23, 17, 30, 9, C.greenLo);

  const cups = new Px(P, SH);
  cups.map(110, 39, CUP, CUP_PAL).map(6, 39, CUP, CUP_PAL);

  let layerId = 0;
  const layer = (cls, px, extra = '') => {
    const one = px.svg(ox, oy, u) + extra;
    const id = `l${layerId++}`;
    return `<g class="${cls}"><g id="${id}">${one}</g><use href="#${id}" x="${P * u}"/></g>`;
  };
  const sign = text(F.px, 'NEW CITY', ox + 38 * u, oy + 23.4 * u, 12, { anchor: 'middle' });

  // --- the Jeep ---
  const jx = 22, jy = 34; // top left, in scene pixels
  const G = C.green, K = '#0d0d12', T = '#2e2b3a', SP = '#6c6880';
  const body = new Px(38, 21);
  body.rect(1, 4, 3, 7, T).set(2, 7, '#9a97ab').rect(4, 6, 1, 3, K); // spare wheel
  body.rect(4, 8, 31, 5, G).rect(22, 8, 13, 1, C.greenHi).rect(4, 12, 31, 1, C.greenLo); // tub and hood
  body.rect(6, 1, 16, 7, G).rect(5, 0, 17, 1, K).rect(21, 1, 1, 7, K); // cab, soft top, windshield frame
  body.rect(8, 2, 5, 4, '#ffd9a0').rect(15, 2, 6, 4, '#ffd9a0'); // windows catching the sunset
  body.rect(17, 3, 2, 2, K).rect(16, 5, 4, 1, K); // driver
  body.rect(14, 7, 1, 5, C.greenLo).rect(16, 8, 2, 1, K); // door
  body.rect(5, 11, 11, 2, K).rect(23, 11, 11, 2, K); // fender flares
  body.rect(35, 11, 2, 2, '#8a8a96').rect(34, 9, 1, 2, '#fff3a0').set(4, 9, C.red); // bumper, lights
  const wheels = new Px(38, 21), wA = new Px(38, 21), wB = new Px(38, 21);
  for (const cx of [10, 28]) {
    wheels.disc(cx, 15, 4, T).disc(cx, 15, 1, '#9a97ab');
    wA.set(cx, 12, SP).set(cx, 18, SP).set(cx - 3, 15, SP).set(cx + 3, 15, SP);
    wB.set(cx - 2, 13, SP).set(cx + 2, 13, SP).set(cx - 2, 17, SP).set(cx + 2, 17, SP);
  }
  const JX = ox + jx * u, JY = oy + jy * u;
  const front = JX + 36 * u;
  const jeep =
    [0, 1, 2].map((i) => `<rect class="du" style="animation-delay:-${i * 0.2}s" x="${JX + 12}" y="${JY + 17 * u}" width="${u}" height="${u}" fill="#6b5a7a"/>`).join('') +
    `<g class="bob">${body.svg(JX, JY, u)}</g>` +
    wheels.svg(JX, JY, u) +
    `<g class="fa">${wA.svg(JX, JY, u)}</g><g class="fb">${wB.svg(JX, JY, u)}</g>` +
    text(F.px, '+1', JX + 110, JY - 6, 12, { fill: C.gold, cls: 'pop' });

  // --- HUD ---
  const shadow = (f, s, x, y, size, o = {}) => text(f, s, x + 2, y + 2, size, { ...o, fill: '#000' }) + text(f, s, x, y, size, o);
  const lives = new Px(30, 5);
  [0, 10, 20].forEach((x) => lives.map(x, 0, CUP.slice(2), CUP_PAL));
  const nameW = width(F.px, '1P KARTHIK ', 12);
  const hud =
    shadow(F.px, '1P KARTHIK', 30, 42, 12) +
    shadow(F.px, `LV ${LEVEL}`, 30 + nameW, 42, 12, { fill: C.greenHi }) +
    lives.svg(30, 52, 3) +
    `<g class="blink">${shadow(F.px, 'INSERT COFFEE', W / 2, 42, 12, { fill: C.gold, anchor: 'middle' })}</g>` +
    shadow(F.px, 'STAGE', W - 30, 38, 8, { fill: C.text, anchor: 'end' }) +
    shadow(F.px, STAGE, W - 30, 56, 12, { anchor: 'end' });

  // --- dialog box ---
  const dy = oy + SH * u + 8, dh = 108, dx = 12, dw = W - 24;
  const pages = [
    ['KARTHIK joined the party!', 'Class: product design engineer. Designing products since 2020.'],
    ['Main quest: IC designer at Trainwell.', 'Led design for the Peloton partnership. +29% revenue.'],
    ['Side quests: tinkering with agents, and Seam,', 'a design engineer on every pull request.'],
    ['Perk: explores a new city every 3 months.', 'Runs on coffee, sunsets and driving.'],
  ];
  const LOOP = pages.length * 6;
  const slot = 100 / pages.length;
  const tx = dx + 30, size = 26;
  const pct = (v) => `${n(v)}%`;
  let dialog = '', dcss = '';
  pages.forEach((lines, i) => {
    const s = i * slot, e = s + slot;
    // Page 0 is the resting state, so it is what shows when motion is turned off.
    dcss += `.p${i}{opacity:${i ? 0 : 1};animation:p${i} ${LOOP}s step-end infinite}`;
    dcss += `@keyframes p${i}{0%{opacity:${i ? 0 : 1}}${pct(s)}{opacity:1}${pct(e)}{opacity:0}100%{opacity:0}}`;
    let g = '';
    lines.forEach((line, li) => {
      // Typewriter: a cover over the line that shrinks one character at a time.
      const k = `c${i}${li}`;
      const t0 = s + li * 5.5 + 0.3, t1 = t0 + 5;
      const w = width(F.term, line, size) + 4;
      dcss += `.${k}{transform:scaleX(0);transform-origin:${n(tx + w)}px 0;animation:${k} ${LOOP}s linear infinite}`;
      dcss += `@keyframes ${k}{0%{transform:scaleX(1)}${pct(t0)}{transform:scaleX(1);animation-timing-function:steps(${line.length},end)}${pct(t1)}{transform:scaleX(0)}100%{transform:scaleX(0)}}`;
      g += text(F.term, line, tx, dy + 50 + li * 32, size, { fill: li ? C.text : C.white });
      g += `<rect class="${k}" x="${tx}" y="${dy + 28 + li * 32}" width="${n(w)}" height="30" fill="${C.panel}"/>`;
    });
    dialog += `<g class="p${i}">${g}</g>`;
  });

  const css = [
    `.far{animation:sc 90s linear infinite}.near{animation:sc 36s linear infinite}.gr{animation:sc 8s linear infinite}`,
    `@keyframes sc{to{transform:translateX(-${P * u}px)}}`,
    `.tw{animation:tw 3s step-end infinite}@keyframes tw{0%,100%{opacity:1}50%{opacity:.15}}`,
    `.bob{animation:bob .5s step-end infinite}@keyframes bob{0%,100%{transform:none}50%{transform:translateY(-${u}px)}}`,
    `.fa{animation:fa .24s step-end infinite}.fb{opacity:0;animation:fa .24s step-end -.12s infinite}@keyframes fa{0%,100%{opacity:1}50%{opacity:0}}`,
    `.du{opacity:0;animation:du .6s linear infinite}@keyframes du{0%{opacity:.9;transform:none}100%{opacity:0;transform:translate(-36px,-10px)}}`,
    `.pop{opacity:0;animation:pop 4s ease-out 2s infinite}@keyframes pop{0%{opacity:1;transform:none}18%{opacity:1}26%,100%{opacity:0;transform:translateY(-22px)}}`,
    `.blink{animation:bl 1.2s step-end infinite}@keyframes bl{0%,100%{opacity:1}50%{opacity:0}}`,
    `.nx{animation:bl .8s step-end infinite}`,
    dcss,
  ].join('');

  const tabW = width(F.px, 'KARTHIK', 10) + 24;
  const body_ =
    `<defs><clipPath id="s"><rect x="${ox}" y="${oy}" width="${SW * u}" height="${SH * u}" rx="6"/></clipPath>` +
    `<clipPath id="cu"><rect x="${front - 10}" y="${oy}" width="${W}" height="${SH * u}"/></clipPath>` +
    `<pattern id="sl" width="4" height="4" patternUnits="userSpaceOnUse"><rect y="3" width="4" height="1" fill="#000" opacity=".22"/></pattern></defs>` +
    `<rect width="${W}" height="${H}" rx="16" fill="${C.bezel}"/>` +
    `<g clip-path="url(#s)">` +
    sky.svg(ox, oy, u) + stars +
    layer('far', far) + layer('near', near) + layer('gr', ground, sign) +
    `<g clip-path="url(#cu)">${layer('gr', cups)}</g>` +
    jeep +
    `<rect x="${ox}" y="${oy}" width="${SW * u}" height="${SH * u}" fill="url(#sl)"/>` +
    hud +
    `</g>` +
    panel(dx, dy, dw, dh) +
    `<rect x="${dx + 24}" y="${dy - 8}" width="${n(tabW)}" height="22" fill="${C.purple}"/>` +
    text(F.px, 'KARTHIK', dx + 36, dy + 8, 10) +
    dialog +
    `<path class="nx" d="M${dx + dw - 40} ${dy + dh - 26}h16v4h-4v4h-8v-4h-4z" fill="${C.gold}"/>`;

  return svg(W, H,
    'An 8-bit game scene. A green pixel Jeep drives toward a sunset past desert mesas and a road sign that says new city, collecting coffee cups. A dialog box reads: Karthik joined the party. Class: product design engineer, designing products since 2020. Main quest: IC designer at Trainwell, led design for the Peloton partnership. Side quests: tinkering with agents, and Seam. Perk: explores a new city every 3 months.',
    css, body_);
}

// ---------------------------------------------------------------------------
// Quest log tiles. Each one has a 4px transparent gutter so they sit in a grid.
// ---------------------------------------------------------------------------
const TW = 424, TH = 216, TG = 4;
const TX = TG + 26;

function tile({ label, tag, tagColor, title, desc, css, extra }) {
  const body =
    panel(TG, TG, TW - 2 * TG, TH - 2 * TG, { stroke: C.edge }) +
    text(F.px, tag, TX, TG + 38, 8, { fill: tagColor }) +
    text(F.px, title, TX, TG + 68, title.length > 12 ? 13 : 16) +
    para(F.term, desc, TX, TG + 96, 20, 20, TW - 2 * TG - 52, { fill: C.text }) +
    extra;
  return svg(TW, TH, label, css, body);
}

/** A row of pixel segments that light up one at a time. */
function segs(x, y, count, lit, color, { w = 12, h = 10, gap = 4, delay = 0 } = {}) {
  let s = '';
  for (let i = 0; i < count; i++) {
    s += `<rect x="${x + i * (w + gap)}" y="${y}" width="${w}" height="${h}" fill="#241d45"/>`;
    if (i < lit) s += `<rect class="sg" style="animation-delay:${n(delay + i * 0.09)}s" x="${x + i * (w + gap)}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`;
  }
  return s;
}
const SEG = (loop) => `@keyframes sg{0%{opacity:0}4%,90%{opacity:1}96%,100%{opacity:0}}.sg{animation:sg ${loop}s step-end infinite both}`;

function tilePeloton() {
  const by = TH - TG - 44;
  let bars = '';
  [3, 4, 4, 6, 7, 10, 14, 19].forEach((h, i) => {
    bars += `<rect class="sg" style="animation-delay:${n(0.3 + i * 0.14)}s" x="${TW - TG - 26 - (8 - i) * 14}" y="${by + 22 - h * 2}" width="10" height="${h * 2}" fill="${i === 7 ? C.gold : C.green}"/>`;
  });
  return tile({
    label: 'Main quest, complete. Peloton Partnership. We shipped a white-labelled app with Peloton from scratch. I led the design. Reward: plus 29 percent revenue.',
    tag: 'MAIN QUEST · COMPLETE', tagColor: C.greenHi,
    title: 'PELOTON PARTNERSHIP',
    desc: 'We shipped a white-labelled app with Peloton from scratch. I led the design.',
    css: SEG(7),
    extra: text(F.px, 'REWARD', TX, by + 4, 8, { fill: C.dim }) + text(F.px, '+29% REVENUE', TX, by + 22, 10, { fill: C.gold }) + bars,
  });
}

function tileZeno() {
  const by = TH - TG - 52;
  const css = SEG(7) + `.un{animation:un 7s step-end infinite}@keyframes un{0%{opacity:0}32%,90%{opacity:1}96%,100%{opacity:0}}`;
  return tile({
    label: 'Side quest. Zeno, an iOS wellness app that cuts down doomscrolling by turning your daily steps into screen time.',
    tag: 'SIDE QUEST · IOS', tagColor: C.purpleHi,
    title: 'ZENO',
    desc: 'A wellness app that cuts down doomscrolling by turning your daily steps into screen time.',
    css,
    extra:
      segs(TX, by, 23, 23, C.green) +
      text(F.px, 'STEPS', TX, by + 28, 8, { fill: C.dim }) +
      text(F.px, 'APPS UNLOCKED', TW - TG - 28, by + 28, 8, { fill: C.gold, anchor: 'end', cls: 'un' }),
  });
}

function tileSeam() {
  const by = TH - TG - 62;
  const loop = 8;
  const css =
    `.r1{animation:r1 ${loop}s step-end infinite}@keyframes r1{0%{opacity:0}8%{opacity:1}55%{opacity:.4}94%,100%{opacity:0}}` +
    `.r2{animation:r2 ${loop}s step-end infinite}@keyframes r2{0%{opacity:0}45%{opacity:1}94%,100%{opacity:0}}`;
  const x = TX + 22;
  return tile({
    label: 'Side quest, open source. Seam, a design engineer on every pull request. It reviews UI changes against your own design system. Example finding: Save button fails contrast, use the existing Button.',
    tag: 'SIDE QUEST · OPEN SOURCE', tagColor: C.purpleHi,
    title: 'SEAM',
    desc: 'A design engineer on every pull request. It reviews UI against your design system.',
    css,
    extra:
      `<g class="r1"><path d="M${TX} ${by}h4v4h4v-4h4v4h-4v4h4v4h-4v-4h-4v4h-4v-4h4v-4h-4z" fill="${C.red}"/>` +
      text(F.term, 'Save button fails contrast', x, by + 12, 20, { fill: C.text }) + `</g>` +
      `<g class="r2"><path d="M${TX} ${by + 30}h4v4h4v-4h4v-4h4v4h-4v4h-4v4h-4v-4h-4z" fill="${C.greenHi}"/>` +
      text(F.term, 'Use the existing <Button>', x, by + 36, 20, { fill: C.greenHi }) +
      text(F.px, '+XP', TW - TG - 28, by + 34, 8, { fill: C.gold, anchor: 'end' }) + `</g>`,
  });
}

function tileStats() {
  const rowsDef = [
    ['DESIGN', 10, C.green, ''],
    ['CODE', 9, C.green, ''],
    ['COFFEE', 10, C.gold, 'MAX'],
    ['ARCHERY', 2, C.purpleHi, 'LV 2'],
    ['SUNSETS', 10, '#ff7f5f', ''],
  ];
  let extra = '';
  rowsDef.forEach(([name, lit, color, note], i) => {
    const y = TG + 88 + i * 22;
    extra += text(F.px, name, TX, y + 9, 8, { fill: C.text });
    extra += segs(TX + 84, y, 10, lit, color, { w: 16, delay: i * 0.25 });
    if (note) extra += text(F.px, note, TW - TG - 28, y + 9, 8, { fill: color, anchor: 'end', cls: note === 'MAX' ? 'mx' : undefined });
  });
  const body =
    panel(TG, TG, TW - 2 * TG, TH - 2 * TG, { stroke: C.edge }) +
    text(F.px, 'CHARACTER SHEET', TX, TG + 38, 8, { fill: C.greenHi }) +
    text(F.px, 'PLAYER STATS', TX, TG + 68, 16) +
    extra;
  return svg(TW, TH, 'Player stats, as a joke character sheet. Design and code are high, coffee is maxed out, archery is level 2, and sunsets are full.',
    SEG(9) + `.mx{animation:mx 1s step-end infinite}@keyframes mx{0%,100%{opacity:1}50%{opacity:.25}}`, body);
}

const files = {
  'hero.svg': hero(),
  'tile-peloton.svg': tilePeloton(),
  'tile-zeno.svg': tileZeno(),
  'tile-seam.svg': tileSeam(),
  'tile-stats.svg': tileStats(),
};
for (const [name, content] of Object.entries(files)) {
  fs.writeFileSync(path.join(out, name), content);
  console.log(`${name}  ${(content.length / 1024).toFixed(1)} KB`);
}
