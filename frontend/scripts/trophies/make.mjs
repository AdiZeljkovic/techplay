/* Achievement art, all 66. One drawing per achievement, written out as a square SVG tile:
     public/trophies/<slug>.svg
   The tile is a chiselled metal frame in the grade's metal (it gains plates, a crest and a gem as the grade rises),
   a field in the category's colour with rays, and the drawing as enamel: every part carries a lit and a shaded edge,
   a dark keyline and a cast shadow. <slug> is the file name production already uses in icon_path.
   The grade comes from the real points in points.json (read from GET /users/{name}/achievements):
   up to 75 bronze, up to 250 silver, up to 500 gold, above that platinum.
   Run: node scripts/trophies/make.mjs */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "..", "public", "trophies");
const POINTS = JSON.parse(readFileSync(join(HERE, "points.json"), "utf8").replace(/^\uFEFF/, ""));

const INK = "#120E18";
const METAL = {
  bronze: { hi: "#F2BE90", mid: "#C8793F", lo: "#8A4A1F", dk: "#4A250E" },
  silver: { hi: "#FAFBFD", mid: "#BCC4D2", lo: "#7B8496", dk: "#3E4554" },
  gold: { hi: "#FFEDAE", mid: "#F0B429", lo: "#B0760A", dk: "#5E3E03" },
  platinum: { hi: "#FFFFFF", mid: "#C4E9F7", lo: "#6FAFCC", dk: "#28586F" },
};
const FIELD = { Account: "#0F4F4A", Activity: "#6B2E0F", Collection: "#183B73", Community: "#432A7A", Forum: "#2A2F78", Platform: "#1D5230", Progression: "#2B3348", Reviews: "#6E1226", Shop: "#5E2A1C", Social: "#12506B" };
const grade = (points) => points <= 75 ? "bronze" : points <= 250 ? "silver" : points <= 500 ? "gold" : "platinum";
const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
const C = {
  ink: INK, w: "#F5EEE2", crm: "#EBD9B8", yel: "#F4BC3A", gry: "#CDD0DA", sky: "#9CCBFA",
  red: "#D4183D", blu: "#2F7FE6", grn: "#2DA868", pur: "#8460E8", org: "#EC7F22", tan: "#D9A066", gry2: "#8990A3", yel2: "#C98A1B", dsc: "#5865F2",
  red2: "#8F0F2B", blu2: "#1C4FA8", grn2: "#1B7447", pur2: "#5638B4", brn: "#8A522A", brn2: "#54301A", gry3: "#4A4F63", gap: INK,
};

const n = (v) => +(+v).toFixed(2);
const tf = (t) => t ? ` transform="${t}"` : "";
const R = (x, y, w, h, r = 0, t = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${n(r)}"` : ""}${tf(t)}`;
const O = (cx, cy, r, t = "") => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"${tf(t)}`;
const E = (cx, cy, rx, ry, t = "") => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}"${tf(t)}`;
const D = (d, t = "") => `<path d="${d}"${tf(t)}`;
const star = (cx, cy, r1, r2, k = 5) => D(Array.from({ length: k * 2 }, (_, i) => { const a = (Math.PI / k) * i - Math.PI / 2, r = i % 2 ? r2 : r1; return `${i ? "L" : "M"}${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`; }).join("") + "Z");
const heart = (cx, cy, s) => D(`M${n(cx)} ${n(cy + s)}C${n(cx - s * 1.9)} ${n(cy - s * .2)} ${n(cx - s)} ${n(cy - s * 1.35)} ${n(cx)} ${n(cy - s * .5)}C${n(cx + s)} ${n(cy - s * 1.35)} ${n(cx + s * 1.9)} ${n(cy - s * .2)} ${n(cx)} ${n(cy + s)}Z`);
const cup = (cx, by, k, col = "yel", dark = "yel2") => [
  [D(`M${n(cx - 15 * k)} ${n(by - 36 * k)}h${n(30 * k)}v${n(10 * k)}a${n(15 * k)} ${n(15 * k)} 0 0 1 ${n(-30 * k)} 0z`), col],
  [D(`M${n(cx - 15 * k)} ${n(by - 32 * k)}h${n(-7 * k)}v${n(4 * k)}a${n(9 * k)} ${n(9 * k)} 0 0 0 ${n(8 * k)} ${n(9 * k)}`), col, 3.4 * k],
  [D(`M${n(cx + 15 * k)} ${n(by - 32 * k)}h${n(7 * k)}v${n(4 * k)}a${n(9 * k)} ${n(9 * k)} 0 0 1 ${n(-8 * k)} ${n(9 * k)}`), col, 3.4 * k],
  [R(cx - 3 * k, by - 12 * k, 6 * k, 8 * k), dark],
  [R(cx - 11 * k, by - 5 * k, 22 * k, 5 * k, 1.5 * k), col],
];
const sword = () => [[D("M60 6l10 15v51h-20v-51z"), "gry"], [D("M60 6l10 15v51h-10z"), "gry2"], [R(34, 72, 52, 10, 5), "yel"], [R(54, 82, 12, 18, 2), "brn"], [O(60, 105, 7), "yel"]];
const arrow = (col, lo) => [[D("M60 10L100 54H80V104H40V54H20Z"), col], [R(40, 94, 40, 10), lo]];
const one = (x) => [[R(x, 60, 8, 30, 2), "w"], [D(`M${x} 60h-1l-7 7v7l8-7z`), "w"]];
const two = (x) => [[D(`M${x} 69.500a9 9.500 0 0 1 18 0c0 4-2 7-5 10l-4 3.500h9v7h-18v-6.500l10-9.500c1-1 1.500-2 1.500-4a2.500 2.500 0 0 0-5 0z`), "w"]];
const five = (x) => [[D(`M${x} 60h17v7h-10v4.500h2a9.250 9.250 0 0 1 0 18.500h-9v-7h9a2.250 2.250 0 0 0 0-4.500h-9z`), "w"]];
const zero = (x, col) => [[R(x, 60, 18, 30, 9), "w"], [R(x + 6, 66.5, 6, 17, 3), col]];
const pin = (t) => ({ t, s: [[D("M0-30c5 0 7 4 7 9c0 5-3 8-3 12c0 5 6 10 6 20c0 8-3 14-5 14h-10c-2 0-5-6-5-14c0-10 6-15 6-20c0-4-3-7-3-12c0-5 2-9 7-9z"), "w"], [R(-5.5, -12, 11, 5), "red"]] });
const laurel = (cx, cy, r, k, col) => [-1, 1].flatMap((s) => Array.from({ length: k }, (_, i) => { const f = 22 + i * (128 / (k - 1)), a = f * Math.PI / 180, x = cx + s * r * Math.sin(a), y = cy + r * Math.cos(a); return [E(x, y, 6.5, 12.5, `rotate(${n(s * (62 - f))} ${n(x)} ${n(y)})`), col]; }));

