"use client";
import { Gate, Notice, useAccount, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { Out } from "./Bits";
import { Page } from "./Frame";
import { day } from "./hero";
import { Resets } from "./Resets";
import type { Gw2Content, Gw2Tonight } from "./types";

/* A wing is a road of bosses. This week comes from the game and is complete. Nothing here claims anyone is ready: gear says nothing about knowing an encounter. */
export function Raids() {
  const { conn } = useAccount(), q = useGw2<Gw2Content>("/gw2/content"), d = q.data, today = useGw2<Gw2Tonight>(d ? "/gw2/tonight?minutes=60" : null).data?.today;
  /* Without the permission every count would read as none, which is not what we know */
  const read = !!conn?.permissions.includes("progression"), done = d?.raids.wings.reduce((n, w) => n + w.encounters.filter((e) => e.type === "Boss" && e.cleared_this_week).length, 0) ?? 0;
  return (
    <Page art="raids" on="Hero" hero="Raids and bosses" ad={!!d} title={d && read ? `${done} of ${d.raids.bosses_total} raid bosses this week` : "Raids and bosses"} line="Raids reset weekly, world bosses and dungeon paths daily. Each figure here is for the reset you are in.">
      {!d ? <Gate q={q} what="Every raid wing with what you cleared this week, and the world bosses and dungeon paths you did today." /> : <>
        <Notice today />
        <div className="gw__g">
          {today && read && <Resets today={today} />}
          <section className="pl" aria-labelledby="tyr-wg">
            <div className="pl__h"><h2 id="tyr-wg">Raid wings</h2><p>{read ? <><i className="key key--r" />cleared this week</> : "They need the progression permission."}</p></div>
            <ol className="wings">{d.raids.wings.map((w) => { const bosses = w.encounters.filter((e) => e.type === "Boss"), n = bosses.filter((b) => b.cleared_this_week).length; return (
              <li key={`${w.raid}${w.wing}`}>
                <header><small>{w.raid}</small><h3><Out w={w.wiki}>{w.wing}</Out></h3>{read && <b className={bosses.length > 0 && n === bosses.length ? "is-ok" : ""}>{n} / {bosses.length}</b>}</header>
                <ol>{bosses.map((b) => <li key={b.id} className={b.cleared_this_week ? "is-on" : ""}><i aria-hidden="true" /><span><Out w={b.wiki}>{b.name}</Out></span>{b.cleared_this_week ? <small>this week</small> : b.ever_cleared ? <small>before</small> : null}</li>)}</ol>
              </li>
            ); })}</ol>
          </section>
          <section className="pl c6" aria-labelledby="tyr-wb"><div className="pl__h"><h2 id="tyr-wb">World bosses</h2><p>{read ? `${d.world_bosses.killed_today} of ${d.world_bosses.total} today` : "Not read"}</p></div><ul className="ticks">{d.world_bosses.bosses.map((b) => <li key={b.id} className={b.killed_today ? "is-on" : ""}><i aria-hidden="true" /><span><Out w={b.wiki}>{b.name}</Out></span>{read && <span className="tyr__sr">{b.killed_today ? "killed today" : "not killed today"}</span>}</li>)}</ul></section>
          <section className="pl c6" aria-labelledby="tyr-dn"><div className="pl__h"><h2 id="tyr-dn">Dungeons</h2><p>{read ? `${d.dungeons.paths_today} ${d.dungeons.paths_today === 1 ? "path" : "paths"} today` : "Not read"}</p></div><ul className="ls ls--n ls--2">{d.dungeons.dungeons.map((x) => <li key={x.id}><div><b><Out w={x.wiki}>{x.name}</Out></b></div>{read && <em className={x.run_today ? "" : "is-q"}>{x.run_today} / {x.paths.length}</em>}</li>)}</ul></section>
          <section className="pl"><h2>Where these numbers come from</h2><p>This week and today come from the game. Guild Wars 2 keeps no history at all, so “before” is our own count{day(d.tracked_since) ? `, and it starts on ${day(d.tracked_since)}, when you connected` : ", from the day you connected"}. What you cleared earlier than that is not something the game can tell us.</p></section>
        </div>
        <RailAd />
      </>}
    </Page>
  );
}
