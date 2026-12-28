"use client";
import { useRef } from "react";
import { PayPalButtons, PayPalScriptProvider, usePayPalScriptReducer, type PayPalButtonsComponentProps } from "@paypal/react-paypal-js";
import { PAYPAL } from "@/lib/cart";
import { words } from "./words";

/* PayPal's own buttons (PayPal balance and card), for the shop and for support. Loaded only where somebody is about to pay.
   Money is in euro: PayPal does not settle convertible marks. A subscription needs a differently loaded script, so whoever
   switches between the two gives this a new key. */
export type Paying = Pick<PayPalButtonsComponentProps, "createOrder" | "createSubscription" | "onApprove" | "onClick">;
type Ends = { sub?: boolean; onError: (t: string) => void; onCancel: () => void };

function Buttons({ sub, onError, onCancel, createOrder, ...p }: Paying & Ends) {
  const [{ isPending, isRejected }] = usePayPalScriptReducer();
  /* PayPal hands an error back in its own wrapping, so our API's words are kept here on the way in */
  const lost = useRef<string | null>(null);
  if (isRejected) return <p className="ct__err" role="alert">PayPal did not load. Check your connection, or an ad blocker, and open this page again.</p>;
  const make: Paying["createOrder"] = createOrder && (async (d, a) => { lost.current = null; try { return await createOrder(d, a); } catch (e) { lost.current = words(e); throw e; } });
  return <>
    {isPending && <p className="mk__fine" aria-busy="true">Loading PayPal.</p>}
    <PayPalButtons {...p} createOrder={make} style={{ layout: "vertical", color: "gold", shape: "rect", label: sub ? "subscribe" : "pay" }} onCancel={onCancel} onError={() => { onError(lost.current ?? "PayPal stopped before the payment went through. Try again."); lost.current = null; }} />
  </>;
}

export default function PayPal({ sub, ...p }: Paying & Ends) {
  return <div className="mk__pp"><PayPalScriptProvider options={{ clientId: PAYPAL, currency: "EUR", intent: sub ? "subscription" : "capture", vault: !!sub }}><Buttons sub={sub} {...p} /></PayPalScriptProvider></div>;
}
