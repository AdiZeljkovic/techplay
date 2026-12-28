"use client";
import { useState, type CSSProperties } from "react";
import { Icon } from "@/components/ui";
import { stockOf, useCart } from "@/lib/cart";
import type { Product } from "../data";
import { Added, Money, Photo, Promises, Qty, SampleNote, Tile } from "../bits";

/* One product's page (2026-12-24). It is the Shop's frame with one product in it: the photo stands in the same frame, and
   where the Shop has its list the product has the way to buy it.
     the frame    the photo whole, on its own backdrop carried out to both sides, exactly as in the Shop
     the card     on the product's colour: the name, stock, the price, how many and the way in; on its darker bar what the
                  live product page promises (delivery, warranty, payment)
     the plate    under the frame, the description
   Then more from the shop, in the Shop's card. Data as on production: name, price, stock, description, one picture. */
export function View({ p, more }: { p: Product; more: Product[] }) {
  const { add, items } = useCart(), [qty, setQty] = useState(1), [added, setAdded] = useState<Product | null>(null);
  const inCart = items.find((l) => l.id === p.id)?.quantity ?? 0, room = Math.max(0, p.stock - inCart);
  const put = (x: Product, n: number) => { add(x, n); setAdded(x); setQty(1); };

  return (
    <div className="shp shv" style={{ ["--amb" as string]: p.field, ["--c" as string]: p.field } as CSSProperties}>
      <div className="hxa shv__top">
        <div className="wrap shv__in">
          <div className="hxa__stage shv__stage"><span style={{ ["--e" as string]: p.edge || p.field } as CSSProperties}><Photo p={p} eager /></span></div>

          <section className="shv__buy" aria-labelledby="shv-h">
            <div className="shv__x">
              <a className="shv__back" href="/shop"><Icon n="chevl" />Shop</a>
              <h1 id="shv-h" className={p.name.length > 24 ? "long" : undefined}>{p.name}</h1>
              <p className="shv__k"><strong>{stockOf(p.stock)}</strong>{p.sample && <span>Sample</span>}</p>
              <Money n={p.price} lg />
              {p.stock > 0 ? (
                <div className="shv__go">
                  <Qty bin={false} value={Math.min(qty, Math.max(1, room))} max={Math.max(1, room)} onChange={setQty} label="Quantity" />
                  <button type="button" className="pill" disabled={room <= 0} onClick={() => put(p, Math.min(qty, room))}>{room <= 0 ? "All in your cart" : "Add to cart"}<span className="disc disc--add" aria-hidden="true" /></button>
                </div>
              ) : (
                <div className="shv__go"><button type="button" className="pill shp__out" disabled>Sold out</button></div>
              )}
              {inCart > 0 && <p className="shv__has"><Icon n="check" /><span>{inCart} in your cart</span><a href="/cart">View the cart</a></p>}
            </div>
            <Promises className="shv__bar" />
          </section>

          <section className="shv__d" aria-labelledby="shv-d">
            <h2 id="shv-d">About</h2>
            <p>{p.description || "No description provided for this product."}</p>
          </section>
        </div>
      </div>

      <div className="wrap shv__body">
        {p.sample && <SampleNote />}
        {more.length > 0 && (
          <section aria-labelledby="shv-m">
            <div className="shp__sh"><h2 id="shv-m">More from the shop</h2></div>
            <ul className="shp__g shv__g">{more.map((x) => <li key={x.slug}><Tile p={x} onAdd={(y) => put(y, 1)} /></li>)}</ul>
          </section>
        )}
      </div>
      <Added p={added} onClose={() => setAdded(null)} />
    </div>
  );
}
