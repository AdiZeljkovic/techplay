import { NextResponse } from "next/server";
import { getGames, type Q } from "@/lib/games";
import { rim } from "@/lib/gamecolor";

export const dynamic = "force-dynamic";

/* what the catalogue's filters send, and nothing longer than a filter is */
const KEYS = ["search", "genres", "platforms", "era", "status", "ordering", "tags", "series", "year_from", "year_to", "page", "size", "min_rating"] as const;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams, q: Q = {};
  for (const k of KEYS) { const v = sp.get(k)?.trim().slice(0, 80); if (v) q[k] = v; }
  if (Number(q.size) > 60) q.size = "60";
  const r = await getGames(q);
  if (sp.get("rim")) await rim(r.items);
  return NextResponse.json(r);
}
