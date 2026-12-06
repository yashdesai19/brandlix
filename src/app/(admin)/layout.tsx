import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "@/styles/fonts-shell.css";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Brandlix admin", template: "%s · Brandlix admin" },
  robots: { index: false, follow: false },
};

/**
 * Root layout of the admin portal: its own document, so its styles never mix with the public site.
 * Always rendered per request: the Content-Security-Policy nonce (src/proxy.ts) is new every time,
 * so no admin page may be a prebuilt static file.
 */
export default async function AdminRootLayout({ children }: { children: ReactNode }) {
  await connection();
  return (
    <html lang="en">
      <body className="min-h-dvh bg-paper">{children}</body>
    </html>
  );
}
