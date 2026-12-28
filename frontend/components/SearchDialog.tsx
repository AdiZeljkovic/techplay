"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./ui";
import { Ic, type IcName } from "./Ic";
import { useSession } from "./Session";
import { DESTINATIONS } from "@/lib/nav";

const GO: Record<string, IcName> = { "Release calendar": "releases", "Game database": "games", Reviews: "reviews", Guides: "guides", Hardware: "hardware", "The Feed": "news", "GTA 6 Hub": "hub", "GW2 Advisor": "hub", "What to play next": "tools", Studios: "games" };

type Row = { kind: string; title: string; sub: string; url: string; image?: string | null; icon?: string };
const ALIAS: Record<string, string> = { gta: "grand theft auto vi", "gta 6": "grand theft auto vi", "gta vi": "grand theft auto vi", gw2: "guild wars 2", wow: "world of warcraft" };
const inert = (on: boolean) => document.querySelectorAll<HTMLElement>("#main, .ft, #hdr, .tabbar").forEach((el) => { el.inert = on; });

export function SearchTrigger({ className, label }: { className: string; label: string }) {
  const { setSearchOpen } = useSession();
  /* A real link first: before hydration, or if JS fails, this still reaches the game database */
  return <a className={className} href="https://techplay.gg/games" onClick={(e) => { e.preventDefault(); setSearchOpen(true); }}><Icon n="search" /><span>{label}</span></a>;
}

function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

export function SearchDialog() {
  const { searchOpen, setSearchOpen } = useSession();
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [act, setAct] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const close = useRef<HTMLButtonElement>(null);
  const term = q.trim().toLowerCase();

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setSearchOpen(!searchOpen); }
      if (e.key === "Escape" && searchOpen) setSearchOpen(false);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [searchOpen, setSearchOpen]);

  useEffect(() => {
    if (searchOpen) {
      back.current = document.activeElement as HTMLElement;
      document.body.style.overflow = "hidden"; inert(true); setQ(""); setRemote([]); setAct(-1);
      requestAnimationFrame(() => input.current?.focus());
    } else if (back.current) {
      document.body.style.overflow = ""; inert(false); back.current.focus(); back.current = null;
    }
  }, [searchOpen]);

  /* Keystrokes stay local; the network call waits for a pause and stale requests are aborted */
  useEffect(() => {
    if (term.length < 2) { setRemote([]); setBusy(false); return; }
    const c = new AbortController();
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(ALIAS[term] ?? term)}`, { signal: c.signal });
        const d = await r.json();
        setRemote(d.results ?? []); setBusy(false);
      } catch { /* aborted */ }
    }, 180);
    return () => { clearTimeout(t); c.abort(); };
  }, [term]);

  const groups = useMemo<{ label: string; rows: Row[] }[]>(() => {
    const go: Row[] = DESTINATIONS.filter((d) => term && (d.label.toLowerCase().includes(term) || d.keys.includes(term)))
      .slice(0, 3).map((d) => ({ kind: "Go to", title: d.label, sub: d.sub ?? "", url: d.href, icon: d.icon }));
    if (!term) {
      const pick = ["Release calendar", "Reviews", "GTA 6 Hub", "The Feed", "Game database"];
      return [{ label: "Jump to", rows: pick.map((p) => DESTINATIONS.find((d) => d.label === p)!).map((d) => ({ kind: "Go to", title: d.label, sub: d.sub ?? "", url: d.href, icon: d.icon })) }];
    }
    const games = remote.filter((r) => r.kind === "Game"), stories = remote.filter((r) => r.kind !== "Game");
    const top = games[0] ? [games[0]] : go[0] ? [go[0]] : stories.slice(0, 1);
    const seen = new Set(top.map((r) => r.url));
    const uniq = (rows: Row[], n: number) => rows.filter((r) => !seen.has(r.url)).slice(0, n);
    const out = [{ label: "Top result", rows: top }, { label: "Games", rows: uniq(games, 4) }, { label: "Stories and reviews", rows: uniq(stories, 4) }, { label: "Go to", rows: uniq(go, 3) }].filter((g) => g.rows.length);
    if (out.length) out.push({ label: "All results", rows: [{ kind: "Search", title: `See all results for “${q.trim()}”`, sub: "In the game database", url: `https://techplay.gg/games?search=${encodeURIComponent(q.trim())}` }] });
    return out;
  }, [term, remote, q]);

  const rows = groups.flatMap((g) => g.rows);
  useEffect(() => { setAct(term && rows.length ? 0 : -1); }, [term, rows.length]);
  const none = term.length >= 2 && !busy && !rows.length;
  const open = (r?: Row) => { if (r) window.open(r.url, "_blank", "noopener"); };

  if (!searchOpen) return null;
  let n = -1;
  return (
    <div className="sx is-open" id="sx" onKeyDown={(e) => {
      if (e.key !== "Tab") return;
      e.preventDefault();
      (document.activeElement === input.current ? close.current : input.current)?.focus();
    }}>
      <div className="sx__scrim" onClick={() => setSearchOpen(false)} />
      <div className="sx__box" role="dialog" aria-modal="true" aria-label="Search TechPlay">
        <div className="sx__bar"><Icon n="search" />
          <input id="sxi" ref={input} type="text" role="combobox" aria-expanded={!none} aria-controls="sxl" aria-autocomplete="list"
            {...(act >= 0 ? { "aria-activedescendant": `o${act}` } : {})} autoComplete="off" spellCheck={false}
            placeholder="Search games, news, reviews, studios" aria-label="Search TechPlay" value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && rows.length) { e.preventDefault(); setAct((act + 1) % rows.length); }
              else if (e.key === "ArrowUp" && rows.length) { e.preventDefault(); setAct((act - 1 + rows.length) % rows.length); }
              else if (e.key === "Enter") { e.preventDefault(); if (act >= 0) open(rows[act]); }
            }} />
          <button ref={close} className="sx__close" type="button" onClick={() => setSearchOpen(false)}>Close</button>
        </div>
        {!none && <div className="sx__list" id="sxl" role="listbox" aria-label="Search suggestions">
          {groups.map((g) => (
            <div role="group" aria-label={g.label} key={g.label}>
              <p className="sx__g">{g.label}</p>
              {g.rows.map((r) => {
                n += 1; const i = n;
                return (
                  <div className="sx__o" role="option" id={`o${i}`} key={r.url + i} aria-selected={i === act} onMouseMove={() => setAct(i)} onClick={() => open(r)}>
                    {r.icon ? <span className="ico"><Ic n={GO[r.title] ?? "tools"} /></span>
                      : r.image ? <span className="frame"><img src={r.image} alt="" referrerPolicy="no-referrer" /></span> : <span className="ico" />}
                    <span style={{ minWidth: 0 }}><b><Mark text={r.title} q={q.trim()} /></b><small>{r.sub}</small></span>
                    {r.kind !== "Go to" && r.kind !== "Search" && <span className="kind">{r.kind}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>}
        {none && <div className="sx__none"><b>Nothing for “{q.trim()}”</b><span>Try a shorter name, or browse the database.</span></div>}
        <p className="sr" role="status">{none ? "No results" : term ? `${rows.length} suggestions` : ""}</p>
        <div className="sx__foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
      </div>
    </div>
  );
}
