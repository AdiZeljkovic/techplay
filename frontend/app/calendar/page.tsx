import type { Metadata } from "next";
import { ORIGIN } from "@/lib/api";
import { monthPath } from "@/lib/months";
import { generatePageMetadata } from "@/lib/seo";
import { CalendarView } from "./View";

type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const ask = async ({ searchParams }: P) => { const sp = await searchParams, one = (k: string) => [sp[k]].flat()[0]; return { month: one("month"), platform: one("platform"), genre: one("genre") }; };

export async function generateMetadata(p: P): Promise<Metadata> {
  const m = await generatePageMetadata("/calendar", { title: "Game Release Calendar", description: "Every game launch in one place. Browse upcoming and past game releases by month and platform — PC, PlayStation, Xbox and Nintendo." });
  /* the address months had before they got their own */
  const { month } = await ask(p);
  return month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? { ...m, alternates: { canonical: ORIGIN + monthPath(month) } } : m;
}

export default async function CalendarPage(p: P) { return <CalendarView q={await ask(p)} />; }
