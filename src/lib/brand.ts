/**
 * The product's name and words, in one place. The name is expected to change:
 * edit it here (and in public/offline.html's title) and nowhere else. The logo
 * is a symbol with no letters in it, so it survives a rename.
 */
export const BRAND = {
  name: "CricMatrix",
  /** The wordmark's two tones; joined, they must spell `name`. */
  wordmark: ["Cric", "Matrix"],
  url: "https://www.cricmatrix.com",
  /** Who emails come from. Its domain must be verified in Resend. */
  sender: "login@cricmatrix.com",
  description:
    "Get your people together, play, and keep score. Tournaments, quick games and all-time records.",
} as const;
