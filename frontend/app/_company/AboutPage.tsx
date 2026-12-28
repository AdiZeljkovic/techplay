import type { CSSProperties, ReactNode } from "react";
import "./about-page.css";
import { Glyph } from "@/components/Glyph";
import type { Figures, Person } from "../legal/data";
import { AIMS, BASE, CHIEF, COVER_HEAD, DESKS, EDIT_HEAD, EDIT_MORE, FIRM, HERO, INBOX, JOIN, LIB, MAIL, NAV, NO_ROLE, PART, RULES, STORES, TEAM_HEAD, TOUCH, WAYS, WHO } from "./copy";
import { AboutMotion } from "./AboutMotion";

/* The About page, built to the owner's mockup of 2026-12-27: a full-width picture with the headline on it, a row of links to the
   page's own sections, then the sections in the mockup's order. People and numbers come from the server (/staff). The header and
   the footer are the site's own, and so are the buttons: the white pill with the red disc for a section's main step, the
   outlined one for the rest. After the owner's notes of the same day the team, the editorial rules, the ways to work together
   and the contact part are cards in the site's shape (a card with a darker bar set into its foot). */

export type Writer = Person & { page: boolean };
export type About = { people: Writer[]; f: Figures };

const nf = (n: number) => n.toLocaleString("en-US");
const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const spell = (n: number) => WORDS[n] ?? String(n);
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
const rv = (d = 0): { "data-rv": ""; style?: CSSProperties } => ({ "data-rv": "", ...(d ? { style: { "--d": `${d}ms` } as CSSProperties } : {}) });

