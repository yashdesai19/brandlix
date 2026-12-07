import type { Metadata } from "next";
import { pageMetadata } from "./_seo/page-metadata";
import { preload } from "react-dom";
import "@/styles/fonts-home.css";
import "@/styles/home.css";
import "@/styles/shell-home.css";
import { HomeContent, HomeFooter } from "@/components/home/HomeContent";
import { HomeExperience } from "@/components/home/HomeExperience";
import { PageTransition } from "@/components/shell/PageTransition";
import { ShellEffects } from "@/components/shell/ShellEffects";
import { SiteNav } from "@/components/shell/SiteNav";

export const metadata: Metadata = pageMetadata({
  title: "Brandlix — Graphic design & branding studio",
  description: "Brandlix graphic design & branding studio. All projects are fictional concepts.",
  path: "/",
});

export default function HomePage() {
  preload("/fonts/manrope.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <>
      <SiteNav page="index" />
      <PageTransition />
      <canvas id="gl" aria-hidden="true"></canvas>
      {/* FIX (FILE-DECISIONS C3): was id="top", so the skip link to #main did nothing on the homepage */}
      <main id="main">
        <HomeContent />
      </main>
      <HomeFooter />
      <ShellEffects reveal={false} />
      <HomeExperience />
    </>
  );
}
