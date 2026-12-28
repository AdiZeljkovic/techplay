"use client";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { SITE } from "@/lib/api";
import { RANKS, asset } from "@/lib/profile";
import { rankImg } from "@/lib/ranks";
import { PeekCtx } from "../../games/Tile";
import { sinceOf, type Play } from "./Front";
import { nf, useKeys, useOwner } from "./Frame";
import { RankArt } from "./RankArt";

/* The profile's Overview, "Konzola" (chosen 2026-12-24 from three candidates; the other two are kept in
   _obrisano\2026-12-24\profil-overview-varijante): the front page's handheld grown to a page, in the flat colour of the game
   on its screen. Every part of it does something or holds something.
   Left grip: the member's face in a round well with the member number under it, and the d-pad that turns the games.
   Screen: the game in play in a frame, the dock with every game in play, and the game in words with the way to its page.
   Right grip: the rank owl in its well with the way to the next rank, and three keys that open their screens. */
const SRC: Record<string, string> = { discord: "Discord", steam: "Steam", presence: "TechPlay", xbox: "Xbox", psn: "PlayStation" };
/* Where a game is played and where its hours come from, by family, so each chip can wear that family's colour */
const tone = (s: string) => /discord/i.test(s) ? "discord" : /steam/i.test(s) ? "steam" : /playstation|psn|^ps\d?\b/i.test(s) ? "playstation" : /xbox/i.test(s) ? "xbox" : /nintendo|switch|wii/i.test(s) ? "nintendo" : /presence|techplay/i.test(s) ? "techplay" : /\bpc\b|windows|mac|linux/i.test(s) ? "pc" : undefined;
type Fact = { t: string; c?: string };

/* The member's face in a round well, the twin of the owl's well on the other grip, with the member number under it */
export function Face({ u }: { u: any }) {
  const pic = asset(u.avatar_url), no = String(u.id ?? 0).padStart(4, "0"), name: string = u.display_name ?? u.username ?? "";
  return (
    <div className="pvm">
      <span className="pvm__well">{pic ? <img src={pic} alt="" /> : <i aria-hidden="true">{name[0]?.toUpperCase()}</i>}</span>
      <p className="pvm__no" title="Member number"><small>No.</small><b>{no}</b></p>
    </div>
  );
}

/* A game's picture. Its wide art fills the frame. A game that has only its cover shows the cover whole on a dark ground,
   unless the cover is itself a wide, large picture (big asks for 1200px, so nothing is blown up past its size). */
function Pic({ x, lazy, big }: { x: Play; lazy?: boolean; big?: boolean }) {
  const ref = useRef<HTMLImageElement>(null), [fill, setFill] = useState(false);
  useEffect(() => {
    const i = ref.current; if (!i || x.art) return;
    const f = () => setFill(i.naturalWidth > i.naturalHeight * 1.3 && (!big || i.naturalWidth >= 1200));
    if (i.complete && i.naturalWidth) f(); else { i.addEventListener("load", f, { once: true }); return () => i.removeEventListener("load", f); }
  }, [x.slug, x.art, big]);
  const src = x.art ?? x.cover_url;
  return src ? <img ref={ref} className={x.art || fill ? undefined : "is-cover"} src={src} alt="" style={x.art ? { objectPosition: x.pos ?? "50% 30%" } : undefined} referrerPolicy="no-referrer" loading={lazy ? "lazy" : undefined} /> : null;
}

/* The rank: the owl standing in its well, how far to the next rank, and the next owl waiting at the end of the meter */
export function Rank({ xp, level }: { xp: number; level: number }) {
  const i = RANKS.reduce((n, r, k) => xp >= r[1] ? k : n, 0), from = RANKS[i][1], next = RANKS[i + 1], pct = next ? (xp - from) / (next[1] - from) : 1;
  return (
    <div className="pvr">
      <span className="pvr__well"><span className="pvr__owl"><RankArt name={RANKS[i][0]} reveal inspect /></span></span>
      <p className="pvr__h"><b>{RANKS[i][0]}</b><span>Level {level}</span></p>
      <div className="pvr__t">
        <span className="pvr__bar" role="progressbar" aria-label={next ? `${Math.round(pct * 100)}% of the way from ${RANKS[i][0]} to ${next[0]}` : "Top rank"} aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100}><u style={{ width: `${Math.max(pct * 100, 3)}%` }} /></span>
        {next && <img className="pvr__next" src={rankImg(next[0], "mini")} alt="" title={`Next: ${next[0]}`} />}
      </div>
      <p className="pvr__xp"><span><b>{nf(xp)}</b>{next && <> / {nf(next[1])}</>} XP</span>{next && <span><b>{nf(next[1] - xp)}</b> to {next[0]}</span>}</p>
    </div>
  );
}

