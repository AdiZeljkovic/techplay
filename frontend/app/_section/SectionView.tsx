import { notFound, redirect } from "next/navigation";
import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../latest/feed.css";
import "./section.css";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getPremiere, ground, PNAV } from "@/lib/premiere";
import { vivid } from "@/lib/game";
import { getSection, paint } from "@/lib/section";
import { Folders, SectionPage, type GuideSet, type SectionData } from "./Section";

type Q = { section: string; cat?: string; page: number };

/* One page for the four sections ("Okvir", chosen for News 2026-12-23): the Feed's page with the section's own categories.
   Reviews carry their scores, Guides lie in folders by game. Most read is not on any of them (asked 2026-12-23). */
export async function SectionView({ section, cat, page }: Q) {
  const d = await getSection(section, cat, page);
  if (!d) notFound();
  if (page > 1 && page > d.pages.last) redirect(d.base);
  const p = await getPremiere();
  await paint([d.lead, ...d.rows]);
  const at = (cat?: string) => `/${d.section}${cat ? `/${cat}` : ""}`;
  const guides = d.section === "guides", reviews = d.section === "reviews";
  const data: SectionData = {
    kind: d.section as SectionData["kind"], title: d.name ?? d.c.title, cta: d.c.cta, base: d.base, up: d.cat ? { label: d.c.title, href: at() } : undefined,
    tabs: [{ name: "Everything", count: d.total, href: at(), on: !d.cat }, ...d.tabs.map((t: any) => ({ name: t.name as string, count: t.count as number, href: at(t.path), on: d.cat === t.path }))],
    lead: d.lead, rest: d.rows.filter((r) => r.slug !== d.lead?.slug), pages: d.pages,
  };
  /* a game's folder wears the colour of its picture: the game's own art where the site has it, else its newest guide's */
  const sets: GuideSet[] = guides ? await Promise.all(d.games.map(async (g) => { const art = (g.art as string | undefined) ?? g.items.find((x) => x.img)?.img; return { game: g.game, art, field: ground(await vivid(art ?? "")), items: g.items }; })) : [];
  return (
    <Session>
      <div className="P feed hbn">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(p)} />
        <main id="main">
          <SectionPage
            key={`${d.base}${d.pages.current}`}
            d={data}
            after={reviews && !d.cat && d.pages.current === 1 ? (
              /* Reviews by members live on their own page; the section only shows the way there */
              <section className="hrd" aria-labelledby="h-rdr">
                <div><h2 id="h-rdr">From readers</h2><p>What members say about the games they finished, newest first.</p></div>
                <a className="btn" href="/reader-reviews">All reader reviews</a>
              </section>
            ) : undefined}
          >
            {guides && sets.length > 0 ? <Folders sets={sets} /> : undefined}
          </SectionPage>
        </main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
