"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/components/ui";
import { km, PAYPAL, stockOf, useCart } from "@/lib/cart";
import type { Product } from "./data";

/* The parts the Shop, a product's page and the cart share (store.css). One thought runs through them: a product stands on the
   colour of its own photograph. */

export const PROMISES: [string, string, string][] = [
  ["truck", "Delivery in 24 to 48 hours", "Anywhere in Bosnia and Herzegovina"],
  ["shield", "Official warranty", "On every product we sell"],
  PAYPAL ? ["cash", "Cash on delivery or PayPal", "Pay when it arrives, or online"] : ["cash", "Cash on delivery", "Pay when it arrives"],
];
export const paint = (c?: string) => (c ? ({ ["--c" as string]: c } as CSSProperties) : undefined);
export const to = (p: { slug: string }) => `/shop/${p.slug}`;

export const Photo = ({ p, eager }: { p: { image: string | null }; eager?: boolean }) => p.image
  ? <img src={p.image} alt="" referrerPolicy="no-referrer" {...(eager ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />
  : <span className="shp__ph" aria-hidden="true"><img src="/brand/mark.png" alt="" /></span>;

export const Money = ({ n, lg }: { n: number; lg?: boolean }) => { const [w, u] = km(n).split(" "); return <span className={`shp__m${lg ? " shp__m--lg" : ""}`}><b>{w}</b><small>{u}</small></span>; };

/* Quantity. With `bin` the minus becomes a bin at one and takes the line out; without it one is the least. */
export function Qty({ value, max, onChange, label, bin = true }: { value: number; max: number; onChange: (n: number) => void; label: string; bin?: boolean }) {
  const low = value <= 1;
  return (
    <span className="shq" role="group" aria-label={label}>
      <button type="button" aria-label={low && bin ? "Remove" : "One fewer"} disabled={low && !bin} onClick={() => onChange(value - 1)}><Icon n={low && bin ? "trash" : "minus"} /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="One more" disabled={value >= max} onClick={() => onChange(value + 1)}><Icon n="plus" /></button>
    </span>
  );
}

/* The way in: the site's white pill, its red disc holding a plus. It answers for a moment with "Added". */
export function Add({ p, onAdd, small }: { p: Product; onAdd: (p: Product) => void; small?: boolean }) {
  const [done, setDone] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  if (p.stock <= 0) return <button type="button" className={`pill shp__out${small ? " shc__add" : ""}`} disabled>Sold out</button>;
  const go = () => { onAdd(p); setDone(true); clearTimeout(t.current); t.current = setTimeout(() => setDone(false), 1600); };
  return (
    <button type="button" className={`pill${small ? " shc__add" : ""}`} onClick={go} aria-label={`Add ${p.name} to cart`}>
      <span aria-live="polite">{done ? "Added" : "Add to cart"}</span><span className={`disc disc--add${done ? " is-ok" : ""}`} aria-hidden="true" />
    </button>
  );
}

/* One product: the Latest card of the front page, on the colour of the photo's own backdrop */
export const Tile = ({ p, onAdd }: { p: Product; onAdd: (p: Product) => void }) => (
  <article className={`shc${p.stock <= 0 ? " is-out" : ""}`} style={paint(p.field)}>
    <span className="shc__p"><Photo p={p} /></span>
    <div className="shc__x">
      <p className="shc__k"><strong>{stockOf(p.stock)}</strong></p>
      <h3><a href={to(p)}>{p.name}</a></h3>
      <div className="shc__b"><Money n={p.price} /><Add p={p} onAdd={onAdd} small /></div>
    </div>
  </article>
);

/* What the live product page promises, word for word in substance */
export const Promises = ({ className }: { className: string }) => (
  <ul className={className} aria-label="How buying works">{PROMISES.map(([i, t, s]) => <li key={t}><Icon n={i} /><span><b>{t}</b><small>{s}</small></span></li>)}</ul>
);

/* What changed in the cart since it was filled, or why it could not be checked */
export const Changed = ({ said, bad, again }: { said: string[]; bad?: boolean; again: () => void }) => (said.length || bad ? (
  <div className="shp__note" role="status">{said.map((t) => <p key={t}>{t}</p>)}{bad && <p>The shop did not answer, so these prices may be old. <button type="button" onClick={again}>Check again</button></p>}</div>
) : null);

/* The live site's "Added to cart" dialog, as a card on the product's colour */
export function Added({ p, onClose }: { p: Product | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), { items, setQty, total } = useCart();
  useEffect(() => { const d = ref.current; if (!d) return; if (p && !d.open) d.showModal(); if (!p && d.open) d.close(); }, [p]);
  const line = p ? items.find((l) => l.id === p.id) : undefined;
  return (
    <dialog ref={ref} className="shd" style={paint(p?.field)} aria-labelledby="shd-h" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {p && <div className="shd__in">
        <header><h2 id="shd-h">Added to your cart</h2><button type="button" className="shd__x" aria-label="Close" onClick={onClose}><Icon n="x" /></button></header>
        <div className="shd__p">
          <span className="shd__t"><Photo p={p} /></span>
          <div><b>{p.name}</b><span>{km(p.price)}</span>{line && <Qty value={line.quantity} max={p.stock} onChange={(n) => { setQty(p.id, n); if (n <= 0) onClose(); }} label={`Quantity of ${p.name}`} />}</div>
        </div>
        <p className="shd__bar"><span>Cart total</span><b>{km(total)}</b></p>
        <div className="shd__a">
          <a className="pill" href="/shop/checkout">Checkout<span className="disc" aria-hidden="true" /></a>
          <button type="button" className="btn" onClick={onClose}>Keep shopping</button>
        </div>
      </div>}
    </dialog>
  );
}
