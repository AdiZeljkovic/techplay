import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { HeroPanel } from "../HeroPanel";

/* Somebody's own account. A search engine would only ever see the sign-in. */
export const metadata: Metadata = {
  title: "Your Guild Wars 2 Character — Gear, Agony Resistance and Next Steps",
  description: "One character's twelve worn pieces, what is still below ascended, and the mastery points, fractal level and achievements beside them.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/hero" },
};

export default function Page() {
  return <Shell wide><AccountHost><HeroPanel /></AccountHost></Shell>;
}
