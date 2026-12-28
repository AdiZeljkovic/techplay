"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";

/* What a guest finds here: the member's own table (Deal.tsx, same classes), laid with real games of the day. The deck is the
   whole catalogue, the empty place is for the card you pick, and "Why" turns a card over to say what a match is made of.
   No match is claimed for a guest: the question mark is what an account answers.
   Drawn on the server first, so it is there for a search engine too; .for-guest hides it from a member before the first paint. */
export type Shown = { slug: string; name: string; cover: string; year: string; genre: string; tone: string };
type Props = { hand: Shown[]; weights: Record<string, number>; games: number };

/* the four parts of a match, in the advisor's own order; what each is worth comes from the advisor */
const PARTS: [string, string, string][] = [
  ["genre", "Genre", "The genres you play and finish"],
  ["peers", "Players", "What players like you own"],
  ["quality", "Quality", "How well players rate it"],
  ["era", "Era", "The years you like to play in"],
];
const STEPS: [string, string][] = [
  ["Bring your games", "Connect Steam, Xbox, PlayStation, Epic Games or GOG and your library fills itself. Or add games by hand."],
  ["Say what you feel like", "Action, story, something chill or something competitive, or a single genre. It can deal from your own backlog too."],
  ["Play one tonight", "The card you pick goes on your shelf as Playing. Nothing you like? Deal again."],
];

export function Pitch({ hand, weights, games }: Props) {
  /* the first card of the deck stands in the middle, as when a hand is dealt */
  const row = hand.length === 3 ? [hand[1], hand[0], hand[2]] : [];
  const [at, setAt] = useState(1), [why, setWhy] = useState<string | null>(null), list = useRef<HTMLOListElement>(null);

  /* on a narrow screen the hand is a row you swipe, and it starts on the middle card */
  useEffect(() => {
    const r = list.current, mid = r?.children[1] as HTMLElement | undefined;
    if (r && mid && r.scrollWidth > r.clientWidth) r.scrollLeft = mid.offsetLeft - (r.clientWidth - mid.clientWidth) / 2;
  }, []);

  /* one card at a time is turned over, and the focus goes with it */
  const turn = (slug: string, over: boolean) => {
    setWhy(over ? slug : null);
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-slug="${CSS.escape(slug)}"] ${over ? ".adv__back" : ".adv__front"} .adv__w`)?.focus({ preventScroll: true }));
  };
  useEffect(() => {
    if (!why) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) turn(why, false); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [why]);

  return (
    <div className="adv adp for-guest" style={row[at] && ({ "--amb": row[at].tone } as CSSProperties)}>
      <div className="wrap adv__bar">
        <h1>Three games for tonight, picked for you</h1>
        <p className="adp__lead">Tell TechPlay what you play. It learns what you finish and what you drop, and deals you three cards. Pick one and play.</p>
      </div>

      {row.length > 0 && (
        <div className="wrap adv__table">
          <div className="adv__deck">
            <span className="adv__pile" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((n) => <i key={n} style={{ "--n": n } as CSSProperties} />)}</span>
            <em>{games > 0 ? `${games.toLocaleString("en-US")} games` : "Every game"}</em>
          </div>
          <div className="adv__hand">
            <ol className="adv__row" ref={list}>
              {row.map((g, i) => {
                const turned = why === g.slug;
                return (
                  <li key={g.slug} data-slug={g.slug} className={`adv__c is-up is-set${i === at ? " is-on" : ""}${turned ? " is-turned" : ""}`} style={{ "--c": g.tone, "--i": i, "--off": i - 1 } as CSSProperties} onMouseMove={() => { if (at !== i) setAt(i); }} onFocus={() => setAt(i)}>
                    <div className="adv__f">
                      <div className="adv__back is-why" aria-hidden={!turned}>
                        <h3>What makes a match</h3>
                        <p className="adv__yn">A score out of 100</p>
                        <dl className="adv__ym">{PARTS.filter(([k]) => weights[k] > 0).map(([k, label, text]) => (
                          <div key={k}><dt>{label}</dt><dd><span className="sr">Up to {weights[k]} points. </span><i aria-hidden="true"><u style={{ width: `${weights[k]}%` }} /></i><em>{text}</em></dd></div>
                        ))}</dl>
                        <div className="adv__do">
                          <a className="pill adv__go" href="/register" tabIndex={turned ? 0 : -1}>See my match<span className="disc" aria-hidden="true" /></a>
                          <button type="button" className="adv__w" tabIndex={turned ? 0 : -1} aria-label={`Back to ${g.name}`} onClick={() => turn(g.slug, false)}>Back</button>
                        </div>
                      </div>
                      <article className="adv__front" aria-hidden={turned}>
                        <header className="adv__top"><p className="adv__m"><span aria-hidden="true"><b>?%</b> match</span><span className="sr">Your match shows once you sign in</span></p></header>
                        <div className="adv__pic"><img src={g.cover} alt="" referrerPolicy="no-referrer" /></div>
                        <div className="adv__t">
                          <h2 className="adv__n"><a href={`/games/${g.slug}`} tabIndex={turned ? -1 : 0}>{g.name}</a></h2>
                          <p className="adv__k">{[g.year, g.genre].filter(Boolean).join(" \u00B7 ")}</p>
                        </div>
                        <div className="adv__do">
                          <a className="pill adv__go" href="/register" tabIndex={turned ? -1 : 0}>See my match<span className="disc" aria-hidden="true" /></a>
                          <button type="button" className="adv__w" tabIndex={turned ? -1 : 0} aria-label={`Why ${g.name}`} onClick={() => turn(g.slug, true)}>Why</button>
                        </div>
                      </article>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
          <div className="adv__past is-0" aria-hidden="true"><span className="adv__pile" /><em>Your pick</em></div>
        </div>
      )}

      <div className="wrap adv__under">
        <p className="adv__sh">The account is free, and your first three cards come with it.</p>
        <a className="pill" href="/register">Make a free account<span className="disc" aria-hidden="true" /></a>
        <p className="adp__in">Already have one? <a href="/login">Sign in</a></p>
      </div>

      <section className="wrap" aria-labelledby="adp-how">
        <h2 id="adp-how" className="sr">How it works</h2>
        <ol className="adp__how">{STEPS.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </section>
    </div>
  );
}
