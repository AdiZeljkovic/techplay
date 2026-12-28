"use client";
import { Icon } from "@/components/ui";
import { SITE } from "@/lib/api";
import { km, useCart } from "@/lib/cart";

export function Empty({ line }: { line: string }) {
  return (
    <div className="mk__empty mk__empty--cart">
      <span className="mk__ei"><Icon n="cart" /></span>
      <h2>Your cart is empty</h2>
      <p>{line}</p>
      <a className="pill" href={`${SITE}/shop`}>Browse the shop<span className="disc" aria-hidden="true" /></a>
    </div>
  );
}

export function Sum({ title, list, children }: { title: string; list?: React.ReactNode; children?: React.ReactNode }) {
  const { count, total } = useCart();
  return (
    <section className="mr mk__sum" aria-labelledby="mk-sum">
      <h2 id="mk-sum">{title}</h2>
      {list}
      <dl>
        <div><dt>Subtotal, {count} {count === 1 ? "item" : "items"}</dt><dd>{km(total)}</dd></div>
        <div><dt>Shipping</dt><dd className="is-free">Free</dd></div>
        <div className="is-t"><dt>Total</dt><dd>{km(total)}</dd></div>
      </dl>
      {children}
    </section>
  );
}
