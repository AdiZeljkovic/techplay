import { api } from "@/lib/api";
import { backdrop } from "@/lib/game";

/* A game's own wide picture, for the console's screen and its dock */
export type Art = Record<string, { src: string | null; pos?: string }>;
const arr = (v: any): any[] => (Array.isArray(v) ? v : []);

export async function artOf(slugs: string[]): Promise<Art> {
  const all = await Promise.all(slugs.slice(0, 6).map(async (slug) => {
    const b = await api(`/games/${encodeURIComponent(slug)}/bundle`, 600), bd = backdrop(slug, arr(b?.game?.artworks), arr(b?.screenshots).filter((s: any) => typeof s !== "string"));
    return [slug, { src: bd?.src ?? null, pos: bd?.pos }] as const;
  }));
  return Object.fromEntries(all);
}
