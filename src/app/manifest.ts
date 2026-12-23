import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

/** Installs to the home screen and opens full screen, like any other app. */
export default function manifest(): MetadataRoute.Manifest {
  const icon = { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" };
  return {
    id: "/",
    name: BRAND.name,
    short_name: BRAND.name,
    description: BRAND.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#2B0B13",
    theme_color: "#2B0B13",
    icons: [
      { ...icon, purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Hold the Cup", url: "/cup", icons: [icon] },
      { name: "Settle the Score", url: "/score", icons: [icon] },
      { name: "Hold the Crease", url: "/crease", icons: [icon] },
      { name: "Hold the Belt", url: "/belt", icons: [icon] },
    ],
  };
}
