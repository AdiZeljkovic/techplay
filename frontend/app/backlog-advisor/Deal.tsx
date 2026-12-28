"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { SITE } from "@/lib/api";
import raw from "./pool.json";
import tones from "./tones.json";

type Game = { slug: string; name: string; cover: string; year: number | null; rating: number; genres: string[]; art?: string | null; card?: string | null; wide?: boolean; field?: string; status?: string };
export type Owned = Game & { status: string; hours: number };
type Part = { key: string; label: string; value: number; max: number; why: string };
type Pick = Game & { match: number; reasons: string[]; parts: Part[]; grade: string };
type Shelf = { games: Owned[]; backlog: number; playing: number; done: number; library: number };

const POOL = raw as Game[];
const TONES = tones as Record<string, string>;
const MOODS: [string, string, string[]][] = [
  ["any", "Any", []], ["action", "Action", ["Action", "Shooter", "Fighting", "Racing / Driving"]], ["story", "Story", ["Role-playing (RPG)", "Adventure", "Visual novel", "Graphic adventure"]],
  ["chill", "Chill", ["Simulation", "Puzzle", "Idle", "Educational"]], ["competitive", "Competitive", ["Sports", "Strategy / tactics", "Racing / Driving", "Fighting"]],
];
const GENRES = [...new Set(POOL.flatMap((g) => g.genres))].sort();
const WEIGHT: Record<string, number> = { completed: 3, played: 2, playing: 2, backlog: .5 };
const SAMPLE = ["the-witcher-3-wild-hunt", "hades", "stardew-valley", "portal-2", "disco-elysium"];

/* A card stands on the colour of its own cover: read ahead of time for the pool, on the server for a member's shelf */
const toneOf = (g: Game) => g.field ?? TONES[g.slug] ?? "hsl(262 42% 30%)";
/* A card is tall. Where the catalogue's cover is a wide store banner the pool carries the game's artwork instead ("card").
   Large artwork is cut to the frame. A small wide picture, met on a member's shelf, is shown whole instead of blown up. */
function Cover({ src }: { src: string }) {
  const [wide, setWide] = useState(false);
  const see = (im: HTMLImageElement | null) => { if (im && im.naturalWidth > im.naturalHeight * 1.15 && im.naturalHeight < 360) setWide(true); };
  return <div className={`adv__pic${wide ? " is-wide" : ""}`}><img src={src} alt="" ref={see} onLoad={(e) => see(e.currentTarget)} /></div>;
}
const still = () => document.documentElement.dataset.motion === "off" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* The portal's own weights: genre 42, quality 18, era 14. Its fourth part, players like you, needs the live advisor, so a preview scores out of 74. */
function taste(shelf: Game[], weigh: (g: Game) => number) {
  const genres: Record<string, number> = {}; let total = 0, years = 0, n = 0;
  for (const g of shelf) { const w = weigh(g); for (const x of g.genres) { genres[x] = (genres[x] ?? 0) + w; total += w; } if (g.year) { years += g.year * w; n += w; } }
  for (const k in genres) genres[k] /= total || 1;
  return { genres, year: n ? years / n : null, top: Object.entries(genres).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k) };
}
/* How much of your taste a game's genres cover. Scored against the best fit on offer, so a broad shelf still tells cards apart. */
const affinity = (g: Game, t: ReturnType<typeof taste>) => g.genres.reduce((s, x) => s + (t.genres[x] ?? 0), 0);
function score(g: Game, t: ReturnType<typeof taste>, best: number): Omit<Pick, "grade"> {
  const genre = Math.pow(Math.min(1, affinity(g, t) / (best || 1)), .9) * 42;
  const quality = Math.max(0, Math.min(1, (g.rating - 5) / 4.5)) * 18;
  const era = t.year && g.year ? Math.max(0, 1 - Math.abs(g.year - t.year) / 25) * 14 : 7;
  const shared = g.genres.filter((x) => t.top.includes(x)).slice(0, 2);
  /* each part of the match says its reason only where it earned one */
  const whyGenre = genre >= 42 * .45 ? (shared.length ? `Matches your taste for ${shared.join(" and ")}` : "Fits the genres you play most") : "";
  const whyQuality = quality >= 18 * .6 ? "Rated highly by players" : "", whyEra = era >= 14 * .7 ? "From the era your collection lives in" : "";
  return { ...g, match: Math.round((genre + quality + era) / 74 * 100), reasons: [whyGenre, whyQuality, whyEra].filter(Boolean), parts: [{ key: "genre", label: "Genre", value: Math.round(genre), max: 42, why: whyGenre }, { key: "quality", label: "Quality", value: Math.round(quality), max: 18, why: whyQuality }, { key: "era", label: "Era", value: Math.round(era), max: 14, why: whyEra }] };
}
/* The best card comes first, so every new deal is a real gamble */
const gradeOf = (i: number) => (i === 0 ? "Legendary" : i < 4 ? "Epic" : i < 8 ? "Rare" : "Common");

