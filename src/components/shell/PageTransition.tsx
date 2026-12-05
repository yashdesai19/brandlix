import { INCOMING_TRANSITION_SCRIPT } from "@/lib/transition";

/**
 * The ink transition panel. The inline script runs before hydration so an incoming transition covers
 * the page from the first paint; ShellEffects plays the outgoing half. Both mutate this markup
 * directly, hence suppressHydrationWarning.
 */
export function PageTransition() {
  return (
    <>
      <div className="pt" aria-hidden="true" suppressHydrationWarning><b suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} /></div>
      <script dangerouslySetInnerHTML={{ __html: INCOMING_TRANSITION_SCRIPT }} />
    </>
  );
}
