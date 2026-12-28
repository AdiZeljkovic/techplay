import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../latest/feed.css";
import "./advisor.css";
import { api } from "@/lib/api";
import { clean } from "@/lib/format";
import { vivid } from "@/lib/game";
import { getPremiere, ground, PNAV } from "@/lib/premiere";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { ME } from "../community/rules";
import { Deal, type Owned } from "./Deal";

export const metadata = { title: "What to play next: TechPlay" };

/* The member view reads a real public shelf. The live tool reads the signed-in player's own.
   Each game brings the colour of its own cover, the way a story on the front page does. */
async function getShelf() {
  const [c, u] = await Promise.all([api(`/users/${ME}/collection`, 900), api(`/users/${ME}`, 900)]);
  const seen = new Set<string>();
  const rows = ((c?.data ?? []) as any[]).filter((x) => x.game?.slug && !seen.has(x.game.slug) && seen.add(x.game.slug));
  const games: Owned[] = await Promise.all(rows.map(async (x) => ({
    slug: x.game.slug, name: clean(x.game.name), cover: x.game.cover_url ?? "", year: Number(String(x.game.released ?? "").slice(0, 4)) || null, rating: Number(x.game.rating ?? 0), genres: x.game.genres ?? [], status: x.status, hours: Number(x.hours_played ?? 0),
    field: ground(await vivid(x.game.cover_url ?? "")),
  })));
  const count = (s: string) => Number(((u?.collection_snapshot ?? []) as any[]).find((x) => x.status === s)?.count ?? 0);
  const library = ((u?.collection_snapshot ?? []) as any[]).filter((x) => !["wishlist", "favorites"].includes(x.status)).reduce((n, x) => n + Number(x.count ?? 0), 0);
  return { games, backlog: count("backlog"), playing: count("playing"), done: count("completed"), library };
}

export default async function Backlog() {
  const [d, shelf] = await Promise.all([getPremiere(), getShelf()]);
  return (
    <Session>
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main"><Deal shelf={shelf} /></main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
