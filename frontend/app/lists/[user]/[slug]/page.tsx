import "../../../_shared/wheel.css";
import "../../../_shared/base.css";
import "../../lists.css";
import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { Ld } from "@/components/Ld";
import { api, need, ORIGIN } from "@/lib/api";
import { clean } from "@/lib/format";
import { picture } from "@/lib/picture";
import { ROBOTS_NOINDEX } from "@/lib/seo";
import { Shell } from "../../../studios/Shell";
import { KIND } from "../../data";
import { tagPath } from "../../Made";
import { Social } from "./Social";
import { Talk } from "./Talk";
import { DisplayAd } from "@/components/ads/AdSense";

const TIER: Record<string, [string, string]> = { S: ["#DC143C", "#fff"], A: ["#F26B2B", "#16100C"], B: ["#F2BC2E", "#16120A"], C: ["#4CC38A", "#0C1510"], D: ["#5B8DEF", "#0C1018"], F: ["#716E82", "#fff"] };

type P = { params: Promise<{ user: string; slug: string }> };
type Item = { id: number; position: number; tier: string | null; note: string | null; game: { slug: string; name: string; released?: string; cover_url?: string } };

export const revalidate = 60;
const raw = (t: string) => { try { return decodeURIComponent(t); } catch { return t; } };
const pathOf = (user: string, slug: string) => `/users/${encodeURIComponent(raw(user))}/lists/${encodeURIComponent(raw(slug))}`;
const getList = cache(async (user: string, slug: string) => (await need(pathOf(user, slug), 60))?.data ?? null);
/* A removed account keeps its list, but not its old handle */
const byOf = (l: any, user: string) => { const u = String(l.user?.username ?? raw(user)); return { u, gone: u.startsWith("deleted_user_"), by: u.startsWith("deleted_user_") ? "a removed account" : clean(l.user?.display_name || u) }; };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { user, slug } = await params, l = await getList(user, slug);
  if (!l) return { title: "Game list", robots: ROBOTS_NOINDEX };
  const { u, gone, by } = byOf(l, user), name = clean(l.name), about = clean(l.description) || `${l.items_count} ${l.items_count === 1 ? "game" : "games"} picked by ${by} on TechPlay.`;
  /* a card that draws the arrangement and signs it */
  const url = `${ORIGIN}/lists/${encodeURIComponent(u)}/${l.slug}`, card = `${ORIGIN}/og/list?username=${encodeURIComponent(u)}&slug=${encodeURIComponent(l.slug)}`, title = `${name}, a game list by ${by}`;
  return {
    title, description: about, alternates: { canonical: url }, ...(gone ? { robots: ROBOTS_NOINDEX } : {}),
    openGraph: { title, description: about, url, images: [{ url: card, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description: about, images: [card] },
  };
}

/* A list someone published, read from the portal and laid out like the board that makes one */
export default async function ListPage({ params }: P) {
  const { user, slug } = await params, l = await getList(user, slug);
  if (!l) notFound();
  const { u, gone, by } = byOf(l, user), name = clean(l.name), path = `/lists/${encodeURIComponent(u)}/${l.slug}`;
  const cm = await api(`/game-lists/${l.id}/comments`, 60);
  const items = ((l.items ?? []) as Item[]).filter((x) => x.game?.slug).sort((a, b) => a.position - b.position);
  const board = l.list_type === "tier", tiers = board ? Object.keys(TIER).map((t) => [t, items.filter((x) => x.tier === t)] as const).filter(([, xs]) => xs.length) : [], rest = board ? items.filter((x) => !x.tier || !TIER[x.tier]) : [];
  const own = picture(l.cover_image), first = items[0]?.game?.cover_url, tags = (Array.isArray(l.tags) ? l.tags : []).map((t: any) => String(t)).filter(Boolean) as string[];
  const row = (x: Item, n?: number) => (
    <li key={x.id}>
      <a href={`/games/${x.game.slug}`}>
        {n !== undefined && <b className="lvw__n">{n}</b>}
        {x.game.cover_url && <img src={x.game.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" />}
        <span><strong>{clean(x.game.name)}</strong><small>{String(x.game.released ?? "").slice(0, 4)}</small>{x.note && <em>{clean(x.note)}</em>}</span>
      </a>
    </li>
  );
  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", ORIGIN], ["Game Lists", `${ORIGIN}/lists`], [name, ORIGIN + path]].map(([n, item], i) => ({ "@type": "ListItem", position: i + 1, name: n, item })) },
    { "@context": "https://schema.org", "@type": "ItemList", name, url: ORIGIN + path, ...(l.description ? { description: clean(l.description) } : {}), ...(gone ? {} : { author: { "@type": "Person", name: by, url: `${ORIGIN}/profile/${encodeURIComponent(u)}` } }), numberOfItems: items.length, itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: clean(x.game.name), url: `${ORIGIN}/games/${x.game.slug}` })) },
  ];
  return (
    <Shell>
      <Ld of={ld} />
      <main id="main" className="lst lvw">
        <div className="lst__bg" aria-hidden="true">{own ? <img src={own} alt="" className="is-art" /> : first ? <img src={first} alt="" referrerPolicy="no-referrer" /> : null}</div>
        <div className="wrap lvw__in">
          <div className="lvw__h">
            <a className="lob__g" href="/lists#made">Game Lists</a>
            <p className="frb__eb">{KIND[String(l.list_type)] ?? "List"}, by {gone ? by : <a href={`/profile/${encodeURIComponent(u)}`}>{by}</a>}</p>
            <h1>{name}</h1>
            {l.description && <p className="whl__b">{clean(l.description)}</p>}
            <p className="frb__n">{items.length} {items.length === 1 ? "game" : "games"}{l.has_spoilers ? ". Has spoilers" : ""}</p>
            {tags.length > 0 && <ul className="lvw__tags">{tags.map((t) => <li key={t}><a href={tagPath(t)}>{t}</a></li>)}</ul>}
            <Social id={l.id} by={u} path={path} read={pathOf(user, slug)} likes={Number(l.likes_count ?? 0)} />
            <a className="whl__go" href="/lists">Make your own</a>
          </div>
          {!items.length ? <p className="lvw__0">This list is empty for now.</p> : board ? (
            <div className="lvw__tiers">
              {tiers.map(([t, xs]) => <section key={t} className="lvw__t" aria-label={`Tier ${t}`} style={{ ["--c" as string]: TIER[t][0], ["--f" as string]: TIER[t][1] }}><b>{t}</b><ol className="lvw__l">{xs.map((x) => row(x))}</ol></section>)}
              {rest.length > 0 && <section aria-labelledby="lvw-un"><h2 id="lvw-un" className="lvw__un">Not placed yet</h2><ol className="lvw__l">{rest.map((x) => row(x))}</ol></section>}
            </div>
          ) : <ol className={`lvw__l${l.list_type === "genre" ? "" : " lvw__l--rank"}`}>{items.map((x, i) => row(x, l.list_type === "genre" ? undefined : i + 1))}</ol>}
          {items.length >= 5 && <aside className="ad adb" aria-label="Advertisement"><DisplayAd slim /></aside>}
          <div className="lvw__cm"><Talk id={l.id} first={cm?.data ?? []} author={u} off={l.allow_comments === false ? "The author turned comments off for this list." : undefined} empty="No comments yet. Say what this list got right, or what is missing." /></div>
        </div>
      </main>
    </Shell>
  );
}
