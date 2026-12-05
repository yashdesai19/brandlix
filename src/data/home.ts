/**
 * Homepage content, ported from homepage/brands.js.
 * All six brands are fictional concept projects and must stay labelled "Concept project".
 */
import type { PaletteKey, SceneName } from "@/lib/home/fallback-scenes";

export type PackType = "carton" | "pouch" | "bottle" | "box" | "can" | "book";
export type Quad = readonly [string, string, string, string];

/** The subset of brand data the canvas painters need (also used for Kettle & Crumb and Brandlix itself). */
export interface ArtBrand {
  key: string;
  name: string;
  full?: string;
  cat?: string;
  /** Typeface family name (must match an @font-face family). */
  font: string;
  /** Font weight. */
  fw: number;
  /** Letter spacing used by the wordmark (scaled by size / 60). */
  ls: number;
  /** Wordmark set in upper case. */
  up: boolean;
  /** Italic wordmark. */
  it?: boolean;
  /** Palette: [primary, secondary, accent, paper]. */
  pal: Quad;
  line?: string;
  pack?: PackType;
}

export interface Brand extends ArtBrand {
  full: string;
  cat: string;
  /** Names of the four palette colours. */
  names: Quad;
  /** Chapter uses light text on a dark plate. */
  dark: boolean;
  pack: PackType;
  /** CSS background of the full-bleed chapter plate. */
  plate: string;
  desc: string;
  line: string;
  /** 2D fallback mockup: [scene, palette] used when WebGL is unavailable or too slow. */
  fb: readonly [SceneName, PaletteKey];
}

export const BRANDS: readonly Brand[] = [
  { key: "lumora", name: "Lumora", full: "Lumora Skincare", cat: "Skincare", font: "Fraunces Variable", fw: 400, ls: 10, up: true,
    pal: ["#2E3B33", "#C9B49A", "#B88A5A", "#F4EEE4"], names: ["Moss", "Sand", "Copper", "Cream"], dark: true, pack: "carton",
    plate: "radial-gradient(120% 90% at 72% 42%,#41544a,#1c2520)", desc: "A calm, clinical-luxe identity for a skincare concept. A two-part mark reads clearly from a jar lid to a storefront.",
    line: "RENEWING NIGHT SERUM", fb: ["jars", "lumora"] },
  { key: "bruvo", name: "Bruvo", full: "Bruvo Coffee Roasters", cat: "Coffee", font: "Manrope Variable", fw: 800, ls: 8, up: true,
    pal: ["#2B1D16", "#E3A33B", "#C2542D", "#F3E9DC"], names: ["Roast", "Honey", "Clay", "Crema"], dark: true, pack: "pouch",
    plate: "radial-gradient(120% 90% at 72% 42%,#5c3b27,#1e130d)", desc: "A warm, confident system for a small-batch roaster concept. A colour band separates origins at a glance.",
    line: "SINGLE ORIGIN · ETHIOPIA", fb: ["pouch", "bruvo"] },
  { key: "orchard", name: "Orchard", full: "Orchard Lane Juices", cat: "Cold-pressed juice", font: "Manrope Variable", fw: 800, ls: 4, up: true,
    pal: ["#E2572B", "#F2B632", "#6E8B3D", "#FFFBF2"], names: ["Blood orange", "Mango", "Leaf", "Pulp"], dark: false, pack: "bottle",
    plate: "radial-gradient(120% 90% at 72% 42%,#fde9c4,#f0c27e)", desc: "A bright, fruit-forward range for a juice concept. Flavour is carried by colour while the layout stays constant.",
    line: "COLD-PRESSED", fb: ["bottles", "orchard"] },
  { key: "nestwell", name: "Nestwell", full: "Nestwell Homes", cat: "Residential property", font: "Fraunces Variable", fw: 400, ls: 2, up: false, it: true,
    pal: ["#3E5446", "#C7A16A", "#B9C4B0", "#FAFAF6"], names: ["Fern", "Brass", "Sage", "Linen"], dark: true, pack: "box",
    plate: "radial-gradient(120% 90% at 72% 42%,#55705e,#26352c)", desc: "An editorial, welcoming identity for a residential development concept, from brochures to the welcome box.",
    line: "WELCOME HOME", fb: ["brochure", "nestwell"] },
  { key: "fennec", name: "Fennec", full: "Fennec Music Festival", cat: "Music festival", font: "Inter Tight Variable", fw: 900, ls: -2, up: true,
    pal: ["#FF6B1A", "#24215A", "#F9C6D3", "#F7F1E8"], names: ["Signal", "Night", "Blush", "Paper"], dark: true, pack: "can",
    plate: "radial-gradient(120% 90% at 72% 42%,#36327e,#16143a)", desc: "A loud, modular festival identity concept. One shape language flexes across posters, cans and the app.",
    line: "FESTIVAL LAGER", fb: ["poster", "fennec"] },
  { key: "mira", name: "Mira", full: "Mira Architecture Studio", cat: "Architecture", font: "Inter Tight Variable", fw: 300, ls: 14, up: true,
    pal: ["#151515", "#A9A49C", "#D9D4CB", "#FBFAF8"], names: ["Carbon", "Stone", "Plaster", "Gesso"], dark: false, pack: "book",
    plate: "radial-gradient(120% 90% at 72% 42%,#f4f2ee,#d8d3ca)", desc: "A restrained monochrome identity for an architecture practice concept, built on proportion rather than colour.",
    line: "SELECTED WORKS", fb: ["stationery", "mira"] },
];

