import { NextResponse } from "next/server";
import { getMapDetail } from "@/app/gw2/insights";

/* One map's insights, read through the server so the browser never calls the API itself */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, m = await getMapDetail(Number.parseInt(q.get("id") ?? "", 10), (q.get("label") ?? "").slice(0, 60));
  return m ? NextResponse.json(m) : NextResponse.json({ error: "gone" }, { status: 404 });
}
