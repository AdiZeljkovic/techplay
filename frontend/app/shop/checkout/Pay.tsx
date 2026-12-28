"use client";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/ui";
import { useSession } from "@/components/Session";
import { SITE } from "@/lib/api";
import { km, useCart } from "@/lib/cart";
import { Empty, Sum } from "../../cart/Lines";
import { Pic } from "../parts";

const FIELDS = [["name", "Full name", "Your name", "name", "text"], ["phone", "Phone", "+387 61 123 456", "tel", "tel"], ["address", "Address", "Street and number", "street-address", "text"], ["city", "City", "Sarajevo", "address-level2", "text"], ["zip", "Postcode", "71000", "postal-code", "text"]] as const;
type Ship = Record<(typeof FIELDS)[number][0], string>;

/* The live checkout: signed in, where to send it, how to pay (cash on delivery or PayPal), and the order in the rail.
   The prototype never writes to the API, so placing an order only says what the live site would do. */
export function Pay() {
  const { user } = useSession(), member = user === "member";
  const { items, ready, count, total, clear } = useCart();
  const [ship, setShip] = useState<Ship>({ name: "", phone: "", address: "", city: "", zip: "" }), [pay, setPay] = useState<"cod" | "paypal">("cod");
  const [err, setErr] = useState<string | null>(null), [done, setDone] = useState<{ sample: boolean; total: number } | null>(null);

  if (done) return (
    <div className="mk__empty mk__done" role="status">
      <span className="mk__ei is-ok"><Icon n="check" /></span>
      <h2>{done.sample ? "Nothing was ordered" : "Ready to order"}</h2>
      <p>{done.sample ? "These are sample products, so no order exists. Once the shop has real products, this is where the order is confirmed." : `On the live site this sends the order for ${km(done.total)}, ${pay === "cod" ? "paid in cash when it arrives" : "paid with PayPal"}, and emails a confirmation. This preview sends nothing.`}</p>
      <a className="pill" href={`${SITE}/shop`}>Back to the shop<span className="disc" aria-hidden="true" /></a>
    </div>
  );
  if (!ready) return <div className="mk__wait" aria-busy="true" />;
  if (!count) return <Empty line="Add something first, then come back here to order it." />;

  const sample = items.some((l) => l.id < 0);
  const place = (e: FormEvent) => {
    e.preventDefault();
    const miss = FIELDS.filter(([k]) => ship[k].trim().length < 2).map(([, l]) => l);
    if (miss.length) { setErr(`Fill in ${miss.join(", ").toLowerCase()}.`); return; }
    setErr(null); setDone({ sample, total }); if (sample) clear();
  };

  return (
    <div className="ab mk__ab">
      <div className="ab__m">
        {!member ? (
          <section className="mk__box mk__box--in">
            <span className="mk__ei"><Icon n="user" /></span>
            <div>
              <h2>Sign in to order</h2>
              <p>Orders carry a name and an address, so the shop asks you to sign in first. Your cart stays as it is.</p>
              <div className="mk__boxv"><a className="pill" href={`${SITE}/login?redirect=/shop/checkout`}>Sign in<span className="disc" aria-hidden="true" /></a><a className="btn" href={`${SITE}/register`}>Create an account</a></div>
            </div>
          </section>
        ) : (
          <form id="mk-order" className="ct__form mk__form" onSubmit={place} noValidate>
            <section className="mk__box">
              <h2><span>1</span>Delivery</h2>
              {err && <p className="ct__err" role="alert">{err}</p>}
              {[[0, 2], [2, 3], [3, 5]].map(([a, b]) => {
                const row = FIELDS.slice(a, b).map(([k, l, ph, ac, t]) => <label key={k}>{l}<input type={t} value={ship[k]} placeholder={ph} autoComplete={ac} onChange={(e) => setShip({ ...ship, [k]: e.target.value })} /></label>);
                return row.length > 1 ? <div key={a} className="ct__two">{row}</div> : row[0];
              })}
              <p className="mk__fine"><Icon n="pin" />Delivered anywhere in Bosnia and Herzegovina, in 24 to 48 hours.</p>
            </section>
            <section className="mk__box">
              <h2><span>2</span>Payment</h2>
              <div className="mk__pay" role="radiogroup" aria-label="Payment">
                <label className={pay === "cod" ? "is-on" : ""}><input type="radio" name="pay" checked={pay === "cod"} onChange={() => setPay("cod")} /><span><b>Cash on delivery</b><small>Pay the courier when the package arrives</small></span><Icon n="cash" /></label>
                <label className={pay === "paypal" ? "is-on" : ""}><input type="radio" name="pay" checked={pay === "paypal"} onChange={() => setPay("paypal")} /><span><b>PayPal</b><small>Pay online, card or PayPal balance</small></span><em className="mk__ppl">Pay<i>Pal</i></em></label>
              </div>
            </section>
          </form>
        )}
      </div>
      <aside className="ab__s" aria-label="Your order">
        <Sum title="Your order" list={
          <ul className="mk__ol">{items.map((l) => <li key={l.id}><span className="mk__olp"><Pic src={l.image_url} /><i>{l.quantity}</i></span><span>{l.name}<small>{l.id < 0 ? "Sample" : km(Number(l.price))}</small></span><b>{km(Number(l.price) * l.quantity)}</b></li>)}</ul>} />
        <div className="mk__place">
          {member && <button type="submit" form="mk-order" className="pill mk__go">{pay === "cod" ? "Place order" : "Continue to PayPal"}<span className="disc" aria-hidden="true" /></button>}
          <p className="mk__fine">By ordering you agree to the <a href={`${SITE}/terms`}>terms</a> and the <a href={`${SITE}/privacy`}>privacy policy</a>.</p>
          <a className="lnk" href={`${SITE}/cart`}>Edit the cart</a>
        </div>
      </aside>
    </div>
  );
}
