import { api } from "./api";
import type { TrackRef } from "@/app/gw2/advisor";

/* Public reads only. Everything that needs an account happens in the player's own browser, straight against ArenaNet. */
const GW2 = "https://api.guildwars2.com/v2";
export const REGION: Record<string, string> = { Tyria: "Central Tyria", Maguuma: "Heart of Thorns", Desert: "Path of Fire", Tundra: "Icebrood Saga", Jade: "End of Dragons", Sky: "Secrets of the Obscure", Wild: "Janthir Wilds", Magic: "Visions of Eternity" };

export type Guide = { family: string; slug: string; title: string; standfirst: string; path: string; updated_at: string };
export type GuideFull = Guide & { body: string; next_steps: Record<string, string> | null; wiki: { url: string } | null; sources: { label: string; url: string }[] | null; reviewed_at: string | null };
export type Change = { date: string; title: string; summary: string; applies_to: string; applies_to_name: string | null; category: string; source: { url: string; label: string } | null };
export type Level = { name: string; description: string; point_cost: number };
export type MasteryTrack = { id: number; name: string; slug: string; requirement: string; wiki: { url: string } | null; tiers: number; points_total: number; levels: Level[] };
export type MasteryRegion = { region: string; catalogue_region: string; paired: boolean; points_total: number; tracks: MasteryTrack[] };
export type Craftable = { id: number; name: string; slug: string; rarity: string; type: string; icon: string };

export const getGuides = async () => (await api<{ data: Guide[] }>("/gw2/public/guides", 3600))?.data ?? [];
export const getGuide = async (family: string, slug: string) => (await api<{ data: GuideFull }>(`/gw2/public/guides/${family}/${slug}`, 3600))?.data ?? null;
export const getChanges = async () => (await api<{ data: Change[] }>("/gw2/public/changes", 3600))?.data ?? [];
export const getMasteries = async () => (await api<{ data: MasteryRegion[] }>("/gw2/public/masteries", 3600))?.data ?? [];
export const getRecipe = async (id: number) => (await api<{ data: any }>(`/gw2/public/recipe/${id}`, 3600))?.data ?? null;

/* All 1,990 reviewed items, so the search can be instant. Twenty cached reads, in small groups to stay under the API's limit. */
export async function getCraftable(): Promise<Craftable[]> {
  const first = await api<{ data: { items: Craftable[]; pages: number } }>("/gw2/public/craftable?page=1", 86400);
  if (!first) return [];
  const out = [...first.data.items];
  for (let p = 2; p <= first.data.pages; p += 5) {
    const got = await Promise.all(Array.from({ length: Math.min(5, first.data.pages - p + 1) }, (_, i) => api<{ data: { items: Craftable[] } }>(`/gw2/public/craftable?page=${p + i}`, 86400)));
    for (const g of got) if (g) out.push(...g.data.items);
  }
  return out;
}

/* The game's own mastery catalogue, for the costs, names and art the advice quotes */
export async function getTracks(): Promise<TrackRef[]> {
  try {
    const r = await fetch(`${GW2}/masteries?ids=all`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return [];
    const all = await r.json() as { id: number; name: string; region: string; requirement: string; background?: string; levels: { name: string; point_cost: number; icon?: string }[] }[];
    return all.map((t) => ({ id: t.id, name: t.name, region: REGION[t.region] ?? t.region, background: t.background ?? null, costs: t.levels.map((l) => l.point_cost), names: t.levels.map((l) => l.name), icons: t.levels.map((l) => l.icon ?? null) }));
  } catch { return []; }
}

/* What the season is, from the game. Its end date is the one deadline on the page that cannot be wrong. */
export async function getSeason(): Promise<{ title: string; end: string } | null> {
  try {
    const r = await fetch(`${GW2}/wizardsvault`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const v = await r.json() as { title: string; end: string };
    return { title: v.title, end: v.end };
  } catch { return null; }
}

/* Today's and tomorrow's fractals, as the game's daily list names them. A name that does not fit the pattern is shown as it comes. */
export async function getDailyFractals() {
  try {
    const r = await fetch(`${GW2}/achievements/categories/88?v=latest`, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const c = await r.json() as { achievements: { id: number }[]; tomorrow?: { id: number }[] };
    const ids = (l?: { id: number }[]) => (l ?? []).map((x) => x.id), all = [...new Set([...ids(c.achievements), ...ids(c.tomorrow)])];
    const n = await fetch(`${GW2}/achievements?ids=${all.join(",")}`, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(10000) });
    if (!n.ok) return null;
    const names = new Map((await n.json() as { id: number; name: string }[]).map((a) => [a.id, a.name]));
    const day = (l?: { id: number }[]) => {
      const map = new Map<string, number[]>(), recommended: number[] = [], other: string[] = [];
      for (const id of ids(l)) {
        const s = names.get(id) ?? "", t = s.match(/^Daily Tier (\d) (.+)$/), m = s.match(/Scale (\d+)/);
        if (t) map.set(t[2], [...(map.get(t[2]) ?? []), +t[1]]); else if (m) recommended.push(+m[1]); else if (s) other.push(s);
      }
      return { fractals: [...map].map(([name, tiers]) => ({ name, tiers: tiers.sort() })), recommended: recommended.sort((a, b) => a - b), other };
    };
    return { today: day(c.achievements), tomorrow: c.tomorrow?.length ? day(c.tomorrow) : null };
  } catch { return null; }
}
