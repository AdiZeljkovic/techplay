"use client";
import { useCallback, useEffect, useState } from "react";
import { ApiError, send } from "./client";
import { picture } from "./picture";

/* The live site's cart: a list in this browser under its own key (CartContext, techplay_cart).
   Every part of the page that shows the cart listens to one event, so the header badge and the cart page agree. */
const KEY = "techplay_cart", EV = "techplay:cart";

export type Line = { id: number; name: string; slug: string; price: number; image_url?: string | null; stock?: number; quantity: number };
export type Sellable = { id: number; name: string; slug: string; price: number; image: string | null; stock: number };

function read(): Line[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((l) => l && typeof l.id === "number" && l.quantity > 0) : []; } catch { return []; }
}
function write(n: Line[]) {
  try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ }
  dispatchEvent(new Event(EV));
}

export function useCart() {
  const [items, setItems] = useState<Line[]>([]), [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setItems(read());
    sync(); setReady(true);
    addEventListener(EV, sync); addEventListener("storage", sync);
    return () => { removeEventListener(EV, sync); removeEventListener("storage", sync); };
  }, []);

  const add = useCallback((p: Sellable, q = 1) => {
    if (p.stock <= 0) return;
    const now = read(), have = now.find((l) => l.id === p.id), n = Math.min(p.stock, (have?.quantity ?? 0) + q);
    write(have ? now.map((l) => (l.id === p.id ? { ...l, quantity: n, stock: p.stock } : l)) : [...now, { id: p.id, name: p.name, slug: p.slug, price: p.price, image_url: p.image, stock: p.stock, quantity: n }]);
  }, []);
  const setQty = useCallback((id: number, q: number) => write(read().flatMap((l) => (l.id !== id ? [l] : q <= 0 ? [] : [{ ...l, quantity: Math.min(l.stock ?? 99, q) }]))), []);
  const remove = useCallback((id: number) => write(read().filter((l) => l.id !== id)), []);
  const clear = useCallback(() => write([]), []);

  const count = items.reduce((n, l) => n + l.quantity, 0), total = items.reduce((n, l) => n + Number(l.price) * l.quantity, 0);
  return { items, ready, count, total, add, setQty, remove, clear };
}

/* A cart can lie in a browser for weeks. Before it is shown as an order every line is read again from the shop: the price, the name
   and the stock are the shop's, and what is no longer sold comes out. Answers what changed, in words, and whether every line could be read.
   Two askers at once share one answer: a second look at a cart just put right would find nothing to say. */
type Checked = { ok: boolean; said: string[] };
let running: Promise<Checked> | null = null;
export const recheck = () => (running ??= look().finally(() => { running = null; }));
async function look(): Promise<Checked> {
  const said: string[] = []; let ok = true;
  const now = new Map(await Promise.all(read().map(async (l): Promise<[number, any]> => {
    if (l.id <= 0) return [l.id, null];
    try { const p = await send(`/shop/products/${encodeURIComponent(l.slug)}`, { quiet: true }); return [l.id, Number(p?.id) === l.id ? p : null]; } catch (e) { if (e instanceof ApiError && e.status === 404) return [l.id, null]; ok = false; return [l.id, undefined]; }
  })));
  const next = read().flatMap((l) => {
    const p = now.get(l.id);
    if (p === undefined) return [l];
    if (p === null) { if (l.id > 0) said.push(`${l.name} is no longer sold, so it came out of your cart.`); return []; }
    const stock = Number(p.stock ?? 0), price = Number(p.price);
    if (stock <= 0) { said.push(`${p.name} is sold out, so it came out of your cart.`); return []; }
    if (stock < l.quantity) said.push(`Only ${stock} left of ${p.name}, so your cart has ${stock}.`);
    if (Math.abs(price - Number(l.price)) > 0.004) said.push(`${p.name} costs ${km(price)} now, it was ${km(Number(l.price))}.`);
    return [{ id: l.id, name: String(p.name), slug: String(p.slug), price, image_url: picture(p.image_url), stock, quantity: Math.min(stock, l.quantity) }];
  });
  write(next);
  return { ok, said };
}
/* The cart page and the checkout ask once when they open, and again after an order that did not go through */
export function useRecheck() {
  const [state, setState] = useState<"asking" | "ok" | "bad">("asking"), [said, setSaid] = useState<string[]>([]);
  const again = useCallback(async () => { setState("asking"); const r = await recheck(); setSaid(r.said); setState(r.ok ? "ok" : "bad"); }, []);
  useEffect(() => { void again(); }, [again]);
  return { state, said, again };
}

/* Written out by hand, so the server and every browser print the same thing: 1.234,56 KM, as in Bosnia */
export const km = (n: number) => { const [w, c] = Number(n).toFixed(2).split("."); return `${w.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${c} KM`; };
/* PayPal does not settle marks: the API charges the same sum in euro at the peg, rounded up to the cent (PayPalService::toPayableAmount) */
export const euro = (n: number) => `€${(Math.ceil((n / 1.95583) * 100 - 1e-6) / 100).toFixed(2)}`;
/* Empty means PayPal is not set up here, and nothing on the site offers it */
export const PAYPAL = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID ?? "";
export const stockOf = (s: number) => (s <= 0 ? "Sold out" : s < 5 ? `Only ${s} left` : "In stock");
