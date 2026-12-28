"use client";
import { EXTRA, useAccount } from "./Account";
import { Banner, SampleNote } from "./Frame";
import { coin } from "./hero";
import type { Leg } from "./Legendary";
import products from "./products.json";

type P = { key: string; name: string; kind: string; access_flags: string[]; included_with: string[]; is_free: boolean; grants: string | null; grants_source_url: string | null; grants_source_label: string | null; note: string | null; source_url: string | null; source_label: string | null };
const nf = (n: number) => n.toLocaleString("en-GB");
const LABELS = { skins: "Wardrobe skins", minis: "Miniatures", outfits: "Outfits", titles: "Titles" } as const;

/* Port of Ownership: `access` is incomplete in two documented ways, so what cannot be told is shown as unknown, never as not owned */
function own(access: string[] | null) {
  const list = products as P[], o: Record<string, { owned: boolean | null; how: string | null; with?: string[] }> = {};
  for (const p of list) {
    if (p.is_free) o[p.key] = { owned: true, how: "free" };
    else if (p.access_flags?.length) o[p.key] = access === null ? { owned: null, how: null } : { owned: p.access_flags.some((f) => access.includes(f)), how: "access" };
    else if (!p.included_with?.length) o[p.key] = { owned: null, how: "unknown" };
  }
  for (const p of list) {
    if (!p.included_with?.length || o[p.key]) continue;
    const any = p.included_with.filter((k) => o[k]?.owned === true), unknown = p.included_with.some((k) => o[k]?.owned === null);
    o[p.key] = any.length ? { owned: true, how: "included", with: any } : { owned: unknown ? null : false, how: "included" };
  }
  return list.map((p) => ({ ...p, ...o[p.key] }));
}

