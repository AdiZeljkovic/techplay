"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "./ui";
import { Bell } from "./Bell";
import { ThemeButton } from "./Theme";
import { CartBtn } from "./CartBtn";
import dynamic from "next/dynamic";
import { COUNTS, type Counts } from "./chat/data";
import { RankUp, rankMe } from "./RankUp";
import { useSession } from "./Session";
import { send, store, useApi } from "@/lib/client";
import { NAV, type NavItem } from "@/lib/nav";
import type { ReactNode } from "react";
import { SITE } from "@/lib/api";
import { rankColor, rankMini, rankTitle } from "@/lib/ranks";

/* The chat card is a third of the site's own script and a guest never opens it: fetched for members, once the page is quiet */
const card = () => import("./chat/Chats");
const Chats = dynamic(() => card().then((m) => m.Chats), { ssr: false });

function Panel({ item, open }: { item: NavItem; open: boolean }) {
  return (
    <div className={`panel${open ? " is-open" : ""}`} id={item.id}>
      <div className="wrap panel__in">
        {item.cols!.map((c, i) => (
          <div className="panel__col" key={i}>
            {c.title && <p className="panel__h">{c.title}</p>}
            <ul>
              {c.links.map((l) => (
                <li key={l.href + l.label}><a className="plink" href={l.href}>
                  {l.icon && <img src={`/menu/${l.icon}.webp`} alt="" width={28} height={28} loading="lazy" />}
                  <span><b>{l.label}</b>{l.sub && <small>{l.sub}</small>}</span>
                </a></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/* The account menu's shortcuts: [label, profile screen]. Only what the member's own profile holds: messages are the envelope
   two keys to the left and Game Lists sit under Tools, so neither is repeated here (asked 2026-12-25) */
const GO: [string, string][] = [["Collection", "library"], ["Trophies", "achievements"], ["Quests", "progression"]];
const GLYPH: Record<string, ReactNode> = {
  Collection: <><rect x="3" y="4" width="5" height="16" rx="1" /><rect x="10" y="4" width="5" height="16" rx="1" /><path d="m17.5 5.2 3.3.9-3.9 14.4-3-.8" /></>,
  Trophies: <><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6" /></>,
  Quests: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r=".6" fill="currentColor" /></>,
  Settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></>,
  "Sign out": <><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" /><path d="M10 8l-4 4 4 4M6 12h10" /></>,
};

/* Which paths light which item */
const HERE: Record<string, string[]> = {
  News: ["/news"], Reviews: ["/reviews", "/reader-reviews"], Hardware: ["/hardware"], Guides: ["/guides"], Games: ["/games", "/calendar"], Studios: ["/studios"],
  Tools: ["/gta6", "/gw2", "/backlog-advisor", "/lists"], Shop: ["/shop", "/cart"],
};

export function Header({ nav = NAV, panels, tints, wide }: { nav?: NavItem[]; panels?: Record<string, ReactNode>; tints?: Record<string, string>; wide?: boolean }) {
  const { setSearchOpen, signOut, me, account, user, ready } = useSession(), member = ready && user === "member";
  const path = usePathname() ?? "";
  const here = (label: string) => (HERE[label] ?? []).some((p) => path === p || path.startsWith(`${p}/`));
  const [open, setOpen] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  /* The member's chats: null is closed, "list" is every chat, anything else is said in Chats.tsx */
  const [chat, setChat] = useState<string | null>(null);
  /* the numbers on the envelope and the bell, once a minute as on production, and when the reader comes back to the tab */
  const counts = useApi<Counts>(member ? COUNTS : null, { every: 60000 }), unread = counts.data?.unread_messages ?? 0;
  const { reload: recount } = counts;
  useEffect(() => { if (!member) return; const t = setTimeout(() => void card().catch(() => {}), 2500); return () => clearTimeout(t); }, [member]);
  useEffect(() => { if (!member) return; const f = () => { if (!document.hidden) void recount(); }; document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, [member, recount]);
  const [rank, setRank] = useState<string | null>(null), asked = useRef(false);
  const hoverT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hoverOpened = useRef(false);
  const noHover = useRef(false);
  const root = useRef<HTMLElement>(null);
  const meBtn = useRef<HTMLButtonElement>(null);
  const who = me?.username ?? account?.username ?? "";
  /* The account card is in every page's markup, a guest's too: without a name it would hand Google links to nobody's profile. */
  const mine = (tab = "") => who ? `${SITE}/profile/${encodeURIComponent(who)}${tab && `?tab=${tab}`}` : `${SITE}/login`;
  const rankPct = me?.next ? Math.max(0, Math.min(100, Math.round((((me.xp ?? 0) - (me.rankMin ?? 0)) / Math.max(1, (me.nextMin ?? 0) - (me.rankMin ?? 0))) * 100))) : 100;

  const close = useCallback((refocus = false) => {
    setOpen((cur) => {
      if (refocus && cur) (document.querySelector(`[data-nav="${cur}"]`) as HTMLElement | null)?.focus();
      return null;
    });
  }, []);

  const openChat = useCallback((at = "list") => { setMenu(false); close(); setChat(at); }, [close]);
  const shutChat = useCallback(() => { setChat(null); if (/^#(?:chats$|chat=|friends$)/.test(location.hash)) history.replaceState(history.state, "", location.pathname + location.search); }, []);
  /* A link to #chats anywhere opens the panel, #friends opens it on the friends (a friend request in the bell), and #chat=username
     opens the chat with that member (a profile's Message button). A guest who follows one signs in first and comes back to it. */
  useEffect(() => {
    if (!ready) return;
    const f = () => {
      let h = location.hash; try { h = decodeURIComponent(h); } catch { /* a stray % */ }
      if (!/^#(?:chats$|friends$|chat=.)/.test(h)) return;
      if (!member) { location.replace(`/login?redirect=${encodeURIComponent(location.pathname + location.search + location.hash)}`); return; }
      openChat(h === "#chats" ? "list" : h === "#friends" ? "friends" : `@${h.slice(6)}`);
    };
    f(); addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, [openChat, ready, member]);
  useEffect(() => { if (!member) { setChat(null); setRank(null); } }, [member]);

  /* A new rank gets its screen by itself, once, on the first page opened after it was reached. Only the page's first answer
     counts: a rank reached while someone is reading or writing waits for the next page. */
  const { data: numbers, put: putCounts } = counts;
  useEffect(() => {
    if (!numbers || !me || asked.current) return;
    asked.current = true;
    const up = numbers.rank_up;
    if (!up?.rank || location.hash || store.get("tp_rank_seen") === up.id) return;
    store.set("tp_rank_seen", up.id); setRank(up.rank);
    putCounts((d) => ({ ...d!, rank_up: null, unread_notifications: Math.max(0, d!.unread_notifications - 1) }));
    void send(`/notifications/${up.id}/read`, { method: "PATCH", quiet: true }).catch(() => { /* it stays unread in the bell, and does not open by itself again */ });
  }, [numbers, me, putCounts]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      noHover.current = true;
      close(true);
      setMenu((m) => { if (m) meBtn.current?.focus(); return false; });
    };
    const away = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest?.(".menu, .me")) setMenu(false); };
    document.addEventListener("keydown", key); document.addEventListener("click", away);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("click", away); };
  }, [close]);

  /* Up and down walk the account menu, Home and End jump to its ends */
  const menuKeys = (e: React.KeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("a, button")], k = all.indexOf(document.activeElement as HTMLElement);
    const to = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (k + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length;
    all[to]?.focus();
  };

  /* Solid once the page scrolls, on every page: content must never show through the bar and the search field */
  useEffect(() => {
    const on = () => root.current?.classList.toggle("is-solid", scrollY > 48);
    on(); addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  const arrows = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const all = [...root.current!.querySelectorAll<HTMLElement>(".nav__link")];
    const k = all.indexOf((e.currentTarget as HTMLElement).closest(".nav__item")!.querySelector(".nav__link") as HTMLElement) + (e.key === "ArrowRight" ? 1 : -1);
    all[(k + all.length) % all.length].focus();
  };

  /* A menu the pointer opened shuts when the pointer goes elsewhere: to the tools, or to the darkened page (which is inside the header too) */
  const leave = () => { clearTimeout(hoverT.current); if (hoverOpened.current) hoverT.current = setTimeout(() => close(), 180); };

  /* The arrow button opens and closes a menu. A tab with no page of its own (Tools) is that button itself: the word only opens the menu. */
  const toggle = (id: string) => {
    clearTimeout(hoverT.current);
    if (open === id && hoverOpened.current) { hoverOpened.current = false; return; }
    hoverOpened.current = false;
    setOpen(open === id ? null : id); setMenu(false);
  };
  const down = (e: React.KeyboardEvent, id: string) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(id); requestAnimationFrame(() => (document.querySelector(`#${id} a`) as HTMLElement | null)?.focus()); }
    else arrows(e);
  };

  return (
    <header className={wide ? "hdr hdr--wide" : "hdr"} id="hdr" ref={root} style={me?.rank ? { ["--rc" as string]: rankColor(me.rank) } : undefined}
      onMouseLeave={() => { clearTimeout(hoverT.current); hoverT.current = setTimeout(() => close(), 180); }}
      onMouseEnter={() => clearTimeout(hoverT.current)}
      onBlur={(e) => {
        const to = e.relatedTarget as HTMLElement | null;
        if (!to) return;
        if (!to.closest(".panel.is-open") && !to.matches('[aria-expanded="true"]')) close();
        if (!to.closest(".menu") && !to.closest(".me")) setMenu(false);
      }}>
      <div className="wrap">
        <div className="hdr__in" onMouseEnter={() => clearTimeout(hoverT.current)}>
          <a className="hdr__logo" href="/" aria-label="TechPlay home"><img src="/brand/logo.png" width={801} height={133} alt="" /></a>
          <nav className="nav" aria-label="Primary"><ul className="nav__list">
            {nav.map((n) => (
              <li className="nav__item" key={n.label} style={n.id && tints?.[n.id] ? { ["--f" as string]: tints[n.id] } : undefined}
                onMouseEnter={() => { if (!n.id || noHover.current) return; clearTimeout(hoverT.current); hoverT.current = setTimeout(() => { hoverOpened.current = true; setOpen(n.id!); setMenu(false); }, 120); }}
                onMouseLeave={() => { noHover.current = false; }}>
                {n.href
                  ? <a className="nav__link" href={n.href} aria-current={here(n.label) ? "page" : undefined} onKeyDown={arrows}>{n.label}</a>
                  : <button className="nav__link" type="button" data-nav={n.id} aria-expanded={open === n.id} aria-controls={n.id} aria-current={here(n.label) ? "true" : undefined} onClick={() => toggle(n.id!)} onKeyDown={(e) => down(e, n.id!)}>{n.label}<i className="nav__chev" aria-hidden="true"><Icon n="chev" /></i></button>}
                {n.id && <>
                  {n.href && <button className="nav__chev" type="button" data-nav={n.id} aria-expanded={open === n.id} aria-controls={n.id} aria-label={`${n.label} menu`} onClick={() => toggle(n.id!)} onKeyDown={(e) => down(e, n.id!)}><Icon n="chev" /></button>}
                  {panels?.[n.id] ? <div className={`panel${open === n.id ? " is-open" : ""}`} id={n.id}>{panels[n.id]}</div> : <Panel item={n} open={open === n.id} />}
                </>}
              </li>
            ))}
          </ul></nav>
          <div className="hdr__tools" onMouseEnter={leave} onClickCapture={() => { if (open) close(); }}>
            <button className="hsearch" type="button" aria-label="Search TechPlay" onClick={() => setSearchOpen(true)}><Icon n="search" /><span className="hsearch__l">Search games, news, guides...</span><span className="hsearch__s">Search</span></button>
            <CartBtn />
            <ThemeButton />
            <a className="signin for-guest" href={`${SITE}/login`}>Sign in</a>
            <a className="cmd cmd--sm for-guest" href={`${SITE}/register`}>Join TechPlay</a>
            <button className="iconbtn for-member" type="button" aria-haspopup="dialog" aria-label={unread ? `Messages, ${unread} unread` : "Messages"} onClick={() => openChat()}><Icon n="mail" />{unread > 0 && <span className="dot" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}</button>
            <Bell onRank={setRank} />
            <button ref={meBtn} className="me for-member" type="button" aria-expanded={menu} aria-controls="menu-me" aria-label={`Account menu${me ? `, Level ${me.level}` : ""}`}
              onClick={() => { setMenu(!menu); close(); }}
              onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setMenu(true); close(); requestAnimationFrame(() => (document.querySelector("#menu-me a, #menu-me button") as HTMLElement | null)?.focus()); } }}>
              <span className="me__av" style={{ ["--p" as string]: `${me?.pct ?? 0}%` }}>
                <img src={me?.avatar ?? "/brand/face.svg"} alt="" referrerPolicy="no-referrer" />
                {me && <em>{me.level}</em>}
              </span>
              {me && <span className="me__lv"><b>{me.name?.split(" ")[0] ?? me.username}</b><small>{rankTitle(me.rank) || `Level ${me.level}`}</small></span>}
              <span className="me__chev"><Icon n="chev" /></span>
            </button>
          </div>
        </div>
        <div className="mtop">
          <a className="mtop__logo" href="/" aria-label="TechPlay home"><img src="/brand/logo.png" width={801} height={133} alt="" /></a>
          <button className="iconbtn" type="button" aria-label="Search TechPlay" onClick={() => setSearchOpen(true)}><Icon n="search" /></button>
          <CartBtn />
          <button className="iconbtn for-member" type="button" aria-haspopup="dialog" aria-label={unread ? `Messages, ${unread} unread` : "Messages"} onClick={() => openChat()}><Icon n="mail" />{unread > 0 && <span className="dot" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}</button>
          <Bell onRank={setRank} />
          <a className="signin for-guest" href={`${SITE}/login`}>Sign in</a>
          <a className="cmd mtop__join for-guest" href={`${SITE}/register`} aria-label="Join TechPlay">Join</a>
        </div>
      </div>
      <div className={`menu${menu ? " is-open" : ""}`} id="menu-me" onKeyDown={menuKeys}>
        {/* One card, one link to the profile. The face and the name are on the key above, so the card holds only what the key
            cannot: where you stand (the owl, the rank, the bar, what is left to the next rank) and the way to the profile */}
        <a className="acct__id" href={mine()} aria-label={`Your profile${me?.rank ? `, ${rankTitle(me.rank)}` : ""}`}>
          <span className="acct__who">
            {me?.rank && <img className="acct__owl" src={rankMini(me.rank)} alt="" width={52} height={52} />}
            <b>{me?.rank ? rankTitle(me.rank) : me?.name ?? who}</b>
            <span className="acct__view">Profile<Icon n="arrow" /></span>
          </span>
          {me?.rank && <span className="acct__rt">
            <span className="acct__bar"><i style={{ width: `${rankPct}%` }} /></span>
            <small>{me.next ? `${Math.max(0, (me.nextMin ?? 0) - (me.xp ?? 0)).toLocaleString("en-US")} XP to ${rankTitle(me.next)}` : `${(me.xp ?? 0).toLocaleString("en-US")} XP, top rank`}</small>
          </span>}
        </a>
        <ul className="acct__go">
          {GO.map(([label, tab]) => <li key={label}><a href={mine(tab)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{GLYPH[label]}</svg>{label}</a></li>)}
        </ul>
        <div className="acct__ft">
          <a href={`${SITE}/settings`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{GLYPH.Settings}</svg>Settings</a>
          <button type="button" onClick={() => { setMenu(false); void signOut(); }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{GLYPH["Sign out"]}</svg>Sign out</button>
        </div>
      </div>
      <div className={`scrim${open ? " is-on" : ""}`} onMouseEnter={leave} onClick={() => close()} />
      {member && chat !== null && <Chats at={chat} go={setChat} onClose={shutChat} />}
      {rank && me && <RankUp me={rankMe(me, rank)} onClose={() => setRank(null)} />}
    </header>
  );
}
