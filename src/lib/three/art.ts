/**
 * Canvas-drawn brand artwork: marks, packaging faces, stationery, social.
 * Ported from homepage/art.js. Drawing logic is unchanged; only types were added.
 * Fonts must be loaded before these run (see lib/home/init.ts).
 */
import * as THREE from "three";
import { SITE } from "@/config/site";
import { MARK_BOX, WORD_BOX } from "@/components/brand/geometry";
import { LOGO_INK_D, LOGO_ORANGE_D } from "@/components/brand/paths";
import type { ArtBrand } from "@/data/home";

type Ctx = CanvasRenderingContext2D;
type Draw = (g: Ctx, w: number, h: number) => void;

export function cv(w: number, h: number, draw: Draw): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  return c;
}

export function tex(w: number, h: number, draw: Draw): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv(w, h, draw));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Draws one line of text. */
export function T(g: Ctx, s: string, x: number, y: number, size: number, col: string, font: string, w = 400, ls = 0, align: CanvasTextAlign = "center", it = false): void {
  g.font = `${it ? "italic " : ""}${w} ${size}px "${font}"`;
  g.fillStyle = col;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  g.letterSpacing = ls + "px";
  g.fillText(s, x, y);
}

const fillPath = (g: Ctx, f: () => void) => {
  g.beginPath();
  f();
  g.fill();
};

/** Brand marks, drawn at (x, y) with radius r. */
export function mark(g: Ctx, key: string, x: number, y: number, r: number, col: string, bg?: string): void {
  g.save();
  g.fillStyle = col;
  g.strokeStyle = col;
  if (key === "lumora") {
    fillPath(g, () => g.arc(x - r * .3, y, r * .62, 0, 7));
    g.globalAlpha = .55;
    fillPath(g, () => g.arc(x + r * .3, y, r * .62, 0, 7));
  } else if (key === "bruvo") {
    g.translate(x, y);
    g.rotate(-.5);
    fillPath(g, () => g.ellipse(0, 0, r * .55, r * .82, 0, 0, 7));
    if (bg !== undefined) g.strokeStyle = bg;
    g.lineWidth = r * .12;
    g.beginPath();
    g.moveTo(0, -r * .7);
    g.bezierCurveTo(r * .3, -r * .2, -r * .3, r * .2, 0, r * .7);
    g.stroke();
  } else if (key === "orchard") {
    fillPath(g, () => g.arc(x, y + r * .15, r * .65, 0, 7));
    g.translate(x + r * .18, y - r * .62);
    g.rotate(-.6);
    fillPath(g, () => g.ellipse(0, 0, r * .16, r * .34, 0, 0, 7));
  } else if (key === "nestwell") {
    g.lineWidth = r * .16;
    g.beginPath(); g.moveTo(x - r * .6, y + r * .7); g.lineTo(x - r * .6, y); g.arc(x, y, r * .6, Math.PI, 0); g.lineTo(x + r * .6, y + r * .7); g.stroke();
    g.beginPath(); g.moveTo(x - r * .25, y + r * .7); g.lineTo(x - r * .25, y + r * .15); g.arc(x, y + r * .15, r * .25, Math.PI, 0); g.lineTo(x + r * .25, y + r * .7); g.stroke();
  } else if (key === "fennec") {
    fillPath(g, () => {
      g.moveTo(x - r * .7, y - r * .6); g.lineTo(x - r * .2, y - r * .15); g.lineTo(x + r * .2, y - r * .15); g.lineTo(x + r * .7, y - r * .6);
      g.lineTo(x + r * .55, y + r * .1); g.lineTo(x, y + r * .7); g.lineTo(x - r * .55, y + r * .1); g.closePath();
    });
  } else if (key === "mira") {
    g.lineWidth = r * .07;
    g.strokeRect(x - r * .6, y - r * .6, r * 1.2, r * 1.2);
    g.beginPath(); g.moveTo(x - r * .6, y + r * .6); g.lineTo(x + r * .6, y - r * .6); g.stroke();
    fillPath(g, () => g.rect(x + r * .1, y + r * .1, r * .5, r * .5));
  } else if (key === "kettle") {
    fillPath(g, () => { g.arc(x, y + r * .1, r * .6, Math.PI, 0); g.lineTo(x + r * .6, y + r * .35); g.lineTo(x - r * .6, y + r * .35); });
    g.lineWidth = r * .1;
    g.beginPath(); g.arc(x, y - r * .5, r * .2, 0, 7); g.stroke();
  } else if (key === "brandlix") {
    // final Brandlix mark, centred on (x, y), 1.5r tall like the old "b"
    const [, , mw, mh] = MARK_BOX;
    g.restore(); g.save();
    logo(g, MARK_BOX, x - (1.5 * r * mw / mh) / 2, y - .75 * r, 1.5 * r, col);
  }
  g.restore();
}

