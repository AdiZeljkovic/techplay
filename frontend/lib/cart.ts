"use client";
import { useCallback, useEffect, useState } from "react";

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

/* Written out by hand, so the server and every browser print the same thing: 1.234,56 KM, as in Bosnia */
export const km = (n: number) => { const [w, c] = Number(n).toFixed(2).split("."); return `${w.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${c} KM`; };
export const stockOf = (s: number) => (s <= 0 ? "Sold out" : s < 5 ? `Only ${s} left` : "In stock");
