import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../../premiere/premiere.css";
import "../../premiere/head.css";
import "../../_story/article.css";
import "../../_section/hub.css";
import "../../premiere/home.css";
import "../../_section/listing.css";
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
import { clean, dayKey, platformLine } from "@/lib/format";
import { known, record, vivid } from "@/lib/game";
import { rim } from "@/lib/gamecolor";
import { facet, getGames, getSeries, getShelves, plain, type Q } from "@/lib/games";
import { generatePageMetadata, ROBOTS_INDEX, ROBOTS_NOT_GOOGLE, shareImage } from "@/lib/seo";
import { listing } from "@/components/Ld";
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
/* The order a list opens in. "Best" is a claim about scores, so those pages are ranked by them; what is not out yet has none and
   goes by how many people look it up; a series is told in the order it came out. */
const order = (fc: NonNullable<ReturnType<typeof facet>>, kind?: string, value?: string) => fc.q.ordering ?? (!kind || (kind === "year" && Number(value) > new Date().getFullYear()) ? undefined : "-rating");
/* Past the first page a list is one link after another, so that every game on it can be reached without a script. Forty of them, and
   then nobody is served by another. */
const DEEP = 40;
const pageOf = (v: string | string[] | undefined) => Math.max(1, Math.min(500, parseInt([v].flat()[0] ?? "", 10) || 1));
/* "Name (2017): Time to Beat, System Requirements": what the page answers, as much of it as a result has room for */
const TITLE = 60 - " | TechPlay".length;
const said = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : l[0]);
function fit(base: string, join: string, has: (string | false | undefined)[]) {
  const got: string[] = [];
  for (const x of has) if (x && `${base}${join}${said([...got, x])}`.length <= TITLE) got.push(x);
  return got.length ? `${base}${join}${said(got)}` : base;
}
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
  /* when and where come first: that is what most people look a game up for */
  const day = g.released ? dayKey(new Date(g.released)) : "", soon = !day || day > dayKey(new Date()), when = known(day, g.release_precision), places = platformLine(g.platforms ?? []).replace("TBC", "").replace(/\s*·\s*/g, ", ");
  const lead = day ? `${soon ? "Coming" : "Released"} ${when}${places ? ` ${soon ? "to" : "on"} ${places}` : ""}. ` : places ? `In development for ${places}. ` : "", room = 155 - lead.length;
  const cut = words.slice(0, room + 1), end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  const description = told ? lead + (words.length <= room ? words : end > 60 ? cut.slice(0, end + 1) : `${cut.slice(0, room - 1).replace(/\s+\S*$/, "").replace(/[\s,;:–—-]+$/, "")}…`)
    : `${[name, year && `(${year})`, dev && `developed by ${dev}`].filter(Boolean).join(" ")}${on.length ? `, on ${on.join(", ")}` : ""}. ${g.esrb_rating?.name ? `Rated ${g.esrb_rating.name}. ` : ""}Explore details, screenshots and more on TechPlay.`;
  const b = await record(slug), films = (g.videos ?? []).length > 0, shots = (b?.screenshots ?? []).length > 0;
  const needs = ((g.attributes ?? []) as any[]).some((a) => /minimum|required|recommended/i.test(a.attribute_category_name)), long = Number(g.time_to_beat?.normally ?? g.time_to_beat?.hastily ?? 0) > 0;
  const title = soon ? fit(name, " ", [!!day && "Release Date", films && "Trailer", places !== "" && "Platforms", shots && "Screenshots"])
    : fit(year ? `${name} (${year})` : name, name.includes(":") ? " - " : ": ", [long && "Time to Beat", needs && "System Requirements", "Release Date", shots && "Screenshots"]);
  return {
    title, ...share(`${ORIGIN}/games/${encodeURIComponent(g.slug)}`, title, description, g.cover_url ? { url: g.cover_url, alt: `${name} cover` } : undefined),
    keywords: [...(g.genres ?? []), ...(g.platforms ?? []).slice(0, 4), ...(g.tags ?? []).slice(0, 5), name, year, dev, "game", "review", "rating"].filter(Boolean),
    robots: !told ? { index: false, follow: false } : g.for_google === false ? ROBOTS_NOT_GOOGLE : ROBOTS_INDEX,
  };
}

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const [kind, value, over] = (await params).facet ?? [], page = value || !kind ? pageOf((await searchParams).page) : 1;
  if (!kind) {
    const m = await generatePageMetadata("/games", { title: "All Games", description: "Discover the latest games, reviews, and release dates on TechPlay." });
    return page > 1 ? { ...m, title: `Game Database, page ${page}`, alternates: { canonical: `${ORIGIN}/games?page=${page}` }, robots: page > DEEP ? { index: false, follow: true } : m.robots } : m;
  }
  if (!value) return aboutGame(kind);
  const fc = facet(kind, value), series = kind === "series" ? await getSeries(value) : null;
  if (!fc || over || (kind === "series" && !series)) return { title: "Not found" };
  const s = series ? saySeries(series) : sayFacet(kind, value), got = s.own && !series ? await first(JSON.stringify({ ...(order(fc, kind, value) ? { ordering: order(fc, kind, value) } : {}), ...held(fc), size: "24", page: String(page) })) : null;
  /* empty takes a page out of the index; an API that did not answer does not */
  const index = s.own && page <= DEEP && !(got?.ok && got.items.length === 0), images = await shareImage(), at = `${ORIGIN}/games/${kind}/${series?.slug ?? value}${page > 1 ? `?page=${page}` : ""}`, title = page > 1 ? `${s.h1}, page ${page}` : s.title;
  return { title, ...share(at, title, s.description, images[0]), keywords: s.keywords, robots: index ? ROBOTS_INDEX : { index: false, follow: true } };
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
  const start = order(fc, path[0], path[1]), page = pageOf(sp.page), init: Q = start ? { ordering: start } : {};
  for (const k of KEYS) { const v = [sp[k]].flat()[0]; if (v && !(k in lock) && !(k === "era" && lock.year_from)) init[k] = v; }
  const [d, shelves, got, stage] = await Promise.all([
    getMenus(), getShelves(), first(JSON.stringify({ ...init, ...lock, size: "24", page: String(page) })),
    own ? stageOf(lock) : Promise.all((S.stage as any[]).slice(0, 5).map(async (x) => ({ ...x, field: ground(await vivid(x.src)) }))),
  ]);
  await rim(got.items);
  const base = own ? `/games/${path[0]}/${path[1]}` : "/games", s = series ? saySeries(series) : own ? sayFacet(path[0], path[1]) : null;
  const list = s && (series
    ? { "@type": "VideoGameSeries", name: series.name, numberOfEpisodes: series.games_count, ...(series.genres.length ? { genre: series.genres } : {}), ...(series.platforms.length ? { gamePlatform: series.platforms } : {}), hasPart: got.items.map((g) => ({ "@type": "VideoGame", name: g.name, url: `${ORIGIN}/games/${g.slug}`, ...(g.day ? { datePublished: g.day } : {}) })) }
    : listing(ORIGIN, base, s.h1, got.items.map((g) => ({ name: g.name, href: `/games/${g.slug}` }))));
  return (
    <Session>
      {s && <><Ld d={{ "@context": "https://schema.org", ...list, description: s.description, url: ORIGIN + base }} /><Ld d={crumbs(ORIGIN, [["Home", "/"], ["Games", "/games"], [s.h1, base]])} /></>}
      <div className="P feed gdbx">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(d)} />
        <main id="main">
          <Catalog key={base + JSON.stringify(init) + page} page={page} order={start} total={shelves.total} genres={shelves.genres} platforms={shelves.platforms} eras={shelves.eras} status={shelves.status} init={init} first={got} stage={stage}
            heading={series ? (/\bseries$/i.test(series.name) ? series.name : `${series.name} series`) : own ? (s?.own ? s.h1 : fc.heading) : undefined} fixed={own ? lock : undefined} base={own ? base : undefined} />
        </main>
        <Foot wide />
        <TabBar on="games" />
        <SearchDialog />
      </div>
    </Session>
  );
}
