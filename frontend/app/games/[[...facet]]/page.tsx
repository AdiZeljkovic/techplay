import { notFound } from "next/navigation";
import "../../premiere/premiere.css";
import "../../premiere/head.css";
import "../../_story/article.css";
import "../../_section/hub.css";
import "../../premiere/home.css";
import "../../latest/feed.css";
import "../games.css";
import "../game.css";
import "../gdb.css";
import { Foot } from "../../premiere/Foot";
import { menusX } from "../../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getPremiere, ground, PNAV, S } from "@/lib/premiere";
import { vivid } from "@/lib/game";
import { rim } from "@/lib/gamecolor";
import { facet, getGames, getShelves, type Q } from "@/lib/games";
import { Catalog } from "../Catalog";
import { GameFile } from "../GameFile";
import { stageOf } from "../stage";

type P = { params: Promise<{ facet?: string[] }>; searchParams: Promise<Q> };
export async function generateMetadata({ params }: P) {
  const path = (await params).facet ?? [];
  const own = path.length === 2 ? facet(path[0], path[1])?.heading : "";
  return { title: path.length === 1 ? `${path[0].split("-").map((w) => w[0]?.toUpperCase() + w.slice(1)).join(" ")}: TechPlay` : `${own || "Game Database"}: TechPlay` };
}

export default async function Games({ params, searchParams }: P) {
  const path = (await params).facet ?? [], sp = await searchParams;
  /* A game's own page: "Izlog" (chosen 2026-12-24, GameFile.tsx) */
  if (path.length === 1) return <GameFile slug={path[0]} />;
  const fc = facet(path[0], path[1]);
  if (!fc || path.length > 2) notFound();
  const KEYS = ["search", "genres", "platforms", "era", "status", "ordering"] as const;
  /* The Game Database is "Okvir" (chosen 2026-12-24): the front page's frame, one bar, the games as the front page's discs.
     It reads the same live lists as production, 24 games to a page (full rows of discs; Catalog.tsx asks for the same).
     A filter page (a platform, a genre, a tag, a year, a series) is the same page held to that one thing (2026-12-24): its
     name is the page's name, the frame holds the most popular games of the filter, and the list cannot leave it. */
  const lock: Q = Object.keys(fc.fixed).length ? fc.fixed : fc.q.genres ? { genres: fc.q.genres } : fc.q.platforms ? { platforms: fc.q.platforms } : {};
  const own = Object.keys(lock).length > 0;
  const init: Q = fc.q.ordering ? { ordering: fc.q.ordering } : {};
  for (const k of KEYS) if (sp[k] && !(k in lock) && !(k === "era" && lock.year_from)) init[k] = sp[k];
  const [d, shelves, first, stage] = await Promise.all([
    getPremiere(), getShelves(), getGames({ ...init, ...lock, size: "24" }),
    own ? stageOf(lock) : Promise.all((S.stage as any[]).slice(0, 5).map(async (x) => ({ ...x, field: ground(await vivid(x.src)) }))),
  ]);
  await rim(first.items);
  return (
    <Session>
      <div className="P feed gdbx">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main">
          <Catalog total={shelves.total} genres={shelves.genres} platforms={shelves.platforms} eras={shelves.eras} status={shelves.status} init={init} first={first} stage={stage}
            heading={own ? fc.heading : undefined} fixed={own ? lock : undefined} base={own ? `/games/${path[0]}/${path[1]}` : undefined} />
        </main>
        <Foot wide />
        <TabBar on="games" />
        <SearchDialog />
      </div>
    </Session>
  );
}
