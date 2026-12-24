import type { MetadataRoute } from "next";
import { MESSAGES_PATH } from "@/lib/family/messages";

/** Lets a phone or tablet put the family's messages on its home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bundu Family",
    short_name: "Bundu Family",
    id: MESSAGES_PATH,
    start_url: MESSAGES_PATH,
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#fafaf9",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
