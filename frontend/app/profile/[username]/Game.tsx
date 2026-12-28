"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePad, useTick } from "@/components/GameUi";
import { useSession } from "@/components/Session";
import { Actions, nf, RunCtx, SampleNote, useKeys, useOwner } from "./Frame";
import type { Play } from "./Front";
import { FrontV } from "./FrontV";
import { Library } from "./Library";
import { Reviews } from "./Reviews";
import { OWNER } from "./owner";
import { Progress } from "./Progress";
import { Share } from "./Share";
import { useTaste, Versus } from "./Taste";
import { Timeline } from "./Timeline";
import { Trophies } from "./Trophies";

type Item = { id: string; label: string; own?: boolean; duel?: boolean };
/* Overview first, then the screens in the order people open them. Quests is the owner's own, Versus a visitor's. */
const MENU: Item[] = [{ id: "overview", label: "Overview" }, { id: "library", label: "Collection" }, { id: "achievements", label: "Trophies" }, { id: "progression", label: "Quests", own: true }, { id: "timeline", label: "Timeline" }, { id: "reviews", label: "Reviews" }, { id: "taste", label: "Versus", duel: true }];
const PRIVATE = new Set(["progression"]);

/* The profile's tabs, as pills on the art like the section tabs elsewhere on the site */
function Tabs({ list, screen, go, pip, n }: { list: Item[]; screen: string; go: (s: string) => void; pip: boolean; n: Record<string, number | undefined> }) {
  return (
    <nav className="ovt" aria-label="Profile">
      <ul>
        {list.map((m) => <li key={m.id}><button type="button" aria-current={m.id === screen ? "page" : undefined} onClick={() => go(m.id)}>{m.label}{n[m.id] != null && <small>{nf(n[m.id]!)}</small>}{m.id === "progression" && pip && <i className="ovt__pip"><span className="sr">, a streak claim is waiting</span></i>}</button></li>)}
      </ul>
    </nav>
  );
}

export function Game(x: any) {
  const { p, start } = x, u = p.user, st = p.stats, own = useOwner(u.username), member = useSession().user === "member", duel = member && u.username !== OWNER;
  const { play } = useTick();
  const [screen, setScreen] = useState<string>(start), [at, setAt] = useState(() => Math.max(0, (x.plays ?? []).findIndex((g: Play) => g.slug === x.now?.slug))), [flip, setFlip] = useState(false), [xp, setXp] = useState(st.xp), [toast, setToast] = useState<{ id: number; text: string } | null>(null), [sharing, setSharing] = useState(false), match = useTaste(u.username, duel);
  const list = useMemo(() => MENU.filter((m) => (!m.own || own) && (!m.duel || duel)), [own, duel]);
  const plays: Play[] = x.plays ?? [];

  useEffect(() => { const signed = document.documentElement.dataset.user === "member"; if ((PRIVATE.has(start) && (!signed || u.username !== OWNER)) || (start === "taste" && (!signed || u.username === OWNER))) { setScreen("overview"); history.replaceState(null, "", `/profile/${u.username}`); } }, [start, u.username]);
  const go = useCallback((s: string) => {
    setScreen(s); play(s === "overview" ? 340 : 660); window.scrollTo(0, 0);
    const m = new URL(location.href); if (s === "overview") m.searchParams.delete("tab"); else m.searchParams.set("tab", s); m.searchParams.delete("status");
    history.pushState(null, "", m.pathname + m.search);
  }, [play]);
  useEffect(() => { const f = () => { const t = new URL(location.href).searchParams.get("tab"); setScreen(t && MENU.some((m) => m.id === t) ? t : "overview"); }; addEventListener("popstate", f); return () => removeEventListener("popstate", f); }, []);
  const pay = useCallback((e: number, label: string) => { setXp((v: number) => v + e); setToast({ id: Date.now(), text: label }); play(880, .07); setTimeout(() => play(1175, .06), 90); }, [play]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2400); return () => clearTimeout(t); }, [toast]);

  const over = screen === "overview", amb = plays[at]?.tone ?? x.face;
  const turn = (d: number) => { const i = list.findIndex((m) => m.id === screen); go(list[(i + d + list.length) % list.length].id); };
  const flipCard = () => { setFlip((f) => !f); play(440); };
  useKeys({ f: flipCard }, over);
  useKeys({ q: () => turn(-1), e: () => turn(1), Escape: () => { if (!over) go("overview"); } });
  const live = useRef({ turn, flipCard, go, over }); live.current = { turn, flipCard, go, over };
  const press = (key: string) => () => window.dispatchEvent(new KeyboardEvent("keydown", { key }));
  usePad({ left: press("ArrowLeft"), right: press("ArrowRight"), up: press("ArrowUp"), down: press("ArrowDown"), a: press("Enter"), x: press("x"), y: () => { if (live.current.over) live.current.flipCard(); else press("y")(); }, b: () => { if (!live.current.over) live.current.go("overview"); }, lb: () => live.current.turn(-1), rb: () => live.current.turn(1) });

  const run = useMemo(() => ({ play, xp, pay }), [play, xp, pay]);

  return (
    <RunCtx.Provider value={run}>
      <main id="main" className={`sv gm${over ? " is-over" : ""} pv`} style={{ ["--amb" as string]: amb }}>
        <header className="gm__bar ovb">
          <div className="wrap">
            <Tabs list={list} screen={screen} go={go} pip={own} n={{ library: st.games_count, achievements: st.achievements_count }} />
            <Actions p={p} onShare={() => setSharing(true)} slim />
          </div>
        </header>
        {over ? (
          <FrontV p={p} top={x.top} plays={plays} flip={flip} onFlip={flipCard} xp={xp} at={at} setAt={setAt} go={go} />
        ) : (
          <div key={screen} className="gm__scr">
            {screen === "library" && <Library {...x} />}
            {screen === "achievements" && <Trophies {...x} />}
            {screen === "progression" && <Progress />}
            {screen === "timeline" && <Timeline {...x} />}
            {screen === "reviews" && <Reviews {...x} />}
            {screen === "taste" && <Versus {...x} match={match} />}
            <div className="wrap gm__foot"><SampleNote u={u.username} /></div>
          </div>
        )}
        {sharing && <Share p={p} top={x.top} onClose={() => setSharing(false)} />}
        {toast && <p className="gm__toast" key={toast.id} role="status">{toast.text}</p>}
      </main>
    </RunCtx.Provider>
  );
}
