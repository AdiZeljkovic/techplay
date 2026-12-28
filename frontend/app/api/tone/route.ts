import { NextResponse } from "next/server";
import { vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";

/* A list wears the colour of its first game. The cover is read here, from the named picture hosts only. */
const HOSTS = new Set(["api-beta.techplay.gg", "cdn.mobygames.com", "images.igdb.com", "assets.nintendo.eu", "store-images.s-microsoft.com"]);

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("u") ?? "";
  let at: URL;
  try { at = new URL(raw); } catch { return NextResponse.json({ error: "bad" }, { status: 400 }); }
  if (at.protocol !== "https:" || !HOSTS.has(at.hostname)) return NextResponse.json({ error: "host" }, { status: 403 });
  return NextResponse.json({ tone: ground(await vivid(at.href)) }, { headers: { "cache-control": "public, max-age=86400" } });
}
