// Studio desk still-life from studio.src.html. Logo sketch, business cards and accent swatch updated for the final
// Brandlix logo (5 Dec 2026); logos point to #bx-logo from <BrandDefs />.
// GRID and SWATCH are generated exactly as build.py generated them.

const GRID =
  Array.from({ length: Math.ceil((680 - 150) / 40) }, (_, k) => 150 + k * 40).map((x) => `<line x1="${x}" y1="90" x2="${x}" y2="710"/>`).join("") +
  Array.from({ length: Math.ceil((710 - 120) / 40) }, (_, k) => 120 + k * 40).map((y) => `<line x1="120" y1="${y}" x2="680" y2="${y}"/>`).join("");

const SWATCH_COLOURS = ["#161513", "#2E3B33", "#7A3B1D", "#D9643A", "#F0B44C", "#ED711D", "#EFEAE1"];
const SWATCH = SWATCH_COLOURS.map(
  (c, i) =>
    `<g transform="translate(1160 120) rotate(${-38 + i * 9} 40 320)"><rect width="80" height="330" rx="6" fill="${c}" stroke="rgba(0,0,0,.08)"/><rect y="250" width="80" height="80" fill="#fff"/><text x="10" y="300" font-family="Inter Variable" font-size="11" fill="#8a857b">${c}</text></g>`,
).join("");

export const STUDIO_STILL_SVG = `   <rect width="1600" height="760" fill="#E7DFD1"/>
   <g class="hl"><rect x="120" y="90" width="560" height="620" fill="#FBF8F2" transform="rotate(-4 400 400)"/>
    <g transform="rotate(-4 400 400)" stroke="#E6E0D4">${GRID}</g>
    <g transform="rotate(-4 400 400)" fill="none" stroke="#5a564f" stroke-width="3" stroke-linecap="round"><g transform="translate(114.3 146.9) scale(0.84)" stroke-width="3.6"><ellipse cx="350" cy="338" rx="170" ry="164" transform="rotate(-5 350 338)"/><ellipse cx="352" cy="338" rx="118" ry="121"/><path d="M462 214c-14 70-52 112-108 122c58 6 96 50 110 120"/><path d="M486 230c34 56 34 156-2 214" stroke="#ED711D" stroke-width="6"/><path d="M482 236c-10 40-28 74-50 100c24 28 40 62 48 104" stroke="#ED711D" stroke-width="6"/></g></g>
    <text transform="rotate(-4 400 400)" x="170" y="660" font-family="Fraunces Variable" font-style="italic" font-size="26" fill="#8a857b">first idea, round 1</text></g>
   <rect x="760" y="-40" width="18" height="460" rx="9" fill="#161513" transform="rotate(32 769 190)"/><path d="M890 380l-12 34 30-18z" fill="#c9a77a" transform="rotate(0)"/>
   <g class="hl" style="transition-delay:.15s">
    <g transform="translate(830 150) rotate(8)"><rect width="300" height="180" rx="8" fill="#161513"/><svg x="30" y="68.2" width="213.2" height="41.8" viewBox="40 619.7 999.5 196" style="--bx-ink:#F4EFE6"><use href="#bx-logo"/></svg></g>
    <g transform="translate(900 330) rotate(-6)"><rect width="300" height="180" rx="8" fill="#F4EFE6" stroke="#ddd5c6"/><text x="30" y="130" font-family="Inter Variable" font-size="18" fill="#161513">brandlix55@gmail.com</text><svg x="30" y="38" width="36" height="38" viewBox="373.7 263 316.3 333.3" style="--bx-ink:#161513"><use href="#bx-logo"/></svg></g>
   </g>
   <g class="hl" style="transition-delay:.3s">${SWATCH}</g>
   <g class="hl" style="transition-delay:.45s" transform="translate(1290 470) rotate(5)"><rect width="230" height="250" fill="#FBF8F2"/><text x="24" y="110" font-family="Inter Tight Variable" font-weight="800" font-size="96" letter-spacing="-4" fill="#161513">Aa</text><text x="24" y="170" font-family="Fraunces Variable" font-style="italic" font-size="44" fill="#161513">Aa</text><text x="24" y="226" font-family="Inter Variable" font-size="13" fill="#8a857b">TYPE SPECIMEN</text></g>
  `;
