/**
 * The ink page transition: a panel wipes up with the next page's title, the browser navigates,
 * and the panel lifts on the new page. The title travels between pages as a key in sessionStorage
 * (the original stored raw HTML there; a whitelist of keys is safer).
 */
export const TRANSITION_TITLES = {
  home: "Home",
  studio: "Studio",
  contact: "Contact",
  talk: "Let's <em>talk</em>",
} as const;

export type TransitionKey = keyof typeof TRANSITION_TITLES;

export const TRANSITION_STORAGE_KEY = "bx-pt";

/** Site pages that use the transition, by pathname. */
export const ROUTE_TRANSITIONS: Readonly<Record<string, TransitionKey>> = {
  "/": "home",
  "/studio": "studio",
  "/contact": "contact",
};

export const isTransitionKey = (value: string | undefined): value is TransitionKey =>
  !!value && Object.prototype.hasOwnProperty.call(TRANSITION_TITLES, value);

/**
 * Runs inline right after the panel markup, before hydration, so the incoming cover is in place
 * on the very first paint (a client effect would show the new page for a moment first).
 */
export const INCOMING_TRANSITION_SCRIPT = `(function(){try{var s=sessionStorage,k=s.getItem(${JSON.stringify(TRANSITION_STORAGE_KEY)});if(!k)return;s.removeItem(${JSON.stringify(TRANSITION_STORAGE_KEY)});if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;var T=${JSON.stringify(TRANSITION_TITLES)};if(!Object.prototype.hasOwnProperty.call(T,k))return;var pt=document.currentScript.previousElementSibling;pt.firstElementChild.innerHTML=T[k];pt.classList.add("cover");requestAnimationFrame(function(){requestAnimationFrame(function(){pt.classList.add("go-out");setTimeout(function(){pt.className="pt"},900)})})}catch(e){}})();`;
