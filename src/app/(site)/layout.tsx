import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BrandDefs } from "@/components/brand/Logo";
import { ALLOW_INDEXING, SITE_URL } from "./_seo/site-url";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  robots: ALLOW_INDEXING ? { index: true, follow: true } : { index: false, follow: false },
};

const PRELOAD_FONTS = ["inter", "intertight", "fraunces", "fraunces-i"];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        {PRELOAD_FONTS.map((f) => (
          <link key={f} rel="preload" href={`/fonts/${f}.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </head>
      <body><BrandDefs />{children}</body>
    </html>
  );
}
