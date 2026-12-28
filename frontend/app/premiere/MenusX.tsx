import type { ReactNode } from "react";
import { Mx } from "./Mx";
import { SITE } from "@/lib/premiere";

/* The four folders under the navigation (2026-12-22, redrawn after the coloured folders were refused).
   Same links and data as Menus.tsx. One anatomy: an index with a cursor on the left; on the right closed cards with a
   framed picture, the card the site's stories already wear (Latest), on the folder's dark ground.
   Nothing here is typed in: stories, counts, releases and studios all come from getMenus(). */
const PLATFORMS: [string, string][] = [["PC", "/games/platform/pc"], ["PlayStation", "/games/platform/playstation"], ["Xbox", "/games/platform/xbox"], ["Nintendo", "/games/platform/nintendo"], ["Mobile", "/games/platform/mobile"]];
const COUNTRIES: [string, string][] = [["United States", "us"], ["Japan", "jp"], ["United Kingdom", "gb"], ["Germany", "de"], ["France", "fr"], ["Canada", "ca"]];
const nf = (n: number) => n.toLocaleString("en-GB");
const tint = (c?: string) => (c ? { ["--c" as string]: c } : undefined);

/* The story card: picture in its frame, a line with the kind and the day, the title, and one more line where there is one */
function Card({ href, img, pos, c, label, stamp, score, title, sub }: { href: string; img: string; pos?: string; c?: string; label?: string; stamp?: string; score?: number; title: string; sub?: string }) {
  return (
    <a className="mxc" href={href} style={tint(c)}>
      <span className="mxc__p">
        <img src={img} alt="" loading="lazy" referrerPolicy="no-referrer" style={pos ? { objectPosition: pos } : undefined} />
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
  const secs: { key: string; title: string; href: string; cats: { name: string; href: string }[]; latest: any[] }[] = [
    { key: "news", title: "News", href: "/news", cats: d.nav.news, latest: d.latest.news },
    { key: "reviews", title: "Reviews", href: "/reviews", cats: d.nav.reviews, latest: d.latest.reviews },
    { key: "tech", title: "Hardware", href: "/hardware", cats: d.nav.tech, latest: d.latest.tech },
    { key: "guides", title: "Guides", href: "/guides", cats: [], latest: d.latest.guides },
  ];
  /* a section whose newest stories did not load still shows a picture: the front page's own lead story */
  const pick = d.slides.find((x: any) => x.score == null) ?? d.slides[0];
  const lead = { url: pick.href as string, img: pick.art as string, field: pick.field ?? pick.color, label: `Featured, ${pick.type}`, title: pick.short as string };
  return {
    "p-disc": (
      <Mx kind="disc"
        rows={secs.map((s) => ({ label: s.title, href: SITE + s.href }))}
        panes={secs.map((s) => (
          <div className="mx__st" key={s.key}>
            <div className="mx__cards">
              {(s.latest.length ? s.latest : [lead]).slice(0, 3).map((a: any) => <Card key={a.url} href={a.url} img={a.img} c={a.field} label={a.label} stamp={a.stamp} score={a.score} title={a.title} />)}
            </div>
            {s.cats.length > 0 && <nav className="mx__chips" aria-label={`${s.title} categories`}>{s.cats.map((c) => <a key={c.href} href={SITE + c.href}>{c.name}</a>)}</nav>}
          </div>
        ))} />
    ),
    "p-games": (
      <Mx kind="games"
        rows={[{ label: "All Games", href: `${SITE}/games`, sub: d.count ? `${nf(d.count)} games on record` : undefined }, { label: "Release Calendar", href: `${SITE}/calendar`, sub: next ? `Next: ${next.name}` : undefined }]}
        aside={<Side title="Platforms" links={PLATFORMS.map(([l, h]) => [l, SITE + h])} />}
        panes={[
          <div className="mx__st" key="g">
            <div className="mx__gen">
              {d.genres.map((g: any) => (
                <a className="mxc mxc--s" key={g.name} href={g.url} style={tint(g.field)}>
                  <span className="mxc__p"><img src={g.src} alt="" loading="lazy" referrerPolicy="no-referrer" style={g.pos ? { objectPosition: g.pos } : undefined} /></span>
                  <span className="mxc__x"><b>{g.name}</b>{g.count != null && <i>{nf(g.count)}</i>}</span>
                </a>
              ))}
            </div>
          </div>,
          <div className="mx__st" key="r">
            <div className="mx__cards">
              {d.releases.slice(0, 3).map((r: any) => <Card key={r.url} href={r.url} img={r.art.src} pos={r.pos} c={r.field} label={when(r)} stamp={r.when} title={r.name} sub={r.platforms} />)}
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
          {d.tools.map((t: any) => <Card key={t.key} href={SITE + t.href} img={`/tools/${t.key}.webp`} c={t.field} title={t.name} sub={t.line} />)}
        </div>
      </div>
    ),
  };
}
