import { LogoMark, LogoWord } from "@/components/brand/Logo";
import { cn } from "./ui";

/** The Brandlix logo (mark + wordmark). "Brand" and the ring follow the text colour, so it works on ink and on ivory. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[22px] leading-none [--bx-ink:currentColor]", className)} aria-label="Brandlix">
      <LogoMark inline className="aspect-[316.3/333.3] h-[1.25em] w-auto" />
      <LogoWord inline className="aspect-[999.5/196] h-[.78em] w-auto" />
    </span>
  );
}
