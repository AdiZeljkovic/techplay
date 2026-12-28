import { NextResponse } from "next/server";
import { api } from "@/lib/api";
import { taste } from "@/lib/taste";
import { OWNER } from "../../../../profile/[username]/owner";

/* Public reads for the shelf and the Steam list, so filters can run without a page load. Only these paths pass. Taste compares a public shelf with the one account the prototype signs in as. */
const KINDS = new Set(["collection", "steam-achievements"]);

export async function GET(req: Request, { params }: { params: Promise<{ username: string; kind: string }> }) {
  const { username, kind } = await params;
  if (kind === "taste") {
    const [m, t] = await Promise.all([api<any>(`/users/${OWNER}`, 300), taste(OWNER, username)]);
    return NextResponse.json({ ...t, me: { name: m?.user?.display_name ?? OWNER, avatar: m?.user?.avatar_url ?? null, games: m?.stats?.games_count ?? 0, rank: m?.user?.rank?.name ?? null } });
  }
  if (!KINDS.has(kind)) return NextResponse.json({ error: "kind" }, { status: 404 });
  const r = await api(`/users/${encodeURIComponent(username)}/${kind}${new URL(req.url).search}`, 60);
  return r ? NextResponse.json(r) : NextResponse.json({ error: "none" }, { status: 502 });
}
