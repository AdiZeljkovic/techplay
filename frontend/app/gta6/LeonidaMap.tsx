"use client";
import "leaflet/dist/leaflet.css";
import "./map.css";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { Map as LMap } from "leaflet";
import { API, store } from "@/lib/client";
import { DISTRICTS, GROUPS, KINDS } from "@/lib/gtaKinds";
import { Compare } from "./Compare";
import { GOT, Keep, useDone } from "./Done";
import { KindIcon } from "./KindIcon";
import { Back } from "./Parts";
import { pinSize, sprites, type Sprites } from "./pins";

/* The map of Leonida. The ground is two sets of tiles drawn by Open GTA 6 Map, kept in public/gta6/tiles; the pins come from our own
   API in one answer and are painted on a canvas, because eleven thousand of them as elements would stop a phone.
   Units are the map's: a 1024 square, x east, y south. */
type Spot = { k: string; kind: string; type: string; name: string; x: number; y: number; area: string; text: string; real: string; ult: boolean };
type Box = [[number, number], [number, number]];
const LAND: Box = [[-778, 172], [-212, 636]];
const EDGE: Box = [[-800, 160], [-160, 832]];
const SEA = { night: "#0D233F", day: "#015A90" } as const;
type Style = keyof typeof SEA;
const KEEP = "techplay.gta.map";
const BY = new Map(KINDS.map((k) => [k.k, k]));
/* What a first visit opens on: the things you pick up that the game's own 100% list asks for */
const FIRST = KINDS.filter((k) => k.full && k.group === "Collectibles" && k.k !== "vehicle").map((k) => k.k);
const nf = (n: number) => n.toLocaleString("en-GB");
const low = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/* A description carries its details as "; Label: value" */
const FACT = /^(Take value|Security|Style|Gang|Inventory|Robbery|Unlocked|Specialty|Parking spots|Code|Price|Key valuables|Narcotics|Jewelry|Marked bills|Computer password|Set|Missable|Challenge|Location): (.+)$/;
function parts(text: string) {
  const say: string[] = [], facts: [string, string][] = [];
  for (const p of text.split(/;\s+/)) {
    const m = FACT.exec(p.trim());
    if (m) facts.push([m[1], m[2].trim()]);
    else if (p.trim()) say.push(p.trim());
  }
  return { say: say.join("; "), facts };
}

