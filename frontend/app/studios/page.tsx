import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../latest/feed.css";
import "../games/games.css";
import "../games/game.css";
import "./roster.css";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getPremiere, PNAV } from "@/lib/premiere";
import { getStudios } from "@/lib/studios";
import { PeekHost } from "../games/Game";
import { Roster } from "./Roster";
import { getRoster, tinted } from "./data";

export const metadata = { title: "Studios: TechPlay" };

type Q = { q?: string; sort?: string; country?: string };

export default async function StudiosPage({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  /* Studios: the front page's frame holding a studio, the list beside it "U boji" (chosen 2026-12-24), one bar in one row,
     the cartridges and the record. It reads the same live data as production. */
  const sort = q.sort === "name" || q.sort === "founded" ? q.sort : "games", country = /^[a-z]{2}$/i.test(q.country ?? "") ? (q.country as string).toUpperCase() : "", search = (q.q ?? "").trim().slice(0, 60);
  const [d, r, first] = await Promise.all([getPremiere(), getRoster(), getStudios({ sort, country, search }).then(async (f) => ({ items: await tinted(f.items), last: f.last }))]);
  return (
    <Session>
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <PeekHost><main id="main"><Roster houses={r.houses} lands={r.lands} first={first} q0={{ q: search, sort, country }} /></main></PeekHost>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
