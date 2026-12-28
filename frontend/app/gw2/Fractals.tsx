"use client";
import { useMemo } from "react";
import { useAccount } from "./Account";
import { Banner, SampleNote } from "./Frame";
import { ascended, CORE, tierOf } from "./hero";
import refs from "./refs.json";
import { count, GroupRow, useAch } from "./Trophies";

export type Day = { fractals: { name: string; tiers: number[] }[]; recommended: number[]; other: string[] };
const TIERS = [1, 2, 3, 4], TARGET = 150, nf = (n: number) => n.toLocaleString("en-GB");

const DayList = ({ day, quiet }: { day: Day; quiet?: boolean }) => (
  <ul className={`tyr__day${quiet ? " is-quiet" : ""}`}>
    {day.fractals.map((f) => <li key={f.name}><b>{f.name}</b><ol aria-label="Tiers">{TIERS.map((t) => <li key={t} className={f.tiers.includes(t) ? "is-on" : ""}>T{t}</li>)}</ol></li>)}
    {day.recommended.length > 0 && <li><b>Recommended scales</b><p>{day.recommended.join(", ")}</p></li>}
    {day.other.map((o) => <li key={o}><b>{o}</b></li>)}
  </ul>
);

/* A hundred scales in four tiers, drawn as what they are. The player's level and today's recommended scales sit on the same line. */
export function Fractals({ today, tomorrow }: { today: Day | null; tomorrow: Day | null }) {
  const { snap, main, setMain, chosen } = useAccount(), h = snap.hero, level = h?.fractal ?? null, tier = tierOf(level);
  const { f, rows } = useAch();
  const group = useMemo(() => f && rows ? count(f, rows).groups.find((g) => /fractals of the mists/i.test(g.name)) : null, [f, rows]);
  const track = snap.tracks.find((t) => t.name === "Fractal Attunement"), unspent = (() => { const r = snap.regions.find((x) => x.region === track?.region); return r ? r.earned - r.spent : null; })();
  const lv80 = (h?.chars ?? []).filter((c) => c.level === 80).sort((a, b) => b.agony - a.agony), rec = new Set(today?.recommended ?? []), next = track && track.paid < track.costs.length ? track.costs[track.paid] : null;
  return (
    <main id="main" className="tyr">
      <Banner art="fractals" on="Hero" hero="Fractals" title={level ? `Fractal level ${level}, Tier ${tier}` : "No fractal run yet"} line={main ? (main.agony < TARGET ? `${main.name} wears ${main.agony} Agony Resistance. Tier 4 asks for ${TARGET}, ${TARGET - main.agony} to go.` : `${main.name} wears ${main.agony} Agony Resistance, enough for Tier 4.`) : "No character has been read yet."} />
      <div className="wrap tyr__next">
        <SampleNote />
        <section aria-labelledby="tyr-sc" className="tyr__scw">
          <h2 id="tyr-sc" className="tyr__h">The hundred scales</h2>
          <div className="tyr__sc" role="img" aria-label={`Scales 1 to 100 in four tiers.${level ? ` You are at ${level}.` : ""}${rec.size ? ` Recommended today: ${[...rec].join(", ")}.` : ""}`}>
            {Array.from({ length: 100 }, (_, i) => i + 1).map((n) => <i key={n} className={`${level && n <= level ? "is-have" : ""}${n === level ? " is-here" : ""}${rec.has(n) ? " is-rec" : ""}`} />)}
          </div>
          <ul className="tyr__sct" aria-hidden="true">{TIERS.map((t) => <li key={t} className={t === tier ? "is-on" : ""}>Tier {t}</li>)}</ul>
          <p className="tyr__fine">{rec.size > 0 ? "Gold marks today's recommended scales. " : ""}The game does not publish the Agony Resistance each scale recommends, so only the Tier 4 target is shown.</p>
        </section>

        <div className="tyr__two">
          <div className="tyr__stack">
            <section aria-labelledby="tyr-td">
              <h2 id="tyr-td" className="tyr__h">Today's fractals</h2>
              {today ? <><DayList day={today} />{tomorrow && <><h3 className="tyr__h3">Tomorrow</h3><DayList day={tomorrow} quiet /></>}</> : <p className="tyr__none">The game's daily list did not answer. It changes at 00:00 UTC.</p>}
            </section>
            <section aria-labelledby="tyr-ar">
              <h2 id="tyr-ar" className="tyr__h">Agony Resistance</h2>
              <p className="tyr__fine">Every level 80, summed from the infusions each one wears. Tier 4 asks for {TARGET}. <a href="/gw2/ascended">Ascended set</a></p>
              {lv80.length === 0 ? <p className="tyr__none">No level 80 has been read.</p> : <ul className="tyr__arl">{lv80.map((c) => <li key={c.name}><button type="button" aria-pressed={main?.name === c.name} onClick={() => setMain(c.name)}><span><b>{c.name}</b><small>{c.profession}, {ascended(c)} of {CORE.length} ascended</small></span><i><u style={{ width: `${Math.min(100, c.agony / TARGET * 100)}%` }} /></i><em>{c.agony} / {TARGET}</em></button></li>)}</ul>}
              {chosen && <p className="tyr__lk"><button type="button" className="tyr__txt" onClick={() => setMain(null)}>Back to our pick</button></p>}
            </section>
            {track && (
              <section aria-labelledby="tyr-at">
                <h2 id="tyr-at" className="tyr__h">{track.name}</h2>
                <p className="tyr__fine">{next !== null ? `${track.paid} of ${track.costs.length} tiers. The next costs ${next} ${track.region} mastery ${next === 1 ? "point" : "points"}${unspent !== null ? `, and you have ${unspent} unspent` : ""}.` : "Every tier trained."}</p>
                <ol className="tyr__att">{track.names.map((n, i) => <li key={n} className={i < track.paid ? "is-have" : i === track.paid ? "is-next" : ""}>{track.icons[i] ? <img src={track.icons[i] as string} alt="" width={48} height={48} loading="lazy" /> : <span />}<b>{n}</b><small>{i < track.paid ? "Trained" : `${track.costs[i]} ${track.costs[i] === 1 ? "point" : "points"}`}</small></li>)}</ol>
              </section>
            )}
            <section aria-labelledby="tyr-fa">
              <h2 id="tyr-fa" className="tyr__h">Fractal achievements</h2>
              {group ? <GroupRow g={group} open /> : <p className="tyr__none" role="status">Reading the catalogue</p>}
            </section>
          </div>
          <div>
            <section className="tyr__sec"><h2>Wallet</h2>{h?.wallet ? <ul className="tyr__wal">{refs.currencies.map((c) => <li key={c.id}><img src={c.icon} alt="" width={32} height={32} /><span>{c.name}</span><b>{nf(h.wallet![c.id] ?? 0)}</b></li>)}</ul> : <p>Your key does not include the wallet permission.</p>}</section>
            {main && <section className="tyr__sec tyr__gap"><h2>{main.name}'s gear</h2><p>{ascended(main)} of {CORE.length} core slots are ascended. Infusions only socket into ascended or legendary gear.</p><p className="tyr__lk"><a href="/gw2/ascended">Open the ascended set</a></p></section>}
            <section className="tyr__sec tyr__gap"><h2>Guides</h2><p className="tyr__lk"><a href="/gw2/fractals/agony-resistance">Agony Resistance, and how much you actually need</a></p></section>
          </div>
        </div>
      </div>
    </main>
  );
}
