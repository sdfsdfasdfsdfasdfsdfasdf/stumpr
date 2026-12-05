// Blobs: round little thinkers. look = { c: colour index, t: top index }.
export const COLORS = ["#ff4f9a", "#ffd23f", "#3ddc97", "#38b6ff", "#9b6bff", "#ff7a45", "#00d1c1", "#ff5c5c", "#b8e04a", "#f78fd6"];
export const TOPS = ["Nothing", "Party hat", "Crown", "Beanie", "Propeller cap", "Wizard hat", "Grad cap", "Headphones", "Bow", "Top hat", "Halo", "Thinking cap"];

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return "#" + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, "0")).join("");
};

// the head's top edge sits around y = 26
const TOP = [
  "",
  // party hat
  `<path d="M38 32 L52 0 L64 30Z" fill="#ffd23f"/><path d="M42 22 L59 20 M46 12 L56 11" stroke="#ff4f9a" stroke-width="3.5"/><circle cx="52" cy="2" r="4.5" fill="#38b6ff"/>`,
  // crown
  `<path d="M32 30 L30 8 L41 19 L50 4 L59 19 L70 8 L68 30Z" fill="#ffd23f" stroke="#d9a400" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="22" r="3.4" fill="#ff4f9a"/><circle cx="39" cy="25" r="2.3" fill="#38b6ff"/><circle cx="61" cy="25" r="2.3" fill="#3ddc97"/>`,
  // beanie
  `<path d="M24 36 C24 10 76 10 76 36Z" fill="#ff5c5c"/><rect x="22" y="30" width="56" height="9" rx="4.5" fill="#d63d3d"/><circle cx="50" cy="9" r="6.5" fill="#fff"/>`,
  // propeller cap
  `<path d="M26 34 C26 14 74 14 74 34Z" fill="#38b6ff"/><path d="M26 34 C26 26 40 22 50 22 L50 34Z" fill="#ff4f9a"/><path d="M50 34 L50 22 C60 22 74 26 74 34Z" fill="#ffd23f"/><path d="M50 15 L50 9" stroke="#333" stroke-width="2.5"/><ellipse cx="40" cy="8" rx="10" ry="3" fill="#ff5c5c"/><ellipse cx="60" cy="8" rx="10" ry="3" fill="#3ddc97"/><circle cx="50" cy="8" r="2.5" fill="#333"/>`,
  // wizard hat
  `<path d="M28 34 L56 -2 L70 34Z" fill="#5b3cc4"/><path d="M20 34 C40 40 62 40 80 34 C62 30 40 30 20 34Z" fill="#4a2fa6"/><path d="M48 16 l2 4 4 1 -4 2 -1 4 -2 -4 -4 -1 4 -2Z" fill="#ffd23f"/><circle cx="60" cy="24" r="1.8" fill="#ffd23f"/>`,
  // grad cap
  `<path d="M34 26 L34 36 C42 40 58 40 66 36 L66 26Z" fill="#222"/><path d="M14 22 L50 10 L86 22 L50 34Z" fill="#333"/><path d="M50 22 L78 26 L78 40" stroke="#ffd23f" stroke-width="2.5" fill="none"/><circle cx="78" cy="42" r="3" fill="#ffd23f"/>`,
  // headphones
  `<path d="M16 60 C14 18 86 18 84 60" stroke="#333" stroke-width="6" fill="none"/><rect x="8" y="50" width="16" height="24" rx="7" fill="#ff4f9a"/><rect x="76" y="50" width="16" height="24" rx="7" fill="#ff4f9a"/>`,
  // bow
  `<path d="M50 26 L32 14 C26 12 24 30 30 32 Z M50 26 L68 14 C74 12 76 30 70 32Z" fill="#ff4f9a"/><circle cx="50" cy="26" r="6" fill="#e03580"/>`,
  // top hat
  `<rect x="34" y="2" width="32" height="30" rx="3" fill="#222"/><rect x="34" y="22" width="32" height="6" fill="#ff4f9a"/><ellipse cx="50" cy="32" rx="26" ry="5" fill="#111"/>`,
  // halo
  `<ellipse cx="50" cy="12" rx="22" ry="6" fill="none" stroke="#ffd23f" stroke-width="5"/>`,
  // thinking cap: a beanie with a question mark antenna
  `<path d="M26 34 C26 14 74 14 74 34Z" fill="#9b6bff"/><path d="M50 18 L50 14" stroke="#555" stroke-width="2.5"/><text x="50" y="15" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="18" fill="#ffd23f" stroke="#333" stroke-width="1">?</text>`,
];

