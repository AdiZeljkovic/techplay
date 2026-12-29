"use client";
import { useEffect, useState } from "react";
import { until } from "./hero";
import type { Gw2Today } from "./types";

/* What the game forgets at reset, counted by the server from the last read. The countdown runs here. */
export function Resets({ today: t }: { today: Gw2Today }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const i = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(i); }, []);
  const of = (x: { done: number; total: number } | null) => x ? `${x.done} / ${x.total}` : "Not read";
  return (
    <section className="pl" aria-labelledby="tyr-rs">
      <div className="pl__h"><h2 id="tyr-rs">What resets</h2>{now && <p>Daily in <b>{until(new Date(t.daily_reset_at), now)}</b>, raids in <b>{until(new Date(t.weekly_reset_at), now)}</b></p>}</div>
      <ul className="fc">
        <li><b>{of(t.daily.world_bosses)}</b><span>World bosses today</span></li>
        <li><b>{of(t.daily.heros_choice_chests)}</b><span>Hero&apos;s Choice chests</span></li>
        <li><b>{of(t.daily.time_gated_crafts)}</b><span>Time-gated crafts</span></li>
        <li><b>{t.daily.dungeon_paths}</b><span>Dungeon paths today</span></li>
        <li><b>{t.weekly.raid_encounters}</b><span>Raid encounters this week</span></li>
      </ul>
      {t.notes.map((n) => <p key={n.text} className="tyr__fine">{n.text} <a href={n.source} target="_blank" rel="nofollow noopener noreferrer">Source</a></p>)}
    </section>
  );
}
