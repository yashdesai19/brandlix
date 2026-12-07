/**
 * The Brandlix logo, drawn from one shared set of paths (<BrandDefs /> in the site layout).
 * Colours come from CSS so the same logo works on ivory, on ink and inside the blend-mode nav:
 *   --bx-ink (default #1F1B20) for "Brand" and the B mark, --bx-acc (default the accent) for "lix" and the crescent.
 */
import { MARK_BOX, WORD_BOX } from "./geometry";
import { LOGO_INK_D, LOGO_ORANGE_D } from "./paths";

const MARK_VB = MARK_BOX.join(" ");
/** Wordmark letters as x ranges of the source file; each boundary sits mid-gap, so the letters line up seamlessly. */
const LETTERS: [string, number, number][] = [
  ["B", 40, 260], ["r", 260, 356], ["a", 356, 499], ["n", 499, 645.5],
  ["d", 645.5, 792], ["l", 792, 837], ["i", 837, 888.5], ["x", 888.5, 1039.5],
];
const WORD_Y = 619.7, WORD_H = 196;

/** Rendered once per page: the paths every logo below points to. */
export function BrandDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
      <defs>
        <g id="bx-logo">
          <path fill="var(--bx-ink,#1F1B20)" fillRule="evenodd" d={LOGO_INK_D} />
          <path fill="var(--bx-acc,#ED711D)" fillRule="evenodd" d={LOGO_ORANGE_D} />
        </g>
      </defs>
    </svg>
  );
}

const Use = ({ inline }: { inline?: boolean }) =>
  inline ? (
    <>
      <path fill="var(--bx-ink,#1F1B20)" fillRule="evenodd" d={LOGO_INK_D} />
      <path fill="var(--bx-acc,#ED711D)" fillRule="evenodd" d={LOGO_ORANGE_D} />
    </>
  ) : <use href="#bx-logo" />;

/** `inline` draws the paths itself (for pages without <BrandDefs />, such as the admin). */
export function LogoMark({ className, inline }: { className?: string; inline?: boolean }) {
  return <svg className={className} viewBox={MARK_VB} aria-hidden="true" focusable="false"><Use inline={inline} /></svg>;
}

/** "Brandlix" as one SVG. */
export function LogoWord({ className, inline }: { className?: string; inline?: boolean }) {
  return <svg className={className} viewBox={WORD_BOX.join(" ")} aria-hidden="true" focusable="false"><Use inline={inline} /></svg>;
}

/**
 * "Brandlix" as one <span> per letter, for the homepage wordmarks whose letters rise one by one (GSAP animates `span`).
 * Height comes from the page CSS (.bx-l); width follows from each letter's aspect ratio.
 */
export function LogoWordLetters() {
  return (
    <>
      {LETTERS.map(([ch, x0, x1]) => (
        <span key={ch}><svg className="bx-l" viewBox={`${x0} ${WORD_Y} ${x1 - x0} ${WORD_H}`} style={{ aspectRatio: `${x1 - x0} / ${WORD_H}` }} aria-hidden="true" focusable="false"><Use /></svg></span>
      ))}
    </>
  );
}

/** Nav lockup: mark + wordmark side by side. */
export function LogoLockup() {
  return <><LogoMark className="lg-mark" /><LogoWord className="lg-word" /></>;
}
