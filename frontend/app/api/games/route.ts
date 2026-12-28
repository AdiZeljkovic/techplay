import { NextResponse } from "next/server";
import { getGames } from "@/lib/games";
import { rim, tone } from "@/lib/gamecolor";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = Object.fromEntries(new URL(req.url).searchParams), r = await getGames(q);
  if (q.tone) await tone(r.items);
  if (q.rim) await rim(r.items);
  return NextResponse.json(r);
}
