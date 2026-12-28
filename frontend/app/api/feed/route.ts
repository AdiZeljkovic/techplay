import { NextResponse } from "next/server";
import { getFeed, TYPES } from "@/lib/feed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const type = q.get("type") ?? "";
  return NextResponse.json(await getFeed({ type: TYPES.some(([t]) => t === type) ? type : "", page: Math.min(9999, Math.max(1, Math.floor(Number(q.get("page"))) || 1)) }));
}
