import { NextResponse } from "next/server";
import { getStudio, getStudios } from "@/lib/studios";
import { tinted } from "@/app/studios/data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = Object.fromEntries(new URL(req.url).searchParams);
  if (q.slug) { const s = await getStudio(q.slug, !q.light); return s ? NextResponse.json(s) : NextResponse.json({ error: "not found" }, { status: 404 }); }
  const r = await getStudios(q);
  /* the new Studios page asks for each studio's colour too (?tint=1): the colour of its own mark */
  return NextResponse.json(q.tint ? { ...r, items: await tinted(r.items) } : r);
}
