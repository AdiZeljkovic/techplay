"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAccount, useGw2 } from "./Account";
import { TopAd } from "./Ads";
import { ago } from "./hero";
import type { Gw2Dashboard } from "./types";

export type Entry = readonly [string, string];
const TABS = [["Tonight", "/gw2"], ["What next", "/gw2/next"], ["Hero", "/gw2/hero"], ["Database", "/gw2/database"], ["Guides", "/gw2/guides"], ["What changed", "/gw2/whats-new"]] as const;
const HERO = [["Overview", "/gw2/hero"], ["Ascended", "/gw2/ascended"], ["Achievements", "/gw2/achievements"], ["Masteries", "/gw2/masteries"], ["Fractals", "/gw2/fractals"], ["Raids and bosses", "/gw2/content"], ["Legendary", "/gw2/legendary"], ["Story", "/gw2/story"], ["Account", "/gw2/account"]] as const;
/* The window's one menu: everything the advisor has, in four groups */
const MENU: [string | null, readonly Entry[]][] = [
  [null, [["Tonight", "/gw2"], ["What next", "/gw2/next"]]],
  ["Your account", HERO],
  ["Database", [["Recipes", "/gw2/database"], ["Crafting planner", "/gw2/planner"], ["Mastery tracks", "/gw2/database/masteries"], ["Mastery insights", "/gw2/database/insights"]]],
  ["Read", [["Guides", "/gw2/guides"], ["What changed", "/gw2/whats-new"]]],
];

/* Whose account the pages are reading, and the way to change it */
function Who() {
  const { state, conn, setOpen, busy } = useAccount();
  return (
    <button type="button" className="tyr__who" onClick={() => setOpen(true)}>
      <b>{conn?.account_name ?? "Your own account"}</b><span>{state === "loading" ? "Opening" : state === "guest" ? "Sign in to connect it" : state === "none" ? "Connect it" : state === "error" ? "Did not load" : state === "failed" ? "The read did not work" : busy || !conn?.last_synced_at ? "Being read now" : `Read ${ago(conn.last_synced_at)}`}</span>
    </button>
  );
}

/* The bar over the two map screens. Every other page is a window with its own menu. */
export function Tabs({ on }: { on: string }) {
  const strip = useRef<HTMLElement>(null);
  useEffect(() => { const b = strip.current, a = b?.querySelector<HTMLElement>("[aria-current]"); if (b && a && a.getBoundingClientRect().right > b.getBoundingClientRect().right) b.scrollLeft = b.scrollWidth; }, [on]);
  return (
    <div className="tyr__bar">
      <nav ref={strip} aria-label="GW2 Advisor"><ul>{TABS.map(([t, h]) => <li key={h}><a href={h} aria-current={on === t ? "page" : undefined}>{t}</a></li>)}</ul></nav>
      <Who />
    </div>
  );
}

/* What waits behind an entry, for a connected account. sub: the pages under the entry you are in, such as the other guides.
   On a small screen the list folds behind one button that names the page you are on. */
function Menu({ on, sub }: { on: string; sub?: { of: string; list: readonly Entry[]; on: string } }) {
  const [open, setOpen] = useState(false), c = useGw2<Gw2Dashboard>("/gw2/dashboard", { keep: true }).data?.cards;
  const one = c?.achievements.one_step_away, free = c?.masteries.unspent_total, level = c?.fractals?.personal_level;
  const figs: Record<string, string | null | undefined> = { Ascended: c?.gear && `${c.gear.ascended_core} of ${c.gear.core_slots}`, Achievements: one ? `${one} close` : null, Masteries: free ? `${free} to spend` : null, Fractals: level ? `Level ${level}` : null };
  return (
    <div className={`gw__menu${open ? " is-open" : ""}`}><div className="gw__in">
      <Who />
      <button type="button" className="gw__tog" aria-expanded={open} aria-controls="gw-menu" onClick={() => setOpen(!open)}><span>{on}</span><small>{open ? "Close" : "Menu"}</small></button>
      <nav id="gw-menu" aria-label="GW2 Advisor">
        {MENU.map(([group, list]) => (
          <div key={group ?? "top"}>
            {group && <h2>{group}</h2>}
            <ul>{list.map(([t, h]) => (
              <li key={h}>
                <a href={h} aria-current={on === t ? (sub?.of === t ? "true" : "page") : undefined}><span>{t}</span>{figs[t] && <small>{figs[t]}</small>}</a>
                {sub?.of === t && <ul>{sub.list.map(([s, p]) => <li key={p}><a href={p} aria-current={sub.on === s ? "page" : undefined}>{s}</a></li>)}</ul>}
              </li>
            ))}</ul>
          </div>
        ))}
      </nav>
    </div></div>
  );
}

/* One page of the advisor: a window over the page's art, as wide as the header. The menu stands on its left, the title and the page's own
   controls head the rest. on: the menu entry the page is. set: its controls. ad: the unit seen without scrolling. */
export function Page({ art, on, sub, title, line, icon, set, ad, children }: { art: string; on: string; sub?: { of: string; list: readonly Entry[]; on: string }; title: ReactNode; line?: ReactNode; icon?: string | null; set?: ReactNode; ad?: boolean; children?: ReactNode }) {
  return (
    <main id="main" className="tyr gwp">
      <div className="gw__art"><img src={`/gw2/${art}.webp`} alt="" /></div>
      <div className="gw__win">
        <Menu on={on} sub={sub} />
        <div className="gw__main">
          <header className="gw__head">{icon && <img src={icon} alt="" width={64} height={64} />}<div><h1>{title}</h1>{line && <p>{line}</p>}</div>{set}</header>
          <div className="gw__body">{ad && <TopAd />}{children}</div>
        </div>
      </div>
      <small className="gw__cr">Art © ArenaNet</small>
    </main>
  );
}
