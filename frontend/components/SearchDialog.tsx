"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./ui";
import { Ic, type IcName } from "./Ic";
import { useSession } from "./Session";
import { send } from "@/lib/client";
import { clean } from "@/lib/format";
import { DESTINATIONS } from "@/lib/nav";
import { asset } from "@/lib/profile";
import { standing } from "@/lib/ranks";

const GO: Record<string, IcName> = { "Release calendar": "releases", "Game database": "games", Reviews: "reviews", Guides: "guides", Hardware: "hardware", "The Feed": "news", "GTA 6 Hub": "hub", "GW2 Advisor": "hub", "What to play next": "tools", Studios: "games" };

type Row = { kind: string; title: string; sub: string; url: string; image?: string | null; icon?: string };

/* What the live header asks: games, stories, members and help answers, and with them the studios and the guides, which their own
   lists search. Asked from the browser and not through our server, so that a member's search counts as theirs. One that fails or
   is late takes only its own rows away. */
async function look(q: string, signal: AbortSignal): Promise<{ rows: Row[]; failed: boolean }> {
  const e = encodeURIComponent(q), get = (path: string) => send(path, { signal, quiet: true });
  const all = await Promise.allSettled([get(`/search/games?q=${e}`), get(`/search/articles?q=${e}`), get(`/guides?search=${e}`), get(`/studios?search=${e}&per_page=6`), get(`/search/users?q=${e}`), get(`/search/help?q=${e}`)]);
  const [games, stories, guides, studios, users, help] = all.map((r) => (r.status === "fulfilled" ? (r.value?.results ?? r.value?.data ?? []) as any[] : []));
  return { failed: all.every((r) => r.status === "rejected"), rows: [
    ...games.map((r) => ({ kind: "Game", title: clean(r.title), sub: r.category, url: r.url, image: r.image })),
    ...stories.map((r) => ({ kind: r.type === "reviews" ? "Review" : "Story", title: clean(r.title), sub: r.category ?? "", url: r.url, image: asset(r.image) })),
    ...guides.map((r) => ({ kind: "Guide", title: clean(r.title), sub: "Guide", url: `/guides/${r.slug}`, image: asset(r.featured_image_url) })),
    ...studios.map((r) => ({ kind: "Studio", title: clean(r.name), sub: `${Number(r.games_count ?? 0).toLocaleString("en-GB")} ${Number(r.games_count) === 1 ? "game" : "games"}`, url: `/studios/${r.slug}`, image: r.logo_url })),
    ...users.map((r) => ({ kind: "Member", title: String(r.title), sub: standing(String(r.category)), url: `/profile/${encodeURIComponent(r.slug)}`, image: asset(r.image) })),
    /* the one address that leaves the site: the help centre has its own host */
    ...help.map((r) => ({ kind: "Help", title: clean(r.title), sub: r.topic ?? "Help Centre", url: r.url })),
  ] };
}
const SIGN: Record<string, IcName> = { Game: "games", Review: "reviews", Story: "news", Guide: "guides", Studio: "games", Member: "social", Help: "community", Search: "games" };
const ALIAS: Record<string, string> = { gta: "grand theft auto vi", "gta 6": "grand theft auto vi", "gta vi": "grand theft auto vi", gw2: "guild wars 2", wow: "world of warcraft" };
const every = (q: string): Row => ({ kind: "Search", title: `See all results for “${q.trim()}”`, sub: "In the game database", url: `/games?search=${encodeURIComponent(q.trim())}` });
const inert = (on: boolean) => document.querySelectorAll<HTMLElement>("#main, .ft, #hdr, .tabbar").forEach((el) => { el.inert = on; });

