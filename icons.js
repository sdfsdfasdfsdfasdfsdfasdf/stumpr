// Stumpr's own pixel icons, drawn on a 12×12 grid, in place of emoji so they look the same everywhere.
// Each letter is a colour; "." is see-through. ico("fire") gives an inline SVG that sizes with the text.

const PAL = {
  k: "#1a1024", w: "#fff6e6", c: "#f3e8d2", s: "#b8b0c8", S: "#6e6585",
  y: "#ffd23f", t: "#e9b65c", o: "#ff8a3d", r: "#ff5c5c", p: "#ff6fae", P: "#c23a7a",
  g: "#3ddc97", G: "#1f9e66", b: "#38b6ff", B: "#2a6fd6", v: "#9b6bff", n: "#a0643c", N: "#6b3f22",
};

const MAPS = {
  // a bullseye
  target: [
    "....kkkk....", "..kkrrrrkk..", ".krrwwwwrrk.", ".krwwrrwwrk.", "krwwrrrrwwrk", "krwrrwwrrwrk",
    "krwrrwwrrwrk", "krwwrrrrwwrk", ".krwwrrwwrk.", ".krrwwwwrrk.", "..kkrrrrkk..", "....kkkk....",
  ],
  // a notepad
  notes: [
    "..y..y..y...", ".kykkykkykk.", ".kwwwwwwwwk.", ".kwSSSSSSwk.", ".kwwwwwwwwk.", ".kwSSSSSwwk.",
    ".kwwwwwwwwk.", ".kwSSSSSSwk.", ".kwwwwwwwwk.", ".kwSSSwwwwk.", ".kwwwwwwwwk.", ".kkkkkkkkkk.",
  ],
  // a die: the rules get rolled
  dice: [
    ".kkkkkkkkkk.", "kwwwwwwwwwwk", "kwppwwwwppwk", "kwppwwwwppwk", "kwwwwwwwwwwk", "kwwwwppwwwwk",
    "kwwwwppwwwwk", "kwwwwwwwwwwk", "kwppwwwwppwk", "kwppwwwwppwk", "kwwwwwwwwwwk", ".kkkkkkkkkk.",
  ],
  trophy: [
    "..kkkkkkkk..", "kkkwyyyyykkk", "k.kwyyyyyk.k", "k.kwyyyyyk.k", ".kkwyyyyykk.", "...kyyyyk...",
    "....kyyk....", "....kyyk....", "...kkyykk...", "..kyyyyyyk..", "..knnnnnnk..", "..kkkkkkkk..",
  ],
  robot: [
    ".....kk.....", ".....yy.....", ".....kk.....", ".kkkkkkkkkk.", ".kssssssssk.", "kksbbssbbskk",
    "kksbbssbbskk", ".kssssssssk.", ".kssrrrrssk.", ".kssssssssk.", ".kkkkkkkkkk.", "............",
  ],
  puzzle: [
    "....kkkk....", "...kggggk...", ".kkkggggkkk.", ".kwgggggggk.", ".kggggggggkk", ".kgggggggggk",
    ".kgggggggggk", ".kggggggggkk", ".kggggggggk.", ".kggggggggk.", ".kGGGGGGGGk.", ".kkkkkkkkkk.",
  ],
  balloon: [
    "....kkkk....", "..kkppppkk..", ".kpwwpppppk.", ".kpwppppppk.", ".kppppppppk.", ".kppppppPpk.",
    "..kppppPpk..", "...kppppk...", "....kPPk....", ".....kk.....", "......k.....", ".....k......",
  ],
  search: [
    "..kkkk......", ".kwwbbk.....", "kwbbbbbk....", "kbbbbbbk....", "kbbbbbbk....", ".kbbbbk.....",
    "..kkkkNN....", ".....NNNN...", "......NNNN..", ".......NNNN.", "........NNN.", "............",
  ],
  palette: [
    "...kkkkkk...", ".kkttttttkk.", "kttrrttbbttk", "kttrrttbbttk", "kttttttkkkk.", "kggttk......",
    "kggttk......", "kttttttkkk..", "ktyyttvvttk.", ".kyytttvvtk.", "..kkttttkk..", "....kkkk....",
  ],
  lock: [
    "............", "...kkkkkk...", "..kssssssk..", "..ks....sk..", "..ks....sk..", ".kkkkkkkkkk.",
    ".kyyyyyyyyk.", ".kyyykkyyyk.", ".kyyykkyyyk.", ".kyyyykyyyk.", ".kyyyyyyyyk.", ".kkkkkkkkkk.",
  ],
  fire: [
    "......r.....", ".....rr.....", ".....ror....", "....rorr..r.", "...rroorrrr.", "..rrooyoorr.",
    ".rrooyyyoorr", ".rroyyyyyorr", ".rroyywyyorr", "..rroyyyorr.", "...rrooorr..", ".....rrrr...",
  ],
  brain: [
    "...kkkkkk...", ".kkppppppkk.", "kpwpPpppPppk", "kppPpppPpppk", "kpppPPppPppk", "kpPppppPpPpk",
    "kppPpPpppppk", "kpppppPpPppk", ".kpppppppPk.", "..kkkpppkk..", "....kppk....", "....kkkk....",
  ],
  crown: [
    "............", "............", "k....kk....k", "kk..kyyk..kk", "kyk.kyyk.kyk", "kyykyyyykyyk",
    "kyyyyyyyyyyk", "kyybyyyybyyk", "kyyyyyyyyyyk", "kkkkkkkkkkkk", "............", "............",
  ],
  bee: [
    "............", "...ww..ww...", "..wwww.www..", "...www.ww...", "..kkkkkkkk..", ".kyykyykyyk.",
    "kyyykyykyykk", ".kyykyykyyk.", "..kkkkkkkk..", "............", "............", "............",
  ],
  burst: [
    "....o..o....", ".o..oo.oo.o.", "..oooyyoooo.", ".ooyyyyyyoo.", "ooyyywwyyyoo", ".oyywwwwyyo.",
    ".oyywwwwyyo.", "ooyyywwyyyoo", ".ooyyyyyyoo.", "..oooyyoooo.", ".o.oo.oo..o.", "....o..o....",
  ],
  one: [
    ".kkkkkkkkkk.", "kbbbbbbbbbbk", "kbbbbwwbbbbk", "kbbbwwwbbbbk", "kbbwbwwbbbbk", "kbbbbwwbbbbk",
    "kbbbbwwbbbbk", "kbbbbwwbbbbk", "kbbbbwwbbbbk", "kbbbwwwwbbbk", "kbbbbbbbbbbk", ".kkkkkkkkkk.",
  ],
  puff: [
    "............", "............", "....ssss....", "..sscccss...", ".sccccccss..", "sccccccccss.",
    "scccccccccs.", ".sccccccsss.", "..ssss.ss...", "............", "............", "............",
  ],
  moon: [
    "....kkkk....", "..kkttttk...", ".kttttk.....", ".ktttk......", "kttttk......", "kttttk......",
    "kttttk......", "kttttk......", ".ktttk......", ".kttttk.....", "..kkttttk...", "....kkkk....",
  ],
  thumb: [
    ".....kk.....", "....ktk.....", "....ktk.....", "...kttk.....", "kk.kttkkkkk.", "kbkttttttttk",
    "kbktttttkkk.", "kbkttttttttk", "kbktttttkkk.", "kbkttttttttk", "kk.kkkkkkkk.", "............",
  ],
  check: [
    ".kkkkkkkkkk.", "kggggggggggk", "kggggggggwgk", "kgggggggwwgk", "kggggggwwggk", "kgwgggwwgggk",
    "kgwwgwwggggk", "kggwwwgggggk", "kgggwggggggk", "kggggggggggk", "kggggggggggk", ".kkkkkkkkkk.",
  ],
  sheep: [
    "............", "..ww.ww.....", ".wwwwwwww...", "wwwwwwwwwkk.", "wwwwwwwwkkkk", "wwwwwwwwkwkk",
    ".wwwwwwwkkk.", "..wwwwww....", "..k.k..k.k..", "..k.k..k.k..", "............", "............",
  ],
  wolf: [
    "k..........k", "kk........kk", "ksk......ksk", "ksskkkkkkssk", "kssssssssssk", "kswksssskwsk",
    "kssssssssssk", ".ksssccsssk.", "..ksckkcsk..", "...ksccsk...", "....kkkk....", "............",
  ],
  keys: [
    "............", "............", "kkkkkkkkkkkk", "kSSSSSSSSSSk", "kSwSwSwSwSSk", "kSSSSSSSSSSk",
    "kSwSwSwSwSwk", "kSSSSSSSSSSk", "kSSwwwwwwSSk", "kSSSSSSSSSSk", "kkkkkkkkkkkk", "............",
  ],
  bolt: [
    "......kkkk..", ".....kyyk...", "....kyyk....", "...kyyk.....", "..kyyyykkk..", "..kkkyyyyk..",
    "....kyyk....", "...kyyk.....", "..kyyk......", ".kyk........", ".kk.........", "............",
  ],
  people: [
    "............", "..kk....kk..", ".kcck..kcck.", ".kcck..kcck.", "..kk....kk..", ".kvvk..kbbk.",
    "kvvvvkkbbbbk", "kvvvvkkbbbbk", "kvvvvkkbbbbk", "kkkkkkkkkkkk", "............", "............",
  ],
  question: [
    "..kkkkkkk...", ".kyyyyyyyk..", ".kyykkkyyk..", ".kkk..kyyk..", ".....kyyk...", "....kyyk....",
    "....kyyk....", "....kkkk....", "............", "....kkkk....", "....kyyk....", "....kkkk....",
  ],
  // two flags for teams
  flag: [
    ".kkkkkkk....", ".kwrrrrrk...", ".krrrrrrrk..", ".krrrrrrrrk.", ".krrrrrrrk..", ".krrrrrk....",
    ".kkkkkk.....", ".kN.........", ".kN.........", ".kN.........", ".kN.........", ".kk.........",
  ],
  shuffle: [
    "........y...", "yyyy....yy..", "....y.yyyyy.", ".....y...yy.", "......y.y...", ".......y....",
    "......y.y...", ".....y...yy.", "....y.yyyyy.", "yyyy....yy..", "........y...", "............",
  ],
};

const cache = {};
function svg(name) {
  const rows = MAPS[name];
  if (!rows) return "";
  let rects = "";
  rows.forEach((row, y) => {
    // one rect per run of the same colour
    for (let x = 0; x < row.length;) {
      const ch = row[x];
      let n = 1;
      while (row[x + n] === ch) n++;
      if (ch !== ".") rects += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${PAL[ch]}"/>`;
      x += n;
    }
  });
  return `<svg class="ico ico-${name}" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

export const ico = (name) => (cache[name] ??= svg(name));
export const ICON_NAMES = Object.keys(MAPS);
