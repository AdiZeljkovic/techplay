"use client";
import { useEffect, useState } from "react";
import { useAccount } from "./Account";
import { nextResets, until } from "./hero";
import refs from "./refs.json";

/* What the game forgets at reset. The countdown is the part no endpoint gives, and it turns a list into something to act on. */
export function Resets() {
  const { snap } = useAccount(), h = snap.hero;
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  if (!h) return null;
  const r = nextResets(now ?? undefined);
  const bosses = refs.bosses.filter((b) => h.bosses?.includes(b.id)).length, chests = refs.chests.filter((c) => h.chests?.includes(c.id)).length;
  const crafts = refs.crafts.filter((c) => h.crafted?.includes(c.id)).length;
  return (
    <section className="tyr__rs" aria-labelledby="tyr-rs">
      <h2 id="tyr-rs">What resets</h2>
      {now && <p>Daily in <b>{until(r.daily, now)}</b>, raids in <b>{until(r.weekly, now)}</b>.</p>}
      <ul>
        <li><b>{h.bosses ? `${bosses} / ${refs.bosses.length}` : "Not read"}</b><span>World bosses today</span></li>
        <li><b>{h.chests ? `${chests} / ${refs.chests.length}` : "Not read"}</b><span>Hero's Choice chests</span></li>
        <li><b>{h.crafted ? `${crafts} / ${refs.crafts.length}` : "Not read"}</b><span>Time-gated crafts</span></li>
        <li><b>{h.dungeons ? h.dungeons.length : "Not read"}</b><span>Dungeon paths today</span></li>
        <li><b>{h.raids ? h.raids.length : "Not read"}</b><span>Raid encounters this week</span></li>
      </ul>
      <p className="tyr__fine">The game's chest list has no Janthir Wilds or Visions of Eternity maps, and its raid list stops before the newest encounters.</p>
    </section>
  );
}
