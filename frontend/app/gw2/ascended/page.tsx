import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Ascended } from "../Ascended";

/* Somebody's own characters. The guide to the same subject is /gw2/goals/first-ascended-set, and that one is for everybody. */
export const metadata: Metadata = {
  title: "Guild Wars 2 Ascended Armour Planner — Your Set, Piece by Piece",
  description: "Your character's ascended armour: which pieces are done, what the rest take out of everything you already own, what is left to buy, and the way there.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/ascended" },
};

export default function Page() {
  return <Shell wide><AccountHost><Ascended /></AccountHost></Shell>;
}
