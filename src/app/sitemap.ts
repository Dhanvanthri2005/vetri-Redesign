import type { MetadataRoute } from "next";
import { salonConfig } from "@/config/salon";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: salonConfig.contact.siteUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
