"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePad, useTick } from "@/components/GameUi";
import { useSession } from "@/components/Session";
import type { Art } from "./art";
import { Actions, nf, RunCtx, useKeys, useOwner, useViewer } from "./Frame";
import type { Play } from "./Front";
import { FrontV } from "./FrontV";
import { Library } from "./Library";
import type { Props } from "./Profile";
import { Reviews } from "./Reviews";
import { Progress } from "./Progress";
import { Share } from "./Share";
import { Versus } from "./Taste";
import { Timeline } from "./Timeline";
import { Trophies } from "./Trophies";

type Item = { id: string; label: string; own?: boolean; duel?: boolean };
/* Overview first, then the screens in the order people open them. Quests is the owner's own, Versus a visitor's. */
const MENU: Item[] = [{ id: "overview", label: "Overview" }, { id: "library", label: "Collection" }, { id: "achievements", label: "Trophies" }, { id: "progression", label: "Quests", own: true }, { id: "timeline", label: "Timeline" }, { id: "reviews", label: "Reviews" }, { id: "taste", label: "Versus", duel: true }];

/* The profile's tabs, as pills on the art like the section tabs elsewhere on the site */
function Tabs({ list, screen, go, pip, n }: { list: Item[]; screen: string; go: (s: string) => void; pip: boolean; n: Record<string, number | undefined> }) {
  /* on a phone the tabs are one row that scrolls: keep the open one in view */
  const nav = useRef<HTMLElement>(null);
  useEffect(() => { const el = nav.current, l = el?.querySelector<HTMLElement>("[aria-current]"); if (el && l) el.scrollLeft += l.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - l.offsetWidth) / 2; }, [screen, list.length]);
  return (
    <nav ref={nav} className="ovt" aria-label="Profile">
      <ul>
        {list.map((m) => <li key={m.id}><button type="button" aria-current={m.id === screen ? "page" : undefined} onClick={() => go(m.id)}>{m.label}{n[m.id] != null && <small>{nf(n[m.id]!)}</small>}{m.id === "progression" && pip && <i className="ovt__pip"><span className="sr">, a streak claim is waiting</span></i>}</button></li>)}
      </ul>
    </nav>
  );
}

/* What they are playing, each with a wide piece of its own art for the console and its dock; hours only when something tracked them */
function usePlays(p: any, seed: Art): Play[] {
  const [art, setArt] = useState(seed), games: any[] = Array.isArray(p.playing_now) ? p.playing_now : [];
  /* A shelf that changed since the page was made, or one the server could not open: its pictures are asked for here */
  const miss = games.map((g) => g.slug).filter((s) => !(s in art)).join(",");
  useEffect(() => {
    if (!miss) return; let live = true;
    /* without them the console shows the covers, so a failure needs no words */
    fetch(`/api/profile/art?g=${encodeURIComponent(miss)}`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((d: Art) => { if (live) setArt((a) => ({ ...Object.fromEntries(miss.split(",").map((s) => [s, { src: null }])), ...a, ...d })); });
    return () => { live = false; };
  }, [miss]);
  return games.map((g) => ({ slug: g.slug, name: g.name, cover_url: g.cover_url ?? null, art: art[g.slug]?.src ?? null, pos: art[g.slug]?.pos, hours: Number(g.hours_played ?? 0), tracked: g.playtime_source != null, platform: g.platforms?.[0] ?? null, source: g.playtime_source ?? null }));
}
/* The game behind the profile: the one they are in right now, else the one with the most tracked hours, else the first */
const lead = (p: any, l: Play[]) => { const live = l.findIndex((g) => g.slug === p.presence?.game_slug); return live >= 0 ? live : Math.max(0, l.reduce((n, g, i) => ((g.tracked ? g.hours : -1) > (l[n].tracked ? l[n].hours : -1) ? i : n), 0)); };

export function Game({ p, start, status, art, seed }: Props & { p: any }) {
  const u = p.user, st = p.stats, who = useViewer(), own = useOwner(u.username), { user, ready } = useSession(), duel = !!who && !own;
  const { play } = useTick(), plays = usePlays(p, art);
  const [screen, setScreen] = useState<string>(start), [turned, setAt] = useState<number | null>(null), at = Math.min(turned ?? lead(p, plays), Math.max(0, plays.length - 1)), [sharing, setSharing] = useState(false);
  const list = useMemo(() => MENU.filter((m) => (!m.own || own) && (!m.duel || duel)), [own, duel]);

  /* A link to a screen that is not this viewer's lands on the Overview. Judged once it is known who is looking. */
  useEffect(() => { if (!ready || (user === "member" && !who)) return; if (list.some((m) => m.id === screen)) return; setScreen("overview"); history.replaceState(null, "", location.pathname); }, [ready, user, who, list, screen]);
  const go = useCallback((s: string) => {
    setScreen(s); play(s === "overview" ? 340 : 660); window.scrollTo(0, 0);
    const m = new URL(location.href); if (s === "overview") m.searchParams.delete("tab"); else m.searchParams.set("tab", s); m.searchParams.delete("status"); m.hash = "";
    history.pushState(null, "", m.pathname + m.search);
  }, [play]);
  useEffect(() => { const f = () => { const t = new URL(location.href).searchParams.get("tab"); setScreen(t && MENU.some((m) => m.id === t) ? t : "overview"); }; addEventListener("popstate", f); return () => removeEventListener("popstate", f); }, []);

  const over = screen === "overview";
  const turn = (d: number) => { const i = list.findIndex((m) => m.id === screen); go(list[(i + d + list.length) % list.length].id); };
  useKeys({ q: () => turn(-1), e: () => turn(1), Escape: () => { if (!over) go("overview"); } });
  const live = useRef({ turn, go, over }); live.current = { turn, go, over };
  const press = (key: string) => () => window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  usePad({ left: press("ArrowLeft"), right: press("ArrowRight"), up: press("ArrowUp"), down: press("ArrowDown"), a: press("Enter"), x: press("x"), y: press("y"), b: () => { if (!live.current.over) live.current.go("overview"); }, lb: () => live.current.turn(-1), rb: () => live.current.turn(1) });

  const run = useMemo(() => ({ play }), [play]);

  return (
    <RunCtx.Provider value={run}>
      <main id="main" className={`sv gm${over ? " is-over" : ""} pv`}>
        <header className="gm__bar ovb">
          <div className="wrap">
            <Tabs list={list} screen={screen} go={go} pip={own && p.streak?.claimed_today === false} n={{ library: st.games_count, achievements: st.achievements_count }} />
            <Actions p={p} onShare={() => setSharing(true)} />
          </div>
        </header>
        {over ? (
          <FrontV p={p} plays={plays} at={at} setAt={setAt} go={go} />
        ) : (
          <div key={screen} className="gm__scr">
            {screen === "library" && <Library p={p} first={seed.first} recent={seed.recent} goals={seed.goals} status={status} />}
            {screen === "achievements" && <Trophies p={p} ach={seed.ach} steam={seed.steam} />}
            {screen === "progression" && own && <Progress />}
            {screen === "timeline" && <Timeline p={p} journal={seed.journal} ratings={seed.ratings} />}
            {screen === "reviews" && <Reviews p={p} ratings={seed.ratings} />}
            {screen === "taste" && duel && <Versus p={p} />}
          </div>
        )}
        {sharing && <Share p={p} top={seed.top} onClose={() => setSharing(false)} />}
      </main>
    </RunCtx.Provider>
  );
}
