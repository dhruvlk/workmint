import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Workmint",
    short_name: "Workmint",
    description: "Fresh thinking for people who do serious work.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#102D40",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
