"use client";
import { useState } from "react";
import { useSession } from "@/components/Session";
import { SITE } from "@/lib/api";
import { nf } from "./Frame";
import { sinceOf } from "./Front";
import { Face, Rank } from "./FrontV";

const ROOMS = ["Collection", "Trophies", "Timeline", "Reviews"];
const Lock = ({ s = 16 }: { s?: number }) => <svg viewBox="0 0 16 16" width={s} height={s} aria-hidden="true"><path fill="currentColor" d="M8 1a4 4 0 0 0-4 4v2H3v8h10V7h-1V5a4 4 0 0 0-4-4Zm-2 6V5a2 2 0 1 1 4 0v2H6Z" /></svg>;

/* A friends-only profile is the Overview's console with its screen off. What the portal publishes for a locked profile stays
   on show: the pass, the name, the rank and level, and three totals. The screen says why it is dark and holds the one thing
   to do; the d-pad has nothing to turn and the three keys do not press. */
export function Locked({ p, face }: { p: any; face: string }) {
  const u = p.user, st = p.stats, { user } = useSession(), [asked, setAsked] = useState(p.friend_status === "pending");
  const name = u.display_name ?? u.username, since = sinceOf(u) ?? (st.joined_at || null);
  const incoming = p.friend_status === "incoming", member = user === "member";
  const cta = !member ? <a className="pill" href={`${SITE}/login`}>Sign in to send a request<span className="disc" aria-hidden="true" /></a>
    : incoming ? <a className="pill" href={`${SITE}/friends`}>Respond to their request<span className="disc" aria-hidden="true" /></a>
    : <button type="button" className="pill" disabled={asked} onClick={() => setAsked(true)}>{asked ? "Request sent" : "Add friend"}<span className="disc" aria-hidden="true" /></button>;
  const state = !member ? null : incoming ? "They already asked you." : asked ? "Waiting for them to accept." : null;
  const tiles: [string, string, string][] = [["Games", nf(st.games_count ?? 0), "Titles stay friends only"], ["Hours", nf(st.hours_played ?? 0), "Which games, friends only"], ["Trophies", nf(st.achievements_count ?? 0), "Which ones, friends only"]];

  return (
    <main id="main" className="sv gm is-over pv is-locked" style={{ ["--amb" as string]: face }}>
      <header className="gm__bar ovb">
        <div className="wrap">
          <nav className="ovt" aria-label="Profile">
            <ul>
              <li><button type="button" aria-current="page">Overview</button></li>
              {ROOMS.map((r) => <li key={r}><button type="button" disabled aria-label={`${r}, friends only`}>{r}<Lock s={14} /></button></li>)}
            </ul>
          </nav>
        </div>
      </header>
      <section className="wrap pvx" aria-label={`${name}'s profile, friends only`}>
        <header className="pv__top">
          <h1>{name}</h1>
          <p className="pv__by"><span className="pv__live pvl__fo"><Lock s={14} />Friends only</span><span>@{u.username}</span>{since && <span>Member since {since}</span>}</p>
        </header>
        <div className="pvc pvl">
          <div className="pvc__l">
            <Face u={u} />
            <div className="pvc__pad" aria-hidden="true"><button type="button" className="is-l" disabled tabIndex={-1} /><button type="button" className="is-r" disabled tabIndex={-1} /></div>
          </div>
          <div className="pvc__scr">
            <div className="pvc__off pvl__off">
              <span className="pvl__lock" aria-hidden="true"><Lock s={30} /></span>
              <h2>This profile is friends only</h2>
              <p>{name.split(" ")[0]} shares their games with friends. Their name, level and rank stay public; everything they own, play or wrote opens at once when a request is accepted.</p>
              {cta}
              {state && <small>{state}</small>}
            </div>
          </div>
          <div className="pvc__r">
            <Rank xp={st.xp ?? u.xp ?? 0} level={st.level} />
            <ul className="pvf pvl__f">{tiles.map(([k, v, n]) => <li key={k}><span><small>{k}</small><b>{v}</b><em>{n}</em></span></li>)}</ul>
            <span className="pvc__m" aria-hidden="true"><i /><u /><u /></span>
          </div>
        </div>
      </section>
    </main>
  );
}
