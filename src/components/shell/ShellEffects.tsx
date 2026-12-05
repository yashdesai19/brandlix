"use client";

import { useEffect } from "react";
import { scrollToTarget } from "@/lib/scroll";
import { ROUTE_TRANSITIONS, TRANSITION_STORAGE_KEY, TRANSITION_TITLES, isTransitionKey } from "@/lib/transition";
import { CLOSE_MENU_EVENT } from "./SiteNav";

/**
 * Page-level behaviour from shell.js:
 * - ink page transition when following a link to another site page;
 * - in-page links (e.g. /#work while on the homepage) scroll instead. FIX: the approved homepage played
 *   the transition for these, then only changed the hash, which left the ink panel covering the page;
 * - one-time reveals (.rv, .ln, .fwm, [data-in]) when `reveal` is on;
 * - the Studio manifesto's "line nearest the centre is active" list ([data-focus]).
 */
export function ShellEffects({ reveal = true }: { reveal?: boolean }) {
  useEffect(() => {
    const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pt = document.querySelector<HTMLElement>(".pt");
    const title = pt?.querySelector<HTMLElement>("b") ?? null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const closeMenu = () => dispatchEvent(new Event(CLOSE_MENU_EVENT));

    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === "_blank" || a.hasAttribute("download") || a.classList.contains("skip")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return; // mailto:, tel:, other sites

      if (url.pathname === location.pathname) {
        if (url.hash.length > 1) {
          const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
          if (!target) return;
          e.preventDefault();
          closeMenu();
          scrollToTarget(target);
          return;
        }
        if ((a.getAttribute("href") ?? "").startsWith("#")) return;
        e.preventDefault();
        closeMenu();
        scrollToTarget(0, !RM);
        return;
      }

      const key = ROUTE_TRANSITIONS[url.pathname];
      if (!key) return;
      if (document.querySelector(".mm.open")) document.body.style.overflow = "";
      if (RM || !pt || !title) return;
      e.preventDefault();
      const t = isTransitionKey(a.dataset.title) ? a.dataset.title : key;
      sessionStorage.setItem(TRANSITION_STORAGE_KEY, t);
      title.innerHTML = TRANSITION_TITLES[t];
      pt.className = "pt";
      void pt.offsetWidth;
      pt.classList.add("go-in");
      title.style.opacity = "1";
      timer = setTimeout(() => { location.href = url.href; }, 520);
    };
    const onPageShow = (e: PageTransitionEvent) => { if (e.persisted && pt) pt.className = "pt"; };

    document.addEventListener("click", onClick);
    addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("click", onClick);
      removeEventListener("pageshow", onPageShow);
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!reveal) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      }),
      { rootMargin: "0px 0px -12% 0px" },
    );
    document.querySelectorAll(".rv,.ln,.fwm,[data-in]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [reveal]);

  useEffect(() => {
    const items = Array.from(document.querySelectorAll<HTMLElement>("[data-focus] > li"));
    if (!items.length) return;
    const update = () => {
      const c = innerHeight / 2;
      let best: HTMLElement | null = null;
      let d = 1e9;
      for (const li of items) {
        const r = li.getBoundingClientRect(), dd = Math.abs(r.top + r.height / 2 - c);
        if (dd < d) { d = dd; best = li; }
      }
      for (const li of items) li.classList.toggle("on", li === best);
    };
    addEventListener("scroll", update, { passive: true });
    update();
    return () => removeEventListener("scroll", update);
  }, []);

  return null;
}