export function Ledger({ legendary }: { legendary: Leg[] }) {
  const { snap, setOpen, perms } = useAccount(), h = snap.hero, list = own(h?.access ?? null), name = (k: string) => (products as P[]).find((p) => p.key === k)?.name ?? k;
  const label = (p: ReturnType<typeof own>[number]) => p.owned === null ? (p.how === "unknown" ? "the game does not say" : "unknown") : !p.owned ? "not owned" : p.how === "free" ? "free" : p.how === "included" ? `comes with ${(p.with ?? []).map(name).join(" and ")}` : "owned";
  const came = list.filter((p) => p.owned && (p.how === "included" || (p.how === "free" && p.kind === "living_world")));
  const arm = h?.armory ? legendary.filter((l) => (h.armory![l.id] ?? 0) > 0) : null, inBuy = (h?.tp?.buys ?? []).reduce((n, b) => n + (b.price ?? 0) * (b.quantity ?? 1), 0), listed = (h?.tp?.sells ?? []).reduce((n, b) => n + (b.price ?? 0) * (b.quantity ?? 1), 0);
  return (
    <main id="main" className="tyr">
      <Banner art="account" on="Hero" hero="Account" title={snap.who} line={snap.source === "key" ? "Read just now, from your key." : "What the account holds, and what the key can see."} />
      <div className="wrap tyr__next">
        <SampleNote />
        <ul className="tyr__facts"><li><b>{arm ? `${arm.length} / ${legendary.length}` : "Not shared"}</b><span>legendaries in the armory</span></li><li><b>{h?.collections ? `${nf(h.collections.skins[0])} / ${nf(h.collections.skins[1])}` : "Not shared"}</b><span>wardrobe skins</span></li><li><b>{h?.tp ? coin(h.tp.coins) : "Not shared"}</b><span>waiting at the trading post</span></li></ul>
        <div className="tyr__two">
          <div className="tyr__stack">
            <section aria-labelledby="tyr-own">
              <h2 id="tyr-own" className="tyr__h">What you own</h2>
              <p className="tyr__fine">What the game reports, what came with it, and what it does not say.</p>
              {came.length > 0 && <p className="tyr__sub2">Since 13 October 2026 these come with what you have, or are free: {came.map((p) => p.name).join(", ")}.</p>}
              <ul className="tyr__own">{list.map((p) => <li key={p.key} className={p.owned === true ? "is-yes" : p.owned === null ? "is-q" : "is-no"}><i aria-hidden="true">{p.owned === true ? "✓" : p.owned === null ? "?" : "–"}</i><div><b>{p.name}</b><small>{label(p)}</small>{p.grants && <p>{p.grants}{p.grants_source_url && <> <a href={p.grants_source_url} target="_blank" rel="nofollow noopener noreferrer">Source</a></>}</p>}{p.note && <p>{p.note}{p.source_url && <> <a href={p.source_url} target="_blank" rel="nofollow noopener noreferrer">Source</a></>}</p>}</div></li>)}</ul>
            </section>
            <section aria-labelledby="tyr-arm">
              <h2 id="tyr-arm" className="tyr__h">Legendary armory</h2>
              {!arm ? <p className="tyr__none">Your key does not include the unlocks permission, or we have not read it yet.</p> : arm.length === 0 ? <p className="tyr__none">No legendaries in the armory yet. <a href="/gw2/legendary">See what each one takes</a></p> : <><ul className="tyr__win2">{arm.map((l) => <li key={l.id}>{l.icon ? <img src={l.icon} alt="" width={40} height={40} loading="lazy" /> : <span />}<div><small>{l.subtype ?? l.type}</small><b>{l.name}</b><em>{h!.armory![l.id]} / {l.max}</em></div></li>)}</ul><p className="tyr__fine">The second figure is how many the armory can use. Rings and accessories take two, some weapons more. <a href="/gw2/legendary">Every legendary</a></p></>}
            </section>
            <section aria-labelledby="tyr-tp">
              <h2 id="tyr-tp" className="tyr__h">Trading post</h2>
              {!h?.tp ? <p className="tyr__none">Your key does not include the tradingpost permission, or we have not read it yet.</p> : (
                <>
                  <ul className="tyr__facts tyr__f4"><li><b>{coin(h.tp.coins)}</b><span>waiting at the counter</span></li><li><b>{h.tp.waiting.length}</b><span>item stacks waiting</span></li><li><b>{coin(inBuy)}</b><span>held in {h.tp.buys.length} buy orders</span></li><li><b>{coin(listed)}</b><span>listed in {h.tp.sells.length} sell orders, before the trading post's cut</span></li></ul>
                  {h.tp.waiting.length > 0 && <ul className="tyr__win2">{h.tp.waiting.map((i) => <li key={i.id}>{i.icon ? <img src={i.icon} alt="" width={40} height={40} loading="lazy" /> : <span />}<div><b>{i.count}× {i.name}</b></div></li>)}</ul>}
                  <p className="tyr__fine">We do not say whether you have been undercut. The market moves faster than our prices.</p>
                </>
              )}
            </section>
            <section aria-labelledby="tyr-co">
              <h2 id="tyr-co" className="tyr__h">Collections</h2>
              {!h?.collections ? <p className="tyr__none">Your key does not include the unlocks permission, or we have not read your collections yet.</p> : (
                <>
                  <ul className="tyr__pr tyr__pr4">{(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => <li key={k}><span>{LABELS[k]}</span><b>{nf(h.collections![k][0])} / {nf(h.collections![k][1])}</b><i><u style={{ width: `${h.collections![k][0] / Math.max(1, h.collections![k][1]) * 100}%` }} /></i></li>)}</ul>
                  {h.cheapest ? <div className="tyr__three">{(["skins", "minis", "outfits"] as const).map((k) => <div key={k}><h3 className="tyr__h3">Cheapest missing {LABELS[k].toLowerCase()}</h3>{h.cheapest![k].length === 0 ? <p className="tyr__fine">Nothing missing is on the trading post.</p> : <ul className="tyr__ex">{h.cheapest![k].map((r) => <li key={r.id}><b>{r.name}</b><small>{coin(r.price ?? 0)}</small></li>)}</ul>}</div>)}</div> : <p className="tyr__fine">The cheapest missing pieces need the live tool's overnight prices.</p>}
                  <p className="tyr__fine">Prices are per piece and never added up: most of a collection cannot be bought at all.</p>
                </>
              )}
            </section>
          </div>
          <div>
            <section className="tyr__sec">
              <h2>Your key</h2>
              {snap.source === "key" ? <><p>This tab is reading your account. Closing it forgets the key.</p><ul className="tyr__ex">{EXTRA.map(([p, why]) => <li key={p}><b>{p}</b><small>{perms.includes(p) ? "Shared" : `Not shared: ${why}`}</small></li>)}</ul></> : <p>No key is in use. The page is showing the sample account.</p>}
              <p className="tyr__lk"><button type="button" className="tyr__txt" onClick={() => setOpen(true)}>{snap.source === "key" ? "Go back to the sample" : "Use your own key"}</button></p>
            </section>
            <section className="tyr__sec tyr__gap"><h2>Since you connected</h2>{h?.history?.length ? <ul className="tyr__ex">{h.history.map((e) => <li key={e.name}><b>{e.name}</b><small>{new Date(e.date).toLocaleDateString("en-GB")}</small></li>)}</ul> : <p>The live tool records what changes between its reads. A key on its own has no history to show.</p>}<p className="tyr__fine">Guild Wars 2 keeps no history of its own, so nothing before the first read can be recovered.</p></section>
          </div>
        </div>
      </div>
    </main>
  );
}
