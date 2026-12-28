"use client";
import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { ApiError, refresh, say, send, store, useApi, why } from "@/lib/client";
import { ListCard, Made, type CardData } from "./Made";

/* The kinds of list the portal keeps (GameList::list_type), with the most games each holds */
type Kind = "top10" | "top25" | "top100" | "tier" | "genre" | "custom";
const KINDS: [Kind, string, number | null][] = [["top10", "Top 10", 10], ["top25", "Top 25", 25], ["top100", "Top 100", 100], ["tier", "Tier list", null], ["genre", "Genre", null], ["custom", "Custom", null]];
const WORD: Record<Kind, string> = { top10: "Top 10", top25: "Top 25", top100: "Top 100", tier: "Tier list", genre: "Genre list", custom: "Ranking" };
const GENRES = ["RPG", "Action", "Adventure", "Shooter", "Strategy", "Horror", "Indie", "Sports", "Racing", "Simulation", "Mixed"];
const TIERS = ["S", "A", "B", "C", "D", "F"];
const TONE: Record<string, string> = { S: "#B3213B", A: "#C25A1F", B: "#A87B10", C: "#3F7D3A", D: "#2C5F8A", F: "#4A4A55" };
const NEUTRAL = "hsl(262 30% 24%)", SLOT = "techplay.lists.work", POP = 252, MOST = 500, COVER_MB = 5;

type It = { slug: string; name: string; cover: string; year?: string; tone?: string; note?: string; tier?: string | null };
/* id: null until TechPlay has it. draft: what TechPlay last heard, so a list that is out is updated in place */
type L = { id: number | null; path: string; name: string; about: string; kind: Kind; genre: string; tags: string[]; open: boolean; talk: boolean; draft: boolean; art: string | null; items: It[] };
const blank = (kind: Kind = "top10"): L => ({ id: null, path: "", name: "", about: "", kind, genre: "Mixed", tags: [], open: true, talk: true, draft: true, art: null, items: [] });
const isKind = (k: unknown): k is Kind => KINDS.some(([x]) => x === k);
const limitOf = (k: Kind) => KINDS.find(([x]) => x === k)![2];
/* The game a list leads with: its number one, or the first game of its highest tier */
const lead = (l: L) => (l.kind === "tier" ? TIERS.map((t) => l.items.find((x) => x.tier === t)).find(Boolean) ?? l.items[0] : l.items[0]);
const games = (items: any[]): It[] => items.filter((x) => x.game?.slug).map((x) => ({ slug: x.game.slug, name: x.game.name, cover: x.game.cover_url ?? "", year: String(x.game.released ?? "").slice(0, 4), note: x.note ?? "", tier: x.tier ?? null }));

/* A cover's colour, asked for once. The site reads the picture, a browser may not. */
const tones = new Map<string, Promise<string | null>>();
const toneOf = (u: string) => { let t = tones.get(u); if (!t) tones.set(u, (t = fetch(`/api/tone?u=${encodeURIComponent(u)}`).then((r) => (r.ok ? r.json() : null)).then((d) => d?.tone ?? null, () => null))); return t; };

