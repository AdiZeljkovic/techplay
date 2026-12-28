import type { CSSProperties } from "react";

/* What a guest finds here: what the tool is and why it is worth an account. The tool itself opens for a member (Deal.tsx).
   The cards are real games of the day, but no match is claimed for them: the question mark is what an account answers.
   Drawn on the server, so it is there for a search engine too; .for-guest hides it from a member before the first paint. */
export type Shown = { slug: string; name: string; cover: string; year: string; genre: string; tone: string };
type Props = { hand: Shown[]; weights: Record<string, number>; games: number };

const STEPS: [string, string][] = [
  ["Bring your games", "Connect Steam, Xbox, PlayStation, Epic Games or GOG and your library fills itself. Or add games by hand."],
  ["Say what you feel like", "Action, story, something chill or something competitive, or a single genre. It can deal from your own backlog too."],
  ["Play one tonight", "The card you pick goes on your shelf as Playing. Nothing you like? Deal again."],
];
/* the four parts of a match, in the advisor's own order; what each is worth comes from the advisor */
const PARTS: [string, string, string][] = [
  ["genre", "Genre", "The genres you play and finish. The ones you keep dropping count against a game."],
  ["peers", "Players", "What people with a shelf like yours also own."],
  ["quality", "Quality", "How well players rate it."],
  ["era", "Era", "How close it is to the years you like to play in."],
];

const Join = ({ also = true }: { also?: boolean }) => (
  <div className="adp__go">
    <a className="pill" href="/register">Make a free account<span className="disc" aria-hidden="true" /></a>
    {also && <a className="lnk" href="/login">Sign in</a>}
  </div>
);

export function Pitch({ hand, weights, games }: Props) {
  /* the first card of the deck stands in the middle, as when a hand is dealt */
  const row = hand.length === 3 ? [hand[1], hand[0], hand[2]] : [];
  return (
    <div className="adp for-guest" style={hand[0] && ({ "--amb": hand[0].tone } as CSSProperties)}>
      <section className={`wrap adp__top${row.length ? "" : " is-bare"}`}>
        <div className="adp__say">
          <p className="adp__tool">What to play next</p>
          <h1>Three games for tonight, picked for you</h1>
          <p className="adp__lead">Tell TechPlay what you play. It learns what you finish and what you drop, goes through {games > 0 ? `${games.toLocaleString("en-US")} games` : "the whole catalogue"} and deals you three cards. Pick one and play.</p>
          <Join />
        </div>
        {row.length > 0 && (
          <div className="adp__hand">
            <i className="adp__bk" aria-hidden="true" /><i className="adp__bk" aria-hidden="true" />
            <ul>
              {row.map((g, i) => (
                <li className="adp__card" key={g.slug} style={{ "--c": g.tone, "--off": i - 1, "--i": i } as CSSProperties}>
                  <p className="adp__m"><span aria-hidden="true"><b>?%</b> match</span><span className="sr">Your match shows once you sign in</span></p>
                  <span className="adp__pic"><img src={g.cover} alt="" referrerPolicy="no-referrer" /></span>
                  <b className="adp__n">{g.name}</b>
                  <small>{[g.year, g.genre].filter(Boolean).join(" \u00B7 ")}</small>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="wrap adp__how" aria-labelledby="adp-how">
        <h2 id="adp-how">From your library to tonight&rsquo;s game</h2>
        <ol>{STEPS.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </section>
      <section className="wrap adp__why" aria-labelledby="adp-why">
        <header>
          <h2 id="adp-why">Every match shows its working</h2>
          <p>A match is a score out of 100. Turn a card over and you see where its points came from.</p>
        </header>
        <dl>
          {PARTS.filter(([k]) => weights[k] > 0).map(([k, label, text]) => (
            <div key={k} style={{ "--w": weights[k] } as CSSProperties}>
              <dt>{label}</dt>
              <dd><b>{weights[k]}<span className="sr"> points of 100</span></b><p>{text}</p></dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="wrap">
        <div className="adp__end">
          <div><h2>See what it deals you</h2><p>The account is free. Bring your library or add a few games by hand, and the first three cards are yours.</p></div>
          <Join also={false} />
        </div>
      </section>
    </div>
  );
}
