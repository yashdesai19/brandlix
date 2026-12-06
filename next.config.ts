import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Keep the dev overlay badge out of screenshots taken against `next dev`.
  devIndicators: false,
  // Admin portal hardening: never framed (clickjacking), no MIME sniffing, no full URLs leaked in
  // Referer to other sites, no camera/microphone/location. The Content-Security-Policy (with a
  // per-request nonce) is set in src/proxy.ts. The public site is left as approved.
  headers() {
    const adminHeaders = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    return [
      { source: "/admin", headers: adminHeaders },
      { source: "/admin/:path*", headers: adminHeaders },
    ];
  },
  experimental: {
    // Two root layouts (public site + admin portal), so unmatched URLs need their own 404 document.
    globalNotFound: true,
  },
};

export default nextConfig;
