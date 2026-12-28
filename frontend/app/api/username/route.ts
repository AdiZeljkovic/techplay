import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/* Is a gamertag free? The live site has no availability check, so this asks for the public profile:
   one there means taken, a 404 means nobody has it yet. Anything else is "cannot tell", never a guess. */
export async function GET(req: Request) {
  const u = (new URL(req.url).searchParams.get("u") ?? "").trim();
  if (!/^[A-Za-z0-9_-]{3,32}$/.test(u)) return NextResponse.json({ state: "invalid" });
  try {
    const r = await fetch(`https://api-beta.techplay.gg/api/v1/users/${encodeURIComponent(u)}`, { headers: { Accept: "application/json", "User-Agent": "techplay-redesign-prototype/1.0" }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    return NextResponse.json({ state: r.status === 404 ? "free" : r.ok || r.status === 403 ? "taken" : "unknown" });
  } catch { return NextResponse.json({ state: "unknown" }); }
}
