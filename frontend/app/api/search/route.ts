import { NextResponse } from "next/server";
import { api, SITE } from "@/lib/api";

/* Read-only proxy so the browser can use the live search. Results are cached per query. */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ results: [] });
  const e = encodeURIComponent(q);
  const [g, a] = await Promise.all([api(`/search/games?q=${e}`, 60), api(`/search/articles?q=${e}`, 60)]);
  const games = (g?.results ?? []).map((r: any) => ({ kind: "Game", title: r.title, sub: r.category, url: SITE + r.url, image: r.image }));
  const stories = (a?.results ?? []).map((r: any) => ({ kind: r.type === "reviews" ? "Review" : "Story", title: r.title, sub: r.category, url: SITE + r.url, image: r.image }));
  return NextResponse.json({ results: [...games, ...stories] });
}
