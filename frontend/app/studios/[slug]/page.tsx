import { shot } from "@/lib/shot";
import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { notFound } from "next/navigation";
import "../../premiere/premiere.css";
import "../../premiere/head.css";
import "../../_story/article.css";
import "../../_section/hub.css";
import "../../premiere/home.css";
import "../../_section/listing.css";
import "../../games/games.css";
import "../../games/game.css";
import "../../games/gdb.css";
import "../roster.css";
import "../../_story/story.css";
import "../../games/gamefile.css";
import "../../games/gamepage.css";
import "../studiofile.css";
import { Foot } from "../../premiere/Foot";
import { menusX } from "../../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { ORIGIN } from "@/lib/api";
import { clean } from "@/lib/format";
import { vivid } from "@/lib/game";
import { rim } from "@/lib/gamecolor";
import { getMenus, ground, PNAV } from "@/lib/premiere";
import { ROBOTS_INDEX } from "@/lib/seo";
import { flagship, getStudio, studioRecord } from "@/lib/studios";
import { Row } from "../../games/Catalog";
import { crumbs, Ld } from "../../games/Ld";
import { bare, lit } from "../data";
import { the } from "../words";
import { PeekHost, Story } from "../../games/Game";
import { Showcase, type Shown } from "../Showcase";
import { ratio } from "@/lib/shape";
import { Family as Kinfolk } from "../Family";
import { DisplayAd } from "@/components/ads/AdSense";

/* A studio's own page: the game page in "Izlog" (GameFile.tsx, gamepage.css), piece for piece (asked 2026-12-24: "dizajnirati
   kao stranicu jedne igre i obrisati versus"). Everything is read as before (lib/studios.ts: the record, the games it
   developed and published, its family, the site's stories).
     the band     the top of the page stands on the colour of the chosen game's picture and fades into the dark ground
     the name     where the studio sits, what it is called, who owns it (with the owner's mark) and since when; beside it,
                  over the games' column, the plate: how many games it developed on a white disc, and the way to them
     the frame    the studio's mark on a colour, beside it one of its games; the games stand beside the frame and change it
     the card     laid low across the page with the chosen game's box standing on it and the facts of the record; on its
                  darker bar one sentence on its family and the studio's own site
   Under it, as on the game page, the page reads top to bottom and no part is a card: the record's text with the family
   beside it in the side card (Family.tsx: a card with no colour, rows, a darker bar), the next best rated games as the front page's cartridges, the studio's games on shelves
   of discs (asked 2026-12-24: "s obzirom da su igre, koristi dizajn diskova") and the site's stories as the Latest card.
   Left out on purpose: Versus (taken off at the user's word), the five bars of "studio stats", the track of signature games,
   the key prompts, the sound switch and "Follow" (the portal has none). The page before this is in
   _obrisano/2026-12-24/studio-page-izlog-prije, the first round in studio-page-varijante-1. */

