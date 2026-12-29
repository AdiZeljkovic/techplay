import "../../gw2.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InArticleAd } from "@/components/ads/AdSense";
import { Ld } from "@/components/Ld";
import { getGuide, getGuides } from "@/lib/gw2";
import { Shell } from "../../../studios/Shell";
import { AccountHost } from "../../Account";
import { ART } from "../../art";
import { Page } from "../../Frame";
import { GuideNav } from "../../GuideNav";
import { day } from "../../hero";
import { crumbs, guideArticle } from "../../jsonld";
import { Chain, Personal } from "../../Personal";
import { splitForAd } from "../../prose";

export const revalidate = 3600;
export const dynamicParams = true;
export const generateStaticParams = () => [];

type P = { params: Promise<{ family: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { family, slug } = await params, g = await getGuide(family, slug);
  if (!g) return { title: "Not found", robots: { index: false, follow: false } };
  const description = g.seo.description ?? undefined;
  return { title: g.seo.title, description, keywords: g.seo.keywords, alternates: { canonical: g.path }, openGraph: { title: g.seo.title, description, type: "article", images: g.hero_image ? [{ url: g.hero_image }] : undefined } };
}

export default async function GuidePage({ params }: P) {
  const { family, slug } = await params, [g, guides] = await Promise.all([getGuide(family, slug), getGuides()]);
  if (!g) notFound();
  const next = Object.entries(g.next_steps ?? {}), sources = g.sources ?? [], [first, rest] = splitForAd(g.body ?? "");
  return (
    <Shell><AccountHost>
      <Ld of={[guideArticle(g), crumbs(["Guild Wars 2", "/gw2/database"], [g.title, g.path])]} />
      <Page art={ART[g.family] ?? "guides"} on="Guides" title={g.title} line={g.standfirst} ad side={<GuideNav guides={guides} on={g.title} />}>
        <div className="gw__g">
          <div className="gw__col c8">
          <article className="pl gtx">
            <div dangerouslySetInnerHTML={{ __html: first }} />
            {rest && <><aside className="ad" aria-label="Advertisement"><InArticleAd /></aside><div dangerouslySetInnerHTML={{ __html: rest }} /></>}
          </article>
          {!!g.chain?.length && <Chain of={g.personalise_as} items={g.chain} />}
          </div>
          <div className="gw__col c4">
            {g.personalise_as && <Personal of={g.personalise_as} />}
            {next.length > 0 && <nav className="pl" aria-label="Where to go from here"><h2>Where next</h2><ul className="ls ls--n">{next.map(([t, h]) => <li key={h}><div><b><a href={h}>{t}</a></b></div></li>)}</ul></nav>}
            {(sources.length > 0 || g.wiki?.url) && <section className="pl"><h2>Sources</h2>{sources.length > 0 && <ul className="ls ls--n">{sources.map((s, i) => <li key={s.url ?? i}><div><b>{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a> : s.label}</b><small>{s.kind_label}, {day(s.checked_at) ? `checked ${day(s.checked_at)}` : "not checked yet"}</small></div></li>)}</ul>}{g.wiki?.url && <p className="tyr__lk"><a href={g.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a></p>}{(day(g.updated_at) || day(g.reviewed_at)) && <p className="tyr__fine">{[day(g.updated_at) && `Updated ${day(g.updated_at)}`, day(g.reviewed_at) && `reviewed ${day(g.reviewed_at)}`].filter(Boolean).join(", ")}.</p>}</section>}
          </div>
        </div>
      </Page>
    </AccountHost></Shell>
  );
}
