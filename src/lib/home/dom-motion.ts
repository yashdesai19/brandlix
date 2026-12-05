/**
 * GSAP choreography for the DOM and SVG parts of the homepage. Ported from choreograph() in
 * homepage/main.js; timings and eases are unchanged. Call inside gsap.context() so it can be reverted.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { HomeFlags } from "./flags";

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll<T>(s));

/** Returns the philosophy timeline (its progress is tweened from scroll callbacks). */
export function choreographDom(flags: HomeFlags): gsap.core.Timeline {
  const RM = flags.reducedMotion, SNAP = flags.snap;

  // Ch02 philosophy: sketch -> logo -> identity -> system (scroll-scrubbed, 4 steps)
  const st = $<SVGSVGElement>("#philo-stage"), steps = $$("#philo .ps");
  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
  const sk = $$<SVGGeometryElement>("#sk path, #sk ellipse, #sk circle, #sk line");
  sk.forEach((p) => {
    const L = p.getTotalLength ? p.getTotalLength() : 600;
    p.style.strokeDasharray = String(L);
    p.style.strokeDashoffset = String(L);
  });
  tl.to("#grid", { opacity: 1, duration: .3 }, 0).to(sk, { strokeDashoffset: 0, duration: .8, stagger: .03 }, 0).to("#sknote", { opacity: 1, duration: .3 }, .5)
    .to("#sk, #sknote", { opacity: 0, duration: .4 }, 1.2).fromTo("#clean", { opacity: 0, scale: .92, svgOrigin: "330 330" }, { opacity: 1, scale: 1, duration: .5 }, 1.25).to("#guides", { opacity: 1, duration: .3 }, 1.4).to("#guides", { opacity: 0, duration: .3 }, 1.85)
    .to("#grid", { opacity: 0, duration: .3 }, 2).to("#clean", { x: -118, y: -150, scale: .55, svgOrigin: "330 330", duration: .5 }, 2.05).fromTo("#ident > *", { opacity: 0 }, { opacity: 1, duration: .35, stagger: .08 }, 2.25)
    .to("#clean, #ident", { opacity: .0, duration: .3 }, 3.05).fromTo("#apps > *", { opacity: 0, scale: .85, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: .35, stagger: .1 }, 3.1).to({}, { duration: .3 }, 3.7);

  const setStep = (els: Element[], i: number, stage: Element | null) => {
    els.forEach((e, k) => e.classList.toggle("on", k === i));
    if (stage) stage.setAttribute("data-step", String(i + 1));
  };
  ScrollTrigger.create({
    trigger: "#philo", start: "top top", end: "bottom bottom",
    onUpdate(s) {
      const p = s.progress, i = Math.min(3, Math.floor(p * 4));
      setStep(steps, i, st);
      const tp = RM ? (i + .999) / 4 : p;
      if (RM || SNAP) tl.progress(tp);
      else gsap.to(tl, { progress: tp, duration: .5, overwrite: true, ease: "power2.out" });
    },
  });
  tl.progress(0);

  // Ch05 process: six steps, each reveals the next stage of the same brand
  const pst = $$("#process .pst"), ps = $("#proc-stage");
  ScrollTrigger.create({ trigger: "#process", start: "top top", end: "bottom bottom", onUpdate(s) { setStep(pst, Math.min(5, Math.floor(s.progress * 6)), ps); } });
  setStep(pst, 0, ps);
  setStep(steps, 0, st);
  if (RM) return tl;

  // Ch01 intro
  gsap.from(".wm span", { yPercent: 105, duration: 1.4, ease: "power4.out", stagger: .05, delay: .15 });
  gsap.from(".hero .rv-in", { autoAlpha: 0, y: 24, duration: 1.1, ease: "power3.out", stagger: .1, delay: .75 });
  gsap.to(".wm", { yPercent: -25, opacity: .12, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  // headlines reveal line by line
  $$(".rv").forEach((el) => gsap.from(el.querySelectorAll(".ln > span"), { yPercent: 110, duration: 1.1, ease: "power4.out", stagger: .08, scrollTrigger: { trigger: el, start: "top 85%" } }));
  // Ch03: plates open from a frame to full bleed; info follows; ghost name drifts
  $$(".bch").forEach((el) => {
    gsap.fromTo(el.querySelector(".plate"), { clipPath: "inset(14% 18% 14% 18% round 6px)" }, { clipPath: "inset(0% 0% 0% 0% round 0px)", ease: "none", scrollTrigger: { trigger: el, start: "top 85%", end: "top 15%", scrub: true } });
    gsap.fromTo(el.querySelector(".ghost"), { xPercent: 6 }, { xPercent: -22, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
    gsap.from(el.querySelectorAll(".binfo > *"), { autoAlpha: 0, y: 26, duration: .9, ease: "power3.out", stagger: .06, scrollTrigger: { trigger: el, start: "top 45%" } });
  });
  $$(".svc").forEach((el) => gsap.from(el.querySelectorAll(".svinfo > *"), { autoAlpha: 0, y: 24, duration: .9, ease: "power3.out", stagger: .06, scrollTrigger: { trigger: el, start: "top 55%" } }));
  gsap.from(".endwm span", { yPercent: 100, ease: "none", stagger: .04, scrollTrigger: { trigger: "#cta", start: "top 75%", end: "top 15%", scrub: true } });
  return tl;
}
