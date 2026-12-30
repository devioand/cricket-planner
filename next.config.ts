import type { NextConfig } from "next";
import { BRAND } from "./src/lib/brand";

const nextConfig: NextConfig = {
  // Links from before the app became a shelf of games.
  async redirects() {
    const to = (source: string, destination: string) => ({ source, destination, permanent: false });
    return [
      // The app's first address. Login only works on the real one, so an old
      // link or a saved icon must never open the app there.
      {
        source: "/:path*",
        has: [{ type: "host" as const, value: "cricket-planner.vercel.app" }],
        destination: `${BRAND.url}/:path*`,
        permanent: false,
      },
      to("/tournament/round-robin/:id/:rest*", "/cup/:id"),
      to("/tournament/:rest*", "/"),
      to("/tournaments/new", "/cup/new"),
      to("/tournaments", "/"),
      to("/trophies", "/people"),
      to("/awards", "/people"),
      to("/leaderboard", "/people"),
      to("/signup", "/login"),
    ];
  },
  experimental: {
    optimizePackageImports: ["@chakra-ui/react"],
  },
};

export default nextConfig;