/* One of your own lists, as TechPlay keeps it */
function Mine({ l, on, onOpen }: { l: any; on: boolean; onOpen: () => void }) {
  const covers = ((l.covers ?? []) as string[]).filter(Boolean), [field, setField] = useState(NEUTRAL), first = covers[0];
  useEffect(() => { let live = true; if (first) void toneOf(first).then((t) => { if (live && t) setField(t); }); return () => { live = false; }; }, [first]);
  const card: CardData = { name: l.name, kind: `${WORD[l.list_type as Kind] ?? "List"}, ${l.is_draft ? "draft" : l.is_public ? "published" : "private"}`, covers, cover: l.cover_image, field };
  return <ListCard l={card} on={on} onOpen={onOpen} />;
}
const Arrow = ({ up }: { up?: boolean }) => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={up ? "m4 10 4-4 4 4" : "m4 6 4 4 4-4"} /></svg>;
const Cover = ({ src }: { src: string }) => (src ? <img src={src} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" /> : <i className="mk__nocv" />);

export function Maker({ made }: { made: CardData[] }) {
  const { user, ready, account } = useSession(), member = ready && user === "member";
  const [list, setList] = useState<L>(() => blank()), [dirty, setDirty] = useState(false), [begun, setBegun] = useState(false), [busy, setBusy] = useState<"" | "save" | "draft" | "del" | "open">("");
  const [art, setArt] = useState<{ file: File; url: string } | null>(null), [bad, setBad] = useState<Record<string, string>>({});
  const [q, setQ] = useState(""), [hits, setHits] = useState<It[] | null>(null), [tag, setTag] = useState("");
  const [pop, setPop] = useState<{ slug: string; dx: number } | null>(null), [held, setHeld] = useState<string | null>(null), [sure, setSure] = useState(false), [amb, setAmb] = useState(NEUTRAL);
  const rev = useRef(0), leaving = useRef(0), wanted = useRef<number | null>(null), drag = useRef<string | null>(null), find = useRef<HTMLInputElement>(null), nameRef = useRef<HTMLInputElement>(null);

  const mine = useApi(member ? "/game-lists/mine" : null), yours = (mine.data?.data ?? []) as any[];
  const shelfOf = useApi(member && account ? `/users/${encodeURIComponent(account.username)}/collection?page_size=60&sort=hours` : null);
  /* what you played most first; a wish is not on the shelf yet */
  const seen = new Set<string>(), shelf: It[] = ((shelfOf.data?.data ?? []) as any[]).filter((x) => x.status !== "wishlist" && x.game?.slug && x.game.cover_url && !seen.has(x.game.slug) && seen.add(x.game.slug)).slice(0, 40).map((x) => ({ slug: x.game.slug, name: x.game.name, cover: x.game.cover_url, year: String(x.game.released ?? "").slice(0, 4) }));

  const n = list.items.length, limit = limitOf(list.kind), has = new Set(list.items.map((x) => x.slug)), top = lead(list);
  /* Every change to the list goes through here: it is what makes it unsaved */
  const change = (f: (l: L) => L) => { rev.current++; setDirty(true); setList(f); };
  const edit = (p: Partial<L>) => { setBad({}); change((l) => ({ ...l, ...p })); };

  /* What is not saved yet lives in this browser, so a closed tab or a sign-in does not lose it. A saved list lives on TechPlay. */
  useEffect(() => {
    const at = new URLSearchParams(location.search), make = at.get("make");
    wanted.current = Number(at.get("edit")) || null;
    let work: L | null = null;
    try { work = JSON.parse(store.get(SLOT) ?? "null"); } catch { /* not ours */ }
    if (work && isKind(work.kind) && Array.isArray(work.items) && (work.name || work.items.length)) { setList({ ...blank(), ...work }); setDirty(true); }
    else if (isKind(make)) setList(blank(make));
    setBegun(true);
  }, []);
  useEffect(() => { if (!begun) return; if (dirty && (list.name || n)) store.set(SLOT, JSON.stringify(list)); else store.del(SLOT); }, [begun, dirty, list, n]);
  useEffect(() => () => { if (art) URL.revokeObjectURL(art.url); }, [art]);

  /* The sheet wears the colour of the leading game's cover */
  useEffect(() => {
    if (!top?.cover) { setAmb(NEUTRAL); return; }
    let live = true;
    void toneOf(top.cover).then((t) => { if (live) setAmb(t ?? NEUTRAL); });
    return () => { live = false; };
  }, [top?.cover]);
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

  const remove = (slug: string) => change((l) => ({ ...l, items: l.items.filter((x) => x.slug !== slug) }));
  const add = (g: It) => {
    if (has.has(g.slug)) return remove(g.slug);
    if (n >= (limit ?? MOST)) return say(limit ? `A ${WORD[list.kind]} holds ${limit} games. Take one out, or pick a longer list.` : `A list holds ${MOST} games.`, "bad");
    change((l) => ({ ...l, items: [...l.items, { slug: g.slug, name: g.name, cover: g.cover, year: g.year, tier: null }] }));
  };
  const shift = (from: number, to: number) => { if (from < 0 || to < 0 || to >= n || from === to) return; change((l) => { const xs = [...l.items], [x] = xs.splice(from, 1); xs.splice(to, 0, x); return { ...l, items: xs }; }); };
  const note = (slug: string, v: string) => change((l) => ({ ...l, items: l.items.map((x) => (x.slug === slug ? { ...x, note: v } : x)) }));
  const setTier = (slug: string, t: string | null) => { const x = list.items.find((y) => y.slug === slug); if (!x || (x.tier ?? null) === t) return; change((l) => ({ ...l, items: [...l.items.filter((y) => y.slug !== slug), { ...x, tier: t }] })); };
  const setKind = (k: Kind) => { if (k === list.kind) return; const lim = limitOf(k); if (lim && n > lim) return say(`A ${WORD[k]} holds ${lim} games. This list has ${n}.`, "bad"); if (n || list.name || list.id) edit({ kind: k }); else setList((l) => ({ ...l, kind: k })); setPop(null); };
  const addTag = () => { const t = tag.trim().replace(/^#/, "").replace(/[,"]/g, "").slice(0, 24); setTag(""); if (t && list.tags.length < 5 && !list.tags.some((x) => x.toLowerCase() === t.toLowerCase())) edit({ tags: [...list.tags, t] }); };
  const pick = (f?: File) => {
    if (!f) return;
    if (!/^image\/(?:jpeg|png|webp)$/.test(f.type)) return say("A cover is a JPG, PNG or WebP picture.", "bad");
    if (f.size > COVER_MB * 1024 * 1024) return say(`A cover can be ${COVER_MB} MB at most.`, "bad");
    setArt({ file: f, url: URL.createObjectURL(f) }); edit({});
  };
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

  /* Leaving a list with changes on it takes a second press, because nothing keeps them */
  const leave = () => {
    if (!dirty || !(list.name.trim() || n) || Date.now() - leaving.current < 6000) return true;
    leaving.current = Date.now(); say("This list has changes that are not saved. Press again to leave them behind.", "bad"); return false;
  };
  const show = (l: L) => { rev.current++; leaving.current = 0; setList(l); setDirty(false); setArt(null); setBad({}); setPop(null); setSure(false); setQ(""); };
  const fresh = () => { if (busy || !leave()) return; show(blank(list.kind)); nameRef.current?.focus(); };
  const open = async (id: number) => {
    if (busy || id === list.id || !leave()) return;
    setBusy("open");
    try {
      const l = (await send(`/game-lists/${id}`)).data;
      show({ id: l.id, path: l.user?.username ? `/lists/${encodeURIComponent(l.user.username)}/${l.slug}` : "", name: l.name, about: l.description ?? "", kind: isKind(l.list_type) ? l.list_type : "custom", genre: l.category || "Mixed", tags: l.tags ?? [], open: !!l.is_public, talk: !!l.allow_comments, draft: !!l.is_draft, art: l.cover_image ?? null, items: games(l.items ?? []) });
      nameRef.current?.scrollIntoView({ block: "center" });
    } catch (e) { say(why(e), "bad"); }
    setBusy("");
  };
  /* /lists?edit=12, the way here from the list's own page */
  useEffect(() => { if (member && begun && wanted.current) { const id = wanted.current; wanted.current = null; if (id !== list.id) void open(id); } }, [member, begun]); // eslint-disable-line react-hooks/exhaustive-deps

  /* The words first, then the games in one piece, then the cover. A new list goes public last, so nobody meets it half made. */
  const keep = async (draft: boolean) => {
    if (busy) return;
    if (!list.name.trim()) { setBad({ name: "Give the list a name first." }); nameRef.current?.focus(); return; }
    if (!draft && !n) { say("Add at least one game before you publish.", "bad"); find.current?.focus(); return; }
    setBusy(draft ? "draft" : "save"); setBad({});
    const at = rev.current, out = !!list.id && !list.draft;
    let id = list.id;
    try {
      const body = { name: list.name.trim(), description: list.about.trim() || null, list_type: list.kind, tags: list.tags, is_public: list.open, allow_comments: list.talk, is_draft: draft || !out, ...(list.kind === "genre" ? { category: list.genre } : {}) };
      const r = (await send(id ? `/game-lists/${id}` : "/game-lists", { method: id ? "PUT" : "POST", body })).data;
      id = r.id as number;
      const path = account ? `/lists/${encodeURIComponent(account.username)}/${r.slug}` : "";
      setList((l) => ({ ...l, id, path, draft: !!r.is_draft }));
      const s = await send(`/game-lists/${id}/items`, { method: "PUT", body: { items: list.items.map((x) => ({ slug: x.slug, note: x.note?.trim() || null, tier: x.tier ?? null })) } });
      if (art || (!list.art && r.cover_image)) {
        const f = new FormData();
        if (art) f.append("cover_image", art.file); else f.append("remove_cover", "1");
        const c = await send(`/game-lists/${id}/cover`, { method: "POST", body: f });
        setArt(null); setList((l) => ({ ...l, art: c.data.cover_image ?? null }));
      }
      if (!draft && !out) { await send(`/game-lists/${id}`, { method: "PUT", body: { is_draft: false } }); setList((l) => ({ ...l, draft: false })); }
      /* typed while it was saving: still unsaved */
      if (rev.current === at) { setDirty(false); setList((l) => ({ ...l, items: games(s.data.items) })); }
      say(s.data.items.length < n ? s.message : draft ? "Draft saved." : list.open ? (out ? "List updated." : "List published.") : "Saved. Only you can see this list.");
    } catch (e) {
      const x = e instanceof ApiError ? e : null;
      if (x?.status === 404 && list.id) { setList((l) => ({ ...l, id: null, path: "", draft: true })); say("This list is no longer on TechPlay. Save it again to keep it as a new one.", "bad"); }
      else if (x?.of("name")) { setBad({ name: x.of("name")! }); nameRef.current?.focus(); }
      else if (x?.of("description")) setBad({ about: x.of("description")! });
      else say(why(e), "bad");
    }
    void refresh("/game-lists/mine"); setBusy("");
  };
  const del = async () => {
    if (busy || !list.id) return;
    if (!sure) { setSure(true); window.setTimeout(() => setSure(false), 3000); return; }
    setBusy("del");
    try { await send(`/game-lists/${list.id}`, { method: "DELETE" }); show(blank(list.kind)); say("List deleted."); void refresh("/game-lists/mine"); } catch (e) { say(why(e), "bad"); }
    setSure(false); setBusy("");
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
              <input ref={nameRef} className="mk__name" value={list.name} maxLength={80} placeholder="Name this list" aria-label="List name" autoComplete="off" aria-invalid={!!bad.name} aria-describedby={bad.name ? "mk-bad" : undefined} onChange={(e) => edit({ name: e.target.value })} />
              <p className="mk__count"><b>{n}</b>{limit ? ` / ${limit}` : n === 1 ? " game" : " games"}</p>
            </div>
            <textarea className="mk__about" rows={1} maxLength={500} placeholder="What is this list arguing for?" aria-label="Short description" value={list.about} onChange={(e) => edit({ about: e.target.value.replace(/\n/g, " ") })} />
            {(bad.name || bad.about) && <p className="mk__bad" id="mk-bad" role="alert">{bad.name ?? bad.about}</p>}
            <div className="mk__meta">
              {list.kind === "genre" && <label className="mk__sel"><span className="sr">Genre</span><select value={list.genre} onChange={(e) => edit({ genre: e.target.value })}>{(GENRES.includes(list.genre) ? GENRES : [list.genre, ...GENRES]).map((g) => <option key={g}>{g}</option>)}</select><Icon n="chev" /></label>}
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
                    {shelf.length ? <ul className="mk__shelf">{shelf.map((g) => <li key={g.slug}><button type="button" className="mk__sv" aria-pressed={has.has(g.slug)} aria-label={g.name} title={g.name} onClick={() => add(g)}><Cover src={g.cover} /></button></li>)}</ul>
                      : <p className="mk__none">{shelfOf.error ? "Your shelf did not load. The search above still finds every game." : shelfOf.loading ? "Getting your shelf." : "Nothing on your shelf yet. Search for a game above."}</p>}
                  </>
                ) : <p className="mk__none"><a href="/login">Sign in</a> and the games on your shelf show here.</p>}
              </div>
            </section>            <section className="mk__out" aria-label="Publish">
              <div className="mk__art">
                {(art || list.art) && <img src={art?.url ?? list.art!} alt="The cover of this list" />}
                <label className="btn">{art || list.art ? "Change the cover" : "Add a cover"}<input className="sr" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
                {(art || list.art) && <button type="button" onClick={() => { setArt(null); edit({ art: null }); }}>Remove</button>}
              </div>
              <div className="mk__sw">
                <button type="button" role="switch" aria-checked={list.open} onClick={() => edit({ open: !list.open })}><i aria-hidden="true" />Public list</button>
                <button type="button" role="switch" aria-checked={list.talk} onClick={() => edit({ talk: !list.talk })}><i aria-hidden="true" />Comments</button>
              </div>
              <div className="mk__go">
                {member ? <>
                  <button type="button" className="pill" disabled={!!busy} onClick={() => void keep(false)}>{busy === "save" ? "Saving" : list.id && !list.draft ? "Update list" : "Publish list"}<span className="disc" aria-hidden="true" /></button>
                  <button type="button" className="lnk" disabled={!!busy} onClick={() => void keep(true)}>{busy === "draft" ? "Saving" : list.id && !list.draft ? "Back to draft" : "Save draft"}</button>
                </> : <a className="pill" href="/login">Sign in to publish<span className="disc" aria-hidden="true" /></a>}
              </div>
              <p className="mk__fine">
                {dirty && (list.name.trim() || n > 0) ? (list.id ? "You have changes that are not saved." : `Not saved. This list is only in this browser until you ${member ? "save" : "sign in and save"} it.`)
                  : list.id ? <>Saved{list.draft ? " as a draft" : list.open ? "" : ", and only you can see it"}. {!list.draft && list.open && list.path && <a href={list.path}>Open the list</a>}</> : "Nothing is saved until you publish the list or save a draft."}
                {member && list.id && <> <button type="button" disabled={!!busy} onClick={() => void del()}>{sure ? "Press again to delete" : "Delete this list"}</button></>}
              </p>            </section>
          </div>
        </section>
      </div>

      {member && (yours.length > 0 || mine.error) && (
        <section className="mk__sec" id="yours" aria-labelledby="yours-h">
          <div className="wrap">
            <div className="mk__sh"><h2 id="yours-h">Your lists</h2><button type="button" className="btn" onClick={fresh}><Icon n="plus" />New list</button></div>
            {yours.length > 0 ? <div className="lcs">{yours.map((l) => <Mine key={l.id} l={l} on={l.id === list.id} onOpen={() => void open(l.id)} />)}</div> : <p className="mk__empty">Your lists did not load. <button type="button" className="lnk" onClick={() => void mine.reload()}>Try again</button></p>}
          </div>
        </section>
      )}
      <Made lists={made} />
    </div>
  );
}
