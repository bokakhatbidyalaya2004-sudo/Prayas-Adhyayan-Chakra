import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prayas Adhyayan Chakra",
    short_name: "Prayas",
    description:
      "Education, culture, and community work by Prayas Adhyayan Chakra in Bokakhat, Assam.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#dc2626",
    icons: [
      {
        src: "/images/Prayas/app-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/images/Prayas/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
