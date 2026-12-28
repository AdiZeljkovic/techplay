import { api } from "@/lib/api";
import { ago, clean } from "@/lib/format";
import type { Note } from "@/components/Thread";

/* Reader reviews: a score out of five with words, written by a member about a game (GameRatingController).
   Production lists them per game only. The site-wide latest and a member's own reviews need endpoints (BACKEND-TODO 5),
   so until then the member preview shows the Social Hub's invented cast, labelled as a sample. */
export const SAY = ["", "Terrible", "Bad", "OK", "Good", "Excellent"];
export type Card = { href: string; game?: { slug: string; name: string; cover?: string }; who: string; pic?: string | null; rating: number; when: string; text: string; replies?: number };

const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/* The game's reviews with words, newest pages first, the way the game page asks for them */
export async function gameReviews(slug: string, pages = 1) {
  const out: (Card & { username: string })[] = [];
  let total = 0;
  for (let page = 1; page <= pages; page++) {
    const r = await api(`/games/${encodeURIComponent(slug)}/ratings?page=${page}`, 300);
    total = Number(r?.reviews?.total ?? total);
    for (const x of arr(r?.reviews?.data)) {
      const u = String(x.user?.username ?? "");
      if (!u || !x.review) continue;
      out.push({ href: `/profile/${u}/review/${slug}`, username: u, who: clean(x.user?.name || u), pic: x.user?.avatar_url ?? null, rating: Number(x.rating ?? 0), when: ago(x.created_at), text: clean(x.review) });
    }
    if (!r?.reviews?.next_page_url) break;
  }
  return { items: out, total };
}

type Sample = { game: string; who: string; user: string; pic: string; rating: number; when: string; text: string; replies: Note[] };
export const SAMPLES: Sample[] = [
  {
    game: "elden-ring", who: "Raven", user: "raven", pic: "/social/raven.webp", rating: 5, when: "3 days ago",
    text: "I bounced off it twice before it clicked. What changed was treating Margit as a wall to walk around, not through. The game lets you leave, and leaving is the lesson.\n\nTorrent makes the open field feel quick, and every cave rewards a detour. The bosses late on ask too much in places, but I never stopped wanting to see what was over the next ridge.\n\nIf you are on the fence: give it ten hours, explore before you push, and do not be too proud for spirit ashes.",
    replies: [
      { id: "e1", who: "Mira", avatar: "/social/mira.webp", when: "2 days ago", score: 6, text: "The Margit part is so true. I died to him four times, went east instead, and came back two levels of flasks later." },
      { id: "e2", who: "Kilo", avatar: "/social/kilo.webp", when: "2 days ago", score: 2, text: "Solo or ashes for the first big fight? Asking for a friend who is me.", replies: [{ id: "e3", who: "Raven", avatar: "/social/raven.webp", when: "2 days ago", score: 4, text: "Solo the first time, ashes after the second death. No shame in it." }] },
      { id: "e4", who: "Echo", avatar: "/social/echo.webp", when: "Yesterday", score: 3, spoiler: true, text: "Wait until you find the lift down to Siofra River. Best moment in the game for me." },
    ],
  },
  {
    game: "hollow-knight", who: "Mira", user: "mira", pic: "/social/mira.webp", rating: 5, when: "1 week ago",
    text: "Hallownest is the best map I have ever got lost in. You buy the map from a cartographer humming in the dark, and it only fills in when you rest on a bench, which turns getting lost into the point.\n\nThe bosses are hard and fair, and every one of them taught me something. The Mantis Lords are still my favourite fight.\n\nPlay it with headphones. The music does half the storytelling.",
    replies: [
      { id: "h1", who: "Raven", avatar: "/social/raven.webp", when: "6 days ago", score: 3, text: "Mantis Lords is where it clicked for me too." },
      { id: "h2", who: "Echo", avatar: "/social/echo.webp", when: "5 days ago", score: 1, text: "Did you go for the true ending?", replies: [{ id: "h3", who: "Mira", avatar: "/social/mira.webp", when: "5 days ago", score: 2, text: "Not yet. Saving it for a long weekend." }] },
    ],
  },
  {
    game: "baldurs-gate-iii", who: "Kilo", user: "kilo", pic: "/social/kilo.webp", rating: 4, when: "2 weeks ago",
    text: "Act one is the best opening of any RPG I have played. Every problem has four answers, and the game remembers which one you picked.\n\nThe last act slowed down for me: the city is crowded, my journal was a mess, and my PC struggled in places. I still think about my party every week.\n\nFour, because I wanted the last act as tight as the first.",
    replies: [{ id: "b1", who: "Dusk", avatar: "/social/dusk.webp", when: "12 days ago", score: 2, text: "Act three is much better the second time, once you know where to go." }],
  },
];
export const sampleFor = (game: string) => SAMPLES.find((s) => s.game === game);
export const sampleHref = (s: Sample) => `/profile/${s.user}/review/${s.game}?preview=sample`;
const count = (n: Note[]): number => n.reduce((k, x) => k + 1 + count(x.replies ?? []), 0);

/* The sample as cards, with the real games' names and covers */
export async function sampleCards(): Promise<Card[]> {
  const games = await Promise.all(SAMPLES.map((s) => api(`/games/${s.game}/bundle`, 3600)));
  return SAMPLES.map((s, i) => ({ href: sampleHref(s), game: { slug: s.game, name: clean(games[i]?.game?.name ?? s.game), cover: games[i]?.game?.cover_url ?? undefined }, who: s.who, pic: s.pic, rating: s.rating, when: s.when, text: s.text, replies: count(s.replies) }));
}
