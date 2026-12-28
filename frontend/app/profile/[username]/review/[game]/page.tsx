import "../../../../_story/story.css";
import "./review.css";
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { api, SITE } from "@/lib/api";
import { clean } from "@/lib/format";
import { gameReviews, sampleFor, SAY } from "@/lib/readers";
import { vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";

import seed from "@/lib/seed.json";
import { Thread } from "@/components/Thread";
import { Shell } from "../../../../studios/Shell";

type Props = { params: Promise<{ username: string; game: string }>; searchParams: Promise<{ preview?: string }> };

export async function generateMetadata({ params }: Props) {
  const { username, game } = await params;
  return { title: `${username} on ${game.replace(/-/g, " ")}: TechPlay` };
}

/* Production has no endpoint for one review: it lives on the game's paged list (GameRatingController::index, BACKEND-TODO 1.2) */
async function review(game: string, username: string) {
  const { items } = await gameReviews(game, 3);
  return items.find((x) => x.username.toLowerCase() === username.toLowerCase()) ?? null;
}
/* One reader's review, as a reading page in the site's language: the page stands on the colour of the game's cover, the review is
   a card on that colour (the cover framed, the score on the red disc, the words on a darker sheet) and the replies wear the
   article's comment card. */
export default async function ReviewPage({ params, searchParams }: Props) {
  const [{ username, game }, sp] = await Promise.all([params, searchParams]);
  const sample = sp.preview === "sample";
  const [b, real] = await Promise.all([api(`/games/${encodeURIComponent(game)}/bundle`, 3600), sample ? null : review(game, username)]);
  const g = b?.game;
  if (!g?.slug) notFound();
  const s = sample ? sampleFor(game) : undefined;
  const r = s ? { who: s.who, username: s.user, pic: s.pic, rating: s.rating, when: s.when, text: s.text } : real;
  if (!r) notFound();
  const name = clean(g.name), first = r.who.split(" ")[0], tone = ground(await vivid(g.cover_url ?? ""));
  return (
    <Shell>
      <main id="main" className="rvp" style={{ "--c": tone } as CSSProperties}>
        <div className="wrap rvp__in">
          {sample && <p className="rvp__sample">Sample: no reader has written a review yet, so this one and its replies are made up, to judge the page by. Nothing you post is sent.</p>}
          <article className="rvp__a" aria-labelledby="rvp-h">
            <header className="rvp__h">
              <a className="rvp__g" href={`${SITE}/games/${g.slug}`} aria-label={`${name}, the game's page`}>
                {g.cover_url ? <img src={g.cover_url} alt="" width={84} height={112} referrerPolicy="no-referrer" /> : <i aria-hidden="true" />}
              </a>
              <div className="rvp__n">
                <h1 id="rvp-h"><span className="sr">{r.who} on </span><a href={`${SITE}/games/${g.slug}`}>{name}</a></h1>
                <p className="rvp__by">
                  {r.pic ? <img src={r.pic} alt="" width={32} height={32} referrerPolicy="no-referrer" /> : <i aria-hidden="true">{r.who[0]}</i>}
                  {sample ? <b>{r.who}</b> : <a href={`/profile/${r.username}`}><b>{r.who}</b></a>}
                  <span>{r.when}</span>
                </p>
              </div>
              <p className="rvp__sc" aria-label={`${r.rating} out of 5, ${SAY[r.rating]}`}><b>{r.rating}</b><span><strong>{SAY[r.rating]}</strong><small>{r.rating} out of 5</small></span></p>
            </header>
            <div className="rvp__t">{r.text.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
            <p className="rvp__x">
              <a className="pill for-member" href={`#chat=${encodeURIComponent(first)}`}>Message {first}<span className="disc" aria-hidden="true" /></a>
              {!sample && <a className="lnk" href={`/profile/${r.username}?tab=library`}>See {first}&apos;s shelf</a>}
              <a className="lnk" href={`/reader-reviews?game=${g.slug}${sample ? "&preview=sample" : ""}`}>All reader reviews of {name}</a>
            </p>
          </article>
          <div className="sty rvp__cm">
            <Thread id="rvp-cm" title="Replies" from="review" items={s ? s.replies : []} me={{ name: "You", avatar: seed.avatar }} empty={`No replies yet. Agree, push back, or ask ${first} something.`} />
          </div>
        </div>
      </main>
    </Shell>
  );
}