const pawn = (cx, by, k, col, dark) => [
  [D(`M${n(cx - 17 * k)} ${n(by)}C${n(cx - 17 * k)} ${n(by - 24 * k)} ${n(cx - 9 * k)} ${n(by - 30 * k)} ${n(cx)} ${n(by - 30 * k)}C${n(cx + 9 * k)} ${n(by - 30 * k)} ${n(cx + 17 * k)} ${n(by - 24 * k)} ${n(cx + 17 * k)} ${n(by)}Z`), col],
  [R(cx - 19 * k, by - 5 * k, 38 * k, 7 * k, 3 * k), dark],
  [O(cx, by - 40 * k, 11.5 * k), col],
];
/* [shape, colour] or [shape, colour, line width]; { t, s } is a group with a transform. "gap" is the tile showing through. */
const ART = {
  /* Account */
  "early-adopter": [
    [D("M34 36l3-25l22 15z"), "brn"], [D("M86 36l-3-25l-22 15z"), "brn"],
    [O(60, 52, 31), "tan"],
    [O(46.5, 52, 15), "ink"], [O(73.5, 52, 15), "ink"], [O(46.5, 52, 12), "red"], [O(73.5, 52, 12), "red"], [O(46.5, 52, 8.6), "w"], [O(73.5, 52, 8.6), "w"], [O(47.5, 53, 4.4), "ink"], [O(74.5, 53, 4.4), "ink"],
    [D("M55 65h10l-5 9z"), "ink"],
    [D("M18 80l14-13l14 13l14-13l14 13l14-13l14 13c0 17-17 29-42 29s-42-12-42-29z"), "crm"],
  ],
  "verified-gamer": [
    [R(12, 26, 92, 66, 9), "w"], [D("M16 30h84l-42 35z"), "gry"],
    [O(88, 84, 22), "gap"], [O(88, 84, 17), "grn"], [D("M80 84l6 6l11-12"), "w", 5.5],
  ],
  /* Activity */
  "consistent": [
    [R(16, 24, 88, 82, 11), "w"], [D("M27 24h66a11 11 0 0 1 11 11v13h-88v-13a11 11 0 0 1 11-11z"), "red"],
    [R(34, 14, 9, 20, 4.5), "gry"], [R(77, 14, 9, 20, 4.5), "gry"],
    [D("M40 76l13 13l27-28"), "grn", 9],
  ],
  "dedicated": [
    [R(26, 32, 84, 78, 11), "gry2"], [R(14, 22, 84, 78, 11), "w"], [D("M25 22h62a11 11 0 0 1 11 11v12h-84v-12a11 11 0 0 1 11-11z"), "blu"],
    [R(31, 12, 9, 20, 4.5), "gry"], [R(72, 12, 9, 20, 4.5), "gry"],
    [star(56, 73, 21, 9), "yel"],
  ],
  "warming-up": [
    [R(55.5, 60, 9, 48, 3), "tan"],
    [D("M60 6C77 27 86 38 86 52a26 26 0 0 1-52 0C34 40 47 30 60 6z"), "org"],
    [D("M60 30C70 42 74 48 74 57a14 14 0 0 1-28 0C46 50 52 44 60 30z"), "yel"],
    [E(60, 64, 7, 9), "red2"],
  ],
  "one-week-strong": [{ t: "rotate(-20 60 60)", s: [
    [R(28, 54, 64, 12, 3), "gry"],
    [R(20, 30, 17, 60, 6), "red"], [R(7, 41, 13, 38, 5), "red2"], [R(83, 30, 17, 60, 6), "red"], [R(100, 41, 13, 38, 5), "red2"],
  ] }],
  "iron-habit": [
    [D("M12 32h70l28 9c-6 11-17 17-34 17h-34c-15 0-26-9-30-26z"), "gry2"], [R(12, 32, 70, 7), "gry"],
    [R(44, 58, 30, 16), "gry3"], [D("M32 74h54l12 28h-78z"), "gry2"],
    [star(96, 18, 11, 4.2, 4), "yel"], [star(78, 12, 6, 2.4, 4), "yel"],
  ],
  "unbreakable": [
    [D("M34 24h52l22 28l-48 58l-48-58z"), "blu2"], [D("M34 24h52l-7 28h-38z"), "sky"],
    [D("M34 24l7 28h-29z"), "blu"], [D("M86 24l-7 28h29z"), "blu"], [D("M41 52h38l-19 58z"), "blu"],
  ],
  /* Collection */
  "first-blood": [{ t: "translate(-9 0)", s: sword() }, [D("M90 30c8 11 11 16 11 22a11 11 0 0 1-22 0c0-6 3-11 11-22z"), "red"]],
  "ten-down": [
    pin("translate(84 42) rotate(24) scale(.92)"), pin("translate(84 90) rotate(74) scale(.92)"),
    [O(40, 76, 31), "gap"], [O(40, 76, 27), "blu"], [O(31, 66, 4), "ink"], [O(44, 62, 4), "ink"], [O(44, 75, 4), "ink"],
  ],
  "backlog-slayer": [{ t: "rotate(-40 60 62)", s: sword() }, { t: "rotate(40 60 62)", s: sword() }],
  "backlog-conqueror": [
    [D("M12 104l46-70l50 70z"), "blu"], [D("M58 34l50 70h-32z"), "blu2"],
    [D("M58 34l13.600 19l-7.600 -4.500l-6 8.500l-6-7.500l-7.300 3.500z"), "w"],
    [R(56.5, 10, 3.5, 26), "gry"], [D("M60 10h22l-7 7.500l7 7.500h-22z"), "red"],
  ],
  "game-hunter": [
    [D("M30 20h60a6 6 0 0 1 6 6v54h-8v20h-56v-20h-8v-54a6 6 0 0 1 6-6z"), "red"], [R(32, 80, 56, 20), "red2"],
    [R(36, 30, 48, 38, 5), "w"], [R(56, 37, 8, 24, 2), "red"], [R(48, 45, 24, 8, 2), "red"],
    [R(41, 87, 6, 9, 1), "gry"], [R(53, 87, 6, 9, 1), "gry"], [R(65, 87, 6, 9, 1), "gry"], [R(77, 87, 6, 9, 1), "gry"],
  ],
  "growing-library": [
    [R(57, 34, 6, 28, 3), "grn2"], [D("M60 46C46 46 36 38 34 24C48 24 58 32 60 46Z"), "grn"], [D("M60 38C60 24 70 16 86 16C86 30 76 38 60 38Z"), "grn"],
    [R(30, 58, 60, 44, 6), "blu"], [D("M36 58h8v44h-8a6 6 0 0 1-6-6v-32a6 6 0 0 1 6-6z"), "blu2"], [O(66, 80, 10), "w"], [O(66, 80, 3.5), "blu"],
  ],
  "dedicated-collector": [
    [R(28, 26, 21, 40, 3), "red"], [R(32, 31, 13, 10, 1.5), "w"], [R(50, 16, 21, 50, 3), "yel"], [R(54, 21, 13, 10, 1.5), "w"], [R(72, 28, 21, 38, 3), "grn"], [R(76, 33, 13, 10, 1.5), "w"],
    [R(16, 56, 88, 50, 6), "tan"], [R(16, 56, 88, 12, 4), "brn"], [R(46, 78, 28, 15, 2.5), "crm"],
  ],
  "game-hoarder": [
    [R(46, 10, 44, 13, 3, "rotate(-12 68 16)"), "gry2"],
    [R(28, 27, 50, 13, 3), "pur"], [R(34, 30.5, 11, 6, 1.5), "w"], [R(36, 42, 56, 13, 3), "grn"], [R(42, 45.5, 11, 6, 1.5), "w"],
    [R(22, 57, 64, 13, 3), "red"], [R(28, 60.5, 11, 6, 1.5), "w"], [R(32, 72, 62, 13, 3), "yel"], [R(38, 75.5, 11, 6, 1.5), "w"],
    [R(24, 87, 72, 13, 3), "blu"], [R(30, 90.5, 11, 6, 1.5), "w"],
  ],
  "librarian": [
    [R(18, 14, 84, 92, 7), "brn"], [R(26, 22, 68, 76, 2), "brn2"],
    [R(30, 27, 9, 28, 1.5), "red"], [R(41, 32, 8, 23, 1.5), "yel"], [R(51, 26, 10, 29, 1.5), "blu"], [R(63, 31, 8, 24, 1.5), "grn"], [R(74, 30, 8, 25, 1.5, "rotate(13 78 55)"), "pur"],
    [R(26, 55, 68, 7), "brn"],
    [R(30, 68, 10, 30, 1.5), "grn"], [R(42, 66, 8, 32, 1.5), "pur"], [R(52, 72, 9, 26, 1.5), "red"], [R(63, 67, 10, 31, 1.5), "yel"], [R(75, 70, 9, 28, 1.5), "blu"],
  ],
  "finisher": [
    [R(24, 16, 7, 90, 3.5), "gry2"], [O(27.5, 15, 6.5), "yel"], [R(31, 24, 68, 48), "w"],
    ...[[1, 0], [3, 0], [0, 1], [2, 1], [1, 2], [3, 2]].map(([i, j]) => [R(31 + 17 * i, 24 + 16 * j, 17, 16), "gry3"]),
  ],
  "completionist": [
    [R(20, 16, 80, 94, 9), "brn"], [R(29, 28, 62, 74, 3), "w"], [R(42, 8, 36, 20, 6), "gry2"], [O(60, 15, 3.5), "gry3"],
    ...[44, 62, 80].flatMap((y) => [[D(`M36 ${y}l4.500 4.500l8.500-10`), "grn", 4.5], [R(56, y - 3, 28, 6, 3), "gry"]]),
  ],
  "master-of-games": [
    [D("M16 42l20 22l24-38l24 38l20-22l-8 52h-72z"), "yel"], [R(24, 84, 72, 14, 3), "yel2"],
    [O(16, 40, 6.5), "yel"], [O(60, 24, 6.5), "yel"], [O(104, 40, 6.5), "yel"],
    [O(60, 91, 4.5), "red"], [O(40, 91, 3.5), "blu"], [O(80, 91, 3.5), "blu"],
  ],
  "in-the-zone": [
    [D("M34 34h52c14 0 24 12 26 30c2 16-4 26-12 26c-8 0-12-8-18-16h-44c-6 8-10 16-18 16c-8 0-14-10-12-26c2-18 12-30 26-30z"), "pur"],
    [R(26, 52, 24, 8, 2), "w"], [R(34, 44, 8, 24, 2), "w"],
    [O(84, 46, 5.5), "yel"], [O(94, 56, 5.5), "red"], [O(74, 56, 5.5), "blu"], [O(84, 66, 5.5), "grn"],
  ],
  "juggler": [
    [O(20, 64, 11), "red"], [O(33, 34, 11), "yel"], [O(60, 20, 11), "grn"], [O(87, 34, 11), "blu"], [O(100, 64, 11), "pur"],
    [D("M20 64C22 30 40 14 60 14s38 16 40 50"), "w", 2.5],
    [R(8, 100, 26, 16, 4), "red2"], [E(38, 82, 5, 9, "rotate(24 38 82)"), "tan"], [D("M4 84h34v4a17 17 0 0 1-34 0z"), "tan"],
    [R(86, 100, 26, 16, 4), "red2"], [E(82, 82, 5, 9, "rotate(-24 82 82)"), "tan"], [D("M82 84h34v4a17 17 0 0 1-34 0z"), "tan"],
  ],
  "dreamer": [[D("M54.100 18A44 44 0 1 0 95.400 77A36 36 0 1 1 54.100 18Z"), "yel"], [O(38, 60, 5), "yel2"], [O(52, 84, 3.5), "yel2"], [O(30, 78, 2.5), "yel2"], [star(80, 42, 15, 6.4), "w"], [star(102, 22, 6, 2.4, 4), "w"], [star(60, 50, 5, 2, 4), "w"]],
  "window-shopper": [
    [R(18, 40, 84, 66, 8), "gry2"], [R(26, 52, 68, 46, 4), "sky"], [heart(60, 74, 13), "red"],
    ...Array.from({ length: 5 }, (_, i) => [D(`M${n(14 + 18.4 * i)} 16h18.400v22a9.200 9.200 0 0 1-18.400 0z`), i % 2 ? "w" : "red"]),
  ],
  /* Community */
  "beloved": [[heart(52, 64, 37), "red"], [heart(96, 26, 10), "yel"], [heart(104, 54, 6), "yel"]],
  "rising-star": [[R(37, 90, 9, 14, 4.5), "pur"], [R(55.5, 84, 9, 24, 4.5), "pur"], [R(74, 90, 9, 14, 4.5), "pur"], [star(60, 46, 40, 17), "yel"]],
  "recognized": [
    [D("M42 66l-12 44l17-9l11 13l8-42z"), "blu2"], [D("M78 66l12 44l-17-9l-11 13l-8-42z"), "blu2"],
    [star(60, 48, 40, 33, 12), "blu"], [O(60, 48, 25), "w"], [star(60, 48, 15, 6.4), "yel"],
  ],
  "local-legend": [
    [E(60, 106, 18, 5), "gry3"],
    [D("M60 106C40 80 26 64 26 44a34 34 0 0 1 68 0C94 64 80 80 60 106z"), "red"], [O(60, 44, 21), "w"], [star(60, 44, 14, 6), "yel"],
  ],
  "hall-of-fame": [
    [D("M60 10l50 30h-100z"), "crm"], [star(60, 28, 7.5, 3.2), "yel"], [R(12, 42, 96, 8), "gry"],
    ...[20, 43, 67, 90].map((x) => [R(x, 52, 10, 40, 2), "crm"]),
    [R(12, 94, 96, 8, 2), "gry"], [R(6, 102, 108, 8, 2), "gry2"],
  ],
  "problem-solver": [
    [D("M60 4v9"), "yel", 4.5], [D("M20 22l7 7"), "yel", 4.5], [D("M100 22l-7 7"), "yel", 4.5],
    [D("M60 20a30 30 0 0 1 18 54c-3 3-4 6-4 10h-28c0-4-1-7-4-10a30 30 0 0 1 18-54z"), "yel"],
    [D("M51 64l9-11l9 11"), "yel2", 4.5],
    [R(46, 86, 28, 8, 3), "gry2"], [R(48, 96, 24, 7, 3), "gry2"], [R(54, 105, 12, 5, 2.5), "gry3"],
  ],
  "solution-machine": [
    ...Array.from({ length: 8 }, (_, i) => [R(51, 8, 18, 22, 4, `rotate(${i * 45} 60 60)`), "gry2"]),
    [O(60, 60, 38), "gry2"], [O(60, 60, 25), "grn"], [D("M48 60l9 9l16-18"), "w", 6.5],
  ],
  "community-pillar": [
    [R(20, 14, 80, 13, 4), "gry"], [R(29, 27, 62, 8, 2), "gry2"],
    [R(35, 35, 50, 54), "crm"], [R(45, 40, 5, 44, 2.5), "gry"], [R(57.5, 40, 5, 44, 2.5), "gry"], [R(70, 40, 5, 44, 2.5), "gry"],
    [R(29, 89, 62, 8, 2), "gry2"], [R(20, 97, 80, 13, 4), "gry"],
  ],
  /* Forum */
  "essayist": [
    [D("M84 80C50 72 22 46 20 10C52 14 80 40 84 80Z"), "w"], [D("M84 80L36 28"), "gry2", 3],
    [R(64, 70, 28, 12, 3), "blu"], [R(56, 78, 44, 32, 7), "blu2"],
  ],
  "first-steps": [
    { t: "rotate(-12 40 70)", s: [[R(26, 46, 28, 44, 14), "blu"], [R(30, 94, 20, 14, 7), "blu"]] },
    { t: "rotate(12 80 44)", s: [[R(66, 12, 28, 44, 14), "sky"], [R(70, 60, 20, 14, 7), "sky"]] },
  ],
  "active-voice": [
    [R(34, 66, 13, 30, 4, "rotate(-14 40 70)"), "gry2"],
    [D("M28 44l52-26v68l-52-26z"), "red"], [R(12, 44, 18, 26, 5), "red2"], [R(78, 12, 9, 80, 4.5), "w"],
    [D("M96 40q8 12 0 24"), "yel", 5], [D("M104 30q14 22 0 44"), "yel", 5],
  ],
  "prolific-poster": [
    [D("M34 90c10 12 18-8 28 2s18 8 28-2"), "gry2", 5],
    { t: "rotate(45 60 60)", s: [[R(50, 14, 20, 66), "yel"], [R(50, 8, 20, 10), "gry"], [R(50, -2, 20, 12, 4), "red"], [D("M50 80h20l-10 18z"), "tan"], [D("M56 91h8l-4 7z"), "gry3"]] },
  ],
  "forum-legend": [
    [R(14, 46, 92, 50, 15), "pur"], [D("M32 92l-5 20l24-20z"), "pur"],
    [O(42, 71, 5.5), "w"], [O(60, 71, 5.5), "w"], [O(78, 71, 5.5), "w"],
    [D("M36 20l12 13l12-20l12 20l12-13l-4 26h-40z"), "yel"],
  ],
  "elite-member": [
    [D("M60 8l44 15v31c0 28-19 45-44 56c-25-11-44-28-44-56v-31z"), "blu"], [D("M60 8l44 15v31c0 28-19 45-44 56z"), "blu2"],
    [star(60, 54, 23, 9.8), "yel"],
  ],
  "conversation-starter": [
    [R(44, 12, 64, 46, 13), "yel"], [D("M90 54l8 18l-24-18z"), "yel"],
    [R(6, 38, 78, 58, 18), "gap"], [R(10, 42, 70, 50, 14), "blu"], [D("M26 88l-6 22l26-22z"), "blu"],
    [O(30, 67, 5), "w"], [O(45, 67, 5), "w"], [O(60, 67, 5), "w"],
  ],
  "discussion-leader": [
    [R(53, 2, 14, 12, 4), "gry2"], [O(60, 62, 48), "blu"], [O(60, 62, 38), "w"],
    { t: "rotate(35 60 62)", s: [[D("M60 30l12 32h-24z"), "red"], [D("M60 94l12-32h-24z"), "gry2"]] },
    [O(60, 62, 5), "ink"],
  ],
  "agenda-setter": [
    { t: "rotate(-5 60 66)", s: [[R(20, 24, 80, 86, 6), "crm"], [R(32, 54, 56, 7, 3.5), "gry2"], [R(32, 69, 56, 7, 3.5), "gry2"], [R(32, 84, 36, 7, 3.5), "gry2"]] },
    [O(60, 26, 13), "red"], [O(55.5, 21.5, 4), "w"],
  ],
  /* Platform */
  "platform-pioneer": [{ t: "rotate(35 60 60)", s: [
    [D("M49 92h22l-11 26z"), "org"], [D("M54.500 92h11l-5.500 14z"), "yel"],
    [D("M40 64l-17 28h21z"), "red"], [D("M80 64l17 28h-21z"), "red"],
    [D("M60 4c16 14 22 34 22 54v34h-44v-34c0-20 6-40 22-54z"), "w"], [D("M60 4c8 7 13 15 17 24h-34c4-9 9-17 17-24z"), "red"],
    [O(60, 54, 13), "gry2"], [O(60, 54, 9.5), "blu"],
  ] }],
  "cross-platform-gamer": [
    [R(46, 46, 28, 28), "gry"],
    [D("M46 46v-26a6 6 0 0 1 6-6h16a6 6 0 0 1 6 6v26z"), "blu"], [D("M74 46h26a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6h-26z"), "red"],
    [D("M46 74v26a6 6 0 0 0 6 6h16a6 6 0 0 0 6-6v-26z"), "grn"], [D("M46 46h-26a6 6 0 0 0-6 6v16a6 6 0 0 0 6 6h26z"), "yel"],
    [D("M60 21l8 11h-16z"), "w"], [D("M99 60l-11 8v-16z"), "w"], [D("M60 99l8-11h-16z"), "w"], [D("M21 60l11 8v-16z"), "w"],
    [O(60, 60, 7), "gry2"],
  ],
  "plugged-in": [
    [R(43, 10, 10, 30, 3), "gry"], [R(67, 10, 10, 30, 3), "gry"],
    [D("M44 78h32v10a10 10 0 0 1-10 10h-12a10 10 0 0 1-10-10z"), "yel2"], [R(52, 96, 16, 14, 3), "gry3"],
    [R(30, 34, 60, 48, 12), "yel"], [D("M65 42L49 61h10l-4 14l16-19h-10z"), "ink"],
  ],
  "discord-native": [
    [D("M22 68v-10a38 38 0 0 1 76 0v10"), "dsc", 9],
    [R(10, 58, 24, 38, 10), "dsc"], [R(86, 58, 24, 38, 10), "dsc"],
    [D("M22 96v2a12 12 0 0 0 12 12h18"), "gry", 5], [R(50, 103, 20, 13, 6.5), "w"],
  ],
  "gamer-tag": [{ t: "rotate(-12 60 60)", s: [
    [D("M42 8h36l16 18v76a8 8 0 0 1-8 8h-52a8 8 0 0 1-8-8v-76z"), "grn"], [O(60, 27, 7), "gap"],
    [D("M52 50v42"), "w", 5.5], [D("M68 50v42"), "w", 5.5], [D("M41 63h38"), "w", 5.5], [D("M41 80h38"), "w", 5.5],
  ] }],
  "multi-platform": [
    [R(34, 26, 52, 74, 8, "rotate(-22 60 104)"), "blu"], [R(34, 26, 52, 74, 8, "rotate(22 60 104)"), "grn"],
    [R(30, 18, 60, 86, 11), "gap"], [R(34, 22, 52, 78, 8), "red"],
    [O(60, 47, 11), "w"], [R(44, 68, 32, 6.5, 3.2), "w"], [R(49, 81, 22, 6.5, 3.2), "w"],
  ],
  "battlestation": [
    [R(53, 72, 14, 14), "gry2"], [R(38, 84, 44, 7, 3.5), "gry2"],
    [R(14, 12, 92, 62, 9), "gry"], [R(22, 20, 76, 46, 3), "blu2"],
    [R(30, 28, 26, 5.5, 2.7), "w"], [R(30, 40, 42, 5.5, 2.7), "sky"], [R(30, 52, 18, 5.5, 2.7), "w"],
    [R(22, 98, 76, 12, 4), "gry"],
  ],
  /* Progression */
  "shelf-starter": [
    [D("M22 94h16l-16 16z"), "gry3"], [D("M98 94h-16l16 16z"), "gry3"], [R(10, 84, 100, 10, 3), "brn"],
    ...cup(60, 84, 1.7),
  ],
  "serious-shelf": [
    [R(10, 50, 100, 8, 3), "brn"], [R(10, 102, 100, 8, 3), "brn"],
    ...cup(32, 50, .9), ...cup(60, 50, 1.12, "gry", "gry2"), ...cup(88, 50, .9, "org", "brn"),
    ...cup(32, 102, 1.08, "gry", "gry2"), ...cup(61, 102, .86, "org", "brn"), ...cup(88, 102, 1.08),
  ],
  "the-vault": [
    [O(60, 60, 50), "gry2"], [O(60, 60, 41), "gry"],
    ...Array.from({ length: 8 }, (_, i) => [O(60 + 45.5 * Math.cos(i * Math.PI / 4), 60 + 45.5 * Math.sin(i * Math.PI / 4), 2.6), "gry3"]),
    ...[0, 60, 120].map((a) => [R(57, 32, 6, 56, 3, `rotate(${a} 60 60)`), "gry3"]),
    ...Array.from({ length: 6 }, (_, i) => [O(60 + 28 * Math.cos(i * Math.PI / 3 + Math.PI / 2), 60 + 28 * Math.sin(i * Math.PI / 3 + Math.PI / 2), 5.5), "gry3"]),
    [O(60, 60, 15), "gry3"], [O(60, 60, 7), "yel"],
  ],
  "museum-curator": [
    ...cup(60, 84, 1.25),
    [D("M28 84v-34a32 32 0 0 1 64 0v34"), "sky", 5], [O(60, 15, 5), "sky"],
    [R(30, 84, 60, 8, 2), "gry"], [R(22, 92, 76, 16, 4), "gry2"],
  ],
  "level-5": [...arrow("grn", "grn2"), ...five(51.5)],
  "level-10": [...arrow("blu", "blu2"), ...one(47), ...zero(60, "blu")],
  "level-25": [...arrow("pur", "pur2"), ...two(41), ...five(62)],
  "level-50": [...arrow("red", "red2"), ...five(41), ...zero(62, "red")],
  /* Reviews */
  "first-opinion": [
    [D("M30 16h60a14 14 0 0 1 14 14v36a14 14 0 0 1-14 14h-34l-22 22v-22h-4a14 14 0 0 1-14-14v-36a14 14 0 0 1 14-14z"), "blu"],
    [star(60, 48, 22, 9.4), "yel"],
  ],
  "critic": [
    [D("M80 80l24 24"), "brn", 13], [O(50, 50, 40), "gry"], [O(50, 50, 30), "blu2"], [star(50, 50, 18, 7.6), "yel"],
  ],
  "voice-of-the-people": [{ t: "rotate(22 60 60)", s: [
    [D("M47 62h26l-5 48h-16z"), "gry2"], [R(43, 54, 34, 9, 3), "red"],
    [O(60, 32, 25), "gry"], [D("M38 26h44"), "gry2", 3.5], [D("M36 36h48"), "gry2", 3.5], [D("M41 46h38"), "gry2", 3.5],
  ] }],
  /* Shop */
  "collector": [
    [R(22, 38, 76, 72, 8), "red"], [R(22, 38, 76, 12, 6), "red2"],
    [D("M44 46v-14a16 16 0 0 1 32 0v14"), "w", 5.5], [star(60, 80, 15, 6.4), "w"],
  ],
  "gear-collector": [
    [D("M40 14l-30 17l11 24l15-7v60h48v-60l15 7l11-24l-30-17c-4 8-12 12-20 12s-16-4-20-12z"), "red"],
    [star(60, 66, 13, 5.5), "w"],
  ],
  "legacy-supporter": [...laurel(60, 58, 42, 6, "grn"), [heart(60, 58, 21), "red"], [O(60, 104, 5), "yel"]],
  "techplay-patron": [
    [R(20, 52, 80, 56, 6), "red2"], [R(12, 38, 96, 18, 5), "red"], [R(51, 38, 18, 70), "yel"],
    [D("M60 38c-10-24-36-22-32-5c2 9 20 9 32 5z"), "yel"], [D("M60 38c10-24 36-22 32-5c-2 9-20 9-32 5z"), "yel"], [O(60, 36, 6.5), "yel2"],
  ],
  /* Social */
  "friendly": [...pawn(80, 96, 1.25, "blu", "blu2"), ...pawn(42, 104, 1.5, "red", "red2")],
  "socialite": [
    [D("M12 108l24-60l36 36z"), "pur"], [D("M25.200 75l19.800 19.800"), "yel", 7], [D("M32.500 56.700l30.800 30.800"), "pur2", 0],
    [D("M58 58c6-10 16-4 20-14s12-6 16-14"), "w", 4.5],
    [O(60, 26, 6.5), "red"], [O(98, 52, 5.5), "yel"], [R(76, 10, 11, 11, 2, "rotate(20 81 15)"), "blu"], [R(90, 74, 10, 10, 2, "rotate(-15 95 79)"), "grn"], [star(40, 22, 8, 3.2, 4), "yel"],
  ],
  "popular": [
    ...pawn(24, 100, .95, "pur", "pur2"), ...pawn(96, 100, .95, "pur", "pur2"),
    ...pawn(60, 106, 1.45, "yel", "yel2"), [star(60, 18, 13, 5.5), "yel"],
  ],
};

