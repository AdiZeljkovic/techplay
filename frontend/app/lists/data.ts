import { api, ORIGIN } from "@/lib/api";
import { clean } from "@/lib/format";
import { vivid } from "@/lib/game";
import { picture } from "@/lib/picture";
import { ground } from "@/lib/premiere";
import type { CardData } from "./Made";

export const KIND: Record<string, string> = { top10: "Top 10", top25: "Top 25", top100: "Top 100", genre: "Genre list", tier: "Tier list", custom: "Ranking" };

/* What people have published. A removed account keeps its list, but not its old handle.
   Each card stands on the colour of the list's first cover. */
export async function getMade(tag?: string): Promise<CardData[]> {
  const r = await api(`/game-lists/discover?limit=20${tag ? `&tag=${encodeURIComponent(tag)}` : ""}`, 300);
  return Promise.all(((r?.data ?? []) as any[]).filter((l) => l.slug && l.user?.username).map(async (l) => {
    const u = String(l.user.username), gone = u.startsWith("deleted_user_"), covers = ((l.covers ?? []) as string[]).filter(Boolean).slice(0, 4);
    return {
      name: clean(l.name), kind: KIND[String(l.list_type)] ?? "List", by: gone ? "a removed account" : clean(l.user.display_name || u), covers, cover: picture(l.cover_image),
      field: ground(await vivid(covers[0] ?? "")), href: `/lists/${encodeURIComponent(u)}/${encodeURIComponent(l.slug)}`,
      tags: (Array.isArray(l.tags) ? l.tags : []).map((x: any) => clean(String(x))).filter(Boolean) as string[],
    };
  }));
}

/* For search engines: the way here, and the lists on the page by name */
export const ldLists = (name: string, path: string, description: string, lists: CardData[]) => {
  const url = ORIGIN + path, trail = [["Home", ORIGIN], ["Game Lists", `${ORIGIN}/lists`], ...(path === "/lists" ? [] : [[name, url]])];
  return [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: trail.map(([n, item], i) => ({ "@type": "ListItem", position: i + 1, name: n, item })) },
    { "@context": "https://schema.org", "@type": "CollectionPage", name, url, description, mainEntity: { "@type": "ItemList", numberOfItems: lists.length, itemListElement: lists.map((l, i) => ({ "@type": "ListItem", position: i + 1, name: l.name, url: ORIGIN + l.href })) } },
  ];
};
