import { cache } from "react";
import type { Metadata } from "next";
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
import { getMenus, ground, PNAV, S } from "@/lib/premiere";
import { ORIGIN } from "@/lib/api";
import { clean } from "@/lib/format";
import { record, vivid } from "@/lib/game";
import { rim } from "@/lib/gamecolor";
import { facet, getGames, getSeries, getShelves, plain, type Q } from "@/lib/games";
import { generatePageMetadata, ROBOTS_INDEX } from "@/lib/seo";
import { Catalog } from "../Catalog";
import { sayFacet, saySeries } from "../facets";
import { GameFile } from "../GameFile";
import { crumbs, Ld } from "../Ld";
import { stageOf } from "../stage";

type P = { params: Promise<{ facet?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/* What a filter page is held to, in the words the list is asked with */
const held = (fc: NonNullable<ReturnType<typeof facet>>): Q => (Object.keys(fc.fixed).length ? fc.fixed : fc.q.genres ? { genres: fc.q.genres } : fc.q.platforms ? { platforms: fc.q.platforms } : {});
/* The first games of a list, asked for once a render: the page draws them and its metadata only wants to know that there are some */
const first = cache((q: string) => getGames(JSON.parse(q)));
const share = (at: string, title: string, description: string, img?: { url: string; alt: string }): Metadata => ({
  description, alternates: { canonical: at },
  openGraph: { title, description, url: at, type: "website", siteName: "TechPlay", ...(img ? { images: [img] } : {}) },
  twitter: { card: "summary_large_image", title, description, ...(img ? { images: [img.url] } : {}) },
});

/* A game's title, and a description cut at the end of a sentence. A game nobody has described gets one put together from its
   record, and stays out of the index until somebody does. */
async function aboutGame(slug: string): Promise<Metadata> {
  const g = (await record(slug))?.game;
  if (!g) return { title: "Game not found" };
  const name = clean(g.name), year = g.released ? String(g.released).slice(0, 4) : "", words = plain(g.description), told = words.length > 50, dev = g.developers?.[0], on: string[] = (g.platforms ?? []).slice(0, 3);
  const cut = words.slice(0, 200), end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  const description = told ? (words.length <= 155 ? words : end > 80 ? cut.slice(0, end + 1) : `${cut.slice(0, 155).trimEnd()}…`)
    : `${[name, year && `(${year})`, dev && `developed by ${dev}`].filter(Boolean).join(" ")}${on.length ? `, on ${on.join(", ")}` : ""}. ${g.esrb_rating?.name ? `Rated ${g.esrb_rating.name}. ` : ""}Explore details, screenshots and more on TechPlay.`;
  const title = year ? `${name} (${year})` : name;
  return {
    title, ...share(`${ORIGIN}/games/${g.slug}`, `${title} — TechPlay`, description, g.cover_url ? { url: g.cover_url, alt: `${name} cover` } : undefined),
    keywords: [...(g.genres ?? []), ...(g.platforms ?? []).slice(0, 4), ...(g.tags ?? []).slice(0, 5), name, year, dev, "game", "review", "rating"].filter(Boolean),
    robots: told ? ROBOTS_INDEX : { index: false, follow: false },
  };
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const [kind, value, over] = (await params).facet ?? [];
  if (!kind) return generatePageMetadata("/games", { title: "All Games", description: "Discover the latest games, reviews, and release dates on TechPlay." });
  if (!value) return aboutGame(kind);
  const fc = facet(kind, value), series = kind === "series" ? await getSeries(value) : null;
  if (!fc || over || (kind === "series" && !series)) return { title: "Not found" };
  const s = series ? saySeries(series) : sayFacet(kind, value), got = s.own && !series ? await first(JSON.stringify({ ...held(fc), size: "24" })) : null;
  /* empty takes a page out of the index; an API that did not answer does not */
  const index = s.own && !(got?.ok && got.items.length === 0);
  return { title: s.title, ...share(`${ORIGIN}/games/${kind}/${series?.slug ?? value}`, `${s.title} — TechPlay`, s.description), keywords: s.keywords, robots: index ? ROBOTS_INDEX : { index: false, follow: true } };
}

export default async function Games({ params, searchParams }: P) {
  const path = (await params).facet ?? [], sp = await searchParams;
  /* A game's own page: "Izlog" (chosen 2026-12-24, GameFile.tsx) */
  if (path.length === 1) return <GameFile slug={path[0]} />;
  const fc = facet(path[0], path[1]);
  if (!fc || path.length > 2) notFound();
  /* a word that is no series is not a series with nothing in it */
  const series = path[0] === "series" ? await getSeries(path[1]) : null;
  if (path[0] === "series" && !series) notFound();
  const KEYS = ["search", "genres", "platforms", "era", "status", "ordering"] as const;
  /* The Game Database is "Okvir" (chosen 2026-12-24): the front page's frame, one bar, the games as the front page's discs.
     It reads the same live lists as production, 24 games to a page (full rows of discs; Catalog.tsx asks for the same).
     A filter page (a platform, a genre, a tag, a year, a series) is the same page held to that one thing (2026-12-24): its
     name is the page's name, the frame holds the most popular games of the filter, and the list cannot leave it. */
  const lock = held(fc), own = Object.keys(lock).length > 0;
  const init: Q = fc.q.ordering ? { ordering: fc.q.ordering } : {};
  for (const k of KEYS) { const v = [sp[k]].flat()[0]; if (v && !(k in lock) && !(k === "era" && lock.year_from)) init[k] = v; }
  const [d, shelves, got, stage] = await Promise.all([
    getMenus(), getShelves(), first(JSON.stringify({ ...init, ...lock, size: "24" })),
    own ? stageOf(lock) : Promise.all((S.stage as any[]).slice(0, 5).map(async (x) => ({ ...x, field: ground(await vivid(x.src)) }))),
  ]);
  await rim(got.items);
  const base = own ? `/games/${path[0]}/${path[1]}` : "/games", s = series ? saySeries(series) : own ? sayFacet(path[0], path[1]) : null;
  const list = s && (series
    ? { "@type": "VideoGameSeries", name: series.name, numberOfEpisodes: series.games_count, ...(series.genres.length ? { genre: series.genres } : {}), ...(series.platforms.length ? { gamePlatform: series.platforms } : {}), hasPart: got.items.map((g) => ({ "@type": "VideoGame", name: g.name, url: `${ORIGIN}/games/${g.slug}`, ...(g.day ? { datePublished: g.day } : {}) })) }
    : { "@type": "CollectionPage", name: s.title });
  return (
    <Session>
      {s && <><Ld d={{ "@context": "https://schema.org", ...list, description: s.description, url: ORIGIN + base }} /><Ld d={crumbs(ORIGIN, [["Home", "/"], ["Games", "/games"], [s.h1, base]])} /></>}
      <div className="P feed gdbx">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main">
          <Catalog key={base + JSON.stringify(init)} total={shelves.total} genres={shelves.genres} platforms={shelves.platforms} eras={shelves.eras} status={shelves.status} init={init} first={got} stage={stage}
            heading={series ? (/\bseries$/i.test(series.name) ? series.name : `${series.name} series`) : own ? fc.heading : undefined} fixed={own ? lock : undefined} base={own ? base : undefined} />
        </main>
        <Foot wide />
        <TabBar on="games" />
        <SearchDialog />
      </div>
    </Session>
  );
}
