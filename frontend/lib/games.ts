import { cache } from "react";
import { api, need } from "./api";
import { clean, dayKey, platformLine, shortDate } from "./format";

export type Q = { search?: string; genres?: string; platforms?: string; era?: string; status?: string; ordering?: string; tags?: string; series?: string; year_from?: string; year_to?: string; page?: string; size?: string; min_rating?: string };
const ERAS: Record<string, [number, number]> = { "2020s": [2020, 2029], "2010s": [2010, 2019], "2000s": [2000, 2009], "1990s": [1990, 1999], "1980s": [1980, 1989], earlier: [1950, 1979] };

/* URL slug to the value the API stores, as in frontend/lib/gameFacets.ts, with the RPG spelling that matches the data */
const GENRE: Record<string, [string, string]> = { action: ["Action", "Action"], rpg: ["Role-playing (RPG)", "RPG"], shooter: ["Shooter", "Shooter"], indie: ["Indie", "Indie"], adventure: ["Adventure", "Adventure"], strategy: ["Strategy", "Strategy"], puzzle: ["Puzzle", "Puzzle"], horror: ["Horror", "Horror"], racing: ["Racing", "Racing"], sports: ["Sports", "Sports"], platformer: ["Platform", "Platformer"], simulation: ["Simulation", "Simulation"] };
const PLATFORM: Record<string, string> = { pc: "PC", playstation: "PlayStation", xbox: "Xbox", nintendo: "Nintendo", mobile: "Mobile", retro: "Retro", ps5: "PS5", switch: "Switch" };
export const TAG: Record<string, string> = { fantasy: "Fantasy", horror: "Horror", "sci-fi": "Sci-fi / futuristic", "open-world": "Open world", anime: "Anime / Manga", "first-person": "1st-person", "third-person": "3rd-person (Other)", "1st-person": "1st-person", "3rd-person": "3rd-person (Other)", "top-down": "Top-down", "side-view": "Side view", "turn-based": "Turn-based", "real-time": "Real-time", "post-apocalyptic": "Post-apocalyptic", "hack-and-slash": "Hack and slash" };
export const title = (s: string) => s.split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");

export function card(g: any) {
  const day = g.released ? dayKey(new Date(g.released)) : "";
  /* soon: not out yet, or nobody has said when */
  return { soon: !day || day > dayKey(new Date()), slug: g.slug as string, name: clean(g.name), cover: (g.cover_url ?? undefined) as string | undefined, year: day.slice(0, 4), date: day ? `${shortDate(day)} ${day.slice(0, 4)}` : "", rating: g.rating ? Number(g.rating).toFixed(1) : undefined, plats: g.platforms?.length ? platformLine(g.platforms).replace("TBC", "") : "", href: undefined as string | undefined, r: 0.75, genres: ((g.genres ?? []) as string[]).map(String), day, tone: undefined as string | undefined, rim: undefined as string | undefined };
}
export type GameCard = ReturnType<typeof card>;

/* Retro is a family, not a stored platform value, so the filter finds nothing. The same family the hub counts, read system by system. */
const RETRO = ["DOS", "Commodore", "Atari", "Amiga", "Sega", "Genesis", "Dreamcast"];
async function retro(q: Q) {
  const lists = await Promise.all(RETRO.map((s) => getGames({ ...q, platforms: s, size: "10" })));
  const seen = new Set<string>(), items: GameCard[] = [];
  for (let i = 0; i < 10; i++) for (const l of lists) { const g = l.items[i]; if (g && !seen.has(g.slug)) { seen.add(g.slug); items.push(g); } }
  const hub = await api("/games/hub", 3600);
  return { items: items.slice(0, 30), count: (hub?.data?.facets?.platforms?.find((p: any) => p.key === "retro")?.count ?? items.length) as number, more: lists.some((l) => l.more), ok: lists.some((l) => l.ok) };
}

