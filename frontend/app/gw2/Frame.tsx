"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { useAccount, useGw2 } from "./Account";
import { TopAd } from "./Ads";
import { ago } from "./hero";
import type { Gw2Dashboard } from "./types";

export const TABS = [["Tonight", "/gw2"], ["What next", "/gw2/next"], ["Hero", "/gw2/hero"], ["Database", "/gw2/database"], ["Guides", "/gw2/guides"], ["What changed", "/gw2/whats-new"]] as const;
export const HERO = [["Overview", "/gw2/hero"], ["Ascended", "/gw2/ascended"], ["Achievements", "/gw2/achievements"], ["Masteries", "/gw2/masteries"], ["Fractals", "/gw2/fractals"], ["Raids and bosses", "/gw2/content"], ["Legendary", "/gw2/legendary"], ["Story", "/gw2/story"], ["Account", "/gw2/account"]] as const;
const DATA = [["Recipes", "/gw2/database"], ["Crafting planner", "/gw2/planner"], ["Mastery tracks", "/gw2/database/masteries"], ["Mastery insights", "/gw2/database/insights"]] as const;

/* Where you are in the advisor, and whose account the page is reading */
export function Tabs({ on }: { on: string }) {
  const { state, conn, setOpen, busy } = useAccount(), strip = useRef<HTMLElement>(null);
  useEffect(() => { const b = strip.current, a = b?.querySelector<HTMLElement>("[aria-current]"); if (b && a && a.getBoundingClientRect().right > b.getBoundingClientRect().right) b.scrollLeft = b.scrollWidth; }, [on]);
  return (
    <div className="tyr__bar">
      <nav ref={strip} aria-label="GW2 Advisor"><ul>{TABS.map(([t, h]) => <li key={h}><a href={h} aria-current={on === t ? "page" : undefined}>{t}</a></li>)}</ul></nav>
      <button type="button" className="tyr__who" onClick={() => setOpen(true)}>
        <b>{conn?.account_name ?? "Your own account"}</b><span>{state === "loading" ? "Opening" : state === "guest" ? "Sign in to connect it" : state === "none" ? "Connect it" : state === "error" ? "Did not load" : state === "failed" ? "The read did not work" : busy || !conn?.last_synced_at ? "Being read now" : `Read ${ago(conn.last_synced_at)}`}</span>
      </button>
    </div>
  );
}

/* The panel's own menu. keys: Q and E turn the page, the way shoulder buttons do in a game menu. */
export function SideNav({ label, list, on, figs = {}, keys }: { label: string; list: readonly (readonly [string, string])[]; on: string; figs?: Record<string, string | null>; keys?: boolean }) {
  const box = useRef<HTMLUListElement>(null);
  /* On a phone the menu is a strip, and the page you are on may be past its edge */
  useEffect(() => { const b = box.current, a = b?.querySelector<HTMLElement>("[aria-current]"); if (b && a && b.scrollWidth > b.clientWidth) b.scrollLeft = a.offsetLeft - 16; const s = b?.closest<HTMLElement>(".gw__in"); if (a && s && s.scrollHeight > s.clientHeight) s.scrollTop = Math.max(0, a.getBoundingClientRect().top - s.getBoundingClientRect().top - s.clientHeight / 2); }, [on, Object.keys(figs).length]);
  useEffect(() => {
    if (!keys) return;
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const d = e.key.toLowerCase() === "e" ? 1 : e.key.toLowerCase() === "q" ? -1 : 0; if (!d) return;
      const i = list.findIndex(([t]) => t === on);
      box.current?.querySelectorAll("a")[(i + d + list.length) % list.length]?.click();
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [on, keys, list]);
  return (
    <nav className="gw__nav" aria-label={label}>
      <h2>{label}{keys && <span aria-hidden="true"><kbd className="kb">Q</kbd><kbd className="kb">E</kbd></span>}</h2>
      <ul ref={box}>{list.map(([t, h]) => <li key={h}><a href={h} aria-current={on === t ? "page" : undefined}><span>{t}</span>{figs[t] && <small>{figs[t]}</small>}</a></li>)}</ul>
    </nav>
  );
}

/* The Hero window's pages, each with what waits behind it */
function HeroNav({ on }: { on: string }) {
  const c = useGw2<Gw2Dashboard>("/gw2/dashboard", { keep: true }).data?.cards, level = c?.fractals?.personal_level, one = c?.achievements.one_step_away, free = c?.masteries.unspent_total;
  return <SideNav keys label="Hero" list={HERO} on={on} figs={c ? { Ascended: c.gear ? `${c.gear.ascended_core} of ${c.gear.core_slots}` : null, Achievements: one ? `${one} close` : null, Masteries: free ? `${free} to spend` : null, Fractals: level ? `Level ${level}` : null } : {}} />;
}

/* One page of the advisor: the ink panel holds where you are and what you can set, the art and the title head the rest.
   hero, data: which entry of that menu the page is. side: the page's own controls. ad: the unit seen without scrolling. */
export function Page({ art, on, hero, data, title, line, icon, side, ad, children }: { art: string; on: string; hero?: string; data?: string; title: ReactNode; line?: ReactNode; icon?: string | null; side?: ReactNode; ad?: boolean; children?: ReactNode }) {
  return (
    <main id="main" className="tyr gwp">
      <div className="gw__top"><Tabs on={on} /></div>
      <div className="gw__art"><img src={`/gw2/${art}.webp`} alt="" /><small className="tyr__cr">Art © ArenaNet</small></div>
      <header className={`gw__head${icon ? " has-ic" : ""}`}>{icon && <img src={icon} alt="" width={72} height={72} />}<div><h1>{title}</h1>{line && <p>{line}</p>}</div></header>
      <div className="gw__side"><div className="gw__in">{hero && <HeroNav on={hero} />}{data && <SideNav label="Database" list={DATA} on={data} />}{side}</div></div>
      <div className="gw__body">{ad && <TopAd />}{children}</div>
    </main>
  );
}