export function LeonidaMap({ counts, total }: { counts: Record<string, number>; total: number }) {
  const { done, flip } = useDone();
  const root = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), find = useRef<HTMLInputElement>(null);
  const map = useRef<LMap | null>(null), lib = useRef<any>(null), group = useRef<any>(null), canvas = useRef<any>(null), tiles = useRef<any>(null), ring = useRef<any>(null), art = useRef<Sprites | null>(null);
  const live = useRef({ n: 0, done });
  const [spots, setSpots] = useState<Spot[] | null>(null), [bad, setBad] = useState(false), [ready, setReady] = useState(false);
  const [on, setOn] = useState<Set<string>>(new Set(FIRST)), [hide, setHide] = useState(false), [style, setStyle] = useState<Style>("night");
  const [q, setQ] = useState(""), [sel, setSel] = useState<string | null>(null), [drawer, setDrawer] = useState(false), [copied, setCopied] = useState(false);

  const byKey = useMemo(() => new Map((spots ?? []).map((s) => [s.k, s])), [spots]);
  const got = useMemo(() => {
    const c: Record<string, number> = {};
    for (const s of spots ?? []) if (done.has(`p:${s.k}`)) c[s.kind] = (c[s.kind] ?? 0) + 1;
    return c;
  }, [spots, done]);
  useEffect(() => { if (spots) store.set(GOT, JSON.stringify(got)); }, [spots, got]);
  const full = useMemo(() => KINDS.filter((k) => k.full).reduce((a, k) => [a[0] + (got[k.k] ?? 0), a[1] + (counts[k.k] ?? 0)], [0, 0]), [got, counts]);
  const cur = sel ? byKey.get(sel) : undefined;

  /* What was open last time, or what the link asks for */
  useEffect(() => {
    const ask = new URLSearchParams(location.search); if (ask.get("q")) setQ(ask.get("q")!);
    const show = ask.get("show")?.split(",").filter((k) => BY.has(k));
    try {
      const m = JSON.parse(store.get(KEEP) ?? "{}");
      if (Array.isArray(m.on) && !show?.length) setOn(new Set<string>(m.on.filter((k: string) => BY.has(k))));
      if (m.style === "day") setStyle("day");
      setHide(!!m.hide);
    } catch { /* nothing kept */ }
    if (show?.length) setOn(new Set(show));
  }, []);
  const keep = useRef(false);
  useEffect(() => {
    if (!keep.current) { keep.current = true; return; }
    store.set(KEEP, JSON.stringify({ on: [...on], hide, style }));
  }, [on, hide, style]);

  const load = useCallback(() => {
    setBad(false);
    fetch(`${API}/gta6/map`, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((r) => {
        const rows = r?.data?.spots;
        if (!Array.isArray(rows) || !rows.length) throw new Error("no places");
        setSpots(rows.map(([k, kind, type, name, x, y, area, text, real, ed]: any[]) => ({ k, kind, type, name, x, y, area, text, real, ult: ed === "ultimate" })));
      })
      .catch(() => setBad(true));
  }, []);
  useEffect(load, [load]);

  /* the header lies over the map, so what is brought into view lands below it */
  const head = () => 12 + (parseFloat(getComputedStyle(root.current!).getPropertyValue("--hdb")) || 0);
  const fit = useCallback((fly = true) => {
    const m = map.current; if (!m) return;
    const wide = m.getSize().x >= 1100;
    const o = { paddingTopLeft: [wide ? 404 : 12, head()] as [number, number], paddingBottomRight: [wide ? 24 : 12, wide ? 20 : 76] as [number, number] };
    if (fly) m.flyToBounds(LAND, { ...o, duration: .7 }); else m.fitBounds(LAND, { ...o, animate: false });
  }, []);

  /* The map is made once; filters only change which pins are on it */
  useEffect(() => {
    let gone = false;
    (async () => {
      const [L, stamps] = await Promise.all([import("leaflet").then((m) => m.default), sprites()]);
      if (gone || !box.current) return;
      lib.current = L; art.current = stamps;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches, touch = matchMedia("(pointer: coarse)").matches;
      const m = L.map(box.current, {
        crs: L.CRS.Simple, zoomControl: false, attributionControl: false, zoomSnap: .25, zoomDelta: .75, wheelPxPerZoomLevel: 100, minZoom: 0, maxZoom: 6.5,
        maxBounds: [[EDGE[0][0] - 160, EDGE[0][1] - 420], [EDGE[1][0] + 160, EDGE[1][1] + 300]], maxBoundsViscosity: .8, fadeAnimation: !still, zoomAnimation: !still,
      });
      const names = m.createPane("names"); names.style.zIndex = "450"; names.style.pointerEvents = "none";
      canvas.current = L.canvas({ padding: .3, tolerance: touch ? 10 : 3 });
      group.current = L.featureGroup().addTo(m);
      group.current.on("click", (e: any) => choose.current(e.layer.options.spot.k, false));
      if (!touch) {
        const tip = L.tooltip({ direction: "top", offset: [0, -12], className: "lm__tip", opacity: 1 });
        group.current.on("mouseover", (e: any) => { const t = document.createElement("span"); t.textContent = e.layer.options.spot.name; tip.setLatLng(e.layer.getLatLng()).setContent(t).addTo(m); });
        group.current.on("mouseout", () => tip.remove());
      }
      for (const [name, x, y] of DISTRICTS) L.marker([-y, x], { pane: "names", interactive: false, keyboard: false, icon: L.divIcon({ className: "lm__name", html: `<span>${name}</span>`, iconSize: [0, 0] }) }).addTo(m);
      const step = () => { box.current?.classList.toggle("is-far", m.getZoom() < 1.5); box.current?.classList.toggle("is-near", m.getZoom() >= 4); };
      m.on("zoomend", step);
      map.current = m;
      fit(false); step(); setReady(true);
    })();
    const ro = new ResizeObserver(() => map.current?.invalidateSize());
    if (box.current) ro.observe(box.current);
    return () => { gone = true; ro.disconnect(); map.current?.remove(); map.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const L = lib.current, m = map.current; if (!ready || !L || !m) return;
    const next = L.tileLayer(`/gta6/tiles/${style}/{z}/{z},{y},{x}.webp`, { tileSize: 256, minNativeZoom: 0, maxNativeZoom: 4, maxZoom: 6.5, noWrap: true, bounds: EDGE, className: `lm__${style}` }).addTo(m);
    const old = tiles.current; tiles.current = next;
    if (old) next.once("load", () => old.remove());
  }, [ready, style]);

  /* Kinds, then districts, then places; every word typed has to be somewhere. In quotes, as the links from vehicles and weapons
     come: that name, whole, among the kinds that are on. */
  const asked = useDeferredValue(q);
  const hits = useMemo(() => {
    const exact = /^"(.+)"$/.exec(asked.trim())?.[1];
    if (exact) {
      const word = new RegExp(`(?<![\\p{L}\\p{N}])${exact.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu");
      return { kinds: [], districts: [], list: (spots ?? []).filter((s) => on.has(s.kind) && word.test(s.name)) };
    }
    const first = low(asked).trim(), words = first.split(/\s+/).filter(Boolean); if (!words.length) return null;
    const all = (t: string) => { const h = low(t); return words.every((w) => h.includes(w)); };
    const rank = (s: Spot) => { const n = low(s.name), what = low(`${s.name} ${s.type} ${s.area}`); return n.startsWith(first) ? 0 : n.includes(first) ? 1 : words.every((w) => what.includes(w)) ? 2 : 3; };
    const list = (spots ?? []).filter((s) => all(`${s.name} ${s.type} ${BY.get(s.kind)?.name} ${s.area} ${s.real} ${s.text}`)).map((s) => [rank(s), s] as const).sort((a, b) => a[0] - b[0]).map(([, s]) => s);
    return { kinds: KINDS.filter((k) => counts[k.k] && all(k.name)).slice(0, 6), districts: DISTRICTS.filter(([n]) => all(n)), list };
  }, [asked, spots, counts, on]);

  /* While something is being searched for, the map shows what was found and nothing else */
  const found = hits?.list.length ? hits.list : null;
  const shown = useMemo(() => (found ?? (spots ?? []).filter((s) => on.has(s.kind))).filter((s) => !hide || !done.has(`p:${s.k}`)), [found, spots, on, hide, done]);
  const sig = useRef("");
  useEffect(() => {
    const L = lib.current, g = group.current; if (!ready || !L || !g || !spots) return;
    live.current = { n: shown.length, done };
    /* Ticking one off only changes how its pin looks, unless found ones are hidden */
    const now = `${[...on].sort()}|${hide}|${shown.length}|${found ? asked : ""}`;
    if (now === sig.current) { const c = canvas.current; c._redrawBounds = null; c._redraw?.(); return; }
    sig.current = now;
    const Pin = L.CircleMarker.extend({
      _project() { this._radius = pinSize(this._map.getZoom(), live.current.n); L.CircleMarker.prototype._project.call(this); },
      _updatePath() {
        const r = this._renderer, s: Spot = this.options.spot;
        if (r._drawing && !this._empty()) art.current!.paint(r._ctx, this._point.x, this._point.y, this._radius, s.kind, live.current.done.has(`p:${s.k}`));
      },
    });
    g.clearLayers();
    for (const s of shown) g.addLayer(new Pin([-s.y, s.x], { renderer: canvas.current, spot: s }));
  }, [ready, spots, shown, on, hide, done, found, asked]);

  const url = (k: string | null) => {
    const u = new URL(location.href);
    if (k) u.searchParams.set("loc", k); else u.searchParams.delete("loc");
    u.searchParams.delete("show"); u.searchParams.delete("q"); history.replaceState(null, "", u);
  };
  const pick = (k: string, fly = true) => {
    const s = byKey.get(k), m = map.current, L = lib.current; if (!s || !m || !L) return;
    setSel(k); setCopied(false); setDrawer(false); url(k);
    setOn((o) => (o.has(s.kind) ? o : new Set([...o, s.kind])));
    const at: [number, number] = [-s.y, s.x];
    ring.current ??= L.marker(at, { interactive: false, keyboard: false, zIndexOffset: 1000, icon: L.divIcon({ className: "lm__ring", iconSize: [44, 44], iconAnchor: [22, 22] }) });
    ring.current.setLatLng(at).addTo(m);
    /* on a phone the card covers the lower half, so the pin lands above it */
    const z = fly ? Math.max(m.getZoom(), 4.5) : m.getZoom(), size = m.getSize(), phone = size.x < 1100;
    if (fly || phone) m.flyTo(m.unproject(m.project(at, z).add([0, phone ? size.y * .22 : 0]), z), z, { duration: .8 });
  };
  const choose = useRef(pick); choose.current = pick;
  const close = () => { setSel(null); ring.current?.remove(); url(null); };
  const nearest = () => {
    if (!cur) return;
    let best: Spot | null = null, far = Infinity;
    for (const s of spots ?? []) {
      if (s.kind !== cur.kind || s.k === cur.k || done.has(`p:${s.k}`)) continue;
      const d = (s.x - cur.x) ** 2 + (s.y - cur.y) ** 2;
      if (d < far) { far = d; best = s; }
    }
    if (best) pick(best.k);
  };
  const share = async () => { try { await navigator.clipboard.writeText(`${location.origin}/gta6/map?loc=${sel}`); setCopied(true); } catch { /* the address bar has it */ } };
  const toggle = (k: string) => setOn((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const only = (k: string) => { setOn(new Set([k])); setQ(""); setDrawer(false); };
  const go = (x: number, y: number) => { setQ(""); setDrawer(false); map.current?.flyTo([-y, x], 3.5, { duration: .8 }); };

  /* A link to a place opens on that place */
  useEffect(() => {
    const k = new URLSearchParams(location.search).get("loc");
    if (ready && k && byKey.has(k)) choose.current(k);
  }, [ready, byKey]);

  const act = useRef({ close, nearest, tick: () => {} });
  act.current = { close, nearest, tick: () => { if (sel) flip(`p:${sel}`); } };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement) { if (e.key === "Escape") e.target.blur(); return; }
      if (e.key === "/") { e.preventDefault(); find.current?.focus(); }
      else if (e.key === "Escape") act.current.close();
      else if (e.key === "f") act.current.tick();
      else if (e.key === "n") act.current.nearest();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const info = cur && parts(cur.text), kind = cur && BY.get(cur.kind), isDone = !!cur && done.has(`p:${cur.k}`);
  const same = (ks: string[]) => ks.length === on.size && ks.every((k) => on.has(k));
  const have = KINDS.filter((k) => counts[k.k]).map((k) => k.k), hundred = KINDS.filter((k) => k.full && counts[k.k]).map((k) => k.k);

  return (
    <div className={`lm is-${style}${sel ? " has-card" : ""}`} ref={root} style={{ ["--sea" as string]: SEA[style] }}>
      <div className="lm__map" ref={box} role="region" aria-label="Map of Leonida" />

      <aside className={`lm__p${drawer ? " is-open" : ""}`} aria-label="What the map shows">
        <header>
          <Back />
          <h1>GTA 6 map</h1>
          <p>{total > 0 ? `${nf(total)} places in Leonida` : "All of Leonida"}</p>
          <button type="button" className="lm__shut" onClick={() => setDrawer(false)} aria-label="Close">×</button>
        </header>
        <label className="lm__q"><input ref={find} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cards, safes, shops, districts" aria-label="Search the map" /></label>

        {bad ? (
          <div className="lm__0" role="alert"><p>The places did not load.</p><button type="button" onClick={load}>Try again</button></div>
        ) : hits ? (
          <div className="lm__in lm__hits">
            {hits.kinds.map((k) => <button type="button" key={k.k} onClick={() => only(k.k)}><KindIcon k={k} /><span><b>{k.name}</b><small>Show all {nf(counts[k.k])}</small></span></button>)}
            {hits.districts.map(([n, x, y]) => <button type="button" key={n} onClick={() => go(x, y)}><i className="lm__dist" aria-hidden="true" /><span><b>{n}</b><small>District</small></span></button>)}
            {hits.list.slice(0, 80).map((s) => {
              const k = BY.get(s.kind)!;
              return <button type="button" key={s.k} aria-current={s.k === sel} onClick={() => pick(s.k)}><KindIcon k={k} done={done.has(`p:${s.k}`)} /><span><b>{s.name}</b><small>{[s.type || k.name, s.area].filter(Boolean).join(", ")}</small></span></button>;
            })}
            {hits.list.length > 80 && <p>{nf(hits.list.length - 80)} more. Add a word to narrow it down.</p>}
            {!hits.list.length && !hits.kinds.length && !hits.districts.length && <p>{spots ? "Nothing matches that." : "Loading the places."}</p>}
          </div>
        ) : (
          <div className="lm__in">
            <div className="lm__full"><p><b>For 100%</b><span>{nf(full[0])} of {nf(full[1])}</span></p><i aria-hidden="true"><u style={{ width: `${full[1] ? (full[0] / full[1]) * 100 : 0}%` }} /></i></div>
            <div className="lm__set" role="group" aria-label="Quick filters">
              <button type="button" aria-pressed={same(hundred)} onClick={() => setOn(new Set(hundred))}>For 100%</button>
              <button type="button" aria-pressed={same(have)} onClick={() => setOn(new Set(have))}>Everything</button>
              <button type="button" aria-pressed={!on.size} onClick={() => setOn(new Set())}>Nothing</button>
            </div>
            <label className="lm__hide"><input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} />Hide what I found</label>
            <Keep />
            {GROUPS.map((g) => {
              const ks = KINDS.filter((k) => k.group === g && counts[k.k]).sort((a, b) => Number(b.full) - Number(a.full)), any = ks.some((k) => on.has(k.k));
              return ks.length > 0 && (
                <section key={g}>
                  <h2>{g}<button type="button" onClick={() => setOn((o) => { const n = new Set(o); for (const k of ks) { if (any) n.delete(k.k); else n.add(k.k); } return n; })}>{any ? "Hide all" : "Show all"}</button></h2>
                  <ul>
                    {ks.map((k) => (
                      <li key={k.k}>
                        <button type="button" className="lm__kind" aria-pressed={on.has(k.k)} onClick={() => toggle(k.k)}><KindIcon k={k} /><b>{k.name}</b><small>{g === "Places" ? nf(counts[k.k]) : `${nf(got[k.k] ?? 0)}/${nf(counts[k.k])}`}</small></button>
                        <button type="button" className="lm__only" onClick={() => only(k.k)} aria-label={`Show only ${k.name}`}>Only</button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </aside>

      {drawer && <button type="button" className="lm__shade" aria-label="Close the list" onClick={() => setDrawer(false)} />}
      <button type="button" className="lm__open" onClick={() => setDrawer(true)}>{found ? `${nf(found.length)} found` : "Filter and search"}</button>

      {cur && kind && info && (
        <section className="lm__card" aria-label={cur.name} key={cur.k}>
          {/^L\d+$/.test(cur.k) && <Compare id={cur.k} name={cur.name} />}
          <div className="lm__t">
            <p className="lm__of"><KindIcon k={kind} /><span>{cur.type || kind.name}</span></p>
            <h2>{cur.name}</h2>
            {cur.area && <p className="lm__area">{cur.area}</p>}
            {info.say && <p className="lm__say">{info.say}</p>}
            {(info.facts.length > 0 || cur.real || cur.ult) && (
              <dl>
                {info.facts.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}
                {cur.ult && <div><dt>Edition</dt><dd>Ultimate Edition only</dd></div>}
                {cur.real && <div><dt>In real life</dt><dd><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cur.real)}`} target="_blank" rel="noopener noreferrer">{cur.real}</a></dd></div>}
              </dl>
            )}
            <button type="button" className="lm__got" aria-pressed={isDone} onClick={() => flip(`p:${cur.k}`)}>{kind.group === "Places" ? (isDone ? "Visited" : "Mark as visited") : isDone ? "Found" : "Mark as found"}</button>
            <div className="lm__do">
              <button type="button" onClick={nearest}>Next nearest</button>
              <button type="button" onClick={() => only(cur.kind)}>Only this kind</button>
              <button type="button" onClick={share}>{copied ? "Link copied" : "Copy link"}</button>
            </div>
          </div>
          <button type="button" className="lm__x" onClick={close} aria-label="Close">×</button>
        </section>
      )}

      <div className="lm__ctl">
        <div role="group" aria-label="Look of the map">
          <button type="button" aria-pressed={style === "night"} onClick={() => setStyle("night")}>Night</button>
          <button type="button" aria-pressed={style === "day"} onClick={() => setStyle("day")}>Day</button>
        </div>
        <button type="button" className="is-wide" onClick={() => fit()}>All of Leonida</button>
        <button type="button" className="is-wide" onClick={() => { if (document.fullscreenElement) document.exitFullscreen(); else root.current?.requestFullscreen?.(); }}>Full screen</button>
        <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut(.75)}>−</button>
        <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn(.75)}>+</button>
      </div>
      <p className="lm__cr">Map data: <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener noreferrer">Open GTA 6 Map</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, adapted. Not made by Rockstar.</p>
    </div>
  );
}
