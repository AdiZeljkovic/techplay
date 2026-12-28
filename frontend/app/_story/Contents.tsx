"use client";
import { useEffect, useState } from "react";

/* The contents beside the text: a card on the story's colour, the list on a darker sheet inside it.
   An article counts where the reader is (3 of 6); a guide is used, not read, so its rows are ticked off and kept in this browser. */
type Row = { id: string; text: string };

function useActive(items: Row[]) {
  const [on, setOn] = useState(items[0]?.id);
  useEffect(() => {
    const hs = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    const f = () => { let cur = hs[0]?.id; for (const h of hs) if (h.getBoundingClientRect().top < 200) cur = h.id; setOn(cur); };
    f(); addEventListener("scroll", f, { passive: true });
    return () => removeEventListener("scroll", f);
  }, [items]);
  return on;
}

export function Contents({ items, slug, check }: { items: Row[]; slug: string; check?: boolean }) {
  const on = useActive(items);
  const [done, setDone] = useState<string[]>([]);
  const key = `tp-guide-${slug}`;
  useEffect(() => { if (!check) return; try { setDone(JSON.parse(localStorage.getItem(key) ?? "[]")); } catch { /* nothing saved */ } }, [key, check]);
  const flip = (id: string) => { const n = done.includes(id) ? done.filter((x) => x !== id) : [...done, id]; setDone(n); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* private mode */ } };
  const at = Math.max(0, items.findIndex((i) => i.id === on)) + 1;
  const ticked = done.filter((d) => items.some((i) => i.id === d)).length;
  const part = check ? ticked / items.length : at / items.length;
  const title = check ? "In this guide" : "In this article";
  return (
    <nav className={check ? "syct syct--c" : "syct"} aria-label={title}>
      <div className="syct__h">
        <h2>{title}</h2>
        {check ? <p aria-live="polite">{ticked} of {items.length} done</p> : <p aria-hidden="true">{at} of {items.length}</p>}
        <span className="sybar" aria-hidden="true"><i style={{ width: `${Math.round(part * 100)}%` }} /></span>
      </div>
      <ol className="syct__l">
        {items.map((i, k) => (
          <li key={i.id} className={`${on === i.id ? "is-on" : ""}${check && done.includes(i.id) ? " is-done" : ""}` || undefined}>
            {check
              ? <button type="button" aria-pressed={done.includes(i.id)} aria-label={`Mark ${i.text} as done`} onClick={() => flip(i.id)}><i /></button>
              : <span className="syct__n" aria-hidden="true">{String(k + 1).padStart(2, "0")}</span>}
            <a href={`#${i.id}`} aria-current={on === i.id ? "true" : undefined}>{i.text}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
