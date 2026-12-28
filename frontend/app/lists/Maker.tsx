"use client";
import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { SITE } from "@/lib/api";
import type { Shelf } from "./data";
import { ListCard, Made, type CardData } from "./Made";

/* The kinds of list the portal keeps (GameList::list_type), with the most games each holds */
type Kind = "top10" | "top25" | "top100" | "tier" | "genre" | "custom";
const KINDS: [Kind, string, number | null][] = [["top10", "Top 10", 10], ["top25", "Top 25", 25], ["top100", "Top 100", 100], ["tier", "Tier list", null], ["genre", "Genre", null], ["custom", "Custom", null]];
const WORD: Record<Kind, string> = { top10: "Top 10", top25: "Top 25", top100: "Top 100", tier: "Tier list", genre: "Genre list", custom: "Ranking" };
const GENRES = ["RPG", "Action", "Adventure", "Shooter", "Strategy", "Horror", "Indie", "Sports", "Racing", "Simulation", "Mixed"];
const TIERS = ["S", "A", "B", "C", "D", "F"];
const TONE: Record<string, string> = { S: "#B3213B", A: "#C25A1F", B: "#A87B10", C: "#3F7D3A", D: "#2C5F8A", F: "#4A4A55" };
const NEUTRAL = "hsl(262 30% 24%)", SLOT = "techplay.lists.v2", POP = 252;

type It = { slug: string; name: string; cover: string; year?: string; tone?: string; note?: string; tier?: string | null };
type L = { id: string; name: string; about: string; kind: Kind; genre: string; tags: string[]; open: boolean; talk: boolean; draft: boolean; kept: boolean; items: It[]; at: number };
const blank = (kind: Kind = "top10"): L => ({ id: "", name: "", about: "", kind, genre: "Mixed", tags: [], open: true, talk: true, draft: true, kept: false, items: [], at: 0 });
const limitOf = (k: Kind) => KINDS.find(([x]) => x === k)![2];
/* The game a list leads with: its number one, or the first game of its highest tier */
const lead = (l: L) => (l.kind === "tier" ? TIERS.map((t) => l.items.find((x) => x.tier === t)).find(Boolean) ?? l.items[0] : l.items[0]);
const card = (l: L): CardData => ({ name: l.name, kind: `${WORD[l.kind]}, ${l.draft ? "draft" : l.open ? "published" : "private"}`, covers: l.items.slice(0, 4).map((x) => x.cover), field: lead(l)?.tone ?? NEUTRAL });

