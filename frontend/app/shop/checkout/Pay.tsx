"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui";
import { useSession } from "@/components/Session";
import { euro, km, PAYPAL, useCart, useRecheck } from "@/lib/cart";
import { say, send } from "@/lib/client";
import { Empty, Sum } from "../../cart/Lines";
import { Pic } from "../parts";
import { words } from "../words";

const PayPal = dynamic(() => import("../PayPal"), { ssr: false, loading: () => <p className="mk__fine" aria-busy="true">Loading PayPal.</p> });

const FIELDS = [["name", "Full name", "Your name", "name", "text"], ["phone", "Phone", "+387 61 123 456", "tel", "tel"], ["address", "Address", "Street and number", "street-address", "text"], ["city", "City", "Sarajevo", "address-level2", "text"], ["zip", "Postcode", "71000", "postal-code", "text"]] as const;
type Key = (typeof FIELDS)[number][0];
type Ship = Record<Key, string>;

/* Signed in, where to send it, how to pay (cash on delivery or PayPal), and the order in the rail. The cart is read again from the
   shop when this opens, and the API works the total out from its own prices; what is typed here goes nowhere but to the order. */
export function Pay() {
  const { user, ready: known } = useSession(), member = known && user === "member";
  const { items, ready, count, total, clear } = useCart(), { state, said, again } = useRecheck();
  const [ship, setShip] = useState<Ship>({ name: "", phone: "", address: "", city: "", zip: "" }), [pay, setPay] = useState<"cod" | "paypal">("cod");
  const [err, setErr] = useState<string | null>(null), [bad, setBad] = useState<Key[]>([]), [busy, setBusy] = useState(false), [done, setDone] = useState<{ id: number; total: number; paid: boolean } | null>(null);
  /* PayPal keeps the handlers it was first given; they read what is on the page now from here */
  const now = useRef({ ship, items, total });
  useEffect(() => { now.current = { ship, items, total }; }, [ship, items, total]);

  if (done) return (
    <div className="mk__empty mk__done" role="status">
      <span className="mk__ei is-ok"><Icon n="check" /></span>
      <h2>Order #{done.id} is in</h2>
      <p>{done.paid ? `Paid with PayPal, ${km(done.total)}.` : `You pay ${km(done.total)} in cash to the courier when the package arrives.`} Keep the order number: if anything is wrong, send it to us through the <a href="/contact">contact page</a>.</p>
      <a className="pill" href="/shop">Back to the shop<span className="disc" aria-hidden="true" /></a>
    </div>
  );
  if (!ready || (state === "asking" && !busy && !err)) return <div className="mk__wait" aria-busy="true" />;
  if (!count) return <>{said.length > 0 && <div className="mk__note" role="status"><Icon n="info" /><div>{said.map((t) => <p key={t}>{t}</p>)}</div></div>}<Empty line="Add something first, then come back here to order it." /></>;

  /* The old site's own checks: every field, and a phone number the courier can call */
  const check = () => {
    const s = now.current.ship, miss = FIELDS.filter(([k]) => s[k].trim().length < 2), phone = s.phone.replace(/\D/g, "").length >= 6;
    const keys = [...miss.map(([k]) => k), ...(!phone && !miss.some(([k]) => k === "phone") ? ["phone" as Key] : [])];
    setBad(keys); setErr(miss.length ? `Fill in: ${miss.map(([, l]) => l.toLowerCase()).join(", ")}.` : phone ? null : "That phone number is too short. The courier calls it.");
    return !keys.length;
  };
  const lines = () => now.current.items.map((l) => ({ product_id: l.id, quantity: l.quantity }));
  const where = () => { const s = now.current.ship; return `${s.address.trim()}, ${s.city.trim()} ${s.zip.trim()}, Bosnia & Herzegovina`; };
  const who = () => { const s = now.current.ship; return `Receiver: ${s.name.trim()}, Phone: ${s.phone.trim()}`; };
  const fail = (t: string) => { setErr(t); void again(); };

  const place = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || pay !== "cod" || state !== "ok" || !check()) return;
    setBusy(true);
    const sum = total;
    try { const r = await send("/shop/orders/cod", { method: "POST", body: { items: lines(), shipping_address: where(), payment_method: "cod", notes: who() } }); setDone({ id: r.order_id, total: sum, paid: false }); clear(); } catch (x) { fail(words(x)); }
    setBusy(false);
  };

  return (
    <div className="ab mk__ab">
      <div className="ab__m">
        {(said.length > 0 || state === "bad") && <div className="mk__note" role="status"><Icon n="info" /><div>{said.map((t) => <p key={t}>{t}</p>)}{state === "bad" && <p>The shop did not answer, so your cart could not be checked. <button type="button" onClick={() => void again()}>Check again</button></p>}</div></div>}
        {!known ? <div className="mk__wait" aria-busy="true" /> : !member ? (
          <section className="mk__box mk__box--in">
            <span className="mk__ei"><Icon n="user" /></span>
            <div>
              <h2>Sign in to order</h2>
              <p>Orders carry a name and an address, so the shop asks you to sign in first. Your cart stays as it is.</p>
              <div className="mk__boxv"><a className="pill" href="/login?redirect=/shop/checkout">Sign in<span className="disc" aria-hidden="true" /></a><a className="btn" href="/register?redirect=/shop/checkout">Create an account</a></div>
            </div>
          </section>
        ) : (
          <form id="mk-order" className="ct__form mk__form" onSubmit={(e) => void place(e)} noValidate>
            <section className="mk__box">
              <h2><span>1</span>Delivery</h2>
              {err && <p className="ct__err" role="alert">{err}</p>}
              {[[0, 2], [2, 3], [3, 5]].map(([a, b]) => {
                const row = FIELDS.slice(a, b).map(([k, l, ph, ac, t]) => <label key={k}>{l}<input type={t} value={ship[k]} maxLength={k === "address" ? 200 : 80} placeholder={ph} autoComplete={ac} aria-invalid={bad.includes(k)} onChange={(e) => { setShip({ ...ship, [k]: e.target.value }); setBad(bad.filter((x) => x !== k)); }} /></label>);
                return row.length > 1 ? <div key={a} className="ct__two">{row}</div> : row[0];
              })}
              <p className="mk__fine"><Icon n="pin" />Delivered anywhere in Bosnia and Herzegovina, in 24 to 48 hours.</p>
            </section>
            <section className="mk__box">
              <h2><span>2</span>Payment</h2>
              <div className="mk__pay" role="radiogroup" aria-label="Payment">
                <label className={pay === "cod" ? "is-on" : ""}><input type="radio" name="pay" checked={pay === "cod"} onChange={() => setPay("cod")} /><span><b>Cash on delivery</b><small>Pay the courier when the package arrives</small></span><Icon n="cash" /></label>
                {PAYPAL && <label className={pay === "paypal" ? "is-on" : ""}><input type="radio" name="pay" checked={pay === "paypal"} onChange={() => setPay("paypal")} /><span><b>PayPal</b><small>Pay online, card or PayPal balance</small></span><em className="mk__ppl">Pay<i>Pal</i></em></label>}
              </div>
              {!PAYPAL && <p className="mk__fine"><Icon n="info" />Card and PayPal payment is not available right now.</p>}
            </section>
          </form>
        )}
      </div>
      <aside className="ab__s" aria-label="Your order">
        <Sum title="Your order" list={
          <ul className="mk__ol">{items.map((l) => <li key={l.id}><span className="mk__olp"><Pic src={l.image_url} /><i>{l.quantity}</i></span><span>{l.name}<small>{km(Number(l.price))}</small></span><b>{km(Number(l.price) * l.quantity)}</b></li>)}</ul>} />
        <div className="mk__place">
          {member && pay === "cod" && <button type="submit" form="mk-order" className="pill mk__go" disabled={busy || state !== "ok"}>{busy ? "Placing the order" : "Place order"}<span className="disc" aria-hidden="true" /></button>}
          {member && pay === "paypal" && state !== "bad" && <>
            <p className="mk__fine">PayPal charges in euro: {euro(total)}, at the fixed rate of 1.95583 KM.</p>
            {busy && <p className="mk__fine" role="status">Confirming the payment. Keep this page open.</p>}
            <PayPal
              onClick={(_, a) => (check() ? a.resolve() : a.reject())}
              createOrder={async () => { const r = await send("/shop/orders", { method: "POST", body: { items: lines(), shipping_address: `${who()}. ${where()}` } }); return String(r.id); }}
              onApprove={async (d) => {
                const sum = now.current.total;
                setBusy(true);
                try { const r = await send("/shop/orders/capture", { method: "POST", body: { orderID: d.orderID } }); if (r?.status !== "COMPLETED") throw new Error("not completed"); setDone({ id: r.order_id, total: sum, paid: true }); clear(); }
                catch (x) { setErr(`${words(x)} If PayPal shows the payment as taken, do not pay again: write to us with the PayPal reference ${d.orderID}.`); }
                setBusy(false);
              }}
              onError={fail} onCancel={() => say("Payment cancelled. Nothing was charged.")} />
          </>}
          <p className="mk__fine">By ordering you agree to the <a href="/terms">terms</a> and the <a href="/privacy">privacy policy</a>.</p>
          <a className="lnk" href="/cart">Edit the cart</a>
        </div>
      </aside>
    </div>
  );
}
