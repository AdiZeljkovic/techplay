"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTick } from "@/components/GameUi";
import { useAccount } from "./Account";
import { advise, CONFIDENCE, plan } from "./advisor";
import { HeroTabs, SampleNote, Tabs } from "./Frame";
import { ARMOUR, ascended, CORE, isAsc, slotName, tierOf, TRINKETS, type Char } from "./hero";
import { RARITY } from "./rarity";
import refs from "./refs.json";

const nf = (n: number) => n.toLocaleString("en-GB");
const emblem = (p: string | null) => p ? (refs.professions as Record<string, { icon: string }>)[p]?.icon : undefined;

/* The game's Hero window. Twelve worn pieces read faster than twelve words: a player sees pink for ascended and orange for exotic before any label. */
export function HeroPanel() {
  const { snap, main, setMain, chosen, setOpen } = useAccount(), h = snap.hero;
  const [at, setAt] = useState<string | null>(null);
  const { play } = useTick();
  const steps = useMemo(() => advise(snap).steps, [snap]), tonight = useMemo(() => plan(advise(snap, { minutes: 60 }).steps, 60), [snap]);
  const live = useRef(at); live.current = at;
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || document.querySelector("dialog[open]")) return;
      const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); const i = live.current ? CORE.indexOf(live.current) : -1; setAt(CORE[(i + d + CORE.length) % CORE.length]); play(520); } else if (e.key === "Escape") setAt(null);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [play]);

  const c: Char | undefined = main, cur = at && c ? c.gear[at] : null;
  const regions = snap.regions.filter((r) => r.earned > r.spent), free = regions.reduce((n, r) => n + r.earned - r.spent, 0), one = snap.nearly.filter((x) => x.max - x.current === 1).length;
  const unclaimed = (snap.vault ?? []).filter((o) => o.current >= o.target && !o.claimed).reduce((n, o) => n + o.acclaim, 0);

  const slot = (s: string) => {
    const i = c?.gear[s], gap = !isAsc(i);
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
          {!c ? (
            <div className="tyr__noc"><h1>{snap.who}</h1><p>No character has been read. Your key needs the characters and builds permissions.</p><button type="button" className="tyr__go" onClick={() => setOpen(true)}>Change the key</button></div>
          ) : (
            <div className="tyr__doll">
              <ol className="tyr__col" aria-label="Armour">{ARMOUR.map(slot)}</ol>
              <div className="tyr__who2">
                {emblem(c.profession) && <img src={emblem(c.profession)} alt="" width={96} height={96} />}
                <h1>{c.name}</h1>
                <p>Level {c.level} {c.race} {c.profession}</p>
                {(h?.chars.length ?? 0) > 1 && <label className="tyr__pick"><span>Advice is about</span><select value={chosen ?? ""} onChange={(e) => setMain(e.target.value || null)}><option value="">Our pick, by level and gear</option>{h!.chars.map((x) => <option key={x.name} value={x.name}>{x.name}, {x.profession}, level {x.level}</option>)}</select></label>}
                {at ? (
                  <div className="tyr__it" aria-live="polite"><small>{slotName(at)}</small>{cur ? <><b style={{ color: RARITY[cur.rarity] }}>{cur.name}</b><span>{cur.rarity}{isAsc(cur) ? "" : ", below ascended"}</span></> : <b>Nothing equipped</b>}</div>
                ) : (
                  <ul className="tyr__sheet">
                    <li><a href="/gw2/database/masteries"><span>Mastery points</span><b>{free} {free ? "unspent" : "spare"}</b><small>{free ? `across ${regions.length} ${regions.length === 1 ? "region" : "regions"}` : "nothing waiting to be spent"}</small></a></li>
                    <li><a href="/gw2/fractals"><span>Fractal level</span><b>{h?.fractal ?? "Not read"}</b><small>{h?.fractal ? `personal level, Tier ${tierOf(h.fractal)}` : "no fractals recorded"}</small></a></li>
                    <li><a href="/gw2/fractals"><span>Agony Resistance</span><b>{c.agony} / 150</b><small>{c.agony < 150 ? `${150 - c.agony} more for the Tier 4 target` : "at the Tier 4 target"}</small></a></li>
                    <li><a href="/gw2/ascended"><span>Ascended gear</span><b>{ascended(c)} / {CORE.length}</b><small>{c.weapons[0]} of {c.weapons[1]} weapons</small></a></li>
                    <li><a href="/gw2/achievements"><span>Nearly done</span><b>{one}</b><small>{one === 1 ? "achievement" : "achievements"} one step away, of {snap.nearly.length} past 80%</small></a></li>
                    {unclaimed > 0 && <li><a href="/gw2"><span>Unclaimed</span><b>{unclaimed} acclaim</b><small>earned and lost at the next reset</small></a></li>}
                  </ul>
                )}
              </div>
              <ol className="tyr__col" aria-label="Back item and trinkets">{TRINKETS.map(slot)}</ol>
            </div>
          )}
        </div>
      </section>

      <div className="wrap tyr__below">
        <SampleNote />
        {c && <p className="tyr__craft">{c.crafting.filter((x) => x.active).length ? <>Crafting: {c.crafting.filter((x) => x.active).map((x) => `${x.discipline} ${x.rating}`).join(", ")}</> : "No crafting discipline is active on this character. Ascended armour and weapons are crafted."}</p>}
        <div className="tyr__cols">
          <section className="tyr__sec">
            <h2>Recommended next steps</h2>
            {steps.length === 0 ? <p>Nothing matched right now, which usually means your account is in good shape.</p> : <ul className="tyr__ex">{steps.slice(0, 3).map((s) => <li key={s.subject}><b>{s.title}</b><small>{CONFIDENCE[s.confidence]}{s.blockers.length ? ". Something stands in the way" : ""}</small></li>)}</ul>}
            <p className="tyr__lk"><a href="/gw2/next">See them all</a></p>
          </section>
          <section className="tyr__sec">
            <h2>Tonight</h2>
            <p className="tyr__sub">An hour, built from what this account still has open.</p>
            {tonight.steps.length === 0 ? <p>Nothing fits an hour right now.</p> : <ol className="tyr__ex">{tonight.steps.slice(0, 4).map((s) => <li key={s.subject}><b>{s.title}</b><small>{s.start !== null && s.cost !== null ? `${s.start}–${s.start + s.cost} min` : "No estimate"}</small></li>)}</ol>}
            <p className="tyr__lk"><a href="/gw2">Open the map</a></p>
          </section>
          <section className="tyr__sec">
            <h2>Easy wins</h2>
            <p className="tyr__sub">{one ? `${one} ${one === 1 ? "achievement is" : "achievements are"} a single step from done.` : "The achievements closest to finishing."}</p>
            {snap.nearly.length === 0 ? <p>Nothing is close to finishing right now.</p> : <ul className="tyr__win">{snap.nearly.slice(0, 4).map((w) => { const left = (w.steps ?? []).filter((t, i) => t && !w.done.includes(i)); return <li key={w.id}><img src={w.icon ?? "/gw2/achievements.webp"} alt="" width={40} height={40} loading="lazy" /><div><b>{w.name}</b><small>{left[0] ?? w.requirement}</small></div><em>{w.points ? `+${w.points} AP` : ""}{w.region ? <i>+1 mastery point</i> : null}<u>{nf(w.current)}/{nf(w.max)}</u></em></li>; })}</ul>}
          </section>
        </div>
      </div>
    </main>
  );
}
