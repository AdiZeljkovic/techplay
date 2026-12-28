"use client";
import { ReaderCard } from "@/components/ReaderCard";
import { useSession } from "@/components/Session";
import type { Card, Review } from "@/lib/readers";
import type { Seed } from "./Shelf";
import { useMine } from "./Verdict";

/* What players wrote, on the darker bar under the hours and the score. The list comes with the page, which is the same for
   everyone and may be some minutes old; the member's own review is put in front of it the moment it is published, and a
   review they changed or took away is never shown in its old words. */
export function Readers({ g, reviews, total }: { g: Seed; reviews: Review[]; total: number }) {
  const { user, account } = useSession(), { mine, loading, error } = useMine(g.slug);
  const me = user === "member" ? account?.username : undefined, known = !!me && !loading && !error;
  const own: Card | null = known && mine && mine.text && !mine.draft
    ? { href: `/profile/${encodeURIComponent(me)}/review/${g.slug}`, who: account?.display_name || account?.name || me, pic: account?.avatar_url, rating: mine.n, when: "Your review", text: mine.text } : null;
  const rest = known ? reviews.filter((x) => x.username.toLowerCase() !== me.toLowerCase()) : reviews;
  const list = [...(own ? [own] : []), ...rest].slice(0, 3);
  return (
    <div className={`gyq__bar${list.length ? "" : " is-none"}`} id="readers" role="group" aria-labelledby="gy-rd">
      <div className="gyq__bh"><h3 id="gy-rd">Player reviews</h3>{total > 3 && <a className="btn" href={`/reader-reviews?game=${g.slug}`}>All reader reviews</a>}</div>
      {list.length > 0 ? <div className={`gyq__l n${list.length}`}>{list.map((c) => <ReaderCard key={c.href} showGame={false} c={c} />)}</div>
        : <p className="gyq__0">Nobody has reviewed {g.name} in words yet. Score it and say why in a few words: your review gets its own page, and other players can reply to it.</p>}
    </div>
  );
}