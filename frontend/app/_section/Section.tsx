import { Fragment, type ReactNode } from "react";
import { DisplayAd } from "@/components/ads/AdSense";
import type { Item } from "@/lib/section";
import type { PSlide } from "@/lib/premiere";
import { shot } from "@/lib/shot";
import { HeroFrame } from "../premiere/HeroFrame";
import { HeroPhone } from "../premiere/HeroPhone";
import { Pager } from "./Parts";

/* A section's page: News, Reviews, Hardware and Guides ("Okvir", chosen for News 2026-12-23 out of three whole-page candidates,
   then given to the other three). It is built from the front page's parts: the front page's hero holds the lead and the next four, the bar with
   the section's categories stays while the page moves, and the stories come in rows that always close. Every story is the Latest
   card; a review carries its score on the red disc and its verdict in words. Guides lie in the front page's folders, one per game.
   What the page is stays the portal's: the lead, the categories with their counts, pages that each have an address. */
export type SectionData = {
  kind: "news" | "reviews" | "hardware" | "guides";
  title: string; cta: string; base: string;
  up?: { label: string; href: string };
  tabs: { name: string; count?: number; href: string; on: boolean }[];
  lead?: Item; rest: Item[];
  pages: { current: number; last: number };
};
export type GuideSet = { game: string; art?: string; items: Item[] };
const nf = (n: number) => n.toLocaleString("en-GB");
const KIND = { news: "News", reviews: "Review", hardware: "Hardware", guides: "Guide" };

/* Rows that always close: rows of three first, then rows of four. A count no pair of rows fits ends on an even split. */
export function spans(n: number, wide = 3, narrow = 4): number[] {
  for (let a = 0; a * wide <= n; a++) if ((n - a * wide) % narrow === 0) return [...Array(a * wide).fill(12 / wide), ...Array(n - a * wide).fill(12 / narrow)];
  const full = Math.floor(n / wide) * wide, rest = n - full;
  return [...Array(full).fill(12 / wide), ...Array(rest).fill(12 / rest)];
}

/* `solo`: a page where every story is by the same writer (the author's page) leaves the byline off the card */
export function Story({ a, span, first, kind, solo }: { a: Item; span: number; first: boolean; kind: SectionData["kind"]; solo?: boolean }) {
  const size = span === 12 ? "is-w" : span === 6 ? "is-h" : span === 4 ? "is-m" : "";
  /* a review says its verdict first, then where it is filed; every other story says where it is filed */
  const label = a.score != null && a.word ? <>{a.word}{a.label && <i>{a.label}</i>}</> : a.label || KIND[kind];
  return (
    <a className={`lte__c${size ? ` ${size}` : ""}${first ? " is-f" : ""}`} href={a.href}>
      <span className="lte__p">{a.img && <img src={shot(a.img, span >= 6 ? 1080 : 640)} alt="" loading="lazy" />}{a.score != null && <i className="sc"><b>{a.score.toFixed(1)}</b></i>}</span>
      <span className="lte__x">
        <small className="lte__k"><strong>{label}</strong><span>{a.when}</span></small>
        <b>{a.title}</b>
        {span >= 6 && a.dek && <em className="hdk">{a.dek}</em>}
        {!solo && span >= 4 && a.author && <small className="lte__by">{a.avatar && <img src={shot(a.avatar, 64)} alt="" width={24} height={24} loading="lazy" />}<span>{a.author}</span>{span >= 6 && a.read && <i>{a.read}</i>}</small>}
      </span>
    </a>
  );
}

/* Guides by game: the front page's folders, here with every guide of the page. A game with more than one guide takes two thirds
   of a row, and the last folder of a row that would stay open takes what is left. */
