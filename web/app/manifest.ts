import type { MetadataRoute } from "next";

// Lets a phone offer "Add to home screen": the paper opens full screen like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Postpaper",
    short_name: "Postpaper",
    description: "The day's top stories, ranked, with a plain line on why each one matters.",
    start_url: "/",
    display: "standalone",
    background_color: "#121110",
    theme_color: "#121110",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
