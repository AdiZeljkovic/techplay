import "../gta.css";
import { Ld } from "@/components/Ld";
import { getThings } from "@/lib/gta6";
import { Shell } from "../../studios/Shell";
import { DoneHost, Tabs } from "../Done";
import { Show } from "../Show";
import { crumbs, game, gtaMeta, listOf } from "../meta";

export const revalidate = 3600;
export const generateMetadata = () => gtaMeta("/gta6/vehicles", "vehicles", {
  title: "GTA 6 Vehicles: Every Confirmed Car, Bike, Boat and Aircraft",
  description: "The GTA 6 vehicle list with pictures: every confirmed car, motorcycle, boat and aircraft in Leonida. Search the garage and mark what you have driven.",
  keywords: ["GTA 6 vehicles", "GTA 6 cars", "GTA 6 all cars", "GTA VI vehicle list", "GTA 6 motorcycles"],
});

export default async function Vehicles() {
  const items = await getThings("vehicles");
  return <Shell><Ld of={[crumbs(["Vehicles", "/gta6/vehicles"]), game(), ...(items.length ? [listOf("GTA 6 Vehicles", items)] : [])]} /><DoneHost><main id="main" className="vc"><Tabs at="/gta6/vehicles" /><Show items={items} what="vehicles" title="GTA 6 Vehicles" lead="Every confirmed car, motorcycle, boat and aircraft spotted across Leonida." verb="Mark as driven" verbOn="Driven" /></main></DoneHost></Shell>;
}