export function wordmark(g: Ctx, b: ArtBrand, x: number, y: number, size: number, col: string, align: CanvasTextAlign = "center"): void {
  const s = b.up ? b.name.toUpperCase() : b.name;
  T(g, s, x, y, size, col, b.font, b.fw, b.ls * size / 60, align, b.it);
}

/** Logo lock-up (mark + wordmark) as a PNG data URL, for the brand chapters. */
export function logoDataURL(b: ArtBrand, col: string): string {
  return cv(720, 160, (g) => {
    mark(g, b.key, 70, 80, 60, col, "transparent");
    wordmark(g, b, 160, 102, 64, col, "left");
  }).toDataURL();
}

// --- packaging faces ---
export function packFront(b: ArtBrand, w: number, h: number, light = false): THREE.CanvasTexture {
  const [c0, c1, c2, c3] = b.pal;
  const bg = light ? c3 : c0, fg = light ? c0 : c3;
  return tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (b.pack === "pouch") { g.fillStyle = c1; g.fillRect(0, h * .42, w, h * .13); g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(0, 0, w, h * .045); }
    if (b.pack === "can") { for (let i = 0; i < 5; i++) { g.fillStyle = [c0, c2, c1][i % 3]; g.beginPath(); g.arc(w * (.15 + i * .2), h * .78, w * .1, 0, 7); g.fill(); } }
    mark(g, b.key, w / 2, h * .26, Math.min(w, h) * .13, b.pack === "pouch" ? c3 : fg, bg);
    wordmark(g, b, w / 2, h * .66, w * .13, fg);
    T(g, b.line ?? "", w / 2, h * .73, w * .033, b.pack === "pouch" ? c1 : (light ? c2 : c1), "Inter Variable", 600, w * .008);
    g.fillStyle = c2; g.fillRect(w / 2 - w * .06, h * .79, w * .12, 3);
    T(g, b.pack === "bottle" ? "330 ML" : b.pack === "can" ? "440 ML · 4.6%" : b.pack === "book" ? "VOL. 01" : "CONCEPT PROJECT", w / 2, h * .9, w * .026, light ? c0 : c1, "Inter Variable", 500, w * .006);
  });
}

export function side(b: ArtBrand, w: number, h: number): THREE.CanvasTexture {
  return tex(w, h, (g) => {
    g.fillStyle = b.pal[0]; g.fillRect(0, 0, w, h);
    g.globalAlpha = .9; T(g, b.up ? b.name.toUpperCase() : b.name, w / 2, h * .14, w * .16, b.pal[1], b.font, b.fw, 4);
    g.globalAlpha = .3; g.fillStyle = b.pal[3];
    for (let i = 0; i < 8; i++) g.fillRect(w * .15, h * .4 + i * h * .045, w * (i % 3 === 2 ? .4 : .7), h * .01);
  });
}

export function wrapLabel(b: ArtBrand, w: number, h: number): THREE.CanvasTexture {
  return tex(w, h, (g) => {
    g.fillStyle = b.pal[3]; g.fillRect(0, 0, w, h);
    mark(g, b.key, w * .14, h * .5, h * .3, b.pal[0], b.pal[3]);
    wordmark(g, b, w * .25, h * .45, h * .22, b.pal[0], "left");
    T(g, b.line ?? "", w * .25, h * .62, h * .07, b.pal[2], "Inter Variable", 600, 4, "left");
    g.fillStyle = b.pal[1]; g.fillRect(w * .62, 0, w * .06, h);
    T(g, "330 ML · CONCEPT", w * .82, h * .55, h * .06, b.pal[0], "Inter Variable", 600, 3);
  });
}

export function canWrap(b: ArtBrand, w: number, h: number): THREE.CanvasTexture {
  return tex(w, h, (g) => {
    g.fillStyle = b.pal[1]; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { g.fillStyle = [b.pal[0], b.pal[2], b.pal[3]][i % 3]; g.beginPath(); g.arc(w * (i / 8), h * (.25 + (i % 2) * .5), h * .2, 0, 7); g.fill(); }
    g.fillStyle = b.pal[1]; g.fillRect(w * .2, h * .3, w * .3, h * .4);
    mark(g, b.key, w * .27, h * .5, h * .12, b.pal[0], b.pal[1]);
    wordmark(g, b, w * .35, h * .54, h * .11, b.pal[3], "left");
    T(g, "FESTIVAL LAGER · 440 ML", w * .35, h * .62, h * .035, b.pal[2], "Inter Variable", 700, 3, "left");
  });
}

// --- stationery & digital ---
export function cardFront(b: ArtBrand): THREE.CanvasTexture {
  return tex(700, 400, (g, w, h) => {
    g.fillStyle = b.pal[0]; g.fillRect(0, 0, w, h);
    mark(g, b.key, w / 2, h * .42, 70, b.pal[3], b.pal[0]);
    wordmark(g, b, w / 2, h * .78, 40, b.pal[3]);
  });
}

