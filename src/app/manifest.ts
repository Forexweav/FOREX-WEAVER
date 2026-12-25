import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Forex Weaver",
    short_name: "Forex Weaver",
    description: "Automated Smart Money Concepts trading for your own Deriv MT5 account",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    ],
  };
}
