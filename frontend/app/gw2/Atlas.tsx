"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Key, usePad, useTick } from "@/components/GameUi";
import { useAccount } from "./Account";
import { SampleNote, Tabs } from "./Frame";
import { Tyria, type Pin } from "./Tyria";
import type { Expansion, MapDetail } from "./insights";

const nf = (n: number) => n.toLocaleString("en-GB");
const keep = () => (/[?&]as=member\b/.test(location.search) ? "as=member" : "");
const href = (m: { id: number; slug: string }) => `/gw2/database/insights/${m.id}-${m.slug}`;

/* Mastery insights as an atlas on ArenaNet's own map: an expansion's maps carry their count, a map opens into its numbered spots,
   each with the nearest waypoint's chat code. Nothing is placed by hand; every position is the game's. */
export function Atlas({ atlas, start }: { atlas: Expansion[]; start: { exp: number; map: MapDetail | null } }) {
  const { snap } = useAccount();
  const [exp, setExp] = useState(start.exp), [open, setOpen] = useState<number | null>(start.map?.id ?? null), [row, setRow] = useState(0), [focus, setFocus] = useState<number | null>(null);
  const cache = useRef(new Map<number, MapDetail>(start.map ? [[start.map.id, start.map]] : [])), [, setGot] = useState(0), [miss, setMiss] = useState(false), [copied, setCopied] = useState<number | null>(null);
  const { on, flip, play } = useTick();
  const panel = useRef<HTMLDivElement>(null), list = useRef<HTMLOListElement>(null), [left, setLeft] = useState(520), [wide, setWide] = useState(true);
  useEffect(() => { const m = matchMedia("(min-width: 1100px)"), f = () => setWide(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  useEffect(() => { const el = panel.current; if (!el) return; const ro = new ResizeObserver(() => setLeft(wide ? el.getBoundingClientRect().right : 0)); ro.observe(el); return () => ro.disconnect(); }, [wide]);

  const x = atlas[exp], mine = snap.unlocked ? new Set(snap.unlocked) : null;
  const got = (ids: number[]) => (mine ? ids.filter((i) => mine.has(i)).length : null);
  const all = atlas.flatMap((a) => a.maps), total = atlas.reduce((n, a) => n + a.total, 0);
  const detail = open !== null ? cache.current.get(open) : undefined, card = open !== null ? all.find((m) => m.id === open) : undefined;
  const len = open !== null ? detail?.spots.length ?? 0 : x.maps.length;

  const pins = useMemo<Pin[]>(() => open !== null
    ? (detail?.spots ?? []).map((s, i) => ({ ...s, map: detail!.name, n: i + 1, done: !!mine?.has(s.id) }))
    : x.maps.flatMap((m) => (m.mid ? [{ id: m.id, at: m.mid, wp: null, code: null, far: null, map: m.name, n: m.total, done: mine !== null && got(m.ids) === m.ids.length && m.ids.length > 0 }] : [])), [open, detail, exp, snap]); // eslint-disable-line react-hooks/exhaustive-deps
  const pinAt = (i: number) => (open !== null ? i : pins.findIndex((p) => p.id === x.maps[i]?.id));

  const say = (path: string) => { const k = keep(); history.replaceState(history.state, "", path + (k ? (path.includes("?") ? "&" : "?") + k : "")); };
  const pickExp = (k: number) => { const to = (k + atlas.length) % atlas.length; if (to === live.current.exp && live.current.open === null) return; setExp(to); setOpen(null); setRow(0); setFocus(null); play(420 + to * 40); say(`/gw2/database/insights${to ? `?x=${encodeURIComponent(atlas[to].region)}` : ""}`); };
  const openMap = (id: number) => {
    const m = all.find((y) => y.id === id), e = atlas.findIndex((a) => a.maps.some((y) => y.id === id)); if (!m) return;
    setExp(e); setOpen(id); setRow(0); setFocus(null); setMiss(false); setCopied(null); play(620); say(href(m));
    if (!cache.current.has(id)) fetch(`/api/gw2/insight?id=${id}&label=${encodeURIComponent(atlas[e].label)}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: MapDetail) => { cache.current.set(id, d); setGot((n) => n + 1); }).catch(() => setMiss(true));
  };
  const back = () => { if (live.current.open === null) return; const e = live.current.exp, id = live.current.open; setOpen(null); setFocus(null); setRow(Math.max(0, atlas[e].maps.findIndex((m) => m.id === id))); play(360); say(`/gw2/database/insights${e ? `?x=${encodeURIComponent(atlas[e].region)}` : ""}`); };
  const step = (k: number, fly = true) => { const { len: n } = live.current, to = Math.max(0, Math.min(n - 1, k)); if (!n) return; setRow(to); if (fly) setFocus(pinAt(to)); if (to !== live.current.row) play(620 + to * 20, .03); };
  const copy = async (s: { id: number; code: string | null }) => { if (!s.code) return; try { await navigator.clipboard.writeText(s.code); setCopied(s.id); play(760); } catch { /* the code is on screen */ } };
  const enter = () => { const L = live.current; if (L.open === null) { const m = atlas[L.exp].maps[L.row]; if (m) openMap(m.id); } else { const s = cache.current.get(L.open)?.spots[L.row]; if (s) { setFocus(L.row); copy(s); } } };
  const live = useRef({ exp, open, row, len }); live.current = { exp, open, row, len };
  const pad = usePad({ left: () => pickExp(live.current.exp - 1), right: () => pickExp(live.current.exp + 1), lb: () => pickExp(live.current.exp - 1), rb: () => pickExp(live.current.exp + 1), up: () => step(live.current.row - 1), down: () => step(live.current.row + 1), a: enter, b: back, x: back, y: flip });

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest?.("input, textarea, select, dialog, header") || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const L = live.current;
      if (e.key === "ArrowDown") { e.preventDefault(); step(L.row + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); step(L.row - 1); }
      else if (e.key === "q" || e.key === "Q") { e.preventDefault(); pickExp(L.exp - 1); }
      else if (e.key === "e" || e.key === "E") { e.preventDefault(); pickExp(L.exp + 1); }
      else if (e.key === "Escape" || e.key === "Backspace") { if (L.open !== null) { e.preventDefault(); back(); } }
      else if ((e.key === "c" || e.key === "C") && L.open !== null) { const s = cache.current.get(L.open)?.spots[L.row]; if (s) { setFocus(L.row); copy(s); } }
      else if (e.key === "Enter" && !(el instanceof HTMLButtonElement || el instanceof HTMLAnchorElement)) { e.preventDefault(); enter(); }
    };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const b = list.current, el = b?.querySelector<HTMLElement>(".is-on");
    if (!b || !el) return;
    if (el.offsetTop < b.scrollTop) b.scrollTop = el.offsetTop - 4;
    else if (el.offsetTop + el.offsetHeight > b.scrollTop + b.clientHeight) b.scrollTop = el.offsetTop + el.offsetHeight - b.clientHeight + 4;
  }, [row, open]);

  const have = detail ? got(detail.spots.map((s) => s.id)) : null;
  const where = detail ? [detail.area, detail.min && detail.max ? (detail.min === detail.max ? `level ${detail.min}` : `level ${detail.min}–${detail.max}`) : null].filter(Boolean).join(", ") : "";

  return (
    <main id="main" className="tyr">
      <section className="tyr__st ins" aria-label="Mastery insights">
        <Tyria pins={pins} focus={focus !== null && focus >= 0 ? focus : null} left={left} route={false} label={open !== null ? `Map of ${card?.name ?? "the map"} with ${pins.length} numbered insights` : `Map of Tyria with the ${x.label} maps and their insight counts`} />
        <div className="tyr__top wrap"><Tabs on="Database" /></div>
        <small className="tyr__cr">Map © ArenaNet</small>

        <div className="tyr__log" ref={panel}>
          {open === null ? (
            <>
              <p className="tyr__pos"><a className="ins__up" href="/gw2/database">Database</a><span>{nf(total)} insights on {all.length} maps</span></p>
              <h1>Mastery insights</h1>
              <div className="ins__x" role="group" aria-label="Expansion">
                <Key k="Q" pad={pad} g="LB" />
                <ul>{atlas.map((a, i) => <li key={a.region}><button type="button" aria-pressed={i === exp} onClick={() => pickExp(i)}>{a.label}</button></li>)}</ul>
                <Key k="E" pad={pad} g="RB" />
              </div>
              <p className="ins__sub">{x.total} {x.total === 1 ? "insight" : "insights"} across {x.maps.length} {x.maps.length === 1 ? "map" : "maps"} of {x.label}. Each pays a {x.label} mastery point.</p>
              <ol className="ins__l" ref={list} aria-label={`${x.label} maps`}>
                {x.maps.map((m, i) => { const g = got(m.ids); return (
                  <li key={m.id}>
                    <a className={`ins__r${i === row ? " is-on" : ""}`} href={href(m)} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); openMap(m.id); }} onMouseEnter={() => step(i, false)} onFocus={() => step(i)}>
                      <i aria-hidden="true">{m.total}</i>
                      <span><b>{m.name}</b><small>{m.total} {m.total === 1 ? "insight" : "insights"}{g !== null ? (g >= m.ids.length && m.ids.length ? ", all collected" : `, ${m.ids.length - g} left for ${snap.source === "key" ? "you" : "this account"}`) : ""}</small></span>
                    </a>
                  </li>
                ); })}
              </ol>
            </>
          ) : (
            <>
              <p className="tyr__pos"><span>{card ? atlas[exp].label : ""}</span><button type="button" className="tyr__txt" onClick={back}>All maps</button></p>
              <h1>{card?.name ?? detail?.name}</h1>
              {detail ? (
                <>
                  <p className="ins__sub">{where}{where ? ". " : ""}{detail.spots.length} {detail.spots.length === 1 ? "insight" : "insights"}{detail.hero ? `, ${detail.hero} hero challenges` : ""}.</p>
                  {have !== null && <div className="ins__got"><span>{have === detail.spots.length ? "All collected" : `${detail.spots.length - have} left for ${snap.source === "key" ? "you" : "this account"}`}</span><b>{have} / {detail.spots.length}</b><i><u style={{ width: `${(have / Math.max(1, detail.spots.length)) * 100}%` }} /></i></div>}
                  <ol className="ins__l ins__sp" ref={list} aria-label={`${detail.name} insights`}>
                    {detail.spots.map((s, i) => { const done = !!mine?.has(s.id); return (
                      <li key={s.id} className={`${i === row ? "is-on" : ""}${done ? " is-done" : ""}`}>
                        <button type="button" className="ins__r" onClick={() => step(i)} onMouseEnter={() => step(i, false)} aria-pressed={i === row}>
                          <i aria-hidden="true">{done ? "✓" : i + 1}</i>
                          <span><b>{s.wp ? <>Near {s.wp}</> : "No waypoint on this map"}</b><small>{done ? "Collected. " : ""}{s.far !== null ? `${nf(s.far)} units from the waypoint` : ""}</small></span>
                        </button>
                        {s.code && <button type="button" className="ins__code" onClick={() => { step(i); copy(s); }} aria-label={`Copy the chat code for ${s.wp ?? "the waypoint"}`}>{copied === s.id ? "Copied" : s.code}</button>}
                      </li>
                    ); })}
                  </ol>
                  <p className="tyr__fine">The code beside each one is the nearest waypoint&apos;s own chat link. Paste it in game chat and click it to travel there.{detail.hero ? " The game no longer reports which hero challenges a character has done, so those cannot be ticked off." : ""}</p>
                  <p className="ins__go"><a href="/gw2">Plan an evening around them</a><a href="/gw2/database/masteries">What each tier costs</a></p>
                </>
              ) : <p className="ins__sub" aria-live="polite">{miss ? "This map did not load. Pick it again in a moment." : "Opening the map…"}</p>}
            </>
          )}
        </div>

        <ul className="tyr__keys trk__h">
          {open === null && <li><Key k="Q" pad={pad} g="LB" /><Key k="E" pad={pad} g="RB" />Expansion</li>}
          <li><Key k="↑" pad={pad} g="↑" /><Key k="↓" pad={pad} g="↓" />{open === null ? "Maps" : "Insights"}</li>
          <li><Key k="Enter" pad={pad} g="A" />{open === null ? "Open" : "Copy waypoint"}</li>
          {open !== null && <li><Key k="Esc" pad={pad} g="B" />All maps</li>}
          <li><button type="button" className="trk__so" aria-pressed={on} onClick={flip}>Sound {on ? "on" : "off"}</button></li>
        </ul>
      </section>
      <div className="wrap tyr__below"><SampleNote /><p className="ins__more">Mastery points also come from achievements. This atlas is only the insights found on the maps.</p></div>
    </main>
  );
}