const flat = (s, chain = "") => s.flatMap((it) => Array.isArray(it) ? [{ sh: it[0], col: it[1], lw: it[2] || 0, chain }] : flat(it.s, `${chain} ${it.t}`.trim()));
const check = (s, slug) => s.forEach((it) => { if (Array.isArray(it)) { if (!C[it[1]]) throw new Error(`${slug}: colour "${it[1]}"`); } else check(it.s, slug); });
const wrap = (chain, inner) => chain ? `<g transform="${chain}">${inner}</g>` : inner;
const BEVEL = 2.6, KEY = 6;

/* The frame: a chiselled band. Light falls from the top left, so the outer bevel is lit there and the inner one is lit bottom right. */
const quarter = (k, inner) => `<g transform="rotate(${k * 90} 60 60)">${inner}</g>`;
function frame(g, field) {
  const M = METAL[g], lit = mix(field, "#FFFFFF", .085);
  const rays = Array.from({ length: 12 }, (_, i) => { const a = (i * 30 - 9) * Math.PI / 180, b = (i * 30 + 9) * Math.PI / 180; return `M60 60L${n(60 + 100 * Math.cos(a))} ${n(60 + 100 * Math.sin(a))}L${n(60 + 100 * Math.cos(b))} ${n(60 + 100 * Math.sin(b))}Z`; }).join("");
  let o = `<rect width="120" height="120" rx="22" fill="${M.dk}"/>`
    + `<rect x="1.200" y="1.200" width="117.600" height="117.600" rx="21" fill="${M.lo}"/><rect x="1.200" y="1.200" width="117.600" height="117.600" rx="21" fill="${M.hi}" clip-path="url(#tl)"/>`
    + `<rect x="4" y="4" width="112" height="112" rx="18.500" fill="${M.mid}"/>`
    + `<rect x="8" y="8" width="104" height="104" rx="15" fill="${M.hi}"/><rect x="8" y="8" width="104" height="104" rx="15" fill="${M.dk}" clip-path="url(#tl)"/>`
    + `<rect x="10.500" y="10.500" width="99" height="99" rx="13" fill="${field}"/>`
    + `<g clip-path="url(#fd)"><path d="${rays}" fill="${lit}"/><circle cx="60" cy="60" r="31" fill="${mix(field, "#FFFFFF", .13)}"/><circle cx="60" cy="60" r="27" fill="${field}"/>`
    + `<rect x="12" y="12" width="96" height="96" rx="12" fill="none" stroke="#000" stroke-opacity=".34" stroke-width="3.500" clip-path="url(#tl)"/></g>`;
  const rivet = (x, y) => `<circle cx="${x}" cy="${y}" r="1.900" fill="${M.dk}"/><circle cx="${n(x - .5)}" cy="${n(y - .5)}" r=".800" fill="${M.hi}"/>`;
  const plate = `<path d="M10.500 36V23.500a13 13 0 0 1 13-13H36Z" fill="${M.dk}"/><path d="M10.500 33.500V23.500a13 13 0 0 1 13-13H33.500Z" fill="${M.mid}"/><path d="M10.500 23.500a13 13 0 0 1 13-13H33.500L31 12.500H23.500a11 11 0 0 0-11 11V31L10.500 33.500Z" fill="${M.hi}"/>`;
  if (g === "bronze") o += rivet(60, 6) + rivet(60, 114) + rivet(6, 60) + rivet(114, 60);
  else o += [0, 1, 2, 3].map((k) => quarter(k, plate)).join("");
  if (g === "silver") o += rivet(60, 6) + rivet(60, 114) + rivet(6, 60) + rivet(114, 60);
  const crest = `<path d="M43 0h34v10l-17 11l-17-11z" fill="${M.dk}"/><path d="M45 1.500h30v7.500l-15 9.700l-15-9.700z" fill="${M.lo}"/><path d="M45 1.500h15v17.200l-15-9.700z" fill="${M.hi}"/><path d="M48.500 4h23v4l-11.500 7.400l-11.500-7.400z" fill="${M.mid}"/>`;
  if (g === "gold") o += crest + `<path d="${star(60, 8.6, 4.2, 1.8).match(/d="([^"]+)"/)[1]}" fill="${M.dk}"/>` + rivet(60, 114) + rivet(6, 60) + rivet(114, 60);
  if (g === "platinum") { const gem = `<path d="M60 2.500l6.500 6l-6.500 7.500l-6.500-7.500z" fill="#0E5E86"/><path d="M60 2.500l6.500 6h-13z" fill="#BDF0FF"/><path d="M60 8.500h6.500l-6.500 7.500z" fill="#39B6E6"/><path d="M60 8.500h-6.500l6.500 7.500z" fill="#7FDCFA"/>`; o += crest + gem + `<g transform="rotate(180 60 60)">${crest}${gem}</g>` + rivet(6, 60) + rivet(114, 60); }
  return o;
}

