import { api, need, SITE, STORAGE } from "./api";
import { band, clean } from "./format";

export const TRAILERS = [
  { id: "oFwB6gZLRmc", title: "Launch Trailer", date: "October 2026" },
  { id: "VQRLujxTm3c", title: "Trailer 2", date: "May 2025" },
  { id: "QdBZY2fkU-0", title: "Trailer 1", date: "December 2023" },
];

/* Checked on the PlayStation Store, Xbox and Rockstar pages on 7 November 2026 */
export const BUY = {
  ps: "https://www.playstation.com/en-us/games/grand-theft-auto-vi/",
  xbox: "https://www.xbox.com/en-US/games/grand-theft-auto-vi",
  rockstar: "https://www.rockstargames.com/VI",
  editions: [
    { name: "Standard Edition", price: "$79.99", has: "The game, the Vintage Vice City Pack, one month of GTA+." },
    { name: "Ultimate Edition", price: "$99.99", has: "Everything in Standard, plus the Ultimate Edition Upgrade." },
  ],
};

export const ROAD = [
  { date: "2026-10-16", label: "Launch trailer", note: "Rockstar's third trailer, 90 seconds" },
  { date: "2026-11-10", label: "Pre-load opens", note: "Up to 212 GB on PS5 and Xbox Series X|S" },
  { date: "2026-11-12", label: "Boxes on shelves", note: "Physical code-in-box versions at selected retailers" },
  { date: "2026-11-19", label: "Launch", note: "PlayStation 5 and Xbox Series X|S" },
];

export type Person = { slug: string; name: string; role: string; image: string; alias?: string };
export type Thing = { slug: string; name: string; image: string };

const img = (s: string | null | undefined) => (!s ? "" : s.startsWith("http") || s.startsWith("/") ? s : STORAGE + s);
/* How many of each kind of place the map holds. The map itself asks for the places from the browser. */
export async function getMapCounts(): Promise<{ total: number; counts: Record<string, number> }> {
  const d = (await api("/gta6/map/counts", 86400))?.data;
  return { total: Number(d?.total ?? 0), counts: d?.counts ?? {} };
}

export async function getCast(): Promise<Person[]> {
  const r = await api("/gta6/characters", 86400);
  return ((r?.data ?? []) as any[]).map((c) => ({ slug: c.slug, name: clean(c.name), role: c.role ?? "supporting", image: img(c.image), alias: c.alias ? clean(c.alias) : undefined }));
}

export async function getPerson(slug: string) {
  const r = await need(`/gta6/characters/${encodeURIComponent(slug)}`, 86400), c = r?.data;
  if (!c) return null;
  return { slug: c.slug as string, name: clean(c.name), role: (c.role ?? "supporting") as string, image: img(c.image), alias: c.alias ? clean(c.alias) : undefined, paras: String(c.description ?? "").split(/\n\s*\n/).map((p) => clean(p).trim()).filter(Boolean) };
}

export async function getThings(what: "vehicles" | "weapons"): Promise<Thing[]> {
  const r = await api(`/gta6/${what}`, 86400);
  return ((r?.data ?? []) as any[]).filter((v) => v.image).map((v) => ({ slug: v.slug, name: clean(v.name), image: v.image as string }));
}

export type Story = { title: string; href: string; image: string | null; label: string };

/* Our own pieces that answer what someone playing asks. A piece that is taken down simply drops out. */
const HELP = [
  ["gta-6-mission-list-all-chapters-and-story-missions", "Missions"],
  ["all-gta-6-cheats-revealed-here-is-the-complete-list-of-codes-and-how-to-unlock-them", "Cheats"],
  ["gta-6-players-have-found-a-way-to-earn-over-10-million-in-half-an-hour", "Money"],
  ["to-use-gta-6-cheats-you-will-first-have-to-beat-the-game", "Before you cheat"],
];
export async function getHelp(): Promise<Story[]> {
  const got = await Promise.all(HELP.map(async ([slug, label]): Promise<Story | null> => {
    const r = await api(`/news/${slug}`, 3600), a = r?.data ?? r;
    return a?.title ? { title: clean(a.title), href: `${SITE}/news/${slug}`, image: a.featured_image_url ?? null, label } : null;
  }));
  return got.filter((a): a is Story => a !== null);
}

export async function getNews(): Promise<Story[]> {
  const r = await api(`/search/articles?q=${encodeURIComponent("gta 6")}`, 900), used = HELP.map(([s]) => s);
  return ((r?.results ?? []) as any[]).filter((a) => a.type === "news" && /gta/i.test(a.title) && !used.includes(a.slug)).slice(0, 4)
    .map((a) => ({ title: clean(a.title), href: SITE + a.url, image: a.image ?? null, label: a.category ?? "News" }));
}

export type Review = { title: string; href: string; art: string; score: number; word: string; conclusion: string; cta: string | null; ratings: [string, number][]; pros: string[]; cons: string[]; author: string; avatar: string | null; date: string };

/* TechPlay's own review, found through the game's articles, so a new review shows up without a code change */
export async function getReview(): Promise<Review | null> {
  const list = await api("/games/grand-theft-auto-vi/articles", 3600);
  const hit = ((list?.data ?? []) as any[]).find((a) => a.path === "reviews" && a.review_score != null);
  if (!hit) return null;
  const r = await api(`/reviews/${encodeURIComponent(hit.slug)}`, 3600), a = r?.data ?? r, d = a?.review_data ?? {};
  const score = Number(a?.review_score ?? hit.review_score);
  if (!a || !Number.isFinite(score)) return null;
  return {
    title: clean(a.title ?? hit.title), href: `${SITE}/reviews/${hit.slug}`, art: a.featured_image_url ?? hit.image ?? "/gta6/hero.jpg", score, word: band(score).word,
    conclusion: clean(d.conclusion ?? a.excerpt ?? ""), cta: d.cta ? String(d.cta).replace(/_/g, " ") : null,
    ratings: Object.entries(d.ratings ?? {}).map(([k, v]) => [k, Number(v)] as [string, number]).filter(([, v]) => Number.isFinite(v)),
    pros: ((d.pros ?? []) as string[]).filter(Boolean).map(clean), cons: ((d.cons ?? []) as string[]).filter(Boolean).map(clean),
    author: clean(a.author?.display_name ?? a.author?.name ?? ""), avatar: a.author?.avatar_url ?? null,
    date: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Sarajevo" }).format(new Date(a.published_at ?? hit.published_at)),
  };
}

