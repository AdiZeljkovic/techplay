import { shot } from "@/lib/shot";
import type { CSSProperties, ReactNode } from "react";
import "./about-page.css";
import "./pages.css";
import { AboutMotion } from "./AboutMotion";

/* The parts every company page is built from, taken from the About page the owner drew (2026-12-27) and then asked to see on
   all the other sub-pages: the page's head, a row of links to its own sections, a section heading with its button,
   the site's two buttons, and the closing card with the red sign. A page is <main className="co abt cpg">. */

export const rv = (d = 0): { "data-rv": ""; style?: CSSProperties } => ({ "data-rv": "", ...(d ? { style: { "--d": `${d}ms` } as CSSProperties } : {}) });
export const nf = (n: number) => n.toLocaleString("en-US");

export const Go = () => <svg className="abt__go" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5" /></svg>;
/* the site's two buttons: the white pill with the red disc for a block's main step, the outlined one for the rest */
const out = (h: string) => (/^https?:/.test(h) ? { target: "_blank", rel: "noopener noreferrer" } : {});
export const Pill = ({ to }: { to: [string, string] }) => <a className="pill" href={to[1]} {...out(to[1])}>{to[0]}<span className="disc" aria-hidden="true" /></a>;
export const Btn = ({ to }: { to: [string, string] }) => <a className="btn" href={to[1]} {...out(to[1])}>{to[0]}</a>;
export const Dot = () => <span className="abt__dot" aria-hidden="true" />;
/* a heading that ends on the red full stop: its last word and the stop stay on one line, so the stop never drops alone.
   A question keeps its own mark and gets no stop after it. */
export const stop = (t: string) => { const i = t.lastIndexOf(" "); return <>{t.slice(0, i + 1)}<span className="cpg__nb">{t.slice(i + 1)}{!/[?!]$/.test(t) && <Dot />}</span></>; };

/* The page's head: the label, the title with the red full stop, one sentence, and (where the page has one) a picture that fills
   the band behind the words, as on About. Without a picture the band carries the closing card's red glow. */
export type Art = { src: string; alt: string; w: number; h: number };
/* trail: the way back, set where the label stands (Help centre / Topic). meta: short facts on small plates under the sentence. */
export function Hero({ eye, trail, title, lede, art, meta, children }: { eye?: string; trail?: [string, string?][]; title: string; lede?: ReactNode; art?: Art; meta?: ReactNode[]; children?: ReactNode }) {
  const facts = (meta ?? []).filter(Boolean);
  return (
    <section className={`cpg__hero${art ? " has-art" : ""}`}>
      {art && <img src={art.src} alt={art.alt} width={art.w} height={art.h} fetchPriority="high" />}
      <div className="wrap">
        {trail ? (
          <nav className="abt__eye cpg__trail" aria-label="Breadcrumb">{trail.map(([l, h], i) => <span key={l}>{i > 0 && <i aria-hidden="true">/</i>}{h ? <a href={h}>{l}</a> : l}</span>)}</nav>
        ) : <p className="abt__eye">{eye}</p>}
        <h1>{stop(title)}</h1>
        {lede && <p className="cpg__lede">{lede}</p>}
        {facts.length > 0 && <p className="cpg__meta">{facts.map((m, i) => <span key={i}>{m}</span>)}</p>}
        {children}
      </div>
    </section>
  );
}

/* The row under the head. On a page with sections it leads to them; on the legal pages it holds the family, the open one marked. */
export function Nav({ items, on, label = "On this page" }: { items: [string, string][]; on?: string; label?: string }) {
  return (
    <nav className="abt__nav cpg__nav" aria-label={label}>
      <ul className="wrap">{items.map(([t, h], i) => { const cur = on ? h === on : i === 0; return <li key={h}><a className={cur ? "is-on" : undefined} aria-current={on && cur ? "page" : undefined} href={h}>{t}</a></li>; })}</ul>
    </nav>
  );
}

/* a section's heading: an optional label over it, an optional sentence under it, an optional button on its line */
export function Head({ eye, title, lede, children }: { eye?: string; title: string; lede?: ReactNode; children?: ReactNode }) {
  return (
    <div className="cpg__hd" {...rv()}>
      <div className="abt__hd">
        <div>{eye && <p className="abt__eye">{eye}</p>}<h2>{title}</h2></div>
        {children}
      </div>
      {lede && <p className="cpg__lead">{lede}</p>}
    </div>
  );
}

/* The closing card: one dark card with the red sign standing on its right, the call and the buttons on its left, and, where
   given, the bar of desks under it. Every company page ends on it. */
export function Touch({ id = "contact", eye, head, text, note, more, mail, children }: { id?: string; eye: string; head: string; text?: ReactNode; note?: ReactNode; more?: ReactNode; mail?: [string, string, string][]; children?: ReactNode }) {
  return (
    <section className="wrap abt__end cpg__end" id={id}>
      <div className={`abt__touch${mail ? "" : " is-bare"}`} {...rv()}>
        <div className="abt__touch-top">
          <div>
            <p className="abt__eye">{eye}</p>
            <h2>{stop(head)}</h2>
            {text && <p>{text}</p>}
            {children && <div className="abt__acts">{children}</div>}
            {more}
            {note && <p className="cpg__fine">{note}</p>}
          </div>
          <div className="abt__art" aria-hidden="true"><img className="is-dk" src={shot("/about/mark.webp", 828)} alt="" width={1070} height={664} loading="lazy" /><img className="is-lt" src={shot("/about/mark-light.webp", 828)} alt="" width={1070} height={664} loading="lazy" /></div>
        </div>
        {mail && <ul className="abt__mail">{mail.map(([t, what, m]) => <li key={m}><a href={`mailto:${m}`}><small>{t}</small><p>{what}</p><b>{m}<Go /></b></a></li>)}</ul>}
      </div>
    </section>
  );
}

/* a list where every line starts with a tick; --c on the list recolours the ticks (the supporter tiers use their own colour) */
export const Checks = ({ items }: { items: string[] }) => (
  <ul className="cpg__checks">{items.map((x) => <li key={x}><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-6.5" /></svg><span>{x}</span></li>)}</ul>
);

/* a person's picture in a circle, or their initials where the server has no picture */
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export const Face = ({ name, avatar, size }: { name: string; avatar: string | null; size: number }) => <span className="abt__face">{avatar ? <img src={shot(avatar, 256)} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" /> : initials(name)}</span>;

/* the legal family, as the row under the head of each of its pages */
export const LEGAL: [string, string][] = [["Privacy Policy", "/privacy"], ["Terms of Service", "/terms"], ["Cookie Policy", "/cookies"], ["Impressum", "/impressum"]];

export const Motion = AboutMotion;