type P = { params: Promise<{ slug: string }> };
/* A studio with one game and nothing written about it keeps its page and stays out of the index: the record says which (indexable) */
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await studioRecord((await params).slug);
  if (!s) return { title: "Studio not found" };
  const name = clean(s.name), at = `${ORIGIN}/studios/${s.slug}`, since = s.founded ? String(s.founded).slice(0, 4) : "", words = clean(s.description);
  /* what the record holds comes first, because that is what a studio is looked up for; its own words follow while there is room */
  const made = Number(s.developed_count ?? 0), put = Number(s.published_count ?? 0), few = (n: number) => `${n} ${n === 1 ? "game" : "games"}`;
  const lead = [made && `developed ${few(made)}`, put && `published ${made ? put : few(put)}`].filter(Boolean).join(" and ");
  const fact = `${name}${s.country?.name || since ? ` (${[s.country?.name, since && `founded ${since}`].filter(Boolean).join(", ")})` : ""}${lead ? ` ${lead}` : ""}.`, room = 155 - fact.length - 1;
  const description = !words || room < 40 ? `${fact} See them with release dates, platforms and ratings.` : `${fact} ${words.length > room ? `${words.slice(0, room - 1).replace(/\s+\S*$/, "")}…` : words}`;
  /* the share card is drawn (app/og/studio): a mark on its own is a small logo in the middle of nothing */
  const card = { url: `${ORIGIN}/og/studio?slug=${encodeURIComponent(s.slug)}`, width: 1200, height: 630, alt: name };
  return { title: `${name} Games, Release Dates and Studio History`, description, alternates: { canonical: at }, robots: s.indexable ? ROBOTS_INDEX : { index: false, follow: true }, openGraph: { title: name, description, url: at, type: "website", siteName: "TechPlay", images: [card] }, twitter: { card: "summary_large_image", title: name, description, images: [card.url] } };
}
/* The @id is the one a game's page gives this company, so the two are read as the same studio */
const firm = (s: Record<string, any>) => { const at = `${ORIGIN}/studios/${s.slug}`; return { "@context": "https://schema.org", "@type": "Organization", "@id": `${at}#organization`, mainEntityOfPage: at, name: clean(s.name), ...(s.description ? { description: clean(s.description) } : {}), ...(s.logo_url ? { logo: s.logo_url } : {}), ...(s.website ? { url: s.website } : {}), ...(s.founded ? { foundingDate: String(s.founded).slice(0, 4) } : {}), ...(s.country?.alpha2 ? { address: { "@type": "PostalAddress", addressCountry: s.country.alpha2 } } : {}), ...(s.parent ? { parentOrganization: { "@type": "Organization", "@id": `${ORIGIN}/studios/${s.parent.slug}#organization`, name: clean(s.parent.name) } } : {}) }; };

const STATE: Record<string, string> = { defunct: "Closed", merged: "Merged", renamed: "Renamed" };
const css = (v: Record<string, string>) => v as CSSProperties;
const num = (n: number) => n.toLocaleString("en-GB");

const Globe = () => <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.500 2.700 3.800 5.700 3.800 9s-1.300 6.300-3.800 9c-2.500-2.700-3.800-5.700-3.800-9S9.500 5.700 12 3Z" /></svg>;

