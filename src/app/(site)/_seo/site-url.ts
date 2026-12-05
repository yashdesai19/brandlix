/**
 * Public address of the site, from NEXT_PUBLIC_SITE_URL (no trailing slash).
 * Indexing is allowed only on the real production deployment: Vercel previews and local builds
 * are told "noindex" so search engines never pick up a preview URL.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200").replace(/\/$/, "");

export const ALLOW_INDEXING =
  Boolean(process.env.NEXT_PUBLIC_SITE_URL) &&
  !SITE_URL.includes("localhost") &&
  (process.env.VERCEL_ENV === undefined || process.env.VERCEL_ENV === "production");

/** Public pages listed in the sitemap. Add Services, Work and Store here when Phase 6 is approved. */
export const PUBLIC_ROUTES: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/studio", priority: 0.8 },
  { path: "/contact", priority: 0.8 },
];
