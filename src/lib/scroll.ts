/**
 * Page-level scrolling. The homepage registers Lenis here so in-page links glide with it;
 * other pages fall back to native scrolling (smooth via `html{scroll-behavior:smooth}` in shell.css).
 */
type ScrollTarget = HTMLElement | number;
type Scroller = (target: ScrollTarget) => void;

let scroller: Scroller | null = null;

export function setScroller(fn: Scroller | null): void {
  scroller = fn;
}

export function scrollToTarget(target: ScrollTarget, smooth = true): void {
  if (scroller) return scroller(target);
  if (typeof target === "number") window.scrollTo({ top: target, behavior: smooth ? "smooth" : "auto" });
  else target.scrollIntoView();
}
