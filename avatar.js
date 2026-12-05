// Stumpies: little tree-stump people. look = { c: colour index, t: top index }.
export const COLORS = ["#ff7a59", "#ffb627", "#7bd389", "#4cc9f0", "#a78bfa", "#ff5d8f", "#c08552", "#2ec4b6", "#f4d35e", "#e85d75"];
export const TOPS = ["Sprout", "Toadstool", "Daisy", "Acorn cap", "Crown", "Party hat", "Beanie", "Birdie", "Leaf wreath", "Axe", "Snowcap", "Cowboy hat"];

const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return "#" + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, "0")).join("");
};

const TOP = [
  // sprout
  `<path d="M50 33 C50 26 50 22 51 16" stroke="#3f8f3a" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M51 18 C40 10 32 16 34 22 C42 24 48 22 51 18Z" fill="#6bd66b"/><path d="M51 20 C60 9 70 13 69 19 C62 23 55 23 51 20Z" fill="#8be08b"/>`,
  // toadstool
  `<rect x="44" y="18" width="12" height="16" rx="5" fill="#fff4dc"/><path d="M26 22 C28 2 72 2 74 22 C66 26 34 26 26 22Z" fill="#ff4d4d"/><circle cx="40" cy="13" r="3.4" fill="#fff"/><circle cx="56" cy="10" r="2.6" fill="#fff"/><circle cx="64" cy="18" r="2.4" fill="#fff"/><circle cx="34" cy="20" r="2" fill="#fff"/>`,
  // daisy
  `<path d="M50 34 L50 22" stroke="#3f8f3a" stroke-width="3" stroke-linecap="round"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<ellipse cx="50" cy="9" rx="4" ry="8" fill="#fff" transform="rotate(${a} 50 17)"/>`).join("")}<circle cx="50" cy="17" r="5.5" fill="#ffc93c"/>`,
  // acorn cap
  `<path d="M28 34 C28 16 72 16 72 34 C60 38 40 38 28 34Z" fill="#8a5a2b"/><path d="M32 30 L68 30 M30 25 L70 25" stroke="#6d4520" stroke-width="2"/><path d="M50 18 L51 10" stroke="#6d4520" stroke-width="4" stroke-linecap="round"/>`,
  // crown
  `<path d="M30 34 L28 14 L39 24 L50 9 L61 24 L72 14 L70 34Z" fill="#ffc93c" stroke="#d99a00" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="26" r="3.4" fill="#ff5d8f"/><circle cx="38" cy="29" r="2.4" fill="#4cc9f0"/><circle cx="62" cy="29" r="2.4" fill="#7bd389"/>`,
  // party hat
  `<path d="M36 34 L50 2 L64 34Z" fill="#a78bfa"/><path d="M41 24 L59 24 M45 14 L55 14" stroke="#fff" stroke-width="3"/><circle cx="50" cy="3" r="4" fill="#ffc93c"/>`,
  // beanie
  `<path d="M28 34 C28 12 72 12 72 34Z" fill="#2ec4b6"/><rect x="26" y="29" width="48" height="8" rx="4" fill="#1d9e92"/><circle cx="50" cy="11" r="6" fill="#fff"/>`,
  // birdie
  `<ellipse cx="54" cy="24" rx="12" ry="10" fill="#4cc9f0"/><circle cx="62" cy="18" r="6.5" fill="#4cc9f0"/><path d="M68 18 L74 19 L68 21Z" fill="#ffb627"/><circle cx="64" cy="17" r="1.5" fill="#1a1208"/><path d="M44 22 C38 18 36 26 42 28" fill="#2a9fd0"/><path d="M50 33 L50 36 M57 33 L57 36" stroke="#ffb627" stroke-width="2"/>`,
  // leaf wreath
  `${[-36, -18, 0, 18, 36].map((a, i) => `<ellipse cx="50" cy="20" rx="6" ry="11" fill="${i % 2 ? "#5cc06c" : "#7bd389"}" transform="rotate(${a} 50 44)"/>`).join("")}<circle cx="50" cy="12" r="3" fill="#ff5d73"/>`,
  // axe
  `<path d="M56 36 L74 6" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/><path d="M44 30 C46 20 52 16 60 20 L54 36Z" fill="#cfd8e3" stroke="#8a97a8" stroke-width="1.5"/>`,
  // snowcap
  `<path d="M22 38 C24 26 34 28 38 30 C40 22 58 20 62 28 C68 24 80 28 78 38 C60 44 40 44 22 38Z" fill="#fff"/><path d="M30 38 C36 40 44 41 52 40" stroke="#dde8f5" stroke-width="2" fill="none"/>`,
  // cowboy hat
  `<path d="M14 32 C24 38 76 38 86 32 C80 40 20 40 14 32Z" fill="#a0672f"/><path d="M34 33 C32 14 40 10 50 16 C60 10 68 14 66 33Z" fill="#b87a3d"/><rect x="34" y="27" width="32" height="5" fill="#5b3716"/>`,
];

// mood: "happy" | "wow" | "sad" | "think"
export function stumpy(look = {}, mood = "happy") {
  const col = COLORS[look.c] || COLORS[0];
  const dark = shade(col, -0.32), light = shade(col, 0.35);
  const id = "s" + Math.random().toString(36).slice(2, 8);
  const mouth = mood === "wow" ? `<ellipse cx="50" cy="77" rx="5" ry="6" fill="#3a1d10"/><ellipse cx="50" cy="79" rx="3" ry="2.5" fill="#ff7a8a"/>`
    : mood === "sad" ? `<path d="M43 79 Q50 73 57 79" stroke="#3a1d10" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : mood === "think" ? `<path d="M44 77 L56 75" stroke="#3a1d10" stroke-width="3" stroke-linecap="round"/>`
    : `<path d="M41 73 Q50 84 59 73 Q50 77 41 73Z" fill="#3a1d10"/><path d="M45 77 Q50 80 55 77" fill="#ff7a8a"/>`;
  const eyes = mood === "happy"
    ? `<ellipse cx="40" cy="63" rx="4.6" ry="5.4" fill="#1a1208"/><ellipse cx="60" cy="63" rx="4.6" ry="5.4" fill="#1a1208"/><circle cx="41.6" cy="61" r="1.7" fill="#fff"/><circle cx="61.6" cy="61" r="1.7" fill="#fff"/>`
    : mood === "sad" ? `<path d="M35 64 Q40 60 45 64 M55 64 Q60 60 65 64" stroke="#1a1208" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : `<circle cx="40" cy="63" r="5.6" fill="#fff"/><circle cx="60" cy="63" r="5.6" fill="#fff"/><circle cx="40.5" cy="63.5" r="3.4" fill="#1a1208"/><circle cx="60.5" cy="63.5" r="3.4" fill="#1a1208"/>`;
  return `<svg viewBox="0 0 100 110" class="stumpy" aria-hidden="true"><defs>
<linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${col}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
<radialGradient id="${id}t" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#ffeec8"/><stop offset="1" stop-color="#e9c48a"/></radialGradient></defs>
<ellipse cx="50" cy="104" rx="42" ry="5" fill="#000" opacity=".18"/>
<path d="M22 42 L19 90 C15 98 8 101 3 103 C14 104 24 103 31 100 C38 98 44 101 50 104 C56 101 62 98 69 100 C76 103 86 104 97 103 C92 101 85 98 81 90 L78 42Z" fill="url(#${id}b)"/>
<path d="M28 50 C27 64 28 78 26 92 M72 52 C73 66 72 80 74 92 M34 88 C34 82 35 78 34 72" stroke="${dark}" stroke-width="2.2" fill="none" opacity=".45" stroke-linecap="round"/>
<ellipse cx="50" cy="42" rx="28" ry="9.5" fill="url(#${id}t)" stroke="${dark}" stroke-width="2"/>
<ellipse cx="50" cy="42" rx="19" ry="6" fill="none" stroke="#c99a5b" stroke-width="1.6"/><ellipse cx="50" cy="42" rx="10" ry="3.2" fill="none" stroke="#c99a5b" stroke-width="1.6"/><circle cx="50" cy="42" r="1.6" fill="#c99a5b"/>
<g class="face">${eyes}<ellipse cx="32" cy="72" rx="5" ry="3" fill="#ff6f91" opacity=".45"/><ellipse cx="68" cy="72" rx="5" ry="3" fill="#ff6f91" opacity=".45"/>${mouth}</g>
<g class="top">${TOP[look.t] ?? ""}</g></svg>`;
}

export function logoMark() {
  return stumpy({ c: 6, t: 0 }, "happy");
}
