import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/styles/fonts-shell.css";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Brandlix admin", template: "%s · Brandlix admin" },
  robots: { index: false, follow: false },
};

/** Root layout of the admin portal: its own document, so its styles never mix with the public site. */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-paper">{children}</body>
    </html>
  );
}
