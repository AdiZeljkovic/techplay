import { NextResponse } from "next/server";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";

/* Owner's rule: only games with a cover and a rating. The top 20,000 by rating, one random page of it.
   With filters (genres, platforms, era as year_from/year_to, min_rating) it draws from that slice of the catalogue instead. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams, f = new URLSearchParams();
  for (const k of ["genres", "tags", "platforms", "year_from", "year_to", "min_rating", "status"]) { const v = sp.get(k); if (v) f.set(k, v); }
  let pages = 1000;
  if (f.size) {
    const head = await api(`/games?ordering=-popularity&page_size=20&page=1&${f}`, 300);
    pages = Math.max(1, Math.min(50, Math.ceil(Number(head?.count ?? 0) / 20)));
  }
  const page = 1 + Math.floor(Math.random() * pages);
  const r = await api(`/games?ordering=${f.size ? "-popularity" : "-rating"}&page_size=20&page=${page}${f.size ? `&${f}` : ""}`, 0);
  const pool: any[] = (r?.results ?? []).filter((g: any) => g.cover_url && g.rating);
  const g = pool[Math.floor(Math.random() * pool.length)];
  if (!g) return NextResponse.json({});
  return NextResponse.json({ slug: g.slug, name: g.name, cover: g.cover_url, year: g.released ? String(g.released).slice(0, 4) : null, rating: g.rating ? Number(g.rating).toFixed(1) : null });
}
