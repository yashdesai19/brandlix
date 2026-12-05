import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Keep the dev overlay badge out of screenshots taken against `next dev`.
  devIndicators: false,
  experimental: {
    // Two root layouts (public site + admin portal), so unmatched URLs need their own 404 document.
    globalNotFound: true,
  },
};

export default nextConfig;
