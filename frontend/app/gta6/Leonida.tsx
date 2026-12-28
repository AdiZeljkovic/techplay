"use client";
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as LMap, LatLngBoundsExpression, Marker } from "leaflet";
import { KINDS, SPOTS, type Place } from "@/lib/gta6";
import { Compare } from "./Compare";
import { useDone } from "./Done";

/* The community's current map, Yanis V18, in the game's own coordinates. Its legend sits east of the island and is masked out.
   The project deletes a version when a newer one is out (17 is gone), so the next numbers are tried when this one has no tiles. */
const VERSIONS = [18, 19, 20, 21];
const tiles = (v: number) => `https://raw.githubusercontent.com/rolux/gtadb.org/main/maps/tiles/6/yanis%2C${v}/{z}/{z}%2C{y}%2C{x}.jpg`;
const ZERO = 16384, FULL = 32768, SIZE = 1024;
const toMap = (x: number, y: number): [number, number] => [(y + ZERO) / FULL * SIZE, (x + ZERO) / FULL * SIZE];
const ISLAND: [[number, number], [number, number]] = [toMap(-10600, -8700), toMap(3500, 8900)];
const COLOUR = Object.fromEntries(KINDS.map(([k, , c]) => [k, c])), LABEL = Object.fromEntries(KINDS.map(([k, l]) => [k, l]));
const nf = (n: number) => n.toLocaleString("en-GB");

