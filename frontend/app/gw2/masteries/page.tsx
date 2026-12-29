import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Climb } from "../Climb";

/* Somebody's own account. The catalogue for everybody is /gw2/database/masteries. */
export const metadata: Metadata = {
  title: "Guild Wars 2 Mastery Tracker — Points, Tiers and What They Buy",
  description: "Every Guild Wars 2 mastery track with your own progress against it: points spent of the total each region needs, which tier comes next, what it costs, and which ones your unspent points already reach.",
  keywords: ["gw2 mastery tracker", "guild wars 2 mastery points", "gw2 mastery progress", "gw2 unspent mastery points", "gw2 mastery point cost"],
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/masteries" },
};

export default function Page() {
  return <Shell wide><AccountHost><Climb /></AccountHost></Shell>;
}
