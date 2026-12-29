import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Legendary } from "../Legendary";

/* Somebody's own account. A search engine would only ever see the sign-in. */
export const metadata: Metadata = {
  title: "Guild Wars 2 legendary planner",
  description: "Every Guild Wars 2 legendary, what your armory already holds, and a plan for the ones whose recipe we have checked, counted against your bank and wallet.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/legendary" },
};

export default function Page() {
  return <Shell wide><AccountHost><Legendary /></AccountHost></Shell>;
}