/* The portal's own backlog health, read from the public shelf counts */
function health(s: Shelf) {
  const rate = s.library ? s.done / s.library * 100 : 0, pressure = Math.min(1, s.backlog / Math.max(8, s.library * .6));
  const h = Math.round(Math.max(0, Math.min(100, rate * .7 + (1 - pressure) * 30)));
  return { h, note: h >= 70 ? "Looking good. You're making progress." : h >= 40 ? "Holding steady. Finish one before adding three." : "The pile is winning. Pick something short and clear it." };
}

export function Deal({ shelf }: { shelf: Shelf }) {
  const { user } = useSession(), member = user === "member";
  const [mood, setMood] = useState("any"), [genre, setGenre] = useState(""), [withBacklog, setWithBacklog] = useState(false), [withPlayed, setWithPlayed] = useState(false);
  const [deal, setDeal] = useState(0), [round, setRound] = useState(0), [at, setAt] = useState(1), [shown, setShown] = useState(false), [set, setSet] = useState(false), [why, setWhy] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null), [added, setAdded] = useState<Set<string>>(new Set()), [toast, setToast] = useState("");
  const timer = useRef(0), landed = useRef(false), row = useRef<HTMLOListElement>(null), panel = useRef<HTMLElement>(null), from = useRef<{ slug: string; box: DOMRect } | null>(null);

  const picks = useMemo<Pick[]>(() => {
    const mine: Game[] = member ? shelf.games : POOL.filter((g) => SAMPLE.includes(g.slug));
    const t = member ? taste(shelf.games, (g) => (WEIGHT[(g as Owned).status] ?? 1) + Math.log1p((g as Owned).hours) / 3) : taste(mine, () => 1);
    const has = new Set(mine.map((g) => g.slug)), wanted = genre ? [genre] : MOODS.find(([k]) => k === mood)?.[2] ?? [];
    const open = POOL.filter((g) => !has.has(g.slug));
    const own = member ? shelf.games.filter((g) => (withBacklog && g.status === "backlog") || (withPlayed && g.status !== "backlog")) : [];
    const best = Math.max(...open.map((g) => affinity(g, t)), ...own.map((g) => affinity(g, t)), 0);
    return [...open, ...own].filter((g) => g.cover && !(g.wide && !g.card) && (!wanted.length || g.genres.some((x) => wanted.includes(x)))).map((g) => score(g, t, best)).sort((a, b) => b.match - a.match || b.rating - a.rating).slice(0, 12).map((g, i) => ({ ...g, grade: gradeOf(i) }));
  }, [member, shelf, mood, genre, withBacklog, withPlayed]);

  const deals = Math.max(1, Math.ceil(picks.length / 3));
  const hand = useMemo(() => { const h = picks.slice(deal * 3, deal * 3 + 3); return h.length === 3 ? [h[1], h[0], h[2]] : h; }, [picks, deal]);
  const cur = hand[at] ?? hand[0], left = Math.max(0, picks.length - (deal + 1) * 3), used = deal * 3, pick = hand.find((g) => g.slug === chosen);

  /* A new hand lands face down, then the cards turn one after another. On a narrow screen the row starts on the best card.
     Once the hand has landed ("set") the back of each card stops being the deck's back and becomes its "why" side. */
  useEffect(() => {
    setWhy(null); setChosen(null); setAt(hand.length > 1 ? 1 : 0);
    const r = row.current, mid = r?.children[hand.length > 1 ? 1 : 0] as HTMLElement | undefined;
    if (r && mid && r.scrollWidth > r.clientWidth) r.scrollLeft = mid.offsetLeft - (r.clientWidth - mid.clientWidth) / 2;
    if (still()) { setShown(true); setSet(true); landed.current = true; return; }
    setShown(false); setSet(false); landed.current = false;
    /* the cards fly in from the deck, under the pointer that pressed it; the hand answers the pointer only once it has landed */
    const a = window.setTimeout(() => setShown(true), 620), b = window.setTimeout(() => setSet(true), 1900), c = window.setTimeout(() => { landed.current = true; }, 800);
    return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c); };
  }, [deal, round, mood, genre, withBacklog, withPlayed, member]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setDeal(0); }, [mood, genre, withBacklog, withPlayed, member]);

  const say = (t: string) => { setToast(t); clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(""), 2600); };
  const again = () => { setRound((r) => r + 1); setDeal((d) => (d + 1) % deals); };
  const cardOf = (slug: string) => row.current?.querySelector<HTMLElement>(`[data-slug="${CSS.escape(slug)}"]`) ?? null;
  const note = (slug: string) => { const el = cardOf(slug); if (el) from.current = { slug, box: el.getBoundingClientRect() }; };
  const choose = (g: Pick) => { note(g.slug); setChosen(g.slug); setWhy(null); };
  const back = () => { if (chosen) note(chosen); setChosen(null); };
  /* "Why" turns a card over, "Back" turns it face up again; one card at a time, and the focus goes with it */
  const turn = (g: Pick, over: boolean) => {
    setSet(true); setWhy(over ? g.slug : null);
    requestAnimationFrame(() => cardOf(g.slug)?.querySelector<HTMLElement>(over ? ".adv__back .adv__w" : ".adv__front .adv__w")?.focus({ preventScroll: true }));
  };
  const add = (g: Pick) => {
    if (!member) { window.open(`${SITE}/login`, "_blank", "noopener"); return; }
    setAdded((s) => new Set(s).add(g.slug)); say(`${g.name} is on your backlog. Nothing is sent in this preview.`);
  };

  /* The picked card glides from its place in the hand to its place beside the verdict, and back */
  useLayoutEffect(() => {
    const f = from.current; from.current = null;
    if (!f) return;
    const el = cardOf(f.slug);
    if (!el) return;
    if (chosen) panel.current?.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true });
    else el.querySelector<HTMLElement>(".adv__go")?.focus({ preventScroll: true });
    if (still() || window.innerWidth < 1100) return;
    const to = el.getBoundingClientRect(), dx = f.box.left - to.left, dy = f.box.top - to.top;
    if (Math.abs(dx) + Math.abs(dy) < 2) return;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], { duration: 460, easing: "cubic-bezier(.22,1,.36,1)" });
  }, [chosen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!chosen && !why) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (chosen) back(); else { const g = hand.find((x) => x.slug === why); if (g) turn(g, false); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [chosen, why]); // eslint-disable-line react-hooks/exhaustive-deps

  const hp = member ? health(shelf) : null, front = pick ?? cur;
  /* the last hand you passed, its best card on top */
  const passed = used ? [picks[used - 2], picks[used - 1], picks[used - 3]].filter(Boolean) : [];
  const var_ = (o: Record<string, string | number>) => o as CSSProperties;

  return (
    <div className={`adv${chosen ? " is-pick" : ""}`} style={var_({ "--amb": front ? toneOf(front) : "hsl(262 42% 30%)" })}>
      <div className="wrap adv__bar">
        <h1>What to play next</h1>
        <div className="adv__flt">
          <div className="adv__moods" role="group" aria-label="Mood">
            {MOODS.map(([k, l]) => <button key={k} type="button" className="adv__ch" aria-pressed={!genre && mood === k} onClick={() => { setGenre(""); setMood(k); }}>{l}</button>)}
          </div>
          <label className={`adv__sel${genre ? " is-on" : ""}`}>
            <span className="sr">Genre</span>
            <select value={genre} onChange={(e) => setGenre(e.target.value)}><option value="">Any genre</option>{GENRES.map((g) => <option key={g}>{g}</option>)}</select>
            <Icon n="chev" />
          </label>
        </div>
      </div>

      <div className="wrap adv__table">
        <button type="button" className="adv__deck" onClick={again} disabled={!hand.length} aria-label={left ? `Deal again. ${left} cards left in the deck` : "Reshuffle and deal again"}>
          <span className="adv__pile" aria-hidden="true">{Array.from({ length: Math.min(6, Math.ceil(left / 2)) }, (_, i) => <i key={i} style={var_({ "--n": i })} />)}</span>
          <em>{left ? `${left} left` : "Reshuffle"}</em>
        </button>

        <div className="adv__hand">
          {hand.length ? (
            <ol className="adv__row" ref={row} key={`${round}.${deal}.${mood}.${genre}.${withBacklog}.${withPlayed}.${member}`}>
              {hand.map((g, i) => {
                const turned = why === g.slug, mine = g.slug === chosen, face = shown && !turned ? 0 : -1, rear = turned ? 0 : -1;
                return (
                  <li key={g.slug} data-slug={g.slug} data-g={g.grade} className={`adv__c${i === at ? " is-on" : ""}${shown ? " is-up" : ""}${set ? " is-set" : ""}${turned ? " is-turned" : ""}${mine ? " is-mine" : chosen ? " is-gone" : ""}`} style={var_({ "--c": toneOf(g), "--i": i, "--off": i - (hand.length - 1) / 2 })} onMouseMove={() => { if (!chosen && landed.current && at !== i) setAt(i); }} onFocus={() => { if (!chosen) setAt(i); }}>
                    <div className="adv__f">
                      <div className={`adv__back${set ? " is-why" : ""}`} aria-hidden={!turned}>
                        {!set ? <img src="/brand/mark.png" alt="" /> : (
                          <>
                            <h3>Why this card</h3>
                            <p className="adv__yn">{g.name}</p>
                            <dl className="adv__ym">{g.parts.map((p) => <div key={p.key}><dt>{p.label}</dt><dd><span className="sr">{p.value} of {p.max}. </span><i aria-hidden="true"><u style={{ width: `${Math.round(p.value / p.max * 100)}%` }} /></i>{p.why && <em>{p.why}</em>}</dd></div>)}</dl>
                            <p className="adv__yl">{g.reasons.length ? "" : "A wildcard for this shelf. "}The live tool also weighs players like you.</p>
                            <div className="adv__do">
                              {!chosen && <button type="button" className="pill adv__go" tabIndex={rear} onClick={() => choose(g)}>Play this tonight<span className="disc" aria-hidden="true" /></button>}
                              <button type="button" className="adv__w" tabIndex={rear} aria-label={`Back to ${g.name}`} onClick={() => turn(g, false)}>Back</button>
                            </div>
                          </>
                        )}
                      </div>
                      <article className="adv__front" aria-hidden={!shown || turned}>
                        <header className="adv__top">
                          <p className="adv__gr">{g.grade}</p>
                          <p className="adv__m"><b>{g.match}%</b> match</p>
                        </header>
                        <Cover src={g.card ?? g.cover} />
                        <div className="adv__t">
                          <h2 className="adv__n"><a href={`/games/${g.slug}`} tabIndex={face}>{g.name}</a></h2>
                          <p className="adv__k">{[g.year, g.genres[0]].filter(Boolean).join(" \u00B7 ")}</p>
                        </div>
                        {!chosen && (
                          <div className="adv__do">
                            <button type="button" className="pill adv__go" tabIndex={face} onClick={() => choose(g)}>Play this tonight<span className="disc" aria-hidden="true" /></button>
                            <button type="button" className="adv__w" tabIndex={face} aria-label={`Why ${g.name}`} onClick={() => turn(g, true)}>Why</button>
                          </div>
                        )}
                      </article>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : <p className="adv__0">Nothing fits that on this shelf. Try another mood.</p>}

          {pick && (
            <section className="adv__tn" ref={panel} aria-live="polite">
              <h2><span>Tonight you play</span>{pick.name}</h2>
              <ul>{(pick.reasons.length ? pick.reasons : ["A wildcard for this shelf"]).map((r) => <li key={r}>{r}</li>)}</ul>
              <div className="adv__tv">
                {pick.status ? <a className="pill" href={`/games/${pick.slug}`}>Open the game<span className="disc" aria-hidden="true" /></a>
                  : added.has(pick.slug) ? <button type="button" className="pill adv__done" disabled>On your backlog</button>
                    : <button type="button" className="pill" onClick={() => add(pick)}>{member ? "Add to backlog" : "Sign in to add"}<span className="disc is-plus" aria-hidden="true" /></button>}
                {!pick.status && <a className="lnk" href={`/games/${pick.slug}`}>Open the game</a>}
                <button type="button" className="adv__bk" onClick={back}>Back to the hand</button>
              </div>
            </section>
          )}
        </div>

        <div className={`adv__past${used ? "" : " is-0"}`} aria-hidden="true">
          <span className="adv__pile" key={`${round}.${used}`}>{passed.map((g, i) => <i key={g.slug} style={var_({ "--n": i, "--c": toneOf(g) })}><img src={g.card ?? g.cover} alt="" /></i>)}</span>
          <em>Passed</em>
        </div>
      </div>

      <div className="wrap adv__under">
        <div className="adv__sh">
          {hp ? <><p className="adv__hp"><b>Shelf health {hp.h}</b><i aria-hidden="true"><u style={{ width: `${hp.h}%` }} /></i></p><p>{hp.note} {shelf.backlog} to play, {shelf.playing} playing, {shelf.done} finished.</p></>
            : <p>Sample shelf. <a href={`${SITE}/login`}>Sign in</a> and it reads yours.</p>}
        </div>
        <button type="button" className="pill adv__again" onClick={again} disabled={!hand.length}>Deal again<span className="disc" aria-hidden="true" /></button>
        <div className="adv__src" role="group" aria-label="Also deal from your shelf">
          {member && <>
            <span>Also deal from</span>
            <button type="button" className="adv__ch" aria-pressed={withBacklog} onClick={() => setWithBacklog((x) => !x)}>My backlog</button>
            <button type="button" className="adv__ch" aria-pressed={withPlayed} onClick={() => setWithPlayed((x) => !x)}>Played</button>
          </>}
        </div>
      </div>
      {toast && <p className="adv__toast" role="status">{toast}</p>}
    </div>
  );
}