const SHAPES: Record<string, ReactNode> = {
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></>,
  shield: <><path d="M12 3 4.5 6v5.5c0 4.4 3 8 7.5 9.5 4.5-1.5 7.5-5.1 7.5-9.5V6L12 3Z" /><path d="m8.8 12 2.3 2.3 4.2-4.4" /></>,
  tag: <><path d="M3.5 4.5v6.7a2 2 0 0 0 .6 1.4l7.9 7.9a2 2 0 0 0 2.8 0l5.7-5.7a2 2 0 0 0 0-2.8l-7.9-7.9a2 2 0 0 0-1.4-.6H4.5a1 1 0 0 0-1 1Z" /><circle cx="8" cy="8" r="1.3" /></>,
  edit: <><path d="M20.6 12.8A8.7 8.7 0 1 1 11.2 3.4" /><path d="m9.5 14.5.7-3.2 8.2-8.2a1.8 1.8 0 0 1 2.5 2.5l-8.2 8.2-3.2.7Z" /></>,
  screen: <><rect x="3" y="4.5" width="18" height="12" rx="1.8" /><path d="M8.5 20h7M12 16.5V20" /></>,
  paper: <><path d="M7 4.5h13.5V17a2.5 2.5 0 0 1-2.5 2.5H5.5" /><path d="M7 4.5V17a2.5 2.5 0 0 1-2.5 2.5A2 2 0 0 1 2.5 17.5V9.5H7" /><path d="M10.5 8.5h6.5M10.5 12h6.5M10.5 15.5h6.5" /></>,
  video: <><rect x="3" y="5.5" width="18" height="13" rx="3" /><path d="m10.3 9.3 4.4 2.7-4.4 2.7V9.3Z" /></>,
  gift: <><rect x="4.5" y="11" width="15" height="9" rx="1" /><path d="M3 7.5h18V11H3zM12 7.5V20" /><path d="M12 7.5C10.8 4.1 6.5 3.9 6.5 6.2c0 1.6 3 1.5 5.5 1.3ZM12 7.5c1.2-3.4 5.5-3.6 5.5-1.3 0 1.6-3 1.5-5.5 1.3Z" /></>,
};
const Ico = ({ n }: { n: string }) => <svg className="abt__i" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SHAPES[n]}</svg>;
/* an icon on its small red-tinted plate */
const Chip = ({ n }: { n: string }) => <span className="abt__chip"><Ico n={n} /></span>;
const Go = () => <svg className="abt__go" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5" /></svg>;
/* the site's two buttons */
const Pill = ({ to }: { to: [string, string] }) => <a className="pill" href={to[1]}>{to[0]}<span className="disc" aria-hidden="true" /></a>;
const Btn = ({ to }: { to: [string, string] }) => <a className="btn" href={to[1]}>{to[0]}</a>;
const amp = (t: string) => t.split(" & ").flatMap((x, i) => (i ? [<span className="abt__amp" key={i}> &amp; </span>, x] : [x]));
const Dot = () => <span className="abt__dot" aria-hidden="true" />;
const Face = ({ p, size }: { p: Writer; size: number }) => <span className="abt__face">{p.avatar ? <img src={p.avatar} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" /> : initials(p.name)}</span>;

export function AboutPage({ d }: { d: About }) {
  const n = d.people.length;
  const leads = d.people.filter((p) => p.role === CHIEF), mates = d.people.filter((p) => p.role !== CHIEF);
  return (
    <>
      {/* ---- the picture and the headline ---- */}
      <section className="abt__hero">
        <img src="/about/hero.webp" alt={HERO.alt} width={2160} height={843} fetchPriority="high" />
        <div className="wrap">
          <p className="abt__eye">{HERO.eye}</p>
          <h1>{HERO.head[0]}<br />{HERO.head[1]}<Dot /></h1>
          <p>{HERO.lede}</p>
        </div>
      </section>

      {/* ---- the page's own sections ---- */}
      <nav className="abt__nav" aria-label="On this page">
        <ul className="wrap">{NAV.map(([t, h], i) => <li key={h}><a className={i === 0 ? "is-on" : undefined} href={h}>{t}</a></li>)}</ul>
      </nav>

      {/* ---- who we are: the words run to the page's right edge, the picture is as tall as they are ---- */}
      <section className="wrap" id="story">
        <div className="abt__who">
          <figure className="abt__ph" {...rv()}><img src="/about/desk.webp" alt={WHO.alt} width={1251} height={884} /></figure>
          <div {...rv(80)}>
            <h2>{WHO.head}</h2>
            <p className="abt__say">{WHO.text.replace("{n}", spell(n))}</p>
            <p>{WHO.more}</p>
            <ul className="abt__aims">
              {AIMS.map((a) => <li key={a.name}><Chip n={a.icon} /><h3>{a.name}</h3><p>{a.text}</p></li>)}
            </ul>
          </div>
        </div>
        <div className="abt__rule" />
      </section>

      {/* ---- what we cover ---- */}
      <section className="wrap abt__cover" id="cover">
        <div className="abt__hd" {...rv()}>
          <h2>{COVER_HEAD}</h2>
          <Btn to={[d.f ? `Browse all ${nf(d.f.articles)} articles` : "Browse all articles", "/latest"]} />
        </div>
        <ul className="abt__desks">
          {DESKS.map((k, i) => (
            <li key={k.name} {...rv(i * 60)}>
              <a className="abt__desk" href={k.href}>
                <figure><img src={k.src} alt={k.alt} width={1200} height={740} loading="lazy" /></figure>
                <h3>{k.name}<Go /></h3>
                <p>{k.text}</p>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* ---- the team: the two who lead the newsroom on large cards, the other writers in a row, then the way in ---- */}
      <section className="abt__band" id="team">
        <div className="wrap abt__team">
          <div className="abt__hd" {...rv()}>
            <h2>{TEAM_HEAD}</h2>
          </div>
          {leads.length > 0 && (
            <ul className="abt__leads">
              {leads.map((p, i) => (
                <li className="abt__lead" key={p.slug} {...rv(i * 60)}>
                  <div className="abt__lead-top">
                    <Face p={p} size={124} />
                    <div>
                      <small className="abt__role">{p.role}</small>
                      <h3>{p.name}</h3>
                      {p.tagline && <p>{p.tagline}</p>}
                    </div>
                  </div>
                  <div className="abt__lead-bar">
                    <span><b>{nf(p.pieces)}</b> articles</span>
                    {p.page && <Btn to={["All articles", `/author/${p.slug}`]} />}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <ul className="abt__crew" style={{ "--n": Math.min(mates.length + 1, 6) } as CSSProperties}>
            {mates.map((p, i) => {
              const body = <><Face p={p} size={76} /><b>{p.name}</b><small>{p.role ?? NO_ROLE}</small>{p.page && <Go />}</>;
              return <li key={p.slug} {...rv(i * 40)}>{p.page ? <a className="abt__mate" href={`/author/${p.slug}`}>{body}</a> : <div className="abt__mate">{body}</div>}</li>;
            })}
            <li {...rv(mates.length * 40)}>
              <a className="abt__mate abt__mate--join" href={`mailto:${MAIL}`}>
                <span className="abt__face abt__face--plus" aria-hidden="true" />
                <b>{JOIN.head}</b>
                <small>{JOIN.text}</small>
                <Go />
              </a>
            </li>
          </ul>
        </div>
      </section>

      {/* ---- the platform: the database, then the library ---- */}
      <section className="wrap" id="platform">
        <div className="abt__plat">
          <div {...rv()}>
            <p className="abt__eye">{BASE.eye}</p>
            <h2>{BASE.head}</h2>
            <p>{BASE.text}</p>
            {d.f && (
              <dl className="abt__nums">
                <div><dt>Games</dt><dd>{nf(d.f.games)}</dd></div>
                <div><dt>Studios</dt><dd>{nf(d.f.studios)}</dd></div>
              </dl>
            )}
            <div className="abt__acts"><Pill to={BASE.more} /></div>
          </div>
          <figure className="abt__set" {...rv(80)}><img src="/about/platform.webp" alt={BASE.alt} width={1080} height={750} loading="lazy" /></figure>
        </div>
        <div className="abt__rule" />
        <div className="abt__lib" {...rv()}>
          <div>
            <h3>{LIB.head}</h3>
            <p>{LIB.text}</p>
            <div className="abt__acts"><Btn to={LIB.more} /></div>
          </div>
          <ul className="abt__stores">{STORES.map(([k, name]) => <li key={k}><Glyph n={k} />{name}</li>)}</ul>
        </div>
      </section>

      {/* ---- editorial independence: three rules on one card, the publisher and the funding on the bar set into its foot ---- */}
      <section className="abt__band" id="editorial">
        <div className="wrap abt__edit">
          <div className="abt__hd" {...rv()}>
            <h2>{EDIT_HEAD}</h2>
            <Btn to={EDIT_MORE} />
          </div>
          <div className="abt__code" {...rv(60)}>
            <ul className="abt__three">
              {RULES.map((r) => <li key={r.name}><Chip n={r.icon} /><h3>{r.name}</h3><p>{r.text}</p></li>)}
            </ul>
            <ul className="abt__two">
              {FIRM.map((f) => <li key={f.name}><div><h3>{amp(f.name)}</h3><p>{f.text}</p></div><Btn to={f.more} /></li>)}
            </ul>
          </div>
        </div>
      </section>

      {/* ---- partnerships: the offer on the left, the four ways as four tiles ---- */}
      <section className="wrap" id="partnerships">
        <div className="abt__part">
          <div {...rv()}>
            <p className="abt__eye">{PART.eye}</p>
            <h2>{PART.head}</h2>
            <p>{PART.text}</p>
            <div className="abt__acts"><Pill to={PART.more} /></div>
          </div>
          <ul className="abt__ways">
            {WAYS.map((w, i) => <li key={w.name} {...rv(60 + i * 50)}><Chip n={w.icon} /><h3>{amp(w.name)}</h3><p>{w.text}</p></li>)}
          </ul>
        </div>
      </section>

      {/* ---- contact: one dark card with the sign standing on the bar that holds the three desks ---- */}
      <section className="wrap abt__end" id="contact">
        <div className="abt__touch" {...rv()}>
          <div className="abt__touch-top">
            <div>
              <p className="abt__eye">{TOUCH.eye}</p>
              <h2>{TOUCH.head}<Dot /></h2>
              <p>{TOUCH.text}</p>
              <div className="abt__acts"><Pill to={TOUCH.more} /><Btn to={PART.more} /></div>
            </div>
            <div className="abt__art" aria-hidden="true"><img src="/about/mark.webp" alt="" width={1070} height={664} loading="lazy" /></div>
          </div>
          <ul className="abt__mail">
            {INBOX.map(([t, what, m]) => <li key={m}><a href={`mailto:${m}`}><small>{t}</small><p>{what}</p><b>{m}<Go /></b></a></li>)}
          </ul>
        </div>
      </section>
      <AboutMotion />
    </>
  );
}
