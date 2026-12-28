import "../gta.css";
import { getThings } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { PhaseHost, Tabs } from "../Phase";
import { Show } from "../Show";

export const metadata = { title: "GTA 6 Vehicles: TechPlay" };

export default async function Vehicles() {
  return <Shell><PhaseHost><main id="main" className="vc"><Tabs at="/gta6/vehicles" /><Show items={await getThings("vehicles")} what="vehicles" title="GTA 6 Vehicles" lead="Every confirmed car, motorcycle, boat and aircraft spotted across Leonida." verb="Mark as driven" verbOn="Driven" /></main></PhaseHost></Shell>;
}
