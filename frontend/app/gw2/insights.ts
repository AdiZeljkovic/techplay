import type { InsightMap } from "./types";

/* Mastery insights, as our database lists them (from the game's /v2/continents). The index decides which maps exist; a map's own
   answer brings its levels, hero challenges and every waypoint code. */
export type Spot = { id: number; at: [number, number]; wp: string | null; code: string | null; far: number | null };
export type AtlasMap = { id: number; name: string; slug: string; total: number; mid: [number, number] | null };
export type Expansion = { region: string; label: string; total: number; maps: AtlasMap[] };
export type MapDetail = { id: number; name: string; slug: string; area: string | null; min: number | null; max: number | null; hero: number; total: number; spots: Spot[] };

export const mapHref = (m: { id: number; slug: string }) => `/gw2/database/insights/${m.id}-${m.slug}`;
export const toDetail = (m: InsightMap): MapDetail => ({
  id: m.id, name: m.name, slug: m.slug, area: m.region || null, min: m.min_level, max: m.max_level, hero: m.hero_challenges ?? 0, total: m.insights_total,
  spots: m.insights.flatMap((s) => s.coord ? [{ id: s.id, at: s.coord, wp: s.nearest_waypoint?.name ?? null, code: s.nearest_waypoint?.chat_link ?? null, far: s.nearest_waypoint?.distance ?? null }] : []),
});