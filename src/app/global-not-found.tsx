import type { Metadata } from "next";
import "@/styles/fonts-shell.css";
import "@/styles/shell.css";

export const metadata: Metadata = {
  title: "Page not found — Brandlix",
};

/** 404 for any unmatched URL. The app has two root layouts (site and admin), so this one renders its own document. */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <main id="main" style={{ minHeight: "100svh", display: "grid", placeItems: "center", padding: "0 var(--pad)", textAlign: "center" }}>
          <div>
            <p className="lab" style={{ justifyContent: "center" }}><b>404</b>Page not found</p>
            <h1 className="h2" style={{ margin: "20px 0 34px" }}>This page doesn&apos;t <em>exist.</em></h1>
            <a className="btn" href="/">Back to the homepage <i></i></a>
          </div>
        </main>
      </body>
    </html>
  );
}
