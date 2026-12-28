"use client";
import { Icon } from "@/components/ui";
import { km, useCart, useRecheck } from "@/lib/cart";
import { Changed, paint, Promises, Qty, to } from "../shop/bits";

/* The cart (2026-12-24), a calm page in the Shop's language. Every line is a row on the colour of its product, as the rows
   beside the Shop's frame are; the order's sum is one card with the total on its darker bar and the way to checkout.
   As on the live cart page: the lines with quantity and line total, clearing the cart, the summary (subtotal, shipping
   worked out at checkout, total). `tones` gives each product's colour by its slug. */
export function Cart({ tones }: { tones: Record<string, string> }) {
  const { items, ready, count, total, setQty, remove, clear } = useCart();
  const { state, said, again } = useRecheck();
  return (
    <div className="shp shk">
      <div className="wrap">
        <header className="shk__h">
          <h1>Your cart</h1>
          {ready && count > 0 && <button type="button" className="shk__clr" onClick={clear}>Clear the cart</button>}
        </header>

        <Changed said={said} bad={state === "bad" && count > 0} again={() => void again()} />
        {!ready ? <div className="shk__wait" aria-busy="true" /> : count === 0 ? (
          <div className="shk__0">
            <h2>Your cart is empty</h2>
            <p>Nothing in it yet. Everything you add stays here, in this browser, until you order.</p>
            <a className="pill" href="/shop">Browse the shop<span className="disc" aria-hidden="true" /></a>
          </div>
        ) : (
          <div className="shk__two">
            <section className="shk__main" aria-label="Items in your cart">
              <ul className="shk__l">
                {items.map((l) => (
                  <li key={l.id} style={paint(tones[l.slug])}>
                    <a className="shk__t" href={to(l)} tabIndex={-1} aria-hidden="true">{l.image_url ? <img src={l.image_url} alt="" /> : <span className="shp__ph"><img src="/brand/mark.png" alt="" /></span>}</a>
                    <div className="shk__n"><a href={to(l)}>{l.name}</a><small><span>{km(Number(l.price))} each</span></small></div>
                    <Qty bin={false} value={l.quantity} max={l.stock ?? 99} onChange={(n) => setQty(l.id, n)} label={`Quantity of ${l.name}`} />
                    <b className="shk__p">{km(Number(l.price) * l.quantity)}</b>
                    <button type="button" className="shk__rm" aria-label={`Remove ${l.name}`} onClick={() => remove(l.id)}><Icon n="trash" /></button>
                  </li>
                ))}
              </ul>
              <a className="btn shk__more" href="/shop">Keep shopping</a>
            </section>

            <aside className="shk__side" aria-label="Order summary">
              <section className="shk__sum" style={paint(tones[items[0]?.slug])} aria-labelledby="shk-s">
                <h2 id="shk-s">Order summary</h2>
                <dl>
                  <div><dt>Subtotal</dt><dd>{km(total)}</dd></div>
                  <div><dt>Shipping</dt><dd>Calculated at checkout</dd></div>
                </dl>
                <p className="shk__bar"><span>Total</span><b>{km(total)}</b></p>
                <a className="pill shk__go" href="/shop/checkout">Go to checkout<span className="disc" aria-hidden="true" /></a>
              </section>
              <Promises className="shk__pr" />
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
