import { shot } from "@/lib/shot";
import type { CSSProperties } from "react";
import "./about-page.css";
import { Glyph } from "@/components/Glyph";
import type { Figures, Person } from "../legal/data";
import { fill, type Site } from "@/lib/site";
import { AIMS, BASE, COVER_HEAD, DESKS, EDIT_HEAD, EDIT_MORE, FIRM, HERO, INBOX, JOIN, LEADS, LIB, NAV, NO_ROLE, PART, RULES, STORES, TEAM_HEAD, TOUCH, WAYS, WHO } from "./copy";
import { AboutMotion } from "./AboutMotion";

/* The About page, built to the owner's mockup of 2026-12-27: a full-width picture with the headline on it, a row of links to the
   page's own sections, then the sections in the mockup's order. People and numbers come from the server (/staff). The header and
   the footer are the site's own, and so are the buttons: the white pill with the red disc for a section's main step, the
   outlined one for the rest. After the owner's notes of the same day the team, the editorial rules, the ways to work together
   and the contact part are cards in the site's shape (a card with a darker bar set into its foot). */

export type Writer = Person & { page: boolean };
export type About = { people: Writer[]; f: Figures; site: Site };

const nf = (n: number) => n.toLocaleString("en-US");
const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const spell = (n: number) => WORDS[n] ?? String(n);
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
const rv = (d = 0): { "data-rv": ""; style?: CSSProperties } => ({ "data-rv": "", ...(d ? { style: { "--d": `${d}ms` } as CSSProperties } : {}) });

const Go = () => <svg className="abt__go" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5" /></svg>;
/* the site's two buttons */
const Pill = ({ to }: { to: [string, string] }) => <a className="pill" href={to[1]}>{to[0]}<span className="disc" aria-hidden="true" /></a>;
const Btn = ({ to }: { to: [string, string] }) => <a className="btn" href={to[1]}>{to[0]}</a>;
const Dot = () => <span className="abt__dot" aria-hidden="true" />;
const Face = ({ p, size }: { p: Writer; size: number }) => <span className="abt__face">{p.avatar ? <img src={shot(p.avatar, 256)} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" /> : initials(p.name)}</span>;

export function AboutPage({ d }: { d: About }) {
  const { site } = d;
  const n = d.people.length;
  const lead = (r: string | null | undefined) => !!r && LEADS.includes(r), leads = d.people.filter((p) => lead(p.role)), mates = d.people.filter((p) => !lead(p.role));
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
          <figure className="abt__ph" {...rv()}><img src={shot("/about/desk.webp", 1080)} alt={WHO.alt} width={1251} height={884} /></figure>
          <div {...rv(80)}>
            <h2>{WHO.head}</h2>
            <p className="abt__say">{fill(WHO.text, site).replace("{n}", spell(n))}</p>
            <p>{WHO.more}</p>
            <ul className="abt__aims">
              {AIMS.map((a) => <li key={a.name}><h3>{a.name}</h3><p>{a.text}</p></li>)}
            </ul>
          </div>
        </div>
        <div className="abt__rule" />
      </section>

      {/* ---- what we cover ---- */}
      <section className="wrap abt__cover" id="cover">
        <div className="abt__hd" {...rv()}>
          <h2>{COVER_HEAD}</h2>
          <Btn to={["Read our news", "/news"]} />
        </div>
        <ul className="abt__desks">
          {DESKS.map((k, i) => (
            <li key={k.name} {...rv(i * 60)}>
              <a className="abt__desk" href={k.href}>
                <figure><img src={shot(k.src, 828)} alt={k.alt} width={1200} height={740} loading="lazy" /></figure>
                <h3>{k.name}<Go /></h3>
                <p>{k.text}</p>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* ---- the team: the editor-in-chief and the managing editor on large cards, the other writers in a row, then the way in ---- */}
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
              <a className="abt__mate abt__mate--join" href={`mailto:${site.mail.editorial}`}>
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
          <figure className="abt__set" {...rv(80)}><img className="is-dk" src={shot("/about/platform.webp", 1080)} alt={BASE.alt} width={1080} height={750} loading="lazy" /><img className="is-lt" src={shot("/about/platform-light.webp", 1080)} alt={BASE.alt} width={1080} height={750} loading="lazy" /></figure>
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
              {RULES.map((r) => <li key={r.name}><h3>{r.name}</h3><p>{r.text}</p></li>)}
            </ul>
            <ul className="abt__two">
              {FIRM.map((f) => <li key={f.name}><div><h3>{f.name}</h3><p>{fill(f.text, site)}</p></div><Btn to={f.more} /></li>)}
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
            {WAYS.map((w, i) => <li key={w.name} {...rv(60 + i * 50)}><h3>{w.name}</h3><p>{w.text}</p></li>)}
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
            <div className="abt__art" aria-hidden="true"><img className="is-dk" src={shot("/about/mark.webp", 828)} alt="" width={1070} height={664} loading="lazy" /><img className="is-lt" src={shot("/about/mark-light.webp", 828)} alt="" width={1070} height={664} loading="lazy" /></div>
          </div>
          <ul className="abt__mail">
            {INBOX.map(([t, what, box]) => <li key={t}><a href={`mailto:${site.mail[box]}`}><small>{t}</small><p>{what}</p><b>{site.mail[box]}<Go /></b></a></li>)}
          </ul>
        </div>
      </section>
      <AboutMotion />
    </>
  );
}
