import { NextResponse } from "next/server";
import { getCalendar, getDay } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = Object.fromEntries(new URL(req.url).searchParams);
  if (q.date) {
    const day = await getDay(q.date, q);
    if (!day) return NextResponse.json({ error: "unavailable" }, { status: 502 });
    /* the page shows a day's first games; the drawer reads the whole day */
    if (q.top) { return NextResponse.json({ date: day.date, games: day.games.slice(0, Math.min(24, Number(q.top) || 12)) }); }
    return NextResponse.json(day);
  }
  const d = await getCalendar(q);
  return d ? NextResponse.json(d) : NextResponse.json({ error: "unavailable" }, { status: 502 });
}
