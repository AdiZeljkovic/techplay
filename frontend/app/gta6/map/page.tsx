import "../gta.css";
import { Ld } from "@/components/Ld";
import { getPlaces } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { DoneHost, Tabs } from "../Done";
import { Leonida } from "../Leonida";
import { crumbs, game, gtaMeta } from "../meta";

export const revalidate = 86400;
export const generateMetadata = () => gtaMeta("/gta6/map", "map", {
  title: "GTA 6 Interactive Map: 1,000+ Locations in Vice City and Leonida",
  description: "Explore 1,000+ GTA 6 locations across Vice City and the state of Leonida. Filter by kind of place, compare each spot with real Florida and mark the ones you have visited.",
  keywords: ["GTA 6 interactive map", "GTA 6 map locations", "GTA 6 Leonida map", "Vice City map GTA 6"],
});

export default async function GtaMap() {
  const places = await getPlaces();
  return <Shell><Ld of={[game(), crumbs(["Interactive Map", "/gta6/map"])]} /><DoneHost><main id="main" className="vc vc--map"><Tabs at="/gta6/map" /><Leonida places={places} /></main></DoneHost></Shell>;
}
