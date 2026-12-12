import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/studio",
    name: "Rakan WS 3.0 — استوديو الإخراج",
    short_name: "Rakan WS",
    description: "استوديو الهاتف للقطات السينمائية والسيناريو.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#111214",
    theme_color: "#18191c",
    lang: "ar",
    dir: "rtl",
    categories: ["multimedia", "entertainment"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
