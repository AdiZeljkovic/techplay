import "../gw2.css";
import type { Metadata } from "next";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Planner } from "../Planner";

/* Somebody's own inventory. The recipes for everybody are /gw2/database. */
export const metadata: Metadata = {
  title: "Guild Wars 2 Crafting Planner — What You Still Need",
  description: "Pick anything craftable in Guild Wars 2 and see what it actually takes, with everything already in your bank, your material storage and your characters' bags subtracted once.",
  keywords: ["gw2 crafting calculator", "guild wars 2 crafting planner", "gw2 ascended armor materials", "gw2 what do i need to craft", "gw2 material checklist"],
  robots: { index: false, follow: true },
  alternates: { canonical: "/gw2/planner" },
};

export default function Page() {
  return <Shell wide><AccountHost><Planner /></AccountHost></Shell>;
}
