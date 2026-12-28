import { api } from "@/lib/api";
import { backdrop, vivid } from "@/lib/game";
import { getGames, type Q } from "@/lib/games";
import { ground } from "@/lib/premiere";
import { bare, lit } from "../studios/data";
import type { StageGame } from "./Catalog";

/* The frame of a filter page (a platform, a genre, a tag, a year, a series): five of the filter's ten most popular games, each
   by its own wide picture from its record, as the game's page shows it. A game with key art goes before one that has only
   screenshots, which are as often a menu as a view of the game; a game with no wide picture is left out. A logo on black is
   not a picture of the game: another picture of the same game stands in, then a full-size screenshot from the store, and
   failing both the game is left out. A filter with fewer than three pictured games has no frame: the page then opens on its
   bar. Nothing here is chosen by hand. */
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : v ? [v] : []);

export async function stageOf(lock: Q): Promise<StageGame[]> {
  const top = (await getGames({ ...lock, ordering: "-popularity", size: "10" })).items.slice(0, 10);
  const seen = (await Promise.all(top.map(async (g) => {
    const b = await api(`/games/${encodeURIComponent(g.slug)}/bundle`, 3600), game = b?.game, shots = arr(b?.screenshots);
    const pic = game ? backdrop(game.slug, arr(game.artworks), shots.filter((s) => typeof s !== "string")) : null;
    if (!pic?.src) return null;
    const src = pic.src as string, own = !/^https?:/.test(src);
    const art = own || (arr(game.artworks).some((a) => a.image === src) && !(await bare(src)));
    return { g, src, pos: (pic.pos ?? "50% 30%") as string, art, spare: shots.find((s) => typeof s === "string" && /\.1920x1080\./.test(s)) as string | undefined };
  }))).filter((x) => x !== null);
  const order = [...seen.filter((x) => x.art), ...seen.filter((x) => !x.art)];
  /* five first, then only as many more as are still missing */
  const out: StageGame[] = [];
  for (let i = 0; out.length < 5 && i < order.length;) {
    const batch = order.slice(i, i + (5 - out.length)); i += batch.length;
    const got = await Promise.all(batch.map(async ({ g, src, pos, spare }): Promise<StageGame | null> => {
      let p = await lit(g.slug, { art: src, pos });
      if (/^https?:/.test(p.art) && (await bare(p.art))) { if (!spare) return null; p = { art: spare, pos: "50% 30%" }; }
      return { slug: g.slug, name: g.name, src: p.art, pos: p.pos, field: ground(await vivid(p.art)), released: g.day, plats: g.plats, genres: g.genres.slice(0, 2), rating: g.rating ? Number(g.rating) : null };
    }));
    for (const x of got) if (x) out.push(x);
  }
  return out.length >= 3 ? out : [];
}
