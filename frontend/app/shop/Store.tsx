"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui";
import { km, stockOf, useCart } from "@/lib/cart";
import type { Product } from "./data";
import { Add, Added, Money, paint, Photo, Promises, Tile, to } from "./bits";

/* The Shop, "Okvir" (chosen 2026-12-24), in the site's own language. One thought: a product stands on the colour of its own
   photograph.
     The frame    the front page's frame holding the products, the list beside it ("U boji"), the plate under it.
     The bar      one row: the page's name, the search field, the order (three chips) and "In stock", as on Studios and the
                  Game Database. The live shop has no categories, so nothing pretends it has. The catalogue's name is kept
                  for screen readers only.
     The card     the front page's Latest card holding a product: closed, on the colour of the photo's backdrop, the photo
                  framed and square (a live product has one square picture), stock, name, price and the way in.
   Data as on production: name, price in KM, stock, one picture; search by name. The cart is the live site's cart (lib/cart).
   Left out on purpose: counts, categories, a newsletter box, ratings (the shop has none). */

const SORTS: [string, string][] = [["new", "Newest"], ["low", "Price: low to high"], ["high", "Price: high to low"]];

/* The front page's frame, holding products. The photo stands whole in the frame, on its own backdrop carried out to both sides. */
function Stage({ items, onAdd }: { items: Product[]; onAdd: (p: Product) => void }) {
  const [i, setI] = useState(0), [hover, setHover] = useState(false), [focus, setFocus] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const n = items.length, s = items[i];
  if (!s) return null;
  const go = (k: number) => { const t = (k + n) % n; setI(t); tabs.current[t]?.focus(); };
  const keys = (k: number) => (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); go(k + 1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); go(k - 1); }
  };
  const hold = { onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false), onFocusCapture: () => setFocus(true), onBlurCapture: () => setFocus(false) };
  const running = !hover && !focus;
  return (
    <div className="hxa sho" style={{ ["--amb" as string]: s.field } as CSSProperties}>
      <div className="wrap hxa__in">
        <div className="hxa__stage" {...hold}>
          {items.map((x, k) => (
            <a key={x.slug} className={`sho__w${k === i ? " on" : ""}`} style={{ ["--e" as string]: x.edge || x.field } as CSSProperties} href={to(x)} tabIndex={-1} aria-hidden="true"><Photo p={x} eager={k === 0} /></a>
          ))}
        </div>
        <div className="hxa__list" role="tablist" aria-orientation="vertical" aria-label="Products" {...hold}>
          {items.map((x, k) => (
            <button key={x.slug} id={`sho-${x.slug}`} ref={(el) => { tabs.current[k] = el; }} role="tab" type="button" className="hxa__row" style={paint(x.field)} aria-selected={k === i} aria-controls="sho-panel" tabIndex={k === i ? 0 : -1} onClick={() => setI(k)} onKeyDown={keys(k)}>
              {x.image ? <img src={x.image} alt="" /> : <span className="shp__ph" aria-hidden="true" />}
              <span><small>{km(x.price)}</small><b>{x.name}</b></span>
              {k === i && <span className="hxa__bar" aria-hidden="true"><i key={x.slug} style={{ animationPlayState: running ? "running" : "paused" }} onAnimationEnd={() => setI((k + 1) % n)} /></span>}
            </button>
          ))}
        </div>
        <div className="hxa__copy" id="sho-panel" role="tabpanel" aria-labelledby={`sho-${s.slug}`} key={s.slug} {...hold}>
          <h2 className={s.name.length <= 24 ? "short" : undefined}><a href={to(s)}>{s.name}</a></h2>
          <p className="hero__by"><span>{stockOf(s.stock)}</span></p>
          <div className="hero__act">
            <Money n={s.price} lg />
            <Add p={s} onAdd={onAdd} />
            <a className="lnk" href={to(s)}>Product page</a>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Store({ products }: { products: Product[] }) {
  const { add } = useCart();
  const [typed, setTyped] = useState(""), [sort, setSort] = useState("new"), [inOnly, setInOnly] = useState(false), [added, setAdded] = useState<Product | null>(null);
  const sec = useRef<HTMLElement>(null);
  const q = typed.trim();
  const list = useMemo(() => {
    const t = q.toLowerCase();
    const r = products.filter((p) => (!t || p.name.toLowerCase().includes(t)) && (!inOnly || p.stock > 0));
    return sort === "low" ? [...r].sort((a, b) => a.price - b.price) : sort === "high" ? [...r].sort((a, b) => b.price - a.price) : r;
  }, [products, q, sort, inOnly]);
  const put = (p: Product) => { add(p, 1); setAdded(p); };
  /* a search typed in the bar brings the catalogue into view; only when it is off the screen */
  const reveal = () => requestAnimationFrame(() => { const el = sec.current; if (!el) return; const r = el.getBoundingClientRect(); if (r.top > innerHeight - 220 || r.top < 0) el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  useEffect(() => { if (q) reveal(); }, [q]);

  const top = products.filter((p) => p.stock > 0 && p.image).slice(0, 5);
  const title = q ? `Products matching \u201C${q}\u201D` : inOnly ? "In stock now" : "All products";

  if (!products.length) return (
    <div className="shp">
      <div className="fbar fbar--top"><div className="wrap fbar__in shp__bar"><h1>Shop</h1></div></div>
      <div className="wrap fbody shp__body"><div className="shp__e"><b>Nothing for sale right now</b><p>The shop has no products at the moment. What we sell shows up here as soon as it is added.</p></div></div>
    </div>
  );
  return (
    <div className="shp">
      <Stage items={top} onAdd={put} />
      <div className={`fbar${top.length ? "" : " fbar--top"}`}>
        <div className="wrap fbar__in shp__bar">
          <h1>Shop</h1>
          <div className="shp__q">
            <Icon n="search" /><label className="sr" htmlFor="shp-q">Search products</label>
            <input id="shp-q" type="search" placeholder="Search products" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") reveal(); }} />
            {typed && <button className="shp__qx" type="button" aria-label="Clear search" onClick={() => setTyped("")}><Icon n="x" /></button>}
          </div>
          <div className="shp__f">
            <div className="shp__ch" role="group" aria-label="Order">{SORTS.map(([k, l]) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{l}</button>)}</div>
            <button className="shp__in" type="button" aria-pressed={inOnly} onClick={() => setInOnly(!inOnly)}>In stock</button>
          </div>
        </div>
      </div>
      <div className="wrap fbody shp__body">
        <section className="shp__sec" aria-labelledby="h-all" ref={sec}>
          <h2 id="h-all" className="sr" aria-live="polite">{title}</h2>
          {list.length ? (
            <ul className="shp__g">{list.map((p) => <li key={p.slug}><Tile p={p} onAdd={put} /></li>)}</ul>
          ) : (
            <div className="shp__e"><b>No products found</b><p>{q ? `Nothing matches \u201C${q}\u201D.` : "Nothing is in stock right now."}</p><button type="button" className="btn" onClick={() => { setTyped(""); setInOnly(false); }}>Show everything</button></div>
          )}
        </section>
        <Promises className="shp__pr" />
      </div>
      <Added p={added} onClose={() => setAdded(null)} />
    </div>
  );
}
