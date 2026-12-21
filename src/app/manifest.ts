import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "vesselcv.com · Crew Management",
    short_name: "vesselcv",
    description: "Mürettebat yönetimi ve Crew Portal",
    start_url: "/",
    display: "standalone",
    background_color: "#404041",
    theme_color: "#404041",
    lang: "tr",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
