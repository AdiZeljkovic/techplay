"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LMap, LayerGroup } from "leaflet";
import type { Stop } from "./advisor";

/* ArenaNet's own map, from the same tile service the game's API documents. Continent units are pixels at zoom 7. */
const TILES = "https://tiles.guildwars2.com/1/1/{z}/{x}/{y}.jpg";
const W = 81920, H = 114688;
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const CORE: [[number, number], [number, number]] = [[12000, 8000], [50000, 70000]];
const ll = (p: [number, number]): [number, number] => [p[1], p[0]];

export type Pin = Stop & { n: number; done: boolean };

export function Tyria({ pins, focus, left, route = true, label }: { pins: Pin[]; focus: number | null; left: number; route?: boolean; label?: string }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<LMap | null>(null), layer = useRef<LayerGroup | null>(null), Lf = useRef<any>(null), ready = useRef(false);
  const live = useRef({ pins, focus, left, route }); live.current = { pins, focus, left, route };

  const pad = () => { const w = map.current?.getSize().x ?? 1200, phone = w < 760; return { paddingTopLeft: [phone ? 24 : live.current.left + 56, 96], paddingBottomRight: [phone ? 24 : 72, phone ? 24 : 72] } as any; };

  const frame = (fly: boolean) => {
    const m = map.current, L = Lf.current; if (!m || !L) return;
    const { pins: p, focus: f } = live.current;
    if (f !== null && p[f]) { const z = Math.max(m.getZoom(), 5); const at = ll(p[f].at); const size = m.getSize(), shift = size.x < 760 ? 0 : live.current.left / 2; const c = m.project(at, z).subtract([shift, 0]); m.flyTo(m.unproject(c, z), z, { duration: 1.1 }); return; }
    const b = L.latLngBounds(p.length ? p.map((x) => ll(x.at)) : CORE);
    const o = { ...pad(), maxZoom: 5 };
    if (fly) m.flyToBounds(b, { ...o, duration: .9 }); else m.fitBounds(b, { ...o, animate: false });
  };

  const draw = () => {
    const L = Lf.current, g = layer.current; if (!L || !g) return;
    g.clearLayers();
    const p = live.current.pins;
    for (let i = 1; live.current.route && i < p.length; i++) {
      const a = ll(p[i - 1].at), b = ll(p[i].at), hop = p[i - 1].map !== p[i].map;
      if (hop) { L.polyline([a, b], { className: "tyr__hop", interactive: false, weight: 2 }).addTo(g); continue; }
      L.polyline([a, b], { className: "tyr__case", interactive: false, weight: 7 }).addTo(g);
      const l = L.polyline([a, b], { className: `tyr__walk${p[i].done ? " is-done" : ""}`, interactive: false, weight: 3 }).addTo(g);
      const el = l.getElement() as SVGPathElement | undefined;
      if (el) { el.setAttribute("pathLength", "1"); el.style.animationDelay = `${i * 110}ms`; }
    }
    p.forEach((x, i) => {
      const on = live.current.focus === i;
      L.marker(ll(x.at), { keyboard: false, interactive: false, zIndexOffset: on ? 500 : 0, icon: L.divIcon({ className: `tyr__pin${on ? " is-on" : ""}${x.done ? " is-done" : ""}`, iconSize: [34, 34], iconAnchor: [17, 17], html: `<i style="animation-delay:${i * 110}ms"></i><b>${x.n}</b>` }) }).addTo(g);
    });
  };

  useEffect(() => {
    let gone = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (gone || !box.current) return;
      Lf.current = L;
      const crs = L.Util.extend({}, L.CRS.Simple, { transformation: new L.Transformation(1 / 128, 0, 1 / 128, 0) });
      const m = L.map(box.current, { crs, zoomControl: false, attributionControl: false, zoomSnap: .25, zoomDelta: .5, wheelPxPerZoomLevel: 120, minZoom: 2, maxZoom: 7, maxBounds: [[-6000, -6000], [H + 6000, W + 6000]], maxBoundsViscosity: .8, scrollWheelZoom: false });
      L.tileLayer(TILES, { tileSize: 256, minZoom: 0, maxZoom: 7, maxNativeZoom: 7, noWrap: true, bounds: [[0, 0], [H, W]], errorTileUrl: BLANK }).addTo(m);
      layer.current = L.layerGroup().addTo(m);
      map.current = m; ready.current = true;
      m.on("focus", () => m.scrollWheelZoom.enable()); m.on("blur", () => m.scrollWheelZoom.disable());
      frame(false); draw();
    })();
    const ro = new ResizeObserver(() => map.current?.invalidateSize()); if (box.current) ro.observe(box.current);
    return () => { gone = true; ro.disconnect(); map.current?.remove(); map.current = null; ready.current = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sig = pins.map((p) => `${p.id}.${p.done ? 1 : 0}`).join();
  useEffect(() => { if (ready.current) { draw(); frame(true); } }, [sig, focus, left]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={box} className="tyr__map" role="img" aria-label={label ?? (pins.length ? `Map of Tyria with a route of ${pins.length} stops` : "Map of Tyria")} />;
}
