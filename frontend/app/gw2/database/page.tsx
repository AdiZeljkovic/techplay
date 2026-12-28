import "../gw2.css";
import { getCraftable, getMasteries, getTracks } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Banner } from "../Frame";
import { Recipes } from "../Recipes";
import { getAtlas } from "../insights";

export const metadata = { title: "GW2 Database: TechPlay" };

export default async function Database() {
  const [items, tracks, regions, atlas] = await Promise.all([getCraftable(), getTracks(), getMasteries(), getAtlas()]);
  const insights = atlas.reduce((n, a) => n + a.total, 0), places = atlas.reduce((n, a) => n + a.maps.length, 0), lines = regions.reduce((n, r) => n + r.tracks.length, 0);
  return (
    <Shell><AccountHost tracks={tracks}>
      <main id="main" className="tyr">
        <Banner art="database" on="Database" title="Every recipe and mastery in one place" line="No account needed. Recipes open into everything they are made from, down to the raw materials." />
        <div className="wrap tyr__db">
          <ul className="tyr__doors">
            <li><a href="/gw2/database/masteries"><img src="/gw2/masteries.webp" alt="" /><span><b>Masteries</b><small>{lines} tracks across {regions.length} regions, tier by tier</small></span></a></li>
            <li><a href="/gw2/database/insights"><img src="/gw2/achievements.webp" alt="" /><span><b>Mastery insights</b><small>{insights} spots on {places} maps, each with its nearest waypoint</small></span></a></li>
          </ul>
          <Recipes items={items} />
        </div>
      </main>
    </AccountHost></Shell>
  );
}
