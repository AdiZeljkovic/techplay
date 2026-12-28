"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { SITE } from "@/lib/api";
import { journalPath, ratingsPath } from "@/lib/profile";
import { usePeek } from "../../games/Tile";
import { Blank, Shot, firstName, nf, useCursor, useKeys, useOwner, useRead, useRun } from "./Frame";

const NONE: any[] = [];
/* how many cells tall a year's tower is on the screen */
const CELLS = 16;
const DEVICE: Record<string, string> = { windows: "Windows", mac: "Mac", linux: "Linux", deck: "Steam Deck" };
const day = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

type Row = { slug: string; name: string; cover_url: string | null; hours: number; done: boolean; at: string | null; from_backlog: boolean; rating: number | null; review: string | null };

/* The years as save slots. Load one and the middle becomes that year: what was finished, what was last played.
   The game itself, with the verdict on it, sits on the right. */
export function Timeline({ p, journal: past, ratings: said }: { p: any; journal: any; ratings: any }) {
  const { data: journal, wait, reload } = useRead<any>(journalPath(p.user.username), past), { data: rated } = useRead<any>(ratingsPath(p.user.username), said), reviews: any[] = rated?.items ?? NONE;
  const h = journal?.history, own = useOwner(p.user.username), name = firstName(p), { play } = useRun();
  const years = useMemo(() => [...(h?.years ?? [])].sort((a: any, b: any) => b.year - a.year), [h]), [at, setAt] = useState(0), [sheet, setSheet] = useState(false), grid = useRef<HTMLUListElement>(null);
  const [pages, setPages] = useState(1), [cols, setCols] = useState(8);

  /* Finished and rated games by year, with the verdict on each */
  const marked = useMemo(() => {
    const said = new Map<string, any>(reviews.map((r: any) => [r.game.slug, r])), out = new Map<string, Row[]>();
    const done: Row[] = (journal?.completed_timeline ?? []).map((g: any) => ({ slug: g.slug, name: g.name, cover_url: g.cover_url ?? null, at: g.completed_at ?? null, hours: g.hours ?? 0, from_backlog: !!g.from_backlog, done: true, rating: said.get(g.slug)?.rating ?? null, review: said.get(g.slug)?.review ?? null }));
    const only: Row[] = reviews.filter((r: any) => !done.some((g) => g.slug === r.game.slug)).map((r: any) => ({ slug: r.game.slug, name: r.game.name, cover_url: r.game.cover_url ?? null, at: r.created_at?.slice(0, 10) ?? null, hours: 0, from_backlog: false, done: false, rating: r.rating, review: r.review }));
    for (const e of [...done, ...only].sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""))) { const y = e.at?.slice(0, 4); if (!y) continue; out.set(y, [...(out.get(y) ?? []), e]); }
    return out;
  }, [journal, reviews]);

  const y = years[at];
  const rows = useMemo<Row[]>(() => {
    if (!y) return []; const first = marked.get(String(y.year)) ?? [], key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ""), seen = new Set(first.flatMap((r) => [r.slug, key(r.name)]));
    const hrs = new Map<string, number>((y.games ?? []).flatMap((g: any) => [[g.slug, g.hours ?? 0], [key(g.name), g.hours ?? 0]]));
    return [...first.map((r) => ({ ...r, hours: Math.max(r.hours, hrs.get(r.slug) ?? hrs.get(key(r.name)) ?? 0) })), ...[...(y.games ?? [])].filter((g: any) => !seen.has(g.slug) && !seen.has(key(g.name))).sort((a: any, b: any) => b.hours - a.hours).map((g: any) => ({ slug: g.slug, name: g.name, cover_url: g.cover_url ?? null, hours: g.hours ?? 0, done: false, at: null, from_backlog: false, rating: null, review: null }))];
  }, [y, marked]);
  /* Three rows of discs at a time, however many the width puts in a row; the rest of the year waits behind Load more */
  const shown = rows.slice(0, cols * 3 * pages);
  useEffect(() => {
    const f = () => { const g = grid.current; if (g) setCols(getComputedStyle(g).gridTemplateColumns.split(" ").length); };
    f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f);
  }, [rows.length]);
  const { i, setI } = useCursor(shown.length, grid), cur = shown[i], go = usePeek({ slug: cur?.slug ?? "", name: cur?.name ?? "", cover: cur?.cover_url ?? undefined });
  const load = (v: number) => { const n = Math.max(0, Math.min(years.length - 1, v)); if (n !== at) { setAt(n); setI(0); setPages(1); setSheet(false); play(480); } };
  const ridge = useRef<HTMLDivElement>(null);
  useEffect(() => { const r = ridge.current, b = r?.querySelector<HTMLElement>("[aria-pressed=true]"); if (r && b) r.scrollLeft = b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2; }, [at, years.length]);
  /* The strip runs oldest to newest, left to right, so Z goes back in time and C forward */
  useKeys({ z: () => load(at + 1), c: () => load(at - 1) });

  if (!journal) return <div className="wrap sv__body pcl ptl"><div className="pdk"><header className="pcl__head"><h1>Timeline</h1></header></div><Blank wait={wait} reload={reload} /></div>;
  if (!years.length || !y) return <div className="wrap sv__body pcl ptl"><div className="pdk"><header className="pcl__head"><h1>Timeline</h1></header></div><p className="sv__none">{own ? "Connect a platform or mark a game finished and your years start here." : "Nothing on record yet."}</p></div>;
  const peak = Math.max(...years.map((v: any) => v.unlocks), 1), busy = years.find((v: any) => v.unlocks === peak && peak > 0), dev = Object.entries(h.devices?.minutes ?? {}).filter(([k]) => k !== "offline")[0];
  const fin = rows.filter((r) => r.done).length, quiet = y.unlocks < Math.max(3, peak * .05) && y.games_left_off <= 2 && !fin;
  /* Every calendar year from the first to the last, so a gap year shows as an empty slot instead of vanishing */
  const byYear = new Map(years.map((v: any, n: number) => [v.year, { v, n }])), lo = Math.min(...years.map((v: any) => v.year)), hi = Math.max(...years.map((v: any) => v.year));
  const strip = Array.from({ length: hi - lo + 1 }, (_, k) => byYear.get(lo + k) ?? { v: { year: lo + k, unlocks: 0, unlock_games: 0 }, n: -1 });
  const top = rows.find((r) => r.hours > 0 && !r.done) ?? rows[0];

  return (
    <div className="wrap sv__body pcl ptl">
      <div className="pdk ptl__dk">
      <header className="pcl__head">
        <div>
          <h1>Timeline</h1>
          <p className="ptl__sum"><b>{nf(h.totals.hours)}</b> hours across <b>{nf(h.totals.games_with_time)}</b> games{h.span ? <>, since <b>{h.span.from}</b></> : null}</p>
        </div>
        <ul className="ptl__life">
          <li><small>Achievements</small><b>{nf(h.totals.unlocks)}</b></li>
          {busy && <li><small>Busiest year</small><b>{busy.year}</b></li>}
          {dev && <li><small>Mostly on</small><b>{DEVICE[dev[0]] ?? dev[0]}</b></li>}
        </ul>
      </header>

      {/* Every year as one tower of cells, measured in unlocks because an unlock has a date and an hour does not.
          The busiest year fills the screen; the others are lit in proportion to it. */}
      <div className="ptl__top">
      <section className="peq" aria-label="Achievements unlocked per year">
        <header>
          <small>Achievements per year</small>
          <ul aria-hidden="true"><li className="is-peak"><i />Busiest</li><li className="is-sel"><i />Selected</li></ul>
        </header>
        <div className="peq__r" ref={ridge} role="group" aria-label="Years">
          {strip.map(({ v, n }: any, k: number) => {
            const pk = busy && v.year === busy.year, sel = n === at, lit = v.unlocks ? Math.max(1, Math.round(v.unlocks / peak * CELLS)) : 0;
            return (
              <button key={v.year} type="button" disabled={n < 0} aria-pressed={sel} aria-label={`${v.year}, ${v.unlocks} achievements${n < 0 ? ", nothing on record" : ""}`} onClick={() => n >= 0 && load(n)} className={`${pk ? "is-peak" : ""}${!v.unlocks ? " is-zero" : ""}`} style={{ ["--n" as string]: lit, ["--k" as string]: k }}>
                <i><u />{n >= 0 && <em>{nf(v.unlocks)}{v.unlock_games ? <small>{nf(v.unlock_games)} {v.unlock_games === 1 ? "game" : "games"}</small> : null}</em>}</i>
                <span>{v.year}</span>
              </button>
            );
          })}
        </div>
      </section>

      <ul className="pcl__tiles ptl__tiles" key={y.year}>
        <li className="ptl__yr"><small>Year</small><b>{y.year}</b><em>{quiet ? "A quiet year." : top ? <>Most played: {top.name}</> : `${nf(rows.length)} games`}</em></li>
        <li><small>Unlocked</small><b>{nf(y.unlocks)}</b><span className="pcl__tb"><u style={{ width: `${Math.max(y.unlocks / peak * 100, 1)}%` }} /></span><em>in {nf(y.unlock_games)} {y.unlock_games === 1 ? "game" : "games"}</em></li>
        <li><small>Finished</small><b>{nf(fin)}</b><span className="pcl__tb"><u style={{ width: `${rows.length ? Math.max(fin / rows.length * 100, 1) : 1}%` }} /></span><em>{fin === 1 ? "game" : "games"} that year</em></li>
        <li><small>Last played</small><b>{nf(y.games_left_off)}</b><span className="pcl__tb"><u style={{ width: `${Math.max(y.games_left_off / Math.max(...years.map((v: any) => v.games_left_off), 1) * 100, 1)}%` }} /></span><em>{y.games_left_off === 1 ? "game" : "games"} left off here</em></li>
        <li><small>Hours held</small><b>{nf(y.hours_held)}</b><span className="pcl__tb"><u style={{ width: `${Math.max(y.hours_held / Math.max(h.totals.hours, 1) * 100, 1)}%` }} /></span><em>{Math.round(y.hours_held / Math.max(h.totals.hours, 1) * 100)}% of all {own ? "your" : "their"} hours</em></li>
      </ul>
      </div>
      </div>

      <div className="pcl__main">
        <div className="pcl__grid" key={y.year}>
          {rows.length > 0 ? <ul className="pdc ptl__g" ref={grid}>{shown.map((r, n) => (
            <li key={r.slug} className={`pdc__i${n === i ? " is-cur" : ""}`} style={{ ["--c" as string]: "#5EE08F", zIndex: shown.length - n }}>
              <button type="button" aria-pressed={n === i} aria-label={`${r.name}${r.done ? ", finished" : r.rating != null ? ", rated" : ""}${r.hours ? `, ${r.hours} hours` : ""}`} onClick={() => { setI(n); setSheet(true); play(520); }}>
                <span className="pdc__w"><span className="pdc__d">{r.cover_url ? <img src={r.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="pdc__n" />}</span></span>
                <b>{r.name}</b>
                {(r.done || r.rating != null || r.hours > 0) && <small>{r.done ? <span className="pdc__st"><i aria-hidden="true" />Finished</span> : r.rating != null ? <span className="pdc__st">Rated {Number(r.rating).toFixed(1)}</span> : null}{r.hours > 0 && <span>{nf(r.hours)} h</span>}</small>}
              </button>
            </li>
          ))}</ul> : <p className="sv__none">Nothing played in {y.year}.</p>}
          {shown.length < rows.length && <button type="button" className="btn sv__b pcl__more" onClick={() => setPages(pages + 1)}>Load more<small>{nf(shown.length)} of {nf(rows.length)}</small></button>}
          <p className="sv__fine">Years come from the dates platforms report: when a game was last opened, when an achievement unlocked, when something was marked finished. Hours are lifetime totals per game.</p>
        </div>

        <aside className="pcl__side">
          {cur && (
            <div className={`gm__item pcl__item${sheet ? " is-open" : ""}`} aria-live="polite" style={{ ["--c" as string]: cur.done ? "#6FE3A0" : "var(--red)" }}>
              <button type="button" className="gm__x" aria-label="Close" onClick={() => setSheet(false)}>×</button>
              <Shot src={cur.cover_url} tag={cur.done ? `Finished in ${y.year}` : cur.rating != null && !cur.hours ? `Rated in ${y.year}` : `Last played in ${y.year}`} name={cur.name} />
              <dl className="pcl__facts">
                <div><dt>Hours</dt><dd>{cur.hours > 0 ? nf(cur.hours) : "–"}</dd></div>
                <div><dt>{cur.done ? "Finished" : cur.at ? "Rated" : "Year"}</dt><dd>{cur.at ? day(cur.at).replace(/ \d{4}$/, "") : y.year}</dd></div>
                <div><dt>{own ? "Your score" : "Score"}</dt><dd>{cur.rating != null ? `${Number(cur.rating).toFixed(1)}/5` : "–"}</dd></div>
              </dl>
              {cur.from_backlog && <p className="ptl__note">Pulled out of the backlog to finish it.</p>}
              {cur.review && <blockquote className="ptl__rv"><p>{cur.review}</p><cite>{own ? "Your verdict" : `${name}'s verdict`}</cite></blockquote>}
              <a className="pill" data-peek="" href={`${SITE}/games/${cur.slug}`} onClick={go}>Inspect<span className="disc" aria-hidden="true" /></a>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
