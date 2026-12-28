"use client";
import { Gate, Notice, useAccount, useGw2 } from "./Account";
import { RailAd, TopAd } from "./Ads";
import { Banner } from "./Frame";
import { day } from "./hero";
import { Resets } from "./Resets";
import type { Gw2Content, Gw2Tonight, Gw2WikiLink } from "./types";

const Name = ({ n, wiki }: { n: string; wiki?: Gw2WikiLink | null }) => wiki ? <a href={wiki.url} target="_blank" rel="noopener noreferrer">{n}</a> : <span>{n}</span>;

/* A wing is a road of bosses. This week comes from the game and is complete. Nothing here claims anyone is ready: gear says nothing about knowing an encounter. */
export function Raids() {
  const { conn } = useAccount(), q = useGw2<Gw2Content>("/gw2/content"), d = q.data, today = useGw2<Gw2Tonight>(d ? "/gw2/tonight?minutes=60" : null).data?.today;
  /* Without the permission every count would read as none, which is not what we know */
  const read = !!conn?.permissions.includes("progression"), done = d?.raids.wings.reduce((n, w) => n + w.encounters.filter((e) => e.type === "Boss" && e.cleared_this_week).length, 0) ?? 0;
  return (
    <main id="main" className="tyr">
      <Banner art="raids" on="Hero" hero="Raids and bosses" title={d && read ? `${done} of ${d.raids.bosses_total} raid bosses this week` : "Raids and bosses"} line="Raids reset weekly, world bosses and dungeon paths daily. Each figure here is for the reset you are in." />
      {d && <TopAd />}
      <div className="wrap tyr__next">
        {!d ? <Gate q={q} what="Every raid wing with what you cleared this week, and the world bosses and dungeon paths you did today." /> : <>
          <Notice today />
          {today && read && <Resets today={today} />}
          <div className="tyr__two tyr__gap2">
            <section aria-labelledby="tyr-wg">
              <h2 id="tyr-wg" className="tyr__h">Raid wings</h2>
              {!read && <p className="tyr__none">We have not read your raids. They need the progression permission.</p>}
              <ol className="tyr__wings">{d.raids.wings.map((w) => { const bosses = w.encounters.filter((e) => e.type === "Boss"), n = bosses.filter((b) => b.cleared_this_week).length; return (
                <li key={`${w.raid}${w.wing}`} className={bosses.length > 0 && n === bosses.length ? "is-full" : ""}>
                  <header><small>{w.raid}</small><h3><Name n={w.wing} wiki={w.wiki} /></h3>{read && <b>{n} / {bosses.length} this week</b>}</header>
                  <ol>{bosses.map((b) => <li key={b.id} className={b.cleared_this_week ? "is-on" : ""}><i aria-hidden="true" /><Name n={b.name} wiki={b.wiki} />{b.cleared_this_week ? <small>this week</small> : b.ever_cleared ? <small>before</small> : null}</li>)}</ol>
                </li>
              ); })}</ol>
            </section>
            <div>
              <section className="tyr__sec"><h2>Where these numbers come from</h2><p><b>This week</b> and <b>today</b> come from the game. Guild Wars 2 keeps no history at all, so <b>before</b> is our own count{day(d.tracked_since) ? `, and it starts on ${day(d.tracked_since)}, when you connected` : ", from the day you connected"}. What you cleared earlier than that is not something the game can tell us.</p></section>
              <section className="tyr__sec tyr__gap"><h2>World bosses</h2><p className="tyr__sub">Today, from the game: {read ? `${d.world_bosses.killed_today} of ${d.world_bosses.total}` : "not read"}</p><ul className="tyr__tk">{d.world_bosses.bosses.map((b) => <li key={b.id} className={b.killed_today ? "is-on" : ""}><i aria-hidden="true" /><Name n={b.name} wiki={b.wiki} />{read && <span className="tyr__sr">{b.killed_today ? "killed today" : "not killed today"}</span>}</li>)}</ul></section>
              <section className="tyr__sec tyr__gap"><h2>Dungeons</h2><p className="tyr__sub">Paths run today: {read ? d.dungeons.paths_today : "not read"}</p><ul className="tyr__pr">{d.dungeons.dungeons.map((x) => <li key={x.id}><span><Name n={x.name} wiki={x.wiki} /></span>{read && <><b>{x.run_today} / {x.paths.length}</b><i><u style={{ width: `${x.run_today / Math.max(1, x.paths.length) * 100}%` }} /></i></>}</li>)}</ul></section>
              <RailAd />
            </div>
          </div>
        </>}
      </div>
    </main>
  );
}