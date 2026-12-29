import "../premiere/premiere.css";
import "../premiere/head.css";
import "../_story/article.css";
import "../_section/hub.css";
import "../premiere/home.css";
import "../_section/listing.css";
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
import { ground, vivid } from "@/lib/colour";
import { getMenus, getReleases, PNAV } from "@/lib/premiere";
import { Ld, listing, trail } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { monthPath } from "@/lib/months";
import { PeekHost } from "../games/Game";
import { Almanac } from "./Almanac";

/* /calendar opens on this month; a month's own page (/calendar/january-2027) opens on that one and lists its games day by day under it */
export async function CalendarView({ q, own }: { q: CalQ; own?: boolean }) {
  const [d, c, soon] = await Promise.all([getMenus(), getCalendar({ month: q.month, platform: q.platform, genre: q.genre }), getReleases()]);
  /* The Release Calendar: "Kalendar" (chosen 2026-12-24): the front page's frame on top, one bar in one row, and one desk
     calendar on the site's red. It reads the same live data as production. */
  if (c) {
    /* The frame holds four games of the front page's Coming up, with the same pictures. Not the menus' releases: those are only three.
       The frame takes one game from each date first, so it reaches across the months instead of stopping at the nearest day. */
    const iso = (n: number) => new Date(Date.parse(`${c.today}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
    const rels = soon.map((r) => ({ slug: r.slug, name: r.name, on: iso(r.days), plats: r.platforms === "TBC" ? "" : r.platforms, art: r.art.src, pos: r.pos })).filter((r) => r.on >= c.today);
    const dates = [...new Set(rels.map((r) => r.on))], picked: typeof rels = [];
    for (let k = 0; picked.length < 4 && k < rels.length; k++) for (const on of dates) { const g = rels.filter((r) => r.on === on)[k]; if (g && picked.length < 4) picked.push(g); }
    const stage = await Promise.all(picked.sort((a, b) => a.on.localeCompare(b.on)).map(async (x) => ({ slug: x.slug, name: x.name, src: x.art, pos: x.pos, field: ground(await vivid(x.art)), on: x.on, plats: x.plats })));
    /* the frame opens on the game the calendar says most people follow */
    const lead = Math.max(0, stage.findIndex((x) => x.slug === c.led));
    const sel = c.days.find((x) => x.date >= c.today && x.games.length)?.date ?? c.days.find((x) => x.games.length)?.date ?? "";
    /* the chosen day arrives with the page: its first games */
    const top = sel ? (await getDay(sel, { platform: q.platform, genre: q.genre }))?.games.slice(0, 12) ?? null : null;
    const label = `${c.month.label} ${c.month.year}`, at = own ? monthPath(c.month.key) : "/calendar", name = own ? `Game release dates for ${label}` : "Game Release Calendar";
    return (
      <Session>
        <Ld of={[listing(ORIGIN, at, name, c.days.flatMap((x) => x.games).map((g) => ({ name: g.name, href: `/games/${g.slug}` }))), trail(ORIGIN, ["Release Calendar", "/calendar"], ...(own ? [[label, at] as [string, string]] : []))]} />
        <div className="P feed">
          <a className="skip" href="#main">Skip to content</a>
          <Header wide nav={PNAV} panels={menusX(d)} />
          <PeekHost><main id="main"><Almanac own={own} init={c} q0={{ platform: q.platform ?? "", genre: q.genre ?? "" }} stage={stage} lead={lead} day0={top ? { date: sel, games: top } : null} /></main></PeekHost>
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
