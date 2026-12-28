import { api } from "@/lib/api";
import { backdrop, vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";

/* A game's own wide picture and the colour the page takes from it. Server only: the colour is read out of the picture (sharp). */
export type Art = Record<string, { src: string | null; pos?: string; tone?: string }>;
const arr = (v: any): any[] => (Array.isArray(v) ? v : []);

export async function artOf(slugs: string[]): Promise<Art> {
  const all = await Promise.all(slugs.slice(0, 6).map(async (slug) => {
    const b = await api(`/games/${encodeURIComponent(slug)}/bundle`, 600), bd = backdrop(slug, arr(b?.game?.artworks), arr(b?.screenshots).filter((s: any) => typeof s !== "string"));
    return [slug, { src: bd?.src ?? null, pos: bd?.pos, tone: ground(await vivid(bd?.src ?? b?.game?.cover_url ?? "")) }] as const;
  }));
  return Object.fromEntries(all);
}
