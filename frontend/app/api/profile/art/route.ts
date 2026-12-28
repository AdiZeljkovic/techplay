import { NextResponse } from "next/server";
import { artOf } from "@/app/profile/[username]/art";

/* The pictures and colours for the games on the console, for a profile the server could not read (friends only) or a shelf that has
   changed since. It is asked for games by name and knows nothing about whose they are. */
export async function GET(req: Request) {
  const slugs = (new URL(req.url).searchParams.get("g") ?? "").split(",").filter((s) => /^[a-z0-9-]{1,200}$/i.test(s)).slice(0, 6);
  return NextResponse.json(await artOf(slugs), { headers: { "cache-control": "public, max-age=600" } });
}
