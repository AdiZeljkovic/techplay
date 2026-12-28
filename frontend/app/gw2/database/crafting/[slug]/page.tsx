import "../../../gw2.css";
import { notFound } from "next/navigation";
import { getRecipe, getTracks } from "@/lib/gw2";
import { Shell } from "../../../../studios/Shell";
import { AccountHost } from "../../../Account";
import { Tabs } from "../../../Frame";
import { RARITY } from "../../../rarity";
import { Tree, type Node } from "../../../Tree";

const nf = (n: number) => n.toLocaleString("en-GB");
const coin = (c: number) => { const g = Math.floor(c / 10000), s = Math.floor(c % 10000 / 100), k = c % 100; return [g ? `${nf(g)}g` : "", s ? `${s}s` : "", !g && k ? `${k}c` : ""].filter(Boolean).join(" ") || "0c"; };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await getRecipe(parseInt((await params).slug, 10));
  return { title: `${r?.item?.name ?? "Recipe"}: GW2 Database` };
}

export default async function Recipe({ params }: { params: Promise<{ slug: string }> }) {
  const id = parseInt((await params).slug, 10);
  if (!id) notFound();
  const [r, tracks] = await Promise.all([getRecipe(id), getTracks()]);
  if (!r?.item) notFound();
  const { item, requires, forge, tree, materials, used_in: used, prices } = r, mats: any[] = materials ?? [], p = prices?.materials;
  return (
    <Shell><AccountHost tracks={tracks}>
      <main id="main" className="tyr">
        <div className="wrap tyr__rc">
          <div className="tyr__rctop"><Tabs on="Database" /></div>
          <p className="tyr__crumb"><a href="/gw2/database">Database</a></p>
          <header className="tyr__ri">
            {item.icon && <img src={item.icon} alt="" width={96} height={96} />}
            <div>
              <h1><span style={{ color: RARITY[item.rarity] }}>{item.name}</span></h1>
              <p>{item.rarity} {String(item.type).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}{item.level ? `, level ${item.level}` : ""}</p>
              {requires?.disciplines?.length > 0 && <p>Made by {requires.disciplines.join(" or ")}, rating {requires.min_rating}</p>}
              {forge && <p>Made in the Mystic Forge</p>}
              <p className="tyr__lk">{item.wiki?.url && <a href={item.wiki.url} target="_blank" rel="noopener noreferrer">Read on the wiki</a>}{item.wiki?.chat_link && <code>{item.wiki.chat_link}</code>}</p>
            </div>
          </header>
          {!r.craftable ? <p className="tyr__none">This item has no recipe of its own.{used?.length ? " It goes into the items below." : ""}</p> : (
            <div className="tyr__rg">
              <section aria-labelledby="tyr-tree"><h2 id="tyr-tree" className="tyr__h">What it is made from</h2><Tree root={tree as Node} /></section>
              <section aria-labelledby="tyr-mat">
                <h2 id="tyr-mat" className="tyr__h">Raw materials</h2>
                {mats.length > 0 && <ul className="tyr__mats">{mats.map((m) => <li key={`${m.item_id ?? "c"}-${m.currency_id ?? m.name}`}>{m.icon && <img src={m.icon} alt="" width={36} height={36} loading="lazy" />}<span style={{ color: RARITY[m.rarity] }}>{m.name}</span><b>{nf(m.needed)}</b></li>)}</ul>}
                {p && <div className="tyr__coin"><h3>From the Trading Post</h3><dl><div><dt>Buy now</dt><dd>{coin(p.buy_now)}</dd></div><div><dt>Place orders and wait</dt><dd>{coin(p.bid_and_wait)}</dd></div></dl><p className="tyr__fine">Prices are read overnight.{(p.unpriced?.length ?? 0) > 0 ? " Items that cannot be bought are not counted." : ""}</p></div>}
              </section>
            </div>
          )}
          {used?.length > 0 && <section><h2 className="tyr__h">Goes into</h2><ul className="tyr__items">{used.slice(0, 12).map((u: any) => <li key={u.id}><a href={`/gw2/database/crafting/${u.id}-${u.slug}`}>{u.icon && <img src={u.icon} alt="" width={44} height={44} loading="lazy" />}<span><b style={{ color: RARITY[u.rarity] }}>{u.name}</b></span></a></li>)}</ul></section>}
        </div>
      </main>
    </AccountHost></Shell>
  );
}
