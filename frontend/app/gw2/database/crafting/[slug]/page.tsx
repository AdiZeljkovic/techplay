import "../../../gw2.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DisplayAd } from "@/components/ads/AdSense";
import { Ld } from "@/components/Ld";
import { getRecipe } from "@/lib/gw2";
import { Shell } from "../../../../studios/Shell";
import { AccountHost } from "../../../Account";
import { RailAd } from "../../../Ads";
import { Tabs } from "../../../Frame";
import { coin, day, nf } from "../../../hero";
import { crumbs } from "../../../jsonld";
import { RARITY } from "../../../rarity";
import { Tree } from "../../../Tree";

/* Thirteen thousand items, so each page is built the first time somebody asks for it */
export const revalidate = 86400;
export const dynamicParams = true;
export const generateStaticParams = () => [];

type P = { params: Promise<{ slug: string }> };
const idOf = async (p: P["params"]) => Number.parseInt((await p).slug, 10) || 0, href = (id: number, slug: string | null) => `/gw2/database/crafting/${id}${slug ? `-${slug}` : ""}`;

/* Names are not unique, so the id is the item and the address with both is the canonical one. Only a reviewed item is worth ranking;
   the rest stay out of the index, and their links are still followed. */
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const r = await getRecipe(await idOf(params));
  if (!r) return { title: "Not found", robots: { index: false, follow: false } };
  const { item, materials, requires } = r, description = r.craftable ? `${item.name} takes ${materials.length} different ${materials.length === 1 ? "material" : "materials"} to craft${requires ? `, and ${requires.disciplines.join(" or ")} at ${requires.min_rating}` : ""}. Full breakdown, every tier of the tree.` : `${item.name} is not crafted. See what it is used for and where it fits.`;
  return { title: `${item.name} — Guild Wars 2 crafting materials`, description, alternates: { canonical: href(item.id, item.slug) }, robots: { index: r.indexable, follow: true }, openGraph: { title: `${item.name} — what it takes to craft`, description, images: item.icon ? [{ url: item.icon }] : undefined } };
}

export default async function Recipe({ params }: P) {
  const r = await getRecipe(await idOf(params));
  if (!r) notFound();
  const { item, requires, forge, tree, materials, used_in: used, prices } = r, p = prices?.materials, own = prices?.item, ads = r.indexable && r.craftable;
  return (
    <Shell><AccountHost>
      <Ld of={crumbs(["Guild Wars 2 database", "/gw2/database"], ["Crafting", "/gw2/database/crafting"], [item.name, href(item.id, item.slug)])} />
      <main id="main" className="tyr">
        <div className="wrap tyr__rc">
          <div className="tyr__rctop"><Tabs on="Database" /></div>
          <p className="tyr__crumb"><a href="/gw2/database">Database</a></p>
          <header className="tyr__ri">
            {item.icon && <img src={item.icon} alt="" width={96} height={96} />}
            <div>
              <h1><span style={{ color: RARITY[item.rarity ?? ""] }}>{item.name}</span></h1>
              <p>{item.rarity} {item.type?.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}{item.level ? `, level ${item.level}` : ""}</p>
              {!!requires?.disciplines.length && <p>Made by {requires.disciplines.join(" or ")}, rating {requires.min_rating}</p>}
              {forge && <p>Made in the Mystic Forge{forge.random ? `. It is random: about ${nf(forge.attempts)} ${forge.attempts === 1 ? "try" : "tries"} on average` : ""}</p>}
              <p className="tyr__lk">{item.wiki?.url && <a href={item.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}{r.craftable && <a href={`/gw2/planner?item=${item.id}`}>Plan it against your bank</a>}{item.wiki?.chat_link && <code>{item.wiki.chat_link}</code>}</p>
            </div>
          </header>
          {ads && <aside className="ad" aria-label="Advertisement"><DisplayAd minHeight={100} /></aside>}
          {!r.craftable ? <p className="tyr__none">This item has no recipe of its own.{used.length ? " It goes into the items below." : ""}</p> : (
            <div className="tyr__rg">
              <section aria-labelledby="tyr-tree"><h2 id="tyr-tree" className="tyr__h">What it is made from</h2><Tree root={tree} />
                {forge && (forge.source_label || forge.source_url) && <p className="tyr__fine">Forge recipe from {forge.source_url ? <a href={forge.source_url} target="_blank" rel="nofollow noopener noreferrer">{forge.source_label ?? "this source"}</a> : forge.source_label}{day(forge.checked_at) ? `, as of ${day(forge.checked_at)}` : ""}. The game does not publish these.</p>}
              </section>
              <section aria-labelledby="tyr-mat">
                <h2 id="tyr-mat" className="tyr__h">Raw materials</h2>
                {materials.length > 0 && <ul className="tyr__mats">{materials.map((m) => <li key={`${m.item_id}-${m.currency_id ?? ""}`}>{m.icon && <img src={m.icon} alt="" width={36} height={36} loading="lazy" />}{m.slug ? <a href={href(m.item_id, m.slug)} style={{ color: RARITY[m.rarity ?? ""] }}>{m.name}</a> : <span style={{ color: RARITY[m.rarity ?? ""] }}>{m.name ?? `Item ${m.item_id}`}</span>}<b>{m.currency_id === 1 ? coin(m.needed) : nf(m.needed)}</b></li>)}</ul>}
                {(p || own?.sell_unit) && <div className="tyr__coin"><h3>From the Trading Post</h3><dl>{p && <><div><dt>Buy the materials now</dt><dd>{coin(p.buy_now)}</dd></div><div><dt>Place orders and wait</dt><dd>{coin(p.bid_and_wait)}</dd></div></>}{own?.sell_unit ? <div><dt>The finished item</dt><dd>{coin(own.sell_unit)}</dd></div> : null}</dl><p className="tyr__fine">Prices are read overnight{day(prices?.observed_at) ? `, last on ${day(prices?.observed_at)}` : ""}{prices?.stale ? ", so they may be out of date" : ""}.{(p?.not_tradable ?? 0) > 0 ? ` ${p!.not_tradable} ${p!.not_tradable === 1 ? "material is" : "materials are"} not sold there and not counted.` : ""}</p></div>}
                {ads && <RailAd />}
              </section>
            </div>
          )}
          {used.length > 0 && <section><h2 className="tyr__h">Goes into</h2><ul className="tyr__items">{used.map((u) => <li key={u.id}><a href={href(u.id, u.slug)}>{u.icon && <img src={u.icon} alt="" width={44} height={44} loading="lazy" />}<span><b style={{ color: RARITY[u.rarity ?? ""] }}>{u.name}</b></span></a></li>)}</ul></section>}
        </div>
      </main>
    </AccountHost></Shell>
  );
}
