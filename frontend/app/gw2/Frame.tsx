"use client";
import { useEffect, useRef } from "react";
import { useAccount } from "./Account";
import { ago } from "./hero";

export const TABS = [["Tonight", "/gw2"], ["What next", "/gw2/next"], ["Hero", "/gw2/hero"], ["Database", "/gw2/database"], ["Guides", "/gw2/guides"], ["What changed", "/gw2/whats-new"]] as const;
export const HERO = [["Overview", "/gw2/hero"], ["Ascended", "/gw2/ascended"], ["Achievements", "/gw2/achievements"], ["Masteries", "/gw2/masteries"], ["Fractals", "/gw2/fractals"], ["Raids and bosses", "/gw2/content"], ["Legendary", "/gw2/legendary"], ["Story", "/gw2/story"], ["Account", "/gw2/account"]] as const;

/* Where you are in the advisor, and whose account the page is reading */
export function Tabs({ on }: { on: string }) {
  const { state, conn, setOpen, busy } = useAccount();
  return (
    <div className="tyr__bar">
      <nav aria-label="GW2 Advisor"><ul>{TABS.map(([t, h]) => <li key={h}><a href={h} aria-current={on === t ? "page" : undefined}>{t}</a></li>)}</ul></nav>
      <button type="button" className="tyr__who" onClick={() => setOpen(true)}>
        <b>{conn?.account_name ?? "Your own account"}</b><span>{state === "loading" ? "Opening" : state === "guest" ? "Sign in to connect it" : state === "none" ? "Connect it" : state === "error" ? "Did not load" : state === "failed" ? "The read did not work" : busy || !conn?.last_synced_at ? "Being read now" : `Read ${ago(conn.last_synced_at)}`}</span>
      </button>
    </div>
  );
}


/* The Hero window's own tabs. Q and E turn the page, the way shoulder buttons do in a game menu. */
export function HeroTabs({ on }: { on: string }) {
  const box = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const d = e.key.toLowerCase() === "e" ? 1 : e.key.toLowerCase() === "q" ? -1 : 0; if (!d) return;
      const i = HERO.findIndex(([t]) => t === on);
      box.current?.querySelectorAll("a")[(i + d + HERO.length) % HERO.length]?.click();
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [on]);
  return (
    <nav className="tyr__sub3" aria-label="Hero">
      <kbd className="kb" aria-hidden="true">Q</kbd>
      <ul ref={box}>{HERO.map(([t, h]) => <li key={h}><a href={h} aria-current={on === t ? "page" : undefined}>{t}</a></li>)}</ul>
      <kbd className="kb" aria-hidden="true">E</kbd>
    </nav>
  );
}

export function Banner({ art, on, title, line, hero, children }: { art: string; on: string; title: string; line?: string | null; hero?: string; children?: React.ReactNode }) {
  return (
    <header className="tyr__hd">
      <img src={`/gw2/${art}.webp`} alt="" />
      <small className="tyr__cr">Art © ArenaNet</small>
      <div className="wrap"><Tabs on={on} />{hero && <HeroTabs on={hero} />}<h1>{title}</h1>{line && <p>{line}</p>}{children}</div>
    </header>
  );
}
