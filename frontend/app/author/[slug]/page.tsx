import { notFound } from "next/navigation";
import { shot } from "@/lib/shot";
import { DisplayAd } from "@/components/ads/AdSense";
import type { CSSProperties } from "react";
import "../../premiere/premiere.css";
import "../../premiere/head.css";
import "../../premiere/home.css";
import "../../_section/listing.css";
import "../../_section/section.css";
import "./author.css";
import { Foot } from "../../premiere/Foot";
import { menusX } from "../../premiere/MenusX";
import { Session } from "@/components/Session";
import { Header } from "@/components/Header";
import { SearchDialog } from "@/components/SearchDialog";
import { TabBar } from "@/components/Chrome";
import { getMenus, ground, PNAV } from "@/lib/premiere";
import { vivid } from "@/lib/game";
import { getAuthor } from "@/lib/section";
import { Ld } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { ROBOTS_INDEX, ROBOTS_NOINDEX } from "@/lib/seo";
import type { Metadata } from "next";
import { spans, Story, type SectionData } from "../../_section/Section";
import { Pager } from "../../_section/Parts";

type Q = { params: Promise<{ slug: string }>; searchParams: Promise<{ type?: string; page?: string }> };
const KINDS = ["news", "reviews", "tech", "guides"];
const read = async ({ params, searchParams }: Q) => { const { slug } = await params, s = await searchParams; return getAuthor(slug, KINDS.includes(s.type ?? "") ? s.type! : "all", Math.max(1, parseInt(s.page ?? "1") || 1)); };
export async function generateMetadata(q: Q): Promise<Metadata> {
  const d = await read(q); if (!d) return { title: "Author not found", robots: ROBOTS_NOINDEX };
  const a = d.author, title = a.role ? `${a.name}, ${a.role}` : `Articles by ${a.name}`, url = ORIGIN + d.base;
  const description = a.bio ? (a.bio.length > 155 ? `${a.bio.slice(0, 155).replace(/\s+\S*$/, "")}…` : a.bio) : `Read all articles by ${a.name}, ${a.role || "writer"} at TechPlay.`;
  return { title, description, alternates: { canonical: url }, robots: ROBOTS_INDEX, openGraph: { title, description, url, siteName: "TechPlay", type: "profile", images: a.avatar ? [{ url: a.avatar, alt: a.name }] : [] }, twitter: { card: "summary", title, description, images: a.avatar ? [a.avatar] : [] } };
}

const HEAD: Record<string, string> = { all: "Latest articles", news: "News", reviews: "Reviews", tech: "Hardware", guides: "Guides" };
const css = (v: Record<string, string>) => v as CSSProperties;

/* A writer's page (2026-12-23). It is the page of the author, not of the member: no profile cover behind it and no round profile
   picture over one. The top is the article's own author box grown to a page: a card on the colour of the writer's portrait with
   the role, the name and the bio, and in its darker bar what they write, which is also the filter. Under it their stories in the
   site's one card, rows that always close, pages that each have an address. What the page says is the portal's (AuthorController):
   who, since when, how much of each kind, the stories newest first, the way to the member's profile. */
export default async function Author(q: Q) {
  const d = await read(q);
  if (!d) notFound();
  const sp = await q.searchParams, type = KINDS.includes(sp.type ?? "") ? sp.type! : "all", a = d.author;
  const [p, tone] = await Promise.all([getMenus(), a.avatar ? vivid(a.avatar) : Promise.resolve("")]);
  const field = tone ? ground(tone) : "";
  const url = (t: string, n = 1) => `${d.base}${t !== "all" || n > 1 ? "?" : ""}${t !== "all" ? `type=${t}` : ""}${t !== "all" && n > 1 ? "&" : ""}${n > 1 ? `page=${n}` : ""}`;
  const initials = a.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  /* the first page opens on the two newest, set large; the rest close their rows as on the sections */
  const lead = d.pages.current === 1 && d.rows.length >= 5 ? 2 : 0;
  const cols = [...Array(lead).fill(6), ...spans(d.rows.length - lead)];
  const kind = (href: string) => { const k = href.split("?k=")[1] ?? "news"; return (k === "tech" ? "hardware" : k) as SectionData["kind"]; };
  const person = { "@context": "https://schema.org", "@type": "Person", name: a.name, url: ORIGIN + d.base, ...(a.avatar ? { image: a.avatar } : {}), ...(a.bio ? { description: a.bio } : {}), jobTitle: a.role || "Writer", worksFor: { "@type": "Organization", "@id": `${ORIGIN}/#organization`, name: "TechPlay" }, sameAs: [`${ORIGIN}/profile/${a.username}`, ...a.links] };
  return (
    <Session>
      <Ld of={person} />
      <div className="P feed hbn aut">
        <a className="skip" href="#main">Skip to content</a>
        <Header wide nav={PNAV} panels={menusX(p)} />
        <main id="main">
          <div className="wrap">
            <header className="aup" style={field ? css({ "--c": field }) : undefined}>
              <div className="aup__top">
                <span className="aup__p">{a.avatar ? <img src={shot(a.avatar, 256)} alt="" width={224} height={224} fetchPriority="high" /> : <i aria-hidden="true">{initials}</i>}</span>
                <div className="aup__x">
                  <div className="aup__hd">
                    {(a.role || a.joined) && <p className="aup__r">{a.role && <b>{a.role}</b>}{a.joined && <span>At TechPlay since {a.joined}</span>}</p>}
                    <h1>{a.name}</h1>
                  </div>
                  {a.bio && <p className="aup__b">{a.bio}</p>}
                </div>
              </div>
              <div className="aup__f">
                <nav className="fch aup__n" aria-label={`What ${a.name} writes`}>
                  {d.tabs.map(([k, l, n]) => <a key={k} href={url(k)} aria-current={type === k ? "page" : undefined}>{l}<small>{Number(n ?? 0).toLocaleString("en-GB")}</small></a>)}
                </nav>
                <p className="aup__l">
                  <a className="btn" href={`/profile/${a.username}`}>Player profile</a>
                  {a.links.map((l) => <a key={l} className="btn" href={l} rel="noopener noreferrer">{new URL(l).hostname.replace(/^www\./, "")}</a>)}
                </p>
              </div>
            </header>
          </div>
          <div className="wrap fbody">
            <div className="aul__h" id="articles">
              <h2>{HEAD[type]}</h2>
              {d.pages.current > 1 && <p>Page {d.pages.current} of {d.pages.last}</p>}
            </div>
            {d.rows.length > 0
              ? <div className={`fdg fdg--a${d.rows.length % 2 ? " fdg--odd" : ""}`}>{d.rows.map((x, i) => <Story key={x.slug} a={x} span={cols[i]} first={i === 0} kind={kind(x.href)} solo />)}</div>
              : <p className="hbn__0">Nothing published here yet. <a href={d.base}>See everything by {a.name}</a></p>}
            <Pager d={d} url={(n) => `${url(type, n)}#articles`} />
            <aside className="ad hbn__ad" aria-label="Advertisement"><DisplayAd /></aside>
          </div>
        </main>
        <Foot wide />
        <TabBar on="none" />
        <SearchDialog />
      </div>
    </Session>
  );
}
