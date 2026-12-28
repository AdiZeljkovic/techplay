"use client";
import { useAccount, Gate, Notice, useGw2 } from "./Account";
import { RailAd, TopAd } from "./Ads";
import { Banner } from "./Frame";
import { nf } from "./hero";
import { GroupRow, Wins } from "./Trophies";
import type { Gw2FractalDay, Gw2Fractals } from "./types";

const TIERS = [1, 2, 3, 4];

const DayList = ({ day, quiet }: { day: Gw2FractalDay; quiet?: boolean }) => (
  <ul className={`tyr__day${quiet ? " is-quiet" : ""}`}>
    {day.fractals.map((f) => <li key={f.name}><b>{f.name}</b><ol aria-label="Tiers">{TIERS.map((t) => <li key={t} className={f.tiers.includes(t) ? "is-on" : ""}>T{t}</li>)}</ol></li>)}
    {day.recommended.length > 0 && <li><b>Recommended scales</b><p>{day.recommended.join(", ")}</p></li>}
    {day.other.map((o) => <li key={o}><b>{o}</b></li>)}
  </ul>
);

/* A hundred scales in four tiers, drawn as what they are. The player's level and today's recommended scales sit on the same line. */
export function Fractals() {
  const { chosen, choose, choosing } = useAccount(), q = useGw2<Gw2Fractals>("/gw2/fractals", { keep: true }), d = q.data;
  const level = d?.personal_level ?? null, tier = d?.tier ?? null, main = d?.character ?? null, target = d?.agony_target ?? 150, track = d?.attunement ?? null;
  const rec = new Set(d?.today?.today.recommended ?? []), next = track?.tiers.find((t) => !t.paid) ?? null;
  return (
    <main id="main" className="tyr">
      <Banner art="fractals" on="Hero" hero="Fractals" title={!d ? "Fractals of the Mists" : level ? `Fractal level ${level}, Tier ${tier}` : "No fractal run yet"} line={main ? (main.shortfall > 0 ? `${main.name} wears ${main.agony_resistance} Agony Resistance. Tier 4 asks for ${target}, ${main.shortfall} to go.` : `${main.name} wears ${main.agony_resistance} Agony Resistance, enough for Tier 4.`) : d ? "No character has been read yet." : "Your level, the Agony Resistance you wear, and today's fractals."} />
      {d && <TopAd />}
      <div className="wrap tyr__next">
        {!d ? <Gate q={q} what="Your fractal level on the hundred scales, the Agony Resistance each character wears, and today's fractals." /> : <>
          <Notice />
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
                {d.today ? <><DayList day={d.today.today} />{d.today.tomorrow && <><h3 className="tyr__h3">Tomorrow</h3><DayList day={d.today.tomorrow} quiet /></>}</> : <p className="tyr__none">We have not read the game's daily list yet. It changes at 00:00 UTC.</p>}
              </section>
              <section aria-labelledby="tyr-ar">
                <h2 id="tyr-ar" className="tyr__h">Agony Resistance</h2>
                <p className="tyr__fine">Every level 80, summed from the infusions each one wears. Tier 4 asks for {target}. <a href="/gw2/ascended">Ascended set</a></p>
                {d.characters.length === 0 ? <p className="tyr__none">No level 80 has been read. That needs the characters and builds permissions on your key.</p> : <ul className="tyr__arl">{d.characters.map((c) => <li key={c.name}><button type="button" disabled={choosing} aria-pressed={main?.name === c.name} onClick={() => void choose(c.name)}><span><b>{c.name}</b><small>{c.profession ?? "Unknown profession"}, {c.ascended_core} of {c.core_slots} ascended</small></span><i><u style={{ width: `${Math.min(100, c.agony_resistance / Math.max(1, target) * 100)}%` }} /></i><em>{c.agony_resistance} / {target}</em></button></li>)}</ul>}
                {chosen && <p className="tyr__lk"><button type="button" className="tyr__txt" disabled={choosing} onClick={() => void choose(null)}>Back to our pick</button></p>}
              </section>
              {track && (
                <section aria-labelledby="tyr-at">
                  <h2 id="tyr-at" className="tyr__h">{track.name}</h2>
                  <p className="tyr__fine">{next ? `${track.paid} of ${track.total} tiers. The next costs ${next.cost} ${track.region ? `${track.region} ` : ""}mastery ${next.cost === 1 ? "point" : "points"}${track.unspent !== null ? `, and you have ${track.unspent} unspent` : ""}.` : "Every tier trained."}</p>
                  <ol className="tyr__att">{track.tiers.map((t, i) => <li key={i} title={t.description ?? undefined} className={t.paid ? "is-have" : t === next ? "is-next" : ""}>{t.icon ? <img src={t.icon} alt="" width={48} height={48} loading="lazy" /> : <span />}<b>{t.name ?? `Tier ${i + 1}`}</b><small>{t.paid ? "Trained" : `${t.cost} ${t.cost === 1 ? "point" : "points"}`}</small></li>)}</ol>
                </section>
              )}
              {d.closest.length > 0 && <section aria-labelledby="tyr-fc"><h2 id="tyr-fc" className="tyr__h">Closest to done</h2><Wins list={d.closest} /></section>}
              {d.achievements && <section aria-labelledby="tyr-fa"><h2 id="tyr-fa" className="tyr__h">Fractal achievements</h2><GroupRow g={d.achievements} open /></section>}
            </div>
            <div>
              <section className="tyr__sec"><h2>Wallet</h2>{!d.wallet ? <p>We have not read your wallet. It needs the wallet permission on your key.</p> : d.wallet.length === 0 ? <p>No fractal currency in it.</p> : <ul className="tyr__wal">{d.wallet.map((c) => <li key={c.id}>{c.icon ? <img src={c.icon} alt="" width={32} height={32} /> : <span />}<span>{c.name}</span><b>{nf(c.amount)}</b></li>)}</ul>}</section>
              {main && <section className="tyr__sec tyr__gap"><h2>{main.name}'s gear</h2><p>{main.ascended_core} of {main.core_slots} core slots are ascended. Infusions only socket into ascended or legendary gear.</p><p className="tyr__lk"><a href="/gw2/ascended">Open the ascended set</a></p></section>}
              {d.guides.length > 0 && <section className="tyr__sec tyr__gap"><h2>Guides</h2><p className="tyr__lk">{d.guides.map((g) => <a key={g.href} href={g.href}>{g.title}</a>)}</p></section>}
              <RailAd />
            </div>
          </div>
        </>}
      </div>
    </main>
  );
}