export function SearchTrigger({ className, label }: { className: string; label: string }) {
  const { setSearchOpen } = useSession();
  /* A real link first: before hydration, or if JS fails, this still reaches the game database */
  return <a className={className} href="/games" onClick={(e) => { e.preventDefault(); setSearchOpen(true); }}><Icon n="search" /><span>{label}</span></a>;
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
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const [act, setAct] = useState(-1);
  /* the reader chose a row with the arrows or the pointer, so Enter means that row */
  const chosen = useRef(false);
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
    if (term.length < 2) { setRemote([]); setBusy(false); setFailed(false); return; }
    const c = new AbortController();
    setBusy(true);
    const t = setTimeout(async () => {
      const d = await look(ALIAS[term] ?? term, c.signal);
      if (c.signal.aborted) return;
      setRemote(d.rows); setFailed(d.failed); setBusy(false);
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
    const of = (...k: string[]) => remote.filter((r) => k.includes(r.kind)), games = of("Game"), stories = of("Story", "Review", "Guide");
    const same = remote.find((r) => (r.kind === "Member" || r.kind === "Studio") && r.title.toLowerCase() === term);
    const top = same && games[0]?.title.toLowerCase() !== term ? [same] : games[0] ? [games[0]] : go[0] ? [go[0]] : stories[0] ? [stories[0]] : remote.slice(0, 1);
    const seen = new Set(top.map((r) => r.url));
    const uniq = (rows: Row[], n: number) => rows.filter((r) => !seen.has(r.url)).slice(0, n);
    const out = [{ label: "Top result", rows: top }, { label: "Games", rows: uniq(games, 4) }, { label: "Stories and reviews", rows: uniq(stories, 4) }, { label: "Studios", rows: uniq(of("Studio"), 3) }, { label: "Members", rows: uniq(of("Member"), 3) }, { label: "Help Centre", rows: uniq(of("Help"), 2) }, { label: "Go to", rows: uniq(go, 3) }].filter((g) => g.rows.length);
    if (out.length) out.push({ label: "All results", rows: [every(q)] });
    return out;
  }, [term, remote, q]);

  const rows = groups.flatMap((g) => g.rows);
  useEffect(() => { chosen.current = false; setAct(term && rows.length ? 0 : -1); }, [term, rows.length]);
  useEffect(() => { if (act >= 0 && chosen.current) document.getElementById(`o${act}`)?.scrollIntoView({ block: "nearest" }); }, [act]);
  const none = term.length >= 2 && !busy && !rows.length;
  const open = (r?: Row, tab = false) => { if (!r) return; if (tab) { window.open(r.url, "_blank", "noopener"); return; } setSearchOpen(false); location.href = r.url; };
  const step = (by: number) => { chosen.current = true; setAct((act + by + rows.length) % rows.length); };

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
              if (e.key === "ArrowDown" && rows.length) { e.preventDefault(); step(1); }
              else if (e.key === "ArrowUp" && rows.length) { e.preventDefault(); step(-1); }
              /* pressed before the answer came: the rows on screen are still those of the shorter word */
              else if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (term.length > 1 && !chosen.current && (busy || act < 0)) open(every(q)); else if (act >= 0) open(rows[act], e.ctrlKey || e.metaKey); }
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
                  <div className="sx__o" role="option" id={`o${i}`} key={r.url + i} aria-selected={i === act} onMouseMove={() => { if (i !== act) setAct(i); }} onClick={(e) => open(r, e.ctrlKey || e.metaKey)}>
                    {r.icon ? <span className="ico"><Ic n={GO[r.title] ?? "tools"} /></span>
                      : r.image ? <span className="frame"><img src={r.image} alt="" referrerPolicy="no-referrer" style={r.kind === "Studio" ? { objectFit: "contain" } : undefined} /></span> : <span className="ico"><Ic n={SIGN[r.kind] ?? "tools"} /></span>}
                    <span style={{ minWidth: 0 }}><b><Mark text={r.title} q={q.trim()} /></b><small>{r.sub}</small></span>
                    {r.kind !== "Go to" && r.kind !== "Search" && <span className="kind">{r.kind}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>}
        {none && <div className="sx__none">{failed ? <><b>The search did not answer</b><span>Check your connection and try again.</span></> : <><b>Nothing for “{q.trim()}”</b><span>Try a shorter name, or browse the database.</span></>}</div>}
        <p className="sr" role="status">{none ? (failed ? "The search did not answer" : "No results") : term ? `${rows.length} suggestions` : ""}</p>
        <div className="sx__foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
      </div>
    </div>
  );
}
