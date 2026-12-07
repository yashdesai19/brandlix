"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SITE, mailHref } from "@/config/site";
import { LogoLockup } from "@/components/brand/Logo";

export type NavPage = "index" | "studio" | "contact";

/** Dispatched on window by ShellEffects when an in-page link inside the menu is followed. */
export const CLOSE_MENU_EVENT = "bx:close-menu";

/**
 * Skip link, the blend-mode nav bar and the full-screen mobile menu (ported from nav.html + shell.js).
 * The bar stays visible; once the page scrolls it turns into a solid frosted bar ("solid"). The menu traps focus and closes on Escape.
 */
export function SiteNav({ page }: { page: NavPage }) {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const openRef = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const setMenu = useCallback((next: boolean, restoreFocus = true) => {
    openRef.current = next;
    setOpen(next);
    document.body.style.overflow = next ? "hidden" : "";
    if (next) setTimeout(() => closeBtnRef.current?.focus(), 50);
    else if (restoreFocus) menuBtnRef.current?.focus();
  }, []);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setMenu(false);
      if (e.key !== "Tab" || !menuRef.current) return;
      const items = Array.from(menuRef.current.querySelectorAll<HTMLElement>("a,button"));
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, setMenu]);

  useEffect(() => {
    const close = () => { if (openRef.current) setMenu(false, false); };
    addEventListener(CLOSE_MENU_EVENT, close);
    return () => removeEventListener(CLOSE_MENU_EVENT, close);
  }, [setMenu]);

  const current = (p: NavPage) => (p === page ? "page" : undefined);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className={solid ? "nav solid" : "nav"}>
        <a className="logo" href="/" aria-label="Brandlix home"><LogoLockup /></a>
        <nav aria-label="Main"><a href="/#work" data-nav="work">Work</a><a href="/#services" data-nav="services">Services</a><a href="/studio" data-nav="studio" aria-current={current("studio")}>Studio</a><span className="soon" aria-label="Store, coming soon">Store<small>Soon</small></span><a href="/contact" data-nav="contact" aria-current={current("contact")}>Contact</a><a className="cta-s" href="/contact" data-title="talk">Start a project</a></nav>
        <button className="menu-btn" aria-expanded={open} aria-controls="mm" ref={menuBtnRef} onClick={() => setMenu(true)}><span aria-hidden="true"></span>Menu</button>
      </header>
      <div className={open ? "mm open" : "mm"} id="mm" role="dialog" aria-modal="true" aria-label="Menu" aria-hidden={!open} ref={menuRef}>
        <div className="mm-top"><a className="logo" href="/" aria-label="Brandlix home"><LogoLockup /></a><button className="mm-close" ref={closeBtnRef} onClick={() => setMenu(false)}>Close ✕</button></div>
        <ol><li><a href="/#work"><small>01</small>Work</a></li><li><a href="/#services"><small>02</small>Services</a></li><li><a href="/studio"><small>03</small>Studio</a></li><li><span className="soonw"><small>04</small>Store <em>Soon</em></span></li><li><a href="/contact"><small>05</small>Contact</a></li></ol>
        <div className="mm-foot"><a href={mailHref}>{SITE.email}</a><span>{SITE.replyNote}</span></div>
      </div>
    </>
  );
}
