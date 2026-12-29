"use client";
import { CharacterPick, Gate, Notice, useAccount, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { CONFIDENCE } from "./advisor";
import { Bar, Out, Pic } from "./Bits";
import { Page } from "./Frame";
import { ARMOUR, isAsc, nf, slotName, tierOf, TRINKETS } from "./hero";
import { RARITY } from "./rarity";
import refs from "./refs.json";
import type { Gw2Dashboard, Gw2Tonight } from "./types";

const emblem = (p: string | null | undefined) => p ? (refs.professions as Record<string, { icon: string }>)[p]?.icon : undefined;

/* The game's Hero window: what the character wears, piece by piece with its name, beside the figures that decide what to do next */
export function HeroPanel() {
  const { conn, setOpen } = useAccount(), q = useGw2<Gw2Dashboard>("/gw2/dashboard", { keep: true }), d = q.data, tonight = useGw2<Gw2Tonight>(d ? "/gw2/tonight?minutes=60" : null, { keep: true }).data;
  const cards = d?.cards, gear = cards?.gear ?? null, c = gear ? d!.account.featured_character : null;
  const regions = (cards?.masteries.regions ?? []).filter((r) => r.unspent > 0).length, free = cards?.masteries.unspent_total ?? 0, one = cards?.achievements.one_step_away ?? 0, unclaimed = cards?.vault?.unclaimed_acclaim ?? 0, fr = cards?.fractals ?? null, level = fr?.personal_level ?? d?.account.fractal_level ?? null;
  const steps = d ? [...d.advice.headline, ...d.advice.alternatives].slice(0, 4) : [], wins = (cards?.achievements.closest ?? []).slice(0, 4);

  const slot = (s: string) => {
    const i = gear!.items[s], gap = !isAsc(i);
    return (
      <li key={s} style={{ ["--q" as string]: i ? RARITY[i.rarity] : undefined }}>
        <span className="wear__p">{i?.icon ? <img src={i.icon} alt="" width={48} height={48} /> : null}</span>
        <div><small>{slotName(s)}</small><b>{i ? <Out w={i.wiki}>{i.name}</Out> : "Nothing equipped"}</b></div>
        {gap && <em>{i ? i.rarity : "Empty"}</em>}
      </li>
    );
  };
  const fig = (href: string, label: string, value: string | number, note: string) => <li><a href={href}><span>{label}<small>{note}</small></span><b>{value}</b></a></li>;

  return (
    <Page art="dashboard" on="Hero" hero="Overview" ad={!!d} icon={emblem(c?.profession)} title={gear?.character ?? d?.account.name ?? conn?.account_name ?? "Your hero"}
      line={!d ? null : !gear ? null : <>{c && `Level ${c.level} ${[c.race, c.profession].filter(Boolean).join(" ")}. `}{gear.crafting.length ? `Crafts as ${gear.crafting.join(" and ")}.` : "No crafting discipline is active, and ascended armour and weapons are crafted."}</>}
      side={d && gear && d.characters.length > 1 && <div className="gw__set"><CharacterPick auto list={d.characters} current={gear.character} label="Advice is about" line={(x) => `${x.name}, ${x.profession ?? "unknown profession"}, level ${x.level}`} /></div>}>
      {!d ? <Gate q={q} what="Your character's twelve worn pieces the way the game shows them, with the figures that matter beside them." /> : <>
        <Notice />
        <div className="gw__g">
          {!gear ? (
            <section className="pl c8"><h2>No character has been read</h2><p>That needs the characters and builds permissions on your key, and a full read.</p><button type="button" className="tyr__go" onClick={() => setOpen(true)}>See the connection</button></section>
          ) : (
            <section className="pl c8" aria-labelledby="hp-w">
              <div className="pl__h"><h2 id="hp-w">Worn now</h2><p>{gear.ascended_core} of {gear.core_slots} ascended</p></div>
              <div className="wear"><ol aria-label="Armour">{ARMOUR.map(slot)}</ol><ol aria-label="Back item and trinkets">{TRINKETS.map(slot)}</ol></div>
            </section>
          )}
          <section className="pl c4" aria-labelledby="hp-f">
            <h2 id="hp-f">Where it stands</h2>
            <ul className="figs">
              {fig("/gw2/masteries", "Mastery points", free, free ? `unspent across ${regions} ${regions === 1 ? "region" : "regions"}` : "none waiting to be spent")}
              {fig("/gw2/fractals", "Fractal level", level ?? "Not read", level ? `personal level, Tier ${tierOf(level)}` : "no fractals recorded")}
              {fig("/gw2/fractals", "Agony Resistance", fr ? `${fr.agony_resistance} / ${fr.tier_4_target}` : "Not read", !fr ? "it comes from the gear you wear" : fr.shortfall > 0 ? `${fr.shortfall} more for Tier 4` : "at the Tier 4 target")}
              {gear && fig("/gw2/ascended", "Ascended weapons", gear.weapon_slots ? `${gear.ascended_weapons} / ${gear.weapon_slots}` : "None", gear.weapon_slots ? "of the weapons carried" : "no weapons read")}
              {fig("/gw2/achievements", "One step from done", one, `of ${cards!.achievements.nearly_done} achievements past 80%`)}
              {unclaimed > 0 && fig("/gw2", "Unclaimed acclaim", unclaimed, "lost at the next reset")}
            </ul>
          </section>
          <section className="pl c4" aria-labelledby="hp-n">
            <h2 id="hp-n">Do next</h2>
            {steps.length === 0 ? <p>Nothing matched right now, which usually means your account is in good shape.</p> : <ol className="ls ls--n">{steps.map((s) => <li key={s.subject}><div><b>{s.title}</b><small>{CONFIDENCE[s.confidence]}{s.blockers.length ? ". Something stands in the way" : ""}</small></div></li>)}</ol>}
            <p className="tyr__lk"><a href="/gw2/next">All of them, explained</a></p>
          </section>
          <section className="pl c4" aria-labelledby="hp-t">
            <h2 id="hp-t">An hour tonight</h2>
            {!tonight ? <p role="status">Planning it</p> : tonight.plan.steps.length === 0 ? <p>Nothing fits an hour right now.</p> : <ol className="ls ls--n">{tonight.plan.steps.slice(0, 4).map((s) => <li key={s.subject}><div><b>{s.title}</b><small>{s.starts_at !== null && s.costs !== null ? `Minutes ${s.starts_at}–${s.starts_at + s.costs}` : "No estimate"}</small></div></li>)}</ol>}
            <p className="tyr__lk"><a href="/gw2">Open it on the map</a></p>
          </section>
          <section className="pl c4" aria-labelledby="hp-e">
            <h2 id="hp-e">Easy wins</h2>
            {wins.length === 0 ? <p>Nothing is close to finishing right now.</p> : <ul className="ls">{wins.map((w) => <li key={w.id}><Pic src={w.icon ?? "/gw2/achievements.webp"} /><div><b>{w.name ?? "Unnamed achievement"}</b><Bar a={w.current} b={w.max} /><small>{nf(w.current)} of {nf(w.max)}</small></div><em>{w.points ? `+${w.points} AP` : w.mastery_region ? "+1 mastery" : ""}</em></li>)}</ul>}
            <p className="tyr__lk"><a href="/gw2/achievements">Everything close to done</a></p>
          </section>
        </div>
        <RailAd />
      </>}
    </Page>
  );
}
