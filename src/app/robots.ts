import type { MetadataRoute } from "next";
import { salonConfig } from "@/config/salon";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/api/"],
      },
    ],
    sitemap: `${salonConfig.contact.siteUrl}/sitemap.xml`,
  };
}
