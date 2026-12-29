import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Fractals } from "../Fractals";

/* Somebody's own account. A search engine would only ever see the sign-in. */
export const metadata: Metadata = {
  title: "Guild Wars 2 Fractals — Your Level, Agony Resistance and Today's Fractals",
  description: "Your fractal level and tier, Agony Resistance on every level 80 against the Tier 4 target, Fractal Attunement, relics, and today's daily fractals.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/fractals" },
};

export default function Page() {
  return <Shell wide><AccountHost><Fractals /></AccountHost></Shell>;
}
