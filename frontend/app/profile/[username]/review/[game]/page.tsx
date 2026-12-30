import "../../../../_story/story.css";
import "./review.css";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { api, need, ORIGIN, SITE } from "@/lib/api";
import { ago, clean } from "@/lib/format";
import { vivid } from "@/lib/game";
import { noteOf } from "@/lib/notes";
import { ground } from "@/lib/premiere";
import { asset } from "@/lib/profile";
import { ROBOTS_INDEX, ROBOTS_NOINDEX } from "@/lib/seo";
import { Thread, type On } from "@/components/Thread";
import { Shell } from "../../../../studios/Shell";
import { Write } from "./Write";
import { DisplayAd } from "@/components/ads/AdSense";

type Props = { params: Promise<{ username: string; game: string }> };
const SAY = ["", "Terrible", "Bad", "OK", "Good", "Excellent"];

const read = async ({ params }: Props) => { const { username, game } = await params; return (await need<any>(`/users/${encodeURIComponent(username)}/ratings/${encodeURIComponent(game)}`, 300))?.data ?? null; };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const r = await read(props).catch(() => null);
  if (!r) return { title: "Review", robots: ROBOTS_NOINDEX };
  /* a bare score is a page with no text: fine to open, nothing to search for */
  const name = clean(r.game.name), text = clean(r.review ?? ""), at = `${ORIGIN}/profile/${encodeURIComponent(r.user.username)}/review/${r.game.slug}`, title = `${r.user.name} on ${name}`;
  const description = text ? (text.length > 155 ? `${text.slice(0, 152).trimEnd()}...` : text) : `${r.user.name} gave ${name} ${r.rating} out of 10.`;
  return { title, description, robots: text ? ROBOTS_INDEX : ROBOTS_NOINDEX, alternates: { canonical: at }, openGraph: { type: "article", url: at, title, description, ...(r.game.cover_url ? { images: [{ url: r.game.cover_url }] } : {}) } };
}

/* One reader's review, as a reading page in the site's language: the page stands on the colour of the game's cover, the review is
   a card on that colour (the cover framed, the score on the red disc, the words on a darker sheet) and the replies wear the
   article's comment card. */
export default async function ReviewPage(props: Props) {
  const r = await read(props);
  if (!r) notFound();
  const g = r.game, who = clean(r.user.name), first = who.split(" ")[0], name = clean(g.name), pic = asset(r.user.avatar_url), says = String(r.review ?? "").split(/\s*\n\s*/).map(clean).filter(Boolean), text = says.join("\n\n"), at = `${ORIGIN}/profile/${encodeURIComponent(r.user.username)}`;
  const [tone, said] = await Promise.all([vivid(g.cover_url ?? "").then(ground), api<any>(`/comments/rating/${r.id}`, 60)]);
  const ld = { "@context": "https://schema.org", "@type": "Review", url: `${at}/review/${g.slug}`, reviewBody: text, datePublished: r.created_at, author: { "@type": "Person", name: who, url: at }, itemReviewed: { "@type": "VideoGame", name, url: `${ORIGIN}/games/${g.slug}`, ...(g.cover_url ? { image: g.cover_url } : {}) }, reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 10, worstRating: 1 } };
  return (
    <Shell>
      {text && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      <main id="main" className="rvp" style={{ "--c": tone } as CSSProperties}>
        <div className="wrap rvp__in">
          <article className="rvp__a" aria-labelledby="rvp-h">
            <header className="rvp__h">
              <a className="rvp__g" href={`${SITE}/games/${g.slug}`} aria-label={`${name}, the game's page`}>
                {g.cover_url ? <img src={g.cover_url} alt="" width={84} height={112} referrerPolicy="no-referrer" /> : <i aria-hidden="true" />}
              </a>
              <div className="rvp__n">
                <h1 id="rvp-h"><span className="sr">{who} on </span><a href={`${SITE}/games/${g.slug}`}>{name}</a></h1>
                <p className="rvp__by">
                  {pic ? <img src={pic} alt="" width={32} height={32} referrerPolicy="no-referrer" /> : <i aria-hidden="true">{who[0]}</i>}
                  <a href={`/profile/${r.user.username}`}><b>{who}</b></a>
                  <span>{ago(r.created_at)}</span>
                </p>
              </div>
              <p className="rvp__sc" aria-label={`${r.rating} out of 10, ${SAY[r.rating]}`}><b>{r.rating}</b><span><strong>{SAY[r.rating]}</strong><small>{r.rating} out of 10</small></span></p>
            </header>
            <div className="rvp__t">{text ? says.map((p, i) => <p key={i}>{p}</p>) : <p>A score, no words.</p>}</div>
            <p className="rvp__x">
              <Write to={r.user.username} name={first} />
              <a className="lnk" href={`/profile/${r.user.username}?tab=library`}>See {first}&apos;s shelf</a>
              <a className="lnk" href={`/reader-reviews?game=${g.slug}`}>All reader reviews of {name}</a>
            </p>
          </article>
          {text && <aside className="ad adb" aria-label="Advertisement"><DisplayAd slim /></aside>}
          <div className="sty rvp__cm">
            <Thread id="rvp-cm" title="Replies" from="review" items={((said?.data ?? []) as any[]).map(noteOf)} on={{ type: "rating", id: r.id } as unknown as On} empty={`No replies yet. Agree, push back, or ask ${first} something.`} />
          </div>
        </div>
      </main>
    </Shell>
  );
}
