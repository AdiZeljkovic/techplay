"use client";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { SITE } from "@/lib/api";
import { AddGame } from "./AddGame";
import { Shot, firstName, nf, useCursor, useKeys, useOwner, useRun } from "./Frame";
import { usePeek } from "../../games/Tile";

const STATUS: Record<string, [string, string]> = { playing: ["Playing", "#34d399"], replaying: ["Replaying", "#2dd4bf"], played: ["Played", "#fbbf24"], backlog: ["Backlog", "#60a5fa"], completed: ["Completed", "#22c55e"], wishlist: ["Wishlist", "#f472b6"], dropped: ["Dropped", "#9ca3af"] };
const SORTS = [["recent", "Last touched"], ["added", "Recently added"], ["name", "Title A–Z"], ["hours", "Most played"], ["rating", "Highest rated"], ["released", "Newest release"]];
const money = (c: number) => `$${Math.round(c / 100).toLocaleString("en-US")}`;
const PAGE = 24, SLOT = "techplay.profile.shelf", ADDED = "techplay.profile.added";
type Edit = { status?: string; fav?: boolean; pin?: boolean; gone?: boolean };

/* A game on the shelf: the front page's disc, as in the Game Database. The cover is printed on the disc, the rim wears the
   console's colour and turns white on the picked one; the status and the hours stand under it, off the picture. */
