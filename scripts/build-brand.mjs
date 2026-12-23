// Builds the logo files: brand/svg, the browser-tab icon, and the home-screen
// icons. The mark has no letters, so a rename needs no rebuild. Shapes match
// src/components/brand/brand-mark.tsx.
//
//   node scripts/build-brand.mjs
//
// Needs sharp. If it isn't installed here, point SHARP_FROM at a project that
// has it: SHARP_FROM=../../Devioland/devioand-fieldbook node scripts/build-brand.mjs

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const from = path.resolve(process.env.SHARP_FROM ?? ".", "package.json");
const sharp = createRequire(from)("sharp");

const MAROON = "#2B0B13";
const CREAM = "#FBF3DF";
const GOLD = "#DFB958";

function mark({ tile = MAROON, line = CREAM, dot = GOLD, faint = 0.45, small, bleed }) {
  const bg = bleed
    ? `<rect width="64" height="64" fill="${tile}"/>`
    : `<rect x="4" y="4" width="56" height="56" rx="14" fill="${tile}"/>`;
  const p = (d, w, o = 1) =>
    `<path d="${d}" stroke="${line}" stroke-opacity="${o}" stroke-width="${w}"/>`;
  const head = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${dot}"/>`;
  const body = small
    ? p("M13 27 L27 24 L36 30 L50 25 M31 28 L29 38 L41 42 L38 51 M29 38 L15 45", 6.5) + head(41, 15.5, 6)
    : p("M29 38 L15 44", 4.8, faint) + p("M14 26 L27 24 L36 29 L49 24 M31 27 L29 38 L40 41 L38 51", 4.8) + head(40, 16, 5);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none" stroke-linecap="round" stroke-linejoin="round">${bg}${body}</svg>\n`;
}

const MARKS = {
  mark: mark({}),
  "mark-dark-bg": mark({ tile: "#6C1D30" }),
  "mark-small": mark({ small: true }),
  "mark-black": mark({ tile: "#000000", line: "#ffffff", dot: "#ffffff", faint: 1 }),
  "mark-white": mark({ tile: "#ffffff", line: MAROON, dot: MAROON, faint: 1 }),
  "app-icon": mark({ bleed: true }),
};

const png = (svg, size) => sharp(Buffer.from(svg), { density: 72 * Math.ceil(size / 32) }).resize(size, size).png().toBuffer();

mkdirSync("brand/svg", { recursive: true });
mkdirSync("public/icons", { recursive: true });
for (const [name, svg] of Object.entries(MARKS)) writeFileSync(`brand/svg/${name}.svg`, svg);

writeFileSync("src/app/icon.svg", MARKS["mark-small"]);
writeFileSync("src/app/apple-icon.png", await png(MARKS["app-icon"], 180));
writeFileSync("public/icons/icon-192.png", await png(MARKS["app-icon"], 192));
writeFileSync("public/icons/icon-512.png", await png(MARKS["app-icon"], 512));
writeFileSync("brand/app-icon-1024.png", await png(MARKS["app-icon"], 1024));

// favicon.ico: PNG images inside an ICO container.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png(MARKS["mark-small"], s)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
images.forEach((img, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(sizes[i], at);
  head.writeUInt8(sizes[i], at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(img.length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += img.length;
});
writeFileSync("src/app/favicon.ico", Buffer.concat([head, ...images]));
console.log("Logo files built.");
