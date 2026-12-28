"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSession } from "@/components/Session";
import { SITE } from "@/lib/api";
import { refresh, say, send, useApi, why } from "@/lib/client";
import { achievementsPath, asset, profilePath, steamPath } from "@/lib/profile";
import { trophyArt } from "@/lib/trophies";
import { Blank, firstName, nf, useCursor, useKeys, useOwner, useRead, useRun } from "./Frame";

const SIZE = 5;
const SORTS = [["unlocked", "Unlocked first"], ["closest", "Closest to unlock"], ["rarest", "Rarest first"], ["points", "Highest points"], ["recent", "Most recent"]];
const when = (d: string) => new Date(d.replace(" ", "T")).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
/* The tile drawn for the redesign; an achievement without one keeps the picture the server sends */
const ICON = (a: any) => trophyArt(a.icon_path ?? a.icon) ?? asset(a.icon_path ?? a.icon);

/* One well of the case: which source, which key, and what to draw */
type Pick = { source: string; reference: number; name: string; icon?: string | null };
const NONE: Pick[] = [];

function Steam({ p, first, head }: { p: any; first: any; head: ReactNode }) {
  const u = p.user.username, own = useOwner(u), { ready } = useSession(), [status, setStatus] = useState("unlocked"), [q, setQ] = useState(""), [find, setFind] = useState(""), [game, setGame] = useState(""), [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => setFind(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const plain = status === "unlocked" && !find && !game && page === 1, r = useApi<any>(ready && !(plain && first) ? steamPath(u, { status, page, ...(find ? { q: find } : {}), ...(game ? { game } : {}) }) : null);
  /* the last list stays up while the next one is on its way */
  const held = useRef<any>(first); const d = (plain && first) || r.data?.data || held.current; held.current = d;
  useEffect(() => { if (r.error && held.current) say(why(r.error), "bad"); }, [r.error]);
  if (!d) return <><div className="pdk">{head}</div><Blank wait={!r.error} reload={r.reload} /></>;
  if (!d.total) return <><div className="pdk">{head}</div><p className="sv__none">{own ? <><a href={`${SITE}/settings?section=connections`}>Connect Steam in settings</a> and they arrive with your library.</> : "No Steam achievements here."}</p></>;
  const best = [...d.games].filter((g: any) => g.total > 0).sort((x: any, y: any) => y.achieved / y.total - x.achieved / x.total || y.total - x.total)[0];
  return (
    <>
      <div className="pdk">{head}
      <ul className="pcl__tiles ptr__tiles ptr__st">
        <li><small>Unlocked</small><b>{nf(d.achieved)}<span>/{nf(d.total)}</span></b><span className="ov__sb" aria-hidden="true"><i className="is-r" style={{ width: `${Math.max(d.completion_pct, 1)}%` }} /></span><em>{d.completion_pct}% of every Steam achievement {own ? "you" : "they"} own</em></li>
        <li><small>Games</small><b>{nf(d.games.length)}</b><span className="ov__sb" aria-hidden="true"><i className="is-a" style={{ width: `${Math.round(d.games.filter((g: any) => g.achieved > 0).length / (d.games.length || 1) * 100)}%` }} /></span><em>{nf(d.games.filter((g: any) => g.achieved > 0).length)} with at least one unlocked</em></li>
        {best && <li className="ptr__one"><small>Most complete</small><span><span><b>{best.name}</b><em><i className="ptr__pb"><u style={{ width: `${Math.round(best.achieved / best.total * 100)}%` }} /></i>{best.achieved} of {best.total}</em></span></span></li>}
      </ul>
      <div className="pcl__bar">
        <ul className="pcl__chips">{[["all", "All", d.total], ["unlocked", "Unlocked", d.achieved], ["locked", "Locked", d.total - d.achieved]].map(([k, l, n]) => <li key={k as string}><button type="button" aria-pressed={status === k} onClick={() => { setStatus(k as string); setPage(1); }}>{l}<small>{nf(n as number)}</small></button></li>)}</ul>
        <div className="pcl__find">
          <label className="pcl__q"><span className="sv__sr">Search achievements</span><input type="search" placeholder="Search achievements" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label>
          <label className="pcl__s"><span className="sv__sr">Game</span><select value={game} onChange={(e) => { setGame(e.target.value); setPage(1); }}><option value="">All games ({d.games.length})</option>{d.games.map((g: any) => <option key={g.id} value={g.id}>{g.name}, {g.achieved}/{g.total}</option>)}</select></label>
        </div>
      </div>
      </div>
      {d.items.length === 0 ? <p className="sv__none">Nothing matches that.</p> : <ul className="sv__sa">{d.items.map((a: any) => <li key={a.id} className={a.achieved ? "is-on" : ""}>{a.icon_url || a.game?.cover_url ? <img src={a.icon_url ?? a.game.cover_url} alt="" width={48} height={48} loading="lazy" referrerPolicy="no-referrer" /> : <span />}<div><b>{a.display_name}</b>{a.description && <small>{a.description}</small>}<small className="ptr__sg">{a.game?.name}{a.achieved_at ? `, ${when(a.achieved_at)}` : ""}</small></div></li>)}</ul>}
      {d.meta?.last_page > 1 && <div className="sv__pg ptr__pg"><button type="button" className="btn sv__b" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {d.meta.last_page}</span><button type="button" className="btn sv__b" disabled={page >= d.meta.last_page} onClick={() => setPage(page + 1)}>Next</button></div>}
    </>
  );
}
export function Trophies({ p, ach, steam: first }: { p: any; ach: any; steam: any }) {
  const u = p.user.username, { data, wait, reload } = useRead<any>(achievementsPath(u), ach), { data: steam } = useRead<any>(steamPath(u), first), items: any[] = data?.items ?? [], [src, setSrc] = useState<"techplay" | "steam">("techplay"), name = firstName(p), own = useOwner(u), { play } = useRun();
  const [show, setShow] = useState("all"), [q, setQ] = useState(""), [cat, setCat] = useState("all"), [sort, setSort] = useState("unlocked"), grid = useRef<HTMLUListElement>(null);
  const cats = useMemo(() => [...new Set(items.map((a) => a.category))].sort(), [items]);
  const rate = data?.total ? Math.round(data.unlocked_count / data.total * 100) : 0, verdict = rate >= 90 ? "Almost the full set" : rate >= 40 ? "Well on the way" : rate > 0 ? "Just getting started" : "Nothing unlocked yet";
  const rare = data?.rarity_available ? items.filter((a) => a.is_unlocked && a.rarity_percent != null).sort((a, b) => a.rarity_percent - b.rarity_percent) : [];
  const next = items.filter((a) => !a.is_unlocked && (a.percent ?? 0) > 0).sort((a, b) => b.percent - a.percent);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const l = items.filter((a) => (show === "all" || (show === "unlocked" && a.is_unlocked) || (show === "locked" && !a.is_unlocked) || (show === "progress" && !a.is_unlocked && (a.percent ?? 0) > 0) || (show === "rare" && a.rarity && a.rarity !== "common")) && (cat === "all" || a.category === cat) && (!t || `${a.name} ${a.description}`.toLowerCase().includes(t)));
    const by: Record<string, (a: any, b: any) => number> = { unlocked: (a, b) => Number(b.is_unlocked) - Number(a.is_unlocked) || (b.percent ?? 0) - (a.percent ?? 0), closest: (a, b) => Number(a.is_unlocked) - Number(b.is_unlocked) || (b.percent ?? 0) - (a.percent ?? 0), rarest: (a, b) => (a.rarity_percent ?? 101) - (b.rarity_percent ?? 101), points: (a, b) => b.points - a.points, recent: (a, b) => (b.unlocked_at ?? "").localeCompare(a.unlocked_at ?? "") };
    return [...l].sort(by[sort]);
  }, [items, show, cat, q, sort]);
  const { i, setI } = useCursor(list.length, grid, src === "techplay"), cur = list[i], [sheet, setSheet] = useState(false);
  /* The case is five picks in order, ours and Steam's, sent as the finished arrangement (TrophyCaseController) */
  const real: Pick[] = p.trophy_case ?? NONE, [picks, setPicks] = useState<Pick[]>(real), [saving, setSaving] = useState(false);
  useEffect(() => setPicks(real), [real]);
  const save = async (next: Pick[]) => {
    if (saving) return; const was = picks; setPicks(next); setSaving(true); play(next.length < was.length ? 340 : 760);
    try { const r = await send("/me/trophy-case", { method: "PUT", body: { picks: next.map(({ source, reference }) => ({ source, reference })) } }); setPicks(r?.data?.items ?? next); void refresh(profilePath(u)); }
    catch (e) { setPicks(was); say(why(e), "bad"); } finally { setSaving(false); }
  };
  const ids = picks.filter((x) => x.source === "techplay").map((x) => x.reference), out = (x: Pick) => save(picks.filter((y) => y.source !== x.source || y.reference !== x.reference));
  const held = cur ? ids.includes(cur.id) : false, can = own && !saving && cur?.is_unlocked && (held || picks.length < SIZE);
  const equip = () => { if (!can) return; void (held ? out({ source: "techplay", reference: cur.id, name: cur.name }) : save([...picks, { source: "techplay", reference: cur.id, name: cur.name, icon: cur.icon_path }])); };
  const filters = ["all", "unlocked", "locked", "progress", ...(data?.rarity_available ? ["rare"] : [])], step = (d: number) => { setShow((s) => filters[(filters.indexOf(s) + d + filters.length) % filters.length]); setI(0); play(480); };
  useKeys({ z: () => step(-1), c: () => step(1), x: equip }, src === "techplay");
  const unlocked = items.filter((a) => a.is_unlocked), recent: Pick[] = [...unlocked].sort((a, b) => (b.unlocked_at ?? "").localeCompare(a.unlocked_at ?? "")).slice(0, SIZE).map((a) => ({ source: "techplay", reference: a.id, name: a.name, icon: a.icon_path }));
  const titled = picks.length > 0, shelf = titled ? picks : recent;
  const pts = items.reduce((n, a) => n + (a.points ?? 0), 0), cnt: Record<string, number> = { all: items.length, unlocked: unlocked.length, locked: items.length - unlocked.length, progress: items.filter((a) => !a.is_unlocked && (a.percent ?? 0) > 0).length, rare: items.filter((a) => a.rarity && a.rarity !== "common").length };
  const chips: [string, string][] = [["all", "All"], ["unlocked", "Unlocked"], ["locked", "Locked"], ["progress", "In progress"], ...(data?.rarity_available ? [["rare", "Rare"] as [string, string]] : [])];
  const Icon = ({ a, s }: { a: any; s: number }) => ICON(a) ? <img src={ICON(a)!} alt="" width={s} height={s} loading="lazy" /> : <span className="ptr__no" />;
  const head = (
      <header className="pcl__head">
        <h1>{own ? "Trophies" : `${name}'s trophies`}</h1>
        <div className="pcl__do"><div className="ptr__src" role="group" aria-label="Source"><button type="button" aria-pressed={src === "techplay"} onClick={() => setSrc("techplay")}>TechPlay<small>{nf(data?.unlocked_count ?? 0)}</small></button><button type="button" aria-pressed={src === "steam"} onClick={() => setSrc("steam")}>Steam<small>{nf(steam?.achieved ?? 0)}</small></button></div></div>
      </header>
  );
  return (
    <div className="wrap sv__body pcl ptr">
      {src === "steam" ? <Steam p={p} first={steam} head={head} /> : <>
        <div className="pdk">{head}
        {/* The deck: how much is open, the points, the rarest held, the closest next and the case with its five wells */}
        <ul className="pcl__tiles ptr__tiles">
          <li><small>Unlocked</small><b>{nf(data?.unlocked_count ?? 0)}<span>/{nf(data?.total ?? 0)}</span></b><span className="ov__sb" aria-hidden="true"><i className="is-r" style={{ width: `${Math.max(rate, 1)}%` }} /></span><em>{rate}% of the set. {verdict}.</em></li>
          <li><small>Points</small><b>{nf(data?.score ?? 0)}</b><span className="ov__sb" aria-hidden="true"><i className="is-a" style={{ width: `${pts ? Math.round((data?.score ?? 0) / pts * 100) : 0}%` }} /></span><em>Of {nf(pts)} on offer</em></li>
          {rare[0] ? <li className="ptr__one"><small>Rarest owned</small><span><Icon a={rare[0]} s={44} /><span><b>{rare[0].name}</b><em>Held by {rare[0].rarity_percent}% of players</em></span></span></li> : <li className="ptr__one"><small>Rarest owned</small><span><span><b>Not yet</b><em>Rarity shows once more players unlock</em></span></span></li>}
          {next[0] ? <li className="ptr__one"><small>Next to unlock</small><span><Icon a={next[0]} s={44} /><span><b>{next[0].name}</b><em><i className="ptr__pb"><u style={{ width: `${next[0].percent}%` }} /></i>{next[0].percent}%</em></span></span></li> : <li className="ptr__one"><small>Next to unlock</small><span><span><b>Nothing in progress</b><em>Start any locked trophy</em></span></span></li>}
          <li className="ptr__case"><small>{titled ? "Trophy case" : "Recent unlocks"}<span>{own && !titled ? "Pick up to five" : `${shelf.length} / ${SIZE}`}</span></small>
            <ol>{Array.from({ length: SIZE }, (_, n) => { const a = shelf[n]; return <li key={n} className={a ? "" : "is-free"}>{a ? (own && titled ? <button type="button" title={`Unequip ${a.name}`} aria-label={`Unequip ${a.name}`} disabled={saving} onClick={() => void out(a)}><Icon a={a} s={40} /></button> : <span title={a.name}><Icon a={a} s={40} /></span>) : <span aria-label="Free slot" />}</li>; })}</ol>
          </li>
        </ul>
        <div className="pcl__bar">
          <ul className="pcl__chips">{chips.map(([k, l]) => <li key={k}><button type="button" aria-pressed={show === k} onClick={() => { setShow(k); setI(0); play(480); }}>{l}<small>{nf(cnt[k] ?? 0)}</small></button></li>)}</ul>
          <div className="pcl__find">
            <label className="pcl__q"><span className="sv__sr">Search trophies</span><input type="search" placeholder="Search trophies" value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} /></label>
            <label className="pcl__s"><span className="sv__sr">Category</span><select value={cat} onChange={(e) => { setCat(e.target.value); setI(0); }}><option value="all">All categories</option>{cats.map((c) => { const l = items.filter((a) => a.category === c); return <option key={c} value={c}>{c}, {l.filter((a) => a.is_unlocked).length} of {l.length}</option>; })}</select></label>
            <label className="pcl__s"><span className="sv__sr">Sort</span><select value={sort} onChange={(e) => { setSort(e.target.value); setI(0); }}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          </div>
        </div>
        </div>
        {!data ? <Blank wait={wait} reload={reload} /> : <div className="pcl__main">
          <div className="pcl__grid">
            {list.length === 0 ? <p className="sv__none">{q ? `No trophy matches "${q}".` : "Nothing in this part of the set."}</p> : <ul className="sv__ach ptr__grid" ref={grid}>{list.map((a, n) => <li key={a.id} className={`${a.is_unlocked ? "is-on" : ""}${n === i ? " is-cur" : ""}${ids.includes(a.id) ? " is-held" : ""}`}><button type="button" aria-pressed={n === i} aria-label={`${a.name}, ${a.is_unlocked ? "unlocked" : "locked"}, ${a.points} points`} onClick={() => { setI(n); setSheet(true); play(520); }}>{ICON(a) ? <img src={ICON(a)!} alt="" width={120} height={120} loading="lazy" /> : <span />}{!a.is_unlocked && (a.percent ?? 0) > 0 && <i aria-hidden="true"><u style={{ width: `${a.percent}%` }} /></i>}</button></li>)}</ul>}
          </div>
          <aside className="pcl__side">
            {cur && (
              <div className={`gm__item pcl__item ptr__item${sheet ? " is-open" : ""}${cur.is_unlocked ? "" : " is-lock"}`} aria-live="polite">
                <button type="button" className="gm__x" aria-label="Close" onClick={() => setSheet(false)}>×</button>
                <span className="ptr__stage" aria-hidden="true">{ICON(cur) && <img key={cur.id} src={ICON(cur)!} alt="" />}</span>
                <div><p className="pcl__tag ptr__tag"><i aria-hidden="true" />{cur.is_unlocked ? "Unlocked" : (cur.percent ?? 0) > 0 ? `${cur.percent}% there` : "Locked"}<span>{cur.category}</span></p><h2>{cur.name}</h2><p className="ptr__d">{cur.description}</p></div>
                <dl className="pcl__facts"><div><dt>Points</dt><dd>{nf(cur.points)}</dd></div><div><dt>Rarity</dt><dd>{cur.rarity_percent != null ? `${cur.rarity_percent}%` : "–"}</dd></div><div><dt>{cur.is_unlocked ? "Unlocked" : "Progress"}</dt><dd>{cur.is_unlocked ? (cur.unlocked_at ? when(cur.unlocked_at).replace(/ \d{4}$/, "") : "Yes") : cur.percent != null ? `${nf(cur.current ?? 0)}/${nf(cur.criteria_value)}` : "By hand"}</dd></div></dl>
                {!cur.is_unlocked && (cur.percent ?? 0) > 0 && <span className="pcl__pg"><span><u style={{ width: `${cur.percent}%` }} /></span>{cur.percent}% complete</span>}
                {own && <button type="button" className={`pill ptr__eq${can ? "" : " is-off"}`} aria-pressed={held} disabled={!can} onClick={equip}><span>{!cur.is_unlocked ? "Unlock it to equip" : held ? "Take out of the case" : picks.length >= SIZE ? "The case is full" : "Put in the case"}</span><span className="disc" aria-hidden="true" /></button>}
              </div>
            )}
          </aside>
        </div>}
      </>}
    </div>
  );
}