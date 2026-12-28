import { NextResponse } from "next/server";
import { vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";
import { allowed } from "@/app/api/img/hosts";

/* A list wears the colour of its first game, an advisor's card the colour of its cover. The picture is read here, from the named hosts only. */
export async function GET(req: Request) {
  const at = allowed(new URL(req.url).searchParams.get("u") ?? "");
  if (!at) return NextResponse.json({ error: "host" }, { status: 403 });
  return NextResponse.json({ tone: ground(await vivid(at.href)) }, { headers: { "cache-control": "public, max-age=86400" } });
}
