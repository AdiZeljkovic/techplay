import "../gta.css";
import { getPlaces } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { Leonida } from "../Leonida";
import { PhaseHost, Tabs } from "../Phase";

export const metadata = { title: "GTA 6 Interactive Map: TechPlay" };

export default async function GtaMap() {
  return <Shell><PhaseHost><main id="main" className="vc vc--map"><Tabs at="/gta6/map" /><Leonida places={await getPlaces()} /></main></PhaseHost></Shell>;
}
