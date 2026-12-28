"use client";
import { useEffect, useState } from "react";
import { say, send, why } from "@/lib/client";

/* Was this answer any use. Nobody has to sign in to say so. The server counts one a day per address and the counts are for the
   desk, so they are not shown. This browser remembers the answer, so the page does not ask twice. */
export function Vote({ slug }: { slug: string }) {
  const [v, setV] = useState<"yes" | "no" | null>(null), key = `help-vote:${slug}`;
  useEffect(() => { try { const s = localStorage.getItem(key); if (s === "yes" || s === "no") setV(s); } catch { /* private window */ } }, [key]);
  const cast = async (x: "yes" | "no") => {
    setV(x);
    try { await send(`/help/answers/${encodeURIComponent(slug)}/helpful`, { method: "POST", body: { helpful: x === "yes" } }); try { localStorage.setItem(key, x); } catch { /* private window */ } }
    catch (e) { setV(null); say(why(e), "bad"); }
  };
  return (
    <section className="cpg__vote" aria-live="polite">
      <div>
        <h2>{v === null ? "Did this answer your question?" : v === "yes" ? "Good — thank you" : "Thanks for saying so"}</h2>
        <p>{v === null ? "One tap. It decides which answers we rewrite first." : v === "yes" ? "Nothing else to do here." : "It is on the list to be rewritten. If you need an answer now, the box below reaches a person."}</p>
      </div>
      {v === null && <p className="abt__acts"><button type="button" className="btn" onClick={() => void cast("yes")}>Yes</button><button type="button" className="btn" onClick={() => void cast("no")}>No</button></p>}
    </section>
  );
}
