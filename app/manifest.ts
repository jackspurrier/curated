import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Curated",
    short_name: "Curated",
    description: "Rate, review and share albums with your friends.",
    start_url: "/",
    display: "standalone",
    background_color: "#0e0d12",
    theme_color: "#0e0d12",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