// mood: "happy" | "wow" | "sad" | "think"
export function stumpy(look = {}, mood = "happy") {
  const col = COLORS[look.c] || COLORS[0];
  const dark = shade(col, -0.3), light = shade(col, 0.45);
  const id = "b" + Math.random().toString(36).slice(2, 8);
  const mouth = mood === "wow" ? `<ellipse cx="50" cy="78" rx="6" ry="7" fill="#2a1240"/><ellipse cx="50" cy="81" rx="3.5" ry="2.5" fill="#ff7a9c"/>`
    : mood === "sad" ? `<path d="M42 81 Q50 74 58 81" stroke="#2a1240" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : mood === "think" ? `<path d="M43 79 Q47 76 51 79 T59 78" stroke="#2a1240" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : `<path d="M40 74 Q50 87 60 74 Q50 78 40 74Z" fill="#2a1240"/><path d="M45 79 Q50 83 55 79" fill="#ff7a9c"/>`;
  const eye = (x) => `<ellipse cx="${x}" cy="60" rx="7" ry="8" fill="#fff"/><circle cx="${x + (mood === "think" ? 2 : 0.5)}" cy="${mood === "think" ? 57 : 61}" r="4" fill="#1a0b2e"/><circle cx="${x + 2}" cy="${mood === "think" ? 55.5 : 59}" r="1.5" fill="#fff"/>`;
  const brows = mood === "think" ? `<path d="M31 47 L45 50 M55 46 Q62 41 69 46" stroke="#2a1240" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : mood === "sad" ? `<path d="M33 49 L44 46 M56 46 L67 49" stroke="#2a1240" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : mood === "wow" ? `<path d="M33 45 Q39 41 45 45 M55 45 Q61 41 67 45" stroke="#2a1240" stroke-width="3" fill="none" stroke-linecap="round"/>` : "";
  const q = mood === "think" ? `<g class="q"><circle cx="86" cy="26" r="11" fill="#fff"/><text x="86" y="32" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="17" fill="#9b6bff">?</text></g>` : "";
  return `<svg viewBox="0 0 100 110" class="stumpy" aria-hidden="true"><defs>
<radialGradient id="${id}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${col}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>
<ellipse cx="50" cy="105" rx="30" ry="4.5" fill="#000" opacity=".22"/>
<ellipse cx="36" cy="100" rx="9" ry="5" fill="${dark}"/><ellipse cx="64" cy="100" rx="9" ry="5" fill="${dark}"/>
<path d="M50 26 C78 26 90 46 90 66 C90 88 72 100 50 100 C28 100 10 88 10 66 C10 46 22 26 50 26Z" fill="url(#${id})"/>
<ellipse cx="34" cy="40" rx="9" ry="5" fill="#fff" opacity=".35" transform="rotate(-30 34 40)"/>
${eye(38)}${eye(62)}${brows}<ellipse cx="26" cy="74" rx="6" ry="3.5" fill="#ff6f91" opacity=".5"/><ellipse cx="74" cy="74" rx="6" ry="3.5" fill="#ff6f91" opacity=".5"/>${mouth}
<g class="top">${TOP[look.t] ?? ""}</g>${q}</svg>`;
}
