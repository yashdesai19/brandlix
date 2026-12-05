/**
 * Art-directed 2D mockup scenes rendered as SVG strings (demo concepts; replace with photography later).
 * Ported from homepage/mock.js. Shown instead of the 3D layer when WebGL is unavailable or too slow.
 */
export interface ScenePalette {
  name: string;
  bg: string;
  a: string;
  b: string;
  c: string;
  ink: string;
  acc: string;
}

export const PALETTES = {
  lumora:  { name: "Lumora",  bg: "#E9E1D6", a: "#2E3B33", b: "#C9B49A", c: "#F6F1EA", ink: "#1B1F1C", acc: "#B88A5A" },
  bruvo:   { name: "Bruvo",   bg: "#D9CBB8", a: "#2B1D16", b: "#C2542D", c: "#F3E9DC", ink: "#2B1D16", acc: "#E3A33B" },
  orchard: { name: "Orchard", bg: "#F1E6CF", a: "#E2572B", b: "#F2B632", c: "#FFFBF2", ink: "#2C2416", acc: "#6E8B3D" },
  tavik:   { name: "Tavik",   bg: "#1D1D1F", a: "#E8FF59", b: "#FF5A36", c: "#F4F2EE", ink: "#121212", acc: "#8C8C8C" },
  nestwell:{ name: "Nestwell",bg: "#DCE0D8", a: "#3E5446", b: "#B9C4B0", c: "#FAFAF6", ink: "#1E2A22", acc: "#C7A16A" },
  pavo:    { name: "Pavo",    bg: "#C9D3DB", a: "#1340F5", b: "#0B1022", c: "#F4F6FA", ink: "#0B1022", acc: "#7EE7FF" },
  fennec:  { name: "Fennec",  bg: "#EDE7DE", a: "#FF6B1A", b: "#24215A", c: "#F7F1E8", ink: "#24215A", acc: "#F9C6D3" },
  mira:    { name: "Mira",    bg: "#E4E2DE", a: "#151515", b: "#A9A49C", c: "#FBFAF8", ink: "#151515", acc: "#D9D4CB" },
  kettle:  { name: "Kettle",  bg: "#F2E3C9", a: "#7A3B1D", b: "#F0B44C", c: "#FFF8EC", ink: "#3A2414", acc: "#D9643A" },
} satisfies Record<string, ScenePalette>;

export type PaletteKey = keyof typeof PALETTES;

let _id = 0;
function defs(): { i: number; d: string } {
  const i = ++_id;
  return { i, d: `<defs>
<filter id="s${i}" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="14"/><feOffset dx="0" dy="18"/><feComponentTransfer><feFuncA type="linear" slope=".28"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="t${i}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="3"/><feOffset dy="3"/><feComponentTransfer><feFuncA type="linear" slope=".25"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="n${i}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .06 0"/></filter>
<radialGradient id="l${i}" cx="30%" cy="20%" r="90%"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></radialGradient>
<linearGradient id="g${i}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".18" stop-color="#fff" stop-opacity=".18"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
</defs>` };
}

