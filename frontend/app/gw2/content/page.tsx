import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Raids } from "../Raids";

/* Somebody's own account. A search engine would only ever see the sign-in. */
export const metadata: Metadata = {
  title: "Guild Wars 2 Raid, Dungeon and World Boss Tracker",
  description: "Which raid encounters you have cleared this week, which world bosses and dungeon paths you have done today, and, from the day you connected, what you have done since.",
  keywords: ["gw2 raid tracker", "guild wars 2 weekly raid clears", "gw2 world boss tracker", "gw2 dungeon paths today"],
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/content" },
};

export default function Page() {
  return <Shell wide><AccountHost><Raids /></AccountHost></Shell>;
}
