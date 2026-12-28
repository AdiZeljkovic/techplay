import { need } from "./api";
import { toDetail, type Expansion, type MapDetail } from "@/app/gw2/insights";
import type { CraftablePage, Gw2Change, InsightMap, InsightRegion, PublicGuide, PublicGuideSummary, PublicMasteryRegion, PublicRecipe } from "@/app/gw2/types";

/* The public side of the Guild Wars 2 tool, read on the server with no token. What belongs to an account is read in the browser, from our own API.
   need() throws while the API is away, so a page keeps its last good copy and is never cached empty. */
export const REGION: Record<string, string> = { Tyria: "Central Tyria", Maguuma: "Heart of Thorns", Desert: "Path of Fire", Tundra: "Icebrood Saga", Jade: "End of Dragons", Sky: "Secrets of the Obscure", Wild: "Janthir Wilds", Magic: "Visions of Eternity" };
export type Craftable = CraftablePage["items"][number];
const HOUR = 3600, DAY = 86400;

export const getGuides = async () => (await need<{ data: PublicGuideSummary[] }>("/gw2/public/guides", HOUR))?.data ?? [];
export const getGuide = async (family: string, slug: string) => (await need<{ data: PublicGuide }>(`/gw2/public/guides/${encodeURIComponent(family)}/${encodeURIComponent(slug)}`, HOUR))?.data ?? null;
export const getChanges = async () => (await need<{ data: Gw2Change[] }>("/gw2/public/changes", HOUR))?.data ?? [];
export const getMasteries = async () => (await need<{ data: PublicMasteryRegion[] }>("/gw2/public/masteries", DAY))?.data ?? [];
export const getRecipe = async (id: number) => id > 0 ? (await need<{ data: PublicRecipe }>(`/gw2/public/recipe/${id}`, DAY))?.data ?? null : null;

/* Every reviewed item, so the search can be instant. Twenty cached reads, in small groups to stay under the API's limit. */
export async function getCraftable(): Promise<Craftable[]> {
  const page = async (p: number) => (await need<{ data: CraftablePage }>(`/gw2/public/craftable?page=${p}`, DAY))?.data;
  const first = await page(1);
  if (!first) return [];
  const out = [...first.items];
  for (let p = 2; p <= first.pages; p += 5) for (const g of await Promise.all(Array.from({ length: Math.min(5, first.pages - p + 1) }, (_, i) => page(p + i)))) out.push(...(g?.items ?? []));
  return out;
}

const centre = (r: InsightMap["continent_rect"]): [number, number] | null => (r ? [(r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2] : null);
export async function getAtlas(): Promise<Expansion[]> {
  const d = (await need<{ data: InsightRegion[] }>("/gw2/public/insights", DAY))?.data ?? [];
  return d.map((x) => ({ region: x.region, label: x.label, total: x.total, maps: x.maps.map((m) => ({ id: m.id, name: m.name, slug: m.slug, total: m.total, mid: centre(m.continent_rect) })) }));
}
export async function getMapDetail(id: number): Promise<MapDetail | null> {
  const m = id > 0 ? (await need<{ data: InsightMap }>(`/gw2/public/insights/${id}`, DAY))?.data : null;
  return m ? toDetail(m) : null;
}