export default async function StudioPage({ params }: P) {
  const { slug } = await params;
  const s = await getStudio(slug);
  if (!s) notFound();
  /* an ad stands only on a studio's page that is worth indexing: the same answer the page's robots line gives */
  const worth = !!(await studioRecord(slug))?.indexable;

  const d = await getMenus();
  /* The games that stand with the frame: the one the house list names, when it has a picture, then the studio's own best
     rated (no re-releases). A picture too dark, or a logo on black, gives way to another of the same game; a game left with
     only a logo is passed over. Only the first is called what the studio is "known for". */
  const shown = async (slug: string, cur: { art: string; pos: string }) => { const p = await lit(slug, cur); return (await bare(p.art)) ? null : p; };
  const plain = (await Promise.all(s.signature.filter((g) => g.art && !/expansion|\bdlc\b|\bpass\b/i.test(g.name)).sort((x, y) => Number(y.rating ?? 0) - Number(x.rating ?? 0)).slice(0, 11)
    .map(async (g) => { const p = await shown(g.slug, { art: g.art as string, pos: g.pos }); return p ? { ...g, art: p.art, pos: p.pos } : null; }))).filter((g): g is NonNullable<typeof g> => !!g);
  const named = s.art && s.star && s.star.slug === flagship(s.slug) ? await shown(s.star.slug, { art: s.art, pos: s.pos }) : null;
  const every = [...s.signature, ...s.best, ...s.career, ...s.published];
  const star = named && s.star ? every.find((g) => g.slug === s.star?.slug) : undefined;
  const own = named && s.star ? { slug: s.star.slug, name: s.star.name, art: named.art, pos: named.pos, cover: star?.cover, year: star?.year ?? "", plats: star?.plats ?? "" } : null;
  const line = [...(own ? [own] : []), ...plain.filter((g) => g.slug !== own?.slug).map((g) => ({ slug: g.slug, name: g.name, art: g.art as string, pos: g.pos, cover: g.cover, year: g.year, plats: g.plats }))];
  const known = !!own;
  /* beside the frame six, four or two, as on the game page; the four after them stand as cartridges, and when there are not
     enough for both, eight or nine games give four to each */
  const n = line.length, thumbs = n >= 10 ? 6 : n >= 8 ? 4 : n >= 6 ? 6 : n >= 4 ? 4 : n >= 2 ? 2 : 0;
  const games: Shown[] = await Promise.all(line.slice(0, Math.max(1, thumbs)).map(async (g) => {
    const [hue, r] = await Promise.all([vivid(g.art), g.cover ? ratio(g.cover) : Promise.resolve(.75)]);
    return { slug: g.slug, name: g.name, art: g.art, pos: g.pos, cover: g.cover, shape: r > 1.2 ? "wide" : r < .66 || r > .86 ? "odd" : "", year: g.year || undefined, plats: g.plats ? g.plats.split(/\s*\u00B7\s*/).filter(Boolean).slice(0, 4) : [], field: ground(hue) } as Shown;
  }));
  const field = games[0]?.field ?? ground(await vivid(s.logo ?? ""));
  const rated = line.slice(thumbs, thumbs + 4);
  const carts = thumbs > 0 && rated.length === 4 ? await Promise.all(rated.map(async (g) => ({ ...g, field: ground(await vivid(g.art)) }))) : [];
  const news = s.news.filter((a) => a.img).slice(0, 4);
  const latest = [...s.career].reverse().filter((g) => !/\bpass\b|\bdlc\b/i.test(g.name)).slice(0, 12);
  /* the shelves are discs, as games are everywhere on the site: each rim takes the colour of its own cover */
  await Promise.all([rim(latest), rim(s.soon), rim(s.published)]);

  const paras = s.text ? s.text.split(/\n{2,}/).filter(Boolean) : [];
  const facts: [string, ReactNode][] = [];
  if (s.country) facts.push(["Country", s.iso ? <a key="c" href={`/studios/country/${s.iso.toLowerCase()}`}>{s.country}</a> : s.country]);
  if (s.founded) facts.push(["Founded", s.founded]);
  if (s.parent) facts.push(["Part of", <a key="p" href={`/studios/${s.parent.slug}`}>{s.parent.name}</a>]);
  if (STATE[s.status]) facts.push(["Status", <span key="s">{STATE[s.status]}{s.changed ? ` in ${s.changed}` : ""}{s.became && <>, now <a href={`/studios/${s.became.slug}`}>{s.became.name}</a></>}</span>]);
  /* one sentence the record supports: who owns the studio, and what it owns */
  const tree = !!s.parent || s.subs.length > 0 || s.sisters.length > 0;
  const kids = s.subs.length ? `${s.subs.length} ${s.subs.length === 1 ? "studio" : "studios"}` : "";
  const up = s.parent ? (s.sisters.length ? `One of ${s.sisters.length + 1} studios owned by ${s.parent.name}` : `Owned by ${s.parent.name}`) : "";
  const family = tree ? (up ? (kids ? `${up}, and owns ${kids} itself.` : `${up}.`) : `Owns ${kids}.`) : "";
  const Facts = facts.length > 0 ? <dl className="gysh__f">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : undefined;
  const Bar = family || s.website ? (
    <div className="gysh__bar">
      {family && <p className="stf__fam">{family} <a href="#family">See the family</a></p>}
      {s.website && <div className="gmf__st stf__site"><a href={s.website} rel="noopener noreferrer"><Globe />Official site</a></div>}
    </div>
  ) : undefined;
  const by: ReactNode[] = [];
  if (s.parent) by.push(<span key="p" className="gyk__dev">{s.parent.logo && <i className="gyk__lg"><img src={s.parent.logo} alt="" referrerPolicy="no-referrer" /></i>}<span>Part of <a href={`/studios/${s.parent.slug}`}>{s.parent.name}</a></span></span>);
  /* since when, and what became of it: one piece, so that on a phone it stands whole under the owner */
  const since = [s.founded && `Since ${s.founded}`, STATE[s.status] && `${STATE[s.status]}${s.changed ? ` in ${s.changed}` : ""}`].filter(Boolean).join(" \u00B7 ");
  if (since) by.push(<span key="f">{since}</span>);

  /* the plate beside the name, where a game's page has its rating: how many games the studio developed (a publisher: how
     many it published) on a white disc, and the way down to them */
  const count = s.dev || s.pub, said = count ? num(count) : "";
  const what = s.dev ? "Developed" : "Published";
  const also = s.dev && s.pub ? `and ${num(s.pub)} published` : count === 1 ? "game in the database" : "games in the database";
  const jump = latest.length ? "#stf-new" : s.soon.length ? "#stf-soon" : s.published.length ? "#stf-pub" : "";
  const plate = count ? (
    <div className="gyk__sc">
      <span className={`gyk__d gmf__leaf${said.length > 3 ? " is-5" : said.length > 2 ? " is-3" : ""}`} aria-hidden="true"><b>{said}</b></span>
      <p className="gyk__x"><span className="sr">{said} {count === 1 ? "game" : "games"} {what.toLowerCase()}{s.dev && s.pub ? `, ${also}` : ""}</span><b aria-hidden="true">{what}</b><small aria-hidden="true">{also}</small></p>
      {jump && <a className="track" href={jump}>See the games</a>}
    </div>
  ) : null;
  const Title = (
    <div className={`gyk${plate ? "" : " is-solo"}`}>
      <div className="gyk__say">
        <nav className="sycr" aria-label="Breadcrumb"><a href="/studios">Studios</a>{s.country && <span>{s.country}</span>}</nav>
        <h1 className={s.name.length > 34 ? "long" : undefined}>{s.name}</h1>
        {by.length > 0 && <p className="gyk__by">{by}</p>}
      </div>
      {plate}
    </div>
  );

  const Family = tree ? (
    <section className="gys gysd stf__kin" id="family" aria-labelledby="stf-f">
      <Kinfolk name={s.name} parent={s.parent} sisters={s.sisters} subs={s.subs} />
    </section>
  ) : null;
  const About = paras.length > 0 ? (
    <section className="gys gyab" aria-labelledby="stf-a">
      <h2 id="stf-a">About</h2>
      <Story paras={paras} />
    </section>
  ) : null;

  return (
    <Session>
      <Ld d={firm(await studioRecord(slug))} /><Ld d={crumbs(ORIGIN, [["Home", "/"], ["Game Studios", "/studios"], [s.name, `/studios/${s.slug}`]])} />
      <div className="P sty gmf gy gy--a stf">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <PeekHost>
          <main id="main" style={css({ "--c": field })}>
            <Showcase studio={s.name} logo={s.logo} games={games} thumbs={thumbs} known={known} field={field} title={Title} facts={Facts} bar={Bar} />

            {(About || Family) && (
              <div className="wrap gya__body">
                <div className={`gya__two${About && Family ? "" : " is-solo"}`}>{About}{Family}</div>
              </div>
            )}

            {carts.length > 0 && (
              <section className="wrap gmf__sec stf__best" aria-labelledby="stf-b">
                <h2 id="stf-b">Also highly rated</h2>
                <ol className="ctg stc">
                  {carts.map((g) => (
                    <li key={g.slug} style={css({ "--c": g.field })}>
                      <a href={`/games/${g.slug}`}>
                        <span className="ctg__l">
                          <span className="ctg__p"><img src={shot(g.art, 640)} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ objectPosition: g.pos }} /></span>
                          <span className="ctg__x"><b>{g.name}</b><small>{[g.year, g.plats].filter(Boolean).join(" \u00B7 ") || "\u00A0"}</small></span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <Row id="stf-new" title="Latest games" items={latest} mark="new" />
            <Row id="stf-soon" title="Coming up" items={s.soon} mark="ahead" />
            <Row id="stf-pub" title={`Published by ${s.name}`} items={s.published} />

            {news.length > 0 && (
              <section className="wrap gmf__sec" aria-labelledby="stf-n">
                <h2 id="stf-n">On TechPlay</h2>
                <div className={`lte lte--row gmf__news n${news.length}`}>
                  {news.map((a) => (
                    <a className="lte__c" key={a.href} href={a.href}>
                      <span className="lte__p"><img src={shot(a.img, 640)} alt="" loading="lazy" referrerPolicy="no-referrer" /></span>
                      <span className="lte__x"><small className="lte__k"><strong>News</strong>{a.when && <span>{a.when}</span>}</small><b>{a.title}</b></span>
                    </a>
                  ))}
                </div>
              </section>
            )}
            {worth && <aside className="wrap ad gmf__ad adb--end" aria-label="Advertisement"><DisplayAd /></aside>}
          </main>
        </PeekHost>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
