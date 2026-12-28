"use client";
import { useEffect, useRef, useState } from "react";
import { LABEL, money, type Gv, type Who } from "@/lib/giveaways";

export const Disc = () => <span className="disc" aria-hidden="true" />;
export const nf = (v: number) => v.toLocaleString("en-GB");
/* Somebody's picture, or the first letter of their name when they have none */
export const Face = ({ who }: { who: Who }) => (who.avatar ? <img src={who.avatar} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i className="gvf" aria-hidden="true">{who.username.slice(0, 1)}</i>);

/* Time left, ticking. Big: day, hour, minute, second blocks. Short: the two biggest units. */
function useLeft(to: string) {
  const [t, setT] = useState<number | null>(null);
  useEffect(() => { const f = () => setT(Date.parse(to) - Date.now()); f(); const i = setInterval(f, 1000); return () => clearInterval(i); }, [to]);
  return t;
}
const p2 = (x: number) => String(x).padStart(2, "0");
export function Clock({ to, label }: { to: string; label: string }) {
  const t = useLeft(to);
  if (t === null) return <div className="gvc" aria-hidden="true" />;
  const s = Math.max(0, Math.floor(t / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  return (
    <div className="gvc" role="timer" aria-label={`${label}: ${d} days, ${h} hours, ${m} minutes`}>
      {[[d, d === 1 ? "day" : "days"], [h, "hrs"], [m, "min"], [s % 60, "sec"]].map(([v, l], i) => <span key={i}><b>{i ? p2(v as number) : v}</b><small>{l}</small></span>)}
    </div>
  );
}
export function Short({ to }: { to: string }) {
  const t = useLeft(to);
  if (t === null) return <span />;
  const s = Math.max(0, Math.floor(t / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  return <span className="gvk__t">{d > 0 ? `${d}d ${p2(h)}h left` : `${p2(h)}:${p2(m)}:${p2(s % 60)} left`}</span>;
}

/* The badge a card wears, in production's order: Ended, Ending soon, Members only, Live */
export function Badge({ g }: { g: Gv }) {
  if (g.ended) return <span className="gvb is-end">{g.status === "cancelled" ? "Cancelled" : g.drawn ? "Winner drawn" : "Closed"}</span>;
  if (!g.active) return <span className="gvb is-up">Opens soon</span>;
  if (g.soon) return <span className="gvb is-soon">Ending soon</span>;
  if (g.entryType === "members") return <span className="gvb is-mem">Members only</span>;
  return <span className="gvb is-live">Live</span>;
}

export function Card({ g }: { g: Gv }) {
  const kind = [LABEL.prize_type[g.prizeType], LABEL.platform[g.platform]].filter(Boolean).join(" · ");
  return (
    <li className={`gvk${g.ended ? " is-end" : ""}`}>
      <a href={`/giveaway/${g.slug}`}>
        <span className="gvk__i">{g.image ? <img src={g.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i />}<Badge g={g} /></span>
        <span className="gvk__b">
          {kind && <small>{kind}</small>}
          <b>{g.title}</b>
          <span className="gvk__p">{g.prize}{g.value > 0 && <em>{money(g.value)}</em>}</span>
        </span>
        <span className="gvk__f">
          {g.winners.length > 0 ? <span className="gvk__w"><Face who={g.winners[0]} />Won by <b>{g.winners[0].username}</b></span>
            : g.ended ? <span>{g.status === "cancelled" ? "No draw" : g.drawn ? "Winners drawn" : "Draw coming up"}</span>
            : <><span>{nf(g.entries)} {g.entries === 1 ? "entry" : "entries"}</span><Short to={g.ends} /></>}
        </span>
      </a>
    </li>
  );
}

/* Hold to open: the charge fills while held and drains when let go. The crate reads the same number to strain. */
export function useHold(done: () => void, on: boolean, ms = 1300) {
  const charge = useRef(0), held = useRef(false), [pct, setPct] = useState(0), fire = useRef(done);
  fire.current = done;
  useEffect(() => {
    if (!on) { charge.current = 0; setPct(0); return; }
    let raf = 0, prev = performance.now();
    const loop = (t: number) => {
      const dt = t - prev; prev = t; const was = charge.current;
      charge.current = held.current ? Math.min(1, was + dt / ms) : Math.max(0, was - dt / 500);
      if (charge.current !== was) setPct(charge.current);
      if (charge.current >= 1) { held.current = false; charge.current = 0; setPct(0); fire.current(); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [on, ms]);
  const set = (v: boolean) => () => { held.current = v; };
  const bind = {
    onPointerDown: set(true), onPointerUp: set(false), onPointerLeave: set(false), onPointerCancel: set(false), onBlur: set(false),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); held.current = true; } },
    onKeyUp: set(false), onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
  return { charge, pct, bind };
}

export function HoldBtn({ pct, bind, idle, busy = "Keep holding" }: { pct: number; bind: ReturnType<typeof useHold>["bind"]; idle: string; busy?: string }) {
  return <button type="button" className="gvhd" {...bind}><i style={{ ["--p" as string]: `${Math.round(pct * 100)}%` }} aria-hidden="true" />{pct > 0 ? busy : idle}</button>;
}
