import "../gta.css";
import { Ld } from "@/components/Ld";
import { getMapCounts } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { DoneHost, Tabs } from "../Done";
import { LeonidaMap } from "../LeonidaMap";
import { crumbs, game, gtaMeta } from "../meta";

export const revalidate = 86400;
export const generateMetadata = () => gtaMeta("/gta6/map", "map", {
  title: "GTA 6 Interactive Map: Every Collectible, Safe and Shop in Leonida",
  description: "The full map of Leonida with 11,000+ places: collectible cards, cocaine flamingos, WAiNK scans, safes, stunt jumps, robberies, weapons and shops. Filter, search and tick off what you find.",
  keywords: ["GTA 6 interactive map", "GTA 6 collectibles map", "GTA 6 map all locations", "GTA 6 collectible cards", "GTA 6 safes", "GTA 6 Leonida map", "Vice City map GTA 6"],
});

export default async function GtaMap() {
  const m = await getMapCounts();
  return <Shell><Ld of={[game(), crumbs(["Interactive Map", "/gta6/map"])]} /><DoneHost><main id="main" className="vc vc--map"><Tabs at="/gta6/map" /><LeonidaMap counts={m.counts} total={m.total} /></main></DoneHost></Shell>;
}
