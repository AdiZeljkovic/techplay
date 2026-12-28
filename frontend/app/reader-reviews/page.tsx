import { api, SITE } from "@/lib/api";
import { clean } from "@/lib/format";
import { gameReviews, sampleCards } from "@/lib/readers";
import { ReaderCard } from "@/components/ReaderCard";
import { Shell } from "../studios/Shell";

type Props = { searchParams: Promise<{ game?: string; preview?: string }> };
export const metadata = { title: "Reader reviews: TechPlay" };

/* Every reader review of one game, or the newest from the whole site.
   A game's reviews are real (GameRatingController::index). The site-wide list has no endpoint yet (BACKEND-TODO 5.1),
   so it shows the sample to a member preview, or with ?preview=sample, and says so. */
export default async function ReaderReviews({ searchParams }: Props) {
  const sp = await searchParams, slug = sp.game?.trim(), forced = sp.preview === "sample";
  const [b, real, samples] = await Promise.all([slug ? api(`/games/${encodeURIComponent(slug)}/bundle`, 3600) : null, slug ? gameReviews(slug, 5) : null, sampleCards()]);
  const g = b?.game, name = g ? clean(g.name) : "";
  const pool = slug ? samples.filter((c) => c.game?.slug === slug) : samples;
  const items = real?.items ?? [];
  const sample = items.length === 0 && pool.length > 0;
  return (
    <Shell>
      <main id="main" className="rdp"><div className="wrap rdp__in">
        <p className="rdp__up"><a href={`${SITE}/reviews`}>Reviews</a>{g && <> · <a href={`${SITE}/games/${g.slug}`}>{name}</a></>}</p>
        <header className="rdp__h">
          {g?.cover_url && <img src={g.cover_url} alt="" width={72} height={96} referrerPolicy="no-referrer" />}
          <div>
            <h1>{g ? <>Reader reviews of {name}</> : "From readers"}</h1>
            <p>{g ? "What members who played it say, in their own words. Open one to reply." : "The newest reviews members wrote, on every game. Open one to reply, or find the game and write your own."}</p>
          </div>
        </header>
        <div className="rcs rdp__l">
          {items.map((c) => <ReaderCard key={c.href} c={c} showGame={!slug} />)}
          {sample && <div className={`rcs${forced ? "" : " for-member"}`}><p className="rcs__s">Sample: {g ? `nobody has reviewed ${name} in words yet` : "the site-wide list is not wired up yet"}, so these are made up, to show how it reads.</p>{pool.map((c) => <ReaderCard key={c.href} c={c} showGame={!slug} />)}</div>}
          {items.length === 0 && !(sample && forced) && <div className={`rcs__cta${sample ? " for-guest" : ""}`}><span className="rcs__ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.6.5-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /><path d="M8.5 8.5h7M8.5 11.5h4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></span><div><h3>{g ? <>Be the first to review {name}</> : "No reader reviews yet"}</h3><p>{g ? "Score it and say why in a few words. Your review gets its own page, and other players can reply to it." : "Find a game you finished, score it and say why. The newest reviews from every game land here."}</p></div><a className="pill" href={g ? `${SITE}/games/${g.slug}#rate` : `${SITE}/games`}>{g ? "Write a review" : "Find a game"}<span className="disc" aria-hidden="true" /></a></div>}
        </div>
      </div></main>
    </Shell>
  );
}
