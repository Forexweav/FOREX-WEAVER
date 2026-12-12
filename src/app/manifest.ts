import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Forex Weaver",
    short_name: "Forex Weaver",
    description: "Automated Smart Money Concepts trading for your own Deriv MT5 account",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0b1b3a",
    theme_color: "#0b1b3a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
