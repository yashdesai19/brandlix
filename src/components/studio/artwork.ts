// Studio desk still-life from studio.src.html, kept byte-identical.
// GRID and SWATCH are generated exactly as build.py generated them.

const GRID =
  Array.from({ length: Math.ceil((680 - 150) / 40) }, (_, k) => 150 + k * 40).map((x) => `<line x1="${x}" y1="90" x2="${x}" y2="710"/>`).join("") +
  Array.from({ length: Math.ceil((710 - 120) / 40) }, (_, k) => 120 + k * 40).map((y) => `<line x1="120" y1="${y}" x2="680" y2="${y}"/>`).join("");

const SWATCH_COLOURS = ["#161513", "#2E3B33", "#7A3B1D", "#D9643A", "#F0B44C", "#FFC629", "#EFEAE1"];
const SWATCH = SWATCH_COLOURS.map(
  (c, i) =>
    `<g transform="translate(1160 120) rotate(${-38 + i * 9} 40 320)"><rect width="80" height="330" rx="6" fill="${c}" stroke="rgba(0,0,0,.08)"/><rect y="250" width="80" height="80" fill="#fff"/><text x="10" y="300" font-family="Inter Variable" font-size="11" fill="#8a857b">${c}</text></g>`,
).join("");

export const STUDIO_STILL_SVG = `   <rect width="1600" height="760" fill="#E7DFD1"/>
   <g class="hl"><rect x="120" y="90" width="560" height="620" fill="#FBF8F2" transform="rotate(-4 400 400)"/>
    <g transform="rotate(-4 400 400)" stroke="#E6E0D4">${GRID}</g>
    <g transform="rotate(-4 400 400)" fill="none" stroke="#5a564f" stroke-width="3" stroke-linecap="round"><path d="M290 220c3 70-3 220 4 330"/><ellipse cx="410" cy="440" rx="112" ry="104"/><circle cx="410" cy="440" r="42"/><circle cx="545" cy="260" r="32" stroke="#FFC629" stroke-width="5"/></g>
    <text transform="rotate(-4 400 400)" x="170" y="660" font-family="Fraunces Variable" font-style="italic" font-size="26" fill="#8a857b">first idea, round 1</text></g>
   <rect x="760" y="-40" width="18" height="460" rx="9" fill="#161513" transform="rotate(32 769 190)"/><path d="M890 380l-12 34 30-18z" fill="#c9a77a" transform="rotate(0)"/>
   <g class="hl" style="transition-delay:.15s">
    <g transform="translate(830 150) rotate(8)"><rect width="300" height="180" rx="8" fill="#161513"/><text x="30" y="110" font-family="Inter Tight Variable" font-weight="800" font-size="58" letter-spacing="-3" fill="#F4EFE6">brandlix</text><circle cx="270" cy="102" r="7" fill="#FFC629"/></g>
    <g transform="translate(900 330) rotate(-6)"><rect width="300" height="180" rx="8" fill="#F4EFE6" stroke="#ddd5c6"/><text x="30" y="130" font-family="Inter Variable" font-size="18" fill="#161513">hello@brandlix</text><rect x="30" y="40" width="34" height="34" rx="4" fill="#FFC629"/></g>
   </g>
   <g class="hl" style="transition-delay:.3s">${SWATCH}</g>
   <g class="hl" style="transition-delay:.45s" transform="translate(1290 470) rotate(5)"><rect width="230" height="250" fill="#FBF8F2"/><text x="24" y="110" font-family="Inter Tight Variable" font-weight="800" font-size="96" letter-spacing="-4" fill="#161513">Aa</text><text x="24" y="170" font-family="Fraunces Variable" font-style="italic" font-size="44" fill="#161513">Aa</text><text x="24" y="226" font-family="Inter Variable" font-size="13" fill="#8a857b">TYPE SPECIMEN</text></g>
  `;
