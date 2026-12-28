"use client";
import { SITE } from "@/lib/api";
import { firstName, nf, useOwner } from "./Frame";

const day = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const STAR = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z";

/* Five stars, filled to the score: an outline row with the filled row clipped over it */
function Stars({ v }: { v: number }) {
  const row = (cls: string) => <span className={cls}>{Array.from({ length: 5 }, (_, i) => <svg key={i} viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>)}</span>;
  return <span className="prv__stars" role="img" aria-label={`${v} out of 5`}>{row("is-off")}<span className="is-on" style={{ width: `${v / 5 * 100}%` }}>{row("")}</span></span>;
}

/* A member's scores with words, from the journal production already serves (rating, text, date and the game).
   Each card is the game as a disc, its name and the words, the score as the red disc with the stars under it, and a darker
   bar with the date and the way in; it opens the review's own page with its replies. The owner also sees the finished games still waiting for a verdict. */
export function Reviews({ p, journal }: { p: any; journal: any }) {
  const u = p.user.username, own = useOwner(u), name = firstName(p);
  const rv: any[] = [...(journal?.reviews ?? [])].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  const said = new Set(rv.map((r) => r.game?.slug)), done: any[] = journal?.completed_timeline ?? [];
  const waiting = done.filter((g) => !said.has(g.slug));
  const avg = rv.length ? rv.reduce((s, r) => s + Number(r.rating ?? 0), 0) / rv.length : 0, worded = rv.filter((r) => r.review?.trim()).length, last = rv[0];

  return (
    <div className="wrap sv__body pcl prv">
      <div className="pdk">
      <header className="pcl__head">
        <h1>{own ? "Reviews" : `${name}'s reviews`}</h1>
        <div className="pcl__do"><a className="btn sv__b pls__by" href="/reader-reviews">Reviews by players</a></div>
      </header>

      {(own || rv.length > 0) && <ul className="pcl__tiles prv__tiles">
        <li><small>Reviews</small><b>{nf(rv.length)}</b><em>{rv.length ? `${nf(worded)} with words` : own ? "Score a finished game to start" : "None yet"}</em></li>
        <li><small>Average score</small><b>{rv.length ? avg.toFixed(1) : "–"}<span>/5</span></b><span className="pcl__tb"><u style={{ width: `${Math.max(avg / 5 * 100, 1)}%` }} /></span><em>{rv.length ? (avg >= 4 ? "Generous with the stars" : avg >= 3 ? "Fair, middle of the road" : "A tough crowd of one") : "Nothing scored yet"}</em></li>
        <li><small>{own ? "Waiting for a verdict" : "Finished"}</small><b>{nf(own ? waiting.length : done.length)}</b><span className="pcl__tb"><u style={{ width: `${done.length ? Math.max((done.length - waiting.length) / done.length * 100, 1) : 1}%` }} /></span><em>{done.length ? `${nf(done.length - waiting.length)} of ${nf(done.length)} finished games reviewed` : "No finished games yet"}</em></li>
        {last ? (
          <li className="pcl__tl"><small>Latest</small>
            <a href={`/profile/${u}/review/${last.game.slug}`}>{last.game.cover_url ? <img src={last.game.cover_url} alt="" referrerPolicy="no-referrer" /> : <i />}<span><b>{last.game.name}</b><em>{day(last.created_at)}, {Number(last.rating).toFixed(1)}/5</em></span></a>
          </li>
        ) : <li><small>Latest</small><b>–</b><em>The newest review shows here</em></li>}
      </ul>}
      </div>

      <div className={`pcl__main${own && waiting.length ? "" : " is-wide"}`}>
        <div className="pcl__grid">
          {rv.length ? (
            <ul className="prv__l">{rv.map((r) => (
              <li key={r.id}>
                <a href={`/profile/${u}/review/${r.game.slug}`}>
                  <span className="prv__m">
                    <span className="pdc__d prv__d">{r.game.cover_url ? <img src={r.game.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="pdc__n" />}</span>
                    <strong>{r.game.name}</strong>
                    {r.review?.trim() ? <q>{r.review.trim()}</q> : <span className="prv__none">A score, no words.</span>}
                    <span className="prv__sc"><b>{Number(r.rating).toFixed(1)}</b><Stars v={Number(r.rating)} /></span>
                  </span>
                  <span className="prv__ft"><small>{day(r.created_at)}</small><span className="prv__go">Read and reply<i aria-hidden="true" /></span></span>
                </a>
              </li>
            ))}</ul>
          ) : (
            <section className="prv__empty">
              <h2>{own ? "Nothing written yet" : `${name} has not written one yet`}</h2>
              <p>{own ? "Score a game you finished and add a few words. It shows here, under the game, and in From readers on the Reviews page." : `When ${name} reviews a game, it shows here, and anyone can reply to it.`}</p>
              <p className="prv__ea">{own && <a className="btn sv__b" href="?tab=library">Open the collection</a>}<a className="sv__tx" href="/profile/raven/review/elden-ring?preview=sample">See a sample review</a></p>
            </section>
          )}
        </div>

        {own && waiting.length > 0 && (
          <aside className="pcl__side">
            <div className="prv__wait">
              <h2>Waiting for your verdict</h2>
              <p>You finished these and never said what you thought.</p>
              <ul>{waiting.slice(0, 6).map((g) => (
                <li key={g.slug}><a href={`${SITE}/games/${g.slug}#rate`}>{g.cover_url ? <img src={g.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i />}<span><strong>{g.name}</strong><small>{g.completed_at ? `Finished ${day(g.completed_at)}` : "Finished"}</small></span><em>Review</em></a></li>
              ))}</ul>
              {waiting.length > 6 && <a className="sv__tx" href="?tab=library&status=completed">{nf(waiting.length - 6)} more in the collection</a>}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
