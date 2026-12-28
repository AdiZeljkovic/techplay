import { NextResponse } from "next/server";
import { getRecipe } from "@/lib/gw2";

/* One recipe with its tree, materials and overnight prices, read through the server */
export async function GET(req: Request) {
  const id = Number.parseInt(new URL(req.url).searchParams.get("id") ?? "", 10);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "bad" }, { status: 400 });
  const r = await getRecipe(id);
  return r?.item ? NextResponse.json(r) : NextResponse.json({ error: "gone" }, { status: 404 });
}
