import { notFound } from "next/navigation";
import "../../../premiere/premiere.css";
import "../../../premiere/head.css";
import "../../../premiere/home.css";
import "../../../latest/feed.css";
import "../../../games/games.css";
import "../../../games/game.css";
import "../../roster.css";
import { Foot } from "../../../premiere/Foot";
import { menusX } from "../../../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getPremiere, PNAV } from "@/lib/premiere";
import { getStudios, landName } from "@/lib/studios";
import { PeekHost } from "../../../games/Game";
import { Roster } from "../../Roster";
import { getLand } from "../../data";

type P = { params: Promise<{ iso: string }>; searchParams: Promise<{ q?: string; sort?: string }> };

export async function generateMetadata({ params }: P) {
  const { iso } = await params;
  const name = /^[a-z]{2}$/i.test(iso) ? landName(iso) ?? (await getStudios({ country: iso })).items[0]?.country : "";
  return { title: `${name ? `Studios in ${name}` : "Studios"}: TechPlay` };
}

/* Studios of one country: the Studios page held to that country (2026-12-24). The frame holds the country's studios with the
   most games on record, the bar carries the country's name and the search, the record is that country's and cannot leave it.
   It reads the same live list as production (the studio list by country). */
export default async function Country({ params, searchParams }: P) {
  const { iso } = await params, q = await searchParams;
  if (!/^[a-z]{2}$/i.test(iso)) notFound();
  const sort = q.sort === "name" || q.sort === "founded" ? q.sort : "games", search = (q.q ?? "").trim().slice(0, 60);
  const [d, land] = await Promise.all([getPremiere(), getLand(iso, { sort, search })]);
  if (!land) notFound();
  return (
    <Session>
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
