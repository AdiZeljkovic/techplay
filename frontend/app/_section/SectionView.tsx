import { notFound, redirect } from "next/navigation";
import "../premiere/premiere.css";
import "../premiere/head.css";
import "../premiere/home.css";
import "../premiere/plakat.css";
import "./listing.css";
import "./section.css";
import { Foot } from "../premiere/Foot";
import { menusX } from "../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { Ld, listing, trail } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { getMenus, PNAV } from "@/lib/premiere";
import { getSection, paint } from "@/lib/section";
import { Folders, SectionPage, type GuideSet, type SectionData } from "./Section";

type Q = { section: string; cat?: string; page: number };

/* One page for the four sections ("Okvir", chosen for News 2026-12-23): the front page's hero, then the section's own categories.
   Reviews carry their scores, Guides lie in folders by game. Most read is not on any of them (asked 2026-12-23). */
export async function SectionView({ section, cat, page }: Q) {
  const d = await getSection(section, cat, page);
  if (!d) notFound();
  if (page > 1 && page > d.pages.last) redirect(d.base);
  const p = await getMenus();
  await paint([d.lead, ...d.rows].filter((x) => x?.img).slice(0, 6));
  const at = (cat?: string) => `/${d.section}${cat ? `/${cat}` : ""}`;
  const guides = d.section === "guides", reviews = d.section === "reviews";
  const data: SectionData = {
    kind: d.section as SectionData["kind"], title: d.name ?? d.c.title, cta: d.c.cta, base: d.base, up: d.cat ? { label: d.c.title, href: at() } : undefined,
    tabs: [{ name: "Everything", count: d.total, href: at(), on: !d.cat }, ...d.tabs.map((t: any) => ({ name: t.name as string, count: t.count as number, href: at(t.path), on: d.cat === t.path }))],
    lead: d.lead, rest: d.rows.filter((r) => r.slug !== d.lead?.slug), pages: d.pages,
  };
  /* a game's folder wears the picture of its newest guide */
  const sets: GuideSet[] = guides ? d.games.map((g) => ({ game: g.game, art: g.items.find((x) => x.img)?.img, items: g.items })) : [];
  const here = d.pages.current > 1 ? `${d.base}/page/${d.pages.current}` : d.base, shown = [d.lead, ...data.rest].filter((x) => !!x);
  return (
    <Session>
      <Ld of={[listing(ORIGIN, here, data.title, shown.map((x) => ({ name: x.title, href: x.href }))), trail(ORIGIN, [d.c.title, at()], ...(d.cat ? [[data.title, d.base] as [string, string]] : []))]} />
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
