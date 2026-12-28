"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useSession } from "@/components/Session";
import { Icon } from "@/components/ui";
import { useApi, why as sentence } from "@/lib/client";
import { clean } from "@/lib/format";
import { statusOf } from "../games/Shelf";

/* What the advisor answers (GameRecommendationService): twelve games scored against the member's own shelf, each with the four
   parts of its match and the reasons that earned a place, and how the shelf stands. */
type Part = { key: string; label: string; value: number; max: number };
type Got = {
  summary: { backlog: number; library: number; completed: number; health: number; health_note: string };
  genres: string[];
  recommendations: { slug: string; name: string; cover_url: string; released: string | null; genres: string[]; match_score: number; reasons: string[]; breakdown: Part[] }[];
};
type Pick = { slug: string; name: string; cover: string; year: string; genres: string[]; match: number; reasons: string[]; parts: (Part & { why: string })[]; rest: string[]; grade: string };

const MOODS: [string, string][] = [["any", "Any"], ["action", "Action"], ["story", "Story"], ["chill", "Chill"], ["competitive", "Competitive"]];
const NAME: Record<string, string> = { genre: "Genre", peers: "Players", quality: "Quality", era: "Era" };
/* the advisor sends its reasons as one list; on the card each stands under the part it speaks for */
const WHY: Record<string, RegExp> = { genre: /^(Matches your taste|Fits the genres)/, peers: /with your taste owns? it$/, quality: /^Rated highly/, era: /^From the era/ };
/* The best card comes first, so every new deal is a real gamble */
const gradeOf = (i: number) => (i === 0 ? "Legendary" : i < 4 ? "Epic" : i < 8 ? "Rare" : "Common");
const NONE: Pick[] = [];

/* A card is tall. Large artwork is cut to the frame; a small wide picture, as some stores give, is shown whole instead of blown up. */
function Cover({ src }: { src: string }) {
  const [wide, setWide] = useState(false);
  const see = (im: HTMLImageElement | null) => { if (im && im.naturalWidth > im.naturalHeight * 1.15 && im.naturalHeight < 360) setWide(true); };
  return <div className={`adv__pic${wide ? " is-wide" : ""}`}><img src={src} alt="" referrerPolicy="no-referrer" ref={see} onLoad={(e) => see(e.currentTarget)} /></div>;
}
const still = () => document.documentElement.dataset.motion === "off" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/* A card stands on the colour of its own cover, which the server reads (/api/tone) */
const read = new Map<string, string>();
const DULL = "hsl(262 42% 30%)";

