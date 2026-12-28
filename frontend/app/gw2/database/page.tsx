import "../gw2.css";
import type { Metadata } from "next";
import { Ld } from "@/components/Ld";
import { getAtlas, getCraftable, getMasteries } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Banner } from "../Frame";
import { application, crumbs } from "../jsonld";
import { Recipes } from "../Recipes";

export const revalidate = 86400;
export const metadata: Metadata = {
  title: "Guild Wars 2 Database — Crafting Recipes and Mastery Tracks",
  description: "Every craftable item in Guild Wars 2 broken down to the last material, and every mastery track with what each tier costs. No account needed.",
  keywords: ["guild wars 2 database", "gw2 crafting recipes", "gw2 mastery tracks", "gw2 crafting materials list"],
  alternates: { canonical: "/gw2/database" },
};

export default async function Database() {
  const [items, regions, atlas] = await Promise.all([getCraftable(), getMasteries(), getAtlas()]);
  const insights = atlas.reduce((n, a) => n + a.total, 0), places = atlas.reduce((n, a) => n + a.maps.length, 0), lines = regions.reduce((n, r) => n + r.tracks.length, 0);
  return (
    <Shell><AccountHost>
      <Ld of={[application, crumbs(["Guild Wars 2 database", "/gw2/database"])]} />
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