function Tile({ e, st, fav, cur, z, onPick }: { e: any; st: string; fav: boolean; cur: boolean; z: number; onPick: () => void }) {
  const g = e.game, [label, colour] = STATUS[st] ?? [st, "#fff"], hrs = Math.round(e.hours_played ?? 0);
  return (
    <li className={`pdc__i${cur ? " is-cur" : ""}`} style={{ ["--c" as string]: colour, zIndex: z }}>
      <button type="button" aria-pressed={cur} aria-label={`${g.name}, ${label}${fav ? ", favourite" : ""}${hrs ? `, ${hrs} hours` : ""}`} onClick={onPick}>
        <span className="pdc__w">
          <span className="pdc__d">{g.cover_url ? <img src={g.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="pdc__n" />}</span>
          {fav && <i className="pdc__fav" aria-hidden="true">★</i>}
        </span>
        <b>{g.name}</b>
        <small><span className="pdc__st"><i aria-hidden="true" />{label}</span>{hrs > 0 && <span>{nf(hrs)} h</span>}</small>
      </button>
    </li>
  );
}

/* The inventory: every game the player owns. The cursor picks one and the panel shows it. */
export function Library({ p, first, total, goals, recent, status: start, soon }: { p: any; first: any[]; total: number; goals: any[]; recent: any[]; status: string; soon: any[] }) {
  const u = p.user.username, st = p.stats, own = useOwner(u), name = firstName(p), { play, pay } = useRun();
  const [status, setStatus] = useState(start), [sort, setSort] = useState("recent"), [q, setQ] = useState(""), [items, setItems] = useState(first), [count, setCount] = useState(total), [page, setPage] = useState(1), [busy, setBusy] = useState(false), [edits, setEdits] = useState<Record<string, Edit>>({});
  const mounted = useRef(false), grid = useRef<HTMLUListElement>(null), [sheet, setSheet] = useState(false), [adding, setAdding] = useState(false), [extra, setExtra] = useState<any[]>([]);
  useEffect(() => { if (!own) return; try { setEdits(JSON.parse(localStorage.getItem(SLOT) ?? "{}")); } catch { /* private mode */ } }, [own]);
  useEffect(() => { if (!own) return; try { setExtra(JSON.parse(localStorage.getItem(ADDED) ?? "[]")); } catch { /* private mode */ } }, [own]);
  const addGame = (g: any, st: string, platform: string) => { const n = [{ id: `local-${g.slug}`, status: st, is_favorite: false, showcase_order: null, progress: 0, hours_played: 0, platform: platform || null, sources: [], playthroughs: 0, local: true, game: { ...g, released: null } }, ...extra]; setExtra(n); try { localStorage.setItem(ADDED, JSON.stringify(n)); } catch { /* private mode */ } pay(0, `${g.name} added to ${STATUS[st]?.[0] ?? st}`); };
  const edit = (slug: string, x: Edit) => { const n = { ...edits, [slug]: { ...edits[slug], ...x } }; setEdits(n); try { localStorage.setItem(SLOT, JSON.stringify(n)); } catch { /* private mode */ } };

  const load = async (pg: number) => {
    const s = new URLSearchParams({ page_size: String(PAGE), page: String(pg), sort }); if (q.trim()) s.set("search", q.trim()); if (status === "favorites") s.set("favorite", "1"); else if (status !== "all") s.set("status", status);
    setBusy(true);
    try { const r = await (await fetch(`/api/profile/${u}/collection?${s}`)).json(); setItems((l: any[]) => pg === 1 ? r.data ?? [] : [...l, ...(r.data ?? [])]); setCount(r.pagination?.total ?? 0); setPage(pg); } catch { /* the shelf stays as it was */ } finally { setBusy(false); }
  };
  const loadR = useRef(load); loadR.current = load;
  useEffect(() => { if (!mounted.current) { mounted.current = true; if (status === start) return; } if (status === "upcoming") return; const t = setTimeout(() => loadR.current(1), q ? 300 : 0); return () => clearTimeout(t); }, [status, sort, q, start]);

  const fits = (e: any) => !q.trim() && (status === "all" || (status === "favorites" ? edits[e.game.slug]?.fav : (edits[e.game.slug]?.status ?? e.status) === status));
  const shown = [...extra.filter(fits), ...items].filter((e: any) => !edits[e.game.slug]?.gone), { i, setI } = useCursor(shown.length, grid, status !== "upcoming");
  const faved = (e: any) => edits[e.game.slug]?.fav ?? e.is_favorite, stOf = (e: any) => edits[e.game.slug]?.status ?? e.status;
  const cur = shown[i], g = cur?.game;
  const go = usePeek({ slug: g?.slug ?? "", name: g?.name ?? "", cover: g?.cover_url ?? undefined });
 const star = () => { if (!own || !cur) return; edit(g.slug, { fav: !faved(cur) }); play(620); };
  const filters = ["all", "playing", "played", "backlog", "completed", "wishlist", "favorites", ...(own ? ["upcoming"] : [])], step = (d: number) => { setStatus((s) => filters[(filters.indexOf(s) + d + filters.length) % filters.length]); setI(0); play(480); };
  useKeys({ z: () => step(-1), c: () => step(1), y: star, Enter: (e) => { if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement) return; if (cur) go(e as unknown as MouseEvent<Element>); } });

  const owned = st.games_count - st.wishlist_count, rate = owned ? Math.round(st.completed_count / owned * 100) : 0, w = st.shelf_worth;
  const last = recent[0], goal = goals.find((x: any) => !x.done);
  const chips: [string, string, number | null, string?][] = [["all", "All", st.games_count], ["playing", "Playing", st.playing_count + st.replaying_count, "#34d399"], ["played", "Played", st.played_count, "#fbbf24"], ["backlog", "Backlog", st.backlog_count, "#60a5fa"], ["completed", "Completed", st.completed_count, "#22c55e"], ["wishlist", "Wishlist", st.wishlist_count, "#f472b6"], ["favorites", "Favorites", st.favorites_count, "#facc15"], ["upcoming", "Upcoming", null]];
  const Mark = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
  return (
    <div className="wrap sv__body pcl">
      <div className="pdk">
      <header className="pcl__head">
        <h1>{own ? "Collection" : `${name}'s collection`}</h1>
        <div className="pcl__do">
          {own && <><a className="btn sv__b" href={`${SITE}/settings?section=connections`}>Import</a><button type="button" className="pill" onClick={() => setAdding(true)}>Add game<span className="disc" aria-hidden="true" /></button></>}
        </div>
      </header>
      {/* The deck: the shelf at a glance in sunk readouts, and the bar of filters under them */}
      <ul className="pcl__tiles">
        <li><small>Games</small><b>{nf(st.games_count)}</b><span className="ov__sb" aria-hidden="true">{[[st.completed_count, "is-a"], [st.played_count, "is-b"], [st.playing_count + st.replaying_count, "is-r"], [st.backlog_count, "is-c"]].map(([n, k]) => <i key={k as string} className={k as string} style={{ width: `${(n as number) / (st.games_count || 1) * 100}%` }} />)}</span><em>{nf(st.playing_count + st.replaying_count)} playing, {nf(st.backlog_count)} in the backlog</em></li>
        <li><small>Hours</small><b>{nf(p.player_card?.hours ?? st.hours_played)}</b><span className="ov__sb" aria-hidden="true"><i className="is-r" style={{ width: `${p.player_card?.deepest?.share ?? 0}%` }} /></span><em>{p.player_card?.deepest ? `${p.player_card.deepest.share}% in ${p.player_card.deepest.name}` : p.player_card?.span ? `Since ${p.player_card.span.from}` : "From linked accounts"}</em></li>
        <li><small>Finished</small><b>{rate}%</b><span className="ov__sb" aria-hidden="true"><i className="is-r" style={{ width: `${Math.max(rate, 1)}%` }} /></span><em>{nf(st.completed_count)} of {nf(owned)} games</em></li>
        {w?.priced > 0 ? <li><small>Shelf worth</small><b>{money(w.full_cents)}</b><span className="ov__sb" aria-hidden="true"><i className="is-a" style={{ width: `${Math.round(w.on_sale_cents / (w.full_cents || 1) * 100)}%` }} /></span><em>{money(w.on_sale_cents)} on sale today</em></li> : <li><small>Favourites</small><b>{nf(st.favorites_count)}</b><em>Starred on this shelf</em></li>}
        {last && <li className="pcl__tl"><small>Last added</small><a href={`${SITE}/games/${last.game.slug}`}>{last.game.cover_url && <img src={last.game.cover_url} alt="" referrerPolicy="no-referrer" />}<span><b>{last.game.name}</b><em>{new Date(last.added_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, {STATUS[last.status]?.[0]}</em></span></a></li>}
        {goal && <li className="pcl__tq"><small>Next goal</small><strong>{goal.label}</strong><span className="pcl__tb"><u style={{ width: `${Math.max(goal.percent, 1)}%` }} /></span><em>{nf(goal.current)} of {nf(goal.target)}</em></li>}
      </ul>
        <div className="pcl__bar">
          <ul className="pcl__chips">{chips.filter(([k]) => k !== "upcoming" || own).map(([k, l, n, col]) => <li key={k}><button type="button" aria-pressed={status === k} style={{ ["--c" as string]: col ?? "transparent" }} onClick={() => { setStatus(k); setI(0); play(480); }}>{col && <i aria-hidden="true" />}{l}{n !== null && <small>{nf(n)}</small>}</button></li>)}</ul>
          {st.games_count >= 8 && status !== "upcoming" && <div className="pcl__find"><label className="pcl__q"><Mark d="m21 21-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z" /><span className="sv__sr">Search this shelf</span><input type="search" placeholder="Search shelf" value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} /></label><label className="pcl__s"><span className="sv__sr">Sort</span><select value={sort} onChange={(e) => { setSort(e.target.value); setI(0); }}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></div>}
        </div>
      </div>
      {status === "upcoming" ? (
        <div className="pcl__wide">{soon.length === 0 ? <p className="sv__none">Nothing on the horizon. Wishlist or backlog a game that has not launched and its countdown lands here.</p> : <ul className="sv__up">{soon.map((e: any) => { const d = Math.ceil((new Date(e.game.released).getTime() - Date.now()) / 864e5); return <li key={e.id}><b>{d} days</b><a href={`${SITE}/games/${e.game.slug}`}>{e.game.name}</a><small>{new Date(e.game.released).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</small></li>; })}</ul>}</div>
      ) : (
        <div className="pcl__main">
          <div className="pcl__grid">
            {shown.length === 0 && !busy ? <p className="sv__none">{q ? `Nothing on this shelf matches "${q}". Try a shorter word, or clear the filter beside it.` : own ? "Nothing on this shelf yet." : "Nothing in this category."}</p> : <ul className="pdc" ref={grid} aria-busy={busy}>{shown.map((e: any, n: number) => <Tile key={e.id} e={e} st={stOf(e)} fav={faved(e)} cur={n === i} z={shown.length - n} onPick={() => { setI(n); setSheet(true); play(520); }} />)}</ul>}
            {items.length < count && <button type="button" className="btn sv__b pcl__more" disabled={busy} onClick={() => load(page + 1)}>Load more<small>{nf(items.length)} of {nf(count)}</small></button>}
          </div>
          <aside className="pcl__side">
            {cur && (
              <div className={`gm__item pcl__item${sheet ? " is-open" : ""}`} aria-live="polite" style={{ ["--c" as string]: STATUS[stOf(cur)]?.[1] }}>
                <button type="button" className="gm__x" aria-label="Close" onClick={() => setSheet(false)}>×</button>
                <Shot src={g.cover_url} tag={<>{STATUS[stOf(cur)]?.[0]}{cur.playthroughs > 1 ? `, finished ${cur.playthroughs}×` : ""}</>} name={g.name} />
                <dl className="pcl__facts"><div><dt>Hours</dt><dd>{cur.hours_played > 0 ? nf(cur.hours_played) : "–"}</dd></div><div><dt>Released</dt><dd>{g.released ? g.released.slice(0, 4) : "–"}</dd></div><div><dt>From</dt><dd>{cur.local ? cur.platform ?? "Here" : cur.sources?.length ? cur.sources.map((s: string) => s[0].toUpperCase() + s.slice(1)).join(", ") : "–"}</dd></div></dl>
                {cur.progress > 0 && <span className="pcl__pg"><span><u style={{ width: `${cur.progress}%` }} /></span>{cur.progress}% complete</span>}
                <a className="pill" data-peek="" href={`${SITE}/games/${g.slug}`} onClick={go}>Inspect<span className="disc" aria-hidden="true" /></a>
                {own && (
                  <div className="gm__acts pcl__acts">
                    <label><span className="sv__sr">Status of {g.name}</span><select value={stOf(cur)} onChange={(x) => { edit(g.slug, { status: x.target.value }); play(620); }}>{Object.entries(STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
                    <span className="pcl__links"><button type="button" className="btn sv__b" aria-pressed={faved(cur)} onClick={star}>{faved(cur) ? "Unstar" : "Favourite"}</button><button type="button" className="sv__tx" onClick={() => edit(g.slug, { gone: true })}>Remove</button></span>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
      {own && <p className="sv__fine">Changes to your shelf stay in this browser. The live site is not touched.</p>}
      {adding && <AddGame statuses={Object.entries(STATUS).map(([k, [l]]) => [k, l] as [string, string])} have={new Set([...extra, ...items].map((e: any) => e.game.slug))} onAdd={addGame} onClose={() => setAdding(false)} />}
    </div>
  );
}
