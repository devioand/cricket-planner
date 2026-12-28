// Draws the start pictures for iPhones into public/splash (src/lib/splash.ts).
//
//   pnpm splash
//
// Needs Node 22.18 or newer, which reads the TypeScript list as it is.

import { mkdirSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";

import { SPLASH_COLOR, SPLASHES } from "../src/lib/splash.ts";

// Next.js brings sharp for its images.
const sharp = createRequire(realpathSync("node_modules/next/package.json"))("sharp");

mkdirSync("public/splash", { recursive: true });

/** The mark's size on the screen, in points. */
const SIZE = 96;
for (const { ratio, pixels: [width, height], url } of SPLASHES) {
  const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 7 48 48" width="${SIZE * ratio}" height="${SIZE * ratio}" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M29 38 L15 44" stroke="#FBF3DF" stroke-opacity=".45" stroke-width="4.8"/><path d="M14 26 L27 24 L36 29 L49 24 M31 27 L29 38 L40 41 L38 51" stroke="#FBF3DF" stroke-width="4.8"/><circle cx="40" cy="16" r="5" fill="#DFB958"/></svg>`;
  await sharp({ create: { width, height, channels: 3, background: SPLASH_COLOR } })
    .composite([{ input: Buffer.from(mark), gravity: "centre" }])
    .removeAlpha()
    .png({ palette: false, compressionLevel: 9 })
    .toFile(`public${url}`);
}
console.log(`${SPLASHES.length} pictures in public/splash`);
