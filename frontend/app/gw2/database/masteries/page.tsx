import "../../gw2.css";
import { getMasteries, getTracks, REGION } from "@/lib/gw2";
import { Shell } from "../../../studios/Shell";
import { AccountHost } from "../../Account";
import { Banner } from "../../Frame";
import { Masteries } from "../../Masteries";

export const metadata = { title: "GW2 Masteries: TechPlay" };

export default async function MasteriesPage() {
  const [regions, tracks] = await Promise.all([getMasteries(), getTracks()]);
  const order = ["Central Tyria", "Heart of Thorns", "Path of Fire", "Icebrood Saga", "End of Dragons", "Secrets of the Obscure", "Janthir Wilds", "Visions of Eternity"];
  const sorted = regions.map((r) => ({ ...r, region: REGION[r.catalogue_region] ?? r.region })).sort((a, b) => order.indexOf(a.region) - order.indexOf(b.region));
  return (
    <Shell><AccountHost tracks={tracks}>
      <main id="main" className="tyr">
        <Banner art="masteries" on="Database" title="Masteries, tier by tier" line="What each track unlocks, what it costs, and how to start it, in the game's own words." />
        <Masteries regions={sorted} icons={Object.fromEntries(tracks.map((t) => [t.id, t.icons]))} />
      </main>
    </AccountHost></Shell>
  );
}
