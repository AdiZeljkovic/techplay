import "../app/_shared/readers.css";
import { SAY, type Card } from "@/lib/readers";

/* One reader review as a link to its own page. "row" under a game or on a profile, "mini" in a sidebar. */
export function ReaderCard({ c, mini, showGame = true }: { c: Card; mini?: boolean; showGame?: boolean }) {
  const face = c.pic ? <img className="rc__av" src={c.pic} alt="" width={32} height={32} loading="lazy" referrerPolicy="no-referrer" /> : <i className="rc__av" aria-hidden="true">{c.who[0]}</i>;
  const score = <span className="rc__sc" aria-label={`${c.rating} out of 10, ${SAY[c.rating]}`}><b>{c.rating}</b>/10 <em>{SAY[c.rating]}</em></span>;
  if (mini) return (
    <a className="rc rc--mini" href={c.href}>
      {c.game?.cover ? <img className="rc__cv" src={c.game.cover} alt="" width={44} height={58} loading="lazy" referrerPolicy="no-referrer" /> : <i className="rc__cv" />}
      <span><b>{c.game?.name}</b><small>{c.who} · {c.rating}/10 {SAY[c.rating]}</small><span className="rc__q">{c.text.split("\n")[0]}</span></span>
    </a>
  );
  return (
    <a className="rc" href={c.href}>
      {showGame && c.game && <span className="rc__g">{c.game.cover && <img src={c.game.cover} alt="" width={36} height={48} loading="lazy" referrerPolicy="no-referrer" />}<b>{c.game.name}</b></span>}
      <span className="rc__h">{face}<b>{c.who}</b><small>{c.when}</small>{score}</span>
      <span className="rc__t">{c.text.split(/\n{2,}/)[0]}</span>
      <span className="rc__f"><span className="rc__go">Read and reply</span>{c.replies != null && c.replies > 0 && <small>{c.replies} {c.replies === 1 ? "reply" : "replies"}</small>}</span>
    </a>
  );
}
