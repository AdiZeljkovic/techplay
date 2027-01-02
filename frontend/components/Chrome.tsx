"use client";
import { useEffect, useRef, useState, type MouseEvent as Press, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { ThemeButton } from "./Theme";
import { Icon } from "./ui";
import { useSession } from "./Session";
import { useSiteLinks } from "./SiteLinks";
import { NAV, toolArt } from "@/lib/nav";
import { HELP, SITE } from "@/lib/api";

/* The menu's own marks, drawn on the same 24 grid as Icon */
const MARK: Record<string, ReactNode> = {
  News: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M7.5 9h5M7.5 12h9M7.5 15h9" /></>,
  Reviews: <path d="m12 4 2.5 5.1 5.5.8-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.5-.8z" />,
  Guides: <path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2ZM12 6v14" />,
  Hardware: <><rect x="7" y="7" width="10" height="10" rx="1.5" /><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" /></>,
  Readers: <path d="M4 5h16v11h-9l-4 3.5V16H4zM8 9h8M8 12h5" />,
  Studios: <path d="M5 20V5h9v15M14 10h5v10M3 20h18M8.5 9h2M8.5 13h2" />,
  Trophies: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6" />,
  Lists: <path d="M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1" />,
  Shop: <path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0" />,
  Settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
};
const Mark = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{MARK[n]}</svg>;

const TOOLS = [["gta", "/gta6", "GTA 6 Hub", "Map, characters, vehicles, weapons"], ["gw2", "/gw2", "GW2 Advisor", "What to do next in Guild Wars 2"], ["backlog", "/backlog-advisor", "What to play next", "Scored from the games you own"], ["lists", "/lists", "Game Lists", "Rankings and tier lists"]];

/* The phone's and the tablet's navigation: the bar at the foot, and the menu its last key opens. The bar stays on top of the
   menu, so the key that opened it closes it. Red card first (the member, or the way in), then the sections as an app's icons,
   then the hubs and tools as pictures to swipe (the owner's choice, 2026-12-29) */
type At = "home" | "games" | "releases" | "you" | "menu" | "none";
export function TabBar({ on = "home" }: { on?: "home" | "games" | "releases" | "none" }) {
  const [open, setOpen] = useState(false), { me, account, user, ready, signOut, setSearchOpen } = useSession(), who = me?.username ?? account?.username, { discord } = useSiteLinks();
  const path = usePathname(), home = who ? `${SITE}/profile/${encodeURIComponent(who)}` : `${SITE}/login`, mine = !!who && decodeURIComponent(path ?? "") === `/profile/${who}`, member = ready && user === "member" && !!who;
  /* where the red chip stands. A tap sends it off at once, before the next page has answered; that page then opens with it in place */
  const [go, setGo] = useState<At | null>(null), here: At = mine || path === "/login" ? "you" : on, at: At = go ?? (open ? "menu" : here);
  const tab = (k: At, cls = "") => ({ className: `tab${cls}${at === k ? " is-on" : ""}`, "aria-current": here === k && !open ? "page" as const : undefined, onClick: (e: Press) => { if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) setGo(k); } });
  const btn = useRef<HTMLButtonElement>(null), bar = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null);
  const shut = () => { setOpen(false); btn.current?.focus(); };

  /* a page that never came, or one the browser kept and brings back, puts the chip where it belongs */
  useEffect(() => {
    const back = (e: PageTransitionEvent) => { if (e.persisted) setGo(null); }, t = go ? setTimeout(() => setGo(null), 8000) : 0;
    addEventListener("pageshow", back);
    return () => { removeEventListener("pageshow", back); clearTimeout(t); };
  }, [go]);

  useEffect(() => {
    if (!open) return;
    const els = document.querySelectorAll<HTMLElement>("#main, .ftx, #hdr");
    els.forEach((el) => { el.inert = true; });
    document.body.style.overflow = "hidden";
    box.current?.scrollTo(0, 0); box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); btn.current?.focus(); return; }
      if (e.key !== "Tab") return;
      const f = [bar.current, box.current].flatMap((r) => [...(r?.querySelectorAll<HTMLElement>("a, button") ?? [])]).filter((x) => x.getClientRects().length), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    /* Going back to a page the browser kept must not find its menu open, and a window made wide has no bar to close it with */
    const away = () => setOpen(false), wide = matchMedia("(min-width: 1280px)");
    document.addEventListener("keydown", key); addEventListener("pagehide", away); wide.addEventListener("change", away);
    return () => {
      els.forEach((el) => { el.inert = false; }); document.body.style.overflow = "";
      document.removeEventListener("keydown", key); removeEventListener("pagehide", away); wide.removeEventListener("change", away);
    };
  }, [open]);

  /* A row of filters that scrolls sideways opens with the chosen one in view, not at its beginning */
  useEffect(() => {
    document.querySelectorAll<HTMLElement>(".fch [aria-current]").forEach((l) => {
      const row = l.closest<HTMLElement>(".fch")!;
      if (row.scrollWidth > row.clientWidth) row.scrollLeft += l.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - l.offsetWidth) / 2;
    });
  }, [path]);

  const apps: [string, string][] = [["News", "/news"], ["Reviews", "/reviews"], ["Guides", "/guides"], ["Hardware", "/hardware"], ["Studios", "/studios"], ["Lists", "/lists"], member ? ["Trophies", `/profile/${encodeURIComponent(who)}?tab=achievements`] : ["Readers", "/reader-reviews"], ["Shop", "/shop"]];
  /* The dialog locks the page itself: let the menu let go of it first */
  const search = () => { setOpen(false); setTimeout(() => setSearchOpen(true)); };
  return (
    <>
      <nav className="tabbar" aria-label="Main" data-at={at} ref={bar}>
        <i className={`tab__on${go && here === "none" ? " is-in" : ""}`} key={at === "none" ? "off" : "on"} aria-hidden="true" />
        <a href="/" {...tab("home")}><Icon n="home" /><span>Home</span></a>
        <a href={`${SITE}/games`} {...tab("games")}><Icon n="pad" /><span>Games</span></a>
        <a href={`${SITE}/calendar`} {...tab("releases")}><Icon n="cal" /><span>Releases</span></a>
        <a href="/login" {...tab("you", " for-guest")}><Icon n="user" /><span>You</span></a>
        <a href={home} {...tab("you", " for-member")}><Icon n="user" /><span>You</span></a>
        <button ref={btn} className={`tab${at === "menu" ? " is-on" : ""}`} type="button" aria-haspopup="dialog" aria-expanded={open} aria-controls="mnu" onClick={() => { setGo(null); if (open) shut(); else setOpen(true); }}><Icon n={open ? "x" : "menu"} /><span>{open ? "Close" : "Menu"}</span></button>
      </nav>
      <div className={`mnu${open ? " is-open" : ""}`} id="mnu" role="dialog" aria-label="Menu">
        <div className="mnu__scrim" onClick={shut} />
        <div className="mnu__box" ref={box} tabIndex={-1}>
          <div className="mnu__me">
            {member ? (
              <div className="mnu__who">
                <a href={home}><img src={me?.avatar ?? "/brand/face.svg"} alt="" referrerPolicy="no-referrer" /><span><b>{me?.name ?? who}</b><small>View profile</small></span></a>
                <a className="mnu__set" href="/settings" aria-label="Settings"><Mark n="Settings" /></a>
              </div>
            ) : (
              <div className="mnu__in"><b>All your games in one place</b><p><a className="pill" href={`${SITE}/register`}>Join TechPlay<span className="disc" aria-hidden="true" /></a><a className="mnu__sign" href={`${SITE}/login`}>Sign in</a></p></div>
            )}
            <div className="mnu__row"><button className="mnu__find" type="button" onClick={search}><Icon n="search" />Search games and stories</button><ThemeButton className="mnu__set" /></div>
          </div>
          <ul className="mnu__apps">{apps.map(([n, href]) => <li key={n}><a href={SITE + href}><i><Mark n={n} /></i>{n}</a></li>)}</ul>
          <ul className="mnu__tools" aria-label="Hubs and tools">{TOOLS.map(([k, href, n, line]) => <li key={k}><a href={SITE + href}><span><Image src={toolArt(k)} alt="" fill unoptimized /></span><b>{n}</b><small>{line}</small></a></li>)}</ul>
          <p className="mnu__ft"><a href={`${SITE}/about`}>About</a><a href={HELP}>Help</a><a href={discord}>Discord</a>{member ? <button type="button" onClick={() => { shut(); void signOut(); }}>Sign out</button> : <a href={`${SITE}/contact`}>Contact</a>}</p>
        </div>
      </div>
    </>
  );
}

export { NAV };