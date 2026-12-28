/* Rank names and art. The portal's ladder (RankSeeder) keeps its order and XP thresholds; each rank gets a name from gaming history
   and its own pose of Buffy, the TechPlay owl. The names are a proposal: the live database still says Newcomer..Eternal,
   so whatever the API sends is translated here, in one place. Art: scripts/blender/buffy/owl_run.py. */
const LADDER = [
  ["Newcomer", "Insert Coin", "8-bit"], ["Player", "Player One", "8-bit"], ["Rookie", "Extra Life", "8-bit"],
  ["Bronze", "Combo", "16-bit"], ["Silver", "Power-Up", "16-bit"], ["Gold", "High Score", "16-bit"],
  ["Platinum", "Boss Fight", "32-bit"], ["Diamond", "Secret Level", "32-bit"], ["Master", "Speedrunner", "32-bit"],
  ["Grandmaster", "Hardcore", "128-bit"], ["Challenger", "New Game+", "128-bit"], ["Elite", "Perfect Run", "128-bit"],
  ["Veteran", "Completionist", "HD"], ["Legend", "Hall of Fame", "HD"], ["Mythic", "Final Boss", "HD"],
  ["Immortal", "True Ending", "Today"], ["Ascendant", "Legendary", "Today"], ["Radiant", "Godlike", "Today"],
  ["Apex", "Endgame", "Summit"], ["Eternal", "Eternal", "Summit"],
] as const;

export type Rank = { live: string; title: string; slug: string; era: string; step: number };
const slugOf = (t: string) => t.toLowerCase().replace(/\+/g, " plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const RANK_LIST: Rank[] = LADDER.map(([live, title, era], step) => ({ live, title, slug: slugOf(title), era, step }));

const BY = new Map<string, Rank>();
for (const r of RANK_LIST) for (const k of [r.live, r.title, r.slug]) BY.set(k.toLowerCase(), r);

/* Accepts a live name (Platinum), a new title (Boss Fight) or a slug (boss-fight) */
export const rankOf = (n?: string | null): Rank => BY.get(String(n ?? "").trim().toLowerCase()) ?? RANK_LIST[0];
export const rankTitle = (n?: string | null) => n ? rankOf(n).title : "";
/* The member search says "Lv 16 · Platinum": the level, and the rank under the name it has here. A member without a rank has only a level */
export const standing = (t: string) => { const m = /^Lv (\d+)(?: · (.+))?$/.exec(t); return m ? `Level ${m[1]}${m[2] && BY.has(m[2].toLowerCase()) ? `, ${rankTitle(m[2])}` : ""}` : t; };
/* The art set: "o" is Buffy the owl, one Meshy model per rank (scripts/blender/buffy/owl_run.py, approved 2026-12-12).
   The earlier voxel badge set ("v") and its scripts are in _obrisano/2026-12-28/ciscenje/uklonjeno. */
const SET = "o";
/* still: a 384px render of the whole owl; mini: head and shoulders for 24 to 44 px slots; idle: the living loop; reveal: the rank-up, played once */
export const rankImg = (n?: string | null, kind: "still" | "mini" | "idle" | "reveal" = "still") => `/ranks/${SET}/${rankOf(n).slug}${kind === "still" ? "" : `-${kind}`}.webp`;
export const rankMini = (n?: string | null) => rankImg(n, "mini");
/* The web-sized 3D owl (Draco GLB, about 750 KB), loaded only when a player opens it */
export const rankModel = (n?: string | null) => `/ranks/3d/${rankOf(n).slug}.glb`;
/* Each era's colour: the rim light on the owl renders, and the glow in the 3D viewer (same values as scripts/blender/buffy/owl_run.py) */
const ERA_COLOR: Record<string, string> = { "8-bit": "#D9782E", "16-bit": "#B8C6D8", "32-bit": "#FFB81E", "128-bit": "#3AAEF5", HD: "#B04CF5", Today: "#FF4A2A", Summit: "#FFE08A" };
export const rankColor = (n?: string | null) => ERA_COLOR[rankOf(n).era] ?? "#FF4A2A";