export async function getGames(q: Q): Promise<{ items: GameCard[]; count: number; more: boolean; ok: boolean }> {
  if (q.platforms === "Retro") return retro(q);
  const p = new URLSearchParams();
  if (q.search) p.set("search", q.search);
  if (q.genres) p.set("genres", q.genres);
  if (q.platforms) p.set("platforms", q.platforms);
  if (q.tags) p.set("tags", q.tags);
  if (q.series) p.set("series", q.series);
  if (q.status && q.status !== "all") p.set("status", q.status);
  if (q.min_rating) p.set("min_rating", q.min_rating);
  const band = q.era ? ERAS[q.era] : q.year_from ? [q.year_from, q.year_to ?? q.year_from] : null;
  if (band) { p.set("year_from", String(band[0])); p.set("year_to", String(band[1])); }
  p.set("ordering", q.ordering ?? "-popularity"); p.set("page", q.page ?? "1"); p.set("page_size", q.size ?? "30");
  /* what a reader types is asked for and not kept: every spelling would be a file */
  const d = await api(`/games?${p}`, q.search ? 0 : 300);
  if (!d) return { items: [] as GameCard[], count: 0, more: false, ok: false };
  return { items: (d.results ?? []).map(card) as GameCard[], count: (d.count ?? 0) as number, more: !!d.next, ok: true };
}

/* A facet page: /games/genre/action and its neighbours */
export function facet(kind?: string, value?: string): { q: Q; heading: string; fixed: Q } | null {
  if (!kind) return { q: {}, heading: "", fixed: {} };
  if (!value) return null;
  if (kind === "genre" && value === "horror") return { q: { tags: "Horror" }, heading: "Horror games", fixed: { tags: "Horror" } };
  if (!title(value)) return null;
  /* a genre or a platform nobody listed here is tried by its own name, as on production ("casual", "fighting"): the page answers, search engines are told to leave it */
  if (kind === "genre") { const [v, n] = GENRE[value] ?? [title(value), title(value)]; return { q: { genres: v }, heading: `${n} games`, fixed: {} }; }
  if (kind === "platform") { const n = PLATFORM[value] ?? title(value); return { q: { platforms: n }, heading: `${n} games`, fixed: {} }; }
  if (kind === "year" && /^\d{4}$/.test(value)) return { q: { year_from: value, year_to: value }, heading: `Games from ${value}`, fixed: { year_from: value, year_to: value } };
  if (kind === "tag") return { q: { tags: TAG[value] ?? title(value) }, heading: `${(TAG[value] ?? title(value)).split(" / ")[0]} games`, fixed: { tags: TAG[value] ?? title(value) } };
  /* its name comes from its own record (getSeries) */
  if (kind === "series") return { q: { series: value, ordering: "released" }, heading: title(value), fixed: { series: value } };
  return null;
}

/* The genre pages with something to say, by the short name a game's page gives the genre */
const WRITTEN: Record<string, string> = { Action: "action", "Role-playing": "rpg", RPG: "rpg", Adventure: "adventure", Strategy: "strategy", Shooter: "shooter", Puzzle: "puzzle", Indie: "indie", Platform: "platformer", Simulation: "simulation", Racing: "racing", Sports: "sports", Fighting: "fighting" };
export const genrePage = (name: string) => (Object.hasOwn(WRITTEN, name) ? `/games/genre/${WRITTEN[name]}` : undefined);

/* A series' own record: its name as it is written, and how much of it there is. null when there is no such series. */
export type Series = { slug: string; name: string; games_count: number; first_year: number | null; last_year: number | null; described_count: number; platforms: string[]; genres: string[] };
export const getSeries = cache(async (slug: string) => need<Series>(`/games/series/${encodeURIComponent(slug)}`, 3600));

