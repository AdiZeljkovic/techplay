import { NextResponse } from "next/server";
import { peek } from "@/lib/games";
import { vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug");
  /* no answer from the API is not the same as no such game */
  const d = slug ? await peek(slug).catch(() => undefined) : null;
  if (d === undefined) return NextResponse.json({ error: "unavailable" }, { status: 502 });
  if (!d) return NextResponse.json({ error: "not found" }, { status: 404 });
  /* the quick look stands on the game's own colour, taken from its cover the way a game's page takes its colour */
  const field = ground(await vivid(d.cover ?? d.shots[0]?.src ?? ""));
  return NextResponse.json({ ...d, field });
}