export interface Service {
  /** Scene key: also the section id and the 3D choreography key. */
  key: string;
  title: string;
  description: string;
  includes: readonly string[];
  fb: readonly [SceneName, PaletteKey];
}

export const SERVICES: readonly Service[] = [
  { key: "svc1", title: "Brand Identity", description: "The full system: logo, colour, typography, imagery and the rules that hold them together.", includes: ["Brand strategy", "Visual identity", "Guidelines"], fb: ["stationery", "nestwell"] },
  { key: "svc2", title: "Logo Design", description: "A distinctive mark built on a clear idea, drawn and refined until it works at every size.", includes: ["Logo suite", "Monogram & icon", "Usage rules"], fb: ["stationery", "mira"] },
  { key: "svc3", title: "Packaging Design", description: "Shelf-ready packaging and labels designed with dielines, materials and print in mind.", includes: ["Box & pouch", "Labels", "Print-ready dielines"], fb: ["jars", "kettle"] },
  { key: "svc4", title: "Print & Stationery", description: "Business cards, letterheads, brochures and collateral crafted for print precision.", includes: ["Stationery", "Brochures", "Catalogues"], fb: ["brochure", "nestwell"] },
  { key: "svc5", title: "Social Media Design", description: "Template systems and campaign kits that keep a feed consistent week after week.", includes: ["Post templates", "Story covers", "Campaign kits"], fb: ["phone", "tavik"] },
  { key: "svc6", title: "Marketing & Creative", description: "Campaign concepts, ads, posters and outdoor creatives built from one strong idea.", includes: ["Ad campaigns", "Posters", "Outdoor"], fb: ["billboard", "pavo"] },
];

export const PROCESS: readonly (readonly [title: string, text: string])[] = [
  ["Discover", "We listen first: your business, audience, competitors and what success looks like."],
  ["Strategy", "We turn insight into positioning — what the brand stands for and how it should feel."],
  ["Concept", "We explore distinct creative routes as sketches before committing to one."],
  ["Design", "The chosen route becomes a logo, palette, typography and real applications."],
  ["Refine", "Structured feedback rounds tighten every curve, colour and detail."],
  ["Deliver", "Production-ready files, guidelines and templates, organised and clearly named."],
];

/** Kettle & Crumb: the bakery concept used by the packaging service and the process chapter. */
export const KETTLE: ArtBrand = {
  key: "kettle", name: "Kettle & Crumb", up: true, font: "Fraunces Variable", fw: 500, ls: 3,
  pal: ["#7A3B1D", "#F0B44C", "#D9643A", "#FFF8EC"], line: "BAKED THIS MORNING", pack: "carton",
};

/** Brandlix's own kit (business card, letterhead, phone feed). */
export const BX: ArtBrand = {
  key: "brandlix", name: "brandlix", full: "Brandlix", font: "Inter Tight Variable", fw: 800, ls: -3, up: false,
  pal: ["#161513", "#FFC629", "#8A857B", "#EFEAE1"], cat: "Graphic design & branding",
};

export const pad2 = (n: number) => String(n).padStart(2, "0");
