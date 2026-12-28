import type { CSSProperties, ReactNode } from "react";
import "./about-page.css";
import "./pages.css";
import { AboutMotion } from "./AboutMotion";

/* The parts every company page is built from, taken from the About page the owner drew (2026-12-27) and then asked to see on
   all the other sub-pages: the page's head, a row of links to its own sections, a section heading with its button, an icon on
   its plate, the site's two buttons, and the closing card with the red sign. A page is <main className="co abt cpg">. */

export const rv = (d = 0): { "data-rv": ""; style?: CSSProperties } => ({ "data-rv": "", ...(d ? { style: { "--d": `${d}ms` } as CSSProperties } : {}) });
export const nf = (n: number) => n.toLocaleString("en-US");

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
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 7 8.5 6.5L20.5 7" /></>,
  horn: <><path d="M4 10v4a1 1 0 0 0 1 1h2.5l6 4V5l-6 4H5a1 1 0 0 0-1 1Z" /><path d="M17 9.5a4 4 0 0 1 0 5M19.5 7a7.5 7.5 0 0 1 0 10" /></>,
  life: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.6" /><path d="m5.7 5.7 3.7 3.7M14.6 14.6l3.7 3.7M18.3 5.7l-3.7 3.7M9.4 14.6l-3.7 3.7" /></>,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.4" /></>,
  phone: <path d="M6.5 3.5h3l1.5 4.2-2 1.4a11 11 0 0 0 5.9 5.9l1.4-2 4.2 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2Z" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.2 2" /></>,
  users: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3 19.5c.4-3.3 2.8-5 6-5s5.6 1.7 6 5" /><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.6 14.8c2 .6 3.1 2.2 3.4 4.7" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.8 2.6 4 5.6 4 9s-1.2 6.4-4 9c-2.8-2.6-4-5.6-4-9s1.2-6.4 4-9Z" /></>,
  book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" /><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z" /></>,
  cpu: <><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" /><path d="M9.5 3v3.5M14.5 3v3.5M9.5 17.5V21M14.5 17.5V21M3 9.5h3.5M3 14.5h3.5M17.5 9.5H21M17.5 14.5H21" /></>,
  cart: <><path d="M3 4.5h2.5l2.2 10h9.8l2-7.5H6.6" /><circle cx="9" cy="18.5" r="1.4" /><circle cx="16.5" cy="18.5" r="1.4" /></>,
  bug: <><rect x="7.5" y="8" width="9" height="11" rx="4.5" /><path d="M9.5 8a2.5 2.5 0 0 1 5 0M3.5 13h4M16.5 13h4M4.5 7.5l3.4 2.3M19.5 7.5l-3.4 2.3M4.5 19l3.3-2.2M19.5 19l-3.3-2.2M12 12v7" /></>,
  star: <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8L12 3.5Z" />,
  bolt: <path d="M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8Z" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  pad: <><path d="M7.5 7h9a5 5 0 0 1 4.9 4l.9 4.6a2.6 2.6 0 0 1-4.6 2.1L16 15.5H8l-1.7 2.2a2.6 2.6 0 0 1-4.6-2.1L2.6 11a5 5 0 0 1 4.9-4Z" /><path d="M7 10v3M5.5 11.5h3M15.5 10.5h.01M17.5 12.5h.01" /></>,
  image: <><rect x="3" y="4.5" width="18" height="15" rx="2" /><circle cx="8.5" cy="9.5" r="1.6" /><path d="m4 17.5 5-5 3.5 3.5 2.5-2.5 5 5" /></>,
  sound: <><path d="M4 9.5v5h3.5l5 4v-13l-5 4H4Z" /><path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.5a8 8 0 0 1 0 11" /></>,
  loop: <><path d="M4 11a8 8 0 0 1 14-4.5L20 8.5M20 4v4.5h-4.5" /><path d="M20 13a8 8 0 0 1-14 4.5L4 15.5M4 20v-4.5h4.5" /></>,
  flag: <path d="M5 21V4M5 4.5h11l-2 3.7 2 3.8H5" />,
  cal: <><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  doc: <><path d="M6.5 3h8L19 7.5V19a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M14 3v5h5M8.5 12.5h7M8.5 16h7" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  chat: <path d="M4.5 5h15A1.5 1.5 0 0 1 21 6.5v9a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.5V17h-2A1.5 1.5 0 0 1 3 15.5v-9A1.5 1.5 0 0 1 4.5 5Z" />,
  card: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M6.5 14.5h4" /></>,
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />,
  badge: <><circle cx="12" cy="9.5" r="5.5" /><path d="m8.5 14-1.5 7 5-2.5 5 2.5-1.5-7" /></>,
  mobile: <><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M11 17.5h2" /></>,
  cup: <><path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0V4Z" /><path d="M7.5 5.5h-3c0 3 1.2 4.5 3.3 4.7M16.5 5.5h3c0 3-1.2 4.5-3.3 4.7M12 13.5V17M8.5 20h7M9.5 17h5v3h-5z" /></>,
  list: <path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  bag: <><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></>,
  spark: <><path d="M12 3.5 13.8 9l5.7 1.9-5.7 1.9L12 18.5l-1.8-5.7-5.7-1.9L10.2 9 12 3.5Z" /><path d="M18.5 16.5v4M16.5 18.5h4" /></>,
  coins: <><ellipse cx="12" cy="7" rx="7" ry="3" /><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" /></>,
  user: <><circle cx="12" cy="8.5" r="3.7" /><path d="M4.5 20c.6-3.9 3.5-6 7.5-6s6.9 2.1 7.5 6" /></>,
  plug: <><path d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0V8ZM12 17v4" /></>,
};
export type Icon = keyof typeof SHAPES | string;
export const Ico = ({ n }: { n: Icon }) => <svg className="abt__i" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SHAPES[n]}</svg>;
/* an icon on its small red-tinted plate */
export const Chip = ({ n }: { n: Icon }) => <span className="abt__chip"><Ico n={n} /></span>;
export const Go = () => <svg className="abt__go" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5" /></svg>;
/* the site's two buttons: the white pill with the red disc for a block's main step, the outlined one for the rest */
const out = (h: string) => (/^https?:/.test(h) ? { target: "_blank", rel: "noopener noreferrer" } : {});
export const Pill = ({ to }: { to: [string, string] }) => <a className="pill" href={to[1]} {...out(to[1])}>{to[0]}<span className="disc" aria-hidden="true" /></a>;
export const Btn = ({ to }: { to: [string, string] }) => <a className="btn" href={to[1]} {...out(to[1])}>{to[0]}</a>;
/* Archivo's ampersand is an ornament; in a heading the body face's plain one is set instead */
export const amp = (t: string) => t.split(" & ").flatMap((x, i) => (i ? [<span className="abt__amp" key={i}> &amp; </span>, x] : [x]));
export const Dot = () => <span className="abt__dot" aria-hidden="true" />;
/* a heading that ends on the red full stop: its last word and the stop stay on one line, so the stop never drops alone */
export const stop = (t: string) => { const i = t.lastIndexOf(" "); return <>{amp(t.slice(0, i + 1))}<span className="cpg__nb">{t.slice(i + 1)}<Dot /></span></>; };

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
        <div>{eye && <p className="abt__eye">{eye}</p>}<h2>{amp(title)}</h2></div>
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
          <div className="abt__art" aria-hidden="true"><img src="/about/mark.webp" alt="" width={1070} height={664} loading="lazy" /></div>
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
export const Face = ({ name, avatar, size }: { name: string; avatar: string | null; size: number }) => <span className="abt__face">{avatar ? <img src={avatar} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" /> : initials(name)}</span>;

/* the legal family, as the row under the head of each of its pages */
export const LEGAL: [string, string][] = [["Privacy Policy", "/privacy"], ["Terms of Service", "/terms"], ["Cookie Policy", "/cookies"], ["Impressum", "/impressum"]];

export const Motion = AboutMotion;
