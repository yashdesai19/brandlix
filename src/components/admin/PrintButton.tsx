"use client";

import { Printer } from "lucide-react";
import { buttonStyles } from "./ui";

/** Opens the browser's print dialog; "Save as PDF" there gives a PDF of the page (print styles in admin.css). */
export function PrintButton({ label = "Print / PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonStyles({ variant: "outline", size: "sm" })}>
      <Printer aria-hidden className="size-4" /> {label}
    </button>
  );
}
