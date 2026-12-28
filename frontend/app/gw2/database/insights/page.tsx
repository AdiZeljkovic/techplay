import "../../gw2.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ld } from "@/components/Ld";
import { getAtlas } from "@/lib/gw2";
import { Shell } from "../../../studios/Shell";
import { AccountHost } from "../../Account";
import { Atlas } from "../../Atlas";
import { crumbs } from "../../jsonld";

export const revalidate = 86400;
export const metadata: Metadata = {
  title: "Guild Wars 2 Mastery Insights — every map, with waypoint codes",
  description: "Every Mastery Insight in Guild Wars 2, map by map, with the nearest waypoint's chat code for each. From the game's own data.",
  alternates: { canonical: "/gw2/database/insights" },
};

/* Every map with mastery insights, by expansion, on the game's own map */
export default async function Page() {
  const atlas = await getAtlas();
  if (!atlas.length) notFound();
  return <Shell><AccountHost><Ld of={crumbs(["Guild Wars 2 database", "/gw2/database"], ["Mastery insights", "/gw2/database/insights"])} /><Atlas atlas={atlas} start={{ exp: 0, map: null }} /></AccountHost></Shell>;
}
