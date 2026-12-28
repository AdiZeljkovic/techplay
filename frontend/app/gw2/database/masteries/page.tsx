import "../../gw2.css";
import type { Metadata } from "next";
import { Ld } from "@/components/Ld";
import { getMasteries, REGION } from "@/lib/gw2";
import { Shell } from "../../../studios/Shell";
import { AccountHost } from "../../Account";
import { Banner } from "../../Frame";
import { crumbs } from "../../jsonld";
import { Masteries } from "../../Masteries";

export const revalidate = 86400;
export const metadata: Metadata = {
  title: "Guild Wars 2 Mastery Tracks — Every Tier and What It Costs",
  description: "All Guild Wars 2 mastery tracks by region, with the mastery point cost of every tier. Central Tyria, Heart of Thorns, Path of Fire, Icebrood Saga, End of Dragons, Secrets of the Obscure and Janthir Wilds.",
  keywords: ["gw2 mastery points cost", "guild wars 2 mastery tracks", "gw2 gliding mastery", "gw2 how many mastery points", "gw2 mastery tiers"],
  alternates: { canonical: "/gw2/database/masteries" },
};

export default async function MasteriesPage() {
  const order = Object.values(REGION), regions = (await getMasteries()).map((r) => ({ ...r, region: REGION[r.catalogue_region] ?? r.region })).sort((a, b) => order.indexOf(a.region) - order.indexOf(b.region));
  return (
    <Shell><AccountHost>
      <Ld of={crumbs(["Guild Wars 2 database", "/gw2/database"], ["Mastery tracks", "/gw2/database/masteries"])} />
      <main id="main" className="tyr">
        <Banner art="masteries" on="Database" title="Masteries, tier by tier" line="What each track unlocks, what it costs, and how to start it, in the game's own words." />
        <Masteries regions={regions} />
      </main>
    </AccountHost></Shell>
  );
}
