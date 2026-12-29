import "../gw2.css";
import type { Metadata } from "next";
import { Ld } from "@/components/Ld";
import { getAtlas, getCraftable, getMasteries } from "@/lib/gw2";
import { Shell } from "../../studios/Shell";
import { AccountHost } from "../Account";
import { Page } from "../Frame";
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
      <Page art="database" on="Database" data="Recipes" title="Every recipe and mastery in one place" line="No account needed. Recipes open into everything they are made from, down to the raw materials.">
        <div className="gw__g">
          <Recipes items={items} />
          <section className="pl c4 dr"><h2><a href="/gw2/planner">Crafting planner</a></h2><p>Name an item and see what is left to get once everything you own is taken off.</p></section>
          <section className="pl c4 dr"><h2><a href="/gw2/database/masteries">Mastery tracks</a></h2><p>{lines} tracks across {regions.length} regions, tier by tier.</p></section>
          <section className="pl c4 dr is-lone"><h2><a href="/gw2/database/insights">Mastery insights</a></h2><p>{insights} spots on {places} maps, each with its nearest waypoint.</p></section>
        </div>
      </Page>
    </AccountHost></Shell>
  );
}
