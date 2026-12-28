"use client";
import { useState } from "react";

/* The front page's Reviews ("Pečat", chosen 2026-12-22). One review stands large on a field of its picture's colour: the picture
   framed beside the words, the score on the seam between them. The other reviews wait under it as picture cards. Pointing at a
   card (or reaching it with Tab) shows that review in the large card; a click opens it. On a phone the large card stays on the
   best review and the cards are plain links. The part scores stand with the best review only, as one quiet line.
   The five reviews, their scores and every word are the portal's own, best score first. */
export type Rv = { title: string; game: string; url: string; art: { src: string }; score: number; word: string; tone: string; excerpt: string; author: string; avatar?: string; label: string; ratings: [string, number][]; field: string };

export function Reviews({ items }: { items: Rv[] }) {
  const [at, setAt] = useState(0);
  const r = items[at] ?? items[0];
  if (!r) return null;
  const show = (k: number) => { if (!matchMedia("(max-width: 760px)").matches) setAt(k); };
  return (
    <div className="rvf">
      <div className="rvf__big" style={{ ["--c" as string]: r.field }}>
        <div className="rvf__art">
          <a className="rvf__pic" href={r.url} tabIndex={-1} aria-hidden="true"><img key={r.url} src={r.art.src} alt="" loading="lazy" /></a>
          <span className={`rvf__badge sc ${r.tone}`} key={`b${r.url}`} aria-hidden="true"><b>{r.score.toFixed(1)}</b></span>
        </div>
        <div className="rvf__say" key={r.url}>
          <p className="rvf__word">{r.word}<span className="sr">, {r.score.toFixed(1)} out of 10</span></p>
          <h3><a href={r.url}>{r.game}</a></h3>
          {r.excerpt && <p className="rvf__dek">{r.excerpt}</p>}
          <div className="rvf__by">
            <a className="pill" href={r.url}>Read the review<span className="disc" aria-hidden="true" /></a>
            <span className="rvf__a">{r.avatar && <img src={r.avatar} alt="" width={32} height={32} loading="lazy" />}<span>{r.author}<small>{r.label}</small></span></span>
          </div>
        </div>
      </div>
      <ol className="rvf__row">
        {items.map((x, k) => (
          <li key={x.url} className={x === r ? "is-on" : undefined}>
            <a href={x.url} aria-current={x === r ? "true" : undefined} onMouseEnter={() => show(k)} onFocus={() => show(k)}>
              <span className="rvf__p"><img src={x.art.src} alt="" loading="lazy" /></span>
              <span className="rvf__x"><i className={`sc ${x.tone}`}><b>{x.score.toFixed(1)}</b></i><span><b>{x.game}</b><small>{x.word}</small></span></span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
