"use client";
import { useAccount } from "./Account";
import { Banner, SampleNote } from "./Frame";
import refs from "./refs.json";
import { Resets } from "./Resets";

const wiki = (n: string) => `https://wiki.guildwars2.com/index.php?title=Special%3ASearch&search=${encodeURIComponent(n)}&go=Go`;

/* A wing is a road of bosses. This week comes from the game and is complete. Nothing here claims anyone is ready: gear says nothing about knowing an encounter. */
export function Raids() {
  const { snap } = useAccount(), h = snap.hero, cleared = new Set(h?.raids ?? []), killed = new Set(h?.bosses ?? []), ran = new Set(h?.dungeons ?? []);
  const wings = refs.raids.flatMap((r) => r.wings.map((w) => ({ ...w, raid: r.name, bosses: w.events.filter((e) => e.type === "Boss") })));
  const total = wings.reduce((n, w) => n + w.bosses.length, 0), done = wings.reduce((n, w) => n + w.bosses.filter((b) => cleared.has(b.id)).length, 0);
  const bossesToday = refs.bosses.filter((b) => killed.has(b.id)).length;
  return (
    <main id="main" className="tyr">
      <Banner art="raids" on="Hero" hero="Raids and bosses" title={h?.raids ? `${done} of ${total} raid bosses this week` : "Raids and bosses"} line="Raids reset weekly, world bosses and dungeon paths daily. Each figure here is for the reset you are in." />
      <div className="wrap tyr__next">
        <SampleNote />
        <Resets />
        <div className="tyr__two tyr__gap2">
          <section aria-labelledby="tyr-wg">
            <h2 id="tyr-wg" className="tyr__h">Raid wings</h2>
            {!h?.raids && <p className="tyr__none">We have not read your raids. They need the progression permission.</p>}
            <ol className="tyr__wings">{wings.map((w) => { const n = w.bosses.filter((b) => cleared.has(b.id)).length, full = w.bosses.length > 0 && n === w.bosses.length; return (
              <li key={w.id} className={full ? "is-full" : ""}>
                <header><small>{w.raid}</small><h3><a href={wiki(w.name)} target="_blank" rel="noopener noreferrer">{w.name}</a></h3><b>{n} / {w.bosses.length} this week</b></header>
                <ol>{w.bosses.map((b) => <li key={b.id} className={cleared.has(b.id) ? "is-on" : ""}><i aria-hidden="true" /><a href={wiki(b.name)} target="_blank" rel="noopener noreferrer">{b.name}</a>{cleared.has(b.id) && <small>this week</small>}</li>)}</ol>
              </li>
            ); })}</ol>
          </section>
          <div>
            <section className="tyr__sec"><h2>Where these numbers come from</h2><p><b>This week</b> and <b>today</b> come from the game. Guild Wars 2 keeps no history at all, so what you cleared before this reset is not something a key can show. The live tool adds its own count from the day you connected.</p></section>
            <section className="tyr__sec tyr__gap"><h2>World bosses</h2><p className="tyr__sub">Today, from the game: {h?.bosses ? `${bossesToday} of ${refs.bosses.length}` : "not read"}</p><ul className="tyr__tk">{refs.bosses.map((b) => <li key={b.id} className={killed.has(b.id) ? "is-on" : ""}><i aria-hidden="true" /><a href={wiki(b.name)} target="_blank" rel="noopener noreferrer">{b.name}</a><span className="tyr__sr">{killed.has(b.id) ? "killed today" : "not killed today"}</span></li>)}</ul></section>
            <section className="tyr__sec tyr__gap"><h2>Dungeons</h2><p className="tyr__sub">Paths run today: {h?.dungeons ? h.dungeons.length : "not read"}</p><ul className="tyr__pr">{refs.dungeons.map((d) => { const n = d.paths.filter((p) => ran.has(p.id)).length; return <li key={d.id}><span><a href={wiki(d.name)} target="_blank" rel="noopener noreferrer">{d.name}</a></span><b>{n} / {d.paths.length}</b><i><u style={{ width: `${n / d.paths.length * 100}%` }} /></i></li>; })}</ul></section>
          </div>
        </div>
      </div>
    </main>
  );
}
