import { cn } from "./ui";

/** The Brandlix wordmark as built on the site: Inter Tight 800, tight tracking, yellow dot. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-[22px] font-extrabold leading-none tracking-[-0.05em]", className)}>
      brandlix<i className="ml-0.5 inline-block size-1.5 rounded-full bg-signal align-baseline" />
    </span>
  );
}