export function cardBack(b: ArtBrand): THREE.CanvasTexture {
  return tex(700, 400, (g, w, h) => {
    g.fillStyle = b.pal[3]; g.fillRect(0, 0, w, h);
    T(g, "Studio Director", 56, 130, 34, b.pal[0], "Fraunces Variable", 400, 0, "left");
    T(g, "hello@" + b.key + ".example", 56, 300, 22, b.pal[0], "Inter Variable", 500, 0, "left");
    T(g, "Concept project", 56, 340, 18, b.pal[2], "Inter Variable", 500, 1, "left");
    g.fillStyle = b.pal[1]; g.fillRect(0, h - 18, w, 18);
  });
}

export function post(b: ArtBrand, i: number): THREE.CanvasTexture {
  return tex(512, 512, (g, w, h) => {
    const bg = [b.pal[0], b.pal[1], b.pal[3], b.pal[2]][i % 4], fg = i % 4 === 2 ? b.pal[0] : b.pal[3];
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (i % 3 === 0) {
      mark(g, b.key, w / 2, h / 2, 130, fg, bg);
    } else if (i % 3 === 1) {
      T(g, ["New in.", "Drop 02", "Hello."][i % 3], 40, 200, 96, fg, b.font, b.fw, 0, "left", b.it);
      T(g, (b.full ?? b.name).toUpperCase(), 44, 440, 22, fg, "Inter Variable", 600, 3, "left");
    } else {
      for (let k = 0; k < 3; k++) { g.fillStyle = b.pal[k]; g.fillRect(40 + k * 150, 120, 130, 270); }
      T(g, "PALETTE", 44, 460, 22, fg, "Inter Variable", 700, 4, "left");
    }
  });
}

export function screen(b: ArtBrand): THREE.CanvasTexture {
  return tex(540, 1100, (g, w, h) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
    g.fillStyle = b.pal[3]; g.fillRect(0, 0, w, 300);
    g.fillStyle = b.pal[0]; g.beginPath(); g.arc(90, 190, 54, 0, 7); g.fill();
    mark(g, b.key, 90, 190, 34, b.pal[3], b.pal[0]);
    T(g, b.key + ".studio", 170, 180, 34, "#111", "Inter Variable", 700, 0, "left");
    T(g, b.cat ?? "", 170, 222, 24, "#777", "Inter Variable", 400, 0, "left");
    for (let i = 0; i < 9; i++) {
      const x = (i % 3) * 180, y = 320 + Math.floor(i / 3) * 180;
      const bg = [b.pal[0], b.pal[1], b.pal[3], b.pal[2]][(i + 1) % 4];
      g.fillStyle = bg; g.fillRect(x, y, 178, 178);
      if (i % 2) mark(g, b.key, x + 89, y + 89, 46, i % 4 === 1 ? b.pal[0] : b.pal[3], bg);
      else T(g, ["NEW", "02", "SALE", "HI", "26"][i % 5], x + 20, y + 110, 44, i % 4 === 1 ? b.pal[0] : b.pal[3], b.font, b.fw, 0, "left");
    }
    g.fillStyle = "#111"; g.fillRect(0, h - 90, w, 90);
  });
}

// --- Brandlix's own kit ---
let LOGO_PATHS: [Path2D, Path2D] | null = null;
/** Draws one region of the final Brandlix logo (MARK_BOX or WORD_BOX) with its top-left at (x, y), h tall. */
function logo(g: Ctx, box: readonly [number, number, number, number], x: number, y: number, h: number, ink: string): void {
  LOGO_PATHS ??= [new Path2D(LOGO_INK_D), new Path2D(LOGO_ORANGE_D)];
  const [bx, by, bw, bh] = box, k = h / bh;
  g.save();
  g.translate(x, y); g.scale(k, k); g.translate(-bx, -by);
  g.beginPath(); g.rect(bx, by, bw, bh); g.clip();
  g.fillStyle = ink; g.fill(LOGO_PATHS[0], "evenodd");
  g.fillStyle = "#ED711D"; g.fill(LOGO_PATHS[1], "evenodd");
  g.restore();
}
export function bxCard(): THREE.CanvasTexture {
  return tex(700, 400, (g, w, h) => {
    g.fillStyle = "#161513"; g.fillRect(0, 0, w, h);
    logo(g, WORD_BOX, 60, 230 - 69, 69, "#EFEAE1");
    T(g, "GRAPHIC DESIGN & BRANDING STUDIO", 64, 330, 17, "#9a958b", "Inter Variable", 600, 4, "left");
  });
}

