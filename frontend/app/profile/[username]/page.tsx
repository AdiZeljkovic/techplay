import "../../_shared/base.css";
import "./profile.css";
import "./front-v.css";
import "./inner-v.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asset, getAchievements, getGoals, getJournal, getProfile, getRatings, getShelf, getSteam } from "@/lib/profile";
import { Shell } from "../../studios/Shell";
import { Me } from "./Me";
import { Profile } from "./Profile";
import { artOf } from "./art";
import { ORIGIN } from "@/lib/api";
import { vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";
import { ROBOTS_INDEX, ROBOTS_NOINDEX } from "@/lib/seo";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string; status?: string }> };
const LEGACY: Record<string, string> = { collection: "library", journal: "library", menu: "overview", quests: "progression", trophies: "achievements" };
const SCREENS = new Set(["overview", "library", "achievements", "progression", "timeline", "reviews", "taste"]);
const SHELVES = new Set(["playing", "played", "backlog", "completed", "wishlist", "favorites", "upcoming"]);
const nf = (n: number) => n.toLocaleString("en-GB");

/* What a search result says about a player: their own numbers, each only when there is one. The same sentence for everybody is the
   shape of a page with no content. */
function describe(name: string, p: any) {
  const games = p.stats?.games_count ?? 0, hours = p.player_card?.hours ?? 0, ach = p.stats?.achievements_count ?? 0, span = p.player_card?.span;
  const parts = [games > 0 ? `${nf(games)} ${games === 1 ? "game" : "games"}` : "", hours > 0 ? `${nf(hours)} hours played` : "", ach > 0 ? `${nf(ach)} achievements` : ""].filter(Boolean);
  return parts.length ? `${name} on TechPlay: ${parts.join(", ")}${span ? `, playing since ${span.from}` : ""}.` : `${name}'s gaming profile on TechPlay: collection, achievements and activity.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  if (username.toLowerCase() === "me") return { title: "Your profile", robots: ROBOTS_NOINDEX };
  /* A name nobody has taken is an endless place to crawl, and a friends-only profile is a locked door: neither belongs in a search
     result, and a locked one gives a crawler its name and no numbers. */
  const p = await getProfile(username).catch(() => null), hidden = !p?.user || p.can_view === false;
  const u = p?.user?.username ?? username, name = p?.user?.display_name || u, description = hidden ? `${name} on TechPlay` : describe(name, p);
  const at = `${ORIGIN}/profile/${encodeURIComponent(u)}`, image = `${ORIGIN}/og/profile?username=${encodeURIComponent(u)}`;
  return {
    title: `${name}'s Profile`, description, robots: hidden ? ROBOTS_NOINDEX : ROBOTS_INDEX, alternates: { canonical: at },
    openGraph: { type: "profile", url: at, title: `${name} on TechPlay`, description, images: [{ url: image, width: 1200, height: 630, alt: `${name}'s TechPlay profile` }] },
    twitter: { card: "summary_large_image", title: `${name} on TechPlay`, description, images: [image] },
  };
}

/* The server draws what a stranger may see, the same for everyone. Whose session it is, and what that opens, is Profile's business
   in the browser. */
export default async function Page({ params, searchParams }: Props) {
  const [{ username }, sp] = await Promise.all([params, searchParams]);
  if (username.toLowerCase() === "me") return <Shell><Me /></Shell>;
  const p = await getProfile(username);
  if (!p?.user) notFound();
  const u = p.user.username, raw = sp.tab ?? "overview", tab = LEGACY[raw] ?? raw, start = SCREENS.has(tab) ? tab : "overview", status = SHELVES.has(sp.status ?? "") ? sp.status! : "all";
  const face = vivid(asset(p.user.avatar_url) ?? "").then(ground);
  if (p.can_view === false) return <Shell><Profile pub={p} face={await face} start={start} status={status} art={{}} seed={{}} /></Shell>;
  const playing: any[] = Array.isArray(p.playing_now) ? p.playing_now : [];
  const [tone, art, first, recent, top, goals, journal, ratings, ach, steam] = await Promise.all([face, artOf(playing.map((g) => g.slug)), getShelf(u, { status: status === "upcoming" ? "all" : status }), getShelf(u, { sort: "added", size: 10 }), getShelf(u, { sort: "hours", size: 12 }), getGoals(u), getJournal(u), getRatings(u), getAchievements(u), getSteam(u)]);
  const at = `${ORIGIN}/profile/${encodeURIComponent(u)}`, pic = asset(p.user.avatar_url);
  const ld = { "@context": "https://schema.org", "@type": "ProfilePage", url: at, dateCreated: p.user.created_at, mainEntity: { "@type": "Person", name: p.user.display_name || u, alternateName: u, url: at, ...(pic ? { image: pic } : {}) } };
  return (
    <Shell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <Profile pub={p} face={tone} start={start} status={status} art={art} seed={{ first, recent, top, goals, journal, ratings, ach, steam }} />
    </Shell>
  );
}
