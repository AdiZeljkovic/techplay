"use client";
import { useEffect, useRef, useState } from "react";
import { useTick } from "@/components/GameUi";
import { CharacterPick, Gate, Notice, useAccount, useGw2 } from "./Account";
import { RailAd, TopAd } from "./Ads";
import { CONFIDENCE } from "./advisor";
import { HeroTabs, Tabs } from "./Frame";
import { ARMOUR, CORE, isAsc, nf, slotName, tierOf, TRINKETS } from "./hero";
import { RARITY } from "./rarity";
import refs from "./refs.json";
import type { Gw2Dashboard, Gw2Tonight } from "./types";

const emblem = (p: string | null) => p ? (refs.professions as Record<string, { icon: string }>)[p]?.icon : undefined;
type Worn = { id?: number; name: string; icon: string | null; rarity: string };

/* The game's Hero window. Twelve worn pieces read faster than twelve words: a player sees pink for ascended and orange for exotic before any label. */
export function HeroPanel() {
  const { conn, setOpen } = useAccount(), q = useGw2<Gw2Dashboard>("/gw2/dashboard", { keep: true }), d = q.data, tonight = useGw2<Gw2Tonight>(d ? "/gw2/tonight?minutes=60" : null, { keep: true }).data;
  const [at, setAt] = useState<string | null>(null);
  const { play } = useTick();
  const gear = d?.cards?.gear ?? null, c = gear ? d!.account.featured_character : null;
  const live = useRef({ at, on: !!gear }); live.current = { at, on: !!gear };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!live.current.on || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || document.querySelector("dialog[open]")) return;
      const s = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
      if (s) { e.preventDefault(); const i = live.current.at ? CORE.indexOf(live.current.at) : -1; setAt(CORE[(i + s + CORE.length) % CORE.length]); play(520); } else if (e.key === "Escape") setAt(null);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [play]);

  const items: Record<string, Worn | undefined> = gear?.items ?? {}, cur = at ? items[at] : undefined;
  const cards = d?.cards, regions = (cards?.masteries.regions ?? []).filter((r) => r.unspent > 0), free = cards?.masteries.unspent_total ?? 0, one = cards?.achievements.one_step_away ?? 0, unclaimed = cards?.vault?.unclaimed_acclaim ?? 0, fr = cards?.fractals ?? null, level = fr?.personal_level ?? d?.account.fractal_level ?? null;
  const steps = d ? [...d.advice.headline, ...d.advice.alternatives].slice(0, 3) : [], wins = cards?.achievements.closest ?? [];

  const slot = (s: string) => {
    const i = items[s], gap = !isAsc(i);
    return (
      <li key={s} className={`tyr__sl${at === s ? " is-on" : ""}${gap ? " is-gap" : ""}${i ? "" : " is-empty"}`} style={{ ["--q" as string]: i ? RARITY[i.rarity] : undefined }}>
        <button type="button" aria-label={`${slotName(s)}: ${i ? `${i.name}, ${i.rarity}` : "nothing equipped"}`} aria-pressed={at === s} onMouseEnter={() => setAt(s)} onFocus={() => setAt(s)} onClick={() => { setAt(at === s ? null : s); play(520); }}>{i?.icon ? <img src={i.icon} alt="" width={64} height={64} /> : <span />}</button>
      </li>
    );
  };

  return (
    <main id="main" className="tyr">
      <section className="tyr__hs">
        <img className="tyr__hbg" src="/gw2/dashboard.webp" alt="" />
        <small className="tyr__cr">Art © ArenaNet</small>
        <div className="wrap tyr__hin">
          <Tabs on="Hero" /><HeroTabs on="Overview" />
          {!d ? (
            <div className="tyr__noc"><h1>{conn?.account_name ?? "Your hero"}</h1><Gate q={q} what="Your character's twelve worn pieces the way the game shows them, with the figures that matter beside them." /></div>
          ) : !gear ? (
            <div className="tyr__noc"><h1>{d.account.name}</h1><p>No character has been read. That needs the characters and builds permissions on your key, and a full read.</p><button type="button" className="tyr__go" onClick={() => setOpen(true)}>See the connection</button></div>
          ) : (
            <div className="tyr__doll">
              <ol className="tyr__col" aria-label="Armour">{ARMOUR.map(slot)}</ol>
              <div className="tyr__who2">
                {emblem(c?.profession ?? null) && <img src={emblem(c?.profession ?? null)} alt="" width={96} height={96} />}
                <h1>{gear.character}</h1>
                {c && <p>Level {c.level} {[c.race, c.profession].filter(Boolean).join(" ")}</p>}
                {d.characters.length > 1 && <div className="tyr__pick"><CharacterPick auto list={d.characters} current={gear.character} label="Advice is about" line={(x) => `${x.name}, ${x.profession ?? "unknown profession"}, level ${x.level}`} /></div>}
                {at ? (
                  <div className="tyr__it" aria-live="polite"><small>{slotName(at)}</small>{cur ? <><b style={{ color: RARITY[cur.rarity] }}>{cur.name}</b><span>{cur.rarity}{isAsc(cur) ? "" : ", below ascended"}</span></> : <b>Nothing equipped</b>}</div>
                ) : (
                  <ul className="tyr__sheet">
                    <li><a href="/gw2/masteries"><span>Mastery points</span><b>{free} {free ? "unspent" : "spare"}</b><small>{free ? `across ${regions.length} ${regions.length === 1 ? "region" : "regions"}` : "nothing waiting to be spent"}</small></a></li>
                    <li><a href="/gw2/fractals"><span>Fractal level</span><b>{level ?? "Not read"}</b><small>{level ? `personal level, Tier ${tierOf(level)}` : "no fractals recorded"}</small></a></li>
                    <li><a href="/gw2/fractals"><span>Agony Resistance</span><b>{fr ? `${fr.agony_resistance} / ${fr.tier_4_target}` : "Not read"}</b><small>{!fr ? "it comes from the gear you wear" : fr.shortfall > 0 ? `${fr.shortfall} more for the Tier 4 target` : "at the Tier 4 target"}</small></a></li>
                    <li><a href="/gw2/ascended"><span>Ascended gear</span><b>{gear.ascended_core} / {gear.core_slots}</b><small>{gear.weapon_slots ? `${gear.ascended_weapons} of ${gear.weapon_slots} weapons` : "no weapons read"}</small></a></li>
                    <li><a href="/gw2/achievements"><span>Nearly done</span><b>{one}</b><small>{one === 1 ? "achievement" : "achievements"} one step away, of {cards!.achievements.nearly_done} past 80%</small></a></li>
                    {unclaimed > 0 && <li><a href="/gw2"><span>Unclaimed</span><b>{unclaimed} acclaim</b><small>earned and lost at the next reset</small></a></li>}
                  </ul>
                )}
              </div>
              <ol className="tyr__col" aria-label="Back item and trinkets">{TRINKETS.map(slot)}</ol>
            </div>
          )}
        </div>
      </section>

      {d && <>
        <TopAd />
        <div className="wrap tyr__below">
          <Notice />
          {gear && <p className="tyr__craft">{gear.crafting.length ? <>Crafting: {gear.crafting.join(", ")}</> : "No crafting discipline is active on this character. Ascended armour and weapons are crafted."}</p>}
          <div className="tyr__cols">
            <section className="tyr__sec">
              <h2>Recommended next steps</h2>
              {steps.length === 0 ? <p>Nothing matched right now, which usually means your account is in good shape.</p> : <ul className="tyr__ex">{steps.map((s) => <li key={s.subject}><b>{s.title}</b><small>{CONFIDENCE[s.confidence]}{s.blockers.length ? ". Something stands in the way" : ""}</small></li>)}</ul>}
              <p className="tyr__lk"><a href="/gw2/next">See them all</a></p>
            </section>
            <section className="tyr__sec">
              <h2>Tonight</h2>
              <p className="tyr__sub">An hour, built from what this account still has open.</p>
              {!tonight ? <p role="status">Planning it</p> : tonight.plan.steps.length === 0 ? <p>Nothing fits an hour right now.</p> : <ol className="tyr__ex">{tonight.plan.steps.slice(0, 4).map((s) => <li key={s.subject}><b>{s.title}</b><small>{s.starts_at !== null && s.costs !== null ? `${s.starts_at}–${s.starts_at + s.costs} min` : "No estimate"}</small></li>)}</ol>}
              <p className="tyr__lk"><a href="/gw2">Open the map</a></p>
            </section>
            <section className="tyr__sec">
              <h2>Easy wins</h2>
              <p className="tyr__sub">{one ? `${one} ${one === 1 ? "achievement is" : "achievements are"} a single step from done.` : "The achievements closest to finishing."}</p>
              {wins.length === 0 ? <p>Nothing is close to finishing right now.</p> : <ul className="tyr__win">{wins.slice(0, 4).map((w) => <li key={w.id}><img src={w.icon ?? "/gw2/achievements.webp"} alt="" width={40} height={40} loading="lazy" /><div><b>{w.name ?? "Unnamed achievement"}</b><small>{w.steps_remaining[0] ?? w.requirement}</small></div><em>{w.points ? `+${w.points} AP` : ""}{w.mastery_region ? <i>+1 mastery point</i> : null}<u>{nf(w.current)}/{nf(w.max)}</u></em></li>)}</ul>}
            </section>
          </div>
          <RailAd />
        </div>
      </>}
    </main>
  );
}