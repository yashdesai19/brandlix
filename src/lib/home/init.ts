/**
 * Homepage boot: smooth scroll → fonts → brand logos → 3D (or the 2D fallback) → scroll choreography.
 * Same order and behaviour as the boot block of homepage/main.js. Returns a destroy function that
 * removes everything it created, so React can mount and unmount it safely.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { BRANDS } from "@/data/home";
import { setScroller } from "@/lib/scroll";
import { logoDataURL } from "@/lib/three/art";
import { createDirector, type Director } from "@/lib/three/director";
import { buildStageObjects } from "@/lib/three/objects";
import { homeMobilePose, homePoses } from "@/lib/three/choreography/home";
import { renderScene } from "./fallback-scenes";
import { choreographDom } from "./dom-motion";
import { isMobile, readFlags, webglAvailable } from "./flags";

gsap.registerPlugin(ScrollTrigger);

declare global {
  interface Window {
    /** Test hooks kept from the approved build (used by scripts/parity.mjs). */
    __goto?: (selector: string, fraction?: number) => void;
    __goY?: (selector: string, fraction: number) => void;
    __state?: () => { fps: number; dead: boolean };
  }
}

/** Faces the canvas textures and the hero need before anything is drawn. */
const FONT_FACES = ["400 20px 'Fraunces Variable'", "italic 400 20px 'Fraunces Variable'", "800 20px 'Manrope Variable'", "800 20px 'Inter Tight Variable'", "300 20px 'Inter Tight Variable'", "600 20px 'Inter Variable'"];

export function initHome(): () => void {
  const flags = readFlags();
  const root = document.documentElement;
  let disposed = false;
  let director: Director | null = null;
  let ctx: gsap.Context | null = null;
  let philo: gsap.core.Timeline | null = null;

  // smooth scroll
  let lenis: Lenis | null = null;
  let tick: ((time: number) => void) | null = null;
  if (!flags.reducedMotion && flags.lenis) {
    const l = new Lenis({ duration: 1.05, smoothWheel: true });
    l.on("scroll", ScrollTrigger.update);
    tick = (time) => l.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    setScroller((target) => l.scrollTo(target, { offset: 0 }));
    lenis = l;
  }
  const getScroll = () => (lenis ? lenis.scroll : window.scrollY);

  const fillFallbacks = () => document.querySelectorAll<HTMLElement>(".fb").forEach((el) => {
    if (!el.innerHTML) el.innerHTML = renderScene(el.dataset.fb, el.dataset.p);
  });
  const switchToFallback = () => {
    root.classList.remove("has3d");
    root.classList.add("no3d");
    fillFallbacks();
  };
  const onLoad = () => {
    ScrollTrigger.refresh();
    director?.measure();
  };

  Promise.all(FONT_FACES.map((f) => document.fonts.load(f))).then(() => {
    if (disposed) return;

    // logos are painted on canvas, so they wait for the real fonts
    document.querySelectorAll<HTMLImageElement>("img.blogo[data-brand]").forEach((img) => {
      const b = BRANDS.find((x) => x.key === img.dataset.brand);
      if (b) img.src = logoDataURL(b, b.dark ? b.pal[3] : b.pal[0]);
    });

    const want3d = flags.force3d || (!flags.no3d && webglAvailable());
    const canvas = document.getElementById("gl") as HTMLCanvasElement | null;
    if (want3d && canvas) {
      try {
        director = createDirector({
          canvas,
          buildObjects: buildStageObjects,
          poses: homePoses(),
          mobilePose: homeMobilePose,
          isMobile,
          getScroll,
          forced: flags.force3d,
          snap: flags.snap,
          reducedMotion: flags.reducedMotion,
          onFallback: () => { switchToFallback(); ScrollTrigger.refresh(); },
        });
        root.classList.add("has3d");
        window.__state = director.state;
      } catch (err) {
        console.warn(err);
        director = null;
        switchToFallback();
      }
    } else {
      switchToFallback();
    }

    ctx = gsap.context(() => { philo = choreographDom(flags); });
    ScrollTrigger.refresh();
    director?.measure();
    addEventListener("load", onLoad);

    const jump = (y: number) => {
      if (lenis) lenis.scrollTo(y, { immediate: true });
      else scrollTo(0, y);
      ScrollTrigger.update();
    };
    window.__goto = (sel, f = .5) => {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) return;
      const top = el.getBoundingClientRect().top + getScroll();
      jump(top + Math.min(el.offsetHeight, innerHeight * 1.2) * f - innerHeight / 2);
    };
    window.__goY = (sel, f) => {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) return;
      const top = el.getBoundingClientRect().top + getScroll();
      jump(top + (el.offsetHeight - innerHeight) * f);
    };
    root.classList.add("ready");
  });

  return () => {
    disposed = true;
    removeEventListener("load", onLoad);
    if (philo) gsap.killTweensOf(philo);
    ctx?.revert();
    director?.dispose();
    director = null;
    if (tick) gsap.ticker.remove(tick);
    gsap.ticker.lagSmoothing(500, 33);
    lenis?.destroy();
    setScroller(null);
    delete window.__goto;
    delete window.__goY;
    delete window.__state;
    root.classList.remove("ready", "has3d", "no3d");
  };
}