const wrap = (p: ScenePalette, body: string, i: number, w = 1200, h = 900, label = "") => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}" style="display:block;width:100%;height:100%"><rect width="${w}" height="${h}" fill="${p.bg}"/>${body}<rect width="${w}" height="${h}" fill="url(#l${i})"/><rect width="${w}" height="${h}" filter="url(#n${i})"/></svg>`;
const mark = (cx: number, cy: number, r: number, fill: string) => `<g fill="${fill}"><circle cx="${cx - r * .32}" cy="${cy}" r="${r * .62}"/><path d="M${cx + r * .12} ${cy - r * .62}h${r * .5}a${r * .62} ${r * .62} 0 0 1 0 ${r * 1.24}h-${r * .5}z" opacity=".6"/></g>`;
const lines = (x: number, y: number, w: number, c: string, n = 3, g = 14, o = .28) => Array.from({ length: n }, (_, k) => `<rect x="${x}" y="${y + k * g}" width="${w * (k === n - 1 ? .6 : 1 - k * .08)}" height="5" rx="2.5" fill="${c}" opacity="${o}"/>`).join("");
const T = (x: number, y: number, s: number, c: string, t: string, w = 800, ls = -1, fam = "Manrope Variable, sans-serif", anchor = "start") => `<text x="${x}" y="${y}" font-family="${fam}" font-size="${s}" font-weight="${w}" fill="${c}" letter-spacing="${ls}" text-anchor="${anchor}">${t}</text>`;

export const scenes = {
  stationery(p: ScenePalette) { const { i, d } = defs(); return wrap(p, d + `
  <g filter="url(#s${i})" transform="rotate(-9 470 470)"><rect x="250" y="120" width="440" height="620" fill="${p.c}"/>${mark(318, 192, 30, p.a)}${T(296, 268, 15, p.ink, p.name.toUpperCase() + " STUDIO", 700, 3)}${lines(296, 560, 300, p.ink, 5)}<rect x="296" y="690" width="90" height="4" fill="${p.acc}"/></g>
  <g filter="url(#s${i})" transform="rotate(6 860 360)"><rect x="700" y="160" width="360" height="230" rx="4" fill="${p.a}"/>${mark(880, 262, 46, p.c)}</g>
  <g filter="url(#s${i})" transform="rotate(14 880 590)"><rect x="730" y="470" width="360" height="230" rx="4" fill="${p.c}"/>${T(762, 540, 30, p.ink, p.name, 800, -1)}${lines(762, 600, 180, p.ink, 3)}<circle cx="1040" cy="650" r="16" fill="${p.acc}"/></g>
  <g filter="url(#s${i})" transform="rotate(-3 300 760)"><rect x="120" y="700" width="380" height="150" rx="3" fill="${p.b}"/><path d="M120 700l190 80 190-80" fill="none" stroke="${p.ink}" stroke-opacity=".18" stroke-width="2"/></g>
  <g filter="url(#t${i})"><rect x="1040" y="770" width="140" height="14" rx="7" transform="rotate(-24 1110 777)" fill="${p.ink}"/></g>`, i, 1200, 900, p.name + " stationery concept"); },

  pouch(p: ScenePalette) { const { i, d } = defs(); const pouchG = (x: number, y: number, w: number, h: number, col: string, t: string) => `<g filter="url(#s${i})"><path d="M${x} ${y + 24}q0-24 ${w * .08}-24h${w * .84}q${w * .08} 0 ${w * .08} 24v${h - 40}q0 16-16 16h-${w - 32}q-16 0-16-16z" fill="${col}"/><rect x="${x}" y="${y + h * .42}" width="${w}" height="${h * .14}" fill="${t}"/><rect x="${x}" y="${y + 24}" width="${w}" height="${h - 24}" fill="url(#g${i})"/>${mark(x + w / 2, y + h * .25, w * .13, p.c)}${T(x + w / 2, y + h * .7, w * .12, p.c, p.name.toUpperCase(), 800, 2, "Manrope Variable, sans-serif", "middle")}${T(x + w / 2, y + h * .79, w * .055, p.c, "SINGLE ORIGIN · 250G", 600, 2, "Inter Variable, sans-serif", "middle")}<rect x="${x + 8}" y="${y + 10}" width="${w - 16}" height="6" rx="3" fill="#000" opacity=".15"/></g>`;
    return wrap(p, d + `<rect y="700" width="1200" height="200" fill="#000" opacity=".06"/>` + pouchG(170, 170, 270, 560, p.a, p.b) + pouchG(470, 120, 300, 620, p.a, p.acc) + pouchG(800, 190, 260, 540, p.a, "#6E8B5A") + `<g filter="url(#t${i})"><ellipse cx="1110" cy="770" rx="58" ry="18" fill="${p.c}"/><circle cx="1090" cy="755" r="10" fill="${p.a}"/><circle cx="1120" cy="760" r="10" fill="${p.a}"/><circle cx="1104" cy="745" r="10" fill="${p.a}"/></g>`, i, 1200, 900, p.name + " coffee packaging concept"); },

  bottles(p: ScenePalette) { const { i, d } = defs(); const b = (x: number, col: string, lab: string, fl: string) => `<g filter="url(#s${i})"><rect x="${x + 48}" y="190" width="64" height="60" rx="8" fill="${p.ink}"/><path d="M${x + 40} 250h80q14 30 30 60v380q0 30-30 30h-80q-30 0-30-30v-380q16-30 30-60z" fill="${col}" opacity=".92"/><rect x="${x + 10}" y="420" width="140" height="210" fill="${lab}"/>${T(x + 80, 488, 30, p.ink, p.name.toUpperCase(), 800, 1, "Manrope Variable, sans-serif", "middle")}${T(x + 80, 520, 13, p.ink, "COLD-PRESSED", 600, 3, "Inter Variable, sans-serif", "middle")}<circle cx="${x + 80}" cy="575" r="26" fill="${col}"/>${T(x + 80, 612, 12, p.ink, fl, 600, 2, "Inter Variable, sans-serif", "middle")}<rect x="${x + 10}" y="250" width="140" height="470" fill="url(#g${i})"/></g>`;
    return wrap(p, d + `<rect y="720" width="1200" height="180" fill="#000" opacity=".05"/>` + b(230, p.a, p.c, "BLOOD ORANGE") + b(520, p.b, p.c, "MANGO · LIME") + b(810, p.acc, p.c, "GREEN APPLE") + `<g filter="url(#t${i})"><circle cx="130" cy="780" r="62" fill="${p.a}"/><circle cx="130" cy="780" r="50" fill="${p.b}" opacity=".7"/><circle cx="1080" cy="790" r="44" fill="${p.acc}"/></g>`, i, 1200, 900, p.name + " juice label concept"); },

  poster(p: ScenePalette) { const { i, d } = defs(); const ps = (x: number, y: number, r: number, f: string, inner: (x: number, y: number) => string) => `<g filter="url(#s${i})" transform="rotate(${r} ${x + 150} ${y + 210})"><rect x="${x}" y="${y}" width="300" height="420" fill="${f}"/>${inner(x, y)}</g>`;
    return wrap(p, d +
      ps(110, 180, -4, p.c, (x, y) => `<circle cx="${x + 150}" cy="${y + 170}" r="110" fill="${p.a}"/><circle cx="${x + 190}" cy="${y + 150}" r="58" fill="${p.b}"/>${T(x + 24, y + 360, 46, p.ink, p.name.toUpperCase(), 800, -2)}${T(x + 24, y + 392, 13, p.ink, "MUSIC FESTIVAL · DAY ONE", 700, 2, "Inter Variable, sans-serif")}`) +
      ps(450, 130, 2, p.b, (x, y) => `<rect x="${x + 30}" y="${y + 30}" width="240" height="240" fill="${p.a}"/><path d="M${x + 30} ${y + 270}l120-200 120 200z" fill="${p.acc}"/>${T(x + 24, y + 340, 52, p.c, "LIVE", 800, -2)}${T(x + 24, y + 392, 13, p.c, p.name.toUpperCase() + " · DAY TWO", 700, 2, "Inter Variable, sans-serif")}`) +
      ps(790, 200, 6, p.a, (x, y) => `<circle cx="${x + 90}" cy="${y + 110}" r="60" fill="${p.c}"/><circle cx="${x + 210}" cy="${y + 110}" r="60" fill="${p.b}"/><rect x="${x + 30}" y="${y + 190}" width="240" height="100" rx="50" fill="${p.acc}"/>${T(x + 24, y + 360, 46, p.b, "AFTER", 800, -2)}${T(x + 24, y + 392, 13, p.b, p.name.toUpperCase() + " · DAY THREE", 700, 2, "Inter Variable, sans-serif")}`), i, 1200, 900, p.name + " poster series concept"); },

  phone(p: ScenePalette) { const { i, d } = defs(); const tile = (x: number, y: number, f: string, c: string, t: string) => `<rect x="${x}" y="${y}" width="104" height="104" fill="${f}"/>${t ? T(x + 10, y + 40, 20, c, t, 800, -.5) : mark(x + 52, y + 52, 26, c)}`;
    let grid = ""; const cs: [string, string, string][] = [[p.a, p.ink, "MOVE"], [p.b, p.c, ""], [p.c, p.ink, "DAY 01"], [p.ink, p.a, ""], [p.a, p.ink, "−20%"], [p.b, p.c, "NEW"], [p.c, p.ink, ""], [p.ink, p.a, "HIIT"], [p.a, p.ink, ""]];
    cs.forEach((c, k) => (grid += tile(470 + (k % 3) * 106, 300 + Math.floor(k / 3) * 106, c[0], c[1], c[2])));
    const post = (x: number, y: number, r: number, f: string, c: string, t: string, s: string) => `<g filter="url(#s${i})" transform="rotate(${r} ${x + 130} ${y + 160})"><rect x="${x}" y="${y}" width="260" height="320" rx="10" fill="${f}"/>${T(x + 22, y + 80, 44, c, t, 800, -2)}${T(x + 22, y + 120, 15, c, s, 600, 1, "Inter Variable, sans-serif")}<rect x="${x + 22}" y="${y + 250}" width="110" height="40" rx="20" fill="${c}"/></g>`;
    return wrap(p, d + post(90, 240, -8, p.a, p.ink, "MOVE.", "NEW CLASS · 6AM") + post(860, 220, 7, p.b, p.c, "STRONG", "4-WEEK PROGRAMME") + `<g filter="url(#s${i})"><rect x="440" y="110" width="380" height="720" rx="54" fill="#0c0c0d"/><rect x="456" y="126" width="348" height="688" rx="42" fill="${p.c}"/><rect x="580" y="140" width="100" height="24" rx="12" fill="#0c0c0d"/>${T(480, 220, 22, p.ink, p.name.toLowerCase() + ".studio", 800, -.5)}<circle cx="776" cy="212" r="16" fill="${p.a}"/>${lines(480, 250, 220, p.ink, 2, 12)}${grid}</g>`, i, 1200, 900, p.name + " social media concept"); },

  brochure(p: ScenePalette) { const { i, d } = defs(); return wrap(p, d + `<g filter="url(#s${i})" transform="rotate(-6 600 450)"><path d="M190 190l410 30v520l-410-30z" fill="${p.c}"/><path d="M600 220l410-30v520l-410 30z" fill="${p.c}"/><rect x="600" y="220" width="10" height="520" fill="#000" opacity=".08"/><path d="M230 230l330 24v230l-330-24z" fill="${p.a}"/>${lines(240, 560, 300, p.ink, 6, 16)}<path d="M640 230l330-24v240l-330 24z" fill="${p.b}"/>${T(650, 560, 48, p.ink, p.name, 700, -2, "Fraunces Variable, serif")}${lines(650, 600, 300, p.ink, 4, 16)}<rect x="650" y="690" width="60" height="4" fill="${p.acc}"/></g>
  <g filter="url(#s${i})" transform="rotate(10 1000 760)"><rect x="880" y="660" width="240" height="160" fill="${p.a}"/>${T(900, 720, 26, p.c, p.name, 700, -1, "Fraunces Variable, serif")}</g>`, i, 1200, 900, p.name + " brochure concept"); },

  billboard(p: ScenePalette) { const { i, d } = defs(); return wrap(p, d + `<rect y="640" width="1200" height="260" fill="#0b0b0d" opacity=".85"/><rect x="0" y="600" width="1200" height="40" fill="#000" opacity=".25"/><rect x="380" y="560" width="20" height="160" fill="#2a2a30"/><rect x="800" y="560" width="20" height="160" fill="#2a2a30"/><g filter="url(#s${i})"><rect x="120" y="140" width="960" height="440" fill="#1a1a1f"/><rect x="136" y="156" width="928" height="408" fill="${p.a}"/><circle cx="880" cy="360" r="170" fill="${p.acc}" opacity=".9"/><rect x="740" y="330" width="320" height="18" rx="9" fill="${p.b}"/><circle cx="790" cy="420" r="44" fill="${p.b}"/><circle cx="1010" cy="420" r="44" fill="${p.b}"/>${T(180, 320, 110, p.c, "Go quiet.", 800, -5)}${T(184, 380, 22, p.c, p.name.toUpperCase() + " ELECTRIC · CITY SCOOTER", 700, 2, "Inter Variable, sans-serif")}${mark(220, 500, 30, p.c)}</g>`, i, 1200, 900, p.name + " outdoor campaign concept"); },

  jars(p: ScenePalette) { const { i, d } = defs(); return wrap(p, d + `<rect y="700" width="1200" height="200" fill="#000" opacity=".05"/>
  <g filter="url(#s${i})"><rect x="200" y="260" width="300" height="420" fill="${p.a}"/><rect x="200" y="260" width="300" height="420" fill="url(#g${i})"/>${mark(350, 380, 44, p.c)}${T(350, 520, 40, p.c, p.name.toUpperCase(), 700, 6, "Fraunces Variable, serif", "middle")}${T(350, 556, 13, p.c, "RENEWING NIGHT SERUM", 600, 3, "Inter Variable, sans-serif", "middle")}</g>
  <g filter="url(#s${i})"><rect x="560" y="430" width="240" height="40" rx="8" fill="${p.b}"/><rect x="570" y="470" width="220" height="210" rx="18" fill="${p.c}"/><rect x="570" y="470" width="220" height="210" rx="18" fill="url(#g${i})"/>${T(680, 580, 28, p.ink, p.name.toUpperCase(), 700, 5, "Fraunces Variable, serif", "middle")}${T(680, 610, 11, p.ink, "DAY CREAM · 50ML", 600, 3, "Inter Variable, sans-serif", "middle")}</g>
  <g filter="url(#s${i})"><rect x="868" y="300" width="44" height="80" rx="6" fill="${p.ink}"/><rect x="850" y="380" width="80" height="300" rx="30" fill="${p.b}"/><rect x="850" y="380" width="80" height="300" rx="30" fill="url(#g${i})"/>${T(890, 560, 14, p.ink, p.name.toUpperCase(), 700, 4, "Inter Variable, sans-serif", "middle")}</g>
  <g filter="url(#t${i})"><circle cx="1040" cy="660" r="30" fill="${p.acc}" opacity=".85"/><ellipse cx="1080" cy="690" rx="22" ry="10" fill="${p.c}"/></g>`, i, 1200, 900, p.name + " skincare packaging concept"); },
};

export type SceneName = keyof typeof scenes;

const isScene = (v: string | undefined): v is SceneName => !!v && Object.prototype.hasOwnProperty.call(scenes, v);
const isPalette = (v: string | undefined): v is PaletteKey => !!v && Object.prototype.hasOwnProperty.call(PALETTES, v);

/** SVG markup for a `.fb` placeholder (`data-fb` scene + `data-p` palette), or "" if unknown. */
export function renderScene(scene: string | undefined, palette: string | undefined): string {
  return isScene(scene) && isPalette(palette) ? scenes[scene](PALETTES[palette]) : "";
}
