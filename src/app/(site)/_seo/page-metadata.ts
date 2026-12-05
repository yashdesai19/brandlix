import type { Metadata } from "next";

/** Per-page metadata: title, description, canonical URL, Open Graph and Twitter card. */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: "Brandlix", locale: "en_IN", url: path, title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}