function tile(slug, s) {
  const P = POINTS[slug], g = grade(P.points), L = flat(s);
  let defs = `<clipPath id="tl"><path d="M0 0H120L0 120Z"/></clipPath><clipPath id="fd"><rect x="10.500" y="10.500" width="99" height="99" rx="13"/></clipPath>`, body = "";
  const sil = L.map((l) => wrap(l.chain, l.lw ? `${l.sh} fill="none" stroke="${INK}" stroke-width="${n(l.lw + KEY)}"/>` : `${l.sh} fill="${INK}" stroke="${INK}" stroke-width="${KEY}"/>`)).join("");
  L.forEach((l, i) => {
    body += wrap(l.chain, l.lw ? `${l.sh} fill="none" stroke="${C[l.col]}" stroke-width="${n(l.lw)}"/>` : `${l.sh} fill="${C[l.col]}"/>`);
    if (l.lw || l.col === "gap" || l.col === "ink") return;
    const w = wrap(l.chain, `${l.sh} fill="#fff"/>`), k = wrap(l.chain, `${l.sh} fill="#000"/>`);
    defs += `<mask id="h${i}">${w}<g transform="translate(${BEVEL} ${BEVEL})">${k}</g></mask><mask id="s${i}">${w}<g transform="translate(${-BEVEL} ${-BEVEL})">${k}</g></mask>`;
    body += `<g mask="url(#h${i})">${wrap(l.chain, `${l.sh} fill="#fff" opacity=".4"/>`)}</g><g mask="url(#s${i})">${wrap(l.chain, `${l.sh} fill="#000" opacity=".3"/>`)}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs>${defs}</defs>${frame(g, FIELD[P.category])}`
    + `<g clip-path="url(#fd)"><g transform="translate(60 61.5) scale(.76) translate(-60 -60)" stroke-linejoin="round" stroke-linecap="round"><g transform="translate(4.5 6.5)" opacity=".42">${sil}</g>${sil}${body}</g></g></svg>`;
}

mkdirSync(OUT, { recursive: true });
const missing = Object.keys(POINTS).filter((k) => !ART[k]), extra = Object.keys(ART).filter((k) => !POINTS[k]);
if (extra.length) throw new Error(`drawn but not on the server: ${extra.join(", ")}`);
for (const [slug, s] of Object.entries(ART)) { check(s, slug); writeFileSync(join(OUT, `${slug}.svg`), tile(slug, s)); }
writeFileSync(join(OUT, "drawn.json"), JSON.stringify(Object.keys(ART)));
console.log(`wrote ${Object.keys(ART).length} tiles to ${OUT}${missing.length ? `; not drawn yet: ${missing.join(", ")}` : ""}`);
