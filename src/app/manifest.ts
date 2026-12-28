import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Uni Time",
    short_name: "Uni Time",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f8f5",
    theme_color: "#14352b",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
