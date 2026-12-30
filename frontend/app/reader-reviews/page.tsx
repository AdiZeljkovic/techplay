import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { clean } from "@/lib/format";
import { record } from "@/lib/game";
import { recentReviews, reviewPage } from "@/lib/readers";
import { generatePageMetadata } from "@/lib/seo";
import { ReaderCard } from "@/components/ReaderCard";
import { Ld, trail } from "@/components/Ld";
import { ORIGIN } from "@/lib/api";
import { Shell } from "../studios/Shell";
import { DisplayAd } from "@/components/ads/AdSense";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const ask = async ({ searchParams }: Props) => { const sp = await searchParams, one = (k: string) => [sp[k]].flat()[0]?.trim() ?? ""; return { slug: one("game"), page: Math.max(1, Math.min(500, parseInt(one("page"), 10) || 1)) }; };

/* One game's reviews stand on their own pages and on the game's as well, so only the site-wide list is for an index, and of it the first page */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, page } = await ask(props);
  const base = await generatePageMetadata("/reader-reviews", { title: "Reader Reviews", description: "The newest game reviews written by TechPlay members, with a score out of ten for every game." });
  if (!slug) return page > 1 ? { ...base, robots: { index: false, follow: true } } : base;
  const name = clean((await record(slug))?.game?.name);
  return { ...base, title: name ? `Reader reviews of ${name}` : "Reader reviews", robots: { index: false, follow: true } };
}

/* Every reader review of one game, or the newest from the whole site */
export default async function ReaderReviews(props: Props) {
  const { slug, page } = await ask(props);
  const [b, r] = await Promise.all([slug ? record(slug) : null, slug ? reviewPage(slug, page) : recentReviews(page)]);
  if (!r || (slug && !b)) notFound();
  const g = b?.game, name = g ? clean(g.name) : "", items = r.items;
  const to = (n: number) => { const q = new URLSearchParams({ ...(slug ? { game: slug } : {}), ...(n > 1 ? { page: String(n) } : {}) }).toString(); return `/reader-reviews${q ? `?${q}` : ""}`; };
  return (
    <Shell>
      <Ld of={trail(ORIGIN, ["Game Reviews", "/reviews"], g ? [`Reader reviews of ${name}`, `/reader-reviews?game=${g.slug}`] : ["Reader Reviews", "/reader-reviews"])} />
      <main id="main" className="rdp"><div className="wrap rdp__in">
        <p className="rdp__up"><a href="/reviews">Reviews</a>{g && <> · <a href={`/games/${g.slug}`}>{name}</a></>}</p>
        <header className="rdp__h">
          {g?.cover_url && <img src={g.cover_url} alt="" width={72} height={96} referrerPolicy="no-referrer" />}
          <div>
            <h1>{g ? <>Reader reviews of {name}</> : "Reader Reviews"}</h1>
            <p>{g ? "What members who played it say, in their own words. Open one to reply." : "The newest reviews members wrote, on every game. Open one to reply, or find the game and write your own."}</p>
          </div>
        </header>
        <div className="rcs rdp__l">
          {items.map((c) => <ReaderCard key={c.href} c={c} showGame={!slug} />)}
          {items.length === 0 && page === 1 && <div className="rcs__cta"><div><h3>{g ? <>Be the first to review {name}</> : "No reader reviews yet"}</h3><p>{g ? "Score it and say why in a few words. Your review gets its own page, and other players can reply to it." : "Find a game you finished, score it and say why. The newest reviews from every game land here."}</p></div><a className="pill" href={g ? `/games/${g.slug}#rate` : "/games"}>{g ? "Write a review" : "Find a game"}<span className="disc" aria-hidden="true" /></a></div>}
        </div>
        {(page > 1 || page < r.last) && <nav className="rdp__pg" aria-label="Pages">{page > 1 && <a className="btn" href={to(page - 1)}>Newer reviews</a>}{page < r.last && <a className="btn" href={to(page + 1)}>Older reviews</a>}</nav>}
      </div><aside className="wrap ad adb adb--end" aria-label="Advertisement"><DisplayAd /></aside></main>
    </Shell>
  );
}
