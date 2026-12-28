import { api } from "@/lib/api";
import { clean } from "@/lib/format";
import { vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";
import { ME } from "../community/rules";
import type { CardData } from "./Made";

export type Shelf = { slug: string; name: string; cover: string; year: string; tone: string };

const KIND: Record<string, string> = { top10: "Top 10", top25: "Top 25", top100: "Top 100", genre: "Genre list", tier: "Tier list", custom: "Ranking", ranked: "Ranking" };

/* What people have published. A removed account keeps its list, but not its old handle.
   Each card stands on the colour of the list's first cover. */
export async function getMade(tag?: string): Promise<CardData[]> {
  const r = await api(`/game-lists/discover${tag ? `?limit=20&tag=${encodeURIComponent(tag)}` : ""}`, 900);
  return Promise.all(((r?.data ?? []) as any[]).filter((l) => l.slug && l.user?.username).map(async (l) => {
    const u = String(l.user.username), gone = u.startsWith("deleted_user_"), covers = ((l.covers ?? []) as string[]).filter(Boolean).slice(0, 4);
    return {
      name: clean(l.name), kind: KIND[String(l.list_type)] ?? "List", by: gone ? "a removed account" : clean(l.user.display_name || u), covers,
      field: ground(await vivid(covers[0] ?? "")), href: `/lists/${encodeURIComponent(u)}/${encodeURIComponent(l.slug)}`,
      tags: (Array.isArray(l.tags) ? l.tags : []).map((x: any) => clean(String(x))).filter(Boolean) as string[],
    };
  }));
}

/* The member view reads a real public shelf, the most played first. The live page reads the signed-in player's own. */
export async function getShelf(): Promise<Shelf[]> {
  const r = await api(`/users/${ME}/collection?page_size=60&sort=hours`, 900), seen = new Set<string>();
  const rows = ((r?.data ?? []) as any[]).filter((x) => x.status !== "wishlist" && x.game?.slug && x.game.cover_url && !seen.has(x.game.slug) && seen.add(x.game.slug)).slice(0, 40);
  return Promise.all(rows.map(async (x) => ({ slug: x.game.slug as string, name: clean(x.game.name), cover: x.game.cover_url as string, year: String(x.game.released ?? "").slice(0, 4), tone: ground(await vivid(x.game.cover_url)) })));
}
