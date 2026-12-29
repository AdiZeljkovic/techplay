import { shot } from "@/lib/shot";
import type { ReactNode } from "react";
import { Mx } from "./Mx";
import { SITE } from "@/lib/premiere";
import { toolArt } from "@/lib/nav";

/* The folders under the navigation (2026-12-22, redrawn after the coloured folders were refused).
   One anatomy: an index with a cursor on the left; on the right closed cards with a
   framed picture, the card the site's stories already wear (Latest), every one of them dark.
   Nothing here is typed in: stories, counts, releases and studios all come from getMenus(). */
const PLATFORMS: [string, string][] = [["PC", "/games/platform/pc"], ["PlayStation", "/games/platform/playstation"], ["PS5", "/games/platform/ps5"], ["Xbox", "/games/platform/xbox"], ["Nintendo", "/games/platform/nintendo"], ["Switch", "/games/platform/switch"], ["Mobile", "/games/platform/mobile"]];
const COUNTRIES: [string, string][] = [["United States", "us"], ["Japan", "jp"], ["United Kingdom", "gb"], ["Germany", "de"], ["France", "fr"], ["Canada", "ca"]];
const nf = (n: number) => n.toLocaleString("en-GB");

/* The story card: picture in its frame, a line with the kind and the day, the title, and one more line where there is one */
function Card({ href, img, pos, label, stamp, score, title, sub }: { href: string; img: string; pos?: string; label?: string; stamp?: string; score?: number; title: string; sub?: string }) {
  return (
    <a className="mxc" href={href}>
      <span className="mxc__p">
        <img src={shot(img, 640)} alt="" loading="lazy" referrerPolicy="no-referrer" style={pos ? { objectPosition: pos } : undefined} />
        {score != null && <i className="sc"><b>{score.toFixed(1)}</b></i>}
      </span>
      <span className="mxc__x">
        {(label || stamp) && <small className="mxc__k"><strong>{label}</strong>{stamp && <span>{stamp}</span>}</small>}
        <b>{title}</b>
        {sub && <i>{sub}</i>}
      </span>
    </a>
  );
}

const Side = ({ title, links }: { title: string; links: [string, string][] }) => (
  <div className="mx__sec">
    <p className="mx__h">{title}</p>
    <nav className="mx__sub" aria-label={title}>{links.map(([l, h]) => <a key={h} href={h}>{l}</a>)}</nav>
  </div>
);

export function menusX(d: any): Record<string, ReactNode> {
  const when = (r: any) => (r.days === 0 ? "Out today" : r.days === 1 ? "Out tomorrow" : `In ${r.days} days`);
  const next = d.releases[0];
  /* "Latest" is every review under a second address, which is what All Reviews already opens */
  const secs: { id: string; key: string; title: string; href: string; cats: { name: string; href: string }[]; latest: any[] }[] = [
    { id: "p-news", key: "news", title: "News", href: "/news", cats: d.nav.news, latest: d.latest.news },
    { id: "p-rev", key: "reviews", title: "Reviews", href: "/reviews", cats: d.nav.reviews.filter((c: { href: string }) => c.href !== "/reviews/latest"), latest: d.latest.reviews },
    { id: "p-hard", key: "tech", title: "Hardware", href: "/hardware", cats: d.nav.tech, latest: d.latest.tech },
    { id: "p-guides", key: "guides", title: "Guides", href: "/guides", cats: d.nav.guides, latest: d.latest.guides },
  ];
  /* a section whose newest stories did not load still shows a picture: the front page's own lead story */
  const pick = d.slides.find((x: any) => x.score == null) ?? d.slides[0];
  const lead = { url: pick.href as string, img: pick.art as string, label: `Featured, ${pick.type}`, title: pick.short as string };
  return {
    /* News, Reviews, Hardware and Guides: the way in and the categories on the left, the three newest beside them */
    ...Object.fromEntries(secs.map((s) => [s.id, (
      <Mx key={s.key} kind={s.key}
        rows={[{ label: `All ${s.title}`, href: SITE + s.href }]}
        aside={s.cats.length > 0 ? <Side title={s.key === "guides" ? "By level" : "Categories"} links={s.cats.map((c) => [c.name, SITE + c.href])} /> : undefined}
        panes={[
          <div className="mx__st" key="s">
            <div className="mx__cards">
              {(s.latest.length ? s.latest : [lead]).slice(0, 3).map((a: any) => <Card key={a.url} href={a.url} img={a.img} label={a.label} stamp={a.stamp} score={a.score} title={a.title} />)}
            </div>
          </div>,
        ]} />
    )])),
    "p-games": (
      <Mx kind="games"
        rows={[{ label: "All Games", href: `${SITE}/games`, sub: d.count ? `${nf(d.count)} games on record` : undefined }, { label: "Release Calendar", href: `${SITE}/calendar`, sub: next ? `Next: ${next.name}` : undefined }]}
        aside={<Side title="Platforms" links={PLATFORMS.map(([l, h]) => [l, SITE + h])} />}
        panes={[
          <div className="mx__st" key="g">
            <div className="mx__gen">
              {d.genres.map((g: any) => (
                <a className="mxc mxc--s" key={g.name} href={g.url}>
                  <span className="mxc__p"><img src={shot(g.src, 640)} alt="" loading="lazy" referrerPolicy="no-referrer" style={g.pos ? { objectPosition: g.pos } : undefined} /></span>
                  <span className="mxc__x"><b>{g.name}</b>{g.count != null && <i>{nf(g.count)}</i>}</span>
                </a>
              ))}
            </div>
          </div>,
          <div className="mx__st" key="r">
            <div className="mx__cards">
              {d.releases.slice(0, 3).map((r: any) => <Card key={r.url} href={r.url} img={r.art.src} pos={r.pos} label={when(r)} stamp={r.when} title={r.name} sub={r.platforms} />)}
            </div>
          </div>,
        ]} />
    ),
    "p-studios": (
      <Mx kind="st"
        rows={[{ label: "All Studios", href: `${SITE}/studios`, sub: d.studios.total ? `${nf(d.studios.total)} studios on record` : undefined }]}
        aside={<Side title="By country" links={COUNTRIES.map(([l, c]) => [l, `${SITE}/studios/country/${c}`])} />}
        panes={[
          <div className="mx__st" key="s">
            <p className="mx__h">Most games on record</p>
            <div className="mx__gen">
              {d.studios.top.map((x: any) => (
                <a className="mxc mxc--s mxc--logo" key={x.slug} href={`${SITE}/studios/${x.slug}`}>
                  <span className="mxc__p"><img src={x.logo_url} alt="" loading="lazy" referrerPolicy="no-referrer" /></span>
                  <span className="mxc__x"><b>{x.name}</b><i>{nf(x.games_count)} games</i></span>
                </a>
              ))}
            </div>
          </div>,
        ]} />
    ),
    /* Four tools are four cards: the picture says more than a list of their names would */
    "p-tools": (
      <div className="mx mx--tools">
        <div className="mx__cards mx__cards--4">
          {d.tools.map((t: any) => <Card key={t.key} href={SITE + t.href} img={toolArt(t.key)} title={t.name} sub={t.line} />)}
        </div>
      </div>
    ),
  };
}
