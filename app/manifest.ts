import type { MetadataRoute } from "next";

/** Lets the compliance platform be installed on a phone or desktop and opened like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Environmental Compliance",
    short_name: "Compliance",
    description: "Track environmental regulatory obligations, permits, evidence and corrective actions.",
    start_url: "/uecs",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#10705a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
