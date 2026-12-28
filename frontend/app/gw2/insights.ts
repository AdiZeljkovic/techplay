import { api } from "@/lib/api";
import maps from "./insights.json";

/* Mastery insights, as the live database lists them (/gw2/public/insights, from the game's /v2/continents).
   The index decides which maps exist; the map page brings levels, hero challenges and every waypoint code. */
export type Spot = { id: number; at: [number, number]; wp: string | null; code: string | null; far: number | null };
export type AtlasMap = { id: number; name: string; slug: string; total: number; mid: [number, number] | null; ids: number[] };
export type Expansion = { region: string; label: string; total: number; maps: AtlasMap[] };
export type MapDetail = { id: number; name: string; slug: string; label: string; area: string | null; min: number | null; max: number | null; hero: number; spots: Spot[] };

const LOCAL = new Map((maps as any[]).map((m) => [Number(m.id), m]));
const centre = (r: any): [number, number] | null => (Array.isArray(r) && r.length === 2 ? [(r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2] : null);

export async function getAtlas(): Promise<Expansion[]> {
  const r = await api<any>("/gw2/public/insights", 86400), d = (r?.data ?? r) as any[];
  return (Array.isArray(d) ? d : []).map((x) => ({
    region: String(x.region), label: String(x.label), total: Number(x.total ?? 0),
    maps: ((x.maps ?? []) as any[]).map((m) => ({ id: Number(m.id), name: String(m.name), slug: String(m.slug), total: Number(m.total ?? 0), mid: centre(LOCAL.get(Number(m.id))?.rect), ids: ((LOCAL.get(Number(m.id))?.points ?? []) as any[]).map((p) => Number(p.id)) })),
  }));
}

export async function getMapDetail(id: number, label = ""): Promise<MapDetail | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  const r = await api<any>(`/gw2/public/insights/${id}`, 86400), m = r?.data ?? r;
  if (!m?.id) return null;
  return {
    id: Number(m.id), name: String(m.name), slug: String(m.slug), label, area: m.region ? String(m.region) : null,
    min: m.min_level ?? null, max: m.max_level ?? null, hero: Number(m.hero_challenges ?? 0),
    spots: ((m.insights ?? []) as any[]).filter((s) => Array.isArray(s.coord)).map((s) => ({ id: Number(s.id), at: [Number(s.coord[0]), Number(s.coord[1])] as [number, number], wp: s.nearest_waypoint?.name ?? null, code: s.nearest_waypoint?.chat_link ?? null, far: s.nearest_waypoint?.distance ?? null })),
  };
}

