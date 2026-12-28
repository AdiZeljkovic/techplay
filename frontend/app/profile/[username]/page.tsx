import "../../_shared/base.css";
import "./profile.css";
import "./front-v.css";
import "./inner-v.css";
import { notFound } from "next/navigation";
import { asset, getAchievements, getGoals, getJournal, getProfile, getShelf, getSteam } from "@/lib/profile";
import { Shell } from "../../studios/Shell";
import { Game } from "./Game";
import { Locked } from "./Locked";
import { OWNER } from "./owner";
import { api } from "@/lib/api";
import { backdrop, vivid } from "@/lib/game";
import { ground } from "@/lib/premiere";
import type { Play } from "./Front";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string; status?: string; preview?: string }> };
const LEGACY: Record<string, string> = { collection: "library", journal: "library", menu: "overview" };
const SCREENS = new Set(["overview", "library", "achievements", "progression", "timeline", "reviews", "taste"]);

export async function generateMetadata({ params }: Props) {
  const { username } = await params, p = await getProfile(username), n = p?.user?.display_name ?? username;
  return { title: `${n}'s Profile: TechPlay` };
}

/* What they are playing, each with a wide piece of its own art for the Overview backdrop and row; hours only when something tracked them */
async function plays(p: any): Promise<Play[]> {
  const arr = (v: any) => Array.isArray(v) ? v : [];
  return Promise.all(arr(p.playing_now).slice(0, 6).map(async (g: any) => {
    const b: any = await api(`/games/${encodeURIComponent(g.slug)}/bundle`, 600), bd = backdrop(g.slug, arr(b?.game?.artworks), arr(b?.screenshots).filter((s: any) => typeof s !== "string"));
    return { slug: g.slug, name: g.name, cover_url: g.cover_url ?? null, art: bd?.src ?? null, pos: bd?.pos, hours: Number(g.hours_played ?? 0), tracked: g.playtime_source != null, platform: arr(g.platforms)[0] ?? null, progress: Number(g.progress ?? 0), source: g.playtime_source ?? null, tone: ground(await vivid(bd?.src ?? g.cover_url ?? "")) };
  }));
}
/* The game behind the profile: the one they are in right now, else the one with the most tracked hours, else the first */
function lead(p: any, list: Play[]) {
  const live = p.presence?.game_slug && list.find((g) => g.slug === p.presence.game_slug);
  return live || [...list].sort((a, b) => (b.tracked ? b.hours : -1) - (a.tracked ? a.hours : -1))[0] || null;
}

async function upcoming(u: string) {
  if (u !== OWNER) return [];
  const s = await getShelf(u, { sort: "released", page_size: 60 }), now = new Date().toISOString().slice(0, 10);
  return s.items.filter((e: any) => e.game?.released > now).sort((a: any, b: any) => a.game.released.localeCompare(b.game.released));
}

export default async function Profile({ params, searchParams }: Props) {
  const [{ username }, sp] = await Promise.all([params, searchParams]);
  const p = await getProfile(username);
  if (!p?.user) notFound();
  const u = p.user.username, raw = sp.tab ?? "overview", tab = LEGACY[raw] ?? raw;
  /* preview=locked shows the friends-only state on any profile, so it can be judged without a private account to hand */
  if (p.can_view === false || sp.preview === "locked") return <Shell><Locked p={p} face={ground(await vivid(asset(p.user.avatar_url) ?? ""))} /></Shell>;
  const status = sp.status ?? "all";
  const [pl, face, first, recent, top, goals, journal, soon, ach, steam] = await Promise.all([plays(p), vivid(asset(p.user.avatar_url) ?? "").then(ground), getShelf(u, { page_size: 24, sort: "recent", ...(status !== "all" ? { status } : {}) }), getShelf(u, { page_size: 24, sort: "added" }), getShelf(u, { sort: "hours", page_size: 12 }), getGoals(u), getJournal(u), upcoming(u), getAchievements(u), getSteam(u, "?status=unlocked&per_page=24")]);
  const covers = [...top.items, ...recent.items].flatMap((e: any) => e.game?.cover_url ? [e.game.cover_url] : []);
  return <Shell><Game p={p} face={face} start={SCREENS.has(tab) ? tab : "overview"} plays={pl} now={lead(p, pl)} first={first.items} total={first.total} recent={recent.items.slice(0, 10)} goals={goals} journal={journal} status={status} soon={soon} top={top.items} covers={[...new Set(covers)]} ach={ach} steam={steam} /></Shell>;
}
