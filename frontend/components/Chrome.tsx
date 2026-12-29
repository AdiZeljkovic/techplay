"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "./ui";
import { useSession } from "./Session";
import { FOOTER, NAV } from "@/lib/nav";
import { SITE } from "@/lib/api";

export function TabBar({ on = "home" }: { on?: "home" | "games" | "releases" | "none" }) {
  const [open, setOpen] = useState(false), { me, account, user, ready, signOut } = useSession(), who = me?.username ?? account?.username;
  const path = usePathname(), mine = !!who && decodeURIComponent(path ?? "") === `/profile/${who}`;
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const shut = () => { setOpen(false); btn.current?.focus(); };

  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("#main, .ftx, #hdr");
    els.forEach((el) => { el.inert = open; });
    document.body.style.overflow = open ? "hidden" : "";
    if (open) box.current?.querySelector<HTMLElement>("button")?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && open) shut(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);

  const groups = [
    { title: "Read", links: FOOTER[1].links },
    { title: "Games", links: FOOTER[0].links },
    { title: "Hubs & Tools", links: FOOTER[2].links },
    { title: "TechPlay", links: [...FOOTER[3].links.filter((l) => /About|Help|Shop|Support/.test(l.label)), { label: "Discord", href: "https://discord.gg/wPQG9gUMXH" }] },
  ];
  return (
    <>
      <nav className="tabbar" aria-label="Main">
        <a className="tab" href="/" aria-current={on === "home" ? "page" : undefined}><Icon n="home" /><span>Home</span></a>
        <a className="tab" href={`${SITE}/games`} aria-current={on === "games" ? "page" : undefined}><Icon n="pad" /><span>Games</span></a>
        <a className="tab" href={`${SITE}/calendar`} aria-current={on === "releases" ? "page" : undefined}><Icon n="cal" /><span>Releases</span></a>
        <a className="tab for-guest" href="/login"><Icon n="user" /><span>You</span></a>
        <a className="tab for-member" href={who ? `${SITE}/profile/${who}` : `${SITE}/login`} aria-current={mine ? "page" : undefined}><Icon n="user" /><span>You</span></a>
        <button ref={btn} className="tab" type="button" data-sheet="" aria-expanded={open} aria-controls="sheet" onClick={() => setOpen(true)}><Icon n="menu" /><span>Menu</span></button>
      </nav>
      <div className={`sheet${open ? " is-open" : ""}`} id="sheet" role="dialog" aria-modal="true" aria-label="Everything on TechPlay">
        <div className="sheet__scrim" onClick={shut} />
        <div className="sheet__box" ref={box} onKeyDown={(e) => {
          if (e.key !== "Tab") return;
          const f = [...box.current!.querySelectorAll<HTMLElement>("button, a")].filter((x) => x.offsetParent), first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }}>
          <div className="sheet__h"><h2>Everything on TechPlay</h2><button className="iconbtn" type="button" aria-label="Close" onClick={shut}><Icon n="x" /></button></div>
          {/* The account menu hangs under the header, which a small screen does not have: this is the only way out there */}
          {ready && user === "member" && who && (
            <section><p className="label">Your account</p><div className="links">
              {[["Profile", ""], ["Collection", "?tab=library"], ["Trophies", "?tab=achievements"], ["Quests", "?tab=progression"]].map(([l, q]) => <a key={l} href={`${SITE}/profile/${encodeURIComponent(who)}${q}`}>{l}</a>)}
              <a href={`/settings`}>Settings</a>
              <button type="button" onClick={() => { shut(); void signOut(); }}>Sign out</button>
            </div></section>
          )}
          {groups.map((g) => (
            <section key={g.title}><p className="label">{g.title}</p><div className="links">{g.links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}</div></section>
          ))}
        </div>
      </div>
    </>
  );
}

export { NAV };
