"use client";
import { SITE } from "@/lib/api";
import { useCart } from "@/lib/cart";
import { Icon } from "./ui";

/* As on the live header: the cart shows only when it holds something */
export function CartBtn() {
  const { count, ready } = useCart();
  if (!ready || !count) return null;
  return <a className="iconbtn" href={`${SITE}/cart`} aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}><Icon n="cart" /><span className="dot">{count > 99 ? "99+" : count}</span></a>;
}
