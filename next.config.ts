import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Links from before the app became a shelf of games.
  async redirects() {
    const to = (source: string, destination: string) => ({ source, destination, permanent: false });
    return [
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
