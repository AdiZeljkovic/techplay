import { api, SITE, STORAGE } from "./api";
import { band, clean } from "./format";


/* One label and one colour per kind of place. The portal's map left events, infrastructure and nature without a filter. */
export const KINDS: [string, string, string][] = [
  ["landmark", "Landmark", "#FF6B85"], ["hotel", "Hotel", "#6EA8FF"], ["residential", "Residential", "#4CC38A"], ["restaurant", "Restaurant", "#F2BC2E"], ["retail", "Retail", "#B98CFF"],
  ["leisure", "Leisure", "#A3D94F"], ["transportation", "Transport", "#35CFE0"], ["public", "Public", "#5FE0B0"], ["government", "Government", "#EAC54A"], ["office", "Office", "#8C93FF"],
  ["industrial", "Industrial", "#B3B6C2"], ["infrastructure", "Infrastructure", "#8FA6BF"], ["construction", "Construction", "#F58A3C"], ["events", "Events", "#FF8FD0"], ["natural", "Natural", "#6FD38A"],
  ["agriculture", "Agriculture", "#C9B458"], ["demolished", "Demolished", "#8A8794"], ["safehouse", "Safehouse", "#FF4D6D"], ["service", "Service", "#C6A6FF"],
];
const ORDER = KINDS.map(([k]) => k);

/* Places worth flying to first: both photos exist, and the real building is one people know */
export const SPOTS = ["L186", "L187", "L437", "L1362", "L196", "L281", "L49", "L190", "L317", "L456"];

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

export type Place = { key: string; name: string; kind: string; address: string; lat: number | null; lng: number | null; x: number | null; y: number | null; maybe: boolean };
export type Person = { slug: string; name: string; role: string; image: string; alias?: string };
export type Thing = { slug: string; name: string; image: string };

const img = (s: string | null | undefined) => (!s ? "" : s.startsWith("http") || s.startsWith("/") ? s : STORAGE + s);
const inMap = (x: number, y: number) => x > -11000 && x < 3600 && y > -9000 && y < 9200;

export async function getPlaces(): Promise<Place[]> {
  const r = await api("/gta6/locations", 86400);
  const seen = new Set<string>();
  return ((r?.data ?? []) as any[]).filter((l) => !(l.categories ?? []).some((c: string) => c.startsWith("duplicate-of")) && !seen.has(l.gtadb_key) && seen.add(l.gtadb_key)).map((l) => {
    const cats: string[] = l.categories ?? [], x = l.game_x, y = l.game_y, ok = x != null && y != null && inMap(x, y);
    return {
      key: l.gtadb_key as string, name: clean(String(l.name ?? "")).replace(/^\?,\s*/, "Unnamed spot, ") || "Unnamed spot", kind: ORDER.find((k) => cats.includes(k)) ?? "other", address: clean(l.real_address ?? ""),
      lat: l.lat ?? null, lng: l.lng ?? null, x: ok ? Math.round(x) : null, y: ok ? Math.round(y) : null, maybe: !!l.is_unconfirmed || cats.some((c) => c.includes("uncomfirmed") || c === "may-not-exist"),
    };
  }).sort((a, b) => Number(a.name.startsWith("Unnamed")) - Number(b.name.startsWith("Unnamed")));
}

export async function getCast(): Promise<Person[]> {
  const r = await api("/gta6/characters", 86400);
  return ((r?.data ?? []) as any[]).map((c) => ({ slug: c.slug, name: clean(c.name), role: c.role ?? "supporting", image: img(c.image), alias: c.alias ? clean(c.alias) : undefined }));
}

export async function getPerson(slug: string) {
  const r = await api(`/gta6/characters/${encodeURIComponent(slug)}`, 86400), c = r?.data;
  if (!c) return null;
  return { slug: c.slug as string, name: clean(c.name), role: (c.role ?? "supporting") as string, image: img(c.image), paras: String(c.description ?? "").split(/\n\s*\n/).map((p) => clean(p).trim()).filter(Boolean) };
}

export async function getThings(what: "vehicles" | "weapons"): Promise<Thing[]> {
  const r = await api(`/gta6/${what}`, 86400);
  return ((r?.data ?? []) as any[]).filter((v) => v.image).map((v) => ({ slug: v.slug, name: clean(v.name), image: v.image as string }));
}

export async function getNews() {
  const r = await api(`/search/articles?q=${encodeURIComponent("gta 6")}`, 900);
  return ((r?.results ?? []) as any[]).filter((a) => /gta/i.test(a.title)).slice(0, 4).map((a) => ({ title: clean(a.title), href: SITE + a.url, image: (a.image ?? null) as string | null, excerpt: clean(a.excerpt ?? "") }));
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

