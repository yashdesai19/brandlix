import type { MetadataRoute } from "next";
import { PUBLIC_ROUTES, SITE_URL } from "./_seo/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_ROUTES.map(({ path, priority }) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    changeFrequency: "monthly",
    priority,
  }));
}