const Arrow = ({ up }: { up?: boolean }) => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={up ? "m4 10 4-4 4 4" : "m4 6 4 4 4-4"} /></svg>;
const Cover = ({ src }: { src: string }) => (src ? <img src={src} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" /> : <i className="mk__nocv" />);

export function Maker({ shelf, made, make }: { shelf: Shelf[]; made: CardData[]; make?: string }) {
  const { user } = useSession(), member = user === "member";
  const first = KINDS.some(([k]) => k === make) ? (make as Kind) : "top10";
  const [list, setList] = useState<L>(() => blank(first)), [saved, setSaved] = useState<L[]>([]), [ready, setReady] = useState(false);
  const [q, setQ] = useState(""), [hits, setHits] = useState<It[] | null>(null), [tag, setTag] = useState("");
  const [toast, setToast] = useState(""), [pop, setPop] = useState<{ slug: string; dx: number } | null>(null), [held, setHeld] = useState<string | null>(null), [sure, setSure] = useState(false), [amb, setAmb] = useState(NEUTRAL);
  const timer = useRef(0), asked = useRef(new Set<string>()), drag = useRef<string | null>(null), find = useRef<HTMLInputElement>(null), nameRef = useRef<HTMLInputElement>(null);

  const n = list.items.length, limit = limitOf(list.kind), has = new Set(list.items.map((x) => x.slug)), top = lead(list);
  const say = (t: string) => { setToast(t); clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(""), 3200); };
  const edit = (p: Partial<L>) => setList((l) => ({ ...l, ...p }));

  /* The list being made and the ones kept live in this browser: the preview sends nothing */
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(SLOT) ?? "null");
      if (Array.isArray(s?.saved)) setSaved(s.saved);
      if (s?.work && (s.work.name || s.work.items?.length)) setList(s.work);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(SLOT, JSON.stringify({ work: list, saved })); } catch {} }, [ready, list, saved]);

  /* The sheet wears the colour of the leading game's cover. A game from the search asks for its colour once. */
  useEffect(() => {
    if (!top) { setAmb(NEUTRAL); return; }
    if (top.tone) { setAmb(top.tone); return; }
    if (!top.cover || asked.current.has(top.slug)) return;
    asked.current.add(top.slug);
    const slug = top.slug;
    fetch(`/api/tone?u=${encodeURIComponent(top.cover)}`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.tone) setList((l) => ({ ...l, items: l.items.map((y) => (y.slug === slug ? { ...y, tone: d.tone } : y)) })); }).catch(() => {});
  }, [top?.slug, top?.tone, top?.cover]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Every game on record, through the site's own search */
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setHits(null); return; }
    const c = new AbortController();
    const id = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(t)}`, { signal: c.signal }).then((r) => r.json()).then((d) => {
        const seen = new Set<string>();
        setHits(((d?.results ?? []) as any[]).filter((r) => r.kind === "Game" && r.url).map((r) => ({ slug: String(r.url).split("/games/")[1] ?? "", name: String(r.title ?? ""), cover: String(r.image ?? ""), year: String(r.sub ?? "").match(/\d{4}/)?.[0] })).filter((g) => g.slug && !seen.has(g.slug) && seen.add(g.slug)).slice(0, 12));
      }).catch((e) => { if (e?.name !== "AbortError") setHits([]); });
    }, 240);
    return () => { clearTimeout(id); c.abort(); };
  }, [q]);

  useEffect(() => {
    if (!pop) return;
    const down = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!t.closest(".mk__pop") && !t.closest(".mk__cv")) setPop(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setPop(null); };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [pop]);

  const remove = (slug: string) => setList((l) => ({ ...l, items: l.items.filter((x) => x.slug !== slug) }));
  const add = (g: It) => {
    if (has.has(g.slug)) return remove(g.slug);
    if (limit && n >= limit) return say(`A ${WORD[list.kind]} holds ${limit} games. Take one out, or pick a longer list.`);
    setList((l) => ({ ...l, items: [...l.items, { slug: g.slug, name: g.name, cover: g.cover, year: g.year, tone: g.tone, tier: null }] }));
  };
  const shift = (from: number, to: number) => setList((l) => { if (from < 0 || to < 0 || to >= l.items.length || from === to) return l; const xs = [...l.items], [x] = xs.splice(from, 1); xs.splice(to, 0, x); return { ...l, items: xs }; });
  const note = (slug: string, v: string) => setList((l) => ({ ...l, items: l.items.map((x) => (x.slug === slug ? { ...x, note: v } : x)) }));
  const setTier = (slug: string, t: string | null) => setList((l) => { const x = l.items.find((y) => y.slug === slug); return !x || (x.tier ?? null) === t ? l : { ...l, items: [...l.items.filter((y) => y.slug !== slug), { ...x, tier: t }] }; });
  const setKind = (k: Kind) => { const lim = limitOf(k); if (lim && n > lim) return say(`A ${WORD[k]} holds ${lim} games. This list has ${n}.`); edit({ kind: k }); setPop(null); };
  const addTag = () => { const t = tag.trim().replace(/^#/, "").replace(/,/g, "").slice(0, 24); setTag(""); if (t && list.tags.length < 5 && !list.tags.some((x) => x.toLowerCase() === t.toLowerCase())) edit({ tags: [...list.tags, t] }); };

  /* Rows move by the handle (the number and the cover), and by the arrows where there is no mouse */
  const grab = (e: DragEvent<HTMLElement>, slug: string) => { drag.current = slug; setHeld(slug); setPop(null); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", slug); const li = e.currentTarget.closest("li"); if (li) e.dataTransfer.setDragImage(li, 28, 28); };
  const drop = () => { drag.current = null; setHeld(null); };
  const over = (e: DragEvent<HTMLElement>, i: number) => {
    if (!drag.current) return;
    e.preventDefault();
    const from = list.items.findIndex((x) => x.slug === drag.current), r = e.currentTarget.getBoundingClientRect(), upper = e.clientY < r.top + r.height / 2;
    if (from === i || (from < i && upper) || (from > i && !upper)) return;
    shift(from, i);
  };
  const into = (e: DragEvent<HTMLElement>, t: string | null) => { e.preventDefault(); if (drag.current) setTier(drag.current, t); drop(); };
  const allow = (e: DragEvent<HTMLElement>) => { if (drag.current) e.preventDefault(); };
  const menu = (e: MouseEvent<HTMLElement>, slug: string) => { if (pop?.slug === slug) return setPop(null); const r = e.currentTarget.getBoundingClientRect(); setPop({ slug, dx: Math.round(Math.min(Math.max(16, r.left), window.innerWidth - 16 - POP) - r.left) }); };

  const stash = (s: L[], l: L): L[] => (member && (l.name.trim() || l.items.length) ? [{ ...l, name: l.name.trim() || "Untitled list", id: l.id || `l${Date.now()}`, kept: true, at: Date.now() }, ...s.filter((x) => x.id !== l.id)] : s);
  const keep = (draft: boolean) => {
    if (!list.name.trim()) { say("Give the list a name first."); nameRef.current?.focus(); return; }
    if (!draft && !n) { say("Add at least one game before you publish."); find.current?.focus(); return; }
    const next: L = { ...list, name: list.name.trim(), id: list.id || `l${Date.now()}`, draft, kept: true, at: Date.now() };
    setList(next); setSaved((s) => [next, ...s.filter((x) => x.id !== next.id)]);
    say(draft ? "Draft saved in this browser." : next.open ? "Published in this preview. Nothing is sent to TechPlay." : "Saved as private in this preview. Nothing is sent to TechPlay.");
  };
  const fresh = () => { setSaved((s) => stash(s, list)); setList(blank(list.kind)); setPop(null); setQ(""); nameRef.current?.focus(); };
  const open = (l: L) => { if (l.id === list.id) return; setSaved((s) => stash(s, list)); setList(l); setPop(null); nameRef.current?.scrollIntoView({ block: "center" }); };
  const del = () => {
    if (!sure) { setSure(true); window.setTimeout(() => setSure(false), 3000); return; }
    setSaved((s) => s.filter((x) => x.id !== list.id)); setList(blank(list.kind)); setSure(false); say("List deleted from this browser.");
  };

  const slots = limit ? Math.min(limit, Math.max(10, n + 3)) - n : Math.max(3, 8 - n);
  const chip = (x: It) => (
    <li key={x.slug} className={`${pop?.slug === x.slug ? "is-open" : ""}${held === x.slug ? " is-drag" : ""}`}>
      <button type="button" className="mk__cv" draggable onDragStart={(e) => grab(e, x.slug)} onDragEnd={drop} aria-haspopup="menu" aria-expanded={pop?.slug === x.slug} aria-label={`${x.name}, ${x.tier ? `tier ${x.tier}` : "unranked"}`} title={x.name} onClick={(e) => menu(e, x.slug)}><Cover src={x.cover} /></button>
      {pop?.slug === x.slug && (
        <div className="mk__pop" role="menu" aria-label={`Tier for ${x.name}`} style={{ "--dx": `${pop.dx}px` } as CSSProperties}>
          {TIERS.map((t) => <button key={t} type="button" role="menuitemradio" aria-checked={x.tier === t} style={{ "--tc": TONE[t] } as CSSProperties} onClick={() => { setTier(x.slug, t); setPop(null); }}>{t}</button>)}
          <button type="button" role="menuitem" className="mk__popx" onClick={() => { remove(x.slug); setPop(null); }}>Take out of the list</button>
        </div>
      )}
    </li>
  );
  const tray = list.items.filter((x) => !x.tier);

  return (
    <div className="mk">
      <div className="fbar fbar--top">
        <div className="wrap fbar__in">
          <h1>Game Lists</h1>
          <div className="fch mk__kinds" role="group" aria-label="Kind of list">{KINDS.map(([k, name]) => <button key={k} type="button" aria-pressed={list.kind === k} onClick={() => setKind(k)}>{name}</button>)}</div>
        </div>
      </div>

      <div className="wrap">
        <section className="mk__sheet" aria-label="The list you are making" style={{ "--amb": amb } as CSSProperties}>
          <header className="mk__head">
            <div className="mk__top">
              <input ref={nameRef} className="mk__name" value={list.name} maxLength={100} placeholder="Name this list" aria-label="List name" autoComplete="off" onChange={(e) => edit({ name: e.target.value })} />
              <p className="mk__count"><b>{n}</b>{limit ? ` / ${limit}` : n === 1 ? " game" : " games"}</p>
            </div>
            <textarea className="mk__about" rows={1} maxLength={200} placeholder="What is this list arguing for?" aria-label="Short description" value={list.about} onChange={(e) => edit({ about: e.target.value.replace(/\n/g, " ") })} />
            <div className="mk__meta">
              {list.kind === "genre" && <label className="mk__sel"><span className="sr">Genre</span><select value={list.genre} onChange={(e) => edit({ genre: e.target.value })}>{GENRES.map((g) => <option key={g}>{g}</option>)}</select><Icon n="chev" /></label>}
              {list.tags.length > 0 && <ul className="mk__tags">{list.tags.map((t) => <li key={t}>{t}<button type="button" aria-label={`Remove the tag ${t}`} onClick={() => edit({ tags: list.tags.filter((x) => x !== t) })}><Icon n="x" /></button></li>)}</ul>}
              {list.tags.length < 5 && <input className="mk__tag" value={tag} maxLength={24} placeholder={list.tags.length ? "Add a tag" : "Add tags"} aria-label="Add a tag" autoComplete="off" onChange={(e) => (e.target.value.endsWith(",") ? addTag() : setTag(e.target.value))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } else if (e.key === "Backspace" && !tag && list.tags.length) edit({ tags: list.tags.slice(0, -1) }); }} onBlur={addTag} />}
            </div>
          </header>

          {list.kind === "tier" ? (
            <div className="mk__tiers">
              {TIERS.map((t) => (
                <div key={t} className="mk__t" style={{ "--tc": TONE[t] } as CSSProperties} onDragOver={allow} onDrop={(e) => into(e, t)}>
                  <b>{t}</b>
                  <ul aria-label={`Tier ${t}`}>{list.items.filter((x) => x.tier === t).map(chip)}</ul>
                </div>
              ))}
              <div className="mk__tray" onDragOver={allow} onDrop={(e) => into(e, null)}>
                <h3>Unranked</h3>
                {tray.length ? <ul aria-label="Unranked games">{tray.map(chip)}</ul> : <p>{n ? "Every game has its tier." : "Add games, then give each one a tier."}</p>}
              </div>
            </div>
          ) : (
            <ol className="mk__rows">
              {list.items.map((x, i) => (
                <li key={x.slug} className={`mk__r${i === 0 ? " is-1" : ""}${held === x.slug ? " is-drag" : ""}`} onDragOver={(e) => over(e, i)} onDrop={(e) => e.preventDefault()}>
                  <span className="mk__grip" draggable onDragStart={(e) => grab(e, x.slug)} onDragEnd={drop} title="Drag to move"><b>{i + 1}</b><Cover src={x.cover} /></span>
                  <span className="mk__w"><strong>{x.name}</strong>{x.year && <small>{x.year}</small>}</span>
                  <input className="mk__note" value={x.note ?? ""} maxLength={300} placeholder={`Why it ranks #${i + 1}`} aria-label={`Why ${x.name} ranks number ${i + 1}`} autoComplete="off" onChange={(e) => note(x.slug, e.target.value)} />
                  <span className="mk__acts">
                    <button type="button" aria-label={`Move ${x.name} up`} disabled={i === 0} onClick={() => shift(i, i - 1)}><Arrow up /></button>
                    <button type="button" aria-label={`Move ${x.name} down`} disabled={i === n - 1} onClick={() => shift(i, i + 1)}><Arrow /></button>
                    <button type="button" aria-label={`Take ${x.name} out of the list`} onClick={() => remove(x.slug)}><Icon n="x" /></button>
                  </span>
                </li>
              ))}
              {Array.from({ length: slots }, (_, k) => (
                <li key={`slot${k}`} className="mk__r is-empty" aria-hidden={k > 0 || undefined}>
                  {k === 0 ? <button type="button" onClick={() => find.current?.focus()}><b>{n + 1}</b><span>Add a game</span></button> : <span><b>{n + k + 1}</b></span>}
                </li>
              ))}
            </ol>
          )}

          <div className="mk__side">
            <section className="mk__add" aria-labelledby="mk-add">
              <h2 id="mk-add">Add games</h2>
              <div className="mk__find">
                <Icon n="search" />
                <input ref={find} type="text" inputMode="search" value={q} placeholder="Search every game" aria-label="Search every game" autoComplete="off" onChange={(e) => setQ(e.target.value)} />
                {q && <button type="button" aria-label="Clear the search" onClick={() => { setQ(""); find.current?.focus(); }}><Icon n="x" /></button>}
              </div>
              <div className="mk__res">
                {hits ? (hits.length ? (
                  <ul className="mk__hits">{hits.map((g) => (
                    <li key={g.slug}><button type="button" aria-pressed={has.has(g.slug)} onClick={() => add(g)}><Cover src={g.cover} /><span><b>{g.name}</b>{g.year && <small>{g.year}</small>}</span><i className="mk__plus" aria-hidden="true" /></button></li>
                  ))}</ul>
                ) : <p className="mk__none">No game by that name.</p>) : member ? (
                  <>
                    <h3>From your shelf</h3>
                    <ul className="mk__shelf">{shelf.map((g) => <li key={g.slug}><button type="button" className="mk__sv" aria-pressed={has.has(g.slug)} aria-label={g.name} title={g.name} onClick={() => add(g)}><Cover src={g.cover} /></button></li>)}</ul>
                  </>
                ) : <p className="mk__none"><a href={`${SITE}/login`}>Sign in</a> and the games on your shelf show here.</p>}
              </div>
            </section>
            <section className="mk__out" aria-label="Publish">
              <div className="mk__sw">
                <button type="button" role="switch" aria-checked={list.open} onClick={() => edit({ open: !list.open })}><i aria-hidden="true" />Public list</button>
                <button type="button" role="switch" aria-checked={list.talk} onClick={() => edit({ talk: !list.talk })}><i aria-hidden="true" />Comments</button>
              </div>
              <div className="mk__go">
                {member ? <>
                  <button type="button" className="pill" onClick={() => keep(false)}>{list.kept && !list.draft ? "Update list" : "Publish list"}<span className="disc" aria-hidden="true" /></button>
                  <button type="button" className="lnk" onClick={() => keep(true)}>Save draft</button>
                </> : <a className="pill" href={`${SITE}/login`}>Sign in to publish<span className="disc" aria-hidden="true" /></a>}
              </div>
              <p className="mk__fine">Preview: your lists stay in this browser.{list.kept && <> <button type="button" onClick={del}>{sure ? "Press again to delete" : "Delete this list"}</button></>}</p>
            </section>
          </div>
        </section>
      </div>

      {member && saved.length > 0 && (
        <section className="mk__sec" id="yours" aria-labelledby="yours-h">
          <div className="wrap">
            <div className="mk__sh"><h2 id="yours-h">Your lists</h2><button type="button" className="btn" onClick={fresh}><Icon n="plus" />New list</button></div>
            <div className="lcs">{saved.map((l) => <ListCard key={l.id} l={card(l)} on={l.id === list.id} onOpen={() => open(l)} />)}</div>
          </div>
        </section>
      )}

      <Made lists={made} />
      {toast && <p className="mk__toast" role="status">{toast}</p>}
    </div>
  );
}
