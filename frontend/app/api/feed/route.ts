import { NextResponse } from "next/server";
import { getFeed } from "@/lib/feed";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  return NextResponse.json(await getFeed({ type: q.get("type") ?? "", page: Math.max(1, Number(q.get("page")) || 1) }));
}
