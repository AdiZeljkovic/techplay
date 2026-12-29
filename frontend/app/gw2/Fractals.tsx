"use client";
import { useAccount, Gate, Notice, useGw2 } from "./Account";
import { RailAd } from "./Ads";
import { Bar, Pic } from "./Bits";
import { Page } from "./Frame";
import { nf } from "./hero";
import { GroupRow, Wins } from "./Trophies";
import type { Gw2FractalDay, Gw2Fractals } from "./types";

const TIERS = [1, 2, 3, 4];

const DayList = ({ day }: { day: Gw2FractalDay }) => (
  <ul className="ls ls--n">
    {day.fractals.map((f) => <li key={f.name}><div><b>{f.name}</b></div><ol className="tr" aria-label="Tiers">{TIERS.map((t) => <li key={t} className={f.tiers.includes(t) ? "is-on" : ""}>T{t}</li>)}</ol></li>)}
    {day.recommended.length > 0 && <li><div><b>Recommended scales</b></div><em>{day.recommended.join(", ")}</em></li>}
    {day.other.map((o) => <li key={o}><div><b>{o}</b></div></li>)}
  </ul>
);

/* A hundred scales in four tiers, drawn as what they are. The player's level and today's recommended scales sit on the same line. */
export function Fractals() {
  const { chosen, choose, choosing } = useAccount(), q = useGw2<Gw2Fractals>("/gw2/fractals", { keep: true }), d = q.data;
  const level = d?.personal_level ?? null, tier = d?.tier ?? null, main = d?.character ?? null, target = d?.agony_target ?? 150, track = d?.attunement ?? null;
  const rec = new Set(d?.today?.today.recommended ?? []), next = track?.tiers.find((t) => !t.paid) ?? null;
  return (
    <Page art="fractals" on="Hero" hero="Fractals" ad={!!d} title={!d ? "Fractals of the Mists" : level ? `Fractal level ${level}, Tier ${tier}` : "No fractal run yet"} line={main ? (main.shortfall > 0 ? `${main.name} wears ${main.agony_resistance} Agony Resistance. Tier 4 asks for ${target}, ${main.shortfall} to go.` : `${main.name} wears ${main.agony_resistance} Agony Resistance, enough for Tier 4.`) : d ? "No character has been read yet." : "Your level, the Agony Resistance you wear, and today's fractals."}>
      {!d ? <Gate q={q} what="Your fractal level on the hundred scales, the Agony Resistance each character wears, and today's fractals." /> : <>
        <Notice />
        <div className="gw__g">
          <section className="pl" aria-labelledby="tyr-sc">
            <div className="pl__h"><h2 id="tyr-sc">The hundred scales</h2>{rec.size > 0 && <p><i className="key" />Recommended today: {[...rec].join(", ")}</p>}</div>
            <div className="scs" role="img" aria-label={`Scales 1 to 100 in four tiers.${level ? ` You are at ${level}.` : ""}${rec.size ? ` Recommended today: ${[...rec].join(", ")}.` : ""}`}>
              {Array.from({ length: 100 }, (_, i) => i + 1).map((n) => <i key={n} className={`${level && n <= level ? "is-have" : ""}${n === level ? " is-here" : ""}${rec.has(n) ? " is-rec" : ""}`} />)}
            </div>
            <ul className="scs__t" aria-hidden="true">{TIERS.map((t) => <li key={t} className={t === tier ? "is-on" : ""}>Tier {t}{t === tier && level ? `, you are at ${level}` : ""}</li>)}</ul>
            <p className="tyr__fine">The game does not publish the Agony Resistance each scale recommends, so only the Tier 4 target is shown.</p>
          </section>

          <section className="pl c4" aria-labelledby="tyr-td"><h2 id="tyr-td">Today&apos;s fractals</h2>{d.today ? <DayList day={d.today.today} /> : <p>We have not read the game&apos;s daily list yet. It changes at 00:00 UTC.</p>}</section>
          <section className="pl c4" aria-labelledby="tyr-tm"><h2 id="tyr-tm">Tomorrow</h2>{d.today?.tomorrow ? <DayList day={d.today.tomorrow} /> : <p>The game has not said yet.</p>}</section>
          <section className="pl c4 is-lone"><h2>Wallet</h2>{!d.wallet ? <p>We have not read your wallet. It needs the wallet permission on your key.</p> : d.wallet.length === 0 ? <p>No fractal currency in it.</p> : <ul className="ls">{d.wallet.map((c) => <li key={c.id}><Pic src={c.icon} n={32} /><div><b>{c.name}</b></div><em>{nf(c.amount)}</em></li>)}</ul>}</section>

          <section className="pl c7" aria-labelledby="tyr-ar">
            <h2 id="tyr-ar">Agony Resistance</h2>
            <p className="tyr__fine">Every level 80, summed from the infusions each one wears. Tier 4 asks for {target}. Infusions only socket into ascended or legendary gear.</p>
            {d.characters.length === 0 ? <p>No level 80 has been read. That needs the characters and builds permissions on your key.</p> : <ul className="arl">{d.characters.map((c) => <li key={c.name}><button type="button" disabled={choosing} aria-pressed={main?.name === c.name} onClick={() => void choose(c.name)}><span><b>{c.name}</b><small>{c.profession ?? "Unknown profession"}, {c.ascended_core} of {c.core_slots} ascended</small></span><em>{c.agony_resistance} / {target}</em><Bar a={c.agony_resistance} b={target} /></button></li>)}</ul>}
            <p className="tyr__lk"><a href="/gw2/ascended">Open the ascended set</a>{chosen && <button type="button" disabled={choosing} onClick={() => void choose(null)}>Back to our pick</button>}</p>
          </section>
          <div className="gw__col c5">
            {track && (
              <section className="pl" aria-labelledby="tyr-at">
                <h2 id="tyr-at">{track.name}</h2>
                <p className="tyr__fine">{next ? `${track.paid} of ${track.total} tiers. The next costs ${next.cost} ${track.region ? `${track.region} ` : ""}mastery ${next.cost === 1 ? "point" : "points"}${track.unspent !== null ? `, and you have ${track.unspent} unspent` : ""}.` : "Every tier trained."}</p>
                <ol className="ls">{track.tiers.map((t, i) => <li key={i} title={t.description ?? undefined} className={t.paid || t === next ? "" : "is-dim"}><Pic src={t.icon} /><div><b>{t.name ?? `Tier ${i + 1}`}</b></div><em>{t.paid ? <span className="is-ok">Trained</span> : `${t.cost} ${t.cost === 1 ? "point" : "points"}`}</em></li>)}</ol>
              </section>
            )}
            {d.guides.length > 0 && <section className="pl"><h2>Guides</h2><p className="tyr__lk">{d.guides.map((g) => <a key={g.href} href={g.href}>{g.title}</a>)}</p></section>}
          </div>
          {d.closest.length > 0 && <section className="pl" aria-labelledby="tyr-fc"><h2 id="tyr-fc">Closest to done</h2><Wins list={d.closest} /></section>}
          {d.achievements && <section className="pl" aria-labelledby="tyr-fa"><h2 id="tyr-fa">Fractal achievements</h2><GroupRow g={d.achievements} open /></section>}
        </div>
        <RailAd />
      </>}
    </Page>
  );
}
