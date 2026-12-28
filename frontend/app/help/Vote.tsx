"use client";
import { useEffect, useState } from "react";

/* Was this answer any use. The live page counts it once a day per address and never shows the counts; this preview keeps the
   answer in this browser only, under the live page's own key, and says that nothing was sent. */
export function Vote({ slug }: { slug: string }) {
  const [v, setV] = useState<"yes" | "no" | null>(null), key = `help-vote:${slug}`;
  useEffect(() => { try { const s = localStorage.getItem(key); if (s === "yes" || s === "no") setV(s); } catch { /* private window */ } }, [key]);
  const cast = (x: "yes" | "no") => { setV(x); try { localStorage.setItem(key, x); } catch { /* private window */ } };
  return (
    <section className="cpg__vote" aria-live="polite">
      <div>
        <h2>{v === null ? "Did this answer your question?" : v === "yes" ? "Good — thank you" : "Thanks for saying so"}</h2>
        <p>{v === null ? "One tap. It decides which answers we rewrite first." : v === "yes" ? "Nothing else to do here." : "It is on the list to be rewritten. If you need an answer now, the box below reaches a person."}{v !== null && " Preview: nothing was sent from here."}</p>
      </div>
      {v === null && <p className="abt__acts"><button type="button" className="btn" onClick={() => cast("yes")}>Yes</button><button type="button" className="btn" onClick={() => cast("no")}>No</button></p>}
    </section>
  );
}
