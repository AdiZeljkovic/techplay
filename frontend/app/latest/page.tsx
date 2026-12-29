import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../premiere/plakat.css";
import "./feed.css";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { Ld, listing, trail } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { getMenus, PNAV } from "@/lib/premiere";
import { getCounts, getFeed, TYPES } from "@/lib/feed";
import { generatePageMetadata } from "@/lib/seo";
import { FeedPage } from "./Feed";

export const generateMetadata = () => generatePageMetadata("/latest", { title: "The Feed", description: "Everything TechPlay publishes in one stream — news, reviews, hardware and guides as they land." });

/* The Feed ("Okvir", chosen 2026-12-23), built from the front page's parts. The header and the footer are the front page's, at its width. */
export default async function Feed({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const q = await searchParams;
  const type = TYPES.some(([t]) => t === q.type) ? q.type ?? "" : "";
  const [d, f, counts] = await Promise.all([getMenus(), getFeed({ type }), getCounts()]);
  return (
    <Session>
      <Ld of={[listing(ORIGIN, "/latest", "Latest gaming news, reviews and guides", f.items.map((x) => ({ name: x.title, href: x.href }))), trail(ORIGIN, ["The Feed", "/latest"])]} />
      <div className="P feed">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main">
          <FeedPage key={type} first={f.items} last={f.last} total={f.total} type={type} counts={counts} />
        </main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
