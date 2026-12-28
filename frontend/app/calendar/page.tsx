import "../premiere/premiere.css";
import "../premiere/head.css";
import "../_story/article.css";
import "../_section/hub.css";
import "../premiere/home.css";
import "../latest/feed.css";
import "../games/games.css";
import "./calendar.css";
import "./road.css";
import "./almanac.css";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getCalendar, getDay, type CalQ } from "@/lib/calendar";
import { getMenus, PNAV } from "@/lib/premiere";
import { generatePageMetadata } from "@/lib/seo";
import { PeekHost } from "../games/Game";
import { Almanac } from "./Almanac";
import { tones } from "./tones";

export const generateMetadata = () => generatePageMetadata("/calendar", { title: "Game Release Calendar", description: "Every game launch in one place. Browse upcoming and past game releases by month and platform — PC, PlayStation, Xbox and Nintendo." });

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams, one = (k: string) => [sp[k]].flat()[0], q: CalQ = { month: one("month"), platform: one("platform"), genre: one("genre") };
  const [d, c] = await Promise.all([getMenus(), getCalendar({ month: q.month, platform: q.platform, genre: q.genre })]);
  /* The Release Calendar: "Kalendar" (chosen 2026-12-24): the front page's frame on top, one bar in one row, and one desk
     calendar in the chosen day's colour. It reads the same live data as production. */
  if (c) {
    /* The frame holds the front page's Coming up: the same games with the same pictures.
       The frame takes one game from each date first, so it reaches across the months instead of stopping at the nearest day. */
    const iso = (n: number) => new Date(Date.parse(`${c.today}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
    const rels = (d.releases as any[]).map((r) => ({ slug: r.slug as string, name: r.name as string, on: iso(Number(r.days)), plats: r.platforms === "TBC" ? "" : String(r.platforms ?? ""), art: r.art.src as string, pos: r.pos as string, field: r.field as string })).filter((r) => r.on >= c.today);
    const dates = [...new Set(rels.map((r) => r.on))], picked: typeof rels = [];
    for (let k = 0; picked.length < 5 && k < rels.length; k++) for (const on of dates) { const g = rels.filter((r) => r.on === on)[k]; if (g && picked.length < 5) picked.push(g); }
    const stage = picked.sort((a, b) => a.on.localeCompare(b.on)).map((x) => ({ slug: x.slug, name: x.name, src: x.art, pos: x.pos, field: x.field, on: x.on, plats: x.plats }));
    /* the frame opens on the game the calendar says most people follow */
    const lead = Math.max(0, stage.findIndex((x) => x.slug === c.led));
    const sel = c.days.find((x) => x.date >= c.today && x.games.length)?.date ?? c.days.find((x) => x.games.length)?.date ?? "";
    /* the chosen day arrives with the page: its first games, and the colour the day stands on (its first game's) */
    const top = sel ? (await getDay(sel, { platform: q.platform, genre: q.genre }))?.games.slice(0, 12) ?? null : null;
    const tones0 = await tones((top ?? []).slice(0, 1));
    return (
      <Session>
        <div className="P feed">
          <a className="skip" href="#main">Skip to content</a>
          <Header wide nav={PNAV} panels={menusX(d)} />
          <PeekHost><main id="main"><Almanac init={c} q0={{ platform: q.platform ?? "", genre: q.genre ?? "" }} stage={stage} lead={lead} day0={top ? { date: sel, games: top } : null} tones0={tones0} /></main></PeekHost>
          <Foot wide />
          <TabBar on="releases" />
          <SearchDialog />
        </div>
      </Session>
    );
  }
  /* the release feed is not answering */
  return (
    <Session>
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main" className="wrap em cal__e"><b>The calendar is unavailable</b><p>The release feed isn&rsquo;t answering right now.</p></main>
        <Foot wide />
        <TabBar on="releases" />
        <SearchDialog />
      </div>
    </Session>
  );
}
