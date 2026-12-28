"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui";
import { useSession } from "@/components/Session";
import { PAYPAL } from "@/lib/cart";
import { say, send, useApi } from "@/lib/client";
import { words } from "../../shop/words";

const PayPal = dynamic(() => import("../../shop/PayPal"), { ssr: false, loading: () => <p className="mk__fine" aria-busy="true">Loading PayPal.</p> });

type Tier = { id: number; name: string; price: string; features: string[] | null; paypal_plan_id: string | null };
type Mine = { data: { expires_at: string | null; is_recurring: boolean; tier: { name: string } | null } | null };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const money = (p: string) => `${Number(p).toFixed(2)}€`;

/* The tier is asked for fresh, not from the page's cache: the API refuses a payment that is not exactly the tier's price today */
export function Pledge() {
  const { user, ready, account, renew } = useSession(), member = ready && user === "member";
  const [id, setId] = useState<string | null | undefined>(undefined);
  useEffect(() => { setId(new URLSearchParams(location.search).get("tier")); }, []);
  const tiers = useApi<Tier[]>("/support/tiers"), mine = useApi<Mine>(member ? "/support/mine" : null);
  const [way, setWay] = useState<"sub" | "once" | null>(null), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ tier: string; until: string | null; sub: boolean; old: boolean } | null>(null);

  if (done) return (
    <div className="mk__empty mk__done" role="status">
      <span className="mk__ei is-ok"><Icon n="check" /></span>
      <h2>Thank you for your support</h2>
      <p>{done.tier} is yours{done.until ? ` until ${day(done.until)}` : ""}.{done.sub ? " PayPal charges the next month by itself until you cancel the subscription there." : " It does not renew by itself."}</p>
      {done.old && <p>Your earlier subscription still runs at PayPal. Cancel it in your PayPal account, under automatic payments, so you are not charged twice.</p>}
      {account && <a className="pill" href={`/profile/${account.username}`}>Your profile<span className="disc" aria-hidden="true" /></a>}
    </div>
  );
  if (id === undefined || !ready || tiers.loading) return <div className="mk__wait" aria-busy="true" />;
  const t = tiers.data?.find((x) => String(x.id) === id);
  if (!t) return (
    <div className="mk__empty">
      <h2>{tiers.data ? "Pick a tier first" : "The tiers did not load"}</h2>
      <p>{tiers.data ? "That tier is not on offer. The support page has the ones that are." : tiers.error?.message}</p>
      {tiers.data ? <a className="pill" href="/support#tiers">See the tiers<span className="disc" aria-hidden="true" /></a> : <button type="button" className="btn" onClick={() => void tiers.reload()}>Try again</button>}
    </div>
  );

  const sub = !!t.paypal_plan_id && way !== "once", has = mine.data?.data, live = has && (!has.expires_at || new Date(has.expires_at) > new Date()) ? has : null;
  const settle = async (ref: { orderID: string } | { subscriptionID: string }) => {
    setBusy(true); setErr(null);
    try {
      const r = await send("/support/pledge", { method: "POST", body: { tier_id: t.id, ...ref } });
      setDone({ tier: t.name, until: r?.data?.expires_at ?? null, sub, old: !!r?.superseded && !!live?.is_recurring });
      void renew();
    } catch (x) { setErr(`${words(x)} If PayPal shows the payment as taken, do not pay again: write to us with the PayPal reference ${Object.values(ref)[0]}.`); }
    setBusy(false);
  };

  return (
    <div className="ab mk__ab">
      <div className="ab__m">
        {!member ? (
          <section className="mk__box mk__box--in">
            <span className="mk__ei"><Icon n="user" /></span>
            <div>
              <h2>Sign in to become a supporter</h2>
              <p>The badge and the perks go on your TechPlay account, so sign in first.</p>
              <div className="mk__boxv"><a className="pill" href={`/login?redirect=${encodeURIComponent(`/support/checkout?tier=${t.id}`)}`}>Sign in<span className="disc" aria-hidden="true" /></a><a className="btn" href={`/register?redirect=${encodeURIComponent(`/support/checkout?tier=${t.id}`)}`}>Create an account</a></div>
            </div>
          </section>
        ) : (
          <div className="ct__form mk__form">
            {live && <div className="mk__note" role="status"><Icon n="info" /><div><p>You already support TechPlay{live.tier ? ` with ${live.tier.name}` : ""}{live.expires_at ? `, until ${day(live.expires_at)}` : ""}. A new payment replaces it from today.{live.is_recurring && " The subscription you have keeps running at PayPal until you cancel it there."}</p></div></div>}
            <section className="mk__box">
              <h2><span>1</span>How to pay</h2>
              {err && <p className="ct__err" role="alert">{err}</p>}
              <div className="mk__pay" role="radiogroup" aria-label="How to pay">
                {t.paypal_plan_id && <label className={sub ? "is-on" : ""}><input type="radio" name="way" disabled={busy} checked={sub} onChange={() => setWay("sub")} /><span><b>Monthly Subscription</b><small>Best for long-term support. Auto-renews.</small></span></label>}
                <label className={sub ? "" : "is-on"}><input type="radio" name="way" disabled={busy} checked={!sub} onChange={() => setWay("once")} /><span><b>One-Time Pass</b><small>Support for a single month only.</small></span></label>
              </div>
              {!PAYPAL && <p className="mk__fine"><Icon n="info" />Card and PayPal payment is not available right now, so a tier cannot be paid for yet.</p>}
            </section>
          </div>
        )}
      </div>
      <aside className="ab__s" aria-label="Your tier">
        <section className="mr mk__sum" aria-labelledby="pl-sum">
          <h2 id="pl-sum">{t.name}</h2>
          <dl>
            {(t.features ?? []).map((x) => <div key={x}><dt>{x}</dt></div>)}
            <div className="is-t"><dt>{sub ? "Every month" : "One month"}</dt><dd>{money(t.price)}</dd></div>
          </dl>
        </section>
        <div className="mk__place">
          {busy && <p className="mk__fine" role="status">Confirming the payment. Keep this page open.</p>}
          {member && PAYPAL && <PayPal key={sub ? "sub" : "once"} sub={sub}
            createOrder={sub ? undefined : (_, a) => a.order.create({ intent: "CAPTURE", purchase_units: [{ amount: { currency_code: "EUR", value: Number(t.price).toFixed(2) }, description: `TechPlay Support: ${t.name}` }] })}
            createSubscription={sub ? (_, a) => a.subscription.create({ plan_id: t.paypal_plan_id! }) : undefined}
            onApprove={(d) => settle(d.subscriptionID ? { subscriptionID: d.subscriptionID } : { orderID: d.orderID })}
            onError={setErr} onCancel={() => say("Payment cancelled. Nothing was charged.")} />}
          <p className="mk__fine">By paying you agree to the <a href="/terms">terms</a> and the <a href="/privacy">privacy policy</a>.</p>
          <a className="lnk" href="/support#tiers">Choose another tier</a>
        </div>
      </aside>
    </div>
  );
}
