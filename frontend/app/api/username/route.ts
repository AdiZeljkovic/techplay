import { NextResponse } from "next/server";
import { getServerApiUrl, serverHeaders } from "@/lib/api";

export const dynamic = "force-dynamic";

/* Is a gamertag free? The API has no availability check, so this asks for the public profile:
   one there means taken, a 404 means nobody has it yet. Anything else is "cannot tell", never a guess. */
export async function GET(req: Request) {
  const u = (new URL(req.url).searchParams.get("u") ?? "").trim();
  if (!/^[A-Za-z0-9_-]{3,32}$/.test(u)) return NextResponse.json({ state: "invalid" });
  try {
    const r = await fetch(`${getServerApiUrl()}/users/${encodeURIComponent(u)}`, { headers: serverHeaders(), signal: AbortSignal.timeout(8000), cache: "no-store" });
    return NextResponse.json({ state: r.status === 404 ? "free" : r.ok || r.status === 403 ? "taken" : "unknown" });
  } catch { return NextResponse.json({ state: "unknown" }); }
}
