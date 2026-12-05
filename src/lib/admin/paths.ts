/**
 * Only admin paths on this site are accepted as a "go here after signing in" destination,
 * so a crafted link cannot bounce an admin to another website.
 */
export function safeAdminPath(value: string | null | undefined, fallback = "/admin/dashboard"): string {
  if (!value || !value.startsWith("/admin") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (value.startsWith("/admin/login") || value.startsWith("/admin/auth/")) return fallback;
  return value;
}
