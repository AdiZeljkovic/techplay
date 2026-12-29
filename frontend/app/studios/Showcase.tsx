"use client";
import { shot } from "@/lib/shot";
import { useState, type CSSProperties, type ReactNode } from "react";

/* The top of a studio's page, the game page's "Izlog" piece for piece: the band in a colour, on it the name with its plate,
   the frame with the studio's games beside it, and the low card with a box standing on it. A game beside the frame is
   chosen with a press: the frame shows it next to the studio's mark, the card shows its box and its name, and the band, the
   mark's field and the card take the colour of its picture, as the front page's hero takes its story's. The name, the facts
   and the bar are the studio's and stay as they are. */
export type Shown = { slug: string; name: string; art: string; pos?: string; cover?: string; shape: "" | "odd" | "wide"; year?: string; plats: string[]; field: string };

export function Showcase({ studio, logo, games, thumbs, known, field, title, facts, bar }: { studio: string; logo?: string; games: Shown[]; thumbs: number; known: boolean; field: string; title: ReactNode; facts?: ReactNode; bar?: ReactNode }) {
  const [at, setAt] = useState(0);
  const g: Shown | undefined = games[at];
  const c = g?.field ?? field;
  const tone = { "--c": c, "--amb": c } as CSSProperties;
  const mark = <span className="stp">{logo ? <img src={logo} alt="" referrerPolicy="no-referrer" /> : <b aria-hidden="true">{studio.slice(0, 2)}</b>}</span>;
  return (
    <div className="gyband" style={tone}>
      <header className="wrap gya">
        {title}
        <div className={`gya__show n${thumbs}`}>
          <figure className="syh__stage gmf__stage">
            <div className={`stf__w${g ? "" : " is-bare"}`}>
              <span className="stf__l">{mark}</span>
              {g && <a className="stf__b" href={`/games/${g.slug}`} aria-label={g.name}><img key={g.art} src={g.art} alt="" style={{ objectPosition: g.pos }} fetchPriority={at === 0 ? "high" : undefined} referrerPolicy="no-referrer" /></a>}
            </div>
          </figure>
          {thumbs > 0 && (
            <div className="gmfb__th" role="group" aria-label={`Games by ${studio}`}>
              {games.slice(0, thumbs).map((x, i) => (
                <button key={x.slug} type="button" aria-pressed={at === i} aria-label={x.name} title={x.name} onClick={() => setAt(i)}>
                  <img src={shot(x.art, 384)} alt="" loading="lazy" style={{ objectPosition: x.pos }} referrerPolicy="no-referrer" />
                </button>
              ))}
            </div>
          )}
        </div>
        <section className="gysh stf__card" aria-label={`${studio} at a glance`}>
          <div className={`gysh__top${g ? (g.cover ? "" : " no-box") : " is-plain"}`}>
            {g?.cover && <a key={g.cover} className={`gmf__cov${g.shape === "odd" ? " is-odd" : ""}${g.shape === "wide" ? " is-wide" : ""}`} href={`/games/${g.slug}`} aria-label={g.name}><img src={g.cover} alt="" referrerPolicy="no-referrer" /></a>}
            {g && (
              <div className="gmf__bx gysh__when" aria-live="polite">
                <small>{at === 0 && known ? "Known for" : "Developer of"}</small>
                <b><a href={`/games/${g.slug}`}>{g.name}</a></b>
                {(g.year || g.plats.length > 0) && <span className="gmf__pl">{g.year && <i>{g.year}</i>}{g.plats.map((p) => <i key={p}>{p}</i>)}</span>}
              </div>
            )}
            {facts}
            {g && <div className="gysh__go"><div className="gmf__go"><a className="pill" href={`/games/${g.slug}`}>Game page<span className="disc" aria-hidden="true" /></a></div></div>}
          </div>
          {bar}
        </section>
      </header>
    </div>
  );
}
