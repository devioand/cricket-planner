/*
 * What an iPhone shows while CricMatrix starts from the home screen.
 * Without a picture of exactly its own screen size it shows an empty screen.
 * Android draws its own from the manifest. After a change here, run
 * `pnpm splash` to draw the pictures again.
 */

/** The page's own colour (bg.canvas in src/components/theme.ts). */
export const SPLASH_COLOR = "#2B0B13";

/** Screens in points, and pixels per point. A new iPhone with a new size needs a line here. */
const SCREENS = [
  [440, 956, 3], // 16 Pro Max, 17 Pro Max, 18 Pro Max
  [402, 874, 3], // 16 Pro, 17, 17 Pro, 18 Pro
  [420, 912, 3], // Air
  [430, 932, 3], // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  [393, 852, 3], // 14 Pro, 15, 15 Pro, 16
  [428, 926, 3], // 12 and 13 Pro Max, 14 Plus
  [390, 844, 3], // 12, 13, 14, 16e
  [375, 812, 3], // X, XS, 11 Pro, 12 and 13 mini
  [414, 896, 3], // XS Max, 11 Pro Max
  [414, 896, 2], // XR, 11
  [375, 667, 2], // SE
] as const;

export const SPLASHES = SCREENS.map(([width, height, ratio]) => ({
  ratio,
  pixels: [width * ratio, height * ratio] as const,
  url: `/splash/${width * ratio}x${height * ratio}.png`,
  media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
}));
