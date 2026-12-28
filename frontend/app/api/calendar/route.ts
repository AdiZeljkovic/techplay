import { NextResponse } from "next/server";
import { getCalendar, getDay } from "@/lib/calendar";
import { tones } from "@/app/calendar/tones";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = Object.fromEntries(new URL(req.url).searchParams);
  if (q.date) {
    const day = await getDay(q.date, q);
    if (!day) return NextResponse.json({ error: "unavailable" }, { status: 502 });
    /* the page shows a day's first games on the colour of the first one; the drawer reads the whole day */
    if (q.top) { const games = day.games.slice(0, Math.min(24, Number(q.top) || 12)); return NextResponse.json({ date: day.date, games, tones: await tones(games.slice(0, 1)) }); }
    return NextResponse.json(day);
  }
  const d = await getCalendar(q);
  return d ? NextResponse.json(d) : NextResponse.json({ error: "unavailable" }, { status: 502 });
}