export const plain = (html: unknown) => clean(String(html ?? "").replace(/<[^>]+>/g, " "));
/* Store descriptions carry pre-order and legal small print. Only sentences about the game are kept, paragraph by paragraph. */
const SMALL = /pre-?order|purchase|redeem|subscription|terms of service|privacy policy|www\.|https?:|limited to one|age-restricted|your console|profile icon/i;
export const story = (html: unknown) => String(html ?? "").split(/<\/p>/i).map((p) => clean(p.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).filter((x) => x && !SMALL.test(x)).join(" ")).filter(Boolean);

/* Everything the quick look shows, from the game's own record. Nothing here is counted or estimated. */
const list = (v: unknown): string[] => (Array.isArray(v) ? v : v ? [v] : []).map(String);
export async function peek(slug: string) {
  const b = await need(`/games/${encodeURIComponent(slug)}/bundle`, 0), g = b?.game;
  if (!g?.slug) return null;
  const c = card(g), t = g.time_to_beat, cs = g.critic_scores;
  const words = story(g.description).join(" ").split(/(?<=[.!?])\s+/);
  let para = "";
  for (const w of words) { if (para && para.length + w.length > 340) break; para += `${para ? " " : ""}${w}`; }
  const shots = ((b.screenshots?.length ? b.screenshots : g.artworks) ?? []).slice(0, 8).map((s: any) => (typeof s === "string" ? { src: s, thumb: s } : { src: s.image as string, thumb: (s.thumbnail_image ?? s.image) as string }));
  const beat = t ? ([["Rushed", t.hastily], ["Normally", t.normally], ["Completionist", t.completely]] as [string, number][]).filter((x) => x[1]) : [];
  return {
    slug: c.slug, name: c.name, cover: c.cover, soon: c.soon, when: !g.release_precision || g.release_precision === "day" ? c.date : c.year, rating: c.rating, plats: c.plats, text: para,
    dev: list(g.developers)[0] ?? "", genres: list(g.genres).slice(0, 2).map((x) => x.replace(/\s*\(RPG\)|\/.*/, "")).join(", "), modes: list(g.game_modes).slice(0, 3).join(", "),
    meta: (cs?.metacritic?.score ?? null) as number | null, open: (cs?.opencritic?.score ?? null) as number | null,
    beat, thin: !!t && t.count > 0 && t.count < 5,
    video: (list(g.videos)[0]?.match(/(?:v=|youtu\.be\/)([\w-]{11})/)?.[1] ?? null) as string | null, shots: shots as { src: string; thumb: string }[],
    like: ((g.similar_games ?? []) as any[]).slice(0, 8).map((s) => ({ slug: s.slug as string, name: clean(s.name), cover: (s.cover_url ?? undefined) as string | undefined })),
  };
}
export type Peeked = NonNullable<Awaited<ReturnType<typeof peek>>>;

/* The filters and how many games stand behind each. The names of the eras are ours, so they are there even when the counts are not. */
const ERA: [string, string][] = [["2020s", "2020s"], ["2010s", "2010s"], ["2000s", "2000s"], ["1990s", "1990s"], ["1980s", "1980s"], ["earlier", "Pre-1980"]];
export async function getShelves() {
  const hub = (await api("/games/hub", 3600))?.data, f = hub?.facets;
  const n = (l: any[] | undefined, key: string) => { const x = l?.find((g) => g.key === key); return x ? Number(x.count) : undefined; };
  return {
    total: Number(hub?.stats?.games ?? 0),
    genres: (f?.genres ?? []).map((g: any) => ({ value: g.name as string, label: clean(g.name), count: g.count as number })),
    platforms: (f?.platforms ?? []).map((g: any) => ({ value: g.label as string, label: clean(g.label), count: g.count as number })),
    eras: ERA.map(([value, label]) => ({ value, label, count: n(f?.eras, value) })),
    status: (f?.status ?? []).filter((g: any) => g.key !== "all").map((g: any) => ({ value: g.key as string, label: clean(g.label), count: g.count as number })),
  };
}
