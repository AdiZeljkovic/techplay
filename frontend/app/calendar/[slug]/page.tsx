import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { ORIGIN } from "@/lib/api";
import { getCalendar } from "@/lib/calendar";
import { dayKey } from "@/lib/format";
import { monthKey, monthPath } from "@/lib/months";
import { ROBOTS_INDEX, shareImage } from "@/lib/seo";
import { CalendarView } from "../View";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/* "Games coming out in January 2027" is one of the most typed questions there is about games, and a month behind a filter could never
   be the answer to it. A month with next to nothing dated in it keeps its page and stays out of the index. */
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const key = monthKey((await params).slug);
  if (!key) return {};
  const [c, images] = await Promise.all([getCalendar({ month: key }), shareImage()]);
  if (!c) return { title: "Game Release Calendar" };
  const label = `${c.month.label} ${c.month.year}`, past = key < dayKey(new Date()).slice(0, 7), url = ORIGIN + monthPath(key);
  const names = [...new Set(c.days.flatMap((d) => d.games).map((g) => g.name))].filter((n) => n.length <= 26).slice(0, 2);
  const title = past ? `Games Released in ${label}: Every Date` : `New Games Coming Out in ${label}`;
  const description = `${past ? `What came out in ${label}` : `Game release dates for ${label}`}, day by day, on PC, PlayStation, Xbox and Nintendo${names.length ? `: ${names.join(", ")} and more` : ""}.`;
  return { title, description, robots: c.days.length >= 3 ? ROBOTS_INDEX : { index: false, follow: true }, alternates: { canonical: url }, openGraph: { title, description, url, type: "website", siteName: "TechPlay", images }, twitter: { card: "summary_large_image", title, description, images: images.map((x) => x.url) } };
}

/* Anything that is not a month is a release, and a release is its game: the countdown and the reminder live on the game's page now */
export default async function Month({ params, searchParams }: P) {
  const { slug } = await params, key = monthKey(slug);
  if (!key) permanentRedirect(`/games/${encodeURIComponent(slug)}`);
  const sp = await searchParams, one = (k: string) => [sp[k]].flat()[0];
  return <CalendarView own q={{ month: key, platform: one("platform"), genre: one("genre") }} />;
}
