import { api, need } from "@/lib/api";
import { ago, clean } from "@/lib/format";
import { picture } from "@/lib/picture";

/* Reader reviews: a score out of ten with words, written by a member about a game (GameRatingController). A game's own come
   from /games/{slug}/ratings, the newest from every game from /ratings/recent. */
export const SAY = ["", "Unplayable", "Awful", "Bad", "Weak", "Mixed", "Decent", "Good", "Great", "Superb", "Masterpiece"];
export type Card = { href: string; game?: { slug: string; name: string; cover?: string }; who: string; pic?: string | null; rating: number; when: string; text: string; replies?: number };
export type Review = Card & { username: string };

const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const one = (x: any, slug: string): Review => { const u = String(x.user?.username ?? ""); return { href: `/profile/${encodeURIComponent(u)}/review/${slug}`, username: u, who: clean(x.user?.display_name || x.user?.name || u), pic: picture(x.user?.avatar_url), rating: Number(x.rating ?? 0), when: ago(x.created_at), text: clean(x.review) }; };

/* One page of a game's ratings, as the API gives it: the readers' average and the reviews, newest first */
export const ratings = (slug: string, page = 1) => api(`/games/${encodeURIComponent(slug)}/ratings?page=${page}`, 60);
export const cards = (r: any, slug: string) => arr(r?.reviews?.data).filter((x) => x.review && x.user?.username).map((x) => one(x, slug));

export async function gameReviews(slug: string, pages = 1) {
  const out: Review[] = [];
  let total = 0;
  for (let page = 1; page <= pages; page++) {
    const r = await ratings(slug, page);
    total = Number(r?.reviews?.total ?? total);
    out.push(...cards(r, slug));
    if (!r?.reviews?.next_page_url) break;
  }
  return { items: out, total };
}

/* The same as a page to turn: what a reader came for, so an API that does not answer is an error and not an empty page */
export async function reviewPage(slug: string, page: number) {
  const r = await need(`/games/${encodeURIComponent(slug)}/ratings?page=${page}`, 60);
  return r ? { items: cards(r, slug), total: Number(r.reviews?.total ?? 0), last: Number(r.reviews?.last_page ?? 1) } : null;
}
export async function recentReviews(page: number) {
  const d = (await need(`/ratings/recent?limit=20&page=${page}`, 60))?.data;
  return { items: arr(d?.items).map((x): Review => ({ ...one(x, x.game.slug), game: { slug: x.game.slug, name: clean(x.game.name), cover: x.game.cover_url ?? undefined } })), total: Number(d?.pagination?.total ?? 0), last: Number(d?.pagination?.last_page ?? 1) };
}