export function Deal() {
  const { user, ready, lib, shelve } = useSession(), member = user === "member";
  const [mood, setMood] = useState("any"), [genre, setGenre] = useState(""), [withBacklog, setWithBacklog] = useState(false), [withPlayed, setWithPlayed] = useState(false);
  const [deal, setDeal] = useState(0), [round, setRound] = useState(0), [at, setAt] = useState(1), [shown, setShown] = useState(false), [set, setSet] = useState(false), [why, setWhy] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string | null>(null), [busy, setBusy] = useState(false), [tones, setTones] = useState<Record<string, string>>({});
  const landed = useRef(false), row = useRef<HTMLOListElement>(null), panel = useRef<HTMLElement>(null), from = useRef<{ slug: string; box: DOMRect } | null>(null);

  const ask = useMemo(() => { const q = new URLSearchParams(); if (genre) q.append("genres[]", genre); else if (mood !== "any") q.set("mood", mood); q.set("exclude_backlog", withBacklog ? "0" : "1"); q.set("exclude_played", withPlayed ? "0" : "1"); return `/backlog/recommendations?${q}`; }, [mood, genre, withBacklog, withPlayed]);
  const { data, error, loading, reload } = useApi<{ data: Got }>(ready && member ? ask : null, { fresh: 6e5 });
  const got = data?.data;
  /* the genres and the shelf stay on screen while another mood is asked for */
  const [kept, setKept] = useState<Got | null>(null);
  useEffect(() => { if (got) setKept(got); }, [got]);
  const seen = member ? got ?? kept : null, genres = seen?.genres ?? [], shelf = seen?.summary;

  const picks = useMemo<Pick[]>(() => got?.recommendations?.length ? got.recommendations.map((g, i) => {
    const parts = g.breakdown.map((p) => ({ ...p, label: NAME[p.key] ?? p.label, why: g.reasons.find((r) => WHY[p.key]?.test(r)) ?? "" }));
    return { slug: g.slug, name: clean(g.name), cover: g.cover_url, year: g.released ? g.released.slice(0, 4) : "", genres: g.genres, match: g.match_score, reasons: g.reasons, parts, rest: g.reasons.filter((r) => !parts.some((p) => p.why === r)), grade: gradeOf(i) };
  }) : NONE, [got]);
  const toneOf = (g: Pick) => tones[g.slug] ?? DULL;
  useEffect(() => {
    let live = true;
    for (const g of picks) {
      const hit = read.get(g.slug);
      if (hit) { setTones((t) => (t[g.slug] ? t : { ...t, [g.slug]: hit })); continue; }
      /* a cover whose colour cannot be read leaves the card on the plain one */
      fetch(`/api/tone?u=${encodeURIComponent(g.cover)}`).then((r) => (r.ok ? r.json() : null)).then((r) => { if (!r?.tone) return; read.set(g.slug, r.tone); if (live) setTones((t) => ({ ...t, [g.slug]: r.tone })); }).catch(() => {});
    }
    return () => { live = false; };
  }, [picks]);

  const deals = Math.max(1, Math.ceil(picks.length / 3));
  const hand = useMemo(() => { const h = picks.slice(deal * 3, deal * 3 + 3); return h.length === 3 ? [h[1], h[0], h[2]] : h; }, [picks, deal]);
  const cur = hand[at] ?? hand[0], left = Math.max(0, picks.length - (deal + 1) * 3), used = deal * 3, pick = hand.find((g) => g.slug === chosen);
  const dealt = got ? ask : "";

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
  }, [deal, round, dealt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setDeal(0); }, [ask, member]);

  const again = () => { setRound((r) => r + 1); setDeal((d) => (d + 1) % deals); };
  const cardOf = (slug: string) => row.current?.querySelector<HTMLElement>(`[data-slug="${CSS.escape(slug)}"]`) ?? null;
  const note = (slug: string) => { const el = cardOf(slug); if (el) from.current = { slug, box: el.getBoundingClientRect() }; };
  const back = () => { if (chosen) note(chosen); setChosen(null); };
  /* "Play this tonight" puts the game on the shelf as Playing; one already finished goes on as Replaying, which keeps the day it
     was finished. If the server says no the card goes back into the hand, and the session says why. */
  const done = (slug: string) => lib[slug] === "completed" || lib[slug] === "played" || lib[slug] === "replaying";
  const choose = async (g: Pick) => {
    if (busy) return;
    note(g.slug); setChosen(g.slug); setWhy(null);
    if (lib[g.slug] === "playing" || lib[g.slug] === "replaying") return;
    setBusy(true);
    const ok = await shelve(g.slug, { status: done(g.slug) ? "replaying" : "playing" }, g.name);
    setBusy(false);
    if (!ok) { note(g.slug); setChosen(null); }
  };
  const later = async (g: Pick) => { setBusy(true); await shelve(g.slug, { status: "backlog" }, g.name); setBusy(false); };
  /* "Why" turns a card over, "Back" turns it face up again; one card at a time, and the focus goes with it */
  const turn = (g: Pick, over: boolean) => {
    setSet(true); setWhy(over ? g.slug : null);
    requestAnimationFrame(() => cardOf(g.slug)?.querySelector<HTMLElement>(over ? ".adv__back .adv__w" : ".adv__front .adv__w")?.focus({ preventScroll: true }));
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
  }, [chosen]);

  useEffect(() => {
    if (!chosen && !why) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (chosen) back(); else { const g = hand.find((x) => x.slug === why); if (g) turn(g, false); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [chosen, why]); // eslint-disable-line react-hooks/exhaustive-deps

  const front = pick ?? cur, playing = Object.values(lib).filter((s) => s === "playing" || s === "replaying").length, now = pick ? statusOf(lib[pick.slug]) : undefined;
  /* the last hand you passed, its best card on top */
  const passed = used ? [picks[used - 2], picks[used - 1], picks[used - 3]].filter(Boolean) : [];
  const var_ = (o: Record<string, string | number>) => o as CSSProperties;
  const guest = ready && !member, pile = guest ? 6 : Math.min(6, Math.ceil(left / 2));

  return (
    <div className={`adv${chosen ? " is-pick" : ""}`} style={var_({ "--amb": front ? toneOf(front) : DULL })}>
      <div className="wrap adv__bar">
        <h1>What to play next</h1>
        {!guest && <div className="adv__flt">
          <div className="adv__moods" role="group" aria-label="Mood">
            {MOODS.map(([k, l]) => <button key={k} type="button" className="adv__ch" aria-pressed={!genre && mood === k} onClick={() => { setGenre(""); setMood(k); }}>{l}</button>)}
          </div>
          <label className={`adv__sel${genre ? " is-on" : ""}`}>
            <span className="sr">Genre</span>
            <select value={genre} onChange={(e) => setGenre(e.target.value)}><option value="">Any genre</option>{genres.map((g) => <option key={g}>{g}</option>)}</select>
            <Icon n="chev" />
          </label>
        </div>}
      </div>

      <div className="wrap adv__table">
        <button type="button" className="adv__deck" onClick={again} disabled={!hand.length || busy} aria-label={guest ? "Your deck" : left ? `Deal again. ${left} cards left in the deck` : "Reshuffle and deal again"}>
          <span className="adv__pile" aria-hidden="true">{Array.from({ length: pile }, (_, i) => <i key={i} style={var_({ "--n": i })} />)}</span>
          <em>{guest ? "Your deck" : left ? `${left} left` : "Reshuffle"}</em>
        </button>

        <div className="adv__hand">
          {guest ? (
            <section className="adv__tn">
              <h2><span>Sign in and it deals</span>from your own shelf</h2>
              <ul><li>Every card is scored against the genres you play and finish</li><li>Players with a shelf like yours, the rating and the era weigh in too</li><li>Pick one and it goes on your shelf as Playing</li></ul>
              <div className="adv__tv"><a className="pill" href="/login">Sign in<span className="disc" aria-hidden="true" /></a><a className="lnk" href="/register">Make a free account</a></div>
            </section>
          ) : hand.length ? (
            <ol className="adv__row" ref={row} key={`${round}.${deal}.${dealt}`}>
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
                            {(g.rest.length > 0 || g.reasons.length === 0) && <p className="adv__yl">{g.rest.length ? `${g.rest.join(". ")}.` : "A wildcard for this shelf."}</p>}
                            <div className="adv__do">
                              {!chosen && <button type="button" className="pill adv__go" tabIndex={rear} disabled={busy} onClick={() => choose(g)}>Play this tonight<span className="disc" aria-hidden="true" /></button>}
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
                        <Cover src={g.cover} />
                        <div className="adv__t">
                          <h2 className="adv__n"><a href={`/games/${g.slug}`} tabIndex={face}>{g.name}</a></h2>
                          <p className="adv__k">{[g.year, g.genres[0]].filter(Boolean).join(" \u00B7 ")}</p>
                        </div>
                        {!chosen && (
                          <div className="adv__do">
                            <button type="button" className="pill adv__go" tabIndex={face} disabled={busy} onClick={() => choose(g)}>Play this tonight<span className="disc" aria-hidden="true" /></button>
                            <button type="button" className="adv__w" tabIndex={face} aria-label={`Why ${g.name}`} onClick={() => turn(g, true)}>Why</button>
                          </div>
                        )}
                      </article>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : error && !got ? <p className="adv__0" role="alert">{sentence(error)} <button className="lnk" type="button" onClick={() => void reload()}>Try again</button></p>
            : !ready || loading ? <p className="adv__0" role="status">Reading your shelf</p>
            : <p className="adv__0">Nothing fits that on this shelf. Try another mood.</p>}

          {pick && (
            <section className="adv__tn" ref={panel} aria-live="polite">
              <h2><span>Tonight you play</span>{pick.name}</h2>
              <ul>{now && <li>{busy ? "Saving it to your shelf" : `On your shelf as ${now[1]}`}</li>}{(pick.reasons.length ? pick.reasons : ["A wildcard for this shelf"]).map((r) => <li key={r}>{r}</li>)}</ul>
              <div className="adv__tv">
                <a className="pill" href={`/games/${pick.slug}`}>Open the game<span className="disc" aria-hidden="true" /></a>
                {now?.[0] === "playing" && <button type="button" className="lnk" disabled={busy} onClick={() => later(pick)}>Move it to my backlog</button>}
                <button type="button" className="adv__bk" onClick={back}>Back to the hand</button>
              </div>
            </section>
          )}
        </div>

        <div className={`adv__past${used ? "" : " is-0"}`} aria-hidden="true">
          <span className="adv__pile" key={`${round}.${used}`}>{passed.map((g, i) => <i key={g.slug} style={var_({ "--n": i, "--c": toneOf(g) })}><img src={g.cover} alt="" referrerPolicy="no-referrer" /></i>)}</span>
          <em>Passed</em>
        </div>
      </div>

      {!guest && <div className="wrap adv__under">
        <div className="adv__sh">
          {shelf && (shelf.library > 0 ? <><p className="adv__hp"><b>Shelf health {shelf.health}</b><i aria-hidden="true"><u style={{ width: `${shelf.health}%` }} /></i></p><p>{shelf.health_note} {shelf.backlog} to play, {playing} playing, {shelf.completed} finished.</p></>
            : <p>Your shelf is empty, so these are simply well rated. <a href="/games">Add a few games</a> and the cards follow your taste.</p>)}
        </div>
        <button type="button" className="pill adv__again" onClick={again} disabled={!hand.length || busy}>Deal again<span className="disc" aria-hidden="true" /></button>
        <div className="adv__src" role="group" aria-label="Also deal from your shelf">
          <span>Also deal from</span>
          <button type="button" className="adv__ch" aria-pressed={withBacklog} onClick={() => setWithBacklog((x) => !x)}>My backlog</button>
          <button type="button" className="adv__ch" aria-pressed={withPlayed} onClick={() => setWithPlayed((x) => !x)}>Played</button>
        </div>
      </div>}
    </div>
  );
}
