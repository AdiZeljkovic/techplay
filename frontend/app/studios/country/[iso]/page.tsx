import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../../premiere/premiere.css";
import "../../../premiere/head.css";
import "../../../premiere/home.css";
import "../../../_section/listing.css";
import "../../../games/games.css";
import "../../../games/game.css";
import "../../roster.css";
import { Foot } from "../../../premiere/Foot";
import { menusX } from "../../../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { Ld, listing, trail } from "@/components/Ld";
import { getMenus, PNAV } from "@/lib/premiere";
import { ORIGIN } from "@/lib/api";
import { ROBOTS_INDEX, shareImage } from "@/lib/seo";
import { getStudios, landName } from "@/lib/studios";
import { PeekHost } from "../../../games/Game";
import { Roster } from "../../Roster";
import { getLand } from "../../data";
import { the } from "../../words";

type P = { params: Promise<{ iso: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { iso } = await params, r = /^[a-z]{2}$/i.test(iso) ? await getStudios({ country: iso }) : null;
  const name = r ? landName(iso) ?? r.items[0]?.country : "";
  if (!name || (r?.ok && !r.items.length)) return { title: "Game studios" };
  const images = await shareImage(), title = `Game Studios in ${the(name)}: Full List`, description = `Game developers and publishers from ${the(name)}, the ones with the most games first. Open a studio for its games, release dates and history.`, at = `${ORIGIN}/studios/country/${iso.toLowerCase()}`;
  return { title, description, robots: ROBOTS_INDEX, alternates: { canonical: at }, openGraph: { title, description, url: at, type: "website", siteName: "TechPlay", images }, twitter: { card: "summary_large_image", title, description, images: images.map((x) => x.url) } };
}

/* Studios of one country: the Studios page held to that country (2026-12-24). The frame holds the country's studios with the
   most games on record, the bar carries the country's name and the search, the record is that country's and cannot leave it.
   It reads the same live list as production (the studio list by country). */
export default async function Country({ params, searchParams }: P) {
  const { iso } = await params, sp = await searchParams, one = (k: string) => [sp[k]].flat()[0], q = { q: one("q"), sort: one("sort") };
  if (!/^[a-z]{2}$/i.test(iso)) notFound();
  const sort = q.sort === "name" || q.sort === "founded" ? q.sort : "games", search = (q.q ?? "").trim().slice(0, 60);
  const [d, land] = await Promise.all([getMenus(), getLand(iso, { sort, search })]);
  if (!land) notFound();
  return (
    <Session>
      <Ld of={[listing(ORIGIN, `/studios/country/${land.iso.toLowerCase()}`, `Game studios in ${the(land.name)}`, land.first.items.map((x) => ({ name: x.name, href: `/studios/${x.slug}` }))), trail(ORIGIN, ["Game Studios", "/studios"], [land.name, `/studios/country/${land.iso.toLowerCase()}`])]} />
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <PeekHost><main id="main"><Roster houses={land.houses} lands={[]} first={land.first} q0={{ q: search, sort, country: land.iso }} land={{ iso: land.iso, name: land.name }} down={land.down} /></main></PeekHost>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