const LEVEL: Record<string, number> = { beginner: 1, intermediate: 2, advanced: 3 };
const Lv = ({ d }: { d?: string }) => { const lv = LEVEL[d ?? ""] ?? 0; return lv > 0 ? <span className="lv"><span aria-hidden="true">{[1, 2, 3].map((k) => <i key={k} className={k <= lv ? "on" : undefined} />)}</span>{d}</span> : null; };
export function Folders({ sets }: { sets: GuideSet[] }) {
  const cols: number[] = [];
  let left = 3;
  sets.forEach((s, i) => {
    let w = Math.min(s.items.length > 1 ? 2 : 1, left);
    if (i === sets.length - 1) w = left;
    cols.push(w); left -= w; if (left === 0) left = 3;
  });
  return (
    <div className="fd">
      {sets.map((s, i) => (
        <section className={`fd__c${cols[i] > 1 ? " is-wide" : ""}${cols[i] === 3 ? " is-full" : ""}`} key={s.game} aria-label={`${s.game} guides`}>
          <h3 className="fd__t"><b>{s.game}</b><small>{s.items.length === 1 ? "1 guide" : `${s.items.length} guides`}</small></h3>
          <div className="fd__b">
            <div className="fd__f">
              <span className="fd__p">{s.art && <img src={shot(s.art, 640)} alt="" loading="lazy" />}</span>
              <ul>{s.items.map((g) => <li key={g.slug}><a href={g.href}><b>{g.title}</b><Lv d={g.difficulty} /></a></li>)}</ul>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

/* `children` replaces the rows of cards (Guides lay their stories in folders); `after` stands under the pages */
export function SectionPage({ d, children, after }: { d: SectionData; children?: ReactNode; after?: ReactNode }) {
  const all = d.lead ? [d.lead, ...d.rest] : d.rest;
  /* the hero needs a list to stand beside the picture: with fewer than four stories they all go in the rows */
  const five = d.lead?.img ? all.filter((x) => x.img).slice(0, 5) : [];
  const pick = five.length >= 4 ? five : [];
  const rest = all.filter((x) => !pick.includes(x));
  const slides: PSlide[] = pick.map((x, k) => ({ id: x.slug, type: x.score != null ? "Review" : x.label || KIND[d.kind], title: x.title, short: x.title, dek: x.dek, art: shot(x.img as string, k ? 1080 : 1200), thumb: shot(x.img as string, 384), pos: "50% 30%", tall: x.tall, color: "#1A1420", field: x.amb, href: x.href, cta: d.cta, ...(x.score != null ? { score: x.score, word: x.word } : {}) }));
  const sp = spans(rest.length);
  /* a strip after the first row of cards, when at least one more row follows it */
  let row = 0;
  for (let w = 0; row < sp.length && w < 12; row++) w += sp[row];
  const mid = rest.length - row >= 3 ? row : -1;
  const none = all.length === 0;
  return (
    <>
      {slides.length > 0 && <div className="top"><HeroFrame slides={slides} /><HeroPhone slides={slides} /></div>}
      <div className={`${slides.length > 0 ? "fbar" : "fbar fbar--top"}${d.tabs.length > 6 ? " fbar--many" : ""}`}>
        <div className="wrap fbar__in">
          {d.up && <a className="hup" href={d.up.href}>{d.up.label}</a>}
          <h1>{d.title}</h1>
          <nav className="fch" aria-label={`Filter ${d.up?.label ?? d.title}`}>{d.tabs.map((t) => <a key={t.href} href={t.href} aria-current={t.on ? "page" : undefined}>{t.name}{t.count != null && <small>{nf(t.count)}</small>}</a>)}</nav>
        </div>
      </div>
      <div className="wrap fbody">
        <h2 className="sr">{d.kind === "guides" ? "Guides by game" : "Latest"}</h2>
        {none
          ? <p className="hbn__0">{d.kind === "guides" ? "No guides at this level yet." : "Nothing published here yet."}{d.up && <> <a href={d.up.href}>See everything in {d.up.label}</a></>}</p>
          : children ?? (rest.length > 0 && <div className={`fdg fdg--a${rest.length % 2 ? " fdg--odd" : ""}`}>{rest.map((a, i) => <Fragment key={a.slug}>{i === mid && <aside className="ad fdg__ad" aria-label="Advertisement"><DisplayAd slim /></aside>}<Story a={a} span={sp[i]} first={i === 0} kind={d.kind} /></Fragment>)}</div>)}
        <Pager d={d} />
        {after}
        <aside className="ad hbn__ad" aria-label="Advertisement"><DisplayAd /></aside>
      </div>
    </>
  );
}
