import type { MetadataRoute } from "next";
import { ALLOW_INDEXING, SITE_URL } from "./(site)/_seo/site-url";

/** Indexing only on the production deployment; /admin is never crawled (it is also noindex). */
export default function robots(): MetadataRoute.Robots {
  if (!ALLOW_INDEXING) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/admin/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