export function bxCardBack(): THREE.CanvasTexture {
  return tex(700, 400, (g, w, h) => {
    g.fillStyle = "#EFEAE1"; g.fillRect(0, 0, w, h);
    mark(g, "brandlix", 120, 150, 70, "#161513");
    T(g, SITE.email, 64, 320, 24, "#161513", "Inter Variable", 500, 0, "left");
  });
}

export function letterhead(): THREE.CanvasTexture {
  return tex(800, 1130, (g, w, h) => {
    g.fillStyle = "#FBF8F2"; g.fillRect(0, 0, w, h);
    logo(g, WORD_BOX, 70, 130 - 35, 35, "#161513");
    T(g, "13 November 2026", 70, 260, 18, "#8A857B", "Inter Variable", 500, 0, "left");
    g.fillStyle = "rgba(22,21,19,.18)";
    for (let i = 0; i < 16; i++) g.fillRect(70, 330 + i * 34, i % 5 === 4 ? 360 : 660, 6);
    g.fillStyle = "#161513"; g.fillRect(70, h - 120, w - 140, 1);
    T(g, "Graphic design & branding studio · " + SITE.email, 70, h - 80, 16, "#8A857B", "Inter Variable", 500, 0, "left");
  });
}

export function guidelines(b: ArtBrand): THREE.CanvasTexture {
  return tex(1600, 1000, (g, w, h) => {
    g.fillStyle = b.pal[0]; g.fillRect(0, 0, w / 2, h);
    g.fillStyle = b.pal[3]; g.fillRect(w / 2, 0, w / 2, h);
    mark(g, b.key, w / 4, h * .42, 130, b.pal[3], b.pal[0]);
    wordmark(g, b, w / 4, h * .72, 90, b.pal[3]);
    T(g, "01 — LOGO", 60, 70, 20, b.pal[1], "Inter Variable", 600, 4, "left");
    T(g, "02 — COLOUR & TYPE", w / 2 + 60, 70, 20, b.pal[0], "Inter Variable", 600, 4, "left");
    b.pal.forEach((c, i) => {
      g.fillStyle = c; g.fillRect(w / 2 + 60 + i * 170, 140, 150, 300);
      g.strokeStyle = "rgba(0,0,0,.1)"; g.strokeRect(w / 2 + 60 + i * 170, 140, 150, 300);
      T(g, c.toUpperCase(), w / 2 + 64 + i * 170, 475, 18, b.pal[0], "Inter Variable", 600, 1, "left");
    });
    T(g, "Aa", w / 2 + 60, 800, 260, b.pal[0], b.font, b.fw, 0, "left", b.it);
    T(g, b.font.replace(" Variable", ""), w / 2 + 420, 700, 34, b.pal[0], "Inter Variable", 600, 0, "left");
    T(g, "Headlines & logotype", w / 2 + 420, 750, 24, b.pal[2], "Inter Variable", 400, 0, "left");
  });
}

export function billboard(b: ArtBrand): THREE.CanvasTexture {
  return tex(1600, 800, (g, w, h) => {
    g.fillStyle = b.pal[0]; g.fillRect(0, 0, w, h);
    g.fillStyle = b.pal[1]; g.beginPath(); g.arc(w * .78, h * .5, h * .42, 0, 7); g.fill();
    g.fillStyle = b.pal[2]; g.beginPath(); g.arc(w * .9, h * .78, h * .2, 0, 7); g.fill();
    T(g, "Squeeze", 80, 330, 220, b.pal[3], b.font, 800, -8, "left");
    T(g, "the day.", 80, 560, 220, b.pal[3], b.font, 800, -8, "left");
    mark(g, b.key, 120, 700, 40, b.pal[3], b.pal[0]);
    T(g, "ORCHARD LANE · COLD-PRESSED · CONCEPT", 180, 712, 26, b.pal[3], "Inter Variable", 700, 4, "left");
  });
}

export function poster(b: ArtBrand): THREE.CanvasTexture {
  return tex(700, 1000, (g, w, h) => {
    g.fillStyle = b.pal[1]; g.fillRect(0, 0, w, h);
    g.fillStyle = b.pal[0]; g.beginPath(); g.arc(w * .5, h * .38, 230, 0, 7); g.fill();
    g.fillStyle = b.pal[2]; g.beginPath(); g.arc(w * .66, h * .3, 110, 0, 7); g.fill();
    mark(g, b.key, w * .5, h * .4, 90, b.pal[1], b.pal[0]);
    T(g, "FENNEC", 50, h - 230, 150, b.pal[3], b.font, 900, -6, "left");
    T(g, "MUSIC FESTIVAL · 2026", 56, h - 170, 28, b.pal[2], "Inter Variable", 700, 4, "left");
    T(g, "CONCEPT", 56, h - 70, 22, b.pal[3], "Inter Variable", 600, 4, "left");
  });
}