export function Leonida({ places, hero, open }: { places: Place[]; hero?: boolean; open?: string }) {
  const { done, flip } = useDone();
  const box = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null), map = useRef<LMap | null>(null), group = useRef<any>(null), pins = useRef<Map<string, Marker>>(new Map()), Lf = useRef<any>(null), xy = useRef<HTMLSpanElement>(null);
  const [q, setQ] = useState(""), [kind, setKind] = useState("all"), [sure, setSure] = useState(false), [todo, setTodo] = useState(false), [sel, setSel] = useState<string | null>(open ?? null), [ready, setReady] = useState(false), [copied, setCopied] = useState(false), [drawer, setDrawer] = useState(false), [more, setMore] = useState(false);
  const auto = useRef(!!hero);

  const byKey = useMemo(() => new Map(places.map((p) => [p.key, p])), [places]);
  const counts = useMemo(() => { const c: Record<string, number> = {}; for (const p of places) c[p.kind] = (c[p.kind] ?? 0) + 1; return c; }, [places]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return places.filter((p) => (kind === "all" || p.kind === kind) && (!sure || !p.maybe) && (!todo || !done.has(`p:${p.key}`)) && (!t || p.name.toLowerCase().includes(t) || p.address.toLowerCase().includes(t)));
  }, [places, q, kind, sure, todo, done]);
  const placed = places.filter((p) => p.x !== null).length, been = places.filter((p) => done.has(`p:${p.key}`)).length;
  const cur = sel ? byKey.get(sel) : undefined;

  /* The map is made once. Filters only swap its pins, so nothing jumps or reloads. */
  useEffect(() => {
    let gone = false;
    (async () => {
      const L = (await import("leaflet")).default;
      (window as any).L = L;
      await import("leaflet.markercluster");
      if (gone || !box.current) return;
      Lf.current = L;
      const crs = L.Util.extend({}, L.CRS.Simple, { transformation: new L.Transformation(1, 0, -1, SIZE) });
      const m = L.map(box.current, { crs, zoomControl: false, attributionControl: false, zoomSnap: .25, zoomDelta: .5, wheelPxPerZoomLevel: 110, maxZoom: 7, minZoom: 0, maxBounds: [[ISLAND[0][0] - 90, ISLAND[0][1] - 240], [ISLAND[1][0] + 90, ISLAND[1][1] + 120]], maxBoundsViscosity: .85, scrollWheelZoom: !hero });
      m.createPane("mask", m.getPane("tilePane")).style.zIndex = "5";
      m.createPane("under", m.getPane("tilePane")).style.zIndex = "0";
      let v = 0, missed = 0, drawn = false;
      const base = L.tileLayer(tiles(VERSIONS[0]), { tileSize: 256, minNativeZoom: 0, maxNativeZoom: 5, noWrap: true, bounds: [[0, 0], [SIZE, SIZE]], errorTileUrl: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" }).addTo(m);
      /* leaflet has already put the blank picture in a failed tile by the time it says so, hence the mark on the tile */
      base.on("tileloadstart", (e: any) => { e.tile.dataset.v = v; });
      base.on("tileload", (e: any) => { if (!e.tile.src.startsWith("data:")) drawn = true; });
      base.on("tileerror", (e: any) => { if (!drawn && Number(e.tile.dataset.v) === v && ++missed >= 4 && v + 1 < VERSIONS.length) { missed = 0; base.setUrl(tiles(VERSIONS[++v])); } });
      const sea = { pane: "mask", stroke: false, fillColor: "#2C66A5", fillOpacity: 1, interactive: false };
      L.rectangle([[0, toMap(3650, 0)[1]], [SIZE, SIZE]], sea).addTo(m);
      L.rectangle([[-4000, -4000], [5000, 5000]], { ...sea, pane: "under" }).addTo(m);
      group.current = L.markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 52, showCoverageOnHover: false, spiderfyOnMaxZoom: true, disableClusteringAtZoom: 5,
        iconCreateFunction: (c: any) => { const n = c.getChildCount(), s = n > 99 ? 44 : n > 9 ? 36 : 30; return L.divIcon({ html: `<span>${n}</span>`, className: "vc__cl", iconSize: [s, s] }); } });
      m.addLayer(group.current);
      m.on("mousemove", (e: any) => { if (xy.current) xy.current.textContent = `X ${Math.round(e.latlng.lng * FULL / SIZE - ZERO)}  Y ${Math.round(e.latlng.lat * FULL / SIZE - ZERO)}`; });
      m.on("dragstart zoomstart", (e: any) => { if (e.originalEvent || (e.type === "dragstart")) auto.current = false; });
      map.current = m;
      fit(false);
      setReady(true);
    })();
    const ro = new ResizeObserver(() => map.current?.invalidateSize()); if (box.current) ro.observe(box.current);
    return () => { gone = true; ro.disconnect(); map.current?.remove(); map.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* On the hub the island sits to the right of the key art; in the tool it sits between the panels */
  const fit = useCallback((fly = true) => {
    const m = map.current; if (!m) return;
    const w = m.getSize().x, phone = w < 760, o = hero ? { paddingTopLeft: [phone ? 8 : Math.round(w * .44), phone ? 8 : 88], paddingBottomRight: [8, 8] } : { paddingTopLeft: [phone ? 8 : 380, 16], paddingBottomRight: [phone ? 8 : 16, 16] };
    if (fly) m.flyToBounds(ISLAND as LatLngBoundsExpression, { ...o, duration: .7 } as any); else m.fitBounds(ISLAND as LatLngBoundsExpression, { ...o, animate: false } as any);
    m.setMinZoom(Math.max(0, m.getBoundsZoom(ISLAND as LatLngBoundsExpression) - 1.5));
  }, [hero]);

  /* Pins follow the filters */
  useEffect(() => {
    const L = Lf.current, g = group.current; if (!ready || !L || !g) return;
    g.clearLayers(); pins.current.clear();
    const list = shown.filter((p) => p.x !== null).map((p) => {
      const ok = done.has(`p:${p.key}`);
      const icon = L.divIcon({ className: "", html: `<i class="vc__pin${hero ? " is-sm" : ""}${p.maybe ? " is-maybe" : ""}${ok ? " is-done" : ""}" style="--c:${COLOUR[p.kind] ?? "#fff"}"></i>`, iconSize: [18, 18], iconAnchor: [9, 9] });
      const mk = L.marker(toMap(p.x!, p.y!), { icon, title: p.name, alt: p.name, keyboard: !hero }).on("click", () => choose(p.key, false));
      pins.current.set(p.key, mk); return mk;
    });
    g.addLayers(list);
  }, [ready, shown, done]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = useCallback((key: string, fly = true) => {
    auto.current = false; setSel(key); setCopied(false); setDrawer(false);
    const p = byKey.get(key), m = map.current;
    if (!hero) { const u = new URL(location.href); u.searchParams.set("loc", key); history.replaceState(null, "", u); }
    if (p?.x != null && m && fly) m.flyTo(offset(m, toMap(p.x, p.y!), Math.max(m.getZoom(), 5)), Math.max(m.getZoom(), 5), { duration: .9 });
  }, [byKey, hero]);

  /* The chosen pin lands clear of the card */
  const offset = (m: LMap, ll: [number, number], z: number) => { const w = m.getSize().x; if (w < 1100) return ll; const pt = m.project(ll, z).add([hero ? -w * .08 : 190, 0]); return m.unproject(pt, z); };

  const close = () => { setSel(null); if (!hero) { const u = new URL(location.href); u.searchParams.delete("loc"); history.replaceState(null, "", u); } };
  const step = (d: number) => { const list = shown.filter((p) => p.x !== null); if (!list.length) return; const i = list.findIndex((p) => p.key === sel); choose(list[(i + d + list.length) % list.length].key); };
  const share = async () => { try { await navigator.clipboard.writeText(`${location.origin}/gta6/map?loc=${sel}`); setCopied(true); } catch { /* the address bar has it */ } };

  /* A link to a place opens on that place */
  useEffect(() => { if (ready && open) { const k = open; window.setTimeout(() => choose(k), 300); } }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!hero) { const k = new URLSearchParams(location.search).get("loc"); if (ready && k && byKey.has(k)) choose(k); } }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  /* On the hub the map shows what it can do until you touch it */
  useEffect(() => {
    if (!hero || !ready) return;
    let i = 0;
    const go = () => { if (!auto.current) return; const k = SPOTS[i++ % SPOTS.length], p = byKey.get(k), m = map.current; if (!p || p.x === null || !m) return; setSel(k); m.flyTo(offset(m, toMap(p.x, p.y!), 4), 4, { duration: 2.2 }); };
    const first = window.setTimeout(go, 1600), t = window.setInterval(go, 8000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [hero, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (hero) return;
    const key = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement && e.target.type !== "range";
      if (e.key === "/" && !typing) { e.preventDefault(); root.current?.querySelector<HTMLInputElement>(".vcm__q input")?.focus(); }
      else if (e.key === "Escape") { if (typing) (e.target as HTMLElement).blur(); else close(); }
      else if (!typing && sel && e.key === "ArrowRight") { e.preventDefault(); step(1); }
      else if (!typing && sel && e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const card = cur && (
    <section className="vcm__card" aria-label={cur.name} key={cur.key}>
      <Compare id={cur.key} name={cur.name} />
      <div className="vcm__t">
        <p><i style={{ background: COLOUR[cur.kind] ?? "#fff" }} />{LABEL[cur.kind] ?? "Location"}{cur.maybe && <b>Unconfirmed</b>}</p>
        <h2>{cur.name}</h2>
        {cur.address && <small>{cur.address}</small>}
        {cur.x === null && <small className="is-off">Not placed on the map yet.</small>}
        <div className="vcm__do">
          <button type="button" className="vcm__been" aria-pressed={done.has(`p:${cur.key}`)} onClick={() => flip(`p:${cur.key}`)}>{done.has(`p:${cur.key}`) ? "Been here" : "Mark as visited"}</button>
          {cur.lat != null && <a href={`https://www.google.com/maps?q=${cur.lat},${cur.lng}`} target="_blank" rel="noopener noreferrer">Google Maps</a>}
          {!hero && <button type="button" onClick={share}>{copied ? "Link copied" : "Copy link"}</button>}
          {hero && <a href={`/gta6/map?loc=${cur.key}`}>Open on the map</a>}
        </div>
        {cur.x !== null && <small className="vcm__xy">X {cur.x}  Y {cur.y}</small>}
      </div>
      <button type="button" className="vcm__x" onClick={close} aria-label="Close">×</button>
      {!hero && <div className="vcm__nx"><button type="button" onClick={() => step(-1)}>Previous</button><button type="button" onClick={() => step(1)}>Next</button></div>}
    </section>
  );

  if (hero) return (
    <div className="vcm is-hero" ref={root}>
      <div className="vcm__map" ref={box} />
      {card}
    </div>
  );

  return (
    <div className={`vcm${sel ? " has-card" : ""}`} ref={root}>
      <div className="vcm__map" ref={box} />
      <aside className={`vcm__p${drawer ? " is-open" : ""}`} aria-label="Locations">
        <h1>Interactive map</h1>
        <p className="vcm__n">{shown.length === places.length ? `${nf(places.length)} locations` : `${nf(shown.length)} of ${nf(places.length)} locations`}</p>
        {placed > 0 && <p className="vcm__pr"><b>{nf(been)} of {nf(placed)} visited</b><i><u style={{ width: `${been / placed * 100}%` }} /></i></p>}
        <label className="vcm__q"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names and real addresses" aria-label="Search locations" /></label>
        <div className="vcm__tg">
          <label><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />Confirmed only</label>
          <label><input type="checkbox" checked={todo} onChange={(e) => setTodo(e.target.checked)} />Not visited</label>
        </div>
        <div className="vcm__k" role="group" aria-label="Kind of place">
          <button type="button" aria-pressed={kind === "all"} onClick={() => setKind("all")}>All</button>
          {KINDS.filter(([k]) => counts[k]).slice(0, more ? 99 : 7).map(([k, l, c]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(kind === k ? "all" : k)}><i style={{ background: c }} />{l}<small>{counts[k]}</small></button>)}
          <button type="button" className="vcm__mk" aria-expanded={more} onClick={() => setMore((x) => !x)}>{more ? "Fewer" : "More"}</button>
        </div>
        <ul className="vcm__l">
          {shown.slice(0, 200).map((p) => (
            <li key={p.key}><button type="button" aria-current={p.key === sel} onClick={() => choose(p.key)}>
              <i style={{ background: COLOUR[p.kind] ?? "#fff" }} /><span><b>{p.name}</b><small>{LABEL[p.kind] ?? "Location"}{p.maybe ? ", unconfirmed" : ""}{p.x === null ? ", not on the map yet" : ""}</small></span>{done.has(`p:${p.key}`) && <em>Been</em>}
            </button></li>
          ))}
          {shown.length > 200 && <li className="vcm__more">Search or pick a kind to see the other {nf(shown.length - 200)}.</li>}
          {!shown.length && <li className="vcm__more">Nothing matches that.</li>}
        </ul>
      </aside>
      <button type="button" className="vcm__open" onClick={() => setDrawer(true)}>Search and filter</button>
      {drawer && <button type="button" className="vcm__shade" aria-label="Close the list" onClick={() => setDrawer(false)} />}
      {card}
      <div className="vcm__ctl">
        <button type="button" aria-label="Zoom in" onClick={() => map.current?.zoomIn(.75)}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => map.current?.zoomOut(.75)}>−</button>
        <button type="button" onClick={() => fit()}>All of Leonida</button>
        <button type="button" onClick={() => { if (document.fullscreenElement) document.exitFullscreen(); else root.current?.requestFullscreen?.(); }}>Full screen</button>
      </div>
      <p className="vcm__cr"><span ref={xy}>X  Y</span> Map: Yanis, <a href="https://gtadb.org" target="_blank" rel="noopener noreferrer">GTADB.org</a> (CC BY 4.0). A community map.</p>
    </div>
  );
}