export function FrontV({ go, p, plays, xp, at, setAt }: { go: (s: string) => void; p: any; top: any[]; plays: Play[]; flip: boolean; onFlip: () => void; xp: number; at: number; setAt: (i: number) => void }) {
  const u = p.user, st = p.stats, own = useOwner(u.username), open = useContext(PeekCtx);
  const name = u.display_name ?? u.username, since = sinceOf(u), game = p.presence?.game_name, online = !!(game || p.is_online || own);
  const n = plays.length, g: Play | null = plays[at] ?? null, seeds = plays.map((x) => ({ slug: x.slug, name: x.name, cover: x.cover_url ?? undefined }));
  const step = (d: number) => { if (n > 1) setAt((at + d + n) % n); };
  useKeys({ ArrowLeft: (e) => { e.preventDefault(); step(-1); }, ArrowRight: (e) => { e.preventDefault(); step(1); } });
  const soft = (e: React.MouseEvent) => { if (e.ctrlKey || e.metaKey || e.shiftKey || !plays[at]) return; e.preventDefault(); open(seeds[at], seeds); };

  /* Three keys, each with the one line that says what is inside it, and each the way into its screen */
  const games = st.games_count || 0, pc = p.player_card, hours = pc?.hours ?? st.hours_played ?? 0, deep = pc?.deepest, tro = st.achievements_total ? st.achievements_count / st.achievements_total : 0;
  const figs: { id: string; label: string; value: ReactNode; say: string; note: string; to: string }[] = [
    { id: "library", label: "Games", value: nf(games), say: `${nf(games)} games`, note: `${nf(st.playing_count ?? 0)} playing, ${nf(st.backlog_count ?? 0)} in the backlog`, to: "the collection" },
    { id: "timeline", label: "Hours", value: nf(hours), say: `${nf(hours)} hours`, note: deep ? `${deep.share}% in ${deep.name}` : pc?.span ? `Since ${pc.span.from}` : "From linked accounts", to: "the timeline" },
    { id: "achievements", label: "Trophies", value: <>{st.achievements_count}<small>/{st.achievements_total}</small></>, say: `${st.achievements_count} of ${st.achievements_total} trophies`, note: `${Math.round(tro * 100)}% unlocked`, to: "the trophies" },
  ];
  const facts = (g ? [g.tracked && g.hours > 0 ? { t: `${nf(g.hours)} hours` } : null, g.platform ? { t: g.platform, c: tone(g.platform) } : null, g.source ? { t: `via ${SRC[g.source] ?? g.source}`, c: tone(g.source) } : null] : []).filter(Boolean) as Fact[];

  return (
    <section className="wrap pvx" aria-label={`${name}'s profile`}>
      <header className="pv__top">
        <h1>{name}{p.is_staff && <span className="sv__tick" aria-label="Verified TechPlay staff" role="img">✓</span>}</h1>
        <p className="pv__by">{online && <span className="pv__live"><i aria-hidden="true" />{game ? `Playing ${game}` : "Online"}</span>}<span>@{u.username}</span>{since && <span>Member since {since}</span>}</p>
      </header>
      <div className="pvc">
        <div className="pvc__l">
          <Face u={u} />
          <div className="pvc__pad" role="group" aria-label="Turn the games they are playing">
            <button type="button" className="is-l" aria-label="Previous game" disabled={n < 2} onClick={() => step(-1)} />
            <button type="button" className="is-r" aria-label="Next game" disabled={n < 2} onClick={() => step(1)} />
          </div>
        </div>
        <div className="pvc__scr">
          {g ? <>
            <a className="pvc__pic" href={`${SITE}/games/${g.slug}`} data-peek="" aria-label={`${g.name}, game details`} onClick={soft}><span key={g.slug}><Pic x={g} big /></span></a>
            {n > 1 && <ul className="pvc__dock" aria-label="Games they are playing">{plays.slice(0, 6).map((x, i) => <li key={x.slug}><button type="button" aria-pressed={i === at} aria-label={x.name} title={x.name} onClick={() => setAt(i)}><Pic x={x} lazy /></button></li>)}</ul>}
            <div className="pvc__cap">
              <div className="pvn" key={g.slug}><small>{p.presence?.game_slug === g.slug ? "Playing right now" : "Playing now"}</small><b>{g.name}</b>{facts.length > 0 && <p>{facts.map((f) => <span key={f.t} className={f.c ? `is-${f.c}` : undefined}>{f.t}</span>)}</p>}</div>
              <a className="pill" href={`${SITE}/games/${g.slug}`} data-peek="" onClick={soft}>Game details<span className="disc" aria-hidden="true" /></a>
            </div>
          </> : (
            <div className="pvc__off"><p>Nothing in play right now.</p><button type="button" className="pill" onClick={() => go("library")}>Open the collection<span className="disc" aria-hidden="true" /></button></div>
          )}
        </div>
        <div className="pvc__r">
          <Rank xp={xp} level={st.level} />
          <ul className="pvf">{figs.map((t) => <li key={t.id}><button type="button" onClick={() => go(t.id)} aria-label={`${t.label}: ${t.say}. ${t.note}. Open ${t.to}`}><small>{t.label}</small><b>{t.value}</b><em>{t.note}</em></button></li>)}</ul>
          <span className="pvc__m" aria-hidden="true"><i className={online ? "is-on" : undefined} /><u /><u /></span>
        </div>
      </div>
    </section>
  );
}
