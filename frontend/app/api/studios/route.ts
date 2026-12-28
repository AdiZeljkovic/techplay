import { NextResponse } from "next/server";
import { getStudios } from "@/lib/studios";
import { tinted } from "@/app/studios/data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const r = await getStudios(q);
  /* the new Studios page asks for each studio's colour too (?tint=1): the colour of its own mark */
  return NextResponse.json(q.tint ? { ...r, items: await tinted(r.items) } : r);
}
