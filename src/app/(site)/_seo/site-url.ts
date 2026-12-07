/**
 * Public address of the site, from NEXT_PUBLIC_SITE_URL (no trailing slash).
 * Indexing is allowed only on the real production deployment: Vercel previews and local builds
 * are told "noindex" so search engines never pick up a preview URL.
 */
// Until a domain is set, a Vercel build falls back to its own address (e.g. brandlix.vercel.app) so share
// previews and canonical links work. Indexing still needs NEXT_PUBLIC_SITE_URL (see ALLOW_INDEXING).
const VERCEL_HOST =
  process.env.VERCEL_ENV === "production"
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL
    : process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || (VERCEL_HOST ? `https://${VERCEL_HOST}` : "http://localhost:3200")
).replace(/\/$/, "");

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
